import { NextResponse } from "next/server";
import { googleAdsRequest } from "../../../../../lib/ad-manager/google/client";
import { getGoogleAdsConnection } from "../../../../../lib/ad-manager/google/google-ads-connection";
import {
  verifyAppCampaignReconciliation,
  type AppCampaignReconciliationAssets,
  type AppCampaignReconciliationIdentity,
} from "../../../../../lib/ad-manager/google/app-campaign-reconciliation-verification";

import { supabaseAdmin } from "../../../../../lib/supabase-admin";
import { getSupabaseServerClient } from "../../../../../lib/supabase-server";

function isRecord(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

function normalizeCustomerId(value: string): string {
  return value.replace(/-/g, "").trim();
}

function isValidAppIdentity(
  value: unknown,
): value is AppCampaignReconciliationIdentity {
  if (!isRecord(value)) {
    return false;
  }

  return (
    (value.platform === "android" || value.platform === "ios") &&
    (value.app_store === "GOOGLE_APP_STORE" ||
      value.app_store === "APPLE_APP_STORE") &&
    typeof value.app_id === "string" &&
    value.app_id.trim().length > 0 &&
    typeof value.normalized_url === "string" &&
    value.normalized_url.trim().length > 0
  );
}

function isValidAppAssets(
  value: unknown,
): value is AppCampaignReconciliationAssets {
  if (!isRecord(value)) {
    return false;
  }

  return (
    Array.isArray(value.headlines) &&
    value.headlines.length > 0 &&
    value.headlines.every(
      (item) => typeof item === "string" && item.trim().length > 0,
    ) &&
    Array.isArray(value.descriptions) &&
    value.descriptions.length > 0 &&
    value.descriptions.every(
      (item) => typeof item === "string" && item.trim().length > 0,
    )
  );
}

export async function POST(request: Request) {
  try {
    // ---------------------------------------------------------
    // 1. Authenticate the user.
    // ---------------------------------------------------------

    const supabase = await getSupabaseServerClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        {
          success: false,
          code: "AUTHENTICATION_REQUIRED",
          error: "Authentication required.",
        },
        { status: 401 },
      );
    }

    // ---------------------------------------------------------
    // 2. Accept only the operation ID from the browser.
    // ---------------------------------------------------------

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        {
          success: false,
          code: "INVALID_REQUEST_BODY",
          error: "A valid JSON request body is required.",
        },
        { status: 400 },
      );
    }

    if (
      !isRecord(body) ||
      Object.keys(body).length !== 1 ||
      !Object.prototype.hasOwnProperty.call(body, "operationId") ||
      typeof body.operationId !== "string" ||
      !body.operationId.trim()
    ) {
      return NextResponse.json(
        {
          success: false,
          code: "INVALID_OPERATION_ID",
          error: "Only a valid operationId is accepted.",
        },
        { status: 400 },
      );
    }

    const operationId = body.operationId.trim();

    // ---------------------------------------------------------
    // 3. Resolve existing organization membership.
    //    Never create an organization in this route.
    // ---------------------------------------------------------

    const {
      data: membership,
      error: membershipError,
    } = await supabase
      .from("organization_members")
      .select("organization_id")
      .eq("user_id", user.id)
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();

    if (membershipError || !membership?.organization_id) {
      return NextResponse.json(
        {
          success: false,
          code: "ORGANIZATION_NOT_FOUND",
          error: "No existing organization membership was found.",
        },
        { status: 409 },
      );
    }

    // ---------------------------------------------------------
    // 4. Load the operation using trusted server-side data.
    //    Scope it to the authenticated user and organization.
    // ---------------------------------------------------------

    const {
      data: operation,
      error: operationError,
    } = await supabaseAdmin
      .from("google_ads_campaign_operations")
      .select(
        "id, organization_id, user_id, status, ad_account_id, customer_id, campaign_resource_name, budget_resource_name, reconciliation_required, metadata",
      )
      .eq("id", operationId)
      .eq("organization_id", membership.organization_id)
      .eq("user_id", user.id)
      .maybeSingle();

    if (operationError) {
      console.error("App reconciliation operation lookup failed:", {
        operationId,
        error: operationError,
      });

      return NextResponse.json(
        {
          success: false,
          code: "OPERATION_LOOKUP_FAILED",
          error: "The campaign operation could not be verified.",
        },
        { status: 500 },
      );
    }

    if (!operation) {
      return NextResponse.json(
        {
          success: false,
          code: "OPERATION_NOT_FOUND",
          error: "The requested campaign operation was not found.",
        },
        { status: 404 },
      );
    }

    // ---------------------------------------------------------
    // 5. Only reconcile operations explicitly requiring it.
    // ---------------------------------------------------------

    if (
      operation.status !== "needs_reconciliation" ||
      operation.reconciliation_required !== true
    ) {
      return NextResponse.json(
        {
          success: false,
          code: "RECONCILIATION_NOT_REQUIRED",
          error:
            "This operation is not currently marked as requiring reconciliation.",
          operation_status: operation.status,
          reconciliation_required: operation.reconciliation_required,
        },
        { status: 409 },
      );
    }

    if (!isRecord(operation.metadata)) {
      return NextResponse.json(
        {
          success: false,
          code: "APP_METADATA_INVALID",
          error: "The saved App campaign operation metadata is invalid.",
        },
        { status: 409 },
      );
    }

    const metadata = operation.metadata;

    if (
      String(metadata.campaign_type ?? "").trim().toUpperCase() !== "APP"
    ) {
      return NextResponse.json(
        {
          success: false,
          code: "NOT_AN_APP_CAMPAIGN_OPERATION",
          error: "The requested operation is not an App campaign.",
        },
        { status: 409 },
      );
    }

    // ---------------------------------------------------------
    // 6. Validate saved App campaign metadata and resources.
    // ---------------------------------------------------------

    const campaignName =
      typeof metadata.campaign_name === "string"
        ? metadata.campaign_name.trim()
        : "";

    const expectedDailyBudget = Number(metadata.daily_budget);

    const campaignResourceName =
      typeof operation.campaign_resource_name === "string"
        ? operation.campaign_resource_name.trim()
        : "";

    const budgetResourceName =
      typeof operation.budget_resource_name === "string"
        ? operation.budget_resource_name.trim()
        : "";

    const adGroupResourceName =
      typeof metadata.app_ad_group_resource_name === "string"
        ? metadata.app_ad_group_resource_name.trim()
        : "";

    const adResourceName =
      typeof metadata.app_ad_resource_name === "string"
        ? metadata.app_ad_resource_name.trim()
        : "";

    const appStoreIdentity = metadata.app_store_identity;
    const appAdAssets = metadata.app_ad_assets;

    if (
      !campaignName ||
      !Number.isFinite(expectedDailyBudget) ||
      expectedDailyBudget <= 0 ||
      !isValidAppIdentity(appStoreIdentity) ||
      !isValidAppAssets(appAdAssets)
    ) {
      return NextResponse.json(
        {
          success: false,
          code: "APP_RECONCILIATION_METADATA_INCOMPLETE",
          error:
            "The saved App campaign metadata is incomplete. Automatic reconciliation is blocked.",
          readOnly: true,
          reconciliation_required: true,
          mutationPerformed: false,
        },
        { status: 409 },
      );
    }

    // ---------------------------------------------------------
    // 7. Resolve the exact account associated with this operation.
    // ---------------------------------------------------------

    if (
      typeof operation.ad_account_id !== "string" ||
      !operation.ad_account_id ||
      typeof operation.customer_id !== "string" ||
      !operation.customer_id
    ) {
      return NextResponse.json(
        {
          success: false,
          code: "OPERATION_ACCOUNT_METADATA_INVALID",
          error: "The operation's Google Ads account metadata is invalid.",
        },
        { status: 409 },
      );
    }

    const {
      data: adAccount,
      error: adAccountError,
    } = await supabase
      .from("ad_accounts")
      .select(
        "id, organization_id, external_account_id, platform_connection_id, platform, login_customer_id",
      )
      .eq("id", operation.ad_account_id)
      .eq("organization_id", membership.organization_id)
      .eq("platform", "google_ads")
      .maybeSingle();

    if (
      adAccountError ||
      !adAccount ||
      !adAccount.external_account_id ||
      !adAccount.platform_connection_id
    ) {
      return NextResponse.json(
        {
          success: false,
          code: "GOOGLE_ADS_ACCOUNT_NOT_FOUND",
          error:
            "The Google Ads account associated with this operation could not be verified.",
        },
        { status: 409 },
      );
    }

    const customerId = normalizeCustomerId(
      String(adAccount.external_account_id),
    );

    const operationCustomerId = normalizeCustomerId(
      operation.customer_id,
    );

    if (
      !/^\d{10}$/.test(customerId) ||
      customerId !== operationCustomerId
    ) {
      return NextResponse.json(
        {
          success: false,
          code: "GOOGLE_ADS_CUSTOMER_MISMATCH",
          error:
            "The operation's Google Ads customer does not match its connected account.",
        },
        { status: 409 },
      );
    }

    // ---------------------------------------------------------
    // 8. Resolve existing connected Google Ads credentials.
    // ---------------------------------------------------------

    let connection;

    try {
      connection = await getGoogleAdsConnection({
        organizationId: membership.organization_id,
        connectionId: adAccount.platform_connection_id,
      });
    } catch (error) {
      console.error(
        "App reconciliation credential lookup failed:",
        error,
      );

      return NextResponse.json(
        {
          success: false,
          code: "GOOGLE_ADS_CONNECTION_NOT_FOUND",
          error:
            "The connected Google Ads credentials could not be verified.",
        },
        { status: 409 },
      );
    }

    const loginCustomerId = adAccount.login_customer_id ?? null;

    const accountGoogleAdsRequest: typeof googleAdsRequest = (
      refreshToken,
      requestCustomerId,
      path,
      options = {},
    ) =>
      googleAdsRequest(
        refreshToken,
        requestCustomerId,
        path,
        {
          ...options,
          loginCustomerId,
        },
      );

    // ---------------------------------------------------------
    // 9. Verify all existing Google Ads resources.
    //    The verifier performs read-only Google Ads requests.
    // ---------------------------------------------------------

    const verification = await verifyAppCampaignReconciliation(
      {
        refreshToken: connection.refreshToken,
        customerId,
        campaignName,
        campaignResourceName,
        budgetResourceName,
        adGroupResourceName,
        adResourceName,
        expectedDailyBudget,
        appStoreIdentity,
        appAdAssets,
      },
      accountGoogleAdsRequest,
    );

    if (!verification.valid) {
      return NextResponse.json(
        {
          success: false,
          code: "APP_RECONCILIATION_FAILED",
          verification,
          operation_id: operation.id,
          operation_status: operation.status,
          reconciliation_required: true,
          readOnly: true,
          databaseUpdated: false,
          campaignCreated: false,
          budgetCreated: false,
          adGroupCreated: false,
          adCreated: false,
          mutationPerformed: false,
        },
        { status: 409 },
      );
    }

    // ---------------------------------------------------------
    // 10. Finalize the operation only after live verification.
    //     This updates our database, NOT Google Ads.
    // ---------------------------------------------------------

    const reconciledAt = new Date().toISOString();

        if (
      !verification.campaignResourceName ||
      !verification.budgetResourceName ||
      !verification.adGroupResourceName ||
      !verification.adResourceName
    ) {
      return NextResponse.json(
        {
          success: false,
          code: "APP_RECONCILIATION_RESOURCES_INCOMPLETE",
          error:
            "Verification did not return every required Google Ads resource name. The operation remains unreconciled.",
          operation_id: operation.id,
          verification,
          databaseUpdated: false,
          mutationPerformed: false,
        },
        { status: 409 },
      );
    }

    const reconciledMetadata = {
      ...metadata,
      campaign_resource_name:
        verification.campaignResourceName,
      budget_resource_name:
        verification.budgetResourceName,
      app_ad_group_resource_name:
        verification.adGroupResourceName,
      app_ad_resource_name:
        verification.adResourceName,
      app_reconciliation: {
        verified: true,
        verified_at: reconciledAt,
        campaign_resource_name:
          verification.campaignResourceName,
        budget_resource_name:
          verification.budgetResourceName,
        ad_group_resource_name:
          verification.adGroupResourceName,
        ad_resource_name:
          verification.adResourceName,
        verified_headline_count:
          verification.verifiedHeadlineCount,
        verified_description_count:
          verification.verifiedDescriptionCount,
      },
    };

    const {
      data: finalizedOperation,
      error: finalizationError,
    } = await supabaseAdmin
      .from("google_ads_campaign_operations")
      .update({
        status: "completed",
        campaign_resource_name:
          verification.campaignResourceName,
        budget_resource_name:
          verification.budgetResourceName,
        reconciliation_required: false,
        error_message: null,
        completed_at: reconciledAt,
        updated_at: reconciledAt,
        metadata: reconciledMetadata,
      })
      .eq("id", operation.id)
      .eq("organization_id", membership.organization_id)
      .eq("user_id", user.id)
      .eq("status", "needs_reconciliation")
      .eq("reconciliation_required", true)
      .select("id")
      .maybeSingle();

    if (finalizationError || !finalizedOperation) {
      console.error(
        "App reconciliation verified but finalization failed:",
        {
          operationId: operation.id,
          finalizationError,
        },
      );

      return NextResponse.json(
        {
          success: false,
          code: "APP_VERIFIED_FINALIZATION_FAILED",
          error:
            "Google Ads resources were verified, but the operation could not be finalized in the database. No Google Ads changes were made.",
          operation_id: operation.id,
          verification,
          databaseUpdated: false,
          mutationPerformed: false,
        },
        { status: 500 },
      );
    }

    return NextResponse.json({
      success: true,
      code: "APP_CAMPAIGN_RECONCILED",
      message:
        "The existing App campaign resources were verified and the operation was finalized.",
      operation_id: operation.id,
      operation_status: "completed",
      reconciliation_required: false,
      reconciled_at: reconciledAt,
      verification,
      databaseUpdated: true,
      mutationPerformed: false,
    });
  } catch (error) {
    console.error("App campaign reconciliation failed:", error);

    return NextResponse.json(
      {
        success: false,
        code: "APP_RECONCILIATION_INTERNAL_ERROR",
        error: "An unexpected error occurred during App campaign reconciliation.",
        readOnly: true,
        mutationPerformed: false,
      },
      { status: 500 },
    );
  }
}