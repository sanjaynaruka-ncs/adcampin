
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { supabaseAdmin } from "@/lib/supabase-admin";

type AccountRow = {
  id: string;
  platform_connection_id: string | null;
};

type CampaignRow = {
  id: string;
  created_via: string | null;
};

type RecommendationRow = {
  id: string;
  ad_account_id: string | null;
  campaign_id: string | null;
};

type ActionRow = {
  id: string;
  ad_account_id: string | null;
  campaign_id: string | null;
  recommendation_id: string | null;
};

type IdRow = {
  id: string;
};

async function fetchAllRows<T>(
  table: string,
  columns: string,
  column: string,
  values: string[],
): Promise<T[]> {
  if (values.length === 0) return [];

  const rows: T[] = [];
  const pageSize = 1000;

  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabaseAdmin
      .from(table)
      .select(columns)
      .in(column, values)
      .range(offset, offset + pageSize - 1);

    if (error) throw error;

    const page = (data ?? []) as T[];
    rows.push(...page);

    if (page.length < pageSize) break;
  }

  return rows;
}

async function fetchAllGoogleAdsAccounts(
  organizationId: string,
): Promise<AccountRow[]> {
  const rows: AccountRow[] = [];
  const pageSize = 1000;

  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabaseAdmin
      .from("ad_accounts")
      .select("id, platform_connection_id")
      .eq("organization_id", organizationId)
      .eq("platform", "google_ads")
      .range(offset, offset + pageSize - 1);

    if (error) throw error;

    const page = (data ?? []) as AccountRow[];
    rows.push(...page);

    if (page.length < pageSize) break;
  }

  return rows;
}

async function countRows(
  table: string,
  column: string,
  values: string[],
): Promise<number> {
  if (values.length === 0) return 0;

  const { count, error } = await supabaseAdmin
    .from(table)
    .select("id", { count: "exact", head: true })
    .in(column, values);

    if (error) {
      console.error("[Deletion Preview] Count query failed:", {
        table,
        column,
        values,
        error,
        errorMessage: error.message,
        errorCode: error.code,
        errorDetails: error.details,
        errorHint: error.hint,
      });

      throw error;
    }

    return count ?? 0;
}

function uniqueById<T extends IdRow>(rows: T[]): T[] {
  return [...new Map(rows.map((row) => [row.id, row])).values()];
}

function scopeClassification(
  inScope: boolean,
  classification: string,
): string {
  return inScope ? classification : "not_in_scope";
}

async function buildDeletionPreview(requestId: string) {
  let previewStep = "Reading deletion request";

  try {
    const { data: deletionRequest, error: requestError } =
      await supabaseAdmin
        .from("google_ads_data_deletion_requests")
        .select(
          "id, organization_id, requested_scope, status, created_at",
        )
        .eq("id", requestId)
        .maybeSingle();

    if (requestError) throw requestError;

    if (!deletionRequest) {
      return NextResponse.json(
        {
          success: false,
          error: "Deletion request not found.",
        },
        { status: 404 },
      );
    }

    if (deletionRequest.status !== "verified") {
      return NextResponse.json(
        {
          success: false,
          error: "Impact preview is available only for verified requests.",
        },
        { status: 409 },
      );
    }

    const requestedScope = deletionRequest.requested_scope;

    if (
      requestedScope !== "connection_data" &&
      requestedScope !== "campaign_data" &&
      requestedScope !== "all_google_ads_data"
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "Unsupported Google Ads deletion scope.",
        },
        { status: 409 },
      );
    }

    const isConnectionScope =
      requestedScope === "connection_data" ||
      requestedScope === "all_google_ads_data";

    const isCampaignScope =
      requestedScope === "campaign_data" ||
      requestedScope === "all_google_ads_data";

    const isAllScope = requestedScope === "all_google_ads_data";
    const organizationId = deletionRequest.organization_id;

    previewStep = "Loading Google Ads accounts";
    const accountRows =
      await fetchAllGoogleAdsAccounts(organizationId);

    const accountIds = accountRows.map((item) => item.id);

    previewStep = "Counting Google Ads connections";
    const { count: connectionCountResult, error: connectionError } =
      await supabaseAdmin
        .from("platform_connections")
        .select("id", { count: "exact", head: true })
        .eq("organization_id", organizationId)
        .eq("platform", "google_ads");

    if (connectionError) throw connectionError;

    const connectionCount = connectionCountResult ?? 0;

    previewStep = "Loading campaigns";
    const campaigns = await fetchAllRows<CampaignRow>(
      "ad_manager_campaigns",
      "id, created_via",
      "ad_account_id",
      accountIds,
    );

    const importedCampaignRows = campaigns.filter(
      (item) => item.created_via === "google_ads",
    );

    const importedCampaignIds = importedCampaignRows.map(
      (item) => item.id,
    );

    const importedCampaigns = importedCampaignRows.length;

    const adCampinCampaigns = campaigns.filter(
      (item) => item.created_via === "adcampin",
    ).length;

    const otherCampaigns =
      campaigns.length - importedCampaigns - adCampinCampaigns;

    // Campaign children are counted only for campaigns actually deleted.
    previewStep = "Counting campaign metrics";
    const metricsCount = await countRows(
      "campaign_metrics",
      "campaign_id",
      importedCampaignIds,
    );

    previewStep = "Loading ad groups";
    const adGroups = await fetchAllRows<IdRow>(
      "ad_groups",
      "id",
      "campaign_id",
      importedCampaignIds,
    );

    const adGroupIds = adGroups.map((item) => item.id);

    previewStep = "Counting ads";
    const adsCount = await countRows(
      "ads",
      "ad_group_id",
      adGroupIds,
    );

    previewStep = "Counting campaign operations";
    const operationsCount = await countRows(
      "google_ads_campaign_operations",
      "ad_account_id",
      accountIds,
    );

    previewStep = "Counting sync jobs";
    const syncJobsCount = isCampaignScope
      ? await countRows(
          "sync_jobs",
          "ad_account_id",
          accountIds,
        )
      : 0;

        const videoAssetProbe = await supabaseAdmin
      .from("google_ads_video_assets")
      .select("id")
      .limit(1);

    console.log("[Deletion Preview] Video asset probe:", {
      data: videoAssetProbe.data,
      error: videoAssetProbe.error,
      status: videoAssetProbe.status,
      statusText: videoAssetProbe.statusText,
    });

    previewStep = "Counting video assets";

    console.log("[Deletion Preview] Video asset count input:", {
      organizationId,
      accountIds,
      accountIdsLength: accountIds.length,
    });

    const videoAssetsCount = await countRows(
      "google_ads_video_assets",
      "ad_account_id",
      accountIds,
    );

    console.log("[Deletion Preview] Video asset count result:", {
      videoAssetsCount,
    });

    previewStep = "Counting app promotion drafts";
    const draftsCount = await countRows(
      "app_promotion_drafts",
      "ad_account_id",
      accountIds,
    );

    // Recommendations associated with imported campaigns are scrubbed
    // for campaign_data and all_google_ads_data.
    previewStep = "Loading campaign recommendations";
    const campaignRecommendations =
      await fetchAllRows<RecommendationRow>(
        "ai_recommendations",
        "id, ad_account_id, campaign_id",
        "campaign_id",
        importedCampaignIds,
      );

    // all_google_ads_data also scrubs account-linked recommendations,
    // including recommendations that have no campaign reference.
    previewStep = "Loading account recommendations";
    const accountRecommendations = isAllScope
      ? await fetchAllRows<RecommendationRow>(
          "ai_recommendations",
          "id, ad_account_id, campaign_id",
          "ad_account_id",
          accountIds,
        )
      : [];

    const recommendations = uniqueById([
      ...campaignRecommendations,
      ...accountRecommendations,
    ]);

    const recommendationIds = recommendations.map(
      (item) => item.id,
    );

    // Actions are included when directly linked to an imported campaign,
    // linked to an affected recommendation, or linked to an account
    // under the all_google_ads_data scope.
    previewStep = "Loading campaign actions";
    const campaignActions = await fetchAllRows<ActionRow>(
      "ai_actions",
      "id, ad_account_id, campaign_id, recommendation_id",
      "campaign_id",
      importedCampaignIds,
    );

    previewStep = "Loading recommendation actions";
    const recommendationActions = await fetchAllRows<ActionRow>(
      "ai_actions",
      "id, ad_account_id, campaign_id, recommendation_id",
      "recommendation_id",
      recommendationIds,
    );

    previewStep = "Loading account actions";
    const accountActions = isAllScope
      ? await fetchAllRows<ActionRow>(
          "ai_actions",
          "id, ad_account_id, campaign_id, recommendation_id",
          "ad_account_id",
          accountIds,
        )
      : [];

    const actions = uniqueById([
      ...campaignActions,
      ...recommendationActions,
      ...accountActions,
    ]);

    const actionIds = actions.map((item) => item.id);

    previewStep = "Loading approval requests";
    const approvals = await fetchAllRows<IdRow>(
      "approval_requests",
      "id",
      "action_id",
      actionIds,
    );

    // Audit records can be linked directly to a campaign, directly
    // to an account, or indirectly through an affected AI action.
    previewStep = "Loading campaign audit logs";
    const campaignAuditLogs = await fetchAllRows<IdRow>(
      "audit_logs",
      "id",
      "campaign_id",
      importedCampaignIds,
    );

    previewStep = "Loading account audit logs";
    const accountAuditLogs = isAllScope
      ? await fetchAllRows<IdRow>(
          "audit_logs",
          "id",
          "ad_account_id",
          accountIds,
        )
      : [];

    previewStep = "Loading action audit logs";
    const actionAuditLogs = await fetchAllRows<IdRow>(
      "audit_logs",
      "id",
      "action_id",
      actionIds,
    );
    const auditLogs = uniqueById([
      ...campaignAuditLogs,
      ...accountAuditLogs,
      ...actionAuditLogs,
    ]);

    return NextResponse.json(
      {
        success: true,
        previewOnly: true,
        deletionRequest: {
          id: deletionRequest.id,
          requestedScope,
          status: deletionRequest.status,
          createdAt: deletionRequest.created_at,
        },
        inventory: [
          {
            key: "google_ads_accounts",
            label: "Google Ads accounts",
            count: accountRows.length,
            classification: isAllScope
              ? "anonymize_preserve"
              : requestedScope === "connection_data"
                ? "deactivate_preserve"
                : "preserve",
          },
          {
            key: "google_ads_connections",
            label: "Google Ads connections",
            count: connectionCount,
            classification: scopeClassification(
              isConnectionScope,
              "revoke",
            ),
          },
          {
            key: "imported_campaigns",
            label: "Google Ads imported campaigns",
            count: importedCampaigns,
            classification: scopeClassification(
              isCampaignScope,
              "delete",
            ),
          },
          {
            key: "adcampin_campaigns",
            label: "AdCampin-created campaigns",
            count: adCampinCampaigns,
            classification: "preserve",
          },
          {
            key: "other_campaigns",
            label: "Campaigns with other or unknown origin",
            count: otherCampaigns,
            classification: "preserve",
          },
          {
            key: "campaign_metrics",
            label: "Imported campaign metrics",
            count: metricsCount,
            classification: scopeClassification(
              isCampaignScope,
              "delete",
            ),
          },
          {
            key: "ad_groups",
            label: "Imported campaign ad groups",
            count: adGroups.length,
            classification: scopeClassification(
              isCampaignScope,
              "delete",
            ),
          },
          {
            key: "ads",
            label: "Imported campaign ads",
            count: adsCount,
            classification: scopeClassification(
              isCampaignScope,
              "delete",
            ),
          },
          {
            key: "campaign_operations",
            label: "Google Ads campaign operations",
            count: operationsCount,
            classification: scopeClassification(
              isCampaignScope,
              "scrub_preserve",
            ),
          },
          {
            key: "sync_jobs",
            label: "Google Ads sync jobs",
            count: syncJobsCount,
            classification: scopeClassification(
              isCampaignScope,
              "scrub_preserve",
            ),
          },
          {
            key: "google_ads_video_assets",
            label: "Google Ads video-asset associations",
            count: videoAssetsCount,
            classification: scopeClassification(
              isCampaignScope,
              "delete",
            ),
          },
          {
            key: "ai_recommendations",
            label: "AI recommendations",
            count: recommendations.length,
            classification: scopeClassification(
              isCampaignScope,
              "scrub_preserve",
            ),
          },
          {
            key: "ai_actions",
            label: "AI actions",
            count: actions.length,
            classification: scopeClassification(
              isCampaignScope,
              "scrub_preserve",
            ),
          },
          {
            key: "approval_requests",
            label: "Approval requests",
            count: approvals.length,
            classification: scopeClassification(
              isCampaignScope,
              "scrub_preserve",
            ),
          },
          {
            key: "audit_logs",
            label: "Audit logs",
            count: auditLogs.length,
            classification: scopeClassification(
              isCampaignScope,
              "scrub_preserve",
            ),
          },
          {
            key: "app_promotion_drafts",
            label: "Saved app-promotion drafts",
            count: draftsCount,
            classification: "preserve",
          },
        ],
        safeguards: [
          "This endpoint performs SELECT queries only.",
          "No customer records are deleted or modified by this preview.",
          "The organization is derived from the stored deletion request.",
          "Campaign metrics, ad groups and ads are counted only for imported Google Ads campaigns.",
          "AI recommendations, actions, approvals and audit logs are retained with Google Ads-derived content scrubbed.",
          "Google Ads account records are preserved; all_google_ads_data anonymizes account identifiers.",
          "AdCampin-created campaigns and campaigns with other or unknown origin are preserved.",
          "Google Ads campaign operation records are retained with sensitive identifiers scrubbed.",
          "Saved app-promotion drafts are preserved.",
          "Video-library source content and storage objects are not deletion targets.",
        ],
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      },
    );
  } catch (error: unknown) {console.error("Google Ads deletion preview failed at:", previewStep, {
  error,
  errorJson: JSON.stringify(error),
  errorName: error instanceof Error ? error.name : undefined,
  errorStack: error instanceof Error ? error.stack : undefined,
});

    const message =
      error instanceof Error ? error.message : "";

    if (message === "Unauthorized") {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    if (
      message === "Forbidden" ||
      message === "IP address not allowed"
    ) {
      return NextResponse.json(
        { success: false, error: "Forbidden" },
        { status: 403 },
      );
    }

    return NextResponse.json(
      {
        success: false,
        error: "Unable to calculate the deletion impact preview.",
      },
      { status: 500 },
    );
  }
}
export async function GET(request: Request) {
  try {
    await requireAdmin();

    const requestId = new URL(request.url).searchParams.get("requestId");

    if (!requestId) {
      return NextResponse.json(
        {
          success: false,
          error: "A deletion request ID is required.",
        },
        { status: 400 },
      );
    }

    return await buildDeletionPreview(requestId);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "";

    if (message === "Unauthorized") {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    if (
      message === "Forbidden" ||
      message === "IP address not allowed"
    ) {
      return NextResponse.json(
        { success: false, error: "Forbidden" },
        { status: 403 },
      );
    }

    console.error("[Google Ads deletion preview GET]", error);

    return NextResponse.json(
      {
        success: false,
        error: "Unable to calculate the deletion impact preview.",
      },
      { status: 500 },
    );
  }
}
export async function POST(request: Request) {
  try {
    const { user } = await requireAdmin();

    let body: { requestId?: unknown };

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, error: "Invalid request body." },
        { status: 400 },
      );
    }

    if (
      typeof body.requestId !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        body.requestId,
      )
    ) {
      return NextResponse.json(
        { success: false, error: "A valid deletion request ID is required." },
        { status: 400 },
      );
    }

    const requestId = body.requestId;

    // Reuse the server-side calculation directly.
    // No inventory supplied by the browser is trusted.
    const previewResponse = await buildDeletionPreview(requestId);

    const previewPayload = (await previewResponse.json()) as {
      success?: boolean;
      error?: string;
      deletionRequest?: {
        id?: string;
        requestedScope?: string;
        status?: string;
      };
      inventory?: unknown[];
      safeguards?: string[];
    };

    if (!previewResponse.ok || !previewPayload.success) {
      return NextResponse.json(
        {
          success: false,
          error:
            previewPayload.error ??
            "Unable to calculate the deletion impact preview.",
        },
        {
          status: previewResponse.status,
          headers: { "Cache-Control": "no-store, private" },
        },
      );
    }

    if (
      !Array.isArray(previewPayload.inventory) ||
      previewPayload.deletionRequest?.id !== requestId
    ) {
      return NextResponse.json(
        { success: false, error: "Invalid server preview result." },
        { status: 500 },
      );
    }

    // Recheck the stored request after inventory calculation.
    const { data: deletionRequest, error: requestError } =
      await supabaseAdmin
        .from("google_ads_data_deletion_requests")
        .select("id, organization_id, requested_scope, status")
        .eq("id", requestId)
        .maybeSingle();

    if (requestError) throw requestError;

    if (!deletionRequest) {
      return NextResponse.json(
        { success: false, error: "Deletion request not found." },
        { status: 404 },
      );
    }

    if (
      deletionRequest.status !== "verified" ||
      previewPayload.deletionRequest.requestedScope !==
        deletionRequest.requested_scope
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "The deletion request changed. Generate a new preview.",
        },
        { status: 409 },
      );
    }

    // Obtain the canonical inventory and fingerprint from PostgreSQL.
    const { data: snapshot, error: snapshotError } =
      await supabaseAdmin.rpc(
        "google_ads_deletion_inventory_snapshot",
        {
          p_request_id: requestId,
        },
      );

    if (snapshotError) throw snapshotError;

    if (
      !snapshot ||
      !Array.isArray(snapshot.inventory) ||
      typeof snapshot.fingerprint !== "string" ||
      !/^[a-f0-9]{32}$/i.test(snapshot.fingerprint)
    ) {
      throw new Error("Invalid database inventory snapshot.");
    }

    // Persist the database-calculated inventory and fingerprint.
    const { data: authorization, error: insertError } =
      await supabaseAdmin
        .from("google_ads_deletion_preview_authorizations")
        .insert({
          request_id: deletionRequest.id,
          organization_id: deletionRequest.organization_id,
          requested_scope: deletionRequest.requested_scope,
          inventory: snapshot.inventory,
          inventory_fingerprint: snapshot.fingerprint,
          created_by: user.id,
        })
        .select("id, expires_at")
        .single();

    if (insertError) throw insertError;

    return NextResponse.json(
      {
        success: true,
        previewOnly: true,
        previewId: authorization.id,
        expiresAt: authorization.expires_at,
        deletionRequest: previewPayload.deletionRequest,
        inventory: snapshot.inventory,
        safeguards: previewPayload.safeguards,
      },
      {
        headers: { "Cache-Control": "no-store, private" },
      },
    );
  } catch (error: unknown) {
    console.error("[Google Ads deletion preview authorization]", error);

    const message = error instanceof Error ? error.message : "";

    if (message === "Unauthorized") {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    if (
      message === "Forbidden" ||
      message === "IP address not allowed"
    ) {
      return NextResponse.json(
        { success: false, error: "Forbidden" },
        { status: 403 },
      );
    }

    return NextResponse.json(
      {
        success: false,
        error: "Unable to create preview authorization.",
      },
      { status: 500 },
    );
  }
}

