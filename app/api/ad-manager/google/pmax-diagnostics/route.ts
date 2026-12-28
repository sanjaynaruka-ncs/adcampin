
import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServerClient } from "../../../../../lib/supabase-server";
import { getOrCreateOrganization } from "../../../../../lib/ad-manager/organization";
import {
  getGoogleAdsConnection,
  assertGoogleAdsCampaignDataNotSuppressed,
} from "../../../../../lib/ad-manager/google/google-ads-connection";
import { googleAdsRequest } from "../../../../../lib/ad-manager/google/client";

type SearchBatch = {
  results?: Array<{
    assetGroup?: {
      resourceName?: string;
      name?: string;
      campaign?: string;
      adStrength?: string;
      assetCoverage?: {
        adStrengthActionItems?: unknown[];
      };
    };
    assetGroupAsset?: {
      asset?: string;
      fieldType?: string;
      status?: string;
      primaryStatus?: string;
      primaryStatusReasons?: string[];
      policySummary?: {
        approvalStatus?: string;
        reviewStatus?: string;
      };
    };
    asset?: {
      resourceName?: string;
      id?: string;
      name?: string;
      type?: string;
      imageAsset?: {
        fileSize?: string;
        mimeType?: string;
        fullSize?: {
          widthPixels?: number;
          heightPixels?: number;
          url?: string;
        };
      };
    };
  }>;
};

function getRows(response: SearchBatch | SearchBatch[]) {
  const batches = Array.isArray(response) ? response : [response];
  return batches.flatMap((batch) => batch.results ?? []);
}

function normalizeCustomerId(value: string) {
  return value.replace(/-/g, "").trim();
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const assetGroupResourceName =
      typeof body.assetGroupResourceName === "string"
        ? body.assetGroupResourceName.trim()
        : "";

    const supabase = await getSupabaseServerClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { success: false, error: "Authentication required." },
        { status: 401 }
      );
    }

    const { organizationId } = await getOrCreateOrganization(
      supabase,
      user.id
    );

    const { data: adAccount, error: adAccountError } = await supabase
      .from("ad_accounts")
      .select(
        "external_account_id, platform_connection_id, login_customer_id"
      )
      .eq("organization_id", organizationId)
      .eq("platform", "google_ads")
      .eq("status", "active")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (adAccountError) {
      throw new Error(adAccountError.message);
    }

    if (!adAccount?.platform_connection_id) {
      return NextResponse.json(
        {
          success: false,
          error: "No active Google Ads account connection found.",
        },
        { status: 404 }
      );
    }

    let connection;

    try {
      connection = await getGoogleAdsConnection({
        organizationId,
        connectionId: adAccount.platform_connection_id,
      });
    } catch {
      return NextResponse.json(
        {
          success: false,
          error: "Google Ads refresh token is unavailable.",
        },
        { status: 400 }
      );
    }

    const customerId = normalizeCustomerId(
      adAccount.external_account_id ?? ""
    );

    if (!/^\d{10}$/.test(customerId)) {
      return NextResponse.json(
        { success: false, error: "Invalid Google Ads customer ID." },
        { status: 400 }
      );
    }

    const expectedPrefix = `customers/${customerId}/assetGroups/`;

    if (
      !assetGroupResourceName.startsWith(expectedPrefix) ||
      !new RegExp(
        `^customers/${customerId}/assetGroups/\\d+$`
      ).test(assetGroupResourceName)
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid asset group resource for the selected customer.",
        },
        { status: 400 }
      );
    }

    const assetGroupQuery = `
      SELECT
        asset_group.resource_name,
        asset_group.name,
        asset_group.campaign,
        asset_group.ad_strength,
        asset_group.asset_coverage.ad_strength_action_items
      FROM asset_group
      WHERE asset_group.resource_name = '${assetGroupResourceName}'
    `;

    await assertGoogleAdsCampaignDataNotSuppressed(organizationId);

    const assetGroupResponse = await googleAdsRequest<SearchBatch[]>(

      connection.refreshToken,
      customerId,
      "googleAds:searchStream",
      {
        method: "POST",
        body: JSON.stringify({ query: assetGroupQuery }),
        loginCustomerId: adAccount.login_customer_id ?? null,
      }
    );

    const assetGroupRows = getRows(assetGroupResponse);
    const assetGroup = assetGroupRows[0]?.assetGroup;

    if (!assetGroup?.resourceName) {
      return NextResponse.json(
        {
          success: false,
          error: "Google Ads did not return the requested asset group.",
        },
        { status: 404 }
      );
    }

    const assetQuery = `
      SELECT
        asset_group_asset.asset,
        asset_group_asset.field_type,
        asset_group_asset.status,
        asset_group_asset.primary_status,
        asset_group_asset.primary_status_reasons,
        asset_group_asset.policy_summary.approval_status,
        asset_group_asset.policy_summary.review_status
      FROM asset_group_asset
      WHERE asset_group_asset.asset_group = '${assetGroupResourceName}'
    `;

    await assertGoogleAdsCampaignDataNotSuppressed(organizationId);

    const assetResponse = await googleAdsRequest<SearchBatch[]>(
      connection.refreshToken,
      customerId,
      "googleAds:searchStream",
      {
        method: "POST",
        body: JSON.stringify({ query: assetQuery }),
        loginCustomerId: adAccount.login_customer_id ?? null,
      }
    );

    const assets = getRows(assetResponse)
      .map((row) => row.assetGroupAsset)
      .filter(Boolean);

    const imageAssetResourceNames = [
      ...new Set(
        assets
          .filter((asset) =>
            [
              "MARKETING_IMAGE",
              "SQUARE_MARKETING_IMAGE",
              "PORTRAIT_MARKETING_IMAGE",
            ].includes(asset?.fieldType ?? "")
          )
          .map((asset) => asset?.asset)
          .filter((asset): asset is string => Boolean(asset))
      ),
    ];

    const imageAssetsQuery = imageAssetResourceNames.length
      ? `
          SELECT
            asset.resource_name,
            asset.id,
            asset.name,
            asset.type,
            asset.image_asset.file_size,
            asset.image_asset.mime_type,
            asset.image_asset.full_size.width_pixels,
            asset.image_asset.full_size.height_pixels,
            asset.image_asset.full_size.url
          FROM asset
          WHERE asset.resource_name IN (
            ${imageAssetResourceNames.map((name) => `'${name}'`).join(",")}
          )
        `
      : "";

    let imageAssetsResponse: SearchBatch[] = [];

    if (imageAssetsQuery) {
      await assertGoogleAdsCampaignDataNotSuppressed(organizationId);

      imageAssetsResponse = await googleAdsRequest<SearchBatch[]>(
        connection.refreshToken,
        customerId,
        "googleAds:searchStream",
        {
          method: "POST",
          body: JSON.stringify({ query: imageAssetsQuery }),
          loginCustomerId: adAccount.login_customer_id ?? null,
        }
      );
    }

    const imageAssets = getRows(imageAssetsResponse)
      .map((row) => row.asset)
      .filter(Boolean);

    const imageAssetMetadataByResourceName = new Map(
      imageAssets.map((asset) => [asset?.resourceName, asset])
    );

    const assetsWithImageMetadata = assets.map((asset) => ({
      ...asset,
      imageMetadata:
        imageAssetMetadataByResourceName.get(asset?.asset) ?? null,
    }));

    return NextResponse.json({
      success: true,
      customerId,
      assetGroup: {
        resourceName: assetGroup.resourceName,
        name: assetGroup.name,
        campaign: assetGroup.campaign,
        adStrength: assetGroup.adStrength,
        actionItems:
          assetGroup.assetCoverage?.adStrengthActionItems ?? [],
      },
      assetSummary: {
        total: assets.length,
        byFieldType: assets.reduce(
          (counts, asset) => {
            const type = asset?.fieldType ?? "UNKNOWN";
            counts[type] = (counts[type] ?? 0) + 1;
            return counts;
          },
          {} as Record<string, number>
        ),
      },
      assets: assetsWithImageMetadata,
    });
  } catch (error) {
    console.error("[PMAX DIAGNOSTIC ERROR]", error);

    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Performance Max diagnostic failed.",
      },
      { status: 500 }
    );
  }
}
