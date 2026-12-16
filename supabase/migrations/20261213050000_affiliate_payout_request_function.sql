BEGIN;

-- Store the recovery offset calculated when each payout is requested.
ALTER TABLE public.affiliate_payouts
  ADD COLUMN IF NOT EXISTS recovery_offset_paise bigint NOT NULL DEFAULT 0
  CHECK (recovery_offset_paise >= 0);

-- An affiliate can have only one pending or processing payout at a time.
CREATE UNIQUE INDEX IF NOT EXISTS affiliate_payouts_one_active_per_affiliate
  ON public.affiliate_payouts (affiliate_id)
  WHERE status IN ('pending', 'processing');

-- The previous fixed ₹1,000 database constraint cannot represent
-- the country-specific threshold. The request function enforces
-- the correct threshold before inserting a payout.
ALTER TABLE public.affiliate_payouts
  DROP CONSTRAINT IF EXISTS affiliate_payouts_amount_paise_check;

ALTER TABLE public.affiliate_payouts
  ADD CONSTRAINT affiliate_payouts_amount_paise_check
  CHECK (amount_paise > 0);

CREATE OR REPLACE FUNCTION public.request_affiliate_payout(
  p_user_id uuid
)
RETURNS TABLE (
  result text,
  payout_id uuid,
  gross_commissions_paise bigint,
  recovery_offset_paise bigint,
  net_payout_paise bigint,
  minimum_required_paise bigint,
  payout_currency text,
  exchange_rate numeric,
  payout_amount numeric
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_affiliate public.affiliates%ROWTYPE;
  v_profile public.affiliate_payout_profiles%ROWTYPE;

  v_usd_per_inr numeric(20, 10);
  v_minimum_required_paise bigint;
  v_payout_currency text;
  v_exchange_rate numeric(20, 10);

  v_commission record;
  v_commission_ids uuid[] := ARRAY[]::uuid[];
  v_commission_amounts bigint[] := ARRAY[]::bigint[];

  v_adjustments bigint;
  v_payable bigint;
  v_total_commissions bigint := 0;
  v_outstanding_recovery bigint := 0;
  v_recovery_offset bigint := 0;
  v_net_payout bigint := 0;

  v_payout_amount numeric(20, 2);
  v_payout_id uuid;
  v_commission_count integer;
  v_i integer;
BEGIN
  IF p_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  -- Lock the affiliate row. This serializes payout requests for
  -- the same affiliate and prevents concurrent balance calculations.
  SELECT a.*
  INTO v_affiliate
  FROM public.affiliates AS a
  WHERE a.user_id = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY
    SELECT
      'affiliate_not_found'::text,
      NULL::uuid,
      0::bigint,
      0::bigint,
      0::bigint,
      0::bigint,
      NULL::text,
      NULL::numeric,
      NULL::numeric;
    RETURN;
  END IF;

  IF v_affiliate.status <> 'approved' THEN
    RETURN QUERY
    SELECT
      'affiliate_not_approved'::text,
      NULL::uuid,
      0::bigint,
      0::bigint,
      0::bigint,
      0::bigint,
      NULL::text,
      NULL::numeric,
      NULL::numeric;
    RETURN;
  END IF;

  -- Do not allow another request while one is awaiting payment.
  IF EXISTS (
    SELECT 1
    FROM public.affiliate_payouts AS p
    WHERE p.affiliate_id = v_affiliate.id
      AND p.status IN ('pending', 'processing')
  ) THEN
    RETURN QUERY
    SELECT
      'payout_already_pending'::text,
      NULL::uuid,
      0::bigint,
      0::bigint,
      0::bigint,
      0::bigint,
      NULL::text,
      NULL::numeric,
      NULL::numeric;
    RETURN;
  END IF;

  -- Only a verified payout profile can request payment.
  SELECT pp.*
  INTO v_profile
  FROM public.affiliate_payout_profiles AS pp
  WHERE pp.affiliate_id = v_affiliate.id
  FOR UPDATE;

  IF NOT FOUND OR v_profile.status <> 'verified' THEN
    RETURN QUERY
    SELECT
      'payout_profile_not_verified'::text,
      NULL::uuid,
      0::bigint,
      0::bigint,
      0::bigint,
      0::bigint,
      NULL::text,
      NULL::numeric,
      NULL::numeric;
    RETURN;
  END IF;

  -- Determine payout currency and threshold from the affiliate's
  -- country. The commission ledger always remains in INR.
  IF lower(trim(COALESCE(v_affiliate.country, ''))) IN ('india', 'in') THEN
    IF v_profile.payout_method <> 'indian_bank' THEN
      RETURN QUERY
      SELECT
        'invalid_payout_method'::text,
        NULL::uuid,
        0::bigint,
        0::bigint,
        0::bigint,
        100000::bigint,
        'INR'::text,
        1::numeric,
        NULL::numeric;
      RETURN;
    END IF;

    v_payout_currency := 'INR';
    v_exchange_rate := 1;
    v_minimum_required_paise := 100000;
  ELSE
    IF v_profile.payout_method <> 'paypal' THEN
      RETURN QUERY
      SELECT
        'invalid_payout_method'::text,
        NULL::uuid,
        0::bigint,
        0::bigint,
        0::bigint,
        0::bigint,
        'USD'::text,
        NULL::numeric,
        NULL::numeric;
      RETURN;
    END IF;

    SELECT s.usd_per_inr
    INTO v_usd_per_inr
    FROM public.affiliate_payout_settings AS s
    WHERE s.id = true;

    IF v_usd_per_inr IS NULL OR v_usd_per_inr <= 0 THEN
      RETURN QUERY
      SELECT
        'exchange_rate_not_configured'::text,
        NULL::uuid,
        0::bigint,
        0::bigint,
        0::bigint,
        0::bigint,
        'USD'::text,
        NULL::numeric,
        NULL::numeric;
      RETURN;
    END IF;

    v_payout_currency := 'USD';
    v_exchange_rate := v_usd_per_inr;

    -- $100 converted to INR, rounded up to the next paise.
    v_minimum_required_paise :=
      CEIL((100::numeric / v_usd_per_inr) * 100)::bigint;
  END IF;

  -- Collect eligible commissions. An active payout item reserves
  -- a commission. Released historical items do not.
  FOR v_commission IN
    SELECT
      c.id,
      c.commission_amount_paise
    FROM public.affiliate_commissions AS c
    WHERE c.affiliate_id = v_affiliate.id
      AND c.status IN ('pending', 'available', 'partially_reversed')
      AND c.hold_until <= now()
      AND NOT EXISTS (
        SELECT 1
        FROM public.affiliate_payout_items AS pi
        WHERE pi.commission_id = c.id
          AND pi.released_at IS NULL
      )
    ORDER BY c.created_at ASC, c.id ASC
    FOR UPDATE OF c
  LOOP
    SELECT COALESCE(SUM(a.amount_paise), 0)
    INTO v_adjustments
    FROM public.affiliate_commission_adjustments AS a
    WHERE a.commission_id = v_commission.id;

    v_payable := v_commission.commission_amount_paise - v_adjustments;

    IF v_payable > 0 THEN
      v_commission_ids :=
        array_append(v_commission_ids, v_commission.id);

      v_commission_amounts :=
        array_append(v_commission_amounts, v_payable);

      v_total_commissions := v_total_commissions + v_payable;
    END IF;
  END LOOP;

  IF v_total_commissions <= 0 THEN
    RETURN QUERY
    SELECT
      'no_eligible_commissions'::text,
      NULL::uuid,
      0::bigint,
      0::bigint,
      0::bigint,
      v_minimum_required_paise,
      v_payout_currency,
      v_exchange_rate,
      NULL::numeric;
    RETURN;
  END IF;

  -- Calculate outstanding recovery debt. Recovery is not written
  -- to the ledger until the administrator confirms payment.
  SELECT GREATEST(
    COALESCE(
      SUM(
        CASE
          WHEN l.entry_type IN ('chargeback_recovery', 'manual_debit')
            THEN l.amount_paise
          WHEN l.entry_type IN ('payout_offset', 'manual_credit')
            THEN -l.amount_paise
          ELSE 0
        END
      ),
      0
    ),
    0
  )
  INTO v_outstanding_recovery
  FROM public.affiliate_balance_ledger AS l
  WHERE l.affiliate_id = v_affiliate.id;

  v_recovery_offset :=
    LEAST(v_total_commissions, v_outstanding_recovery);

  v_net_payout := v_total_commissions - v_recovery_offset;

  IF v_net_payout < v_minimum_required_paise THEN
    RETURN QUERY
    SELECT
      'below_minimum'::text,
      NULL::uuid,
      v_total_commissions,
      v_recovery_offset,
      v_net_payout,
      v_minimum_required_paise,
      v_payout_currency,
      v_exchange_rate,
      NULL::numeric;
    RETURN;
  END IF;

  -- No payout fee is deducted at request time. The actual amount
  -- received may differ due to PayPal or bank charges.
  v_payout_amount := round(
    (v_net_payout::numeric / 100) * v_exchange_rate,
    2
  );

  IF v_payout_amount <= 0 THEN
    RAISE EXCEPTION 'Calculated payout amount must be positive';
  END IF;

  v_commission_count := COALESCE(
    array_length(v_commission_ids, 1),
    0
  );

  -- Create a pending request. It is not a completed payment.
  INSERT INTO public.affiliate_payouts (
    affiliate_id,
    amount_paise,
    recovery_offset_paise,
    ledger_currency,
    payout_currency,
    exchange_rate,
    payout_fee,
    payout_amount,
    status,
    notes
  )
  VALUES (
    v_affiliate.id,
    v_net_payout,
    v_recovery_offset,
    'INR',
    v_payout_currency,
    v_exchange_rate,
    0,
    v_payout_amount,
    'pending',
    'Affiliate payout request'
  )
  RETURNING id INTO v_payout_id;

  -- Reserve the eligible commissions. Their status is deliberately
  -- unchanged until the administrator confirms the actual payment.
  FOR v_i IN 1..v_commission_count
  LOOP
    INSERT INTO public.affiliate_payout_items (
      payout_id,
      commission_id,
      affiliate_id,
      amount_paise
    )
    VALUES (
      v_payout_id,
      v_commission_ids[v_i],
      v_affiliate.id,
      v_commission_amounts[v_i]
    );
  END LOOP;

  INSERT INTO public.affiliate_audit_logs (
    affiliate_id,
    actor_user_id,
    action,
    details
  )
  VALUES (
    v_affiliate.id,
    p_user_id,
    'affiliate_payout_requested',
    jsonb_build_object(
      'payout_id', v_payout_id,
      'gross_commissions_paise', v_total_commissions,
      'recovery_offset_paise', v_recovery_offset,
      'net_payout_paise', v_net_payout,
      'minimum_required_paise', v_minimum_required_paise,
      'payout_currency', v_payout_currency,
      'exchange_rate', v_exchange_rate,
      'payout_amount', v_payout_amount,
      'commission_count', v_commission_count
    )
  );

  RETURN QUERY
  SELECT
    'payout_requested'::text,
    v_payout_id,
    v_total_commissions,
    v_recovery_offset,
    v_net_payout,
    v_minimum_required_paise,
    v_payout_currency,
    v_exchange_rate,
    v_payout_amount;
END;
$$;

REVOKE ALL ON FUNCTION public.request_affiliate_payout(uuid)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.request_affiliate_payout(uuid)
TO service_role;

COMMIT;