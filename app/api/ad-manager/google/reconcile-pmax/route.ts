import { NextResponse } from "next/server";
import { googleAdsRequest } from "../../../../../lib/ad-manager/google/client";

import {
  verifyPerformanceMaxReconciliation,
  type PerformanceMaxReconciliationAssetAssociation,
} from "../../../../../lib/ad-manager/google/performance-max-reconciliation-verification";

import { supabaseAdmin } from "../../../../../lib/supabase-admin";
import { getSupabaseServerClient } from "../../../../../lib/supabase-server";
import { getGoogleAdsConnection } from "../../../../../lib/ad-manager/google/google-ads-connection";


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

function isValidAssetAssociations(
  value: unknown,
): value is PerformanceMaxReconciliationAssetAssociation[] {
  const allowedFields = new Set([
    "businessName",
    "headlines",
    "longHeadlines",
    "descriptions",
    "landscapeImages",
    "squareImages",
    "portraitImages",
    "logos",
  ]);

  if (!Array.isArray(value) || value.length === 0) {
    return false;
  }

  return value.every((item) => {
    if (!isRecord(item)) {
      return false;
    }

    const keys = Object.keys(item);

    return (
      keys.length === 2 &&
      keys.includes("field") &&
      keys.includes("resource_name") &&
      typeof item.field === "string" &&
      allowedFields.has(item.field) &&
      typeof item.resource_name === "string" &&
      item.resource_name.trim().length > 0
    );
  });
}

function isValidSitelinks(
  value: unknown,
  customerId: string,
): value is { assetResourceName: string }[] {
  if (!Array.isArray(value)) {
    return false;
  }

  return value.every((item) => {
    if (!isRecord(item)) {
      return false;
    }

    return (
      typeof item.assetResourceName === "string" &&
      new RegExp(`^customers/${customerId}/assets/\\d+$`).test(
        item.assetResourceName.trim(),
      )
    );
  });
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
    //    Never create an organization in this read-only route.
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
      console.error("PMax reconciliation operation lookup failed:", {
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
          code: "PMAX_METADATA_INVALID",
          error: "The saved campaign operation metadata is invalid.",
        },
        { status: 409 },
      );
    }

    const metadata = operation.metadata;

    if (
      String(metadata.campaign_type ?? "").trim().toUpperCase() !==
      "PERFORMANCE_MAX"
    ) {
      return NextResponse.json(
        {
          success: false,
          code: "NOT_A_PERFORMANCE_MAX_OPERATION",
          error: "The requested operation is not a Performance Max campaign.",
        },
        { status: 409 },
      );
    }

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

    const assetGroupResourceName =
      typeof metadata.pmax_asset_group_resource_name === "string"
        ? metadata.pmax_asset_group_resource_name.trim()
        : "";

const assetUploadComplete =
  metadata.pmax_asset_upload_complete === true;

const assetAssociations = metadata.pmax_asset_associations;

const youtubeVideoAssetResourceName =
  typeof metadata.pmax_youtube_video_asset_resource_name === "string"
    ? metadata.pmax_youtube_video_asset_resource_name.trim()
    : undefined;

const youtubeVideoAssetResourceNames =
  Array.isArray(metadata.pmax_youtube_video_asset_resource_names)
    ? metadata.pmax_youtube_video_asset_resource_names
        .filter(
          (item): item is string =>
            typeof item === "string" && item.trim().length > 0,
        )
        .map((item) => item.trim())
    : [];

const pmaxSitelinks = metadata.pmax_sitelinks;

const sitelinkResourceNames =
  isRecord(pmaxSitelinks) &&
  Array.isArray(pmaxSitelinks.sitelinks)
    ? pmaxSitelinks.sitelinks
        .map((item) =>
          isRecord(item) &&
          typeof item.assetResourceName === "string"
            ? item.assetResourceName.trim()
            : "",
        )
        .filter(Boolean)
    : [];

if (
  !campaignName ||
  !Number.isFinite(expectedDailyBudget) ||
  expectedDailyBudget < 100 ||
  !campaignResourceName ||
  !budgetResourceName ||
  !assetGroupResourceName ||
  !assetUploadComplete ||
  !isValidAssetAssociations(assetAssociations) ||
  !isValidSitelinks(
    isRecord(pmaxSitelinks) ? pmaxSitelinks.sitelinks : null,
    normalizeCustomerId(String(operation.customer_id)),
  ) ||
  sitelinkResourceNames.length !== 6 ||
  new Set(sitelinkResourceNames).size !== 6
) {
      return NextResponse.json(
        {
          success: false,
          code: "PMAX_RECONCILIATION_METADATA_INCOMPLETE",
          error:
            "The saved campaign resources or asset-upload mapping are incomplete. Automatic reconciliation is blocked.",
          readOnly: true,
          reconciliation_required: true,
        },
        { status: 409 },
      );
    }

    // ---------------------------------------------------------
    // 6. Resolve the exact account associated with this operation.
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
    // 7. Resolve the existing connected Google Ads credentials.
    // ---------------------------------------------------------

    if (!adAccount.platform_connection_id) {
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

    let connection;

    try {
      connection = await getGoogleAdsConnection({
        organizationId: membership.organization_id,
        connectionId: adAccount.platform_connection_id,
      });
    } catch {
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

const verification = await verifyPerformanceMaxReconciliation(
  {
    refreshToken: connection.refreshToken,
    customerId,
    campaignName,
    campaignResourceName,
    assetGroupResourceName,
    budgetResourceName,
    expectedDailyBudget,
    assetUploadComplete,
    assetAssociations,
    youtubeVideoAssetResourceName,
    youtubeVideoAssetResourceNames,
    sitelinkResourceNames,
  },
  accountGoogleAdsRequest,
);

if (!verification.valid) {
  return NextResponse.json(
    {
      success: false,
      code: "PMAX_RECONCILIATION_FAILED",
      verification,
      operation_id: operation.id,
      operation_status: operation.status,
      reconciliation_required: true,
      readOnly: true,
      databaseUpdated: false,
      campaignCreated: false,
      budgetCreated: false,
      assetsUploaded: false,
      mutationPerformed: false,
    },
    { status: 409 },
  );
}

// ---------------------------------------------------------
// 9. Finalize the operation only after live verification.
//    This updates our database, NOT Google Ads.
// ---------------------------------------------------------

const reconciledAt = new Date().toISOString();

const reconciledMetadata = {
  ...metadata,
  pmax_reconciliation: {
    verified: true,
    verified_at: reconciledAt,
    campaign_resource_name: campaignResourceName,
    asset_group_resource_name: assetGroupResourceName,
    budget_resource_name: budgetResourceName,
  },
};

const {
  data: finalizedOperation,
  error: finalizationError,
} = await supabaseAdmin
  .from("google_ads_campaign_operations")
  .update({
    status: "completed",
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
  console.error("PMax reconciliation verified but finalization failed:", {
    operationId: operation.id,
    finalizationError,
  });

  return NextResponse.json(
    {
      success: false,
      code: "PMAX_VERIFIED_FINALIZATION_FAILED",
      error:
        "Google Ads resources were verified, but the operation could not be finalized in the database. No Google Ads changes were made.",
      verification,
      operation_id: operation.id,
      operation_status: "needs_reconciliation",
      reconciliation_required: true,
      readOnly: true,
      databaseUpdated: false,
      campaignCreated: false,
      budgetCreated: false,
      assetsUploaded: false,
      mutationPerformed: false,
    },
    { status: 500 },
  );
}

return NextResponse.json(
  {
    success: true,
    code: "PMAX_RECONCILIATION_FINALIZED",
    verification,
    operation_id: operation.id,
    operation_status: "completed",
    reconciliation_required: false,
    reconciled_at: reconciledAt,
    readOnly: false,
    databaseUpdated: true,
    campaignCreated: false,
    budgetCreated: false,
    assetsUploaded: false,
    mutationPerformed: false,
  },
  { status: 200 },
);

  } catch (error) {
    console.error("PMax reconciliation failed:", error);

    return NextResponse.json(
      {
        success: false,
        code: "PMAX_RECONCILIATION_ERROR",
        error:
          "Performance Max reconciliation could not be completed. Manual review is required.",
        readOnly: true,
        databaseUpdated: false,
        mutationPerformed: false,
      },
      { status: 500 },
    );
  }
}
