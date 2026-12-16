import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { googleAdsRequest } from "../../../../../lib/ad-manager/google/client";

import {
  resolveExistingPerformanceMaxAssets,
} from "../../../../../lib/ad-manager/google/performance-max-asset-resolver";
import {
  validatePerformanceMaxImageBytes,
} from "../../../../../lib/ad-manager/google/performance-max-image-download";
import {
  validatePerformanceMaxTextAssets,
  type PerformanceMaxImageKind,
} from "../../../../../lib/ad-manager/google/performance-max-assets";
import { getSupabaseServerClient } from "../../../../../lib/supabase-server";
import { getGoogleAdsConnection } from "../../../../../lib/ad-manager/google/google-ads-connection";

type CampaignPlan = {
  daily_budget?: number | string | null;
  selected_objective?: string;
};

type CampaignBuild = {
  ready_for_review?: boolean;
  campaign_type?: string;
  recommended_campaign_type?: string;
  campaign_name?: string;
  bidding_strategy?: string;
  objective?: string;
  objective_id?: string;
  performance_max_assets?: {
    business_name?: string;
    final_url?: string;
    headlines?: string[];
    long_headlines?: string[];
    descriptions?: string[];
  };
};

function isRecord(
  value: unknown,
): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

function isStringArray(value: unknown): value is string[] {
  return (
    Array.isArray(value) &&
    value.every(
      (item) =>
        typeof item === "string" &&
        item.trim().length > 0,
    )
  );
}

function isPerformanceMaxBuild(
  build: CampaignBuild,
): boolean {
  const campaignType = String(
    build.campaign_type ?? build.recommended_campaign_type ?? "",
  )
    .trim()
    .toLowerCase();

  return (
    campaignType.includes("performance max") ||
    campaignType.includes("performance_max") ||
    campaignType === "pmax"
  );
}

type StoredPmaxAsset = {
  kind: PerformanceMaxImageKind;
  path: string;
  fileName: string;
  contentType: string;
  fileSizeBytes: number;
  width: number;
  height: number;
};

type ResolvedPmaxImage = {
  kind: PerformanceMaxImageKind;
  path: string;
  bytes: Buffer;
  sha256: string;
  contentType: string;
  fileSizeBytes: number;
  width: number;
  height: number;
};

function isStoredPmaxAsset(
  value: unknown,
): value is StoredPmaxAsset {
  if (!isRecord(value)) {
    return false;
  }

  return (
    (value.kind === "landscape" ||
      value.kind === "square" ||
      value.kind === "portrait" ||
      value.kind === "logo") &&
    typeof value.path === "string" &&
    typeof value.fileName === "string" &&
    typeof value.contentType === "string" &&
    typeof value.fileSizeBytes === "number" &&
    Number.isFinite(value.fileSizeBytes) &&
    typeof value.width === "number" &&
    Number.isFinite(value.width) &&
    typeof value.height === "number" &&
    Number.isFinite(value.height)
  );
}

function isOwnedPmaxAssetPath(
  path: string,
  userId: string,
  kind: PerformanceMaxImageKind,
): boolean {
  const parts = path.split("/");

  return (
    parts.length === 3 &&
    parts[0] === userId &&
    parts[1] === kind &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|gif)$/i.test(
      parts[2],
    )
  );
}

async function resolveStoredPmaxImages(
  supabase: Awaited<ReturnType<typeof getSupabaseServerClient>>,
  userId: string,
): Promise<ResolvedPmaxImage[]> {
  const { data: profile, error: profileError } = await supabase
    .from("business_profiles")
    .select("pmax_creative_assets")
    .eq("user_id", userId)
    .maybeSingle();

  if (profileError) {
    throw new Error("PMAX_BUSINESS_PROFILE_LOOKUP_FAILED");
  }

  if (!profile || !Array.isArray(profile.pmax_creative_assets)) {
    throw new Error("PMAX_SAVED_IMAGES_NOT_FOUND");
  }

  const storedAssets = profile.pmax_creative_assets;

  if (storedAssets.length === 0) {
    throw new Error("PMAX_SAVED_IMAGES_NOT_FOUND");
  }

  const resolvedImages: ResolvedPmaxImage[] = [];

  for (const value of storedAssets) {
    if (!isStoredPmaxAsset(value)) {
      throw new Error("PMAX_SAVED_IMAGE_METADATA_INVALID");
    }

    if (!isOwnedPmaxAssetPath(value.path, userId, value.kind)) {
      throw new Error("PMAX_SAVED_IMAGE_PATH_INVALID");
    }

    const { data: file, error: downloadError } = await supabase.storage
      .from("pmax-creative-assets")
      .download(value.path);

    if (downloadError || !file) {
      throw new Error("PMAX_SAVED_IMAGE_DOWNLOAD_FAILED");
    }

    const bytes = Buffer.from(await file.arrayBuffer());

    const validated = validatePerformanceMaxImageBytes(
      bytes,
      value.kind,
    );

    if (
      validated.metadata.contentType !== value.contentType ||
      validated.metadata.fileSizeBytes !== value.fileSizeBytes ||
      validated.metadata.width !== value.width ||
      validated.metadata.height !== value.height
    ) {
      throw new Error("PMAX_SAVED_IMAGE_METADATA_MISMATCH");
    }

    resolvedImages.push({
      kind: value.kind,
      path: value.path,
      bytes,
      sha256: createHash("sha256").update(bytes).digest("hex"),
      contentType: validated.metadata.contentType,
      fileSizeBytes: validated.metadata.fileSizeBytes,
      width: validated.metadata.width,
      height: validated.metadata.height,
    });
  }

  return resolvedImages;
}

export async function POST(request: Request) {
  try {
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

    if (!isRecord(body)) {
      return NextResponse.json(
        {
          success: false,
          code: "INVALID_REQUEST_BODY",
          error: "The request body must be a JSON object.",
        },
        { status: 400 },
      );
    }

    const plan = body.plan as CampaignPlan | undefined;
    const build = body.build as CampaignBuild | undefined;

    if (!isRecord(plan) || !isRecord(build)) {
      return NextResponse.json(
        {
          success: false,
          code: "CAMPAIGN_DATA_MISSING",
          error: "The approved campaign plan and build are required.",
        },
        { status: 400 },
      );
    }

    if (
      !isPerformanceMaxBuild(build as CampaignBuild) ||
      build.ready_for_review !== true
    ) {
      return NextResponse.json(
        {
          success: false,
          code: "PMAX_BUILD_NOT_READY",
          error:
            "A ready-for-review Performance Max campaign build is required.",
        },
        { status: 400 },
      );
    }

    const objective = String(
      plan.selected_objective ?? "",
    )
      .trim()
      .toLowerCase();

    if (!["sales", "leads", "traffic"].includes(objective)) {
      return NextResponse.json(
        {
          success: false,
          code: "PMAX_OBJECTIVE_INVALID",
          error:
            "Performance Max validation supports sales, leads, and traffic objectives only.",
        },
        { status: 400 },
      );
    }

    const dailyBudget = Number(plan.daily_budget);

    if (
      !Number.isFinite(dailyBudget) ||
      dailyBudget < 100
    ) {
      return NextResponse.json(
        {
          success: false,
          code: "PMAX_DAILY_BUDGET_INVALID",
          error:
            "The approved campaign plan must contain a valid daily budget of at least 100.",
        },
        { status: 400 },
      );
    }

    const pmaxAssets = build.performance_max_assets;

    if (
      !isRecord(pmaxAssets) ||
      typeof pmaxAssets.business_name !== "string" ||
      typeof pmaxAssets.final_url !== "string" ||
      !isStringArray(pmaxAssets.headlines) ||
      !isStringArray(pmaxAssets.long_headlines) ||
      !isStringArray(pmaxAssets.descriptions)
    ) {
      return NextResponse.json(
        {
          success: false,
          code: "PMAX_TEXT_ASSETS_INVALID",
          error:
            "The approved build is missing required Performance Max text assets.",
        },
        { status: 400 },
      );
    }

    const textAssetValidation = validatePerformanceMaxTextAssets({
      businessName: pmaxAssets.business_name,
      finalUrl: pmaxAssets.final_url,
      headlines: pmaxAssets.headlines,
      longHeadlines: pmaxAssets.long_headlines,
      descriptions: pmaxAssets.descriptions,
    });

    if (!textAssetValidation.valid) {
      return NextResponse.json(
        {
          success: false,
          code: "PMAX_TEXT_ASSETS_INVALID",
          error: "The Performance Max text assets failed validation.",
          issues: textAssetValidation.issues,
        },
        { status: 400 },
      );
    }

    // Resource names supplied by the browser are never trusted.
    // The server-side resolver must discover and verify every resource.
    const forbiddenClientFields = [
      "budgetResourceName",
      "assetGroupName",
      "assets",
      "landscapeImages",
      "squareImages",
      "logos",
    ];

    if (
      forbiddenClientFields.some((field) =>
        Object.prototype.hasOwnProperty.call(body, field),
      )
    ) {
      return NextResponse.json(
        {
          success: false,
          code: "CLIENT_RESOURCE_NAMES_REJECTED",
          error:
            "Google Ads resource names and uploaded asset references must be resolved server-side.",
        },
      { status: 400 },
    );
  }

  // Resolve the user's existing organization membership without creating one.
  const { data: membership, error: membershipError } = await supabase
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
        code: "PMAX_ORGANIZATION_NOT_FOUND",
        error: "No existing organization membership was found.",
        validationOnly: false,
        campaignCreated: false,
        budgetCreated: false,
        assetsUploaded: false,
        creationImplemented: false,
      },
      { status: 409 },
    );
  }

  // Resolve an existing active Google Ads account.
  const { data: adAccount, error: adAccountError } = await supabase
    .from("ad_accounts")
    .select(
    "id, external_account_id, platform_connection_id, account_name, currency_code, timezone, login_customer_id",
    )
    .eq("organization_id", membership.organization_id)
    .eq("platform", "google_ads")
    .eq("status", "active")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (
    adAccountError ||
    !adAccount?.external_account_id ||
    !adAccount.platform_connection_id
  ) {
    return NextResponse.json(
      {
        success: false,
        code: "PMAX_GOOGLE_ADS_ACCOUNT_NOT_FOUND",
        error: "No active Google Ads account is connected.",
        validationOnly: false,
        campaignCreated: false,
        budgetCreated: false,
        assetsUploaded: false,
        creationImplemented: false,
      },
      { status: 409 },
    );
  }

  // Resolve the existing connected platform credentials.
  let connection;

  try {
    connection = await getGoogleAdsConnection({
      organizationId: membership.organization_id,
      connectionId: adAccount.platform_connection_id,
    });
  } catch (error) {
    console.error(
      "Performance Max credential lookup failed:",
      error,
    );

    return NextResponse.json(
      {
        success: false,
        code: "PMAX_GOOGLE_ADS_CONNECTION_NOT_FOUND",
        error: "The Google Ads account has no active credential connection.",
        validationOnly: false,
        campaignCreated: false,
        budgetCreated: false,
        assetsUploaded: false,
        creationImplemented: false,
      },
      { status: 409 },
    );
  }

  const customerId = String(adAccount.external_account_id)
    .replace(/-/g, "")
    .trim();

  if (!/^\d{10}$/.test(customerId)) {
    return NextResponse.json(
      {
        success: false,
        code: "PMAX_GOOGLE_ADS_CUSTOMER_ID_INVALID",
        error: "The connected Google Ads customer ID is invalid.",
        validationOnly: false,
        campaignCreated: false,
        budgetCreated: false,
        assetsUploaded: false,
        creationImplemented: false,
      },
      { status: 409 },
    );
  }

    // Resolve saved images from the authenticated user's own storage.
    // Image bytes and metadata are independently validated on the server.
    const storedImages = await resolveStoredPmaxImages(
      supabase,
      user.id,
    );

    const imageKinds = new Set(storedImages.map((image) => image.kind));

    const missingImageKinds: PerformanceMaxImageKind[] = (
      ["landscape", "square", "logo"] as const
    ).filter((kind) => !imageKinds.has(kind));

    const logoCount = storedImages.filter(
      (image) => image.kind === "logo",
    ).length;

    if (missingImageKinds.length > 0 || logoCount > 5) {
      return NextResponse.json(
        {
          success: false,
          code: "PMAX_IMAGE_ASSETS_INVALID",
          error:
            "Performance Max requires at least one landscape image, one square image, and one logo, with no more than five logos.",
          issues: [
            ...missingImageKinds.map((kind) => ({
              code: "PMAX_IMAGE_CATEGORY_REQUIRED",
              field: kind,
              message: `At least one ${kind} image is required.`,
            })),
            ...(logoCount > 5
              ? [
                  {
                    code: "PMAX_LOGOS_TOO_MANY",
                    field: "logo",
                    message: "Provide no more than five logos.",
                  },
                ]
              : []),
          ],
        },
        { status: 400 },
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

const assetResolution = await resolveExistingPerformanceMaxAssets({
  refreshToken: connection.refreshToken,
  customerId,
  businessName: pmaxAssets.business_name,
  headlines: pmaxAssets.headlines,
  longHeadlines: pmaxAssets.long_headlines,
  descriptions: pmaxAssets.descriptions,
  images: storedImages,
  googleAdsRequestFn: accountGoogleAdsRequest,
});

    return NextResponse.json(
      {
        success: true,
        code: "PMAX_ASSET_RESOLUTION_COMPLETE",
        validationOnly: true,
        assetResolutionOnly: true,
        customerId: assetResolution.customerId,
        assets: {
          businessName: assetResolution.businessName,
          headlines: assetResolution.headlines,
          longHeadlines: assetResolution.longHeadlines,
          descriptions: assetResolution.descriptions,
          images: assetResolution.images.map((image) => ({
            kind: image.kind,
            path: image.path,
            resourceName: image.resourceName,
            matched: image.matched,
          })),
          reusableAssetCount: assetResolution.reusableAssetCount,
          newAssetCount: assetResolution.newAssetCount,
        },
        campaignCreated: false,
        budgetCreated: false,
        assetsUploaded: false,
        creationImplemented: false,
      },
      { status: 200 },
    );
  } catch (error) {
    console.error(
      "Performance Max validation request failed:",
      error,
    );

    return NextResponse.json(
      {
        success: false,
        code: "PMAX_VALIDATION_REQUEST_FAILED",
        error:
          "Performance Max validation could not be completed. No campaign, budget, or assets were intentionally created.",
      },
      { status: 502 },
    );
  }
}