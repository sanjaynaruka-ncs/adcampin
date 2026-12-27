BEGIN;

-- Google Ads deletion-request write guard.
-- Blocks new Google Ads data writes while a verified deletion request
-- is being processed. Does not delete or modify existing customer data.
-- Correct campaign_metrics organization lookup.
CREATE OR REPLACE FUNCTION public.google_ads_deletion_guard_org_id(
  p_table_name text,
  p_row jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_org_id uuid;
BEGIN
  CASE p_table_name
    WHEN 'platform_connections' THEN
      IF p_row->>'platform' = 'google_ads' THEN
        RETURN (p_row->>'organization_id')::uuid;
      END IF;

    WHEN 'ad_accounts' THEN
      IF p_row->>'platform' = 'google_ads' THEN
        RETURN (p_row->>'organization_id')::uuid;
      END IF;

    WHEN 'google_ads_campaign_operations' THEN
      RETURN (p_row->>'organization_id')::uuid;

    WHEN 'google_ads_video_assets' THEN
      SELECT aa.organization_id INTO v_org_id
      FROM public.ad_accounts aa
      WHERE aa.id = (p_row->>'ad_account_id')::uuid
        AND aa.organization_id = (p_row->>'organization_id')::uuid
        AND aa.platform = 'google_ads';

    WHEN 'ad_manager_campaigns' THEN
      SELECT aa.organization_id INTO v_org_id
      FROM public.ad_accounts aa
      WHERE aa.id = (p_row->>'ad_account_id')::uuid
        AND aa.platform = 'google_ads';

    WHEN 'campaign_metrics' THEN
      SELECT aa.organization_id INTO v_org_id
      FROM public.ad_manager_campaigns c
      JOIN public.ad_accounts aa ON aa.id = c.ad_account_id
      WHERE c.id = (p_row->>'campaign_id')::uuid
        AND aa.platform = 'google_ads';

    WHEN 'ad_groups' THEN
      SELECT aa.organization_id INTO v_org_id
      FROM public.ad_manager_campaigns c
      JOIN public.ad_accounts aa ON aa.id = c.ad_account_id
      WHERE c.id = (p_row->>'campaign_id')::uuid
        AND aa.platform = 'google_ads';

    WHEN 'ads' THEN
      SELECT aa.organization_id INTO v_org_id
      FROM public.ad_groups ag
      JOIN public.ad_manager_campaigns c ON c.id = ag.campaign_id
      JOIN public.ad_accounts aa ON aa.id = c.ad_account_id
      WHERE ag.id = (p_row->>'ad_group_id')::uuid
        AND aa.platform = 'google_ads';

    ELSE
      RAISE EXCEPTION 'Unsupported Google Ads guard table: %', p_table_name;
  END CASE;

  RETURN v_org_id;
END;
$$;

REVOKE ALL ON FUNCTION
  public.google_ads_deletion_guard_org_id(text, jsonb)
FROM PUBLIC, anon, authenticated;

-- Serialize deletion-request status changes with protected data writes.
CREATE OR REPLACE FUNCTION public.lock_google_ads_deletion_request_org()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF TG_OP = 'UPDATE'
     AND OLD.organization_id IS DISTINCT FROM NEW.organization_id THEN
    RAISE EXCEPTION 'Deletion request organization cannot be changed.';
  END IF;

  PERFORM pg_advisory_xact_lock(
    hashtextextended(NEW.organization_id::text, 20261227)
  );

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS google_ads_deletion_request_org_lock
ON public.google_ads_data_deletion_requests;

CREATE TRIGGER google_ads_deletion_request_org_lock
BEFORE INSERT OR UPDATE
ON public.google_ads_data_deletion_requests
FOR EACH ROW
EXECUTE FUNCTION public.lock_google_ads_deletion_request_org();

-- Protect Google Ads data writes.
CREATE OR REPLACE FUNCTION public.guard_google_ads_deletion_data_write()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_old_org_id uuid;
  v_new_org_id uuid;
  v_org_ids uuid[];
  v_org_id uuid;
  v_blocked boolean;
BEGIN
  -- Allow the existing disconnect operation to revoke credentials.
  -- JSON access is required because this trigger is shared across tables.
  IF TG_TABLE_NAME = 'platform_connections'
     AND TG_OP = 'UPDATE'
     AND (to_jsonb(NEW)->>'platform') = 'google_ads'
     AND (to_jsonb(NEW)->>'status') = 'revoked'
     AND to_jsonb(NEW)->>'oauth_email' IS NULL
     AND to_jsonb(NEW)->>'access_token_ciphertext' IS NULL
     AND to_jsonb(NEW)->>'refresh_token_ciphertext' IS NULL
     AND to_jsonb(NEW)->>'token_expires_at' IS NULL
     AND (to_jsonb(NEW)->'scopes') = '[]'::jsonb
     AND to_jsonb(NEW)->>'last_error' IS NULL
     AND (
       to_jsonb(NEW) - ARRAY[
         'status',
         'oauth_email',
         'access_token_ciphertext',
         'refresh_token_ciphertext',
         'token_expires_at',
         'scopes',
         'last_error',
         'updated_at'
       ]
     ) = (
       to_jsonb(OLD) - ARRAY[
         'status',
         'oauth_email',
         'access_token_ciphertext',
         'refresh_token_ciphertext',
         'token_expires_at',
         'scopes',
         'last_error',
         'updated_at'
       ]
     ) THEN
    RETURN NEW;
  END IF;

  -- Allow the existing disconnect operation to deactivate accounts.
  IF TG_TABLE_NAME = 'ad_accounts'
     AND TG_OP = 'UPDATE'
     AND (to_jsonb(NEW)->>'platform') = 'google_ads'
     AND (to_jsonb(NEW)->>'status') = 'inactive'
     AND to_jsonb(NEW)->>'login_customer_id' IS NULL
     AND (
       to_jsonb(NEW) - ARRAY[
         'status',
         'login_customer_id',
         'updated_at'
       ]
     ) = (
       to_jsonb(OLD) - ARRAY[
         'status',
         'login_customer_id',
         'updated_at'
       ]
     ) THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    v_old_org_id :=
      public.google_ads_deletion_guard_org_id(
        TG_TABLE_NAME,
        to_jsonb(OLD)
      );
  END IF;

  v_new_org_id :=
    public.google_ads_deletion_guard_org_id(
      TG_TABLE_NAME,
      to_jsonb(NEW)
    );

  SELECT array_agg(DISTINCT u.org_id ORDER BY u.org_id)
  INTO v_org_ids
  FROM unnest(ARRAY[v_old_org_id, v_new_org_id]) AS u(org_id)
  WHERE u.org_id IS NOT NULL;

  -- Acquire locks in a consistent order to avoid lock-order deadlocks.
  IF v_org_ids IS NOT NULL THEN
    FOREACH v_org_id IN ARRAY v_org_ids LOOP
      PERFORM pg_advisory_xact_lock(
        hashtextextended(v_org_id::text, 20261227)
      );
    END LOOP;

    SELECT EXISTS (
      SELECT 1
      FROM public.google_ads_data_deletion_requests r
      WHERE r.organization_id = ANY(v_org_ids)
        AND r.status IN ('verified', 'processing')
    )
    INTO v_blocked;

    IF v_blocked THEN
      RAISE EXCEPTION
        'Google Ads data writes are suspended while a verified deletion request is being processed.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- Attach the guard without replacing existing timestamp or audit triggers.
DROP TRIGGER IF EXISTS google_ads_deletion_write_guard
ON public.platform_connections;

CREATE TRIGGER google_ads_deletion_write_guard
BEFORE INSERT OR UPDATE ON public.platform_connections
FOR EACH ROW
EXECUTE FUNCTION public.guard_google_ads_deletion_data_write();

DROP TRIGGER IF EXISTS google_ads_deletion_write_guard
ON public.ad_accounts;

CREATE TRIGGER google_ads_deletion_write_guard
BEFORE INSERT OR UPDATE ON public.ad_accounts
FOR EACH ROW
EXECUTE FUNCTION public.guard_google_ads_deletion_data_write();

DROP TRIGGER IF EXISTS google_ads_deletion_write_guard
ON public.ad_manager_campaigns;

CREATE TRIGGER google_ads_deletion_write_guard
BEFORE INSERT OR UPDATE ON public.ad_manager_campaigns
FOR EACH ROW
EXECUTE FUNCTION public.guard_google_ads_deletion_data_write();

DROP TRIGGER IF EXISTS google_ads_deletion_write_guard
ON public.campaign_metrics;

CREATE TRIGGER google_ads_deletion_write_guard
BEFORE INSERT OR UPDATE ON public.campaign_metrics
FOR EACH ROW
EXECUTE FUNCTION public.guard_google_ads_deletion_data_write();

DROP TRIGGER IF EXISTS google_ads_deletion_write_guard
ON public.ad_groups;

CREATE TRIGGER google_ads_deletion_write_guard
BEFORE INSERT OR UPDATE ON public.ad_groups
FOR EACH ROW
EXECUTE FUNCTION public.guard_google_ads_deletion_data_write();

DROP TRIGGER IF EXISTS google_ads_deletion_write_guard
ON public.ads;

CREATE TRIGGER google_ads_deletion_write_guard
BEFORE INSERT OR UPDATE ON public.ads
FOR EACH ROW
EXECUTE FUNCTION public.guard_google_ads_deletion_data_write();

DROP TRIGGER IF EXISTS google_ads_deletion_write_guard
ON public.google_ads_campaign_operations;

CREATE TRIGGER google_ads_deletion_write_guard
BEFORE INSERT OR UPDATE ON public.google_ads_campaign_operations
FOR EACH ROW
EXECUTE FUNCTION public.guard_google_ads_deletion_data_write();

DROP TRIGGER IF EXISTS google_ads_deletion_write_guard
ON public.google_ads_video_assets;

CREATE TRIGGER google_ads_deletion_write_guard
BEFORE INSERT OR UPDATE ON public.google_ads_video_assets
FOR EACH ROW
EXECUTE FUNCTION public.guard_google_ads_deletion_data_write();

COMMIT;
