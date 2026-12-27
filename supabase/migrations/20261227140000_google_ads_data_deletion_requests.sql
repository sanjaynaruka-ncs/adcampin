
-- ============================================================================
-- Google Ads Data Deletion Requests
-- Tracks verified customer deletion requests.
-- This migration does NOT delete existing Google Ads data.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.google_ads_data_deletion_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

  organization_id uuid NOT NULL
    REFERENCES public.organizations(id)
    ON DELETE RESTRICT,

  requested_by uuid
    REFERENCES auth.users(id)
    ON DELETE SET NULL,

  requester_email text NOT NULL,

  requested_scope text NOT NULL DEFAULT 'all_google_ads_data'
    CHECK (
      requested_scope IN (
        'connection_data',
        'campaign_data',
        'all_google_ads_data'
      )
    ),

  status text NOT NULL DEFAULT 'pending_verification'
    CHECK (
      status IN (
        'pending_verification',
        'verified',
        'processing',
        'completed',
        'rejected'
      )
    ),

  request_notes text,

  admin_notes text,

  verified_by uuid
    REFERENCES auth.users(id)
    ON DELETE SET NULL,

  verified_at timestamptz,

  processed_by uuid
    REFERENCES auth.users(id)
    ON DELETE SET NULL,

  processed_at timestamptz,

  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  CHECK (
    status <> 'verified'
    OR (verified_by IS NOT NULL AND verified_at IS NOT NULL)
  ),

  CHECK (
    status <> 'completed'
    OR (processed_by IS NOT NULL AND processed_at IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS google_ads_deletion_requests_org_idx
  ON public.google_ads_data_deletion_requests (
    organization_id,
    created_at DESC
  );

CREATE INDEX IF NOT EXISTS google_ads_deletion_requests_status_idx
  ON public.google_ads_data_deletion_requests (
    status,
    created_at
  );

ALTER TABLE public.google_ads_data_deletion_requests
  ENABLE ROW LEVEL SECURITY;

-- Requests are managed server-side using the service-role client.
REVOKE ALL ON public.google_ads_data_deletion_requests
  FROM anon, authenticated;

GRANT SELECT, INSERT, UPDATE
  ON public.google_ads_data_deletion_requests
  TO service_role;

COMMENT ON TABLE public.google_ads_data_deletion_requests IS
  'Tracks verified Google Ads data deletion requests. Does not itself perform deletion.';
