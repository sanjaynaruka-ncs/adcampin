ALTER TABLE public.google_ads_data_deletion_requests
ADD COLUMN IF NOT EXISTS last_action_by uuid
REFERENCES auth.users(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS public.google_ads_data_deletion_request_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

  request_id uuid NOT NULL
    REFERENCES public.google_ads_data_deletion_requests(id)
    ON DELETE RESTRICT,

  event_type text NOT NULL
    CHECK (event_type IN ('request_submitted', 'status_changed')),

  from_status text,
  to_status text NOT NULL,

  actor_user_id uuid
    REFERENCES auth.users(id) ON DELETE SET NULL,

  event_notes text,

  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS google_ads_deletion_events_request_idx
  ON public.google_ads_data_deletion_request_events
  (request_id, created_at);

ALTER TABLE public.google_ads_data_deletion_request_events
ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.google_ads_data_deletion_request_events
FROM anon, authenticated;

GRANT SELECT, INSERT ON public.google_ads_data_deletion_request_events
TO service_role;

CREATE OR REPLACE FUNCTION public.log_google_ads_deletion_request_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.google_ads_data_deletion_request_events (
      request_id,
      event_type,
      from_status,
      to_status,
      actor_user_id,
      event_notes
    )
    VALUES (
      NEW.id,
      'request_submitted',
      NULL,
      NEW.status,
      NEW.requested_by,
      NEW.request_notes
    );

    RETURN NEW;
  END IF;

  IF OLD.status IS DISTINCT FROM NEW.status THEN
    INSERT INTO public.google_ads_data_deletion_request_events (
      request_id,
      event_type,
      from_status,
      to_status,
      actor_user_id,
      event_notes
    )
    VALUES (
      NEW.id,
      'status_changed',
      OLD.status,
      NEW.status,
      COALESCE(NEW.last_action_by, NEW.verified_by, NEW.requested_by),
      NEW.admin_notes
    );
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS
  google_ads_deletion_request_audit_trigger
ON public.google_ads_data_deletion_requests;

CREATE TRIGGER google_ads_deletion_request_audit_trigger
AFTER INSERT OR UPDATE ON public.google_ads_data_deletion_requests
FOR EACH ROW
EXECUTE FUNCTION public.log_google_ads_deletion_request_event();

COMMENT ON TABLE public.google_ads_data_deletion_request_events IS
  'Append-only event history for Google Ads data deletion requests.';