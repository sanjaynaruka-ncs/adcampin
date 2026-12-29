-- Stores successful, administrator-generated Google Ads deletion previews.
-- A preview can authorize only one processing attempt and expires after 15 minutes.

CREATE TABLE public.google_ads_deletion_preview_authorizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

  request_id uuid NOT NULL
    REFERENCES public.google_ads_data_deletion_requests(id)
    ON DELETE CASCADE,

  organization_id uuid NOT NULL,
  requested_scope text NOT NULL
    CHECK (
      requested_scope IN (
        'connection_data',
        'campaign_data',
        'all_google_ads_data'
      )
    ),

  inventory jsonb NOT NULL,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '15 minutes'),

  confirmed_by uuid,
  confirmed_at timestamptz,

  CONSTRAINT google_ads_deletion_preview_expiry_check
    CHECK (expires_at > created_at)
);

CREATE INDEX google_ads_deletion_preview_request_idx
  ON public.google_ads_deletion_preview_authorizations
  (request_id, created_at DESC);

ALTER TABLE public.google_ads_deletion_preview_authorizations
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.google_ads_deletion_preview_authorizations
  FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT
  ON public.google_ads_deletion_preview_authorizations
  TO service_role;


-- The existing two-argument processor must no longer be directly callable
-- by service_role. The new confirmation function calls it internally.

REVOKE EXECUTE
  ON FUNCTION public.process_google_ads_data_deletion_request(uuid, uuid)
  FROM PUBLIC, anon, authenticated, service_role;


CREATE OR REPLACE FUNCTION public.confirm_google_ads_data_deletion_request(
  p_request_id uuid,
  p_preview_id uuid,
  p_actor uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private, pg_temp
AS $function$
DECLARE
  v_request public.google_ads_data_deletion_requests%ROWTYPE;
  v_preview public.google_ads_deletion_preview_authorizations%ROWTYPE;
  v_result jsonb;
BEGIN
  IF p_request_id IS NULL
     OR p_preview_id IS NULL
     OR p_actor IS NULL THEN
    RAISE EXCEPTION 'Request, preview and administrator IDs are required.';
  END IF;

  -- Lock the request to prevent concurrent confirmation attempts.
  SELECT *
  INTO v_request
  FROM public.google_ads_data_deletion_requests
  WHERE id = p_request_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Google Ads deletion request not found.';
  END IF;

  -- A fresh preview is required. Legacy processing requests cannot bypass it.
  IF v_request.status <> 'verified' THEN
    RAISE EXCEPTION 'Deletion request must be verified before confirmation.';
  END IF;

  IF v_request.verified_by IS NULL
     OR v_request.verified_at IS NULL THEN
    RAISE EXCEPTION 'Deletion request has not been verified.';
  END IF;

  -- Lock the exact preview authorization.
  SELECT *
  INTO v_preview
  FROM public.google_ads_deletion_preview_authorizations
  WHERE id = p_preview_id
    AND request_id = p_request_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'A valid deletion impact preview is required.';
  END IF;

  IF v_preview.organization_id <> v_request.organization_id
     OR v_preview.requested_scope <> v_request.requested_scope THEN
    RAISE EXCEPTION 'Preview does not match the deletion request.';
  END IF;

  IF v_preview.created_by <> p_actor THEN
    RAISE EXCEPTION 'Only the administrator who generated the preview can confirm it.';
  END IF;

  IF v_preview.confirmed_at IS NOT NULL THEN
    RAISE EXCEPTION 'This preview authorization has already been used.';
  END IF;

  IF v_preview.expires_at <= now() THEN
    RAISE EXCEPTION 'The deletion preview has expired. Generate a new preview.';
  END IF;

  -- Consume the authorization inside this transaction.
  UPDATE public.google_ads_deletion_preview_authorizations
  SET
    confirmed_by = p_actor,
    confirmed_at = now()
  WHERE id = p_preview_id
    AND confirmed_at IS NULL;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Preview authorization could not be consumed.';
  END IF;

  -- The status transition is now restricted to this confirmation function.
  UPDATE public.google_ads_data_deletion_requests
  SET
    status = 'processing',
    last_action_by = p_actor,
    updated_at = now()
  WHERE id = p_request_id
    AND status = 'verified';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Deletion request status changed concurrently.';
  END IF;

  -- Invoke the existing processor. Any failure rolls back the preview
  -- consumption and status transition as part of this same transaction.
  SELECT public.process_google_ads_data_deletion_request(
    p_request_id,
    p_actor
  )
  INTO v_result;

  RETURN v_result;
END;
$function$;


REVOKE ALL
  ON FUNCTION public.confirm_google_ads_data_deletion_request(uuid, uuid, uuid)
  FROM PUBLIC, anon, authenticated;

GRANT EXECUTE
  ON FUNCTION public.confirm_google_ads_data_deletion_request(uuid, uuid, uuid)
  TO service_role;