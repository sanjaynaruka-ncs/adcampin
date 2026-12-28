BEGIN;

-- ============================================================================
-- Google Ads deletion: retain historical AI actions, approvals and audit logs
-- while removing Google Ads-derived payloads for affected records.
-- ============================================================================

-- 1. Campaign-level cleanup.
-- Runs only when the verified deletion processor deletes an imported
-- Google Ads campaign. AdCampin-created campaigns are not affected.

CREATE OR REPLACE FUNCTION public.scrub_google_ads_campaign_retention()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private, pg_temp
AS $function$
DECLARE
  v_organization_id uuid;
  v_is_google_ads boolean := false;
  v_processor_scope text;
BEGIN
  IF OLD.created_via IS DISTINCT FROM 'google_ads' THEN
    RETURN OLD;
  END IF;

  SELECT aa.organization_id, aa.platform = 'google_ads'
  INTO v_organization_id, v_is_google_ads
  FROM public.ad_accounts aa
  WHERE aa.id = OLD.ad_account_id;

  IF NOT COALESCE(v_is_google_ads, false) THEN
    RETURN OLD;
  END IF;

  SELECT pc.requested_scope
  INTO v_processor_scope
  FROM private.google_ads_deletion_processor_context pc
  WHERE pc.transaction_id = txid_current()
    AND pc.organization_id = v_organization_id
    AND pc.requested_scope IN ('campaign_data', 'all_google_ads_data')
  LIMIT 1;

  IF v_processor_scope IS NULL THEN
    RETURN OLD;
  END IF;

  -- Preserve approval records and their workflow history.
  -- Remove only their potentially Google Ads-derived reason text.
  UPDATE public.approval_requests ar
  SET reason = NULL
  WHERE ar.organization_id = v_organization_id
    AND ar.action_id IN (
      SELECT act.id
      FROM public.ai_actions act
      WHERE act.organization_id = v_organization_id
        AND (
          act.campaign_id = OLD.id
          OR act.recommendation_id IN (
            SELECT rec.id
            FROM public.ai_recommendations rec
            WHERE rec.organization_id = v_organization_id
              AND rec.campaign_id = OLD.id
          )
        )
    );

  -- Preserve audit identity, event type, user and timestamp.
  UPDATE public.audit_logs al
  SET
    campaign_id = NULL,
    description = NULL,
    metadata = '{}'::jsonb
  WHERE al.organization_id = v_organization_id
    AND (
      al.campaign_id = OLD.id
      OR al.action_id IN (
        SELECT act.id
        FROM public.ai_actions act
        WHERE act.organization_id = v_organization_id
          AND (
            act.campaign_id = OLD.id
            OR act.recommendation_id IN (
              SELECT rec.id
              FROM public.ai_recommendations rec
              WHERE rec.organization_id = v_organization_id
                AND rec.campaign_id = OLD.id
            )
          )
      )
    );

  -- Retain AI action history, but remove campaign-specific payloads.
  UPDATE public.ai_actions act
  SET
    campaign_id = NULL,
    recommendation_id = NULL,
    parameters = '{}'::jsonb,
    before_state = NULL,
    after_state = NULL,
    error_message = NULL
  WHERE act.organization_id = v_organization_id
    AND (
      act.campaign_id = OLD.id
      OR act.recommendation_id IN (
        SELECT rec.id
        FROM public.ai_recommendations rec
        WHERE rec.organization_id = v_organization_id
          AND rec.campaign_id = OLD.id
      )
    );

  -- Preserve recommendation history instead of allowing campaign FK cascade.
  UPDATE public.ai_recommendations rec
  SET
    campaign_id = NULL,
    title = 'Google Ads recommendation details removed',
    explanation = 'Recommendation details were removed following a Google Ads data deletion request.',
    proposed_action = '{}'::jsonb
  WHERE rec.organization_id = v_organization_id
    AND rec.campaign_id = OLD.id;

  RETURN OLD;
END;
$function$;

ALTER FUNCTION public.scrub_google_ads_campaign_retention()
OWNER TO postgres;

REVOKE ALL ON FUNCTION public.scrub_google_ads_campaign_retention()
FROM PUBLIC, anon, authenticated, service_role;

DROP TRIGGER IF EXISTS google_ads_campaign_retention_scrub
ON public.ad_manager_campaigns;

CREATE TRIGGER google_ads_campaign_retention_scrub
BEFORE DELETE ON public.ad_manager_campaigns
FOR EACH ROW
EXECUTE FUNCTION public.scrub_google_ads_campaign_retention();


-- 2. Account-level cleanup for all_google_ads_data.
-- This catches AI actions and audit records associated with the account
-- that were not linked to an imported campaign.

CREATE OR REPLACE FUNCTION public.scrub_google_ads_account_retention()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private, pg_temp
AS $function$
DECLARE
  v_processor_authorized boolean := false;
BEGIN
  IF OLD.platform IS DISTINCT FROM 'google_ads'
     OR NEW.platform IS DISTINCT FROM 'google_ads'
     OR NEW.external_account_id IS NULL
     OR left(
       NEW.external_account_id,
       length('deleted_google_ads_')
     ) <> 'deleted_google_ads_'
  THEN
    RETURN NEW;
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM private.google_ads_deletion_processor_context pc
    WHERE pc.transaction_id = txid_current()
      AND pc.organization_id = OLD.organization_id
      AND pc.requested_scope = 'all_google_ads_data'
  )
  INTO v_processor_authorized;

  IF NOT v_processor_authorized THEN
    RETURN NEW;
  END IF;

  -- Preserve approval history and scrub reasons for actions
  -- linked directly to this account or through its recommendations.
  UPDATE public.approval_requests ar
  SET reason = NULL
  WHERE ar.organization_id = OLD.organization_id
    AND ar.action_id IN (
      SELECT act.id
      FROM public.ai_actions act
      WHERE act.organization_id = OLD.organization_id
        AND (
          act.ad_account_id = OLD.id
          OR act.recommendation_id IN (
            SELECT rec.id
            FROM public.ai_recommendations rec
            WHERE rec.organization_id = OLD.organization_id
              AND rec.ad_account_id = OLD.id
          )
        )
    );

  -- Preserve audit history while removing account-related content.
  UPDATE public.audit_logs al
  SET
    ad_account_id = NULL,
    campaign_id = NULL,
    description = NULL,
    metadata = '{}'::jsonb
  WHERE al.organization_id = OLD.organization_id
    AND (
      al.ad_account_id = OLD.id
      OR al.action_id IN (
        SELECT act.id
        FROM public.ai_actions act
        WHERE act.organization_id = OLD.organization_id
          AND (
            act.ad_account_id = OLD.id
            OR act.recommendation_id IN (
              SELECT rec.id
              FROM public.ai_recommendations rec
              WHERE rec.organization_id = OLD.organization_id
                AND rec.ad_account_id = OLD.id
            )
          )
      )
    );

  -- Preserve AI action status and history, but scrub sensitive payloads.
  UPDATE public.ai_actions act
  SET
    ad_account_id = NULL,
    campaign_id = NULL,
    recommendation_id = NULL,
    parameters = '{}'::jsonb,
    before_state = NULL,
    after_state = NULL,
    error_message = NULL
  WHERE act.organization_id = OLD.organization_id
    AND (
      act.ad_account_id = OLD.id
      OR act.recommendation_id IN (
        SELECT rec.id
        FROM public.ai_recommendations rec
        WHERE rec.organization_id = OLD.organization_id
          AND rec.ad_account_id = OLD.id
      )
    );

  -- Preserve recommendation records and remove account-related content.
  UPDATE public.ai_recommendations rec
  SET
    ad_account_id = NULL,
    title = 'Google Ads recommendation details removed',
    explanation = 'Recommendation details were removed following a Google Ads data deletion request.',
    proposed_action = '{}'::jsonb
  WHERE rec.organization_id = OLD.organization_id
    AND rec.ad_account_id = OLD.id;

  RETURN NEW;
END;
$function$;

ALTER FUNCTION public.scrub_google_ads_account_retention()
OWNER TO postgres;

REVOKE ALL ON FUNCTION public.scrub_google_ads_account_retention()
FROM PUBLIC, anon, authenticated, service_role;

DROP TRIGGER IF EXISTS google_ads_account_retention_scrub
ON public.ad_accounts;

CREATE TRIGGER google_ads_account_retention_scrub
BEFORE UPDATE OF external_account_id
ON public.ad_accounts
FOR EACH ROW
EXECUTE FUNCTION public.scrub_google_ads_account_retention();

COMMIT;
