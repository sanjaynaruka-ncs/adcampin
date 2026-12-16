
BEGIN;

CREATE OR REPLACE FUNCTION public.reverse_affiliate_commission_for_chargeback(
  p_razorpay_payment_id text,
  p_chargeback_id text,
  p_source_amount_paise bigint,
  p_reason text DEFAULT 'Razorpay chargeback lost'
)
RETURNS TABLE (
  result text,
  adjustment_id uuid
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_commission public.affiliate_commissions%ROWTYPE;
  v_payment_total_paise bigint;

  v_existing_event public.affiliate_chargeback_events%ROWTYPE;

  v_existing_source bigint;
  v_existing_reversal bigint;
  v_target_reversal bigint;

  v_total_adjustments bigint;
  v_remaining_commission bigint;
  v_calculated_reversal bigint;
  v_adjustment_amount bigint;

  v_adjustment_id uuid;
  v_event_id uuid;
  v_was_paid boolean;
BEGIN
  IF p_razorpay_payment_id IS NULL
    OR length(trim(p_razorpay_payment_id)) = 0
    OR p_chargeback_id IS NULL
    OR length(trim(p_chargeback_id)) = 0
    OR p_source_amount_paise IS NULL
    OR p_source_amount_paise <= 0
  THEN
    RAISE EXCEPTION 'Invalid chargeback input';
  END IF;

  -- Lock the commission to serialize chargebacks for this payment.
  SELECT *
  INTO v_commission
  FROM public.affiliate_commissions
  WHERE razorpay_payment_id = p_razorpay_payment_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT 'commission_not_found'::text, NULL::uuid;
    RETURN;
  END IF;

  -- Read the original customer payment amount.
  SELECT amount::bigint * 100
  INTO v_payment_total_paise
  FROM public.payments
  WHERE razorpay_payment_id = p_razorpay_payment_id;

  IF v_payment_total_paise IS NULL
    OR v_payment_total_paise <= 0
    OR p_source_amount_paise > v_payment_total_paise
  THEN
    RAISE EXCEPTION 'Invalid chargeback amount';
  END IF;

  -- Check dispute idempotency and ensure it belongs to this payment.
  SELECT *
  INTO v_existing_event
  FROM public.affiliate_chargeback_events
  WHERE dispute_id = p_chargeback_id;

  IF FOUND THEN
    IF v_existing_event.razorpay_payment_id <> p_razorpay_payment_id
      OR v_existing_event.commission_id <> v_commission.id
    THEN
      RAISE EXCEPTION 'Chargeback ID belongs to a different payment';
    END IF;

    RETURN QUERY
      SELECT 'already_processed'::text, NULL::uuid;
    RETURN;
  END IF;

  -- Calculate cumulative proportional reversal from all recorded events.
  SELECT
    COALESCE(SUM(source_amount_paise), 0),
    COALESCE(SUM(commission_reversal_paise), 0)
  INTO
    v_existing_source,
    v_existing_reversal
  FROM public.affiliate_chargeback_events
  WHERE commission_id = v_commission.id;

  IF v_existing_source + p_source_amount_paise > v_payment_total_paise
  THEN
    RAISE EXCEPTION 'Total chargebacks exceed original payment';
  END IF;

  v_target_reversal :=
    round(
      v_commission.commission_amount_paise::numeric
      * (v_existing_source + p_source_amount_paise)
      / v_payment_total_paise
    )::bigint;

  v_calculated_reversal :=
    GREATEST(v_target_reversal - v_existing_reversal, 0);

  -- Respect all existing adjustments, including manual reversals.
  SELECT COALESCE(SUM(amount_paise), 0)
  INTO v_total_adjustments
  FROM public.affiliate_commission_adjustments
  WHERE commission_id = v_commission.id;

  v_remaining_commission :=
    v_commission.commission_amount_paise - v_total_adjustments;

  v_adjustment_amount :=
    LEAST(v_calculated_reversal, v_remaining_commission);

  -- Was this commission actually included in a completed payout?
  SELECT EXISTS (
    SELECT 1
    FROM public.affiliate_payout_items pi
    INNER JOIN public.affiliate_payouts p
      ON p.id = pi.payout_id
      AND p.affiliate_id = pi.affiliate_id
    WHERE pi.commission_id = v_commission.id
      AND pi.affiliate_id = v_commission.affiliate_id
      AND p.status = 'paid'
  )
  INTO v_was_paid;

  -- Always preserve the chargeback event, including zero-paise rounding.
  INSERT INTO public.affiliate_chargeback_events (
    commission_id,
    affiliate_id,
    razorpay_payment_id,
    dispute_id,
    source_amount_paise,
    commission_reversal_paise
  )
  VALUES (
    v_commission.id,
    v_commission.affiliate_id,
    p_razorpay_payment_id,
    p_chargeback_id,
    p_source_amount_paise,
    v_adjustment_amount
  )
  RETURNING id INTO v_event_id;

  -- Create a commission adjustment only when there is an amount to reverse.
  IF v_adjustment_amount > 0 THEN
    INSERT INTO public.affiliate_commission_adjustments (
      commission_id,
      adjustment_type,
      amount_paise,
      source_amount_paise,
      reason,
      reference_id
    )
    VALUES (
      v_commission.id,
      'chargeback',
      v_adjustment_amount,
      p_source_amount_paise,
      COALESCE(
        NULLIF(trim(p_reason), ''),
        'Razorpay chargeback lost'
      ),
      p_chargeback_id
    )
    RETURNING id INTO v_adjustment_id;
  END IF;

  -- Recover money only if the commission was already paid.
  IF v_was_paid AND v_adjustment_amount > 0 THEN
    INSERT INTO public.affiliate_balance_ledger (
      affiliate_id,
      entry_type,
      amount_paise,
      reference_id,
      chargeback_event_id,
      reason
    )
    VALUES (
      v_commission.affiliate_id,
      'chargeback_recovery',
      v_adjustment_amount,
      'chargeback:' || p_chargeback_id,
      v_event_id,
      COALESCE(
        NULLIF(trim(p_reason), ''),
        'Recovery of previously paid commission'
      )
    );
  END IF;

  -- Keep the commission status consistent with total adjustments.
  UPDATE public.affiliate_commissions
  SET
    status = CASE
      WHEN v_total_adjustments + v_adjustment_amount
        >= commission_amount_paise
      THEN 'reversed'
      ELSE 'partially_reversed'
    END,
    updated_at = now()
  WHERE id = v_commission.id;

  INSERT INTO public.affiliate_audit_logs (
    affiliate_id,
    action,
    details
  )
  VALUES (
    v_commission.affiliate_id,
    'affiliate_commission_chargeback_reversed',
    jsonb_build_object(
      'commission_id', v_commission.id,
      'razorpay_payment_id', p_razorpay_payment_id,
      'chargeback_id', p_chargeback_id,
      'source_amount_paise', p_source_amount_paise,
      'reversed_commission_paise', v_adjustment_amount,
      'previously_paid', v_was_paid,
      'recovery_created', (
        v_was_paid AND v_adjustment_amount > 0
      ),
      'adjustment_id', v_adjustment_id,
      'chargeback_event_id', v_event_id
    )
  );

  RETURN QUERY
    SELECT
      CASE
        WHEN v_adjustment_amount = 0 THEN 'recorded_zero_reversal'
        WHEN v_was_paid THEN 'reversed_with_recovery'
        ELSE 'reversed'
      END::text,
      v_adjustment_id;
END;
$$;

REVOKE ALL ON FUNCTION
  public.reverse_affiliate_commission_for_chargeback(
    text, text, bigint, text
  )
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
  public.reverse_affiliate_commission_for_chargeback(
    text, text, bigint, text
  )
TO service_role;

COMMIT;
