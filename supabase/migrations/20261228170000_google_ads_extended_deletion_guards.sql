-- ============================================================================
-- EXTENDED GOOGLE ADS DELETION GUARDS
-- Protect sync jobs, AI history, approvals, audit logs and app drafts.
-- Existing Google Ads guards remain unchanged.
-- ============================================================================

-- 1. Extend the organization resolver.
CREATE OR REPLACE FUNCTION public.google_ads_deletion_guard_org_id(
  p_table_name text,
  p_row jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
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

    WHEN 'sync_jobs' THEN
      SELECT aa.organization_id INTO v_org_id
      FROM public.ad_accounts aa
      WHERE aa.id = (p_row->>'ad_account_id')::uuid
        AND aa.organization_id = (p_row->>'organization_id')::uuid
        AND aa.platform = 'google_ads';

    WHEN 'app_promotion_drafts' THEN
      SELECT aa.organization_id INTO v_org_id
      FROM public.ad_accounts aa
      WHERE aa.id = (p_row->>'ad_account_id')::uuid
        AND aa.organization_id = (p_row->>'organization_id')::uuid
        AND aa.platform = 'google_ads';

    WHEN 'ai_recommendations' THEN
      SELECT aa.organization_id INTO v_org_id
      FROM public.ad_accounts aa
      LEFT JOIN public.ad_manager_campaigns c
        ON c.id = (p_row->>'campaign_id')::uuid
      WHERE aa.organization_id = (p_row->>'organization_id')::uuid
        AND aa.platform = 'google_ads'
        AND (
          aa.id = (p_row->>'ad_account_id')::uuid
          OR c.ad_account_id = aa.id
        )
      LIMIT 1;

    WHEN 'ai_actions' THEN
      SELECT aa.organization_id INTO v_org_id
      FROM public.ad_accounts aa
      LEFT JOIN public.ad_manager_campaigns c
        ON c.id = (p_row->>'campaign_id')::uuid
      LEFT JOIN public.ai_recommendations rec
        ON rec.id = (p_row->>'recommendation_id')::uuid
       AND rec.organization_id = aa.organization_id
      WHERE aa.organization_id = (p_row->>'organization_id')::uuid
        AND aa.platform = 'google_ads'
        AND (
          aa.id = (p_row->>'ad_account_id')::uuid
          OR c.ad_account_id = aa.id
          OR rec.ad_account_id = aa.id
          OR EXISTS (
            SELECT 1
            FROM public.ad_manager_campaigns rc
            WHERE rc.id = rec.campaign_id
              AND rc.ad_account_id = aa.id
          )
        )
      LIMIT 1;

    WHEN 'approval_requests' THEN
      SELECT aa.organization_id INTO v_org_id
      FROM public.ai_actions act
      JOIN public.ad_accounts aa
        ON aa.organization_id = act.organization_id
       AND aa.platform = 'google_ads'
      LEFT JOIN public.ad_manager_campaigns c
        ON c.id = act.campaign_id
      LEFT JOIN public.ai_recommendations rec
        ON rec.id = act.recommendation_id
       AND rec.organization_id = act.organization_id
      WHERE act.id = (p_row->>'action_id')::uuid
        AND act.organization_id = (p_row->>'organization_id')::uuid
        AND (
          aa.id = act.ad_account_id
          OR c.ad_account_id = aa.id
          OR rec.ad_account_id = aa.id
          OR EXISTS (
            SELECT 1
            FROM public.ad_manager_campaigns rc
            WHERE rc.id = rec.campaign_id
              AND rc.ad_account_id = aa.id
          )
        )
      LIMIT 1;

    WHEN 'audit_logs' THEN
      -- Direct account or campaign relationship.
      SELECT aa.organization_id INTO v_org_id
      FROM public.ad_accounts aa
      LEFT JOIN public.ad_manager_campaigns c
        ON c.id = (p_row->>'campaign_id')::uuid
      WHERE aa.organization_id = (p_row->>'organization_id')::uuid
        AND aa.platform = 'google_ads'
        AND (
          aa.id = (p_row->>'ad_account_id')::uuid
          OR c.ad_account_id = aa.id
        )
      LIMIT 1;

      -- Otherwise resolve through the linked AI action.
      IF v_org_id IS NULL THEN
        SELECT aa.organization_id INTO v_org_id
        FROM public.ai_actions act
        JOIN public.ad_accounts aa
          ON aa.organization_id = act.organization_id
         AND aa.platform = 'google_ads'
        LEFT JOIN public.ad_manager_campaigns c
          ON c.id = act.campaign_id
        LEFT JOIN public.ai_recommendations rec
          ON rec.id = act.recommendation_id
         AND rec.organization_id = act.organization_id
        WHERE act.id = (p_row->>'action_id')::uuid
          AND act.organization_id = (p_row->>'organization_id')::uuid
          AND (
            aa.id = act.ad_account_id
            OR c.ad_account_id = aa.id
            OR rec.ad_account_id = aa.id
            OR EXISTS (
              SELECT 1
              FROM public.ad_manager_campaigns rc
              WHERE rc.id = rec.campaign_id
                AND rc.ad_account_id = aa.id
            )
          )
        LIMIT 1;
      END IF;

    ELSE
      RAISE EXCEPTION
        'Unsupported Google Ads guard table: %',
        p_table_name;

  END CASE;

  RETURN v_org_id;
END;
$function$;


-- 2. Protect the additional tables.
CREATE OR REPLACE FUNCTION public.guard_google_ads_extended_deletion_data()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
DECLARE
  v_old jsonb;
  v_new jsonb;
  v_old_org_id uuid;
  v_new_org_id uuid;
  v_org_ids uuid[];
  v_org_id uuid;
  v_blocked boolean := false;
  v_processor_authorized boolean := false;
BEGIN
  IF TG_OP IN ('UPDATE', 'DELETE') THEN
    v_old := to_jsonb(OLD);

    v_old_org_id :=
      public.google_ads_deletion_guard_org_id(
        TG_TABLE_NAME,
        v_old
      );
  END IF;

  IF TG_OP IN ('INSERT', 'UPDATE') THEN
    v_new := to_jsonb(NEW);

    v_new_org_id :=
      public.google_ads_deletion_guard_org_id(
        TG_TABLE_NAME,
        v_new
      );
  END IF;


  -- --------------------------------------------------------------------------
  -- Narrow processor-only UPDATE exceptions.
  -- These must match the exact retention scrubbing operations.
  -- --------------------------------------------------------------------------

  IF TG_OP = 'UPDATE'
     AND v_old_org_id IS NOT NULL
     AND EXISTS (
       SELECT 1
       FROM private.google_ads_deletion_processor_context pc
       WHERE pc.transaction_id = txid_current()
         AND pc.organization_id = v_old_org_id
         AND pc.requested_scope IN (
           'campaign_data',
           'all_google_ads_data'
         )
     )
  THEN

    -- Sync job error-message scrubbing.
    IF TG_TABLE_NAME = 'sync_jobs'
       AND v_new->>'error_message' IS NULL
       AND (
         v_new - ARRAY['error_message']
       ) = (
         v_old - ARRAY['error_message']
       )
    THEN
      RETURN NEW;
    END IF;


    -- Approval reason scrubbing.
    IF TG_TABLE_NAME = 'approval_requests'
       AND v_new->>'reason' IS NULL
       AND (
         v_new - ARRAY['reason']
       ) = (
         v_old - ARRAY['reason']
       )
    THEN
      RETURN NEW;
    END IF;


    -- Audit log scrubbing.
    IF TG_TABLE_NAME = 'audit_logs'
       AND v_new->>'campaign_id' IS NULL
       AND v_new->>'description' IS NULL
       AND v_new->'metadata' = '{}'::jsonb
       AND (
         v_new - ARRAY[
           'campaign_id',
           'description',
           'metadata',
           'ad_account_id'
         ]
       ) = (
         v_old - ARRAY[
           'campaign_id',
           'description',
           'metadata',
           'ad_account_id'
         ]
       )
       AND (
         v_new->>'ad_account_id'
           IS NOT DISTINCT FROM v_old->>'ad_account_id'
         OR v_new->>'ad_account_id' IS NULL
       )
    THEN
      RETURN NEW;
    END IF;


    -- AI action payload and relationship scrubbing.
    IF TG_TABLE_NAME = 'ai_actions'
       AND v_new->>'campaign_id' IS NULL
       AND v_new->>'recommendation_id' IS NULL
       AND v_new->'parameters' = '{}'::jsonb
       AND v_new->>'before_state' IS NULL
       AND v_new->>'after_state' IS NULL
       AND v_new->>'error_message' IS NULL
       AND (
         v_new - ARRAY[
           'campaign_id',
           'recommendation_id',
           'parameters',
           'before_state',
           'after_state',
           'error_message',
           'ad_account_id'
         ]
       ) = (
         v_old - ARRAY[
           'campaign_id',
           'recommendation_id',
           'parameters',
           'before_state',
           'after_state',
           'error_message',
           'ad_account_id'
         ]
       )
       AND (
         v_new->>'ad_account_id'
           IS NOT DISTINCT FROM v_old->>'ad_account_id'
         OR v_new->>'ad_account_id' IS NULL
       )
    THEN
      RETURN NEW;
    END IF;


    -- AI recommendation scrubbing.
    IF TG_TABLE_NAME = 'ai_recommendations'
       AND v_new->>'title' =
         'Google Ads recommendation details removed'
       AND v_new->>'explanation' =
         'Recommendation details were removed following a Google Ads data deletion request.'
       AND v_new->'proposed_action' = '{}'::jsonb
       AND (
         v_new - ARRAY[
           'campaign_id',
           'ad_account_id',
           'title',
           'explanation',
           'proposed_action'
         ]
       ) = (
         v_old - ARRAY[
           'campaign_id',
           'ad_account_id',
           'title',
           'explanation',
           'proposed_action'
         ]
       )
       AND (
         (
           v_new->>'campaign_id' IS NULL
           AND v_new->>'ad_account_id'
             IS NOT DISTINCT FROM v_old->>'ad_account_id'
         )
         OR
         (
           v_new->>'ad_account_id' IS NULL
         )
       )
    THEN
      RETURN NEW;
    END IF;

  END IF;


  -- --------------------------------------------------------------------------
  -- Lock all affected organizations in deterministic order.
  -- --------------------------------------------------------------------------

  SELECT array_agg(DISTINCT u.org_id ORDER BY u.org_id)
  INTO v_org_ids
  FROM unnest(
    ARRAY[v_old_org_id, v_new_org_id]
  ) AS u(org_id)
  WHERE u.org_id IS NOT NULL;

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
        AND r.status = 'processing'
    )
    INTO v_blocked;

    IF v_blocked THEN
      RAISE EXCEPTION
        'Google Ads data writes are suspended while a deletion request is being processed.'
        USING ERRCODE = '55000';
    END IF;

  END IF;


  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;

  RETURN NEW;
END;
$function$;


-- 3. Install INSERT/UPDATE/DELETE guards on all six tables.

DROP TRIGGER IF EXISTS google_ads_extended_deletion_guard
ON public.sync_jobs;

CREATE TRIGGER google_ads_extended_deletion_guard
BEFORE INSERT OR UPDATE OR DELETE
ON public.sync_jobs
FOR EACH ROW
EXECUTE FUNCTION public.guard_google_ads_extended_deletion_data();


DROP TRIGGER IF EXISTS google_ads_extended_deletion_guard
ON public.ai_recommendations;

CREATE TRIGGER google_ads_extended_deletion_guard
BEFORE INSERT OR UPDATE OR DELETE
ON public.ai_recommendations
FOR EACH ROW
EXECUTE FUNCTION public.guard_google_ads_extended_deletion_data();


DROP TRIGGER IF EXISTS google_ads_extended_deletion_guard
ON public.ai_actions;

CREATE TRIGGER google_ads_extended_deletion_guard
BEFORE INSERT OR UPDATE OR DELETE
ON public.ai_actions
FOR EACH ROW
EXECUTE FUNCTION public.guard_google_ads_extended_deletion_data();


DROP TRIGGER IF EXISTS google_ads_extended_deletion_guard
ON public.approval_requests;

CREATE TRIGGER google_ads_extended_deletion_guard
BEFORE INSERT OR UPDATE OR DELETE
ON public.approval_requests
FOR EACH ROW
EXECUTE FUNCTION public.guard_google_ads_extended_deletion_data();


DROP TRIGGER IF EXISTS google_ads_extended_deletion_guard
ON public.audit_logs;

CREATE TRIGGER google_ads_extended_deletion_guard
BEFORE INSERT OR UPDATE OR DELETE
ON public.audit_logs
FOR EACH ROW
EXECUTE FUNCTION public.guard_google_ads_extended_deletion_data();


DROP TRIGGER IF EXISTS google_ads_extended_deletion_guard
ON public.app_promotion_drafts;

CREATE TRIGGER google_ads_extended_deletion_guard
BEFORE INSERT OR UPDATE OR DELETE
ON public.app_promotion_drafts
FOR EACH ROW
EXECUTE FUNCTION public.guard_google_ads_extended_deletion_data();


-- 4. Restrict direct invocation of the trigger function.
REVOKE ALL ON FUNCTION
  public.guard_google_ads_extended_deletion_data()
FROM PUBLIC, anon, authenticated;

-- Preserve the existing resolver's restricted execution policy.
REVOKE ALL ON FUNCTION
  public.google_ads_deletion_guard_org_id(text, jsonb)
FROM PUBLIC, anon, authenticated;