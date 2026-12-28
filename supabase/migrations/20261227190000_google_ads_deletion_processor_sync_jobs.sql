-- Update Google Ads deletion processor to scrub sync-job error messages.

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
