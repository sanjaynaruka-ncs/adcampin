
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
  v_existing_adjustment_id uuid;
  v_existing_chargeback_source bigint;
  v_existing_chargeback_commission bigint;
  v_target_chargeback_commission bigint;
  v_total_adjustments bigint;
  v_adjustment_amount bigint;
  v_remaining_commission bigint;
  v_adjustment_id uuid;
BEGIN
  IF p_razorpay_payment_id IS NULL
    OR p_chargeback_id IS NULL
    OR p_source_amount_paise IS NULL
    OR p_source_amount_paise <= 0
    OR length(trim(p_chargeback_id)) = 0
  THEN
    RAISE EXCEPTION 'Invalid chargeback input';
  END IF;

  SELECT *
  INTO v_commission
  FROM public.affiliate_commissions
  WHERE razorpay_payment_id = p_razorpay_payment_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT 'commission_not_found'::text, NULL::uuid;
    RETURN;
  END IF;

  SELECT (amount::bigint * 100)
  INTO v_payment_total_paise
  FROM public.payments
  WHERE razorpay_payment_id = p_razorpay_payment_id;

  IF v_payment_total_paise IS NULL
    OR p_source_amount_paise > v_payment_total_paise
  THEN
    RAISE EXCEPTION 'Invalid chargeback amount';
  END IF;

  SELECT id
  INTO v_existing_adjustment_id
  FROM public.affiliate_commission_adjustments
  WHERE adjustment_type = 'chargeback'
    AND reference_id = p_chargeback_id;

  IF v_existing_adjustment_id IS NOT NULL THEN
    RETURN QUERY
      SELECT 'already_processed'::text, v_existing_adjustment_id;
    RETURN;
  END IF;

  SELECT
    COALESCE(SUM(source_amount_paise), 0),
    COALESCE(SUM(amount_paise), 0)
  INTO
    v_existing_chargeback_source,
    v_existing_chargeback_commission
  FROM public.affiliate_commission_adjustments
  WHERE commission_id = v_commission.id
    AND adjustment_type = 'chargeback';

  IF v_existing_chargeback_source + p_source_amount_paise
    > v_payment_total_paise
  THEN
    RAISE EXCEPTION 'Total chargebacks exceed original payment';
  END IF;

  v_target_chargeback_commission :=
    round(
      v_commission.commission_amount_paise::numeric
      * (v_existing_chargeback_source + p_source_amount_paise)
      / v_payment_total_paise
    )::bigint;

  v_adjustment_amount :=
    v_target_chargeback_commission - v_existing_chargeback_commission;

  SELECT COALESCE(SUM(amount_paise), 0)
  INTO v_total_adjustments
  FROM public.affiliate_commission_adjustments
  WHERE commission_id = v_commission.id;

  v_remaining_commission :=
    v_commission.commission_amount_paise - v_total_adjustments;

  v_adjustment_amount :=
    LEAST(v_adjustment_amount, v_remaining_commission);

  IF v_adjustment_amount <= 0 THEN
    RETURN QUERY SELECT 'already_reversed'::text, NULL::uuid;
    RETURN;
  END IF;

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
    COALESCE(NULLIF(trim(p_reason), ''), 'Razorpay chargeback lost'),
    p_chargeback_id
  )
  RETURNING id INTO v_adjustment_id;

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
      'adjustment_id', v_adjustment_id
    )
  );

  RETURN QUERY SELECT 'reversed'::text, v_adjustment_id;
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
