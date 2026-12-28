
BEGIN;

-- 1. Extend the append-only audit event vocabulary.
ALTER TABLE public.google_ads_data_deletion_request_events
  DROP CONSTRAINT IF EXISTS
    google_ads_data_deletion_request_events_event_type_check;

ALTER TABLE public.google_ads_data_deletion_request_events
  ADD CONSTRAINT google_ads_data_deletion_request_events_event_type_check
  CHECK (
    event_type IN (
      'request_submitted',
      'status_changed',
      'processing_started',
      'processing_completed',
      'processing_failed'
    )
  );

-- 2. Private, transaction-scoped processor authorization.
CREATE SCHEMA IF NOT EXISTS private AUTHORIZATION postgres;

REVOKE ALL ON SCHEMA private
  FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE IF NOT EXISTS private.google_ads_deletion_processor_context (
  transaction_id bigint PRIMARY KEY,
  request_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  requested_scope text NOT NULL
    CHECK (
      requested_scope IN (
        'connection_data',
        'campaign_data',
        'all_google_ads_data'
      )
    )
);

ALTER TABLE private.google_ads_deletion_processor_context
  OWNER TO postgres;

REVOKE ALL ON private.google_ads_deletion_processor_context
  FROM PUBLIC, anon, authenticated, service_role;

-- 3. Preserve the existing guard and add processor-only update exceptions.
CREATE OR REPLACE FUNCTION public.guard_google_ads_deletion_data_write()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private, pg_temp
AS $function$
DECLARE
  v_old_org_id uuid;
  v_new_org_id uuid;
  v_org_ids uuid[];
  v_org_id uuid;
  v_blocked boolean;
  v_processor_scope text;
BEGIN
  -- Processor-only Google Ads connection anonymization.
  IF TG_TABLE_NAME = 'platform_connections'
     AND TG_OP = 'UPDATE'
     AND (to_jsonb(NEW)->>'platform') = 'google_ads'
     AND EXISTS (
       SELECT 1
       FROM private.google_ads_deletion_processor_context pc
       WHERE pc.transaction_id = txid_current()
         AND pc.organization_id = (to_jsonb(OLD)->>'organization_id')::uuid
         AND pc.requested_scope IN (
           'connection_data',
           'all_google_ads_data'
         )
     )
     AND (to_jsonb(NEW)->>'status') = 'revoked'
     AND to_jsonb(NEW)->>'external_user_id' IS NULL
     AND to_jsonb(NEW)->>'oauth_email' IS NULL
     AND to_jsonb(NEW)->>'access_token_ciphertext' IS NULL
     AND to_jsonb(NEW)->>'refresh_token_ciphertext' IS NULL
     AND to_jsonb(NEW)->>'token_expires_at' IS NULL
     AND (to_jsonb(NEW)->'scopes') = '[]'::jsonb
     AND to_jsonb(NEW)->>'last_error' IS NULL
     AND to_jsonb(NEW)->>'last_connected_at' IS NULL
     AND to_jsonb(NEW)->>'last_sync_at' IS NULL
     AND (
       to_jsonb(NEW) - ARRAY[
         'status',
         'external_user_id',
         'oauth_email',
         'access_token_ciphertext',
         'refresh_token_ciphertext',
         'token_expires_at',
         'scopes',
         'last_error',
         'last_connected_at',
         'last_sync_at',
         'updated_at'
       ]
     ) = (
       to_jsonb(OLD) - ARRAY[
         'status',
         'external_user_id',
         'oauth_email',
         'access_token_ciphertext',
         'refresh_token_ciphertext',
         'token_expires_at',
         'scopes',
         'last_error',
         'last_connected_at',
         'last_sync_at',
         'updated_at'
       ]
     ) THEN
    RETURN NEW;
  END IF;

  -- Processor-only full account anonymization.
  IF TG_TABLE_NAME = 'ad_accounts'
     AND TG_OP = 'UPDATE'
     AND (to_jsonb(NEW)->>'platform') = 'google_ads'
     AND EXISTS (
       SELECT 1
       FROM private.google_ads_deletion_processor_context pc
       WHERE pc.transaction_id = txid_current()
         AND pc.organization_id = (to_jsonb(OLD)->>'organization_id')::uuid
         AND pc.requested_scope = 'all_google_ads_data'
     )
     AND (to_jsonb(NEW)->>'status') = 'inactive'
     AND to_jsonb(NEW)->>'login_customer_id' IS NULL
     AND to_jsonb(NEW)->>'external_account_id' =
       'deleted_google_ads_' || replace(NEW.id::text, '-', '')
     AND to_jsonb(NEW)->>'account_name' IS NULL
     AND to_jsonb(NEW)->>'currency_code' IS NULL
     AND to_jsonb(NEW)->>'timezone' IS NULL
     AND (to_jsonb(NEW)->'metadata') = '{}'::jsonb
     AND to_jsonb(NEW)->>'last_synced_at' IS NULL
     AND (
       to_jsonb(NEW) - ARRAY[
         'status',
         'login_customer_id',
         'external_account_id',
         'account_name',
         'currency_code',
         'timezone',
         'metadata',
         'last_synced_at',
         'updated_at'
       ]
     ) = (
       to_jsonb(OLD) - ARRAY[
         'status',
         'login_customer_id',
         'external_account_id',
         'account_name',
         'currency_code',
         'timezone',
         'metadata',
         'last_synced_at',
         'updated_at'
       ]
     ) THEN
    RETURN NEW;
  END IF;

  -- Processor-only operation-history identifier scrubbing.
  IF TG_TABLE_NAME = 'google_ads_campaign_operations'
     AND TG_OP = 'UPDATE'
     AND EXISTS (
       SELECT 1
       FROM private.google_ads_deletion_processor_context pc
       WHERE pc.transaction_id = txid_current()
         AND pc.organization_id = (to_jsonb(OLD)->>'organization_id')::uuid
         AND pc.requested_scope IN (
           'campaign_data',
           'all_google_ads_data'
         )
     )
     AND to_jsonb(NEW)->>'customer_id' IS NULL
     AND to_jsonb(NEW)->>'budget_resource_name' IS NULL
     AND to_jsonb(NEW)->>'campaign_resource_name' IS NULL
     AND to_jsonb(NEW)->>'google_ads_request_id' IS NULL
     AND to_jsonb(NEW)->>'error_message' IS NULL
     AND (to_jsonb(NEW)->'metadata') = '{}'::jsonb
     AND (
       to_jsonb(NEW) - ARRAY[
         'customer_id',
         'budget_resource_name',
         'campaign_resource_name',
         'google_ads_request_id',
         'error_message',
         'metadata',
         'updated_at'
       ]
     ) = (
       to_jsonb(OLD) - ARRAY[
         'customer_id',
         'budget_resource_name',
         'campaign_resource_name',
         'google_ads_request_id',
         'error_message',
         'metadata',
         'updated_at'
       ]
     ) THEN
    RETURN NEW;
  END IF;

  -- Preserve the existing disconnect operation.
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
$function$;

ALTER FUNCTION public.guard_google_ads_deletion_data_write()
  OWNER TO postgres;

-- 4. Atomic, scope-aware deletion processor.
CREATE OR REPLACE FUNCTION public.process_google_ads_data_deletion_request(
  p_request_id uuid,
  p_actor uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private, pg_temp
AS $function$
DECLARE
  v_request public.google_ads_data_deletion_requests%ROWTYPE;
  v_connections integer := 0;
  v_accounts integer := 0;
  v_video_assets integer := 0;
  v_campaigns integer := 0;
  v_operations integer := 0;
  v_sync_jobs integer := 0;
  v_now timestamptz := now();
BEGIN
  IF p_request_id IS NULL OR p_actor IS NULL THEN
    RAISE EXCEPTION 'A request ID and admin actor are required.';
  END IF;

  SELECT *
  INTO v_request
  FROM public.google_ads_data_deletion_requests
  WHERE id = p_request_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Google Ads deletion request not found.';
  END IF;

  IF v_request.status <> 'processing' THEN
    RAISE EXCEPTION 'Deletion request must be in processing status.';
  END IF;

  IF v_request.verified_by IS NULL OR v_request.verified_at IS NULL THEN
    RAISE EXCEPTION 'Deletion request has not been verified.';
  END IF;

  IF v_request.requested_scope NOT IN (
    'connection_data',
    'campaign_data',
    'all_google_ads_data'
  ) THEN
    RAISE EXCEPTION 'Unsupported Google Ads deletion scope.';
  END IF;

  -- Serialize with the existing write guard.
  PERFORM pg_advisory_xact_lock(
    hashtextextended(v_request.organization_id::text, 20261227)
  );

  -- Only this SECURITY DEFINER transaction can create this context.
  INSERT INTO private.google_ads_deletion_processor_context (
    transaction_id,
    request_id,
    organization_id,
    requested_scope
  )
  VALUES (
    txid_current(),
    v_request.id,
    v_request.organization_id,
    v_request.requested_scope
  );

  -- Connection scope: revoke authorization and clear OAuth identity.
  IF v_request.requested_scope IN (
    'connection_data',
    'all_google_ads_data'
  ) THEN
    UPDATE public.platform_connections
    SET
      status = 'revoked',
      external_user_id = NULL,
      oauth_email = NULL,
      access_token_ciphertext = NULL,
      refresh_token_ciphertext = NULL,
      token_expires_at = NULL,
      scopes = ARRAY[]::text[],
      last_error = NULL,
      last_connected_at = NULL,
      last_sync_at = NULL,
      updated_at = v_now
    WHERE organization_id = v_request.organization_id
      AND platform = 'google_ads';

    GET DIAGNOSTICS v_connections = ROW_COUNT;

    IF v_request.requested_scope = 'connection_data' THEN
      UPDATE public.ad_accounts
      SET
        status = 'inactive',
        login_customer_id = NULL,
        updated_at = v_now
      WHERE organization_id = v_request.organization_id
        AND platform = 'google_ads';

      GET DIAGNOSTICS v_accounts = ROW_COUNT;
    END IF;

    IF v_request.requested_scope = 'all_google_ads_data' THEN
      UPDATE public.ad_accounts
      SET
        status = 'inactive',
        login_customer_id = NULL,
        external_account_id =
          'deleted_google_ads_' || replace(id::text, '-', ''),
        account_name = NULL,
        currency_code = NULL,
        timezone = NULL,
        metadata = '{}'::jsonb,
        last_synced_at = NULL,
        updated_at = v_now
      WHERE organization_id = v_request.organization_id
        AND platform = 'google_ads';

      GET DIAGNOSTICS v_accounts = ROW_COUNT;
    END IF;
  END IF;

  -- Campaign scope: remove Google Ads-specific video associations.
  IF v_request.requested_scope IN (
    'campaign_data',
    'all_google_ads_data'
  ) THEN
    DELETE FROM public.google_ads_video_assets va
    USING public.ad_accounts aa
    WHERE va.ad_account_id = aa.id
      AND va.organization_id = v_request.organization_id
      AND aa.organization_id = v_request.organization_id
      AND aa.platform = 'google_ads';

    GET DIAGNOSTICS v_video_assets = ROW_COUNT;

    -- Preserve sync-job history, but remove potentially identifying errors.
    UPDATE public.sync_jobs sj
    SET error_message = NULL
    FROM public.ad_accounts aa
    WHERE sj.ad_account_id = aa.id
      AND sj.organization_id = v_request.organization_id
      AND aa.organization_id = v_request.organization_id
      AND aa.platform = 'google_ads';

    GET DIAGNOSTICS v_sync_jobs = ROW_COUNT;

    -- Preserve AdCampin-created and unknown-origin campaigns.
    DELETE FROM public.ad_manager_campaigns c
    USING public.ad_accounts aa
    WHERE c.ad_account_id = aa.id
      AND aa.organization_id = v_request.organization_id
      AND aa.platform = 'google_ads'
      AND c.created_via = 'google_ads';

    GET DIAGNOSTICS v_campaigns = ROW_COUNT;

    -- Keep operation audit rows and statuses, but remove Google identifiers.
    UPDATE public.google_ads_campaign_operations
    SET
      customer_id = NULL,
      budget_resource_name = NULL,
      campaign_resource_name = NULL,
      google_ads_request_id = NULL,
      error_message = NULL,
      metadata = '{}'::jsonb,
      updated_at = v_now
    WHERE organization_id = v_request.organization_id
      AND ad_account_id IN (
        SELECT id
        FROM public.ad_accounts
        WHERE organization_id = v_request.organization_id
          AND platform = 'google_ads'
      );

    GET DIAGNOSTICS v_operations = ROW_COUNT;
  END IF;

  -- Remove the authorization context before marking the request complete.
  DELETE FROM private.google_ads_deletion_processor_context
  WHERE transaction_id = txid_current()
    AND request_id = v_request.id;

  UPDATE public.google_ads_data_deletion_requests
  SET
    status = 'completed',
    processed_by = p_actor,
    processed_at = v_now,
    last_action_by = p_actor,
    updated_at = v_now
  WHERE id = v_request.id;

  INSERT INTO public.google_ads_data_deletion_request_events (
    request_id,
    event_type,
    from_status,
    to_status,
    actor_user_id,
    event_notes
  )
  VALUES (
    v_request.id,
    'processing_completed',
    'processing',
    'completed',
    p_actor,
    jsonb_build_object(
      'scope', v_request.requested_scope,
      'connections_revoked', v_connections,
      'accounts_updated', v_accounts,
      'video_associations_deleted', v_video_assets,
      'imported_campaigns_deleted', v_campaigns,
      'operation_records_scrubbed', v_operations,
      'sync_job_errors_scrubbed', v_sync_jobs
    )::text
  );

  RETURN jsonb_build_object(
    'success', true,
    'requestId', v_request.id,
    'scope', v_request.requested_scope,
    'connectionsRevoked', v_connections,
    'accountsUpdated', v_accounts,
    'videoAssociationsDeleted', v_video_assets,
    'importedCampaignsDeleted', v_campaigns,
    'operationRecordsScrubbed', v_operations,
    'syncJobErrorsScrubbed', v_sync_jobs
  );
END;
$function$;

ALTER FUNCTION public.process_google_ads_data_deletion_request(uuid, uuid)
  OWNER TO postgres;

REVOKE ALL ON FUNCTION
  public.process_google_ads_data_deletion_request(uuid, uuid)
  FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
  public.process_google_ads_data_deletion_request(uuid, uuid)
  TO service_role;

COMMIT;
