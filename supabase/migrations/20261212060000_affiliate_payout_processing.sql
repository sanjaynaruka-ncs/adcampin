
BEGIN;

-- Prevent the same external payout reference from being recorded twice
-- for the same affiliate.
CREATE UNIQUE INDEX IF NOT EXISTS affiliate_payouts_reference_unique
ON public.affiliate_payouts (affiliate_id, payment_reference)
WHERE payment_reference IS NOT NULL;

CREATE OR REPLACE FUNCTION public.record_affiliate_payout(
  p_affiliate_id uuid,
  p_created_by uuid,
  p_payment_reference text,
  p_payout_currency text DEFAULT 'INR',
  p_exchange_rate numeric DEFAULT 1,
  p_payout_fee numeric DEFAULT 0,
  p_notes text DEFAULT NULL
)
RETURNS TABLE (
  result text,
  payout_id uuid,
  amount_paise bigint,
  recovery_offset_paise bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_affiliate_id uuid;
  v_existing_payout public.affiliate_payouts%ROWTYPE;

  v_commission record;
  v_commission_ids uuid[] := ARRAY[]::uuid[];
  v_commission_amounts bigint[] := ARRAY[]::bigint[];

  v_adjustments bigint;
  v_payable bigint;
  v_total_commissions bigint := 0;
  v_outstanding_recovery bigint := 0;
  v_recovery_offset bigint := 0;
  v_net_payout bigint := 0;

  v_payout_currency text;
  v_payout_amount numeric(20, 2);

  v_payout_id uuid;
  v_created_by uuid;
  v_i integer;
BEGIN
  IF p_affiliate_id IS NULL
    OR p_created_by IS NULL
    OR p_payment_reference IS NULL
    OR length(trim(p_payment_reference)) = 0
    OR length(trim(p_payment_reference)) > 255
  THEN
    RAISE EXCEPTION 'Invalid affiliate payout input';
  END IF;

  v_created_by := p_created_by;

  v_payout_currency := upper(trim(p_payout_currency));

  IF v_payout_currency !~ '^[A-Z]{3}$'
    OR p_exchange_rate IS NULL
    OR p_exchange_rate <= 0
    OR p_payout_fee IS NULL
    OR p_payout_fee < 0
  THEN
    RAISE EXCEPTION 'Invalid payout currency, exchange rate or fee';
  END IF;

  -- Lock the affiliate row to prevent concurrent payout processing.
  SELECT a.id
  INTO v_affiliate_id
  FROM public.affiliates a
  WHERE a.id = p_affiliate_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY
      SELECT 'affiliate_not_found'::text, NULL::uuid, 0::bigint, 0::bigint;
    RETURN;
  END IF;

  -- Idempotency: return an existing payout for this reference.
  SELECT *
  INTO v_existing_payout
  FROM public.affiliate_payouts
  WHERE affiliate_id = p_affiliate_id
    AND payment_reference = trim(p_payment_reference);

  IF FOUND THEN
    SELECT COALESCE(SUM(amount_paise), 0)
    INTO v_recovery_offset
    FROM public.affiliate_balance_ledger
    WHERE payout_id = v_existing_payout.id
      AND entry_type = 'payout_offset';

    RETURN QUERY
      SELECT
        'already_recorded'::text,
        v_existing_payout.id,
        v_existing_payout.amount_paise,
        v_recovery_offset;
    RETURN;
  END IF;

  -- Lock eligible commissions and calculate their remaining value.
  -- A commission already attached to any payout cannot be reused.
  FOR v_commission IN
    SELECT
      c.id,
      c.commission_amount_paise
    FROM public.affiliate_commissions c
    WHERE c.affiliate_id = p_affiliate_id
      AND c.status IN ('pending', 'available', 'partially_reversed')
      AND c.hold_until <= now()
      AND NOT EXISTS (
        SELECT 1
        FROM public.affiliate_payout_items pi
        WHERE pi.commission_id = c.id
      )
    ORDER BY c.created_at ASC, c.id ASC
    FOR UPDATE OF c
  LOOP
    SELECT COALESCE(SUM(a.amount_paise), 0)
    INTO v_adjustments
    FROM public.affiliate_commission_adjustments a
    WHERE a.commission_id = v_commission.id;

    v_payable :=
      v_commission.commission_amount_paise - v_adjustments;

    IF v_payable > 0 THEN
      v_commission_ids :=
        array_append(v_commission_ids, v_commission.id);

      v_commission_amounts :=
        array_append(v_commission_amounts, v_payable);

      v_total_commissions :=
        v_total_commissions + v_payable;
    END IF;
  END LOOP;

  IF v_total_commissions <= 0 THEN
    RETURN QUERY
      SELECT 'no_eligible_commissions'::text,
        NULL::uuid, 0::bigint, 0::bigint;
    RETURN;
  END IF;

  -- Calculate outstanding recovery debt.
  -- Chargeback recovery and manual debit increase debt.
  -- Payout offsets and manual credits reduce debt.
  SELECT GREATEST(
    COALESCE(
      SUM(
        CASE
          WHEN entry_type IN (
            'chargeback_recovery',
            'manual_debit'
          )
          THEN amount_paise

          WHEN entry_type IN (
            'payout_offset',
            'manual_credit'
          )
          THEN -amount_paise

          ELSE 0
        END
      ),
      0
    ),
    0
  )
  INTO v_outstanding_recovery
  FROM public.affiliate_balance_ledger
  WHERE affiliate_id = p_affiliate_id;

  v_recovery_offset :=
    LEAST(v_total_commissions, v_outstanding_recovery);

  v_net_payout :=
    v_total_commissions - v_recovery_offset;

  -- Minimum is applied after recovery deductions.
  IF v_net_payout < 100000 THEN
    RETURN QUERY
      SELECT
        'below_minimum'::text,
        NULL::uuid,
        v_net_payout,
        v_recovery_offset;
    RETURN;
  END IF;

  -- Exchange rate means payout-currency units per one INR.
  -- Fee is expressed in payout currency.
  v_payout_amount :=
    round(
      (v_net_payout::numeric / 100)
      * p_exchange_rate
      - p_payout_fee,
      2
    );

  IF v_payout_amount <= 0 THEN
    RAISE EXCEPTION 'Calculated payout amount must be positive';
  END IF;

  -- Record the completed manual transfer.
  INSERT INTO public.affiliate_payouts (
    affiliate_id,
    amount_paise,
    ledger_currency,
    payout_currency,
    exchange_rate,
    payout_fee,
    payout_amount,
    status,
    payment_reference,
    notes,
    created_by,
    paid_at
  )
  VALUES (
    p_affiliate_id,
    v_net_payout,
    'INR',
    v_payout_currency,
    p_exchange_rate,
    p_payout_fee,
    v_payout_amount,
    'paid',
    trim(p_payment_reference),
    p_notes,
    v_created_by,
    now()
  )
  RETURNING id INTO v_payout_id;

  -- Each item records the full commission amount consumed by this
  -- payout, before recovery offsets.
  FOR v_i IN 1..array_length(v_commission_ids, 1)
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
      p_affiliate_id,
      v_commission_amounts[v_i]
    );

    SELECT COALESCE(SUM(amount_paise), 0)
    INTO v_adjustments
    FROM public.affiliate_commission_adjustments
    WHERE commission_id = v_commission_ids[v_i];

    UPDATE public.affiliate_commissions
    SET
      status = CASE
        WHEN v_adjustments >= commission_amount_paise
          THEN 'reversed'
        WHEN v_adjustments > 0
          THEN 'partially_reversed'
        ELSE 'paid'
      END,
      updated_at = now()
    WHERE id = v_commission_ids[v_i];
  END LOOP;

  -- Record recovery offset only after the payout has been recorded.
  IF v_recovery_offset > 0 THEN
    INSERT INTO public.affiliate_balance_ledger (
      affiliate_id,
      entry_type,
      amount_paise,
      reference_id,
      payout_id,
      reason,
      created_by
    )
    VALUES (
      p_affiliate_id,
      'payout_offset',
      v_recovery_offset,
      'payout:' || v_payout_id::text,
      v_payout_id,
      'Recovery deducted from affiliate payout',
      v_created_by
    );
  END IF;

  INSERT INTO public.affiliate_audit_logs (
    affiliate_id,
    actor_user_id,
    action,
    details
  )
  VALUES (
    p_affiliate_id,
    v_created_by,
    'affiliate_payout_recorded',
    jsonb_build_object(
      'payout_id', v_payout_id,
      'payment_reference', trim(p_payment_reference),
      'gross_commissions_paise', v_total_commissions,
      'recovery_offset_paise', v_recovery_offset,
      'net_payout_paise', v_net_payout,
      'payout_currency', v_payout_currency,
      'exchange_rate', p_exchange_rate,
      'payout_fee', p_payout_fee,
      'payout_amount', v_payout_amount,
      'commission_count', array_length(v_commission_ids, 1)
    )
  );

  RETURN QUERY
    SELECT
      'payout_recorded'::text,
      v_payout_id,
      v_net_payout,
      v_recovery_offset;
END;
$$;

REVOKE ALL ON FUNCTION
  public.record_affiliate_payout(
    uuid, uuid, text, text, numeric, numeric, text
  )
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
  public.record_affiliate_payout(
    uuid, uuid, text, text, numeric, numeric, text
  )
TO service_role;

COMMIT;
