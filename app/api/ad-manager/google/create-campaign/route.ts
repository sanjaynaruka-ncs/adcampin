import { NextResponse } from "next/server";
import {
  decideDuplicateCampaignOperation,
  isCampaignOperationStatus,
  isEligibleForFailedCampaignRecovery,
} from "../../../../../lib/ad-manager/google/campaign-operation-idempotency";
import { verifyCampaignRecoveryResources } from "../../../../../lib/ad-manager/google/campaign-recovery-verification";

import { supabaseAdmin } from "../../../../../lib/supabase-admin";
import { getSupabaseServerClient } from "../../../../../lib/supabase-server";
import { getGoogleAdsConnection } from "../../../../../lib/ad-manager/google/google-ads-connection";
import { getOrCreateOrganization } from "../../../../../lib/ad-manager/organization";
import { googleAdsRequest } from "../../../../../lib/ad-manager/google/client";
import {
  discoverWebsiteSitelinkCandidates,
} from "../../../../../lib/ad-manager/google/website-sitelink-discovery";

import {
  createCampaignSitelinks,
} from "../../../../../lib/ad-manager/google/campaign-sitelinks";
import {
  verifyConversionTracking,
} from "../../../../../lib/ad-manager/google/conversion-tracking-verification";
import {
  buildValidatedBiddingConfiguration,
} from "../../../../../lib/ad-manager/google/bidding-configuration";

import {
  normalizeBiddingStrategy,
} from "../../../../../lib/ad-manager/google/bidding-strategy-normalizer";

import {
  validateCustomerAcquisitionMode,
} from "../../../../../lib/ad-manager/google/customer-acquisition";

import {
  isCampaignCreationImplemented,
} from "../../../../../lib/ad-manager/google/capability-registry";

import {
  validateSearchAdAssets,
} from "../../../../../lib/ad-manager/google/search-ad-assets";

import {
  buildSearchAdGroupOperation,
  buildSearchAdGroupChildOperations,
} from "../../../../../lib/ad-manager/google/search-resource-builder";

import {
  validatePerformanceMaxAssets,
  selectPerformanceMaxMarketingImages,
  type PerformanceMaxAssets,
  type PerformanceMaxImageKind,
} from "../../../../../lib/ad-manager/google/performance-max-assets";

import {
  validateDemandGenAssets,
  type DemandGenAssets,
} from "../../../../../lib/ad-manager/google/demand-gen-assets";

import {
  validatePerformanceMaxImageBytes,
} from "../../../../../lib/ad-manager/google/performance-max-image-download";

import {
  uploadPerformanceMaxAssets,
} from "../../../../../lib/ad-manager/google/performance-max-asset-uploader";

import {
  uploadDemandGenAssets,
  type DemandGenUploadedAssetField,
} from "../../../../../lib/ad-manager/google/demand-gen-asset-uploader";

import {
  validateDisplayAssets,
  type DisplayAssets,
} from "../../../../../lib/ad-manager/google/display-assets";

import {
  validateAppInstallAssets,
} from "../../../../../lib/ad-manager/google/app-install-assets";

import {
  uploadDisplayAssets,
  type DisplayUploadedAssetField,
} from "../../../../../lib/ad-manager/google/display-asset-uploader";

import {
  buildResponsiveDisplayAd,
} from "../../../../../lib/ad-manager/google/display-ad-builder";

import {
  uploadPerformanceMaxVideo,
} from "../../../../../lib/ad-manager/google/performance-max-video-upload";

import {
  getPerformanceMaxVideoStatus,
} from "../../../../../lib/ad-manager/google/performance-max-video-status";

import {
  createPerformanceMaxYouTubeAsset,
} from "../../../../../lib/ad-manager/google/performance-max-youtube-asset";

import {
  createPerformanceMaxCampaign,
  type PerformanceMaxCampaignGoal,
} from "../../../../../lib/ad-manager/google/performance-max-campaign";

import {
  buildPerformanceMaxAudienceDimensions,
  createPerformanceMaxAudience,
  attachPerformanceMaxAudience,
} from "../../../../../lib/ad-manager/google/performance-max-audience";

import {
  verifyPerformanceMaxReconciliation,
  type PerformanceMaxReconciliationAssetAssociation,
} from "../../../../../lib/ad-manager/google/performance-max-reconciliation-verification";


import {
  buildLocationTargetingOperations,
} from "../../../../../lib/ad-manager/google/location-targeting";

import {
  buildDeviceTargetingOperations,
} from "../../../../../lib/ad-manager/google/device-targeting";


function normalizeCustomerId(value: string) {
  return value.replace(/-/g, "").trim();
}

function isValidDateInput(value: unknown): value is string {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return false;
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  return (
    Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

function getDateInTimeZone(timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  if (!year || !month || !day) {
    throw new Error("Unable to determine the Google Ads account date.");
  }

  return `${year}-${month}-${day}`;
}

function getInclusiveDateDuration(start: string, end: string): number {
  const startTime = new Date(`${start}T00:00:00.000Z`).getTime();
  const endTime = new Date(`${end}T00:00:00.000Z`).getTime();

  return Math.round((endTime - startTime) / 86400000) + 1;
}

/**
 * Normalize only campaign types that AdCampin explicitly supports.
 *
 * Important:
 * - Traditional YouTube Video Views campaigns must not silently become
 *   Demand Gen campaigns.
 * - Demand Gen must be selected explicitly because it has different
 *   bidding, budget, targeting, and ad requirements.
 */
function normalizeCampaignType(value: unknown): string {
  const type = String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[\_-]+/g, " ");

  if (
    type.includes("performance max") ||
    type === "pmax"
  ) {
    return "PERFORMANCE_MAX";
  }

  if (
    type.includes("demand gen") ||
    type === "demandgen"
  ) {
    return "DEMAND_GEN";
  }

  if (type.includes("shopping")) {
    return "SHOPPING";
  }

  if (type.includes("search")) {
    return "SEARCH";
  }

  if (type.includes("display")) {
    return "DISPLAY";
  }

  if (
    type === "app" ||
    type.includes("app campaign") ||
    type.includes("app promotion")
  ) {
    return "APP";
  }

  // Do not silently convert Video Views into Demand Gen.
  if (
    type.includes("video") ||
    type.includes("youtube")
  ) {
    return "";
  }

  return "";
}

export async function POST(request: Request) {
const campaignTimeSuffix = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Kolkata",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
})
  .format(new Date())
  .replace(/:/g, "");
  let campaignOperationId: string | null = null;
  let operationOrganizationId: string | null = null;
  let budgetResourceNameForOperation: string | null = null;
  let campaignResourceNameForOperation: string | null = null;
  let adGroupResourceNameForOperation: string | null = null;
  let campaignOperationMetadata: Record<string, unknown> = {};
  let pmaxSitelinkResult: {
    requested: number;
    discovered: number;
    created: number;
    attached: number;
    skipped: number;
    pagesScanned: number;
    status: "complete" | "partial" | "insufficient" | "failed";
    errors: string[];
    sitelinks: Array<{
      linkText: string;
      finalUrl: string;
      assetResourceName?: string;
    }>;
  } | null = null;
  let recoveredBudgetResourceName: string | null = null;
  let budgetMutationStarted = false;
  let campaignMutationStarted = false;
let pmaxAssetMutationStarted = false;

let pmaxAssetGroupResourceNameForOperation: string | null = null;

const pmaxAssetResourceNamesForOperation: string[] = [];

const pmaxAssetAssociationsForOperation: PerformanceMaxReconciliationAssetAssociation[] = [];

// Demand Gen tracking — isolated from Search and Performance Max.
let demandGenAssetMutationStarted = false;

let demandGenAdGroupResourceNameForOperation: string | null = null;

const demandGenAssetResourceNamesForOperation: string[] = [];

const demandGenAssetAssociationsForOperation: Array<{
  field: DemandGenUploadedAssetField;
  resource_name: string;
}> = [];

// Responsive Display tracking — isolated from Search, PMAX, and Demand Gen.
let displayAssetMutationStarted = false;
let displayAdGroupResourceNameForOperation: string | null = null;
let displayAdResourceNameForOperation: string | null = null;

const displayAssetResourceNamesForOperation: string[] = [];

const displayAssetAssociationsForOperation: Array<{
  field: DisplayUploadedAssetField;
  resource_name: string;
}> = [];

// App Install resource and mutation tracking.
let appAdGroupResourceNameForOperation: string | null = null;
let appAdResourceNameForOperation: string | null = null;
let appAdGroupMutationStarted = false;
let appAdMutationStarted = false;

  try {

    const supabase = await getSupabaseServerClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        {
          success: false,
          error: "Authentication required.",
        },
        { status: 401 },
      );
    }

    let body: Record<string, unknown>;

    try {
      const parsedBody: unknown = await request.json();

      if (
        typeof parsedBody !== "object" ||
        parsedBody === null ||
        Array.isArray(parsedBody)
      ) {
        return NextResponse.json(
          {
            success: false,
            code: "INVALID_JSON",
            error: "Request body must be a JSON object.",
          },
          { status: 400 },
        );
      }

      body = parsedBody as Record<string, unknown>;
    } catch {
      return NextResponse.json(
        {
          success: false,
          code: "INVALID_JSON",
          error: "Request body must be valid JSON.",
        },
        { status: 400 },
      );
    }

const selectedPortraitPaths: Set<string> | null = Array.isArray(
  body.selectedPortraitPaths,
)
  ? new Set<string>(
      body.selectedPortraitPaths.filter(
        (path: unknown): path is string => typeof path === "string",
      ),
    )
  : null;

type CampaignPlan = {
  daily_budget?: number | string | null;
  selected_objective?: string;
  conversion_tracking_choice?: string;
  resolved_geo_targets?: Record<string, unknown>[];
  devices?: unknown[];
};

type CampaignBuild = {
  ready_for_review?: boolean;

  campaign_type?: string;

  recommended_campaign_type?: string;

  campaign_name?: string;

  bidding_strategy?: string;

  objective?: string;

  objective_id?: string;

  conversion_tracking_choice?: string;

  app_store_identity?: {
    platform: "android" | "ios";
    app_store: "GOOGLE_APP_STORE" | "APPLE_APP_STORE";
    app_id: string;
    normalized_url: string;
  };

  app_ad_assets?: {
    headlines?: string[];
    descriptions?: string[];
  };

  search_ad_assets?: Parameters<
    typeof buildSearchAdGroupChildOperations
  >[0]["assets"];

  performance_max_assets?: {
    business_name?: string;
    final_url?: string;
    headlines?: string[];
    long_headlines?: string[];
    descriptions?: string[];
    search_themes?: string[];
  };

  demand_gen_assets?: {
    business_name?: string;
    final_url?: string;
    headlines?: string[];
    descriptions?: string[];
    call_to_action_text?: string;
    marketing_image_urls?: string[];
    square_marketing_image_urls?: string[];
    portrait_marketing_image_urls?: string[];
    tall_portrait_marketing_image_urls?: string[];
    classic_display_image_urls?: string[];
    logo_urls?: string[];
  };
  display_ad_assets?: {
    business_name?: string;
    final_url?: string;
    headlines?: string[];
    long_headline?: string;
    descriptions?: string[];
    marketing_image_urls?: string[];
    square_marketing_image_urls?: string[];
    logo_urls?: string[];
  };
};

const plan = (body.plan as CampaignPlan | null | undefined) ?? null;
const build = (body.build as CampaignBuild | null | undefined) ?? null;

const baseCampaignName = String(
  build?.campaign_name || "AdCampin Campaign",
).trim();

let resolvedCampaignName = `${baseCampaignName} ${campaignTimeSuffix}`;

const idempotencyKey = String(body?.idempotencyKey ?? "").trim();

const customerAcquisitionValidation = validateCustomerAcquisitionMode(
  body?.customerAcquisitionEnabled,
  body?.customerAcquisitionMode,
);

if (!customerAcquisitionValidation.valid) {
  return NextResponse.json(
    {
      success: false,
      code: "CUSTOMER_ACQUISITION_MODE_INVALID",
      error: customerAcquisitionValidation.error,
    },
    { status: 400 },
  );
}

// Customer acquisition must not be silently ignored.
// The Google Ads lifecycle-goal execution workflow is not yet implemented.
if (body?.customerAcquisitionEnabled === true) {
  return NextResponse.json(
    {
      success: false,
      code: "CUSTOMER_ACQUISITION_NOT_IMPLEMENTED",
      error:
        "Customer acquisition is not available for campaign execution yet. Disable this option before creating the campaign.",
      userMessage:
        "Customer acquisition settings are not yet supported by the campaign execution workflow. No campaign was created.",
    },
    { status: 409 },
  );
}

if (
  !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    idempotencyKey,
  )
) {
  return NextResponse.json(
    {
      success: false,
      code: "INVALID_IDEMPOTENCY_KEY",
      error:
        "A valid idempotency key is required. Please retry from the campaign creation screen.",
    },
    { status: 400 },
  );
}

    if (!plan || !build) {
      return NextResponse.json(
        {
          success: false,
          code: "CAMPAIGN_DATA_MISSING",
          error: "Campaign plan or build is missing.",
        },
        { status: 400 },
      );
    }

    const campaignTypeForValidation = normalizeCampaignType(
      build.campaign_type ??
        build.recommended_campaign_type,
    );

    const isAppCampaignForValidation =
      campaignTypeForValidation === "APP";

    const planConversionTrackingChoice = String(
      plan.conversion_tracking_choice ?? "",
    ).trim().toLowerCase();

    const buildConversionTrackingChoice = String(
      build.conversion_tracking_choice ?? "",
    ).trim().toLowerCase();

    if (
      !isAppCampaignForValidation &&
      (
        (planConversionTrackingChoice !== "yes" &&
          planConversionTrackingChoice !== "no") ||
        (buildConversionTrackingChoice !== "yes" &&
          buildConversionTrackingChoice !== "no") ||
        planConversionTrackingChoice !== buildConversionTrackingChoice
      )
    ) {
      return NextResponse.json(
        {
          success: false,
          code: "CONVERSION_TRACKING_CHOICE_INVALID",
          error:
            "The campaign plan and build must contain the same valid conversion-tracking choice.",
          userMessage:
            "Your conversion-tracking choice could not be verified. Please generate the campaign plan again.",
        },
        { status: 400 },
      );
    }

    const supportedObjectives = new Set([
      "sales",
      "leads",
      "traffic",
      "app",
      "video",
      "local",
    ]);

    const selectedObjective = String(
      plan.selected_objective ?? "",
    ).trim().toLowerCase();

    const buildObjective = String(
      build.objective_id ?? "",
    ).trim().toLowerCase();

    if (!supportedObjectives.has(selectedObjective)) {
      return NextResponse.json(
        {
          success: false,
          code: "INVALID_CAMPAIGN_OBJECTIVE",
          error:
            "A valid campaign objective is required. Please generate the campaign recommendation again.",
        },
        { status: 400 },
      );
    }

    if (buildObjective !== selectedObjective) {
      return NextResponse.json(
        {
          success: false,
          code: "CAMPAIGN_OBJECTIVE_MISMATCH",
          error:
            "The campaign plan and build recommendation have different objectives. Please generate the campaign recommendation again.",
        },
        { status: 400 },
      );
    }

    if (build.ready_for_review !== true) {
      return NextResponse.json(
        {
          success: false,
          code: "CAMPAIGN_NOT_READY",
          error: "This campaign is not ready for creation.",
        },
        { status: 400 },
      );
    }

    const { organizationId } =
      await getOrCreateOrganization(
        supabase,
        user.id,
      );

    const { data: adAccount, error: adAccountError } =
      await supabase
        .from("ad_accounts")
        .select(
          "id, external_account_id, platform_connection_id, account_name, currency_code, timezone, login_customer_id",
        )
        .eq("organization_id", organizationId)
        .eq("platform", "google_ads")
        .eq("status", "active")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

    if (adAccountError) {
      return NextResponse.json(
        {
          success: false,
          error: adAccountError.message,
        },
        { status: 500 },
      );
    }

    if (!adAccount) {
      return NextResponse.json(
        {
          success: false,
          error:
            "No active Google Ads account is connected.",
        },
        { status: 404 },
      );
    }

    const noEndDate = body.noEndDate === true;
    const startDate = body.startDate;
        const endDate: string | null =
      noEndDate
        ? null
        : typeof body.endDate === "string"
          ? body.endDate
          : null;
    const accountTimeZone =
      typeof adAccount.timezone === "string" &&
      adAccount.timezone.trim()
        ? adAccount.timezone.trim()
        : "Asia/Kolkata";

    if (
      !isValidDateInput(startDate) ||
      (!noEndDate && !isValidDateInput(endDate))
    ) {
      return NextResponse.json(
        {
          success: false,
          code: "INVALID_CAMPAIGN_DATES",
          error: noEndDate
            ? "Select a valid campaign start date."
            : "Select valid campaign start and end dates.",
        },
        { status: 400 },
      );
    }

    let accountToday: string;

    try {
      accountToday = getDateInTimeZone(accountTimeZone);
    } catch {
      return NextResponse.json(
        {
          success: false,
          code: "INVALID_ACCOUNT_TIMEZONE",
          error:
            "The connected Google Ads account has an invalid timezone. Please sync your account and try again.",
        },
        { status: 400 },
      );
    }

    if (startDate < accountToday) {
      return NextResponse.json(
        {
          success: false,
          code: "CAMPAIGN_START_DATE_IN_PAST",
          error:
            "Campaign start date cannot be earlier than today in your Google Ads account timezone.",
        },
        { status: 400 },
      );
    }

    if (!noEndDate && endDate !== null && endDate <= startDate) {
      return NextResponse.json(
        {
          success: false,
          code: "INVALID_CAMPAIGN_DATE_RANGE",
          error: "Campaign end date must be after its start date.",
        },
        { status: 400 },
      );
    }

    const campaignDurationDays = noEndDate
      ? 0
      : getInclusiveDateDuration(startDate, endDate as string);

    if (
      Number(body.campaignDurationDays) !==
      campaignDurationDays
    ) {
      return NextResponse.json(
        {
          success: false,
          code: "CAMPAIGN_DURATION_MISMATCH",
          error:
            "Campaign duration does not match the selected start and end dates. Please review your dates and try again.",
        },
        { status: 400 },
      );
    }

    if (!adAccount.platform_connection_id) {
      return NextResponse.json(
        {
          success: false,
          error:
            "The Google Ads account is missing its connection.",
        },
        { status: 400 },
      );
    }

    let connection;

    try {
      connection = await getGoogleAdsConnection({
        organizationId,
        connectionId: adAccount.platform_connection_id,
      });    } catch (error) {
      console.error("Google Ads connection lookup failed.", {
        errorType: error instanceof Error ? error.name : "UnknownError",
      });
      return NextResponse.json(
        {
          success: false,
          error: "Google Ads connection is missing its refresh token.",
        },
        { status: 400 },
      );
    }

    const customerId = normalizeCustomerId(
      adAccount.external_account_id,
    );

    const loginCustomerId =
      adAccount.login_customer_id ?? null;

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

    const campaignType = normalizeCampaignType(
      build.campaign_type ??
        build.recommended_campaign_type,
    );

        if (
      campaignType === "PERFORMANCE_MAX" &&
      planConversionTrackingChoice === "no"
    ) {
      return NextResponse.json(
        {
          success: false,
          code: "PMAX_CONVERSION_TRACKING_REQUIRED",
          error:
            "Performance Max requires verified conversion tracking in the current AdCampin workflow.",
          userMessage:
            "Performance Max requires verified conversion tracking. Select Yes to continue, or choose Search with Manual CPC or Maximize Clicks if you want to proceed without conversion tracking.",
        },
        { status: 409 },
      );
    }

    const requestedCampaignType = String(
  build.campaign_type ??
    build.recommended_campaign_type ??
    "",
).toLowerCase();

if (
  !campaignType &&
  (
    requestedCampaignType.includes("video") ||
    requestedCampaignType.includes("youtube")
  )
) {
  return NextResponse.json(
    {
      success: false,
      code: "VIDEO_VIEWS_API_NOT_SUPPORTED",
      error:
        "Traditional Video Views campaigns cannot be created through this Google Ads API workflow.",
      userMessage:
        "Select a supported Demand Gen campaign configuration, " +
        "or create a traditional Video Views campaign directly in Google Ads.",
    },
    { status: 400 },
  );
}

    if (!campaignType) {
      return NextResponse.json(
        {
          success: false,
          error:
            "AdCampin could not determine a supported Google Ads campaign type.",
        },
        { status: 400 },
      );
    }

    if (
      !isCampaignCreationImplemented(
        campaignType as
          | "SEARCH"
          | "DISPLAY"
          | "PERFORMANCE_MAX"
          | "DEMAND_GEN"
          | "SHOPPING"
          | "APP"
          | "VIDEO",
      )
    ) {
      return NextResponse.json(
        {
          success: false,
          code: "CAMPAIGN_EXECUTION_NOT_IMPLEMENTED",
          error:
            "This campaign type is recognized, but its complete creation workflow is not enabled in AdCampin yet.",
          campaign_type: campaignType,
        },
        { status: 400 },
      );
    }

let validatedPmaxAssets: PerformanceMaxAssets | null = null;
let pmaxAudienceDemographics: unknown = null;
let pmaxConversionConfigurationVerified = false;
let pmaxCampaignConversionGoals: PerformanceMaxCampaignGoal[] = [];

type PmaxBusinessVideo = {
  format: "vertical" | "horizontal" | "square";
  title: string;
  bytes: Buffer;
};

const pmaxBusinessVideos: PmaxBusinessVideo[] = [];

    const pmaxDownloadedImages = new Map<
      string,
      {
        kind: PerformanceMaxImageKind;
        image: ReturnType<typeof validatePerformanceMaxImageBytes>;
      }
    >();

    if (campaignType === "PERFORMANCE_MAX") {
      const { data: businessProfile, error: profileError } =
        await supabaseAdmin
          .from("business_profiles")
          .select(
            "pmax_creative_assets, target_customer_demographics, business_video_url, business_video_horizontal_url, business_video_square_url",
          )
          .eq("user_id", user.id)
          .maybeSingle();

      if (profileError) {
        console.error(
          "PMax business profile asset lookup failed:",
          profileError,
        );

        return NextResponse.json(
          {
            success: false,
            code: "PMAX_PROFILE_ASSETS_LOOKUP_FAILED",
            error: "Unable to load your saved Performance Max images.",
          },
          { status: 500 },
        );
      }

      pmaxAudienceDemographics =
        businessProfile?.target_customer_demographics ?? null;

const businessVideosToLoad = [
  {
    format: "vertical" as const,
    url: businessProfile?.business_video_url,
  },
  {
    format: "horizontal" as const,
    url: businessProfile?.business_video_horizontal_url,
  },
  {
    format: "square" as const,
    url: businessProfile?.business_video_square_url,
  },
];

for (const businessVideo of businessVideosToLoad) {
  if (
    typeof businessVideo.url !== "string" ||
    !businessVideo.url.trim()
  ) {
    continue;
  }

  try {
    const videoUrl = new URL(businessVideo.url);
    const supabaseUrl = new URL(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
    );

    const storagePrefix =
      "/storage/v1/object/public/business-videos/";

    if (
      videoUrl.origin !== supabaseUrl.origin ||
      !videoUrl.pathname.startsWith(storagePrefix)
    ) {
      throw new Error("Invalid Business Profile video URL.");
    }

    const videoPath = decodeURIComponent(
      videoUrl.pathname.slice(storagePrefix.length),
    );

    const videoPathParts = videoPath.split("/");
    const videoFileName = videoPathParts[1] ?? "";

    if (
      videoPathParts.length !== 2 ||
      videoPathParts[0] !== user.id ||
      !/^[0-9a-f-]{36}\.(mp4|webm|mov)$/i.test(videoFileName)
    ) {
      throw new Error("Business video storage path is invalid.");
    }

    const { data: videoFile, error: videoDownloadError } =
      await supabase.storage
        .from("business-videos")
        .download(videoPath);

    if (videoDownloadError || !videoFile) {
      throw new Error(
        "Unable to download saved Business Profile video.",
      );
    }

    if (videoFile.size > 25 * 1024 * 1024) {
      throw new Error("Business Profile video exceeds 25 MB.");
    }

    const videoTitle = videoFileName.replace(
      /\.(mp4|webm|mov)$/i,
      "",
    );

    pmaxBusinessVideos.push({
      format: businessVideo.format,
      title: `${businessVideo.format} - ${videoTitle}`,
      bytes: Buffer.from(await videoFile.arrayBuffer()),
    });
  } catch (videoError) {
    console.error(
      `PMax ${businessVideo.format} Business Profile video loading failed:`,
      videoError,
    );

    throw new Error(
      `Unable to load your saved ${businessVideo.format} Business Profile video.`,
    );
  }
}

      const storedAssets = Array.isArray(
        businessProfile?.pmax_creative_assets,
      )
        ? businessProfile.pmax_creative_assets
        : [];

      const landscapeImageUrls: string[] = [];
      const squareImageUrls: string[] = [];
      const portraitImageUrls: string[] = [];
      const logoUrls: string[] = [];

      for (const value of storedAssets) {
        if (
          !value ||
          typeof value !== "object" ||
          Array.isArray(value)
        ) {
          continue;
        }

        const asset = value as Record<string, unknown>;

        if (
          typeof asset.kind !== "string" ||
          typeof asset.path !== "string"
        ) {
          continue;
        }
        if (
          asset.kind === "portrait" &&
          selectedPortraitPaths !== null &&
          !selectedPortraitPaths.has(asset.path)
        ) {
          continue;
        }
        const pathParts = asset.path.split("/");

        if (
          pathParts.length !== 3 ||
          pathParts[0] !== user.id ||
          pathParts[1] !== asset.kind ||
          !["landscape", "square", "portrait", "logo"].includes(asset.kind) ||
          !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|gif)$/i.test(
            pathParts[2],
          )
        ) {
          continue;
        }

        const { data: signedUrlData, error: signedUrlError } =
          await supabase.storage
            .from("pmax-creative-assets")
            .createSignedUrl(asset.path, 60 * 60);

        const signedUrl = signedUrlData?.signedUrl;

        if (
          signedUrlError ||
          typeof signedUrl !== "string" ||
          !signedUrl.startsWith("https://")
        ) {
          console.error(
            "PMax private image signed URL creation failed:",
            signedUrlError,
          );
          continue;
        }

        const { data: imageFile, error: imageDownloadError } =
          await supabase.storage
            .from("pmax-creative-assets")
            .download(asset.path);

        if (imageDownloadError || !imageFile) {
          console.error(
            "PMax private image download failed:",
            imageDownloadError,
          );
          continue;
        }

        const imageBytes = Buffer.from(
          await imageFile.arrayBuffer(),
        );

        const validatedImage = validatePerformanceMaxImageBytes(
          imageBytes,
          asset.kind as PerformanceMaxImageKind,
        );

        pmaxDownloadedImages.set(signedUrl, {
          kind: asset.kind as PerformanceMaxImageKind,
          image: validatedImage,
        });

        if (asset.kind === "landscape") {
          landscapeImageUrls.push(signedUrl);
        } else if (asset.kind === "square") {
          squareImageUrls.push(signedUrl);
        } else if (asset.kind === "portrait") {
          portraitImageUrls.push(signedUrl);
        } else if (asset.kind === "logo") {
          logoUrls.push(signedUrl);
        }
      }

      const pmaxTextAssets = build.performance_max_assets;

      const selectedMarketingImages =
        selectPerformanceMaxMarketingImages({
          landscapeImageUrls,
          squareImageUrls,
          portraitImageUrls,
        });

      validatedPmaxAssets = {
        businessName: String(
          pmaxTextAssets?.business_name ?? "",
        ).trim(),
        finalUrl: String(
          pmaxTextAssets?.final_url ?? "",
        ).trim(),
        headlines: Array.isArray(pmaxTextAssets?.headlines)
          ? pmaxTextAssets.headlines.filter(
              (value: unknown): value is string =>
                typeof value === "string",
            )
          : [],
        longHeadlines: Array.isArray(
          pmaxTextAssets?.long_headlines,
        )
          ? pmaxTextAssets.long_headlines.filter(
              (value: unknown): value is string =>
                typeof value === "string",
            )
          : [],
        descriptions: Array.isArray(pmaxTextAssets?.descriptions)
          ? pmaxTextAssets.descriptions
              .filter(
                (value: unknown): value is string =>
                  typeof value === "string",
              )
              .map((value: string) => value.trim())
              .filter((value: string) => value.length > 0)
          : [],
        landscapeImageUrls:
          selectedMarketingImages.landscapeImageUrls,
        squareImageUrls:
          selectedMarketingImages.squareImageUrls,
        portraitImageUrls:
          selectedMarketingImages.portraitImageUrls,
        logoUrls,
        localStoreCampaign: false,
        localBusinessEligibility: "not_required",
      };

      const pmaxValidation =
        validatePerformanceMaxAssets(validatedPmaxAssets!);

      if (!pmaxValidation.valid) {
        return NextResponse.json(
          {
            success: false,
            code: "PMAX_ASSETS_INVALID",
            error:
              "Your Performance Max creative assets are incomplete or invalid.",
            issues: pmaxValidation.issues,
          },
          { status: 400 },
        );
      }

      if (
        selectedObjective !== "sales" &&
        selectedObjective !== "leads" &&
        selectedObjective !== "traffic"
      ) {
        return NextResponse.json(
          {
            success: false,
            code: "PMAX_CONVERSION_OBJECTIVE_UNSUPPORTED",
            error:
              "Performance Max currently supports Sales, Leads, and Website Traffic objectives. Local Store Visits requires verified business eligibility.",
            userMessage:
              selectedObjective === "local"
                ? "Local Store Visits requires verified business and location eligibility. No campaign was created."
                : "Select Sales, Leads, or Website Traffic as the campaign objective.",
          },
          { status: 409 },
        );
      }

      let conversionVerification;

      try {
        conversionVerification = await verifyConversionTracking({
          refreshToken: connection.refreshToken,
          customerId,
          objective: selectedObjective,
        });
      } catch (verificationError) {
        console.error(
          "Performance Max conversion verification failed:",
          verificationError,
        );

        return NextResponse.json(
          {
            success: false,
            code: "PMAX_CONVERSION_TRACKING_VERIFICATION_FAILED",
            error:
              "Google Ads conversion configuration could not be verified.",
            userMessage:
              "We could not verify your Google Ads conversion setup. No campaign was created. Please try again later.",
          },
          { status: 409 },
        );
      }

      if (
        !conversionVerification.conversionConfigurationVerified
      ) {
        console.warn("[PMAX CONVERSION VERIFICATION DIAGNOSTIC]", {
          objective: conversionVerification.objective,
          conversionTrackingStatus:
            conversionVerification.conversionTrackingStatus,
          conversionCustomerId:
            conversionVerification.conversionCustomerId,
          reason: conversionVerification.reason,
          customerGoals: conversionVerification.customerGoals.map(
            (goal) => ({
              category: goal.category,
              origin: goal.origin,
              biddable: goal.customerBiddable,
            }),
          ),
          eligibleGoalPairs:
            conversionVerification.eligibleGoalPairs.length,
          actions: conversionVerification.actions.map((action) => ({
            category: action.category,
            origin: action.origin,
            type: action.type,
            status: action.status,
            primaryForGoal: action.primaryForGoal,
            includeInConversionsMetric:
              action.includeInConversionsMetric,
          })),
          eligibleActions:
            conversionVerification.eligibleActions.length,
        });

        return NextResponse.json(
          {
            success: false,
            code: "PMAX_CONVERSION_TRACKING_NOT_VERIFIED",
            error:
              conversionVerification.reason ??
              "Google Ads conversion configuration is not verified.",
            userMessage:
              "Performance Max requires an enabled primary conversion action for your campaign objective. No campaign was created.",
            conversion_tracking_status:
              conversionVerification.conversionTrackingStatus,
            conversion_customer_id:
              conversionVerification.conversionCustomerId,
          },
          { status: 409 },
        );
      }

      pmaxConversionConfigurationVerified = true;

      const eligibleGoalPairKeys = new Set(
        conversionVerification.eligibleGoalPairs.map(
          (goal) => `${goal.category}|${goal.origin}`,
        ),
      );

      pmaxCampaignConversionGoals =
        conversionVerification.customerGoals.map((goal) => ({
          category: goal.category,
          origin: goal.origin,
          biddable: eligibleGoalPairKeys.has(
            `${goal.category}|${goal.origin}`,
          ),
        }));
    }

    let validatedDemandGenAssets: DemandGenAssets | null = null;

if (campaignType === "DEMAND_GEN") {
  const rawAssets =
    build.demand_gen_assets &&
    typeof build.demand_gen_assets === "object"
      ? build.demand_gen_assets
      : {};

  validatedDemandGenAssets = {
    businessName: String(rawAssets.business_name ?? "").trim(),
    finalUrl: String(rawAssets.final_url ?? "").trim(),
    headlines: Array.isArray(rawAssets.headlines)
      ? rawAssets.headlines.filter(
          (value: unknown): value is string =>
            typeof value === "string",
        )
      : [],
    descriptions: Array.isArray(rawAssets.descriptions)
      ? rawAssets.descriptions.filter(
          (value: unknown): value is string =>
            typeof value === "string",
        )
      : [],
    callToActionText: String(
      rawAssets.call_to_action_text ?? "",
    ).trim(),
    marketingImageUrls: Array.isArray(
      rawAssets.marketing_image_urls,
    )
      ? rawAssets.marketing_image_urls.filter(
          (value: unknown): value is string =>
            typeof value === "string",
        )
      : [],
    squareMarketingImageUrls: Array.isArray(
      rawAssets.square_marketing_image_urls,
    )
      ? rawAssets.square_marketing_image_urls.filter(
          (value: unknown): value is string =>
            typeof value === "string",
        )
      : [],
    portraitMarketingImageUrls: Array.isArray(
      rawAssets.portrait_marketing_image_urls,
    )
      ? rawAssets.portrait_marketing_image_urls.filter(
          (value: unknown): value is string =>
            typeof value === "string",
        )
      : [],
    tallPortraitMarketingImageUrls: Array.isArray(
      rawAssets.tall_portrait_marketing_image_urls,
    )
      ? rawAssets.tall_portrait_marketing_image_urls.filter(
          (value: unknown): value is string =>
            typeof value === "string",
        )
      : [],
    classicDisplayImageUrls: Array.isArray(
      rawAssets.classic_display_image_urls,
    )
      ? rawAssets.classic_display_image_urls.filter(
          (value: unknown): value is string =>
            typeof value === "string",
        )
      : [],
    logoUrls: Array.isArray(rawAssets.logo_urls)
      ? rawAssets.logo_urls.filter(
          (value: unknown): value is string =>
            typeof value === "string",
        )
      : [],
  };

  const demandGenValidation =
    validateDemandGenAssets(validatedDemandGenAssets);

  if (!demandGenValidation.valid) {
    return NextResponse.json(
      {
        success: false,
        code: "DEMAND_GEN_ASSETS_INVALID",
        error:
          "Your Demand Gen creative assets are incomplete or invalid.",
        issues: demandGenValidation.issues,
      },
      { status: 400 },
    );
  }
}

let validatedDisplayAdAssets: DisplayAssets | null = null;

if (campaignType === "DISPLAY") {
  const rawAssets =
    build.display_ad_assets &&
    typeof build.display_ad_assets === "object"
      ? build.display_ad_assets
      : {};

  validatedDisplayAdAssets = {
    businessName: String(rawAssets.business_name ?? "").trim(),
    finalUrl: String(rawAssets.final_url ?? "").trim(),
    headlines: Array.isArray(rawAssets.headlines)
      ? rawAssets.headlines.filter(
          (value: unknown): value is string =>
            typeof value === "string",
        )
      : [],
    longHeadline: String(rawAssets.long_headline ?? "").trim(),
    descriptions: Array.isArray(rawAssets.descriptions)
      ? rawAssets.descriptions.filter(
          (value: unknown): value is string =>
            typeof value === "string",
        )
      : [],
    marketingImageUrls: Array.isArray(
      rawAssets.marketing_image_urls,
    )
      ? rawAssets.marketing_image_urls.filter(
          (value: unknown): value is string =>
            typeof value === "string",
        )
      : [],
    squareMarketingImageUrls: Array.isArray(
      rawAssets.square_marketing_image_urls,
    )
      ? rawAssets.square_marketing_image_urls.filter(
          (value: unknown): value is string =>
            typeof value === "string",
        )
      : [],
    logoUrls: Array.isArray(rawAssets.logo_urls)
      ? rawAssets.logo_urls.filter(
          (value: unknown): value is string =>
            typeof value === "string",
        )
      : [],
  };

  const displayAdValidation =
    validateDisplayAssets(validatedDisplayAdAssets);

  if (!displayAdValidation.valid) {
    return NextResponse.json(
      {
        success: false,
        code: "DISPLAY_AD_ASSETS_INVALID",
        error:
          "Your Responsive Display Ad creative assets are incomplete or invalid.",
        errors: displayAdValidation.errors,
      },
      { status: 400 },
    );
  }
}

    if (campaignType === "APP") {
      const identity = build.app_store_identity;

      const isAndroidIdentity =
        identity?.platform === "android" &&
        identity.app_store === "GOOGLE_APP_STORE" &&
        typeof identity.app_id === "string" &&
        /^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z][A-Za-z0-9_]*)+$/.test(
          identity.app_id,
        );

      const isIosIdentity =
        identity?.platform === "ios" &&
        identity.app_store === "APPLE_APP_STORE" &&
        typeof identity.app_id === "string" &&
        /^\d+$/.test(identity.app_id);

      let normalizedStoreUrl: URL | null = null;

      try {
        if (typeof identity?.normalized_url === "string") {
          normalizedStoreUrl = new URL(identity.normalized_url);
        }
      } catch {
        normalizedStoreUrl = null;
      }

      const isValidAndroidStoreUrl =
        isAndroidIdentity &&
        normalizedStoreUrl?.protocol === "https:" &&
        normalizedStoreUrl.hostname === "play.google.com" &&
        normalizedStoreUrl.pathname === "/store/apps/details" &&
        normalizedStoreUrl.searchParams.get("id") === identity.app_id;

      const isValidIosStoreUrl =
        isIosIdentity &&
        normalizedStoreUrl?.protocol === "https:" &&
        normalizedStoreUrl.hostname === "apps.apple.com" &&
        new RegExp(`/id${identity.app_id}(?:/|$)`).test(
          normalizedStoreUrl.pathname,
        );

      if (
        !identity ||
        (!isValidAndroidStoreUrl && !isValidIosStoreUrl)
      ) {
        return NextResponse.json(
          {
            success: false,
            code: "APP_STORE_IDENTITY_INVALID",
            error:
              "The App Store identity is missing or invalid. Rebuild the campaign using a valid Google Play or Apple App Store URL.",
          },
          { status: 400 },
        );
      }

      const appAssetValidation = validateAppInstallAssets(
        build.app_ad_assets,
      );

      if (!appAssetValidation.valid) {
        return NextResponse.json(
          {
            success: false,
            code: "APP_AD_ASSETS_INVALID",
            error:
              "App Install ad assets are incomplete or invalid.",
            issues: appAssetValidation.issues,
          },
          { status: 400 },
        );
      }
    }

  const approvedDailyBudget = Number(
    body.approvedDailyBudget ??
      plan.daily_budget,
  );

if (
  !Number.isFinite(approvedDailyBudget) ||
  approvedDailyBudget < 100
) {
  return NextResponse.json(
    {
      success: false,
      error:
        "Campaign daily budget must be at least ₹100.",
    },
    { status: 400 },
  );
}

const dailyBudget = approvedDailyBudget;

    if (
      !Number.isFinite(dailyBudget) ||
      dailyBudget < 100
    ) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Campaign daily budget must be at least ₹100.",
        },
        { status: 400 },
      );
    }

    let searchDisplayConversionConfigurationVerified = false;

if (
  (campaignType === "SEARCH" || campaignType === "DISPLAY") &&
  String(build?.conversion_tracking_choice ?? "")
    .trim()
    .toLowerCase() === "yes"
) {
  let conversionVerification;

  try {
    conversionVerification = await verifyConversionTracking({
      refreshToken: connection.refreshToken,
      customerId,
      objective: selectedObjective as
        | "sales"
        | "leads"
        | "traffic"
        | "local",
      loginCustomerId,
    });
  } catch (verificationError) {
    console.error(
      `${campaignType} conversion verification failed:`,
      verificationError,
    );

    return NextResponse.json(
      {
        success: false,
        code: "CONVERSION_TRACKING_VERIFICATION_FAILED",
        error: "Google Ads conversion configuration could not be verified.",
        userMessage:
          "We could not verify your Google Ads conversion setup. No campaign was created.",
      },
      { status: 409 },
    );
  }

  if (!conversionVerification.conversionConfigurationVerified) {
    return NextResponse.json(
      {
        success: false,
        code: "CONVERSION_TRACKING_NOT_VERIFIED",
        error:
          conversionVerification.reason ??
          "Google Ads conversion configuration is not verified.",
        userMessage:
          `${campaignType} requires an enabled primary conversion action for your campaign objective. No campaign was created.`,
      },
      { status: 409 },
    );
  }

  searchDisplayConversionConfigurationVerified = true;
}
const conversionConfigurationVerified =
  campaignType === "PERFORMANCE_MAX"
    ? pmaxConversionConfigurationVerified
    : campaignType === "SEARCH" || campaignType === "DISPLAY"
      ? searchDisplayConversionConfigurationVerified
      : false;

const biddingResult =
  campaignType === "SHOPPING"
    ? (() => {
        const strategy = normalizeBiddingStrategy(
          build.bidding_strategy,
        );

        const valid =
          strategy === "MANUAL_CPC" ||
          strategy === "MAXIMIZE_CLICKS";

        return {
          valid,
          strategy,
          configuration: valid ? {} : undefined,
          error: valid
            ? undefined
            : "Shopping supports only Manual CPC and Maximize Clicks bidding.",
        };
      })()
    : buildValidatedBiddingConfiguration(
        campaignType,
        build.bidding_strategy,
        {
          conversionConfigurationVerified,
        },
      );

if (!biddingResult.valid || !biddingResult.configuration) {
  return NextResponse.json(
    {
      success: false,
      code: "BIDDING_CONFIGURATION_INVALID",
      error:
        biddingResult.error ??
        "The selected bidding strategy is not supported for this campaign type.",
      bidding_strategy: biddingResult.strategy,
      campaign_type: campaignType,
    },
    { status: 400 },
  );
}

    if (campaignType === "SEARCH") {
      const submittedDestinationUrl = String(
        body.destinationUrl ?? "",
      ).trim();

      const assets = build.search_ad_assets;
      const validation = validateSearchAdAssets(assets);

      const assetFinalUrl =
        assets &&
        typeof assets === "object" &&
        "finalUrl" in assets && typeof assets.finalUrl === "string"
          ? assets.finalUrl.trim()
          : "";

      if (!submittedDestinationUrl) {
        return NextResponse.json(
          {
            success: false,
            code: "SEARCH_DESTINATION_URL_REQUIRED",
            error:
              "A destination URL is required for a Search campaign.",
          },
          { status: 400 },
        );
      }

      if (
        !assetFinalUrl ||
        submittedDestinationUrl !== assetFinalUrl
      ) {
        return NextResponse.json(
          {
            success: false,
            code: "SEARCH_DESTINATION_URL_MISMATCH",
            error:
              "The destination URL must match the URL used to prepare the Search ad assets. Rebuild the campaign before continuing.",
          },
          { status: 400 },
        );
      }

      if (!validation.valid) {
        return NextResponse.json(
          {
            success: false,
            code: "SEARCH_AD_ASSETS_INVALID",
            error:
              "The Search ad assets are incomplete or invalid.",
            issues: validation.issues,
          },
          { status: 400 },
        );
      }
    }

    const budgetMicros = Math.round(
      dailyBudget * 1000000,
    );

    if (campaignType === "SEARCH") {
      const rawGeoTargets = Array.isArray(plan.resolved_geo_targets)
        ? plan.resolved_geo_targets
        : [];

      const verifiedTargets = rawGeoTargets.map(
        (target: Record<string, unknown>) => {
          const status: "ENABLED" | "REMOVAL_PLANNED" | "UNKNOWN" =
            target.status === "ENABLED" ||
            target.status === "REMOVAL_PLANNED" ||
            target.status === "UNKNOWN"
              ? target.status
              : "UNKNOWN";

          return {
            resourceName: String(target.resource_name ?? ""),
            name: String(target.name ?? ""),
            canonicalName: String(target.canonical_name ?? ""),
            targetType: String(target.target_type ?? ""),
            countryCode: String(target.country_code ?? ""),
            status,
          };
        },
      );

      const geoValidation = buildLocationTargetingOperations({
        campaignResourceName: "customers/1234567890/campaigns/1",
        targets: verifiedTargets,
      });

      if (!geoValidation.valid || !geoValidation.operations?.length) {
        return NextResponse.json(
          {
            success: false,
            code: "SEARCH_LOCATION_TARGETING_INVALID",
            error:
              geoValidation.issues.join("; ") ||
              "At least one valid geographic target is required.",
          },
          { status: 400 },
        );
      }

      const rawDevices = Array.isArray(plan.devices)
        ? plan.devices
        : [];

      const deviceValidation = buildDeviceTargetingOperations({
        campaignResourceName: "customers/1234567890/campaigns/1",
        devices: rawDevices.filter(
          (device: unknown): device is string =>
            typeof device === "string",
        ),
      });

      if (!deviceValidation.valid) {
        return NextResponse.json(
          {
            success: false,
            code: "SEARCH_DEVICE_TARGETING_INVALID",
            error:
              deviceValidation.issues.join("; ") ||
              "Device targeting is invalid.",
          },
          { status: 400 },
        );
      }
    }


      const {
        data: insertedCampaignOperation,
        error: operationError,
      } = await supabaseAdmin
      .from("google_ads_campaign_operations")
      .insert({
        organization_id: organizationId,
        user_id: user.id,
        ad_account_id: adAccount.id,
        idempotency_key: idempotencyKey,
        status: "pending",
        customer_id: customerId,
        metadata: (campaignOperationMetadata = {
          campaign_name: resolvedCampaignName,
          campaign_type: campaignType,
          daily_budget: dailyBudget,
          bidding_strategy: biddingResult.strategy,
          start_date: startDate,
          end_date: endDate,
          no_end_date: noEndDate,
          ...(campaignType === "APP" && build.app_store_identity
            ? {
                app_store_identity: {
                  platform: build.app_store_identity.platform,
                  app_store: build.app_store_identity.app_store,
                  app_id: build.app_store_identity.app_id,
                  normalized_url: build.app_store_identity.normalized_url,
                },
              }
            : {}),
          ...(campaignType === "APP" && build.app_ad_assets
            ? {
                app_ad_assets: {
                  headlines: (build.app_ad_assets.headlines ?? []).map(
                    (text) => text.trim(),
                  ),
                  descriptions: (build.app_ad_assets.descriptions ?? []).map(
                    (text) => text.trim(),
                  ),
                },
              }
            : {}),
        }),
      })
      .select("id")
      .single();
      let campaignOperation = insertedCampaignOperation;

    if (operationError || !campaignOperation) {
      if (operationError?.code === "23505") {
        const {
          data: existingOperation,
          error: existingOperationError,
        } = await supabaseAdmin
          .from("google_ads_campaign_operations")
          .select(
            "id, organization_id, user_id, status, ad_account_id, customer_id, campaign_resource_name, budget_resource_name, reconciliation_required, metadata, error_message, google_ads_http_status",
          )
          .eq("idempotency_key", idempotencyKey)
          .eq("organization_id", organizationId)
          .eq("ad_account_id", adAccount.id)
          .maybeSingle();

        if (existingOperationError) {
          console.error(
            "Could not retrieve duplicate campaign operation:",
            existingOperationError,
          );

          return NextResponse.json(
            {
              success: false,
              code: "CAMPAIGN_OPERATION_LOOKUP_FAILED",
              error:
                "The previous campaign request could not be verified. Do not retry with a new key until its status is checked.",
            },
            { status: 500 },
          );
        }

if (existingOperation) {
  const savedCampaignName = String(
    (existingOperation.metadata as Record<string, unknown>)
      ?.campaign_name || "",
  ).trim();

  if (savedCampaignName) {
    resolvedCampaignName = savedCampaignName;
  }
}

const duplicateDecision =
  existingOperation &&
  isCampaignOperationStatus(existingOperation.status)
    ? decideDuplicateCampaignOperation(existingOperation.status)
    : "BLOCK_RETRY";

if (
  existingOperation &&
  duplicateDecision === "RETURN_EXISTING_CAMPAIGN"
) {
          const externalCampaignId =
            existingOperation.campaign_resource_name
              ?.split("/")
              .pop();

          if (!externalCampaignId) {
            return NextResponse.json(
              {
                success: false,
                code: "CAMPAIGN_RESULT_REQUIRES_RECONCILIATION",
                error:
                  "The previous operation is marked completed, but its campaign resource is missing. Check the campaign before retrying.",
                operation_id: existingOperation.id,
                reconciliation_required: true,
              },
              { status: 409 },
            );
          }

          const {
            data: existingCampaign,
            error: existingCampaignError,
          } = await supabase
            .from("ad_manager_campaigns")
            .select(
              "id, external_campaign_id, name, campaign_type, status, daily_budget",
            )
            .eq("ad_account_id", adAccount.id)
            .eq("external_campaign_id", externalCampaignId)
            .maybeSingle();

          if (existingCampaignError || !existingCampaign) {
            return NextResponse.json(
              {
                success: false,
                code: "CAMPAIGN_RESULT_REQUIRES_RECONCILIATION",
                error:
                  "The previous operation is complete, but its saved campaign could not be verified. Check Google Ads before retrying.",
                operation_id: existingOperation.id,
                reconciliation_required: true,
              },
              { status: 409 },
            );
          }

          return NextResponse.json({
            success: true,
            campaign: existingCampaign,
            duplicate_request: true,
            google_ads: {
              customer_id: customerId,
              campaign_resource_name:
                existingOperation.campaign_resource_name,
              budget_resource_name:
                existingOperation.budget_resource_name,
              status: existingCampaign.status,
            },
          });
        }

          if (
            existingOperation &&
            campaignType !== "SHOPPING" &&
            isEligibleForFailedCampaignRecovery({
            operation: existingOperation,
            expected: {
              organizationId,
              userId: user.id,
              adAccountId: adAccount.id,
              customerId,
              campaignName: resolvedCampaignName,
              campaignType,
              dailyBudget,
                biddingStrategy: biddingResult.strategy,
                startDate,
                endDate,
                noEndDate,
              },
          })
        ) {
          const recoveryVerification =
            await verifyCampaignRecoveryResources({
              refreshToken: connection.refreshToken,
              customerId,
              loginCustomerId,
              campaignName: resolvedCampaignName,
              budgetResourceName:
                existingOperation.budget_resource_name,
              expectedDailyBudget: dailyBudget,
            });

          if (!recoveryVerification.valid) {
            return NextResponse.json(
              {
                success: false,
                code: "CAMPAIGN_RECOVERY_REQUIRES_REVIEW",
                error:
                  recoveryVerification.reason ||
                  "Existing campaign resources could not be verified. Manual review is required.",
                operation_id: existingOperation.id,
                reconciliation_required: false,
              },
              { status: 409 },
            );
          }

          const {
            data: claimedOperation,
            error: recoveryClaimError,
          } = await supabaseAdmin
            .from("google_ads_campaign_operations")
            .update({
              status: "budget_created",
              updated_at: new Date().toISOString(),
            })
            .eq("id", existingOperation.id)
            .eq("organization_id", organizationId)
            .eq("status", "failed")
            .eq("reconciliation_required", false)
            .select("id")
            .maybeSingle();

          if (recoveryClaimError || !claimedOperation) {
            return NextResponse.json(
              {
                success: false,
                code: "CAMPAIGN_OPERATION_ALREADY_EXISTS",
                error:
                  "The failed operation could not be claimed safely. Check its status before retrying.",
                operation_id: existingOperation.id,
                reconciliation_required: false,
              },
              { status: 409 },
            );
          }

          campaignOperation = { id: existingOperation.id };
          campaignOperationId = existingOperation.id;
          operationOrganizationId = organizationId;
          budgetResourceNameForOperation =
            recoveryVerification.budgetResourceName;
          campaignOperationMetadata =
            existingOperation.metadata as Record<string, unknown>;
          recoveredBudgetResourceName =
            recoveryVerification.budgetResourceName;
          budgetMutationStarted = false;
        } else {
          // Keep all other existing duplicate operations blocked.
          return NextResponse.json(
            {
              success: false,
              code: "CAMPAIGN_OPERATION_ALREADY_EXISTS",
              error:
                "A request with this key already exists. Its status must be checked before another campaign creation attempt.",
              operation_id: existingOperation?.id ?? null,
              operation_status:
                existingOperation?.status ?? "unknown",
              reconciliation_required:
                existingOperation?.reconciliation_required ?? true,
            },
            { status: 409 },
          );
        }
      }

      if (!campaignOperation) {
        console.error(
          "Could not record Google Ads campaign operation:",
          {
            error: operationError,
            organizationId,
            adAccountId: adAccount.id,
          },
        );

        return NextResponse.json(
          {
            success: false,
            code: "CAMPAIGN_OPERATION_RECORD_FAILED",
            error:
              "Campaign creation could not start because its operation record could not be saved.",
          },
          { status: 500 },
        );
      }
    }


    campaignOperationId = campaignOperation.id;
    operationOrganizationId = organizationId;

    let budgetResourceName: string;


// Check the selected Google Ads account before creating a budget.

const campaignName = resolvedCampaignName;

    const escapedCampaignName = campaignName
      .replace(/\\/g, "\\\\")
      .replace(/'/g, "\\'");

    const duplicateNameQuery = `
      SELECT
        campaign.id,
        campaign.name,
        campaign.status
      FROM campaign
      WHERE campaign.name = '${escapedCampaignName}'
      LIMIT 1
    `;

    const existingNameResponse =
      await accountGoogleAdsRequest<
        Array<{
          results?: Array<{
            campaign?: {
              id?: string | number;
              name?: string;
              status?: string;
            };
          }>;
        }>
      >(
        connection.refreshToken,
        customerId,
        "googleAds:searchStream",
        {
          method: "POST",
          body: JSON.stringify({
            query: duplicateNameQuery,
          }),
        },
      );

    const existingNameRows = Array.isArray(existingNameResponse)
      ? existingNameResponse.flatMap((batch) => batch.results ?? [])
      : [];

    const duplicateCampaign = existingNameRows.find(
      (row) => row.campaign?.name === campaignName,
    )?.campaign;

    if (duplicateCampaign) {
      const {
        data: duplicateStatusRow,
        error: duplicateStatusError,
      } = await supabaseAdmin
        .from("google_ads_campaign_operations")
        .update({
          status: "failed",
          reconciliation_required: false,
          error_message:
            "Duplicate Campaign Name, Try to modify the campaign name",
          updated_at: new Date().toISOString(),
        })
        .eq("id", campaignOperation.id)
        .eq("organization_id", organizationId)
        .select("id")
        .maybeSingle();

      if (duplicateStatusError || !duplicateStatusRow) {
        console.error(
          "Could not record duplicate campaign name rejection:",
          duplicateStatusError ?? {
            message: "Duplicate-name update matched no rows.",
          },
        );

        return NextResponse.json(
          {
            success: false,
            code: "CAMPAIGN_OPERATION_UPDATE_FAILED",
            error:
              "The campaign name already exists, but AdCampin could not record the rejection. Check the operation before retrying.",
            operation_id: campaignOperation.id,
          },
          { status: 500 },
        );
      }

      return NextResponse.json(
        {
          success: false,
          code: "DUPLICATE_CAMPAIGN_NAME",
          error:
            "Duplicate Campaign Name, Try to modify the campaign name",
          existing_campaign: {
            id: duplicateCampaign.id ?? null,
            name: duplicateCampaign.name ?? campaignName,
            status: duplicateCampaign.status ?? null,
          },
          operation_id: campaignOperation.id,
        },
        { status: 409 },
      );
    }


    if (recoveredBudgetResourceName) {
      // Recovery: reuse the already verified budget.
      budgetResourceName = recoveredBudgetResourceName;
      budgetResourceNameForOperation = recoveredBudgetResourceName;
    } else {
      // New operation: create and record a new budget.
      budgetMutationStarted = true;

      const budgetResponse =
        await accountGoogleAdsRequest<{
          results?: Array<{
            resourceName?: string;
          }>;
        }>(
          connection.refreshToken,
          customerId,
          "campaignBudgets:mutate",
          {
            method: "POST",
            body: JSON.stringify({
              operations: [
                {
                  create: {
                    name: `${resolvedCampaignName} Budget`,
                    deliveryMethod: "STANDARD",
                    amountMicros: String(budgetMicros),
                    explicitlyShared: false,
                  },
                },
              ],
            }),
          },
        );

      const createdBudgetResourceName =
        budgetResponse?.results?.[0]?.resourceName;

      budgetResourceNameForOperation =
        createdBudgetResourceName ?? null;

      if (!createdBudgetResourceName) {
        throw new Error(
          "Google Ads did not return a campaign budget resource.",
        );
      }

      budgetResourceName = createdBudgetResourceName;

      const {
        data: budgetOperationRow,
        error: budgetOperationError,
      } = await supabaseAdmin
        .from("google_ads_campaign_operations")
        .update({
          status: "budget_created",
          budget_resource_name: budgetResourceName,
          updated_at: new Date().toISOString(),
        })
        .eq("id", campaignOperation.id)
        .eq("organization_id", organizationId)
        .select("id")
        .maybeSingle();

      if (budgetOperationError || !budgetOperationRow) {
        console.error("Could not record created Google Ads budget:", {
          operationId: campaignOperation.id,
          budgetResourceName,
          error: budgetOperationError,
        });

        const {
          data: reconciliationRow,
          error: reconciliationError,
        } = await supabaseAdmin
          .from("google_ads_campaign_operations")
          .update({
            status: "needs_reconciliation",
            budget_resource_name: budgetResourceName,
            reconciliation_required: true,
            error_message:
              "Google Ads created the budget, but AdCampin could not persist the budget-created state.",
            updated_at: new Date().toISOString(),
          })
          .eq("id", campaignOperation.id)
          .eq("organization_id", organizationId)
          .select("id")
          .maybeSingle();

        if (reconciliationError || !reconciliationRow) {
          console.error("Could not record budget reconciliation state:", {
            operationId: campaignOperation.id,
            error: reconciliationError ?? {
              message: "Reconciliation update matched no rows.",
            },
          });
        }

        return NextResponse.json(
          {
            success: false,
            code: "BUDGET_REQUIRES_RECONCILIATION",
            error:
              "Google Ads created the campaign budget, but AdCampin could not record its status. Check Google Ads before retrying.",
            operation_id: campaignOperation.id,
            budget_resource_name: budgetResourceName,
            reconciliation_required: true,
          },
          { status: 500 },
        );
      }
    }




let campaignResourceName: string | undefined;
let youtubeVideoAssetResourceName: string | undefined;
const youtubeVideoAssetResourceNames: string[] = [];

if (campaignType === "PERFORMANCE_MAX") {
  if (!validatedPmaxAssets) {
    throw new Error(
      "Validated Performance Max assets are unavailable.",
    );
  }

  pmaxAssetMutationStarted = true;

  const uploadedPmaxAssets = await uploadPerformanceMaxAssets({
    refreshToken: connection.refreshToken,
    customerId,
    assets: validatedPmaxAssets,
    googleAdsRequestFn: accountGoogleAdsRequest,
    downloadImageFn: async (sourceUrl, kind) => {
      const storedImage = pmaxDownloadedImages.get(sourceUrl);

      if (!storedImage || storedImage.kind !== kind) {
        throw new Error(
          "A prevalidated Performance Max private image is unavailable.",
        );
      }

      return storedImage.image;
    },
    onAssetCreated: async (event) => {
      pmaxAssetResourceNamesForOperation.push(
        event.resourceName,
      );

      pmaxAssetAssociationsForOperation.push({
        field: event.field,
        resource_name: event.resourceName,
      });

      campaignOperationMetadata = {
        ...campaignOperationMetadata,
        pmax_asset_resource_names: [
          ...pmaxAssetResourceNamesForOperation,
        ],
        pmax_asset_associations: [
          ...pmaxAssetAssociationsForOperation,
        ],
      };

      const {
        data: assetOperationRow,
        error: assetOperationError,
      } = await supabaseAdmin
        .from("google_ads_campaign_operations")
        .update({
          metadata: campaignOperationMetadata,
          updated_at: new Date().toISOString(),
        })
        .eq("id", campaignOperation.id)
        .eq("organization_id", organizationId)
        .select("id")
        .maybeSingle();

      if (assetOperationError || !assetOperationRow) {
        throw new Error(
          "A Performance Max asset was created, but its resource name and field mapping could not be recorded.",
        );
      }
    },
  });

    const expectedPmaxAssetResources = {
      businessName: [uploadedPmaxAssets.businessName],
      headlines: uploadedPmaxAssets.headlines,
      longHeadlines: uploadedPmaxAssets.longHeadlines,
      descriptions: uploadedPmaxAssets.descriptions,
      landscapeImages: uploadedPmaxAssets.landscapeImages,
      squareImages: uploadedPmaxAssets.squareImages,
      portraitImages: uploadedPmaxAssets.portraitImages,
      logos: uploadedPmaxAssets.logos,
    };

  const expectedPmaxAssetResourceNames = Object.values(
    expectedPmaxAssetResources,
  ).flat();

  const expectedPmaxAssetAssociations = Object.entries(
    expectedPmaxAssetResources,
  ).flatMap(([field, resources]) =>
    resources.map((resourceName) => ({
      field,
      resource_name: resourceName,
    })),
  );

  const normalizePmaxAssociations = (
    associations: Array<{
      field: string;
      resource_name: string;
    }>,
  ) =>
    associations
      .map(({ field, resource_name }) => `${field}:${resource_name}`)
      .sort();

  const expectedPmaxAssetPrefix =
    `customers/${normalizeCustomerId(customerId)}/assets/`;

    

  const uploadedPmaxResourcesAreValid =
    expectedPmaxAssetResourceNames.length > 0 &&
    expectedPmaxAssetResourceNames.every(
      (resourceName) =>
        typeof resourceName === "string" &&
        resourceName.startsWith(expectedPmaxAssetPrefix) &&
        /^\d+$/.test(
          resourceName.slice(expectedPmaxAssetPrefix.length),
        ),
    );

  const recordedPmaxAssociationsAreComplete =
    normalizePmaxAssociations(
      pmaxAssetAssociationsForOperation,
    ).join("|") ===
    normalizePmaxAssociations(
      expectedPmaxAssetAssociations,
    ).join("|") &&
    [...pmaxAssetResourceNamesForOperation].sort().join("|") ===
      [...expectedPmaxAssetResourceNames].sort().join("|");

  if (
    !uploadedPmaxResourcesAreValid ||
    !recordedPmaxAssociationsAreComplete
  ) {
    throw new Error(
      "Performance Max asset upload completed with invalid, incomplete, or mismatched resource mappings.",
    );
  }

  campaignOperationMetadata = {
    ...campaignOperationMetadata,
    pmax_asset_resource_names: [
      ...pmaxAssetResourceNamesForOperation,
    ],
    pmax_asset_associations: [
      ...pmaxAssetAssociationsForOperation,
    ],
    pmax_asset_upload_complete: true,
  };

  const {
    data: completedAssetOperationRow,
    error: completedAssetOperationError,
  } = await supabaseAdmin
    .from("google_ads_campaign_operations")
    .update({
      metadata: campaignOperationMetadata,
      updated_at: new Date().toISOString(),
    })
    .eq("id", campaignOperation.id)
    .eq("organization_id", organizationId)
    .select("id")
    .maybeSingle();

  if (
    completedAssetOperationError ||
    !completedAssetOperationRow
  ) {
    throw new Error(
      "Performance Max assets were uploaded, but upload completion could not be recorded.",
    );
  }

if (pmaxBusinessVideos.length > 0) {
  const processedBusinessVideos: {
    format: "vertical" | "horizontal" | "square";
    uploadResourceName: string;
    videoId: string;
    youtubeAssetResourceName: string;
  }[] = [];

  for (const businessVideo of pmaxBusinessVideos) {
    console.info(
      `Processing PMax ${businessVideo.format} business video...`,
    );

const videoUploadResult = await uploadPerformanceMaxVideo(
  connection.refreshToken,
  customerId,
  businessVideo.bytes,
  businessVideo.title,
  loginCustomerId,
);

    campaignOperationMetadata = {
      ...campaignOperationMetadata,
      pmax_video_upload_resource_name:
        videoUploadResult.resourceName,
      pmax_video_upload_started: true,
      pmax_video_upload_resource_names: processedBusinessVideos.map(
        (video) => video.uploadResourceName,
      ).concat(videoUploadResult.resourceName),
    };

    const {
      data: videoUploadOperationRow,
      error: videoUploadOperationError,
    } = await supabaseAdmin
      .from("google_ads_campaign_operations")
      .update({
        metadata: campaignOperationMetadata,
        updated_at: new Date().toISOString(),
      })
      .eq("id", campaignOperation.id)
      .eq("organization_id", organizationId)
      .select("id")
      .maybeSingle();

    if (videoUploadOperationError || !videoUploadOperationRow) {
      throw new Error(
        `The ${businessVideo.format} video was uploaded, but its status could not be recorded.`,
      );
    }

    let processedVideoId: string | null = null;
    let videoProcessingState = "UNKNOWN";

    for (let attempt = 0; attempt < 30; attempt++) {
      const videoStatus = await getPerformanceMaxVideoStatus(
        connection.refreshToken,
        customerId,
        videoUploadResult.resourceName,
      );

      videoProcessingState = videoStatus.state;

      if (
        videoStatus.state === "PROCESSED" &&
        videoStatus.videoId
      ) {
        processedVideoId = videoStatus.videoId;
        break;
      }

      if (
        videoStatus.state === "FAILED" ||
        videoStatus.state === "REJECTED" ||
        videoStatus.state === "UNAVAILABLE"
      ) {
        throw new Error(
          `Google Ads ${businessVideo.format} video processing failed: ${videoStatus.state}.`,
        );
      }

      await new Promise((resolve) => setTimeout(resolve, 2000));
    }

    if (!processedVideoId) {
      throw new Error(
        `${businessVideo.format} video processing timed out. Last status: ${videoProcessingState}.`,
      );
    }

    campaignOperationMetadata = {
      ...campaignOperationMetadata,
      pmax_video_upload_resource_name:
        videoUploadResult.resourceName,
      pmax_video_id: processedVideoId,
      pmax_video_processing_state: "PROCESSED",
      pmax_processed_videos: [
        ...processedBusinessVideos,
        {
          format: businessVideo.format,
          uploadResourceName: videoUploadResult.resourceName,
          videoId: processedVideoId,
        },
      ],
    };

    const {
      data: processedVideoOperationRow,
      error: processedVideoOperationError,
    } = await supabaseAdmin
      .from("google_ads_campaign_operations")
      .update({
        metadata: campaignOperationMetadata,
        updated_at: new Date().toISOString(),
      })
      .eq("id", campaignOperation.id)
      .eq("organization_id", organizationId)
      .select("id")
      .maybeSingle();

    if (
      processedVideoOperationError ||
      !processedVideoOperationRow
    ) {
      throw new Error(
        `The ${businessVideo.format} video was processed, but its video ID could not be recorded.`,
      );
    }

    const youtubeAssetResourceName =
      await createPerformanceMaxYouTubeAsset(
        connection.refreshToken,
        customerId,
        processedVideoId,
        `${resolvedCampaignName.slice(0, 70)} - ${businessVideo.format} Video`,
        loginCustomerId,
      );

    processedBusinessVideos.push({
      format: businessVideo.format,
      uploadResourceName: videoUploadResult.resourceName,
      videoId: processedVideoId,
      youtubeAssetResourceName,
    });

    youtubeVideoAssetResourceNames.push(
      youtubeAssetResourceName,
    );

    // Keep the original single-video field for compatibility.
    if (!youtubeVideoAssetResourceName) {
      youtubeVideoAssetResourceName =
        youtubeAssetResourceName;
    }

    campaignOperationMetadata = {
      ...campaignOperationMetadata,
      pmax_youtube_video_asset_resource_name:
        youtubeVideoAssetResourceName,
      pmax_video_asset_created: true,
      pmax_youtube_video_asset_resource_names:
        youtubeVideoAssetResourceNames,
      pmax_video_assets: processedBusinessVideos,
    };

    const {
      data: youtubeAssetOperationRow,
      error: youtubeAssetOperationError,
    } = await supabaseAdmin
      .from("google_ads_campaign_operations")
      .update({
        metadata: campaignOperationMetadata,
        updated_at: new Date().toISOString(),
      })
      .eq("id", campaignOperation.id)
      .eq("organization_id", organizationId)
      .select("id")
      .maybeSingle();

    if (
      youtubeAssetOperationError ||
      !youtubeAssetOperationRow
    ) {
      throw new Error(
        `The ${businessVideo.format} YouTube video asset was created, but its resource name could not be recorded.`,
      );
    }
  }
}

  campaignMutationStarted = true;

  const pmaxCampaignResult =
    await createPerformanceMaxCampaign({
      refreshToken: connection.refreshToken,
      googleAdsRequestFn: accountGoogleAdsRequest,
      input: {
        customerId,
        budgetResourceName,
        campaignName: resolvedCampaignName,
        assetGroupName: `${resolvedCampaignName.slice(0, 100)} - Asset Group`,
        dailyBudgetMicros: Math.round(dailyBudget * 1_000_000),
        finalUrl: validatedPmaxAssets.finalUrl,
        biddingConfiguration: biddingResult.configuration,
        campaignConversionGoals: pmaxCampaignConversionGoals,
        assets: uploadedPmaxAssets,
        youtubeVideoAssetResourceName,
        youtubeVideoAssetResourceNames,
        searchThemes: build.performance_max_assets?.search_themes ?? [],
      },
    });

  campaignResourceName =
    pmaxCampaignResult.campaignResourceName;

  pmaxAssetGroupResourceNameForOperation =
    pmaxCampaignResult.assetGroupResourceName ?? null;

  campaignResourceNameForOperation =
    campaignResourceName ?? null;

  if (
    !campaignResourceName ||
    !pmaxAssetGroupResourceNameForOperation
  ) {
    throw new Error(
      "Google Ads did not return the Performance Max campaign and asset group resources.",
    );
  }

  campaignOperationMetadata = {
    ...campaignOperationMetadata,
    pmax_asset_resource_names: [
      ...pmaxAssetResourceNamesForOperation,
    ],
    pmax_asset_associations: [
      ...pmaxAssetAssociationsForOperation,
    ],
    pmax_asset_group_resource_name:
      pmaxAssetGroupResourceNameForOperation,
  };

  // Automatically discover and attach campaign-level sitelinks.
  pmaxSitelinkResult = {
    requested: 6,
    discovered: 0,
    created: 0,
    attached: 0,
    skipped: 0,
    pagesScanned: 0,
    status: "failed" as "complete" | "partial" | "insufficient" | "failed",
    errors: [] as string[],
    sitelinks: [] as Array<{
      linkText: string;
      finalUrl: string;
      assetResourceName?: string;
    }>,
  };

  try {
    const sitelinkDiscovery =
      await discoverWebsiteSitelinkCandidates(
        validatedPmaxAssets.finalUrl,
      );

    const sitelinkAttachment =
      await createCampaignSitelinks(
        connection.refreshToken,
        customerId,
        campaignResourceName,
        validatedPmaxAssets.finalUrl,
        sitelinkDiscovery.candidates,
        loginCustomerId,
      );

    pmaxSitelinkResult = {
      requested: 6,
      discovered: sitelinkDiscovery.candidates.length,
      created: sitelinkAttachment.created,
      attached: sitelinkAttachment.attached,
      skipped: sitelinkAttachment.skipped,
      pagesScanned: sitelinkDiscovery.pagesScanned,
      status:
        sitelinkAttachment.attached >= 6
          ? "complete"
          : sitelinkAttachment.attached > 0
            ? "partial"
            : "insufficient",
      errors: [
        ...sitelinkDiscovery.errors,
        ...sitelinkAttachment.errors,
      ],
      sitelinks: sitelinkAttachment.sitelinks,
    };

    console.info("[PMax Sitelink Discovery]", {
      campaignResourceName,
      ...pmaxSitelinkResult,
    });
  } catch (sitelinkError) {
    pmaxSitelinkResult.status = "failed";
    pmaxSitelinkResult.errors.push(
      sitelinkError instanceof Error
        ? sitelinkError.message
        : "Unknown sitelink discovery or attachment error.",
    );

    console.error("[PMax Sitelink Discovery Failed]", {
      campaignResourceName,
      errors: pmaxSitelinkResult.errors,
    });
  }

  campaignOperationMetadata = {
    ...campaignOperationMetadata,
    pmax_sitelinks: pmaxSitelinkResult,
  };

  // Persist sitelink discovery and attachment results immediately.
  const {
    data: sitelinkOperationRow,
    error: sitelinkOperationError,
  } = await supabaseAdmin
    .from("google_ads_campaign_operations")
    .update({
      metadata: campaignOperationMetadata,
      updated_at: new Date().toISOString(),
    })
    .eq("id", campaignOperation.id)
    .eq("organization_id", organizationId)
    .select("id")
    .maybeSingle();

  if (sitelinkOperationError || !sitelinkOperationRow) {
    console.error(
      "[PMax Sitelinks] Results could not be persisted:",
      sitelinkOperationError,
    );
  }

  // Create an asset-group-scoped audience from saved Business Profile data.
  const audienceDimensions =
    buildPerformanceMaxAudienceDimensions(
      pmaxAudienceDemographics,
    );

  if (audienceDimensions.length > 0) {
    const audienceResourceName =
      await createPerformanceMaxAudience({
        refreshToken: connection.refreshToken,
        customerId,
        assetGroupResourceName:
          pmaxAssetGroupResourceNameForOperation,
        dimensions: audienceDimensions,
        googleAdsRequestFn: accountGoogleAdsRequest,
      });

    // Record the audience resource before attempting attachment.
    campaignOperationMetadata = {
      ...campaignOperationMetadata,
      pmax_audience_resource_name: audienceResourceName,
      pmax_audience_signal_status: "created",
    };

    const {
      data: audienceOperationRow,
      error: audienceOperationError,
    } = await supabaseAdmin
      .from("google_ads_campaign_operations")
      .update({
        metadata: campaignOperationMetadata,
        updated_at: new Date().toISOString(),
      })
      .eq("id", campaignOperation.id)
      .eq("organization_id", organizationId)
      .select("id")
      .maybeSingle();

    if (audienceOperationError || !audienceOperationRow) {
      throw new Error(
        "Performance Max audience was created, but its resource name could not be recorded.",
      );
    }

    await attachPerformanceMaxAudience({
      refreshToken: connection.refreshToken,
      customerId,
      assetGroupResourceName:
        pmaxAssetGroupResourceNameForOperation,
      audienceResourceName,
      googleAdsRequestFn: accountGoogleAdsRequest,
    });

    campaignOperationMetadata = {
      ...campaignOperationMetadata,
      pmax_audience_signal_status: "attached",
    };

    const {
      data: attachedAudienceOperationRow,
      error: attachedAudienceOperationError,
    } = await supabaseAdmin
      .from("google_ads_campaign_operations")
      .update({
        metadata: campaignOperationMetadata,
        updated_at: new Date().toISOString(),
      })
      .eq("id", campaignOperation.id)
      .eq("organization_id", organizationId)
      .select("id")
      .maybeSingle();

    if (
      attachedAudienceOperationError ||
      !attachedAudienceOperationRow
    ) {
      throw new Error(
        "Performance Max audience was attached, but its final status could not be recorded.",
      );
    }
  } else {
    campaignOperationMetadata = {
      ...campaignOperationMetadata,
      pmax_audience_signal_status: "skipped_no_demographic_preferences",
    };
  }
} else {
  const campaignCreate: Record<string, unknown> = {
    name: resolvedCampaignName,
    status: "PAUSED",
    campaignBudget: budgetResourceName,
    advertisingChannelType:
      campaignType === "APP" ? "MULTI_CHANNEL" : campaignType,
    ...(campaignType === "APP" && build.app_store_identity
      ? {
          advertisingChannelSubType: "APP_CAMPAIGN",
          appCampaignSetting: {
            appId: build.app_store_identity.app_id,
            appStore: build.app_store_identity.app_store,
            biddingStrategyGoalType:
              "OPTIMIZE_INSTALLS_WITHOUT_TARGET_INSTALL_COST",
          },
        }
      : {}),
    startDateTime: `${startDate} 00:00:00`,
    ...(!noEndDate && endDate
      ? { endDateTime: `${endDate} 23:59:59` }
      : {}),
    containsEuPoliticalAdvertising:
      "DOES_NOT_CONTAIN_EU_POLITICAL_ADVERTISING",
    ...(campaignType === "SEARCH"
      ? {
          geoTargetTypeSetting: {
            positiveGeoTargetType: "PRESENCE",
          },
        }
      : {}),
    ...biddingResult.configuration,
    ...(campaignType === "SEARCH"
      ? {
          networkSettings: {
            targetGoogleSearch: true,
            targetSearchNetwork: true,
            targetContentNetwork: false,
            targetPartnerSearchNetwork: false,
          },
        }
      : {}),
  };

  campaignMutationStarted = true;

  const campaignResponse =
    await accountGoogleAdsRequest<{
      results?: Array<{
        resourceName?: string;
      }>;
    }>(
      connection.refreshToken,
      customerId,
      "campaigns:mutate",
      {
        method: "POST",
        body: JSON.stringify({
          operations: [
            {
              create: campaignCreate,
            },
          ],
        }),
      },
    );

  campaignResourceName =
    campaignResponse?.results?.[0]?.resourceName;

  campaignResourceNameForOperation =
    campaignResourceName ?? null;
}

if (!campaignResourceName) {
  throw new Error(
    "Google Ads did not return a campaign resource.",
  );
}

if (campaignType === "PERFORMANCE_MAX") {
  if (
    !budgetResourceName ||
    !pmaxAssetGroupResourceNameForOperation
  ) {
    throw new Error(
      "Performance Max campaign was created, but required resource names are missing for read-back verification.",
    );
  }

const pmaxVerification =
  await verifyPerformanceMaxReconciliation({
    refreshToken:
      connection.refreshToken,
    customerId,
    campaignName,
    campaignResourceName,
    assetGroupResourceName:
      pmaxAssetGroupResourceNameForOperation,
    budgetResourceName,
    expectedDailyBudget: dailyBudget,
    assetUploadComplete: true,
    assetAssociations:
      pmaxAssetAssociationsForOperation,
    youtubeVideoAssetResourceName,
    youtubeVideoAssetResourceNames,
      sitelinkResourceNames:
        pmaxSitelinkResult?.sitelinks.flatMap(
          (sitelink) =>
            typeof sitelink.assetResourceName === "string"
              ? [sitelink.assetResourceName]
              : [],
        ) ?? [],
      },
      accountGoogleAdsRequest,
    );

  console.info(
    "Performance Max read-back verification result:",
    {
      valid: pmaxVerification.valid,
      reason: pmaxVerification.reason,
      verifiedCampaignAssociations:
        pmaxVerification.verifiedCampaignAssociations,
      verifiedAssetGroupAssociations:
        pmaxVerification.verifiedAssetGroupAssociations,
      campaignResourceName:
        pmaxVerification.campaignResourceName,
      assetGroupResourceName:
        pmaxVerification.assetGroupResourceName,
      budgetResourceName:
        pmaxVerification.budgetResourceName,
    },
  );

  if (!pmaxVerification.valid) {
    throw new Error(
      pmaxVerification.reason ??
        "Performance Max Google Ads read-back verification failed. Manual reconciliation is required.",
    );
  }
}

const {
  data: campaignOperationRow,
  error: campaignOperationError,
} = await supabaseAdmin
      .from("google_ads_campaign_operations")      
      .update({
        status: "campaign_created",
        campaign_resource_name: campaignResourceName,
        metadata: campaignOperationMetadata,
        updated_at: new Date().toISOString(),
      })
      .eq("id", campaignOperation.id)
      .eq("organization_id", organizationId)
      .select("id")
      .maybeSingle();

    if (campaignOperationError || !campaignOperationRow) {
      console.error("Could not record created Google Ads campaign:", {
        operationId: campaignOperation.id,
        campaignResourceName,
        budgetResourceName,
        error: campaignOperationError,
      });

      const {
        data: reconciliationRow,
        error: reconciliationError,
      } = await supabaseAdmin
        .from("google_ads_campaign_operations")
        .update({
          status: "needs_reconciliation",
          campaign_resource_name: campaignResourceName,
          budget_resource_name: budgetResourceName,
          metadata: {
            ...campaignOperationMetadata,
            ...(pmaxAssetResourceNamesForOperation.length > 0
              ? {
                  pmax_asset_resource_names: [
                    ...pmaxAssetResourceNamesForOperation,
                  ],
                }
              : {}),
            ...(pmaxAssetGroupResourceNameForOperation !== null
              ? {
                  pmax_asset_group_resource_name:
                    pmaxAssetGroupResourceNameForOperation,
                }
              : {}),
          },
          reconciliation_required: true,
          error_message:
            "Google Ads created the campaign, but AdCampin could not persist the campaign-created state.",
          updated_at: new Date().toISOString(),
        })
        .eq("id", campaignOperation.id)
        .eq("organization_id", organizationId)
        .select("id")
        .maybeSingle();

      if (reconciliationError || !reconciliationRow) {
        console.error("Could not record campaign reconciliation state:", {
          operationId: campaignOperation.id,
          error:
            reconciliationError ??
            new Error("Reconciliation update matched no rows."),
        });
      }

      return NextResponse.json(
        {
          success: false,
          code: "CAMPAIGN_REQUIRES_RECONCILIATION",
          error:
            "Google Ads created the campaign, but AdCampin could not record its status. Check Google Ads before retrying.",
          operation_id: campaignOperation.id,
          campaign_resource_name: campaignResourceName,
          budget_resource_name: budgetResourceName,
          reconciliation_required: true,
        },
        { status: 500 },
      );
    }


if (campaignType === "SEARCH") {
  const rawGeoTargets = Array.isArray(plan.resolved_geo_targets)
    ? plan.resolved_geo_targets
    : [];

  const geoTargetResult = buildLocationTargetingOperations({
    campaignResourceName,
    targets: rawGeoTargets.map((target: Record<string, unknown>) => ({
      resourceName: String(target.resource_name ?? ""),
      name: String(target.name ?? ""),
      canonicalName: String(target.canonical_name ?? ""),
      targetType: String(target.target_type ?? ""),
      countryCode: String(target.country_code ?? ""),
      status:
        target.status === "ENABLED" ||
        target.status === "REMOVAL_PLANNED"
          ? target.status
          : "UNKNOWN",
    })),
  });

  if (!geoTargetResult.valid || !geoTargetResult.operations?.length) {
    throw new Error(
      `Search location targeting is invalid: ${
        geoTargetResult.issues.join("; ") ||
        "No valid geographic targeting operations were generated."
      }`,
    );
  }

  const rawDevices = Array.isArray(plan.devices)
    ? plan.devices
    : [];

  const deviceResult = buildDeviceTargetingOperations({
    campaignResourceName,
    devices: rawDevices.filter(
      (device: unknown): device is string =>
        typeof device === "string",
    ),
  });

  if (!deviceResult.valid) {
    throw new Error(
      `Search device targeting is invalid: ${
        deviceResult.issues.join("; ") ||
        "Device targeting validation failed."
      }`,
    );
  }

  const criterionOperations = [
    ...geoTargetResult.operations,
    ...(deviceResult.operations ?? []),
  ];

  await accountGoogleAdsRequest(
    connection.refreshToken,
    customerId,
    "campaignCriteria:mutate",
    {
      method: "POST",
      body: JSON.stringify({
        operations: criterionOperations,
      }),
    },
  );

const campaignName = resolvedCampaignName;


      const adGroupResult = buildSearchAdGroupOperation({
        campaignResourceName,
        campaignName,
      });

      if (
        !adGroupResult.adGroupOperation ||
        !adGroupResult.valid
      ) {
        throw new Error(
          `Search ad group configuration is invalid: ${
            adGroupResult.issues.join("; ") ||
            "No ad group operation was generated."
          }`,
        );
      }

      const adGroupResponse = await accountGoogleAdsRequest<{
        results?: Array<{
          resourceName?: string;
        }>;
      }>(
        connection.refreshToken,
        customerId,
        "adGroups:mutate",
        {
          method: "POST",
          body: JSON.stringify({
            operations: [
              adGroupResult.adGroupOperation,
            ],
          }),
        },
      );

      const adGroupResourceName =
        adGroupResponse?.results?.[0]?.resourceName;

      adGroupResourceNameForOperation =
        adGroupResourceName ?? null;

      if (!adGroupResourceName) {
        throw new Error(
          "Google Ads did not return a Search ad group resource.",
        );
      }

      const childResult =
        buildSearchAdGroupChildOperations({
          adGroupResourceName,
          assets: build.search_ad_assets!,
        });

      if (
        !childResult.valid ||
        !childResult.keywordCriterionOperations?.length ||
        !childResult.adGroupAdOperation
      ) {
        throw new Error(
          `Search ad resources are invalid: ${
            childResult.issues.join("; ") ||
            "Keyword criteria or responsive search ad operations are missing."
          }`,
        );
      }

      await accountGoogleAdsRequest(
        connection.refreshToken,
        customerId,
        "adGroupCriteria:mutate",
        {
          method: "POST",
          body: JSON.stringify({
            operations:
              childResult.keywordCriterionOperations,
          }),
        },
      );

      await accountGoogleAdsRequest(
        connection.refreshToken,
        customerId,
        "adGroupAds:mutate",
        {
          method: "POST",
          body: JSON.stringify({
            operations: [
              childResult.adGroupAdOperation,
            ],
          }),
        },
      );
    }

    if (campaignType === "DEMAND_GEN") {
  if (!validatedDemandGenAssets) {
    throw new Error(
      "Demand Gen assets were not validated before campaign execution.",
    );
  }

  const demandGenAdGroupResponse = await accountGoogleAdsRequest<{
    results?: Array<{
      resourceName?: string;
    }>;
  }>(
    connection.refreshToken,
    customerId,
    "adGroups:mutate",
    {
      method: "POST",
      body: JSON.stringify({
        operations: [
          {
            create: {
              name: `${resolvedCampaignName} Demand Gen Ad Group`,
              campaign: campaignResourceName,
              status: "PAUSED",
            },
          },
        ],
      }),
    },
  );

  const demandGenAdGroupResourceName =
    demandGenAdGroupResponse?.results?.[0]?.resourceName;

  demandGenAdGroupResourceNameForOperation =
    demandGenAdGroupResourceName ?? null;

  if (!demandGenAdGroupResourceName) {
    throw new Error(
      "Google Ads did not return a Demand Gen ad group resource.",
    );
  }

  campaignOperationMetadata = {
    ...campaignOperationMetadata,
    demand_gen_ad_group_resource_name:
      demandGenAdGroupResourceNameForOperation,
  };

  const {
    data: demandGenAdGroupOperationRow,
    error: demandGenAdGroupOperationError,
  } = await supabaseAdmin
    .from("google_ads_campaign_operations")
    .update({
      metadata: campaignOperationMetadata,
      updated_at: new Date().toISOString(),
    })
    .eq("id", campaignOperation.id)
    .eq("organization_id", organizationId)
    .select("id")
    .maybeSingle();

  if (
    demandGenAdGroupOperationError ||
    !demandGenAdGroupOperationRow
  ) {
    throw new Error(
      "The Demand Gen ad group was created, but its resource name could not be recorded.",
    );
  }

  const uploadedDemandGenAssets =
    await uploadDemandGenAssets({
      refreshToken: connection.refreshToken,
      customerId,
      assets: validatedDemandGenAssets,
      googleAdsRequestFn: accountGoogleAdsRequest,
      onAssetCreated: async ({ field, resourceName }) => {
  demandGenAssetMutationStarted = true;

  demandGenAssetResourceNamesForOperation.push(
    resourceName,
  );

  demandGenAssetAssociationsForOperation.push({
    field,
    resource_name: resourceName,
  });

  campaignOperationMetadata = {
    ...campaignOperationMetadata,
    demand_gen_asset_resource_names: [
      ...demandGenAssetResourceNamesForOperation,
    ],
    demand_gen_asset_associations: [
      ...demandGenAssetAssociationsForOperation,
    ],
  };

  const {
    data: demandGenAssetOperationRow,
    error: demandGenAssetOperationError,
  } = await supabaseAdmin
    .from("google_ads_campaign_operations")
    .update({
      metadata: campaignOperationMetadata,
      updated_at: new Date().toISOString(),
    })
    .eq("id", campaignOperation.id)
    .eq("organization_id", organizationId)
    .select("id")
    .maybeSingle();

  if (
    demandGenAssetOperationError ||
    !demandGenAssetOperationRow
  ) {
    throw new Error(
      "A Demand Gen asset was created, but its resource name and field mapping could not be recorded.",
    );
  }
},
    });

  const demandGenAdOperation = {
    create: {
      adGroup: demandGenAdGroupResourceName,
      status: "PAUSED",
      ad: {
        name: `${resolvedCampaignName} Demand Gen Multi Asset Ad`,
        finalUrls: [
          validatedDemandGenAssets.finalUrl,
        ],
        demandGenMultiAssetAd: {
          businessName:
            validatedDemandGenAssets.businessName,
          headlines:
            validatedDemandGenAssets.headlines.map(
              (text) => ({ text }),
            ),
          descriptions:
            validatedDemandGenAssets.descriptions.map(
              (text) => ({ text }),
            ),
          ...(validatedDemandGenAssets.callToActionText
            ? {
                callToActionText:
                  validatedDemandGenAssets.callToActionText,
              }
            : {}),
          marketingImages:
            uploadedDemandGenAssets.marketingImages.map(
              (asset) => ({ asset }),
            ),
          squareMarketingImages:
            uploadedDemandGenAssets.squareMarketingImages.map(
              (asset) => ({ asset }),
            ),
          portraitMarketingImages:
            uploadedDemandGenAssets.portraitMarketingImages.map(
              (asset) => ({ asset }),
            ),
          tallPortraitMarketingImages:
            uploadedDemandGenAssets.tallPortraitMarketingImages.map(
              (asset) => ({ asset }),
            ),
          classicDisplayImages:
            uploadedDemandGenAssets.classicDisplayImages.map(
              (asset) => ({ asset }),
            ),
          logoImages:
            uploadedDemandGenAssets.logos.map(
              (asset) => ({ asset }),
            ),
        },
      },
    },
  };

  await accountGoogleAdsRequest(
    connection.refreshToken,
    customerId,
    "adGroupAds:mutate",
    {
      method: "POST",
      body: JSON.stringify({
        operations: [demandGenAdOperation],
      }),
    },
  );
}

    // Responsive Display — create a standard Display ad group.
    if (campaignType === "DISPLAY") {
      const displayAdGroupResponse = await accountGoogleAdsRequest<{
        results?: Array<{
          resourceName?: string;
        }>;
      }>(
        connection.refreshToken,
        customerId,
        "adGroups:mutate",
        {
          method: "POST",
          body: JSON.stringify({
            operations: [
              {
                create: {
                  name: `${resolvedCampaignName} Display Ad Group`,
                  campaign: campaignResourceName,
                  type: "DISPLAY_STANDARD",
                  status: "PAUSED",
                },
              },
            ],
          }),
        },
      );

      const displayAdGroupResourceName =
        displayAdGroupResponse?.results?.[0]?.resourceName;

      displayAdGroupResourceNameForOperation =
        displayAdGroupResourceName ?? null;

      if (!displayAdGroupResourceName) {
        throw new Error(
          "Google Ads did not return a Display ad group resource.",
        );
      }

      campaignOperationMetadata = {
        ...campaignOperationMetadata,
        display_ad_group_resource_name:
          displayAdGroupResourceNameForOperation,
      };

      const {
        data: displayAdGroupOperationRow,
        error: displayAdGroupOperationError,
      } = await supabaseAdmin
        .from("google_ads_campaign_operations")
        .update({
          metadata: campaignOperationMetadata,
          updated_at: new Date().toISOString(),
        })
        .eq("id", campaignOperation.id)
        .eq("organization_id", organizationId)
        .select("id")
        .maybeSingle();

      if (
        displayAdGroupOperationError ||
        !displayAdGroupOperationRow
      ) {
        throw new Error(
          "The Display ad group was created, but its resource name could not be recorded.",
        );
      }

      if (!validatedDisplayAdAssets) {
        throw new Error(
          "Responsive Display Ad assets were not validated.",
        );
      }

      // Upload Responsive Display assets with recovery tracking.
      const uploadedDisplayAssets = await uploadDisplayAssets({
        refreshToken: connection.refreshToken,
        customerId,
        assets: validatedDisplayAdAssets,
        googleAdsRequestFn: accountGoogleAdsRequest,
        onAssetCreated: async ({ field, resourceName }) => {
          displayAssetMutationStarted = true;

          displayAssetResourceNamesForOperation.push(
            resourceName,
          );

          displayAssetAssociationsForOperation.push({
            field,
            resource_name: resourceName,
          });

          campaignOperationMetadata = {
            ...campaignOperationMetadata,
            display_asset_resource_names: [
              ...displayAssetResourceNamesForOperation,
            ],
            display_asset_associations: [
              ...displayAssetAssociationsForOperation,
            ],
          };

          const {
            data: displayAssetOperationRow,
            error: displayAssetOperationError,
          } = await supabaseAdmin
            .from("google_ads_campaign_operations")
            .update({
              metadata: campaignOperationMetadata,
              updated_at: new Date().toISOString(),
            })
            .eq("id", campaignOperation.id)
            .eq("organization_id", organizationId)
            .select("id")
            .maybeSingle();

          if (
            displayAssetOperationError ||
            !displayAssetOperationRow
          ) {
            throw new Error(
              "A Display asset was created, but its resource name and field mapping could not be recorded.",
            );
          }
        },
      });
            // Build the Responsive Display Ad payload.
      const responsiveDisplayAd =
        buildResponsiveDisplayAd({
          uploadedAssets: uploadedDisplayAssets,
          finalUrl: validatedDisplayAdAssets.finalUrl,
        });

      // Create the Responsive Display Ad.
      const displayAdOperation = {
        create: {
          adGroup: displayAdGroupResourceName,
          status: "PAUSED",
          ad: {
            name: `${resolvedCampaignName} Responsive Display Ad`,
            ...responsiveDisplayAd,
          },
        },
      };

const displayAdResponse = await accountGoogleAdsRequest<{
  results?: Array<{
    resourceName?: string;
  }>;
}>(
  connection.refreshToken,
  customerId,
  "adGroupAds:mutate",
  {
    method: "POST",
    body: JSON.stringify({
      operations: [displayAdOperation],
    }),
  },
);

displayAdResourceNameForOperation =
  displayAdResponse?.results?.[0]?.resourceName ?? null;

if (!displayAdResourceNameForOperation) {
  throw new Error(
    "Google Ads did not return a Responsive Display Ad resource.",
  );
}

campaignOperationMetadata = {
  ...campaignOperationMetadata,
  display_ad_resource_name: displayAdResourceNameForOperation,
};

const {
  data: displayAdOperationRow,
  error: displayAdOperationError,
} = await supabaseAdmin
  .from("google_ads_campaign_operations")
  .update({
    metadata: campaignOperationMetadata,
    updated_at: new Date().toISOString(),
  })
  .eq("id", campaignOperation.id)
  .eq("organization_id", organizationId)
  .select("id")
  .maybeSingle();

if (displayAdOperationError || !displayAdOperationRow) {
  throw new Error(
    "The Responsive Display Ad was created, but its resource name could not be recorded.",
  );
}
    }

    // App Install — create one paused ad group and one App ad.
    if (campaignType === "APP") {
      const appAssets = build.app_ad_assets;

      if (
        !appAssets ||
        !Array.isArray(appAssets.headlines) ||
        !Array.isArray(appAssets.descriptions)
      ) {
        throw new Error(
          "Validated App Install ad assets are unavailable during campaign execution.",
        );
      }

      // Create the App ad group. App campaigns must omit the ad group type.
      appAdGroupMutationStarted = true;

      const appAdGroupResponse = await accountGoogleAdsRequest<{
        results?: Array<{
          resourceName?: string;
        }>;
      }>(
        connection.refreshToken,
        customerId,
        "adGroups:mutate",
        {
          method: "POST",
          body: JSON.stringify({
            operations: [
              {
                create: {
                  name: `${resolvedCampaignName} App Ad Group`,
                  campaign: campaignResourceName,
                  status: "PAUSED",
                },
              },
            ],
          }),
        },
      );

      appAdGroupResourceNameForOperation =
        appAdGroupResponse?.results?.[0]?.resourceName ?? null;

      if (!appAdGroupResourceNameForOperation) {
        throw new Error(
          "Google Ads did not return an App ad group resource.",
        );
      }

      // Persist the App ad group resource immediately.
      campaignOperationMetadata = {
        ...campaignOperationMetadata,
        app_ad_group_resource_name:
          appAdGroupResourceNameForOperation,
      };

      const {
        data: appAdGroupOperationRow,
        error: appAdGroupOperationError,
      } = await supabaseAdmin
        .from("google_ads_campaign_operations")
        .update({
          metadata: campaignOperationMetadata,
          updated_at: new Date().toISOString(),
        })
        .eq("id", campaignOperation.id)
        .eq("organization_id", organizationId)
        .select("id")
        .maybeSingle();

      if (appAdGroupOperationError || !appAdGroupOperationRow) {
        throw new Error(
          "The App ad group was created, but its resource name could not be recorded.",
        );
      }

      // Create the App ad. Do not set AdGroupAd.status.
      const appAdOperation = {
        create: {
          adGroup: appAdGroupResourceNameForOperation,
          ad: {
            name: `${resolvedCampaignName} App Install Ad`,
            appAd: {
              headlines: appAssets.headlines.map((text) => ({
                text: text.trim(),
              })),
              descriptions: appAssets.descriptions.map((text) => ({
                text: text.trim(),
              })),
            },
          },
        },
      };

      appAdMutationStarted = true;

      const appAdResponse = await accountGoogleAdsRequest<{
        results?: Array<{
          resourceName?: string;
        }>;
      }>(
        connection.refreshToken,
        customerId,
        "adGroupAds:mutate",
        {
          method: "POST",
          body: JSON.stringify({
            operations: [appAdOperation],
          }),
        },
      );

      appAdResourceNameForOperation =
        appAdResponse?.results?.[0]?.resourceName ?? null;

      if (!appAdResourceNameForOperation) {
        throw new Error(
          "Google Ads did not return an App ad resource.",
        );
      }

      // Persist the App ad resource immediately.
      campaignOperationMetadata = {
        ...campaignOperationMetadata,
        app_ad_resource_name: appAdResourceNameForOperation,
      };

      const {
        data: appAdOperationRow,
        error: appAdOperationError,
      } = await supabaseAdmin
        .from("google_ads_campaign_operations")
        .update({
          metadata: campaignOperationMetadata,
          updated_at: new Date().toISOString(),
        })
        .eq("id", campaignOperation.id)
        .eq("organization_id", organizationId)
        .select("id")
        .maybeSingle();

      if (appAdOperationError || !appAdOperationRow) {
        throw new Error(
          "The App ad was created, but its resource name could not be recorded.",
        );
      }
    }

    const externalCampaignId =
      campaignResourceName.split("/").pop();

    if (!externalCampaignId) {
      throw new Error(
        "Google Ads returned an invalid campaign resource.",
      );
    }

    const { data: savedCampaign, error: saveError } =
      await supabaseAdmin
        .from("ad_manager_campaigns")
        .insert({
          ad_account_id: adAccount.id,
          external_campaign_id:
            externalCampaignId,
          created_via: "adcampin",
          name: resolvedCampaignName,
          campaign_type: campaignType,
          status: "PAUSED",
          objective: String(
            build.objective ?? "",
          ),
          bidding_strategy: String(
            build.bidding_strategy ?? "",
          ),
            daily_budget: dailyBudget,
            start_date: startDate,
            end_date: endDate,
            raw_data: {
              source: "adcampin_create_campaign",
              plan,
              build,
              no_end_date: noEndDate,
              campaign_duration_days: campaignDurationDays,
              google_ads_campaign_resource:
                campaignResourceName,
              google_ads_budget_resource:
                budgetResourceName,
          google_ads_search_ad_group_resource:
            adGroupResourceNameForOperation,

          ...(campaignType === "DEMAND_GEN"
            ? {
                google_ads_demand_gen_ad_group_resource:
                  demandGenAdGroupResourceNameForOperation,
                google_ads_demand_gen_asset_resource_names: [
                  ...demandGenAssetResourceNamesForOperation,
                ],
                google_ads_demand_gen_asset_associations: [
                  ...demandGenAssetAssociationsForOperation,
                ],
              }
            : {}),
          ...(campaignType === "DISPLAY"
            ? {
                google_ads_display_ad_group_resource:
                  displayAdGroupResourceNameForOperation,
                google_ads_display_ad_resource_name:
                  displayAdResourceNameForOperation,
                google_ads_display_asset_resource_names: [
                  ...displayAssetResourceNamesForOperation,
                ],
                google_ads_display_asset_associations: [
                  ...displayAssetAssociationsForOperation,
                ],
              }
            : {}),
          ...(campaignType === "APP"
            ? {
                google_ads_app_ad_group_resource:
                  appAdGroupResourceNameForOperation,
                google_ads_app_ad_resource_name:
                  appAdResourceNameForOperation,
              }
            : {}),
          },
        })
        .select(
          "id, external_campaign_id, name, campaign_type, status, daily_budget",
        )
        .single();



    if (saveError) {
      const message =
        `Campaign was created in Google Ads but could not be saved in AdCampin: ${saveError.message}`;

      const {
        data: operationUpdateRow,
        error: operationUpdateError,
      } = await supabaseAdmin
        .from("google_ads_campaign_operations")
        .update({
          status: "needs_reconciliation",
          budget_resource_name: budgetResourceName,
          campaign_resource_name: campaignResourceName,
          metadata: {
            ...campaignOperationMetadata,
            ...(pmaxAssetResourceNamesForOperation.length > 0
              ? {
                  pmax_asset_resource_names: [
                    ...pmaxAssetResourceNamesForOperation,
                  ],
                }
              : {}),
            ...(pmaxAssetGroupResourceNameForOperation !== null
              ? {
                  pmax_asset_group_resource_name:
                    pmaxAssetGroupResourceNameForOperation,
                }
              : {}),
            ...(demandGenAssetResourceNamesForOperation.length > 0
              ? {
                  demand_gen_asset_resource_names: [
                    ...demandGenAssetResourceNamesForOperation,
                  ],
                }
              : {}),
            ...(demandGenAssetAssociationsForOperation.length > 0
              ? {
                  demand_gen_asset_associations: [
                    ...demandGenAssetAssociationsForOperation,
                  ],
                }
              : {}),
            ...(demandGenAdGroupResourceNameForOperation !== null
              ? {
                  demand_gen_ad_group_resource_name:
                    demandGenAdGroupResourceNameForOperation,
                }
              : {}),
            ...(campaignType === "DISPLAY"
              ? {
                  google_ads_display_ad_group_resource:
                    displayAdGroupResourceNameForOperation,
                  google_ads_display_ad_resource_name:
                    displayAdResourceNameForOperation,
                  google_ads_display_asset_resource_names: [
                    ...displayAssetResourceNamesForOperation,
                  ],
                  google_ads_display_asset_associations: [
                    ...displayAssetAssociationsForOperation,
                  ],
                }
              : {}),
            ...(appAdGroupResourceNameForOperation !== null
              ? {
                  app_ad_group_resource_name:
                    appAdGroupResourceNameForOperation,
                }
              : {}),
            ...(appAdResourceNameForOperation !== null
              ? {
                  app_ad_resource_name:
                    appAdResourceNameForOperation,
                }
              : {}),
          },
          reconciliation_required: true,
          error_message: message,
          updated_at: new Date().toISOString(),
        })
        .eq("id", campaignOperation.id)
        .eq("organization_id", organizationId)
        .select("id")
        .maybeSingle();

      if (operationUpdateError || !operationUpdateRow) {
        console.error("Could not record campaign save reconciliation:", {
          operationId: campaignOperation.id,
          campaignResourceName,
          budgetResourceName,
          error: operationUpdateError ?? {
            message: "Reconciliation update matched no rows.",
          },
        });
      }

      return NextResponse.json(
        {
          success: false,
          code: "CAMPAIGN_SAVE_REQUIRES_RECONCILIATION",
          error: message,
          operation_id: campaignOperation.id,
          campaign_resource_name: campaignResourceName,
          budget_resource_name: budgetResourceName,
          reconciliation_required: true,
        },
        { status: 500 },
      );
    }

    const {
      data: completionRow,
      error: completionError,
    } = await supabaseAdmin
      .from("google_ads_campaign_operations")
        .update({
          status: "completed",
          budget_resource_name: budgetResourceName,
          campaign_resource_name: campaignResourceName,
          metadata: campaignOperationMetadata,
          reconciliation_required: false,
          error_message: null,
          completed_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
      .eq("id", campaignOperation.id)
      .eq("organization_id", organizationId)
      .select("id")
      .maybeSingle();

    if (completionError || !completionRow) {
      console.error(
        "Campaign was created but operation completion could not be recorded:",
        {
          operationId: campaignOperation.id,
          campaignResourceName,
          budgetResourceName,
            error: completionError ?? {
            message: "Operation update matched no rows.",
          },
        },
      );

      const {
        data: completionReconciliationRow,
        error: completionReconciliationError,
      } = await supabaseAdmin
        .from("google_ads_campaign_operations")
        .update({
          status: "needs_reconciliation",
          budget_resource_name: budgetResourceName,
          campaign_resource_name: campaignResourceName,
          metadata: {
            ...campaignOperationMetadata,
            ...(pmaxAssetResourceNamesForOperation.length > 0
              ? {
                  pmax_asset_resource_names: [
                    ...pmaxAssetResourceNamesForOperation,
                  ],
                }
              : {}),
            ...(pmaxAssetGroupResourceNameForOperation !== null
              ? {
                  pmax_asset_group_resource_name:
                    pmaxAssetGroupResourceNameForOperation,
                }
              : {}),
            ...(demandGenAssetResourceNamesForOperation.length > 0
              ? {
                  demand_gen_asset_resource_names: [
                    ...demandGenAssetResourceNamesForOperation,
                  ],
                }
              : {}),
            ...(demandGenAssetAssociationsForOperation.length > 0
              ? {
                  demand_gen_asset_associations: [
                    ...demandGenAssetAssociationsForOperation,
                  ],
                }
              : {}),
            ...(demandGenAdGroupResourceNameForOperation !== null
              ? {
                  demand_gen_ad_group_resource_name:
                    demandGenAdGroupResourceNameForOperation,
                }
              : {}),
            ...(campaignType === "DISPLAY"
              ? {
                  google_ads_display_ad_group_resource:
                    displayAdGroupResourceNameForOperation,
                  google_ads_display_ad_resource_name:
                    displayAdResourceNameForOperation,
                  google_ads_display_asset_resource_names: [
                    ...displayAssetResourceNamesForOperation,
                  ],
                  google_ads_display_asset_associations: [
                    ...displayAssetAssociationsForOperation,
                  ],
                }
              : {}),
            ...(campaignType === "APP"
              ? {
                  ...(appAdGroupResourceNameForOperation !== null
                    ? {
                        app_ad_group_resource_name:
                          appAdGroupResourceNameForOperation,
                      }
                    : {}),
                  ...(appAdResourceNameForOperation !== null
                    ? {
                        app_ad_resource_name:
                          appAdResourceNameForOperation,
                      }
                    : {}),
                }
              : {}),
          },
          reconciliation_required: true,
          error_message:
            "The campaign was created and saved, but the final operation status could not be recorded.",
          updated_at: new Date().toISOString(),
        })
        .eq("id", campaignOperation.id)
        .eq("organization_id", organizationId)
        .select("id")
        .maybeSingle();

      if (completionReconciliationError || !completionReconciliationRow) {
        console.error(
          "Could not mark campaign completion for reconciliation:",
          {
            operationId: campaignOperation.id,
            campaignResourceName,
            budgetResourceName,
            error: completionReconciliationError ?? {
              message: "Reconciliation update matched no rows.",
            },
          },
        );
      }

      return NextResponse.json(
        {
          success: false,
          code: "CAMPAIGN_COMPLETION_REQUIRES_RECONCILIATION",
          error:
            "The campaign was created and saved, but AdCampin could not confirm the final operation status. Check the campaign before retrying.",
          operation_id: campaignOperation.id,
          campaign_resource_name: campaignResourceName,
          budget_resource_name: budgetResourceName,
          reconciliation_required: true,
        },
        { status: 500 },
      );
    }

    return NextResponse.json({

      success: true,

      campaign: savedCampaign,

      google_ads: {
        customer_id: customerId,
        campaign_resource_name:
          campaignResourceName,
        budget_resource_name:
          budgetResourceName,

        ...(adGroupResourceNameForOperation
          ? {
              search_ad_group_resource_name:
                adGroupResourceNameForOperation,
            }
          : {}),

        status: "PAUSED",
      },

      pmax_sitelinks: pmaxSitelinkResult,

    });

  } catch (error) {
    const googleError = error as Error & {
      googleAdsErrors?: Array<{
        errorCode?: Record<string, unknown> | null;
        message?: string | null;
        trigger?: unknown;
        location?: unknown;
        details?: unknown;
      }>;
      requestId?: string | null;
      status?: number;
    };

const budgetError = googleError.googleAdsErrors?.find(
  (item) =>
    item?.errorCode?.campaignBudgetError ===
    "BUDGET_BELOW_PER_DAY_MINIMUM",
);

const insufficientFundsError = googleError.googleAdsErrors?.some((item) => {
  const errorCodes = Object.values(item?.errorCode ?? {});

  const hasInsufficientFundsCode = errorCodes.some(
    (code) =>
      typeof code === "string" &&
      /NOT_ENOUGH_ADVERTISER_BUDGET|INSUFFICIENT_FUNDS|NOT_ENOUGH_FUNDS|INSUFFICIENT_BUDGET/i.test(
        code,
      ),
  );

  const errorText = item?.message ?? "";

  const hasInsufficientFundsMessage =
    /insufficient.*(funds|balance)|not enough.*(funds|balance)|inadequate.*(funds|balance)/i.test(
      errorText,
    );

  return hasInsufficientFundsCode || hasInsufficientFundsMessage;
});

const confirmedGoogleRejection =
  typeof googleError.status === "number" &&
  googleError.status >= 400 &&
  googleError.status < 500 &&
  googleError.status !== 429;

    const budgetDetails = budgetError?.details as
      | {
          budgetPerDayMinimumErrorDetails?: {
            minimumBudgetAmountMicros?: string | number;
          };
          budget_per_day_minimum_error_details?: {
            minimum_budget_amount_micros?: string | number;
          };
          minimumBudgetAmountMicros?: string | number;
          minimum_budget_amount_micros?: string | number;
        }
      | null
      | undefined;

    const minimumMicros = Number(
      budgetDetails?.budgetPerDayMinimumErrorDetails
        ?.minimumBudgetAmountMicros ??
        budgetDetails?.budget_per_day_minimum_error_details
          ?.minimum_budget_amount_micros ??
        budgetDetails?.minimumBudgetAmountMicros ??
        budgetDetails?.minimum_budget_amount_micros ??
        NaN,
    );

    const minimumDailyBudget = Number.isFinite(minimumMicros)
      ? minimumMicros / 1_000_000
      : null;

    const mutationStarted =
      budgetMutationStarted ||
      campaignMutationStarted ||
      pmaxAssetMutationStarted ||
      pmaxAssetResourceNamesForOperation.length > 0 ||
      pmaxAssetGroupResourceNameForOperation !== null ||
      demandGenAssetMutationStarted ||
      demandGenAssetResourceNamesForOperation.length > 0 ||
      demandGenAdGroupResourceNameForOperation !== null ||
      displayAssetMutationStarted ||
      displayAssetResourceNamesForOperation.length > 0 ||
      displayAdGroupResourceNameForOperation !== null ||
      displayAdResourceNameForOperation !== null ||
      appAdGroupMutationStarted ||
      appAdMutationStarted ||
      appAdGroupResourceNameForOperation !== null ||
      appAdResourceNameForOperation !== null;

    const hasCreatedPmaxResources =
      pmaxAssetResourceNamesForOperation.length > 0 ||
      pmaxAssetGroupResourceNameForOperation !== null ||
      (campaignOperationMetadata.campaign_type === "PERFORMANCE_MAX" &&
        campaignResourceNameForOperation !== null);

    const hasCreatedDemandGenResources =
      demandGenAssetResourceNamesForOperation.length > 0 ||
      demandGenAdGroupResourceNameForOperation !== null ||
      (campaignOperationMetadata.campaign_type === "DEMAND_GEN" &&
        campaignResourceNameForOperation !== null);

    const hasCreatedDisplayResources =
      displayAssetResourceNamesForOperation.length > 0 ||
      displayAssetAssociationsForOperation.length > 0 ||
      displayAdGroupResourceNameForOperation !== null ||
      displayAdResourceNameForOperation !== null ||
      (campaignOperationMetadata.campaign_type === "DISPLAY" &&
        campaignResourceNameForOperation !== null);

    const hasCreatedAppResources =
      campaignOperationMetadata.campaign_type === "APP" &&
      (budgetResourceNameForOperation !== null ||
        appAdGroupResourceNameForOperation !== null ||
        appAdResourceNameForOperation !== null ||
        campaignResourceNameForOperation !== null);

    const requiresReconciliation =
      mutationStarted &&
      (!confirmedGoogleRejection ||
        hasCreatedPmaxResources ||
        hasCreatedDemandGenResources ||
        hasCreatedDisplayResources ||
        hasCreatedAppResources);

    if (campaignOperationId && operationOrganizationId) {

      const operationStatus = requiresReconciliation
        ? "needs_reconciliation"
        : "failed";

      const errorMessage =
        "Google Ads campaign creation failed. Check the operation status for details.";

      try {
        const { error: trackingError } = await supabaseAdmin
          .from("google_ads_campaign_operations")
          .update({
            status: operationStatus,
            budget_resource_name: budgetResourceNameForOperation,
            campaign_resource_name: campaignResourceNameForOperation,
            google_ads_request_id: googleError.requestId ?? null,
            google_ads_http_status:
              typeof googleError.status === "number"
                ? googleError.status
                : null,
            error_message: errorMessage,
            reconciliation_required: requiresReconciliation,
            metadata: {
              ...campaignOperationMetadata,
              ...(typeof adGroupResourceNameForOperation === "string"
                ? {
                    search_ad_group_resource_name:
                      adGroupResourceNameForOperation,
                  }
                : {}),
              ...(pmaxAssetResourceNamesForOperation.length > 0
                ? {
                    pmax_asset_resource_names: [
                      ...pmaxAssetResourceNamesForOperation,
                    ],
                  }
                : {}),
              ...(pmaxAssetAssociationsForOperation.length > 0
                ? {
                    pmax_asset_associations: [
                      ...pmaxAssetAssociationsForOperation,
                    ],
                  }
                : {}),
              ...(pmaxAssetMutationStarted
                ? {
                    pmax_asset_upload_complete:
                      campaignOperationMetadata.pmax_asset_upload_complete === true,
                  }
                : {}),
              ...(pmaxAssetGroupResourceNameForOperation !== null
                ? {
                    pmax_asset_group_resource_name:
                      pmaxAssetGroupResourceNameForOperation,
                  }
                : {}),

                ...(demandGenAdGroupResourceNameForOperation !== null
                ? {
                    demand_gen_ad_group_resource_name:
                      demandGenAdGroupResourceNameForOperation,
                  }
                : {}),
              ...(demandGenAssetResourceNamesForOperation.length > 0
                ? {
                    demand_gen_asset_resource_names: [
                      ...demandGenAssetResourceNamesForOperation,
                    ],
                  }
                : {}),
              ...(demandGenAssetAssociationsForOperation.length > 0
                ? {
                    demand_gen_asset_associations: [
                      ...demandGenAssetAssociationsForOperation,
                    ],
                  }
                : {}),
              ...(displayAdGroupResourceNameForOperation !== null
                ? {
                    google_ads_display_ad_group_resource:
                      displayAdGroupResourceNameForOperation,
                  }
                : {}),
              ...(displayAdResourceNameForOperation !== null
                ? {
                    google_ads_display_ad_resource_name:
                      displayAdResourceNameForOperation,
                  }
                : {}),
              ...(displayAssetResourceNamesForOperation.length > 0
                ? {
                    google_ads_display_asset_resource_names: [
                      ...displayAssetResourceNamesForOperation,
                    ],
                  }
                : {}),
              ...(displayAssetAssociationsForOperation.length > 0
                ? {
                    google_ads_display_asset_associations: [
                      ...displayAssetAssociationsForOperation,
                    ],
                  }
                : {}),
              ...(appAdGroupResourceNameForOperation !== null
                ? {
                    app_ad_group_resource_name:
                      appAdGroupResourceNameForOperation,
                  }
                : {}),
              ...(appAdResourceNameForOperation !== null
                ? {
                    app_ad_resource_name:
                      appAdResourceNameForOperation,
                  }
                : {}),
            },
            updated_at: new Date().toISOString(),
          })
          .eq("id", campaignOperationId)
          .eq("organization_id", operationOrganizationId);

        if (trackingError) {
          console.error(
            "Could not update failed campaign operation:",
            {
              operationId: campaignOperationId,
              operationStatus,
              trackingError,
            },
          );
        }
      } catch (trackingException) {
        console.error(
          "Unexpected exception while updating failed campaign operation:",
          {
            operationId: campaignOperationId,
            operationStatus,
            trackingException,
          },
        );
      }
    }

    if (budgetError) {
      console.error("Google Ads minimum budget error:", {
        httpStatus: googleError.status ?? null,
        requestId: googleError.requestId ?? null,
        minimumDailyBudget,
      });

      return NextResponse.json(
        {
          success: false,
          code: "BUDGET_BELOW_GOOGLE_MINIMUM",
          error:
            "Your daily budget is too low for this campaign type.",
          userMessage:
            "Google Ads requires a higher minimum daily budget for this campaign type. Increase your daily budget and try again.",
          minimumDailyBudget,
          currency: "INR",
        },
        { status: 400 },
      );
    }

    console.error(
      "[create-campaign] Unexpected error before reconciliation response:",
      {
        httpStatus: googleError.status ?? null,
        requestId: googleError.requestId ?? null,
        campaignOperationId,
      },
    );

    console.error("Google Ads campaign creation failed:", {
      httpStatus: googleError.status ?? null,
      requestId: googleError.requestId ?? null,
      campaignOperationId,
      budgetMutationStarted,
      campaignMutationStarted,
    });

    return NextResponse.json(
      {
        success: false,
        code: campaignOperationId
          ? requiresReconciliation
            ? "CAMPAIGN_REQUIRES_RECONCILIATION"
            : "CAMPAIGN_CREATION_FAILED"
          : "CAMPAIGN_CREATION_FAILED",
        error:
          "Google Ads campaign creation failed. Check the operation status for details.",
        ...(insufficientFundsError
          ? {
              userMessage:
                "Insufficient Google Ads balance. Add funds to your account and try again.",
            }
          : {}),
        ...(campaignOperationId
          ? {
              operation_id: campaignOperationId,
              reconciliation_required: requiresReconciliation,
              budget_resource_name: budgetResourceNameForOperation,
              campaign_resource_name:
                campaignResourceNameForOperation,
            }
          : {}),
      },
      { status: 500 },
    );
  }
}
