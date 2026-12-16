
-- Update campaign AI credit costs.
-- Campaign Analysis = 50 credits.
-- Campaign Creation = 100 credits.
--
-- Existing reservation, commit and refund behavior remains unchanged.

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
    WHEN 'campaign_plan' THEN 50
    WHEN 'campaign_build' THEN 100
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
