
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

  if (error) throw error;

  return count ?? 0;
}

function scopeClassification(
  inScope: boolean,
  classification: string,
): string {
  return inScope ? classification : "not_in_scope";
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

    if (
      deletionRequest.status !== "verified" &&
      deletionRequest.status !== "processing"
    ) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Impact preview is available only for verified or processing requests.",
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

    // Always derive organization scope from the stored request.
    const organizationId = deletionRequest.organization_id;

    const { data: accounts, error: accountsError } =
      await supabaseAdmin
        .from("ad_accounts")
        .select("id, platform_connection_id")
        .eq("organization_id", organizationId)
        .eq("platform", "google_ads");

    if (accountsError) throw accountsError;

    const accountRows = (accounts ?? []) as AccountRow[];
    const accountIds = accountRows.map((item) => item.id);

    // Count every Google Ads connection in this organization,
    // including connections not currently linked to an account.
    const { count: connectionCountResult, error: connectionError } =
      await supabaseAdmin
        .from("platform_connections")
        .select("id", { count: "exact", head: true })
        .eq("organization_id", organizationId)
        .eq("platform", "google_ads");

    if (connectionError) throw connectionError;

    const connectionCount = connectionCountResult ?? 0;

    const campaigns = await fetchAllRows<CampaignRow>(
      "ad_manager_campaigns",
      "id, created_via",
      "ad_account_id",
      accountIds,
    );

    const campaignIds = campaigns.map((item) => item.id);

    const importedCampaigns = campaigns.filter(
      (item) => item.created_via === "google_ads",
    ).length;

    const adCampinCampaigns = campaigns.filter(
      (item) => item.created_via === "adcampin",
    ).length;

    const otherCampaigns =
      campaigns.length - importedCampaigns - adCampinCampaigns;

    const metricsCount = await countRows(
      "campaign_metrics",
      "campaign_id",
      campaignIds,
    );

    const adGroups = await fetchAllRows<{ id: string }>(
      "ad_groups",
      "id",
      "campaign_id",
      campaignIds,
    );

    const adGroupIds = adGroups.map((item) => item.id);

    const adsCount = await countRows(
      "ads",
      "ad_group_id",
      adGroupIds,
    );

    const operationsCount = await countRows(
      "google_ads_campaign_operations",
      "ad_account_id",
      accountIds,
    );

    const videoAssetsCount = await countRows(
      "google_ads_video_assets",
      "ad_account_id",
      accountIds,
    );

    const draftsCount = await countRows(
      "app_promotion_drafts",
      "ad_account_id",
      accountIds,
    );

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
            classification: "preserve_review",
          },
          {
            key: "google_ads_connections",
            label: "Google Ads connections",
            count: connectionCount,
            classification: scopeClassification(
              isConnectionScope,
              "review",
            ),
          },
          {
            key: "imported_campaigns",
            label: "Google Ads imported campaigns",
            count: importedCampaigns,
            classification: scopeClassification(
              isCampaignScope,
              "review",
            ),
          },
          {
            key: "adcampin_campaigns",
            label: "AdCampin-created campaigns",
            count: adCampinCampaigns,
            classification: scopeClassification(
              isCampaignScope,
              "preserve_review",
            ),
          },
          {
            key: "other_campaigns",
            label: "Campaigns with other or unknown origin",
            count: otherCampaigns,
            classification: scopeClassification(
              isCampaignScope,
              "review",
            ),
          },
          {
            key: "campaign_metrics",
            label: "Campaign metrics",
            count: metricsCount,
            classification: scopeClassification(
              isCampaignScope,
              "review",
            ),
          },
          {
            key: "ad_groups",
            label: "Campaign ad groups",
            count: adGroups.length,
            classification: scopeClassification(
              isCampaignScope,
              "review",
            ),
          },
          {
            key: "ads",
            label: "Campaign ads",
            count: adsCount,
            classification: scopeClassification(
              isCampaignScope,
              "review",
            ),
          },
          {
            key: "campaign_operations",
            label: "Google Ads campaign operations",
            count: operationsCount,
            classification: scopeClassification(
              isCampaignScope,
              "preserve_review",
            ),
          },
          {
            key: "google_ads_video_assets",
            label: "Google Ads video-asset associations",
            count: videoAssetsCount,
            classification: scopeClassification(
              isCampaignScope,
              "review",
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
          "No customer records are deleted or modified.",
          "The organization is derived from the stored deletion request.",
          "Categories outside the requested scope are marked not_in_scope.",
          "Google Ads account records are preserved as contextual references.",
          "AdCampin-created campaigns and campaign operations require separate review.",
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
  } catch (error: unknown) {
    console.error("Google Ads deletion preview error:", error);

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
