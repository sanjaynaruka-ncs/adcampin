CREATE OR REPLACE FUNCTION public.admin_update_affiliate_status(
  p_affiliate_id uuid,
  p_status text,
  p_actor_user_id uuid,
  p_rejection_reason text DEFAULT NULL
)
RETURNS public.affiliates
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_affiliate public.affiliates;
  v_previous_status text;
  v_affiliate_code text;
BEGIN
  IF p_status NOT IN ('approved', 'rejected', 'suspended') THEN
    RAISE EXCEPTION 'invalid_affiliate_status';
  END IF;

  IF p_status = 'rejected'
     AND NULLIF(trim(p_rejection_reason), '') IS NULL THEN
    RAISE EXCEPTION 'rejection_reason_required';
  END IF;

  IF length(coalesce(p_rejection_reason, '')) > 1000 THEN
    RAISE EXCEPTION 'rejection_reason_too_long';
  END IF;

  SELECT *
  INTO v_affiliate
  FROM public.affiliates
  WHERE id = p_affiliate_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'affiliate_not_found';
  END IF;

  v_previous_status := v_affiliate.status;

  IF v_previous_status = p_status THEN
    RETURN v_affiliate;
  END IF;

  IF NOT (
    (v_previous_status = 'pending' AND p_status IN ('approved', 'rejected'))
    OR (v_previous_status = 'approved' AND p_status = 'suspended')
    OR (v_previous_status = 'suspended' AND p_status = 'approved')
  ) THEN
    RAISE EXCEPTION 'invalid_affiliate_status_transition';
  END IF;

  v_affiliate_code := v_affiliate.affiliate_code;

  IF p_status = 'approved' AND v_affiliate_code IS NULL THEN
    LOOP
      v_affiliate_code :=
        upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 16));

      EXIT WHEN NOT EXISTS (
        SELECT 1
        FROM public.affiliates
        WHERE affiliate_code = v_affiliate_code
      );
    END LOOP;
  END IF;

  UPDATE public.affiliates
  SET
    status = p_status,
    affiliate_code = v_affiliate_code,
    reviewed_at = now(),
    reviewed_by = p_actor_user_id,
    rejection_reason = CASE
      WHEN p_status = 'rejected' THEN trim(p_rejection_reason)
      ELSE NULL
    END,
    updated_at = now()
  WHERE id = p_affiliate_id
  RETURNING * INTO v_affiliate;

  INSERT INTO public.affiliate_audit_logs (
    affiliate_id,
    actor_user_id,
    action,
    details
  )
  VALUES (
    p_affiliate_id,
    p_actor_user_id,
    'affiliate_' || p_status,
    jsonb_build_object(
      'previous_status', v_previous_status,
      'new_status', p_status,
      'rejection_reason',
        CASE WHEN p_status = 'rejected'
          THEN trim(p_rejection_reason)
          ELSE NULL
        END,
      'affiliate_code', v_affiliate.affiliate_code
    )
  );

  RETURN v_affiliate;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_update_affiliate_status(
  uuid, text, uuid, text
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.admin_update_affiliate_status(
  uuid, text, uuid, text
) TO service_role;
