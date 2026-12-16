BEGIN;

CREATE OR REPLACE FUNCTION public.process_affiliate_commission(
p_razorpay_payment_id text,
  p_razorpay_order_id text,
  p_referred_user_id uuid,
  p_plan text,
  p_billing text,
  p_base_amount_paise bigint,
  p_total_amount_paise bigint
)
RETURNS TABLE (
  result text,
  created_commission_id uuid
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_payment public.payments%ROWTYPE;
  v_referral public.affiliate_referrals%ROWTYPE;
  v_affiliate_status text;
  v_eligible_until timestamptz;
  v_commission_id uuid;
  v_commission_amount bigint;
  v_payment_created_at timestamptz;
BEGIN
  -- Validate required inputs.
  IF p_razorpay_payment_id IS NULL
     OR p_razorpay_order_id IS NULL
     OR p_referred_user_id IS NULL
     OR p_plan IS NULL
     OR p_plan NOT IN ('starter', 'growth', 'pro')
     OR p_billing IS NULL
     OR p_billing NOT IN ('monthly', 'yearly')
     OR p_base_amount_paise IS NULL
     OR p_total_amount_paise IS NULL
     OR p_base_amount_paise <= 0
     OR p_total_amount_paise < p_base_amount_paise
  THEN
    RAISE EXCEPTION 'Invalid affiliate commission input';
  END IF;

  -- Lock and verify the already-activated payment.
  SELECT *
  INTO v_payment
  FROM public.payments
  WHERE razorpay_payment_id = p_razorpay_payment_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT 'payment_not_found'::text, NULL::uuid;
    RETURN;
  END IF;

  IF v_payment.created_at IS NULL THEN
    RAISE EXCEPTION 'Payment creation timestamp is missing';
  END IF;

  v_payment_created_at := v_payment.created_at;

  IF v_payment.user_id IS DISTINCT FROM p_referred_user_id
     OR v_payment.razorpay_order_id IS DISTINCT FROM p_razorpay_order_id
     OR v_payment.plan IS DISTINCT FROM p_plan
     OR v_payment.billing IS DISTINCT FROM p_billing
     OR (v_payment.amount::bigint * 100)
        IS DISTINCT FROM p_total_amount_paise
  THEN
    RAISE EXCEPTION 'Affiliate commission payment verification failed';
  END IF;

  -- Lock the referral to serialize first-payment window creation.
  SELECT *
  INTO v_referral
  FROM public.affiliate_referrals
  WHERE referred_user_id = p_referred_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT 'no_referral'::text, NULL::uuid;
    RETURN;
  END IF;

  -- Only currently approved affiliates earn new commissions.
  SELECT a.status
  INTO v_affiliate_status
  FROM public.affiliates a
  WHERE a.id = v_referral.affiliate_id;

  IF v_affiliate_status IS DISTINCT FROM 'approved' THEN
    RETURN QUERY SELECT 'affiliate_not_approved'::text, NULL::uuid;
    RETURN;
  END IF;

  -- Start the 12-month window on the first eligible successful payment.
  IF v_referral.first_payment_at IS NULL THEN
    v_eligible_until := v_payment_created_at + interval '12 months';

    UPDATE public.affiliate_referrals
    SET
      first_payment_at = v_payment_created_at,
      commission_eligible_until = v_eligible_until
    WHERE id = v_referral.id;
  ELSE
    v_eligible_until := v_referral.commission_eligible_until;
  END IF;

  -- The payment must fall within the referral's 12-month window.
  IF v_eligible_until IS NULL
     OR v_payment_created_at > v_eligible_until
  THEN
    RETURN QUERY SELECT 'eligibility_expired'::text, NULL::uuid;
    RETURN;
  END IF;

  -- Calculate exactly 10% of the pre-GST amount.
  v_commission_amount :=
    round(p_base_amount_paise::numeric * 1000 / 10000)::bigint;

  IF v_commission_amount <= 0 THEN
    RETURN QUERY SELECT 'commission_below_one_paise'::text, NULL::uuid;
    RETURN;
  END IF;

  -- Unique Razorpay payment ID makes processing idempotent.
  INSERT INTO public.affiliate_commissions (
    affiliate_id,
    referral_id,
    referred_user_id,
    razorpay_payment_id,
    plan,
    billing,
    base_amount_paise,
    commission_rate_bps,
    commission_amount_paise,
    currency,
    status,
    hold_until
  )
  VALUES (
    v_referral.affiliate_id,
    v_referral.id,
    p_referred_user_id,
    p_razorpay_payment_id,
    p_plan,
    p_billing,
    p_base_amount_paise,
    1000,
    v_commission_amount,
    'INR',
    'pending',
    v_payment_created_at + interval '30 days'
  )
  ON CONFLICT (razorpay_payment_id) DO NOTHING
  RETURNING id INTO v_commission_id;

  IF v_commission_id IS NULL THEN
    RETURN QUERY SELECT 'already_exists'::text, NULL::uuid;
    RETURN;
  END IF;

  RETURN QUERY SELECT 'created'::text, v_commission_id;
END;
$$;

-- Only trusted server-side code may execute this function.
REVOKE ALL ON FUNCTION public.process_affiliate_commission(
  text, text, uuid, text, text, bigint, bigint
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.process_affiliate_commission(
  text, text, uuid, text, text, bigint, bigint
) TO service_role;

COMMIT;