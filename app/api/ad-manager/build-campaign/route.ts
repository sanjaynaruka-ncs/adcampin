import { NextResponse } from "next/server";
import OpenAI from "openai";
import { getSupabaseServerClient } from "../../../../lib/supabase-server";
import { getBusinessProfileCompletion } from "../../../../lib/ad-manager/business-profile-completion";
import { validateSearchAdAssets } from "../../../../lib/ad-manager/google/search-ad-assets";
import { validateDemandGenAssets } from "../../../../lib/ad-manager/google/demand-gen-assets";
import { validateDisplayAssets } from "../../../../lib/ad-manager/google/display-assets";
import { evaluateAppInstallBuild } from "../../../../lib/ad-manager/google/app-install-assets";
import { normalizeBiddingStrategy } from "../../../../lib/ad-manager/google/bidding-strategy-normalizer";
import { buildValidatedBiddingConfiguration } from "../../../../lib/ad-manager/google/bidding-configuration";
import {
  reserveCredits,
  commitCredits,
  refundCredits,
  CREDIT_COST,
} from "../../../../lib/credits";
import { logAIUsage } from "../../../../lib/ai-usage";

import {
  validatePerformanceMaxAssets,
  validatePerformanceMaxImageMetadata,
  selectPerformanceMaxMarketingImages,
  type PerformanceMaxAssets,
  type PerformanceMaxImageKind,
} from "../../../../lib/ad-manager/google/performance-max-assets";

type AppPlatform = "android" | "ios";

type ValidatedAppStore = {
  platform: AppPlatform;
  appStore: "GOOGLE_APP_STORE" | "APPLE_APP_STORE";
  appId: string;
  normalizedUrl: string;
};

function parseAppStoreUrl(
  value: string,
  platform: AppPlatform,
): ValidatedAppStore | null {
  try {
    const url = new URL(value.trim());

    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password
    ) {
      return null;
    }

    if (
      platform === "android" &&
      url.hostname === "play.google.com" &&
      url.pathname === "/store/apps/details"
    ) {
      const appId = url.searchParams.get("id") || "";

      if (
        !/^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z][A-Za-z0-9_]*)+$/.test(
          appId,
        )
      ) {
        return null;
      }

      return {
        platform,
        appStore: "GOOGLE_APP_STORE",
        appId,
        normalizedUrl:
          `https://play.google.com/store/apps/details?id=${appId}`,
      };
    }

    if (
      platform === "ios" &&
      url.hostname === "apps.apple.com"
    ) {
      const match = url.pathname.match(
        /^\/[a-z]{2}(?:-[a-z]{2})?\/app\/[^/]+\/id(\d+)\/?$/i,
      );

      if (!match) {
        return null;
      }

      const appId = match[1];

      return {
        platform,
        appStore: "APPLE_APP_STORE",
        appId,
        normalizedUrl: url.href,
      };
    }

    return null;
  } catch {
    return null;
  }
}

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

const campaignBuildSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    campaign_name: { type: "string" },
    campaign_type: { type: "string" },
    objective: { type: "string" },
    bidding_strategy: { type: "string" },
    daily_budget: { type: "number" },
    target_location: { type: "string" },
    targeting_strategy: { type: "string" },
    campaign_duration_days: { type: "number" },
    google_ads_end_date: { type: "string" },
    auto_pause_enabled: { type: "boolean" },
    devices: {
      type: "array",
      items: { type: "string" },
    },
    networks: {
      type: "array",
      items: { type: "string" },
    },
    keyword_strategy: { type: "string" },
    search_ad_assets: {
      type: "object",
      additionalProperties: false,
      properties: {
        finalUrl: { type: "string" },
        headlines: {
          type: "array",
          minItems: 10,
          maxItems: 15,
          items: {
            type: "string",
            minLength: 1,
            maxLength: 30,
          },
        },
        descriptions: {
          type: "array",
          items: { type: "string" },
        },
        keywords: {
          type: "array",
          items: {
            type: "object",
            additionalProperties: false,
            properties: {
              text: { type: "string" },
              matchType: {
                type: "string",
                enum: ["EXACT", "PHRASE", "BROAD"],
              },
            },
            required: ["text", "matchType"],
          },
        },
      },
      required: ["finalUrl", "headlines", "descriptions", "keywords"],
    },
    performance_max_assets: {
      type: "object",
      additionalProperties: false,
      properties: {
        business_name: { type: "string" },
        final_url: { type: "string" },
        headlines: {
          type: "array",
          minItems: 10,
          maxItems: 15,
          items: {
            type: "string",
            minLength: 1,
            maxLength: 30,
          },
        },
        long_headlines: {
          type: "array",
          minItems: 5,
          maxItems: 5,
          items: {
            type: "string",
            minLength: 1,
            maxLength: 90,
          },
        },
        descriptions: {
          type: "array",
          minItems: 5,
          maxItems: 5,
          items: {
            type: "string",
            minLength: 1,
            maxLength: 90,
          },
        },
        search_themes: {
          type: "array",
          items: {
            type: "string",
            maxLength: 80,
          },
        },
      },
    required: [
      "business_name",
      "final_url",
      "headlines",
      "long_headlines",
      "descriptions",
      "search_themes",
    ],
  },
  demand_gen_assets: {
    type: "object",
    additionalProperties: false,
    properties: {
      business_name: { type: "string" },
      final_url: { type: "string" },
      headlines: {
        type: "array",
        maxItems: 5,
        items: {
          type: "string",
          minLength: 1,
          maxLength: 30,
        },
      },
      descriptions: {
        type: "array",
        maxItems: 5,
        items: {
          type: "string",
          minLength: 1,
          maxLength: 90,
        },
      },
      call_to_action_text: { type: "string" },
      marketing_image_urls: {
        type: "array",
        items: { type: "string" },
      },
      square_marketing_image_urls: {
        type: "array",
        items: { type: "string" },
      },
      portrait_marketing_image_urls: {
        type: "array",
        items: { type: "string" },
      },
      tall_portrait_marketing_image_urls: {
        type: "array",
        items: { type: "string" },
      },
      classic_display_image_urls: {
        type: "array",
        items: { type: "string" },
      },
      logo_urls: {
        type: "array",
        items: { type: "string" },
      },
    },
    required: [
      "business_name",
      "final_url",
      "headlines",
      "descriptions",
      "call_to_action_text",
      "marketing_image_urls",
      "square_marketing_image_urls",
      "portrait_marketing_image_urls",
      "tall_portrait_marketing_image_urls",
      "classic_display_image_urls",
      "logo_urls",
    ],
  },

      display_ad_assets: {
      type: "object",
      additionalProperties: false,
      properties: {
        business_name: { type: "string" },
        final_url: { type: "string" },
        headlines: {
          type: "array",
          maxItems: 5,
          items: {
            type: "string",
            minLength: 1,
            maxLength: 30,
          },
        },
        long_headline: {
          type: "string",
          minLength: 1,
          maxLength: 90,
        },
        descriptions: {
          type: "array",
          maxItems: 5,
          items: {
            type: "string",
            minLength: 1,
            maxLength: 90,
          },
        },
        marketing_image_urls: {
          type: "array",
          items: { type: "string" },
        },
        square_marketing_image_urls: {
          type: "array",
          items: { type: "string" },
        },
        logo_urls: {
          type: "array",
          items: { type: "string" },
        },
      },
      required: [
        "business_name",
        "final_url",
        "headlines",
        "long_headline",
        "descriptions",
        "marketing_image_urls",
        "square_marketing_image_urls",
        "logo_urls",
      ],
    },
    app_ad_assets: {
      type: "object",
      additionalProperties: false,
      properties: {
        headlines: {
          type: "array",
          minItems: 0,
          maxItems: 5,
          items: {
            type: "string",
            minLength: 1,
            maxLength: 30,
          },
        },
        descriptions: {
          type: "array",
          minItems: 0,
          maxItems: 5,
          items: {
            type: "string",
            minLength: 1,
            maxLength: 90,
          },
        },
      },
      required: ["headlines", "descriptions"],
    },
    required_assets: {
      type: "array",
      items: { type: "string" },
    },
    recommended_assets: {
      type: "array",
      items: { type: "string" },
    },
    setup_steps: {
      type: "array",
      items: { type: "string" },
    },
    warnings: {
      type: "array",
      items: { type: "string" },
    },
    ready_for_review: { type: "boolean" },
  },
  required: [
    "campaign_name",
    "campaign_type",
    "objective",
    "bidding_strategy",
    "daily_budget",
    "target_location",
    "targeting_strategy",
    "devices",
    "networks",
    "keyword_strategy",
    "search_ad_assets",
    "performance_max_assets",
    "demand_gen_assets",
    "display_ad_assets",
    "app_ad_assets",
    "required_assets",
    "recommended_assets",
    "setup_steps",
    "warnings",
    "ready_for_review",
    "campaign_duration_days",
    "google_ads_end_date",
    "auto_pause_enabled",
  ],
};

export async function POST(request: Request) {
  let reservationId: string | null = null;
  let reservationUserId: string | null = null;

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

        reservationUserId = user.id;
        const {
      data: businessProfile,
      error: businessProfileError,
    } = await supabase
      .from("business_profiles")
      .select(
        [
          "business_name",
          "business_type",
          "industry",
          "business_description",
          "product_service_details",
          "unique_selling_point",
          "business_email",
          "business_phone",
          "website",
          "business_address",
          "city",
          "country",
          "logo_url",
          "gstin",
          "gstin_status",
          "google_business_profile_url",
          "app_android_url",
          "app_ios_url",
          "target_customer_description",
          "target_customer_locations",
          "target_customer_age_ranges",
          "target_customer_languages",
          "target_customer_interests",
          "target_customer_demographics",
          "business_video_url",
          "pmax_creative_assets",
          "profile_completion_status",
        ].join(", "),
      )
      .eq("user_id", user.id)
      .maybeSingle();

    if (businessProfileError) {
      console.error(
        "Campaign build business profile check failed:",
        businessProfileError,
      );

      return NextResponse.json(
        {
          success: false,
          error: "Unable to verify your business profile. Please try again.",
        },
        { status: 500 },
      );
    }

    if (!process.env.OPENAI_API_KEY) {
      return NextResponse.json(
        {
          success: false,
          error: "OpenAI API key is not configured.",
        },
        { status: 500 },
      );
    }

    const body = await request.json();
    const plan = body?.plan;
    const youtubeUrl = String(body?.youtubeUrl ?? "").trim();
    const campaignName = String(body?.campaignName ?? "").trim();
    const destinationUrl = String(
      body?.destinationUrl ?? body?.videoDestinationUrl ?? "",
    ).trim();
    const appPlatform = String(
      body?.appPlatform ?? "",
    ).trim().toLowerCase();
    const appStoreUrl = String(
      body?.appStoreUrl ?? "",
    ).trim();

    let validatedAppStore: ValidatedAppStore | null = null;

    const campaignDurationDays = Number(
      body?.campaignDurationDays,
    );
    const noEndDate = body?.noEndDate === true;
    const selectedPortraitPaths: Set<string> | null = Array.isArray(
      body?.selectedPortraitPaths,
    )
      ? new Set<string>(
          body.selectedPortraitPaths.filter(
            (path: unknown): path is string => typeof path === "string",
          ),
        )
      : null;

          const selectedDisplayLandscapePaths: Set<string> | null =
      Array.isArray(body?.selectedDisplayLandscapePaths)
        ? new Set<string>(
            body.selectedDisplayLandscapePaths.filter(
              (path: unknown): path is string => typeof path === "string",
            ),
          )
        : null;

    const selectedDisplaySquarePaths: Set<string> | null =
      Array.isArray(body?.selectedDisplaySquarePaths)
        ? new Set<string>(
            body.selectedDisplaySquarePaths.filter(
              (path: unknown): path is string => typeof path === "string",
            ),
          )
        : null;

    const selectedDisplayLogoPaths: Set<string> | null =
      Array.isArray(body?.selectedDisplayLogoPaths)
        ? new Set<string>(
            body.selectedDisplayLogoPaths.filter(
              (path: unknown): path is string => typeof path === "string",
            ),
          )
        : null;

    if (youtubeUrl) {
      let parsedYoutubeUrl: URL;

      try {
        parsedYoutubeUrl = new URL(youtubeUrl);
      } catch {
        return NextResponse.json(
          {
            success: false,
            code: "INVALID_YOUTUBE_URL",
            error: "Enter a valid YouTube video URL.",
          },
          { status: 400 },
        );
      }

      const isYoutubeHost =
        parsedYoutubeUrl.hostname === "youtube.com" ||
        parsedYoutubeUrl.hostname.endsWith(".youtube.com") ||
        parsedYoutubeUrl.hostname === "youtu.be" ||
        parsedYoutubeUrl.hostname.endsWith(".youtu.be");

      if (
        !isYoutubeHost ||
        !["https:", "http:"].includes(parsedYoutubeUrl.protocol)
      ) {
        return NextResponse.json(
          {
            success: false,
            code: "INVALID_YOUTUBE_URL",
            error: "Enter a valid YouTube video URL.",
          },
          { status: 400 },
        );
      }
    }


    if (
      !Number.isFinite(campaignDurationDays) ||
      (noEndDate
        ? campaignDurationDays !== 0
        : campaignDurationDays < 30)
    ) {
      return NextResponse.json(
        {
          success: false,
          error: noEndDate
            ? "Invalid open-ended campaign duration."
            : "Campaign duration must be at least 30 days.",
        },
        { status: 400 },
      );
    }

    if (!plan || typeof plan !== "object") {
      return NextResponse.json(
        {
          success: false,
          error: "Approved campaign plan is required.",
        },
        { status: 400 },
      );
    }

    const requestedType = String(
      plan.recommended_campaign_type ?? "",
    ).trim().toLowerCase();

    const isAppCampaign =
      requestedType === "app" ||
      requestedType === "app promotion";

    const conversionTrackingChoice = String(
      plan.conversion_tracking_choice ?? "",
    ).trim().toLowerCase();

    if (
      !isAppCampaign &&
      conversionTrackingChoice !== "yes" &&
      conversionTrackingChoice !== "no"
    ) {
      return NextResponse.json(
        {
          success: false,
          code: "CONVERSION_TRACKING_CHOICE_REQUIRED",
          error: "The approved campaign plan must include a valid conversion-tracking choice.",
        },
        { status: 400 },
      );
    }

    const dailyBudget = Number(plan.daily_budget);

    if (!Number.isFinite(dailyBudget) || dailyBudget < 100) {
      return NextResponse.json(
        {
          success: false,
          error: "Campaign daily budget must be at least ₹100.",
        },
        { status: 400 },
      );
    }

    const supportedBuildTypes = [
      "search",
      "performance max",
      "performance_max",
      "pmax",
      "demand gen",
      "demand_gen",
      "display",
      "banner ads",
      "banner_ads",
      "shopping",
      "product ads",
      "app",
      "app promotion",
    ];

    if (!supportedBuildTypes.includes(requestedType)) {
      return NextResponse.json(
        {
          success: false,
          code: "UNSUPPORTED_CAMPAIGN_TYPE",
          error: "The selected campaign type is not supported by the campaign builder.",
        },
        { status: 400 },
      );
    }

const isTraditionalVideoViews =
  requestedType.includes("youtube video views") ||
  requestedType.includes("video views") ||
  requestedType === "video";

if (isAppCampaign) {
  if (appPlatform !== "android" && appPlatform !== "ios") {
    return NextResponse.json(
      {
        success: false,
        code: "INVALID_APP_PLATFORM",
        error: "Select a valid Android or iOS app platform.",
      },
      { status: 400 },
    );
  }

  const selectedPlatform = appPlatform as AppPlatform;

  const submittedStore = parseAppStoreUrl(
    appStoreUrl,
    selectedPlatform,
  );

  const appProfile =
    businessProfile as unknown as CampaignAudienceProfile | null;

  const profileStoreUrl =
    selectedPlatform === "android"
      ? String(appProfile?.app_android_url ?? "").trim()
      : String(appProfile?.app_ios_url ?? "").trim();

  const savedStore = parseAppStoreUrl(
    profileStoreUrl,
    selectedPlatform,
  );

  if (!submittedStore || !savedStore) {
    return NextResponse.json(
      {
        success: false,
        code: "APP_STORE_URL_INVALID",
        error:
          "The selected app must have a valid store listing URL saved in your Business Profile.",
      },
      { status: 400 },
    );
  }

  if (
    submittedStore.appStore !== savedStore.appStore ||
    submittedStore.appId !== savedStore.appId
  ) {
    return NextResponse.json(
      {
        success: false,
        code: "APP_STORE_PROFILE_MISMATCH",
        error:
          "The selected app listing does not match the app URL saved in your Business Profile.",
      },
      { status: 400 },
    );
  }

  validatedAppStore = submittedStore;
} else {
  const profileCheck = getBusinessProfileCompletion(
    businessProfile as Parameters<
      typeof getBusinessProfileCompletion
    >[0],
  );

  console.log("[CAMPAIGN PROFILE CHECK]", {
    complete: profileCheck.isComplete,
    completedItems: profileCheck.completedItems,
    totalItems: profileCheck.totalItems,
    missing: profileCheck.missingKeys,
  });

  if (!profileCheck.isComplete) {
    return NextResponse.json(
      {
        success: false,
        code: "BUSINESS_PROFILE_INCOMPLETE",
        error:
          "Please complete your business profile before creating an ad campaign.",
        missingFields: profileCheck.missingKeys,
      },
      { status: 400 },
    );
  }
}

const isExplicitDemandGen =
  requestedType.includes("demand gen") ||
  requestedType.includes("demand_gen");

const isDisplayCampaign =
  requestedType === "display" ||
  requestedType === "banner ads" ||
  requestedType === "banner_ads";

const isShoppingCampaign =
  requestedType === "shopping" ||
  requestedType === "product ads";

const isSearchCampaign = requestedType.includes("search");

const isPerformanceMaxCampaign =
  requestedType.includes("performance max") ||
  requestedType.includes("performance_max") ||
  requestedType === "pmax";

    /*
     * Do not silently turn a traditional Video Views request into
     * Demand Gen. The user must choose an API-supported alternative.
     */
    if (isTraditionalVideoViews && !isExplicitDemandGen) {
      return NextResponse.json(
        {
          success: false,
          code: "VIDEO_VIEWS_API_NOT_SUPPORTED",
          error:
            "This workflow cannot create a traditional Video Views campaign through the Google Ads API.",
          userMessage:
            "Choose an explicitly supported campaign type or create this Video Views campaign directly in Google Ads.",
        },
        { status: 400 },
      );
    }

    type CampaignAudienceProfile = {
      business_name?: unknown;
      business_type?: unknown;
      industry?: unknown;
      business_description?: unknown;
      product_service_details?: unknown;
      unique_selling_point?: unknown;
      app_android_url?: unknown;
      app_ios_url?: unknown;
      target_customer_description?: unknown;
      target_customer_locations?: unknown;
      target_customer_age_ranges?: unknown;
      target_customer_languages?: unknown;
      target_customer_interests?: unknown;
      target_customer_demographics?: unknown;
    };

    const audienceProfile =
      businessProfile as unknown as CampaignAudienceProfile | null;

    const profileAudienceContext = audienceProfile
      ? {
          businessName: audienceProfile.business_name,
          businessType: audienceProfile.business_type,
          industry: audienceProfile.industry,
          businessDescription: audienceProfile.business_description,
          productsAndServices: audienceProfile.product_service_details,
          uniqueSellingPoint: audienceProfile.unique_selling_point,
          androidAppStoreUrl: audienceProfile.app_android_url,
          iosAppStoreUrl: audienceProfile.app_ios_url,
          targetCustomerDescription:
            audienceProfile.target_customer_description,
          targetCustomerLocations:
            audienceProfile.target_customer_locations,
          targetCustomerAgeRanges:
            audienceProfile.target_customer_age_ranges,
          targetCustomerLanguages:
            audienceProfile.target_customer_languages,
          targetCustomerInterests:
            audienceProfile.target_customer_interests,
          targetCustomerDemographics:
            audienceProfile.target_customer_demographics,
        }
      : null;

    const prompt = `
You are AdCampin's Google Ads campaign configuration assistant.

Convert the approved plan into a precise configuration blueprint.

RULES:
- Preserve the approved objective, budget, targeting, and campaign intent.
- Never silently replace one campaign type with another.
- Never invent locations, bid amounts, assets, or conversion settings.
- Do not claim that a campaign or advertisement has been created.
- Do not claim that device or location targeting has been applied.
- Do not claim that a campaign will automatically pause unless a
  verified execution mechanism exists.
- Include missing execution requirements in warnings.

- For Performance Max, when conversion_tracking_choice is "yes",
  do not claim that conversion tracking was not supplied, configured,
  or verified. The application performs a separate Google Ads
  conversion-readiness check before submitting this build request.
  Do not invent conversion verification results.

- Forecasts are estimates, never guarantees.

CAMPAIGN SCHEDULING:
- Keep the requested duration in campaign_duration_days.
- Google Ads end dates are not configured by this planning endpoint.
- Set google_ads_end_date to an empty string.
- Set auto_pause_enabled to false unless an automatic pause mechanism
  has actually been configured and verified.
- Do not claim the duration is enforced by this blueprint.

BIDDING:
- Never use Target CPV for Demand Gen.
- For Demand Gen, identify a supported bidding strategy only when
  it fits the approved objective and required settings are available.
- Do not invent numeric target values.
- If the selected strategy is unsupported or incomplete, add a warning.
- Do not claim that the campaign is ready for execution when required
  configuration, assets, or targeting are missing.

ASSETS:
- List the assets required for the chosen campaign type.
- Distinguish required_assets from recommended_assets.
- Include missing video, image, text, destination, audience, and
  conversion requirements when applicable.
- A setup blueprint is not a complete ad.

SEARCH RESPONSIVE SEARCH AD ASSETS:

- Populate search_ad_assets with finalUrl, headlines, descriptions,
  and keywords when the approved campaign is a Search campaign.

- Use the exact user-supplied destination URL provided below.
- Do not invent or substitute a destination URL.

- Generate 8 to 12 distinct headlines, each at most 30 characters.
- Count every character, including spaces and punctuation.
- Before returning JSON, verify every headline is 30 characters or fewer.
- Rewrite any headline that exceeds 30 characters.

- Generate 3 to 4 distinct descriptions, targeting 70 to 80 characters each.
- Every description MUST be at most 90 characters, including spaces and punctuation.
- Count every character in each description before returning JSON.
- If a description exceeds 90 characters, rewrite it concisely.
- Recount the rewritten description and repeat until it is within the limit.
- Do not add explanations or labels to the description text.
- Ensure all descriptions are distinct and non-empty.

- Generate relevant, non-empty keywords with matchType EXACT, PHRASE, or BROAD.
- Keep each keyword at most 80 characters and 10 words.
- Do not duplicate the same keyword text and match type.

- Return all assets in the exact JSON structure required by the schema.
    \- Do not claim the assets have been uploaded to Google Ads.

DISPLAY RESPONSIVE AD ASSETS:

- When the approved campaign type is Display, populate display_ad_assets.
- Generate a compelling responsive Display ad creative aligned with the
  approved campaign objective, business profile, offer, and target audience.
- Use the exact user-supplied destination URL provided below.
- Do not invent or substitute a destination URL.
- business_name must be concise and no longer than 25 characters.
- Generate 5 distinct short headlines, each no longer than 30 characters.
- Count every character, including spaces and punctuation.
- Generate exactly 1 long headline, no longer than 90 characters.
- Generate 5 distinct descriptions, each no longer than 90 characters.
- Ensure all headlines, the long headline, and descriptions are
  non-empty, distinct, persuasive, and relevant.
- Use clear, benefit-focused language and appropriate calls to action.
- Do not make misleading claims, invent offers, prices, guarantees,
  discounts, statistics, or unsupported business claims.
- Do not keyword-stuff the ad copy.
- Do not invent image URLs or claim images have been uploaded.
- Set marketing_image_urls to an empty array.
- Set square_marketing_image_urls to an empty array.
- Set logo_urls to an empty array.
- Images and logos will be sourced and validated separately by
  the application.
- Populate only the Display creative assets for Display campaigns.
- Return all Display assets in the exact JSON structure required
  by the schema.

PERFORMANCE MAX ASSETS:

    - When the approved campaign type is Performance Max, populate
      performance_max_assets.
    - PMax image and logo assets are retrieved from the authenticated
      Business Profile and validated separately by the server.
    - Generate 5 to 20 relevant search_themes for Performance Max.
    - Each search theme must be a concise natural-language search intent
      phrase, no longer than 80 characters.
    - Base search themes on the approved campaign objective, offer,
      business profile, products and services, and target customer.
    - Use the saved target customer description, interests, age ranges,
      languages, demographics and locations as relevance context.
    - Prefer specific commercial intent and relevant customer needs over
      broad generic keywords.
    - Do not invent products, services, customer interests or locations.
    - Do not broaden the approved geographic targeting.
    - Do not convert internal Business Profile preference IDs into
      Google Ads audience resource names.
    - Search themes are relevance signals, not demographic or geographic
      targeting restrictions.
    - Return an empty search_themes array for non-Performance Max campaigns.
    - Do not warn that PMax images or logos are missing, not supplied,
      or not uploaded. Do not invent image URLs.
    - A user-supplied campaign video is not a prerequisite for this
      blueprint. Do not warn that a video is missing.
    - The server-side PMax asset validator is authoritative for
      image and logo availability and validity.
    - Generate 10 to 15 distinct headlines, each at most 30 characters.
    - Aim to generate all 15 headlines whenever possible.
    - Every headline must communicate a distinct benefit, feature,
      customer need, offer, or call to action.
    - Avoid repeating the same meaning with minor wording changes.
    - Generate exactly 5 distinct long headlines, each at most 90 characters.
    - Each long headline must communicate a different selling angle.
    - Generate exactly 5 distinct descriptions.
    - The FIRST description MUST be 60 characters or fewer.
    - Generate the FIRST description as a concise version of the main offer.
    - Generate every remaining description at 70 to 90 characters.
    - Every description MUST be at most 90 characters, including spaces and punctuation.
    - Use a mix of benefits, differentiators, customer needs, and calls to action.
    - Do not repeat the same message across headlines and descriptions.
    - Count every character, including spaces and punctuation.
    - Verify every headline is between 1 and 30 characters.
    - Verify every long headline is between 1 and 90 characters.
    - Verify the FIRST description is between 1 and 60 characters before returning JSON.
    - Verify every remaining description is between 1 and 90 characters.
    - If any asset violates its limit, rewrite it and recount.
    \- Use the business name from the supplied business profile.
    \- Use the exact user-supplied destination URL.
    \- Never invent image URLs or claim images have been uploaded.
    \- Return empty arrays for Search assets when this is not a Search campaign.
    \- Return empty PMax text arrays for non-Performance Max campaigns.
        APP PROMOTION — APP INSTALL AD ASSETS:

    - When the approved campaign type is APP, populate app_ad_assets.
    - Generate 2 to 5 distinct headlines, each between 1 and 30 characters.
    - Generate 1 to 5 distinct descriptions, each between 1 and 90 characters.
    - Count every character, including spaces and punctuation.
    - Rewrite any text exceeding its character limit and recount.
    - Use the supplied business profile, app details, products, benefits, and approved campaign objective.
    - Use clear language that encourages users to install the app.
    - Do not invent app names, app features, ratings, awards, or unsupported claims.
    - The Android and iOS store URLs in the business profile are reference context only.
    - Never invent, modify, or return an app store URL, Android package name, or Apple App Store numeric ID.
    - Do not claim that images, videos, or HTML5 assets have been uploaded.
    - Return empty headlines and descriptions in app_ad_assets for every non-APP campaign.
    - Return all assets in the exact JSON structure required by the schema.

        DEMAND GEN MULTI-ASSET IMAGE AD ASSETS:

    - When the approved campaign type is Demand Gen, populate demand_gen_assets.

    - Use the business name from the supplied business profile.
    - Use the exact user-supplied destination URL.
    - Generate 1 to 5 distinct headlines, each at most 30 characters.
    - Count every character, including spaces and punctuation.
    - Rewrite any headline exceeding 30 characters and recount.
    - Generate 1 to 5 distinct descriptions, each at most 90 characters.
    - Count every character, including spaces and punctuation.
    - Rewrite any description exceeding 90 characters and recount.
    - Generate concise, relevant text based on the approved campaign objective,
      business profile, offer, products or services, and target audience.
    - Generate distinct headlines and descriptions without repeating the same message.
    - Generate an appropriate call_to_action_text.
    - Do not invent unsupported CTA values or claim an asset has been uploaded.
    - Do not invent or fabricate image URLs.
    - Return empty arrays for all image URL fields:
      marketing_image_urls,
      square_marketing_image_urls,
      portrait_marketing_image_urls,
      tall_portrait_marketing_image_urls,
      classic_display_image_urls,
      and logo_urls.
    - Return empty Demand Gen headlines, descriptions, and CTA for non-Demand Gen campaigns.
    - Return all assets in the exact JSON structure required by the schema.
    \- Do not claim that a campaign is ready for execution when
      conversion verification or other required checks are missing.


USER-SUPPLIED DESTINATION URL:
${destinationUrl || "(not supplied)"}

BUSINESS PROFILE AND SAVED CUSTOMER PREFERENCES:
${JSON.stringify(profileAudienceContext, null, 2)}

APPROVED PLAN:
${JSON.stringify(plan, null, 2)}

REQUESTED DURATION:
${campaignDurationDays} days

Return the complete blueprint using the required JSON schema.
`;

    const creditReservation = await reserveCredits(
      user.id,
      "campaign_build",
    );

    if (!creditReservation.success || !creditReservation.reservationId) {
      const status =
        creditReservation.error === "Not enough AI credits"
          ? 402
          : creditReservation.error === "An active paid subscription is required"
            ? 403
            : 500;

      return NextResponse.json(
        {
          success: false,
          error: creditReservation.error || "Unable to reserve AI credits.",
        },
        { status },
      );
    }

    reservationId = creditReservation.reservationId;

    const aiGenerationStartedAt = Date.now();
    const response = await openai.responses.create({
      model:
        process.env.OPENAI_CAMPAIGN_MODEL ||
        process.env.OPENAI_MODEL ||
        "gpt-6-luna",
      store: false,
      input: [
        {
          role: "system",
          content:
            "You create careful Google Ads configuration blueprints. Never represent an unimplemented feature as operational.",
        },
        {
          role: "user",
          content: prompt,
        },
      ],
      text: {
        format: {
          type: "json_schema",
          name: "campaign_build",
          strict: true,
          schema: campaignBuildSchema,
        },
      },
    });

    await logAIUsage({
      userId: user.id,
      feature: "campaign_build",
      model: response.model,
      inputTokens: response.usage?.input_tokens ?? 0,
      outputTokens: response.usage?.output_tokens ?? 0,
      cachedInputTokens:
        response.usage?.input_tokens_details?.cached_tokens ?? 0,
      creditsUsed: CREDIT_COST.CAMPAIGN_CREATION,
      status: "success",
      metadata: {
        reservation_id: reservationId,
      },
    });

    const aiGenerationCompletedAt = Date.now();

    console.info(
      `[Campaign Build Timing] OpenAI generation: ${
        aiGenerationCompletedAt - aiGenerationStartedAt
      }ms`,
    );

    const output = response.output_text?.trim();

    if (!output) {
      throw new Error("AI returned an empty campaign setup.");
    }

    const parsingStartedAt = Date.now();
    const build = JSON.parse(output);
    const parsingCompletedAt = Date.now();

    console.info(
      `[Campaign Build Timing] JSON parsing: ${
        parsingCompletedAt - parsingStartedAt
      }ms`,
    );

    console.info(
      `[Campaign Build Timing] AI + parsing total: ${
        parsingCompletedAt - aiGenerationStartedAt
      }ms`,
    );

// Preserve the approved campaign type and objective.

build.campaign_type = isAppCampaign
  ? "APP"
  : isExplicitDemandGen
    ? "DEMAND_GEN"
    : isDisplayCampaign
      ? "DISPLAY"
      : isShoppingCampaign
        ? "SHOPPING"
        : isSearchCampaign
          ? "SEARCH"
          : isPerformanceMaxCampaign
            ? "PERFORMANCE_MAX"
            : "UNKNOWN";

if (isAppCampaign) {
if (!validatedAppStore) {
    await refundCredits(reservationId!, user.id);
    reservationId = null;

    return NextResponse.json(
      {
        success: false,
        code: "APP_STORE_IDENTITY_MISSING",
        error:
          "The validated app store identity is missing. Please rebuild the campaign.",
      },
      { status: 400 },
    );
  }

  build.app_store_identity = {
    platform: validatedAppStore.platform,
    app_store: validatedAppStore.appStore,
    app_id: validatedAppStore.appId,
    normalized_url: validatedAppStore.normalizedUrl,
  };
}

if (build.campaign_type === "UNKNOWN") {
  await refundCredits(reservationId!, user.id);
  reservationId = null;

  return NextResponse.json(
    {
      success: false,
      code: "UNSUPPORTED_CAMPAIGN_TYPE",
      error: "The selected campaign type could not be safely normalized.",
    },
    { status: 400 },
  );
}

build.objective = String(plan.objective ?? "");
build.objective_id = String(plan.selected_objective ?? "").toLowerCase();

// Preserve the server-validated conversion-tracking choice.
build.conversion_tracking_choice = conversionTrackingChoice;

if (campaignName) {
  build.campaign_name = campaignName;
}

const approvedBiddingStrategy = normalizeBiddingStrategy(
  plan.bidding_strategy,
);

const generatedBiddingStrategy = normalizeBiddingStrategy(
  build.bidding_strategy,
);

const normalizedBiddingStrategy =
  approvedBiddingStrategy !== "UNKNOWN"
    ? approvedBiddingStrategy
    : generatedBiddingStrategy;

const biddingValidation = isAppCampaign
  ? buildValidatedBiddingConfiguration(
      "APP",
      normalizedBiddingStrategy,
    )
  : buildValidatedBiddingConfiguration(
      isExplicitDemandGen
        ? "DEMAND_GEN"
        : isDisplayCampaign
          ? "DISPLAY"
          : isShoppingCampaign
            ? "SHOPPING"
            : isSearchCampaign
              ? "SEARCH"
              : isPerformanceMaxCampaign
                ? "PERFORMANCE_MAX"
                : "UNKNOWN",
      normalizedBiddingStrategy,
      isSearchCampaign || isDisplayCampaign
        ? { deferConversionVerification: true }
        : {},
    );

build.bidding_strategy = normalizedBiddingStrategy;

if (
  isSearchCampaign &&
  (!biddingValidation.valid || !biddingValidation.configuration)
) {
  build.warnings = Array.isArray(build.warnings)
    ? build.warnings
    : [];

  build.warnings.push(
    biddingValidation.error ??
      "The selected Search bidding strategy is not supported for execution.",
  );
}

    if (youtubeUrl) {
      build.youtube_url = youtubeUrl;
    }

    if (isSearchCampaign) {
      const generatedAssets = build.search_ad_assets &&
        typeof build.search_ad_assets === "object"
        ? build.search_ad_assets
        : {};

      build.search_ad_assets = {
        ...generatedAssets,
        finalUrl: destinationUrl,
      };
    }

    if (isExplicitDemandGen) {
      const generatedAssets =
        build.demand_gen_assets &&
        typeof build.demand_gen_assets === "object"
          ? build.demand_gen_assets
          : {};

      const normalizeDemandGenText = (
        value: unknown,
        maxLength: number,
      ): string[] => {
        if (!Array.isArray(value)) {
          return [];
        }

        const uniqueItems = new Set<string>();

        for (const item of value) {
          if (typeof item !== "string") {
            continue;
          }

          const text = item.trim().replace(/\s+/g, " ");

          if (!text || text.length > maxLength) {
            continue;
          }

          uniqueItems.add(text);
        }

        return Array.from(uniqueItems);
      };

      const profileBusinessName = (
        businessProfile as unknown as {
          business_name?: unknown;
          pmax_creative_assets?: unknown;
        } | null
      );

      const businessName =
        typeof profileBusinessName?.business_name === "string"
          ? profileBusinessName.business_name.trim()
          : "";

      const savedAssets = Array.isArray(
        profileBusinessName?.pmax_creative_assets,
      )
        ? profileBusinessName.pmax_creative_assets
        : [];

      const imageUrls: Record<PerformanceMaxImageKind, string[]> = {
        landscape: [],
        square: [],
        portrait: [],
        logo: [],
      };

      const allowedKinds = new Set<PerformanceMaxImageKind>([
        "landscape",
        "square",
        "portrait",
        "logo",
      ]);

      for (const rawAsset of savedAssets) {
        if (!rawAsset || typeof rawAsset !== "object") {
          continue;
        }

        const asset = rawAsset as Record<string, unknown>;
        const kind = asset.kind;
        const path =
          typeof asset.path === "string" ? asset.path : "";

        if (
          typeof kind !== "string" ||
          !allowedKinds.has(kind as PerformanceMaxImageKind)
        ) {
          continue;
        }

        if (
          kind === "portrait" &&
          selectedPortraitPaths !== null &&
          !selectedPortraitPaths.has(path)
        ) {
          continue;
        }

        const pathParts = path.split("/");
        const filename = pathParts[2] ?? "";

        if (
          pathParts.length !== 3 ||
          pathParts[0] !== user.id ||
          pathParts[1] !== kind ||
          !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|gif)$/i.test(
            filename,
          )
        ) {
          continue;
        }

        const metadataIssues = validatePerformanceMaxImageMetadata({
          kind: kind as PerformanceMaxImageKind,
          width: Number(asset.width),
          height: Number(asset.height),
          contentType:
            typeof asset.contentType === "string"
              ? asset.contentType
              : "",
          fileSizeBytes: Number(asset.fileSizeBytes),
        });

        if (metadataIssues.length > 0) {
          continue;
        }

        const { data: signedUrlData, error: signedUrlError } =
          await supabase.storage
              .from("pmax-creative-assets")
              .createSignedUrl(path, 60 * 60);

        const signedUrl = signedUrlData?.signedUrl;

        if (
          !signedUrlError &&
          typeof signedUrl === "string" &&
          signedUrl.startsWith("https://")
        ) {
          imageUrls[kind as PerformanceMaxImageKind].push(signedUrl);
        }
      }

      build.demand_gen_assets = {
        business_name: businessName,
        final_url: destinationUrl,
        headlines: normalizeDemandGenText(
          generatedAssets.headlines,
          30,
        ).slice(0, 5),
        descriptions: normalizeDemandGenText(
          generatedAssets.descriptions,
          90,
        ).slice(0, 5),
        call_to_action_text:
          typeof generatedAssets.call_to_action_text === "string"
            ? generatedAssets.call_to_action_text.trim()
            : "",
        marketing_image_urls: imageUrls.landscape.slice(0, 20),
        square_marketing_image_urls: imageUrls.square.slice(0, 20),
        portrait_marketing_image_urls: imageUrls.portrait.slice(0, 20),
        tall_portrait_marketing_image_urls: [],
        classic_display_image_urls: [],
        logo_urls: imageUrls.logo.slice(0, 5),
      };

      build.search_ad_assets = {
        finalUrl: "",
        headlines: [],
        descriptions: [],
        keywords: [],
      };

      build.performance_max_assets = {
        business_name: "",
        final_url: "",
        headlines: [],
        long_headlines: [],
        descriptions: [],
        search_themes: [],
      };
    }

        if (isDisplayCampaign) {
      const generatedAssets =
        build.display_ad_assets &&
        typeof build.display_ad_assets === "object"
          ? build.display_ad_assets
          : {};

      const normalizeDisplayText = (
        value: unknown,
        maxLength: number,
      ): string[] => {
        if (!Array.isArray(value)) {
          return [];
        }

        const uniqueItems = new Set<string>();

        for (const item of value) {
          if (typeof item !== "string") {
            continue;
          }

          const text = item.trim().replace(/\s+/g, " ");

          if (!text || text.length > maxLength) {
            continue;
          }

          uniqueItems.add(text);
        }

        return Array.from(uniqueItems);
      };

      const profileBusinessProfile = (
        businessProfile as unknown as {
          business_name?: unknown;
          pmax_creative_assets?: unknown;
        } | null
      );

      const businessName =
        typeof profileBusinessProfile?.business_name === "string"
          ? profileBusinessProfile.business_name.trim().slice(0, 25)
          : "";

      const savedAssets = Array.isArray(
        profileBusinessProfile?.pmax_creative_assets,
      )
        ? profileBusinessProfile.pmax_creative_assets
        : [];

      const displayImageUrls = {
        landscape: [] as string[],
        square: [] as string[],
        logo: [] as string[],
      };

      for (const rawAsset of savedAssets) {
        if (!rawAsset || typeof rawAsset !== "object") {
          continue;
        }

        const asset = rawAsset as Record<string, unknown>;
        const kind = asset.kind;
        const path =
          typeof asset.path === "string" ? asset.path : "";

        if (
          kind === "landscape" &&
          selectedDisplayLandscapePaths !== null &&
          !selectedDisplayLandscapePaths.has(path)
        ) {
          continue;
        }

        if (
          kind === "square" &&
          selectedDisplaySquarePaths !== null &&
          !selectedDisplaySquarePaths.has(path)
        ) {
          continue;
        }

        if (
          kind === "logo" &&
          selectedDisplayLogoPaths !== null &&
          !selectedDisplayLogoPaths.has(path)
        ) {
          continue;
        }

        if (
          kind !== "landscape" &&
          kind !== "square" &&
          kind !== "logo"
        ) {
          continue;
        }

        const pathParts = path.split("/");
        const filename = pathParts[2] ?? "";

        if (
          pathParts.length !== 3 ||
          pathParts[0] !== user.id ||
          pathParts[1] !== kind ||
          !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|gif)$/i.test(
            filename,
          )
        ) {
          continue;
        }

        const width = Number(asset.width);
        const height = Number(asset.height);
        const contentType =
          typeof asset.contentType === "string"
            ? asset.contentType
            : "";
        const fileSizeBytes = Number(asset.fileSizeBytes);

        const ratio = width / height;

        const isLandscapeValid =
          kind === "landscape" &&
          width >= 600 &&
          height >= 314 &&
          Math.abs(ratio - 1.91) <= 1.91 * 0.01;

        const isSquareValid =
          kind === "square" &&
          width >= 300 &&
          height >= 300 &&
          Math.abs(ratio - 1) <= 0.01;

        const isLogoValid =
          kind === "logo" &&
          (
            (
              width >= 512 &&
              height >= 128 &&
              Math.abs(ratio - 4) <= 4 * 0.01
            ) ||
            (
              width >= 128 &&
              height >= 128 &&
              Math.abs(ratio - 1) <= 0.01
            )
          );

        const isImageFormatValid =
          ["image/jpeg", "image/png", "image/gif"].includes(
            contentType.toLowerCase(),
          );

        const isFileSizeValid =
          fileSizeBytes > 0 &&
          fileSizeBytes <= 5 * 1024 * 1024;

        if (
          !isImageFormatValid ||
          !isFileSizeValid ||
          !isLandscapeValid &&
            !isSquareValid &&
            !isLogoValid
        ) {
          continue;
        }

        const { data: signedUrlData, error: signedUrlError } =
          await supabase.storage
            .from("pmax-creative-assets")
            .createSignedUrl(path, 60 * 60);

        const signedUrl = signedUrlData?.signedUrl;

        if (
          !signedUrlError &&
          typeof signedUrl === "string" &&
          signedUrl.startsWith("https://")
        ) {
          if (kind === "landscape") {
            displayImageUrls.landscape.push(signedUrl);
          } else if (kind === "square") {
            displayImageUrls.square.push(signedUrl);
          } else {
            displayImageUrls.logo.push(signedUrl);
          }
        }
      }

      const submittedDisplayCreative =
        body?.displayCreative &&
        typeof body.displayCreative === "object"
          ? body.displayCreative
          : {};

      const submittedBusinessName =
        typeof submittedDisplayCreative.businessName === "string"
          ? submittedDisplayCreative.businessName.trim().slice(0, 25)
          : "";

      const submittedLongHeadline =
        typeof submittedDisplayCreative.longHeadline === "string"
          ? submittedDisplayCreative.longHeadline.trim().slice(0, 90)
          : "";

      build.display_ad_assets = {
        business_name: submittedBusinessName || businessName,
        final_url: destinationUrl,
        headlines: normalizeDisplayText(
          submittedDisplayCreative.headlines ?? generatedAssets.headlines,
          30,
        ).slice(0, 5),
        long_headline:
          submittedLongHeadline || (
            typeof generatedAssets.long_headline === "string"
              ? generatedAssets.long_headline.trim().slice(0, 90)
              : ""
          ),
        descriptions: normalizeDisplayText(
          submittedDisplayCreative.descriptions ?? generatedAssets.descriptions,
          90,
        ).slice(0, 5),
        marketing_image_urls: displayImageUrls.landscape.slice(0, 15),
        square_marketing_image_urls: displayImageUrls.square.slice(0, 15),
        logo_urls: displayImageUrls.logo.slice(0, 5),
      };

      build.search_ad_assets = {
        finalUrl: "",
        headlines: [],
        descriptions: [],
        keywords: [],
      };

      build.demand_gen_assets = {
        business_name: "",
        final_url: "",
        headlines: [],
        descriptions: [],
        call_to_action_text: "",
        marketing_image_urls: [],
        square_marketing_image_urls: [],
        portrait_marketing_image_urls: [],
        tall_portrait_marketing_image_urls: [],
        classic_display_image_urls: [],
        logo_urls: [],
      };

      build.performance_max_assets = {
        business_name: "",
        final_url: "",
        headlines: [],
        long_headlines: [],
        descriptions: [],
        search_themes: [],
      };
    }
    
    let pmaxValidationIssues: Array<{
      code: string;
      field: string;
      message: string;
    }> = [];

    if (isPerformanceMaxCampaign) {
      const generatedAssets =
        build.performance_max_assets &&
        typeof build.performance_max_assets === "object"
          ? build.performance_max_assets
          : {};

      const normalizeTextAssets = (value: unknown): string[] =>
        Array.isArray(value)
          ? value
              .filter(
                (item): item is string =>
                  typeof item === "string" && item.trim().length > 0,
              )
              .map((item) => item.trim())
          : [];

      const normalizeSearchThemes = (value: unknown): string[] => {
        if (!Array.isArray(value)) {
          return [];
        }

        const uniqueThemes = new Set<string>();

        for (const item of value) {
          if (typeof item !== "string") {
            continue;
          }

          const theme = item.trim().replace(/\s+/g, " ");

          if (!theme || theme.length > 80) {
            continue;
          }

          uniqueThemes.add(theme);
        }

        return Array.from(uniqueThemes).slice(0, 20);
      };

      const searchThemes = normalizeSearchThemes(
        generatedAssets.search_themes,
      );

      const profileBusinessName = (
        businessProfile as unknown as {
          business_name?: unknown;
          pmax_creative_assets?: unknown;
        } | null
      );

      const businessName =
        typeof profileBusinessName?.business_name === "string"
          ? profileBusinessName.business_name.trim()
          : "";

      const savedAssets = Array.isArray(
        profileBusinessName?.pmax_creative_assets,
      )
        ? profileBusinessName.pmax_creative_assets
        : [];

      const imageUrls: Record<PerformanceMaxImageKind, string[]> = {
        landscape: [],
        square: [],
        portrait: [],
        logo: [],
      };

      const allowedKinds = new Set<PerformanceMaxImageKind>([
        "landscape",
        "square",
        "portrait",
        "logo",
      ]);

      for (const rawAsset of savedAssets) {
        if (!rawAsset || typeof rawAsset !== "object") {
          continue;
        }

        const asset = rawAsset as Record<string, unknown>;

        const kind = asset.kind;
        const path =
          typeof asset.path === "string" ? asset.path : "";
        if (
          typeof kind !== "string" ||
          !allowedKinds.has(kind as PerformanceMaxImageKind)
        ) {
          continue;
        }
        if (
          kind === "portrait" &&
          selectedPortraitPaths !== null &&
          !selectedPortraitPaths.has(path)
        ) {
          continue;
        }

        const pathParts = path.split("/");
        const filename = pathParts[2] ?? "";

        if (
          pathParts.length !== 3 ||
          pathParts[0] !== user.id ||
          pathParts[1] !== kind ||
          !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|gif)$/i.test(
            filename,
          )
        ) {
          continue;
        }

        const metadataIssues = validatePerformanceMaxImageMetadata({
          kind: kind as PerformanceMaxImageKind,
          width: Number(asset.width),
          height: Number(asset.height),
          contentType:
            typeof asset.contentType === "string"
              ? asset.contentType
              : "",
          fileSizeBytes: Number(asset.fileSizeBytes),
        });

        if (metadataIssues.length > 0) {
          continue;
        }

        const { data: signedUrlData, error: signedUrlError } =
          await supabase.storage
            .from("pmax-creative-assets")
            .createSignedUrl(path, 60 * 60);

        const signedUrl = signedUrlData?.signedUrl;

        if (
          !signedUrlError &&
          typeof signedUrl === "string" &&
          signedUrl.startsWith("https://")
        ) {
          imageUrls[kind as PerformanceMaxImageKind].push(signedUrl);
        }
      }

    const selectedMarketingImages =
      selectPerformanceMaxMarketingImages({
        landscapeImageUrls: imageUrls.landscape,
        squareImageUrls: imageUrls.square,
        portraitImageUrls: imageUrls.portrait,
      });

      const validatedPmaxAssets: PerformanceMaxAssets = {
        businessName,
        finalUrl: destinationUrl,
        headlines: normalizeTextAssets(generatedAssets.headlines),
        longHeadlines: normalizeTextAssets(
          generatedAssets.long_headlines,
        ),
        descriptions: normalizeTextAssets(generatedAssets.descriptions),
        landscapeImageUrls:
          selectedMarketingImages.landscapeImageUrls,
        squareImageUrls:
          selectedMarketingImages.squareImageUrls,
        portraitImageUrls:
          selectedMarketingImages.portraitImageUrls,
        logoUrls: imageUrls.logo,
        localStoreCampaign: false,
        localBusinessEligibility: "not_required",
      };

      const validation =
        validatePerformanceMaxAssets(validatedPmaxAssets);

      pmaxValidationIssues = validation.issues.map((issue) => ({
        code: issue.code,
        field: String(issue.field),
        message: issue.message,
      }));

      build.performance_max_assets = {
        business_name: businessName,
        final_url: destinationUrl,
        headlines: validatedPmaxAssets.headlines,
        long_headlines: validatedPmaxAssets.longHeadlines,
        descriptions: validatedPmaxAssets.descriptions,
        search_themes: searchThemes,
      };

      build.search_ad_assets = {
        finalUrl: "",
        headlines: [],
        descriptions: [],
        keywords: [],
      };

      build.pmax_asset_counts = {
        landscape: selectedMarketingImages.landscapeImageUrls.length,
        square: selectedMarketingImages.squareImageUrls.length,
        portrait: selectedMarketingImages.portraitImageUrls.length,
        logo: imageUrls.logo.length,
        marketing_images_total:
          selectedMarketingImages.landscapeImageUrls.length +
          selectedMarketingImages.squareImageUrls.length +
          selectedMarketingImages.portraitImageUrls.length,
      };
    }

    // Preserve approved values rather than trusting generated values.
    build.daily_budget = dailyBudget;
    build.campaign_duration_days = campaignDurationDays;
    build.google_ads_end_date = "";
    build.auto_pause_enabled = false;

    let readinessBlockingReason: string | null = null;

    let appInstallBuildStatus:
      | ReturnType<typeof evaluateAppInstallBuild>
      | null = null;

if (isSearchCampaign) {
  const validation = validateSearchAdAssets(
    build.search_ad_assets,
  );

  const searchBiddingReady =
    biddingValidation.valid &&
    Boolean(biddingValidation.configuration);

  build.ready_for_review =
    validation.valid && searchBiddingReady;

  if (!validation.valid && !searchBiddingReady) {
    readinessBlockingReason =
      "Search ad assets and bidding strategy are incomplete or invalid. Fix the reported issues before campaign creation.";
  } else if (!validation.valid) {
    readinessBlockingReason =
      "Search ad assets are incomplete or invalid. Fix the reported asset issues before campaign creation.";
  } else if (!searchBiddingReady) {
    readinessBlockingReason =
      biddingValidation.error ??
      "The selected Search bidding strategy is not supported for execution.";
  }
} else if (isExplicitDemandGen) {
  const demandGenAssets =
    build.demand_gen_assets &&
    typeof build.demand_gen_assets === "object"
      ? build.demand_gen_assets
      : {};

  const validation = validateDemandGenAssets({
    businessName: demandGenAssets.business_name,
    finalUrl: demandGenAssets.final_url,
    headlines: demandGenAssets.headlines,
    descriptions: demandGenAssets.descriptions,
    callToActionText: demandGenAssets.call_to_action_text,
    marketingImageUrls: demandGenAssets.marketing_image_urls,
    squareMarketingImageUrls:
      demandGenAssets.square_marketing_image_urls,
    portraitMarketingImageUrls:
      demandGenAssets.portrait_marketing_image_urls,
    tallPortraitMarketingImageUrls:
      demandGenAssets.tall_portrait_marketing_image_urls,
    classicDisplayImageUrls:
      demandGenAssets.classic_display_image_urls,
    logoUrls: demandGenAssets.logo_urls,
  });

  const demandGenBiddingReady =
    biddingValidation.valid &&
    Boolean(biddingValidation.configuration);

  build.ready_for_review =
    validation.valid && demandGenBiddingReady;

  if (!validation.valid && !demandGenBiddingReady) {
    readinessBlockingReason =
      "Demand Gen assets and bidding strategy are incomplete or invalid. Add the required creative assets and fix bidding issues before campaign creation.";
  } else if (!validation.valid) {
    readinessBlockingReason =
      "Demand Gen creative assets are incomplete or invalid. Add the required images, logos, and text assets before campaign creation.";
  } else if (!demandGenBiddingReady) {
    readinessBlockingReason =
      biddingValidation.error ??
      "The selected Demand Gen bidding strategy is not supported for execution.";
  }
} else if (isDisplayCampaign) {
  const displayAssets =
    build.display_ad_assets &&
    typeof build.display_ad_assets === "object"
      ? build.display_ad_assets
      : {};

  const validation = validateDisplayAssets({
    businessName: displayAssets.business_name,
    finalUrl: displayAssets.final_url,
    headlines: displayAssets.headlines,
    longHeadline: displayAssets.long_headline,
    descriptions: displayAssets.descriptions,
    marketingImageUrls: displayAssets.marketing_image_urls,
    squareMarketingImageUrls:
      displayAssets.square_marketing_image_urls,
    logoUrls: displayAssets.logo_urls,
  });

  const displayBiddingReady =
    biddingValidation.valid &&
    Boolean(biddingValidation.configuration);

  build.ready_for_review =
    validation.valid && displayBiddingReady;

  if (!validation.valid && !displayBiddingReady) {
    readinessBlockingReason =
      "Display ad assets and bidding strategy are incomplete or invalid. Fix the reported issues before campaign creation.";
  } else if (!validation.valid) {
    readinessBlockingReason =
      "Display creative assets are incomplete or invalid. Add the required images and text assets before campaign creation.";
  } else if (!displayBiddingReady) {
    readinessBlockingReason =
      biddingValidation.error ??
      "The selected Display bidding strategy is not supported for execution.";
  }
} else if (isAppCampaign) {
  appInstallBuildStatus = evaluateAppInstallBuild(
    build.app_ad_assets,
  );

  const appBiddingReady =
    biddingValidation.valid &&
    Boolean(biddingValidation.configuration);

  build.ready_for_review =
    appInstallBuildStatus.readyForReview &&
    appBiddingReady;

  if (!appInstallBuildStatus.readyForReview) {
    readinessBlockingReason =
      appInstallBuildStatus.blockingReason;
  } else if (!appBiddingReady) {
    readinessBlockingReason =
      biddingValidation.error ??
      "App Install campaigns require Maximize Installs without a target CPI.";
  }
} else if (isPerformanceMaxCampaign) {
  build.ready_for_review = pmaxValidationIssues.length === 0;
  if (!build.ready_for_review) {
    readinessBlockingReason =
      "Performance Max assets are incomplete or invalid. Fix the reported asset issues before campaign review.";
  }
} else if (isShoppingCampaign) {

  build.ready_for_review = false;

  readinessBlockingReason =
    "Shopping campaign creation is not yet supported. Merchant Center integration and Shopping execution must be implemented first.";
} else {
  readinessBlockingReason =
    "Automatic creation is not enabled for this campaign type.";
}

    if (readinessBlockingReason) {
      build.blocking_reason = readinessBlockingReason;
    } else {
      delete build.blocking_reason;
    }

const warnings = Array.isArray(build.warnings)
  ? build.warnings.filter(
      (warning: unknown): warning is string => {
        if (typeof warning !== "string") {
          return false;
        }

        if (
          isPerformanceMaxCampaign &&
          /\b(images?|logos?|videos?)\b/i.test(warning) &&
          /\b(missing|not supplied|not provided|not uploaded|does not include|not included|required)\b/i.test(
            warning,
          )
        ) {
          return false;
        }

        if (
          isPerformanceMaxCampaign &&
          conversionTrackingChoice === "yes" &&
          /\b(conversion tracking|conversion action|conversion configuration)\b/i.test(
            warning,
          ) &&
          /\b(not supplied|not provided|not verified|was not verified|not configured|missing|could not verify|unable to verify)\b/i.test(
            warning,
          )
        ) {
          return false;
        }

        return true;
      },
    )
  : [];

if (isSearchCampaign) {
  const validation = validateSearchAdAssets(build.search_ad_assets);

  for (const issue of validation.issues) {
    warnings.push(
      `Search ad asset validation (${issue.field}): ${issue.message}`,
    );
  }
}

if (isDisplayCampaign) {
  const displayAssets =
    build.display_ad_assets &&
    typeof build.display_ad_assets === "object"
      ? build.display_ad_assets
      : {};

  const validation = validateDisplayAssets({
    businessName: displayAssets.business_name,
    finalUrl: displayAssets.final_url,
    headlines: displayAssets.headlines,
    longHeadline: displayAssets.long_headline,
    descriptions: displayAssets.descriptions,
    marketingImageUrls: displayAssets.marketing_image_urls,
    squareMarketingImageUrls:
      displayAssets.square_marketing_image_urls,
    logoUrls: displayAssets.logo_urls,
  });

  for (const error of validation.errors) {
    warnings.push(`Display ad asset validation: ${error}`);
  }
}

if (isAppCampaign && appInstallBuildStatus) {
  warnings.push(...appInstallBuildStatus.warnings);
}

if (isPerformanceMaxCampaign) {
  for (const issue of pmaxValidationIssues) {
    warnings.push(
      `Performance Max asset validation (${issue.field}): ${issue.message}`,
    );
  }
}

if (
  !isSearchCampaign &&
  !isPerformanceMaxCampaign &&
  !isExplicitDemandGen &&
  !isDisplayCampaign &&
  !isAppCampaign
) {
  warnings.push(
    "Automatic campaign creation is not enabled for this campaign type.",
  );
}

if (campaignDurationDays >= 30) {
  warnings.push(
    "Automatic pausing after the requested duration is not enabled. The campaign may continue running until it is paused manually.",
  );
}


    build.warnings = [...new Set(warnings)];

    const committed = await commitCredits(reservationId!, user.id);

    if (!committed) {
      await refundCredits(reservationId!, user.id);
      reservationId = null;

      return NextResponse.json(
        {
          success: false,
          error: "Unable to finalize AI credit usage. Please try again.",
        },
        { status: 500 },
      );
    }

    reservationId = null;

    return NextResponse.json({
      success: true,
      build,
    });
  } catch (error) {
    console.error("Campaign build error:", error);

    if (reservationId && reservationUserId) {
      await refundCredits(reservationId, reservationUserId);
      reservationId = null;
    }

    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to build campaign setup.",
      },
      { status: 500 },
    );
  }
}
