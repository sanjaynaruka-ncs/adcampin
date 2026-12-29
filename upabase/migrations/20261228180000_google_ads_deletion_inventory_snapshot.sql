CREATE OR REPLACE FUNCTION public.google_ads_deletion_inventory_snapshot(
  p_request_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
DECLARE
  v_request public.google_ads_data_deletion_requests%ROWTYPE;

  v_accounts uuid[] := ARRAY[]::uuid[];
  v_connections uuid[] := ARRAY[]::uuid[];
  v_campaigns uuid[] := ARRAY[]::uuid[];
  v_imported_campaigns uuid[] := ARRAY[]::uuid[];
  v_adcampin_campaigns uuid[] := ARRAY[]::uuid[];
  v_other_campaigns uuid[] := ARRAY[]::uuid[];
  v_metrics uuid[] := ARRAY[]::uuid[];
  v_ad_groups uuid[] := ARRAY[]::uuid[];
  v_ads uuid[] := ARRAY[]::uuid[];
  v_operations uuid[] := ARRAY[]::uuid[];
  v_sync_jobs uuid[] := ARRAY[]::uuid[];
  v_video_assets uuid[] := ARRAY[]::uuid[];
  v_drafts uuid[] := ARRAY[]::uuid[];
  v_recommendations uuid[] := ARRAY[]::uuid[];
  v_actions uuid[] := ARRAY[]::uuid[];
  v_approvals uuid[] := ARRAY[]::uuid[];
  v_audit_logs uuid[] := ARRAY[]::uuid[];

  v_connection_scope boolean;
  v_campaign_scope boolean;
  v_all_scope boolean;

  v_inventory jsonb;
  v_fingerprint_payload jsonb;
BEGIN
  IF p_request_id IS NULL THEN
    RAISE EXCEPTION 'A deletion request ID is required.';
  END IF;

  SELECT *
  INTO v_request
  FROM public.google_ads_data_deletion_requests
  WHERE id = p_request_id
  FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Google Ads deletion request not found.';
  END IF;

  IF v_request.status <> 'verified' THEN
    RAISE EXCEPTION 'Inventory snapshot requires a verified deletion request.';
  END IF;

  IF v_request.requested_scope NOT IN (
    'connection_data',
    'campaign_data',
    'all_google_ads_data'
  ) THEN
    RAISE EXCEPTION 'Unsupported Google Ads deletion scope.';
  END IF;

  v_connection_scope :=
    v_request.requested_scope IN (
      'connection_data',
      'all_google_ads_data'
    );

  v_campaign_scope :=
    v_request.requested_scope IN (
      'campaign_data',
      'all_google_ads_data'
    );

  v_all_scope :=
    v_request.requested_scope = 'all_google_ads_data';

  -- Serialize this snapshot with protected Google Ads writes.
  PERFORM pg_advisory_xact_lock(
    hashtextextended(v_request.organization_id::text, 20261227)
  );

  -- Google Ads accounts.
  SELECT COALESCE(array_agg(id ORDER BY id), ARRAY[]::uuid[])
  INTO v_accounts
  FROM public.ad_accounts
  WHERE organization_id = v_request.organization_id
    AND platform = 'google_ads';

  -- Google Ads connections.
  SELECT COALESCE(array_agg(id ORDER BY id), ARRAY[]::uuid[])
  INTO v_connections
  FROM public.platform_connections
  WHERE organization_id = v_request.organization_id
    AND platform = 'google_ads';

  -- All campaigns belonging to the affected accounts.
  SELECT COALESCE(array_agg(id ORDER BY id), ARRAY[]::uuid[])
  INTO v_campaigns
  FROM public.ad_manager_campaigns
  WHERE ad_account_id = ANY(v_accounts);

  SELECT COALESCE(array_agg(id ORDER BY id), ARRAY[]::uuid[])
  INTO v_imported_campaigns
  FROM public.ad_manager_campaigns
  WHERE ad_account_id = ANY(v_accounts)
    AND created_via = 'google_ads';

  SELECT COALESCE(array_agg(id ORDER BY id), ARRAY[]::uuid[])
  INTO v_adcampin_campaigns
  FROM public.ad_manager_campaigns
  WHERE ad_account_id = ANY(v_accounts)
    AND created_via = 'adcampin';

  SELECT COALESCE(array_agg(id ORDER BY id), ARRAY[]::uuid[])
  INTO v_other_campaigns
  FROM public.ad_manager_campaigns
  WHERE ad_account_id = ANY(v_accounts)
    AND created_via IS DISTINCT FROM 'google_ads'
    AND created_via IS DISTINCT FROM 'adcampin';

  -- Imported campaign children.
  SELECT COALESCE(array_agg(id ORDER BY id), ARRAY[]::uuid[])
  INTO v_metrics
  FROM public.campaign_metrics
  WHERE campaign_id = ANY(v_imported_campaigns);

  SELECT COALESCE(array_agg(id ORDER BY id), ARRAY[]::uuid[])
  INTO v_ad_groups
  FROM public.ad_groups
  WHERE campaign_id = ANY(v_imported_campaigns);

  SELECT COALESCE(array_agg(id ORDER BY id), ARRAY[]::uuid[])
  INTO v_ads
  FROM public.ads
  WHERE ad_group_id = ANY(v_ad_groups);

  -- Account-linked operations.
  SELECT COALESCE(array_agg(id ORDER BY id), ARRAY[]::uuid[])
  INTO v_operations
  FROM public.google_ads_campaign_operations
  WHERE ad_account_id = ANY(v_accounts);

  -- Sync jobs are in scope only for campaign and all-data requests.
  IF v_campaign_scope THEN
    SELECT COALESCE(array_agg(id ORDER BY id), ARRAY[]::uuid[])
    INTO v_sync_jobs
    FROM public.sync_jobs
    WHERE ad_account_id = ANY(v_accounts);
  END IF;

  -- Video associations and saved drafts.
  SELECT COALESCE(array_agg(id ORDER BY id), ARRAY[]::uuid[])
  INTO v_video_assets
  FROM public.google_ads_video_assets
  WHERE ad_account_id = ANY(v_accounts);

  SELECT COALESCE(array_agg(id ORDER BY id), ARRAY[]::uuid[])
  INTO v_drafts
  FROM public.app_promotion_drafts
  WHERE ad_account_id = ANY(v_accounts);

  -- Recommendations linked to imported campaigns.
  SELECT COALESCE(array_agg(id ORDER BY id), ARRAY[]::uuid[])
  INTO v_recommendations
  FROM (
    SELECT id
    FROM public.ai_recommendations
    WHERE campaign_id = ANY(v_imported_campaigns)

    UNION

    SELECT id
    FROM public.ai_recommendations
    WHERE v_all_scope
      AND ad_account_id = ANY(v_accounts)
  ) affected_recommendations;

  -- Actions linked to campaigns, affected recommendations,
  -- or accounts for all-data requests.
  SELECT COALESCE(array_agg(id ORDER BY id), ARRAY[]::uuid[])
  INTO v_actions
  FROM (
    SELECT id
    FROM public.ai_actions
    WHERE campaign_id = ANY(v_imported_campaigns)

    UNION

    SELECT id
    FROM public.ai_actions
    WHERE recommendation_id = ANY(v_recommendations)

    UNION

    SELECT id
    FROM public.ai_actions
    WHERE v_all_scope
      AND ad_account_id = ANY(v_accounts)
  ) affected_actions;

  -- Approval requests linked to affected actions.
  SELECT COALESCE(array_agg(id ORDER BY id), ARRAY[]::uuid[])
  INTO v_approvals
  FROM public.approval_requests
  WHERE action_id = ANY(v_actions);

  -- Audit records linked to affected campaigns, accounts or actions.
  SELECT COALESCE(array_agg(id ORDER BY id), ARRAY[]::uuid[])
  INTO v_audit_logs
  FROM (
    SELECT id
    FROM public.audit_logs
    WHERE campaign_id = ANY(v_imported_campaigns)

    UNION

    SELECT id
    FROM public.audit_logs
    WHERE v_all_scope
      AND ad_account_id = ANY(v_accounts)

    UNION

    SELECT id
    FROM public.audit_logs
    WHERE action_id = ANY(v_actions)
  ) affected_audit_logs;

  -- Build the same 17 inventory categories displayed by the admin UI.
  v_inventory := jsonb_build_array(
    jsonb_build_object(
      'key', 'google_ads_accounts',
      'label', 'Google Ads accounts',
      'count', cardinality(v_accounts),
      'classification',
        CASE
          WHEN v_all_scope THEN 'anonymize_preserve'
          WHEN v_request.requested_scope = 'connection_data'
            THEN 'deactivate_preserve'
          ELSE 'preserve'
        END
    ),
    jsonb_build_object(
      'key', 'google_ads_connections',
      'label', 'Google Ads connections',
      'count', cardinality(v_connections),
      'classification',
        CASE WHEN v_connection_scope THEN 'revoke'
        ELSE 'not_in_scope' END
    ),
    jsonb_build_object(
      'key', 'imported_campaigns',
      'label', 'Google Ads imported campaigns',
      'count', cardinality(v_imported_campaigns),
      'classification',
        CASE WHEN v_campaign_scope THEN 'delete'
        ELSE 'not_in_scope' END
    ),
    jsonb_build_object(
      'key', 'adcampin_campaigns',
      'label', 'AdCampin-created campaigns',
      'count', cardinality(v_adcampin_campaigns),
      'classification', 'preserve'
    ),
    jsonb_build_object(
      'key', 'other_campaigns',
      'label', 'Campaigns with other or unknown origin',
      'count', cardinality(v_other_campaigns),
      'classification', 'preserve'
    ),
    jsonb_build_object(
      'key', 'campaign_metrics',
      'label', 'Imported campaign metrics',
      'count', cardinality(v_metrics),
      'classification',
        CASE WHEN v_campaign_scope THEN 'delete'
        ELSE 'not_in_scope' END
    ),
    jsonb_build_object(
      'key', 'ad_groups',
      'label', 'Imported campaign ad groups',
      'count', cardinality(v_ad_groups),
      'classification',
        CASE WHEN v_campaign_scope THEN 'delete'
        ELSE 'not_in_scope' END
    ),
    jsonb_build_object(
      'key', 'ads',
      'label', 'Imported campaign ads',
      'count', cardinality(v_ads),
      'classification',
        CASE WHEN v_campaign_scope THEN 'delete'
        ELSE 'not_in_scope' END
    ),
    jsonb_build_object(
      'key', 'campaign_operations',
      'label', 'Google Ads campaign operations',
      'count', cardinality(v_operations),
      'classification',
        CASE WHEN v_campaign_scope THEN 'scrub_preserve'
        ELSE 'not_in_scope' END
    ),
    jsonb_build_object(
      'key', 'sync_jobs',
      'label', 'Google Ads sync jobs',
      'count', cardinality(v_sync_jobs),
      'classification',
        CASE WHEN v_campaign_scope THEN 'scrub_preserve'
        ELSE 'not_in_scope' END
    ),
    jsonb_build_object(
      'key', 'google_ads_video_assets',
      'label', 'Google Ads video-asset associations',
      'count', cardinality(v_video_assets),
      'classification',
        CASE WHEN v_campaign_scope THEN 'delete'
        ELSE 'not_in_scope' END
    ),
    jsonb_build_object(
      'key', 'ai_recommendations',
      'label', 'AI recommendations',
      'count', cardinality(v_recommendations),
      'classification',
        CASE WHEN v_campaign_scope THEN 'scrub_preserve'
        ELSE 'not_in_scope' END
    ),
    jsonb_build_object(
      'key', 'ai_actions',
      'label', 'AI actions',
      'count', cardinality(v_actions),
      'classification',
        CASE WHEN v_campaign_scope THEN 'scrub_preserve'
        ELSE 'not_in_scope' END
    ),
    jsonb_build_object(
      'key', 'approval_requests',
      'label', 'Approval requests',
      'count', cardinality(v_approvals),
      'classification',
        CASE WHEN v_campaign_scope THEN 'scrub_preserve'
        ELSE 'not_in_scope' END
    ),
    jsonb_build_object(
      'key', 'audit_logs',
      'label', 'Audit logs',
      'count', cardinality(v_audit_logs),
      'classification',
        CASE WHEN v_campaign_scope THEN 'scrub_preserve'
        ELSE 'not_in_scope' END
    ),
    jsonb_build_object(
      'key', 'app_promotion_drafts',
      'label', 'Saved app-promotion drafts',
      'count', cardinality(v_drafts),
      'classification', 'preserve'
    )
  );

  -- Fingerprint all affected record IDs, not just their counts.
  v_fingerprint_payload := jsonb_build_object(
    'request_id', v_request.id,
    'organization_id', v_request.organization_id,
    'scope', v_request.requested_scope,
    'accounts', to_jsonb(v_accounts),
    'connections', to_jsonb(v_connections),
    'campaigns', to_jsonb(v_campaigns),
    'imported_campaigns', to_jsonb(v_imported_campaigns),
    'adcampin_campaigns', to_jsonb(v_adcampin_campaigns),
    'other_campaigns', to_jsonb(v_other_campaigns),
    'metrics', to_jsonb(v_metrics),
    'ad_groups', to_jsonb(v_ad_groups),
    'ads', to_jsonb(v_ads),
    'operations', to_jsonb(v_operations),
    'sync_jobs', to_jsonb(v_sync_jobs),
    'video_assets', to_jsonb(v_video_assets),
    'drafts', to_jsonb(v_drafts),
    'recommendations', to_jsonb(v_recommendations),
    'actions', to_jsonb(v_actions),
    'approvals', to_jsonb(v_approvals),
    'audit_logs', to_jsonb(v_audit_logs)
  );

  RETURN jsonb_build_object(
    'inventory', v_inventory,
    'fingerprint', md5(v_fingerprint_payload::text)
  );
END;
$function$;

REVOKE ALL ON FUNCTION
  public.google_ads_deletion_inventory_snapshot(uuid)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
  public.google_ads_deletion_inventory_snapshot(uuid)
TO service_role;