BEGIN;

-- 1. Persistent organization-wide suppression.
CREATE TABLE public.google_ads_campaign_data_suppressions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL UNIQUE,
  source_request_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.google_ads_campaign_data_suppressions OWNER TO postgres;
ALTER TABLE public.google_ads_campaign_data_suppressions ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.google_ads_campaign_data_suppressions
FROM PUBLIC, anon, authenticated, service_role;

-- Server-side sync checks only.
GRANT SELECT ON public.google_ads_campaign_data_suppressions TO service_role;


-- 2. Record suppression when a qualifying deletion request completes.
CREATE OR REPLACE FUNCTION public.record_google_ads_campaign_data_suppression()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
BEGIN
  IF NEW.status = 'completed'
     AND OLD.status IS DISTINCT FROM 'completed'
     AND NEW.requested_scope IN (
       'campaign_data',
       'all_google_ads_data'
     )
  THEN
    INSERT INTO public.google_ads_campaign_data_suppressions (
      organization_id,
      source_request_id
    )
    VALUES (
      NEW.organization_id,
      NEW.id
    )
    ON CONFLICT (organization_id)
    DO UPDATE SET
      source_request_id = EXCLUDED.source_request_id;
  END IF;

  RETURN NEW;
END;
$function$;

ALTER FUNCTION public.record_google_ads_campaign_data_suppression()
OWNER TO postgres;

REVOKE ALL ON FUNCTION public.record_google_ads_campaign_data_suppression()
FROM PUBLIC, anon, authenticated, service_role;

DROP TRIGGER IF EXISTS google_ads_campaign_data_suppression_record
ON public.google_ads_data_deletion_requests;

CREATE TRIGGER google_ads_campaign_data_suppression_record
AFTER UPDATE OF status
ON public.google_ads_data_deletion_requests
FOR EACH ROW
EXECUTE FUNCTION public.record_google_ads_campaign_data_suppression();


-- 3. Block writes to suppressed imported Google Ads campaign data.
CREATE OR REPLACE FUNCTION public.guard_suppressed_google_ads_campaign_data()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
DECLARE
  v_rows jsonb[];
  v_row jsonb;
  v_org_id uuid;
  v_campaign_id uuid;
  v_ad_group_id uuid;
  v_created_via text;
BEGIN
  v_rows := ARRAY[to_jsonb(NEW)];

  IF TG_OP = 'UPDATE' THEN
    v_rows := array_append(v_rows, to_jsonb(OLD));
  END IF;

  FOREACH v_row IN ARRAY v_rows LOOP
    v_org_id := NULL;
    v_campaign_id := NULL;
    v_ad_group_id := NULL;
    v_created_via := NULL;

    IF TG_TABLE_NAME = 'ad_manager_campaigns' THEN
      v_created_via := v_row->>'created_via';

      SELECT aa.organization_id
      INTO v_org_id
      FROM public.ad_accounts aa
      WHERE aa.id = (v_row->>'ad_account_id')::uuid
        AND aa.platform = 'google_ads';

    ELSIF TG_TABLE_NAME IN ('ad_groups', 'campaign_metrics') THEN
      v_campaign_id := (v_row->>'campaign_id')::uuid;

      SELECT aa.organization_id, c.created_via
      INTO v_org_id, v_created_via
      FROM public.ad_manager_campaigns c
      JOIN public.ad_accounts aa ON aa.id = c.ad_account_id
      WHERE c.id = v_campaign_id
        AND aa.platform = 'google_ads';

    ELSIF TG_TABLE_NAME = 'ads' THEN
      v_ad_group_id := (v_row->>'ad_group_id')::uuid;

      SELECT aa.organization_id, c.created_via
      INTO v_org_id, v_created_via
      FROM public.ad_groups ag
      JOIN public.ad_manager_campaigns c ON c.id = ag.campaign_id
      JOIN public.ad_accounts aa ON aa.id = c.ad_account_id
      WHERE ag.id = v_ad_group_id
        AND aa.platform = 'google_ads';

    ELSIF TG_TABLE_NAME = 'google_ads_video_assets' THEN
      v_org_id := (v_row->>'organization_id')::uuid;
      v_created_via := 'google_ads';
    END IF;

    IF v_org_id IS NOT NULL
       AND v_created_via = 'google_ads'
       AND EXISTS (
         SELECT 1
         FROM public.google_ads_campaign_data_suppressions s
         WHERE s.organization_id = v_org_id
       )
    THEN
      RAISE EXCEPTION
        'Google Ads campaign data import is disabled after a completed deletion request. New customer authorization is required.'
        USING ERRCODE = '55000';
    END IF;
  END LOOP;

  RETURN NEW;
END;
$function$;

ALTER FUNCTION public.guard_suppressed_google_ads_campaign_data()
OWNER TO postgres;

REVOKE ALL ON FUNCTION public.guard_suppressed_google_ads_campaign_data()
FROM PUBLIC, anon, authenticated, service_role;


-- 4. Run suppression guards AFTER the existing deletion write guard.
-- The existing guard acquires the organization advisory transaction lock.
-- PostgreSQL executes same-timing triggers alphabetically.

DROP TRIGGER IF EXISTS google_ads_campaign_data_suppression_guard
ON public.ad_manager_campaigns;
DROP TRIGGER IF EXISTS zzz_google_ads_campaign_data_suppression_guard
ON public.ad_manager_campaigns;

CREATE TRIGGER zzz_google_ads_campaign_data_suppression_guard
BEFORE INSERT OR UPDATE
ON public.ad_manager_campaigns
FOR EACH ROW
EXECUTE FUNCTION public.guard_suppressed_google_ads_campaign_data();


DROP TRIGGER IF EXISTS google_ads_campaign_data_suppression_guard
ON public.ad_groups;
DROP TRIGGER IF EXISTS zzz_google_ads_campaign_data_suppression_guard
ON public.ad_groups;

CREATE TRIGGER zzz_google_ads_campaign_data_suppression_guard
BEFORE INSERT OR UPDATE
ON public.ad_groups
FOR EACH ROW
EXECUTE FUNCTION public.guard_suppressed_google_ads_campaign_data();


DROP TRIGGER IF EXISTS google_ads_campaign_data_suppression_guard
ON public.ads;
DROP TRIGGER IF EXISTS zzz_google_ads_campaign_data_suppression_guard
ON public.ads;

CREATE TRIGGER zzz_google_ads_campaign_data_suppression_guard
BEFORE INSERT OR UPDATE
ON public.ads
FOR EACH ROW
EXECUTE FUNCTION public.guard_suppressed_google_ads_campaign_data();


DROP TRIGGER IF EXISTS google_ads_campaign_data_suppression_guard
ON public.campaign_metrics;
DROP TRIGGER IF EXISTS zzz_google_ads_campaign_data_suppression_guard
ON public.campaign_metrics;

CREATE TRIGGER zzz_google_ads_campaign_data_suppression_guard
BEFORE INSERT OR UPDATE
ON public.campaign_metrics
FOR EACH ROW
EXECUTE FUNCTION public.guard_suppressed_google_ads_campaign_data();


DROP TRIGGER IF EXISTS google_ads_campaign_data_suppression_guard
ON public.google_ads_video_assets;
DROP TRIGGER IF EXISTS zzz_google_ads_campaign_data_suppression_guard
ON public.google_ads_video_assets;

CREATE TRIGGER zzz_google_ads_campaign_data_suppression_guard
BEFORE INSERT OR UPDATE
ON public.google_ads_video_assets
FOR EACH ROW
EXECUTE FUNCTION public.guard_suppressed_google_ads_campaign_data();

COMMIT;
