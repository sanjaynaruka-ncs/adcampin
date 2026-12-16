
-- AdCampin subscription and billing foundation
-- Preserves historical payments and existing Trial records.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS subscription_status text
    NOT NULL DEFAULT 'inactive',
  ADD COLUMN IF NOT EXISTS billing_cycle text,
  ADD COLUMN IF NOT EXISTS next_credit_at timestamptz,
  ADD COLUMN IF NOT EXISTS subscription_payment_id text,
  ADD COLUMN IF NOT EXISTS expiry_reminder_sent_at timestamptz,
  ADD COLUMN IF NOT EXISTS expiry_reminder_claimed_at timestamptz;

ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS invoice_number text,
  ADD COLUMN IF NOT EXISTS user_id uuid
    REFERENCES public.profiles(id) ON DELETE SET NULL;

-- Backfill status without changing existing plans, credits or expiry dates.
UPDATE public.profiles
SET subscription_status = CASE
  WHEN plan IN ('starter', 'growth', 'pro', 'trial')
       AND plan_expires_at > now()
    THEN 'active'
  WHEN plan IN ('starter', 'growth', 'pro', 'trial')
       AND plan_expires_at IS NOT NULL
       AND plan_expires_at <= now()
    THEN 'expired'
  ELSE 'inactive'
END;

ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_subscription_status_check;

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_subscription_status_check
  CHECK (subscription_status IN ('active', 'expired', 'inactive'));

ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_billing_cycle_check;

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_billing_cycle_check
  CHECK (billing_cycle IS NULL OR billing_cycle IN ('monthly', 'yearly'));

-- Globally unique invoice sequence shared by both payment handlers.
CREATE SEQUENCE IF NOT EXISTS public.adcampin_invoice_number_seq
  START WITH 1
  INCREMENT BY 1
  NO CYCLE;

CREATE UNIQUE INDEX IF NOT EXISTS payments_invoice_number_unique
  ON public.payments (invoice_number)
  WHERE invoice_number IS NOT NULL;

-- One record per monthly credit grant for a paid subscription.
CREATE TABLE IF NOT EXISTS public.subscription_credit_grants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  razorpay_payment_id text NOT NULL
    REFERENCES public.payments(razorpay_payment_id),
  grant_number integer NOT NULL CHECK (grant_number BETWEEN 1 AND 12),
  plan text NOT NULL CHECK (plan IN ('starter', 'growth', 'pro')),
  credits integer NOT NULL CHECK (credits > 0),
  granted_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (razorpay_payment_id, grant_number)
);

CREATE INDEX IF NOT EXISTS subscription_credit_grants_user_idx
  ON public.subscription_credit_grants (user_id, granted_at DESC);

ALTER TABLE public.subscription_credit_grants ENABLE ROW LEVEL SECURITY;

-- Only service-role/server-side code should write to this ledger.
-- No browser-facing policies are added.

CREATE OR REPLACE FUNCTION public.activate_paid_subscription(
  p_user_id uuid,
  p_user_email text,
  p_plan text,
  p_billing text,
  p_amount integer,
  p_razorpay_payment_id text,
  p_razorpay_order_id text
)
RETURNS TABLE (
  processed boolean,
  payment_record_id uuid,
  invoice_number text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_credits integer;
  v_expiry timestamptz;
  v_next_credit_at timestamptz;
  v_payment_record_id uuid;
  v_invoice_number text;
  v_existing_user_id uuid;
  v_existing_email text;
  v_existing_plan text;
  v_existing_billing text;
  v_existing_amount integer;
  v_existing_order_id text;
  v_existing_invoice_number text;
  v_existing_grant_exists boolean;
  v_now timestamptz := now();
BEGIN
  IF p_plan IS NULL
     OR p_plan NOT IN ('starter', 'growth', 'pro') THEN
    RAISE EXCEPTION 'Unsupported subscription plan';
  END IF;

  IF p_billing IS NULL
     OR p_billing NOT IN ('monthly', 'yearly') THEN
    RAISE EXCEPTION 'Invalid billing cycle';
  END IF;

  IF p_amount IS NULL OR p_amount <= 0 THEN
    RAISE EXCEPTION 'Invalid payment amount';
  END IF;

  IF p_razorpay_payment_id IS NULL
     OR length(trim(p_razorpay_payment_id)) = 0 THEN
    RAISE EXCEPTION 'Payment ID is required';
  END IF;

  IF p_razorpay_order_id IS NULL
     OR length(trim(p_razorpay_order_id)) = 0 THEN
    RAISE EXCEPTION 'Order ID is required';
  END IF;

  IF p_user_id IS NULL
     OR p_user_email IS NULL
     OR length(trim(p_user_email)) = 0 THEN
    RAISE EXCEPTION 'User information is required';
  END IF;

  v_credits := CASE p_plan
    WHEN 'starter' THEN 3000
    WHEN 'growth' THEN 8000
    WHEN 'pro' THEN 18000
  END;

  v_expiry := CASE p_billing
    WHEN 'monthly' THEN v_now + interval '1 month'
    WHEN 'yearly' THEN v_now + interval '1 year'
  END;

  v_next_credit_at := CASE p_billing
    WHEN 'yearly' THEN v_now + interval '1 month'
    ELSE NULL
  END;

  -- Generate a unique invoice number using India calendar date.
  v_invoice_number := format(
    'ADC-%s-%s',
    to_char(v_now AT TIME ZONE 'Asia/Kolkata', 'YYYYMMDD'),
    lpad(
      nextval('public.adcampin_invoice_number_seq')::text,
      6,
      '0'
    )
  );

  INSERT INTO public.payments (
    user_id,
    user_email,
    plan,
    billing,
    amount,
    razorpay_payment_id,
    razorpay_order_id,
    invoice_number
  )
  VALUES (
    p_user_id,
    p_user_email,
    p_plan,
    p_billing,
    p_amount,
    p_razorpay_payment_id,
    p_razorpay_order_id,
    v_invoice_number
  )
  ON CONFLICT (razorpay_payment_id) DO NOTHING
  RETURNING id INTO v_payment_record_id;

  -- Validate duplicate payment IDs before treating them as processed.
  IF v_payment_record_id IS NULL THEN
    SELECT
      user_id,
      user_email,
      plan,
      billing,
      amount,
      razorpay_order_id,
      invoice_number
    INTO
      v_existing_user_id,
      v_existing_email,
      v_existing_plan,
      v_existing_billing,
      v_existing_amount,
      v_existing_order_id,
      v_existing_invoice_number
    FROM public.payments
    WHERE razorpay_payment_id = p_razorpay_payment_id
    FOR UPDATE;

    IF NOT FOUND
       OR (
         v_existing_user_id IS NOT NULL
         AND v_existing_user_id IS DISTINCT FROM p_user_id
       )
       OR lower(coalesce(v_existing_email, ''))
          <> lower(p_user_email)
       OR v_existing_plan IS DISTINCT FROM p_plan
       OR v_existing_billing IS DISTINCT FROM p_billing
       OR v_existing_amount IS DISTINCT FROM p_amount
       OR v_existing_order_id IS DISTINCT FROM p_razorpay_order_id
    THEN
      RAISE EXCEPTION 'Payment ID conflicts with existing payment details';
    END IF;

    -- Associate a matching historical payment with its user if needed.
    IF v_existing_user_id IS NULL THEN
      UPDATE public.payments
      SET user_id = p_user_id
      WHERE razorpay_payment_id = p_razorpay_payment_id
        AND user_id IS NULL;
    END IF;

    -- Confirm that this payment has already granted subscription credits.
    SELECT EXISTS (
      SELECT 1
      FROM public.subscription_credit_grants
      WHERE razorpay_payment_id = p_razorpay_payment_id
    )
    INTO v_existing_grant_exists;

    IF NOT v_existing_grant_exists THEN
      RAISE EXCEPTION
        'Existing payment requires subscription reconciliation';
    END IF;

    RETURN QUERY
    SELECT false, NULL::uuid, v_existing_invoice_number;
    RETURN;
  END IF;

  UPDATE public.profiles
  SET
    plan = p_plan,
    ai_credits = v_credits,
    plan_expires_at = v_expiry,
    subscription_status = 'active',
    billing_cycle = p_billing,
    subscription_payment_id = p_razorpay_payment_id,
    next_credit_at = v_next_credit_at,
    expiry_reminder_sent_at = NULL,
    expiry_reminder_claimed_at = NULL
  WHERE id = p_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profile not found for payment activation';
  END IF;

  INSERT INTO public.subscription_credit_grants (
    user_id,
    razorpay_payment_id,
    grant_number,
    plan,
    credits
  )
  VALUES (
    p_user_id,
    p_razorpay_payment_id,
    1,
    p_plan,
    v_credits
  );

  RETURN QUERY
  SELECT true, v_payment_record_id, v_invoice_number;
END;
$$;

REVOKE ALL ON FUNCTION public.activate_paid_subscription(
  uuid, text, text, text, integer, text, text
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.activate_paid_subscription(
  uuid, text, text, text, integer, text, text
) TO service_role;

-- ============================================================
-- AI CREDIT RESERVATION LEDGER
-- Atomic deductions, successful commits and safe refunds.
-- ============================================================

CREATE TABLE IF NOT EXISTS public.ai_credit_reservations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  feature text NOT NULL CHECK (
    feature IN ('campaign_plan', 'campaign_build')
  ),
  credits integer NOT NULL CHECK (credits > 0),
  status text NOT NULL DEFAULT 'reserved' CHECK (
    status IN ('reserved', 'committed', 'refunded')
  ),
  created_at timestamptz NOT NULL DEFAULT now(),
  finalized_at timestamptz
);

CREATE INDEX IF NOT EXISTS ai_credit_reservations_user_idx
  ON public.ai_credit_reservations (user_id, created_at DESC);

ALTER TABLE public.ai_credit_reservations ENABLE ROW LEVEL SECURITY;


-- Reserve credits atomically.
-- Campaign Plan = 3 credits.
-- Build Campaign = 5 credits.

CREATE OR REPLACE FUNCTION public.reserve_ai_credits(
  p_user_id uuid,
  p_feature text
)
RETURNS TABLE (
  reservation_id uuid,
  remaining_credits integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_cost integer;
  v_balance integer;
  v_plan text;
  v_status text;
  v_expiry timestamptz;
  v_reservation_id uuid;
BEGIN
  IF p_user_id IS NULL THEN
    RAISE EXCEPTION 'User ID is required';
  END IF;

  v_cost := CASE p_feature
    WHEN 'campaign_plan' THEN 3
    WHEN 'campaign_build' THEN 5
    ELSE NULL
  END;

  IF v_cost IS NULL THEN
    RAISE EXCEPTION 'Unsupported AI feature';
  END IF;

  SELECT
    ai_credits,
    plan,
    subscription_status,
    plan_expires_at
  INTO
    v_balance,
    v_plan,
    v_status,
    v_expiry
  FROM public.profiles
  WHERE id = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'User profile not found';
  END IF;

  IF v_plan IS NULL
     OR v_plan NOT IN ('starter', 'growth', 'pro')
     OR v_status IS DISTINCT FROM 'active'
     OR v_expiry IS NULL
     OR v_expiry <= now()
  THEN
    RAISE EXCEPTION 'An active paid subscription is required';
  END IF;

  IF COALESCE(v_balance, 0) < v_cost THEN
    RAISE EXCEPTION 'Not enough AI credits';
  END IF;

  UPDATE public.profiles
  SET ai_credits = v_balance - v_cost
  WHERE id = p_user_id;

  INSERT INTO public.ai_credit_reservations (
    user_id,
    feature,
    credits
  )
  VALUES (
    p_user_id,
    p_feature,
    v_cost
  )
  RETURNING id INTO v_reservation_id;

  RETURN QUERY
  SELECT v_reservation_id, v_balance - v_cost;
END;
$$;


-- Commit a successful AI generation.
-- A reservation can only be committed once.

CREATE OR REPLACE FUNCTION public.commit_ai_credit_reservation(
  p_reservation_id uuid,
  p_user_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_updated integer;
BEGIN
  UPDATE public.ai_credit_reservations
  SET
    status = 'committed',
    finalized_at = now()
  WHERE id = p_reservation_id
    AND user_id = p_user_id
    AND status = 'reserved';

  GET DIAGNOSTICS v_updated = ROW_COUNT;

  RETURN v_updated = 1;
END;
$$;


-- Refund a failed AI generation.
-- The reservation can only be refunded once.
-- Expired subscriptions do not receive restored spendable credits.

CREATE OR REPLACE FUNCTION public.refund_ai_credit_reservation(
  p_reservation_id uuid,
  p_user_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_credits integer;
  v_updated integer;
BEGIN
  UPDATE public.ai_credit_reservations
  SET
    status = 'refunded',
    finalized_at = now()
  WHERE id = p_reservation_id
    AND user_id = p_user_id
    AND status = 'reserved'
  RETURNING credits INTO v_credits;

  GET DIAGNOSTICS v_updated = ROW_COUNT;

  IF v_updated = 0 THEN
    RETURN false;
  END IF;

  UPDATE public.profiles
  SET ai_credits = COALESCE(ai_credits, 0) + v_credits
  WHERE id = p_user_id
    AND subscription_status = 'active'
    AND plan IN ('starter', 'growth', 'pro')
    AND plan_expires_at > now();

  RETURN true;
END;
$$;


REVOKE ALL ON FUNCTION public.reserve_ai_credits(uuid, text)
  FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.commit_ai_credit_reservation(uuid, uuid)
  FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.refund_ai_credit_reservation(uuid, uuid)
  FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.reserve_ai_credits(uuid, text)
  TO service_role;

GRANT EXECUTE ON FUNCTION public.commit_ai_credit_reservation(uuid, uuid)
  TO service_role;

GRANT EXECUTE ON FUNCTION public.refund_ai_credit_reservation(uuid, uuid)
  TO service_role;


-- ============================================================
-- ANNUAL SUBSCRIPTION MONTHLY CREDIT GRANTS
-- Resets monthly credits at each anniversary; unused credits do not roll over.
-- ============================================================

CREATE OR REPLACE FUNCTION public.grant_due_annual_credits()
RETURNS TABLE (
  grants_processed integer,
  credits_granted integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_profile record;
  v_monthly_credits integer;
  v_grant_number integer;
  v_grants_processed integer := 0;
  v_credits_granted integer := 0;
BEGIN
  FOR v_profile IN
    SELECT
      p.id,
      p.plan,
      p.subscription_payment_id,
      p.next_credit_at,
      p.plan_expires_at
    FROM public.profiles p
    WHERE p.subscription_status = 'active'
      AND p.billing_cycle = 'yearly'
      AND p.plan IN ('starter', 'growth', 'pro')
      AND p.subscription_payment_id IS NOT NULL
      AND p.next_credit_at IS NOT NULL
      AND p.next_credit_at <= now()
      AND p.plan_expires_at > now()
    ORDER BY p.next_credit_at, p.id
    FOR UPDATE OF p SKIP LOCKED
  LOOP
    v_monthly_credits := CASE v_profile.plan
      WHEN 'starter' THEN 3000
      WHEN 'growth' THEN 8000
      WHEN 'pro' THEN 18000
    END;

    SELECT COALESCE(MAX(g.grant_number), 0) + 1
    INTO v_grant_number
    FROM public.subscription_credit_grants g
    WHERE g.razorpay_payment_id =
      v_profile.subscription_payment_id;

    WHILE v_grant_number <= 12
      AND v_profile.next_credit_at <= now()
      AND v_profile.next_credit_at < v_profile.plan_expires_at
    LOOP
      INSERT INTO public.subscription_credit_grants (
        user_id,
        razorpay_payment_id,
        grant_number,
        plan,
        credits
      )
      VALUES (
        v_profile.id,
        v_profile.subscription_payment_id,
        v_grant_number,
        v_profile.plan,
        v_monthly_credits
      )
      ON CONFLICT (razorpay_payment_id, grant_number)
      DO NOTHING;

      IF FOUND THEN
        UPDATE public.profiles
        SET
          ai_credits = v_monthly_credits,
          next_credit_at = next_credit_at + interval '1 month'
        WHERE id = v_profile.id;

        v_grants_processed := v_grants_processed + 1;
        v_credits_granted := v_credits_granted + v_monthly_credits;
      ELSE
        UPDATE public.profiles
        SET next_credit_at = next_credit_at + interval '1 month'
        WHERE id = v_profile.id;
      END IF;

      v_profile.next_credit_at :=
        v_profile.next_credit_at + interval '1 month';

      v_grant_number := v_grant_number + 1;
    END LOOP;

    IF v_grant_number > 12 THEN
      UPDATE public.profiles
      SET next_credit_at = NULL
      WHERE id = v_profile.id;
    END IF;
  END LOOP;

  RETURN QUERY
  SELECT v_grants_processed, v_credits_granted;
END;
$$;

REVOKE ALL ON FUNCTION public.grant_due_annual_credits()
  FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.grant_due_annual_credits()
  TO service_role;
