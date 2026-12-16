
import { googleAdsRequest } from "./client";
import type { UploadedPerformanceMaxAssets } from "./performance-max-asset-uploader";

export interface PerformanceMaxCampaignGoal {
  category: string;
  origin: string;
  biddable: boolean;
}

export interface PerformanceMaxCampaignBuildInput {
  customerId: string;
  budgetResourceName: string;
  campaignName: string;
  assetGroupName: string;
  dailyBudgetMicros: number;
  finalUrl: string;
  biddingConfiguration: Record<string, unknown>;
  campaignConversionGoals: PerformanceMaxCampaignGoal[];
  assets: UploadedPerformanceMaxAssets;
  searchThemes?: string[];
  youtubeVideoAssetResourceName?: string;
  youtubeVideoAssetResourceNames?: string[];
}

export interface PerformanceMaxCampaignMutationOperation {
  campaignOperation?: {
    create: Record<string, unknown>;
  };
  campaignAssetOperation?: {
    create: {
      campaign: string;
      asset: string;
      fieldType: "BUSINESS_NAME" | "LOGO";
    };
  };
  campaignConversionGoalOperation?: {
    update: {
      resourceName: string;
      biddable: boolean;
    };
    updateMask: "biddable";
  };
  assetGroupOperation?: {
    create: {
      resourceName: string;
      campaign: string;
      name: string;
      finalUrls: string[];
      status: "PAUSED";
    };
  };
  assetGroupAssetOperation?: {
    create: {
      assetGroup: string;
      asset: string;
      fieldType:
        | "HEADLINE"
        | "LONG_HEADLINE"
        | "DESCRIPTION"
        | "MARKETING_IMAGE"
        | "SQUARE_MARKETING_IMAGE"
        | "PORTRAIT_MARKETING_IMAGE"
        | "YOUTUBE_VIDEO";
    };
  };
  assetGroupSignalOperation?: {
    create: {
      assetGroup: string;
      searchTheme: {
        text: string;
      };
    };
  };
}

export interface PerformanceMaxCampaignBuildResult {
  valid: boolean;
  issues: string[];
  campaignTemporaryResourceName?: string;
  assetGroupTemporaryResourceName?: string;
  operations: PerformanceMaxCampaignMutationOperation[];
}

export interface PerformanceMaxCampaignMutationResponse {
  mutateOperationResponses?: Array<{
    campaignResult?: {
      resourceName?: string;
    };
    assetGroupResult?: {
      resourceName?: string;
    };
    assetGroupAssetResult?: {
      resourceName?: string;
    };
  }>;
}

export interface CreatePerformanceMaxCampaignOptions {
  input: PerformanceMaxCampaignBuildInput;
  refreshToken: string;
  validateOnly?: boolean;
  googleAdsRequestFn?: typeof googleAdsRequest;
}

export interface CreatePerformanceMaxCampaignResult {
  validationOnly: boolean;
  campaignResourceName?: string;
  assetGroupResourceName?: string;
  mutationResponse: PerformanceMaxCampaignMutationResponse;
}

function cleanCustomerId(value: string): string {
  return value.replace(/-/g, "").trim();
}

function isValidResourceName(
  value: string,
  customerId: string,
): boolean {
  return (
    typeof value === "string" &&
    value.startsWith(`customers/${customerId}/assets/`) &&
    /^customers\/\d+\/assets\/\d+$/.test(value)
  );
}

function isValidDailyBudgetMicros(value: number): boolean {
  return (
    Number.isSafeInteger(value) &&
    value >= 100_000_000
  );
}

function isValidHttpsUrl(value: string): boolean {
  try {
    const url = new URL(value);

    return (
      url.protocol === "https:" &&
      Boolean(url.hostname) &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}

function addAssetGroupLinks(
  operations: PerformanceMaxCampaignMutationOperation[],
  assetGroupResourceName: string,
  fieldType:
    | "HEADLINE"
    | "LONG_HEADLINE"
    | "DESCRIPTION"
    | "MARKETING_IMAGE"
    | "SQUARE_MARKETING_IMAGE"
    | "PORTRAIT_MARKETING_IMAGE"
    | "YOUTUBE_VIDEO",
  resources: string[],
): void {
  for (const asset of resources) {
    operations.push({
      assetGroupAssetOperation: {
        create: {
          assetGroup: assetGroupResourceName,
          asset,
          fieldType,
        },
      },
    });
  }
}

export function buildPerformanceMaxCampaignOperations(
  input: PerformanceMaxCampaignBuildInput,
): PerformanceMaxCampaignBuildResult {
  const issues: string[] = [];
  const customerId = cleanCustomerId(input.customerId);

  if (!/^\d+$/.test(customerId)) {
    issues.push("A valid Google Ads customer ID is required.");
  }

  if (
    typeof input.budgetResourceName !== "string" ||
    !new RegExp(
      `^customers/${customerId}/campaignBudgets/\\d+$`,
    ).test(input.budgetResourceName)
  ) {
    issues.push(
      "A valid existing campaign budget resource belonging to this customer is required.",
    );
  }

  if (!input.campaignName.trim()) {
    issues.push("A campaign name is required.");
  }

  if (!input.assetGroupName.trim()) {
    issues.push("An asset group name is required.");
  }

  if (!isValidDailyBudgetMicros(input.dailyBudgetMicros)) {
    issues.push(
      "The daily campaign budget must be a valid amount of at least 100 currency units.",
    );
  }

  if (!isValidHttpsUrl(input.finalUrl)) {
    issues.push("The final URL must be a valid HTTPS URL.");
  }

  const assets = input.assets;
  const searchThemes = input.searchThemes ?? [];

  if (
    !Array.isArray(searchThemes) ||
    searchThemes.length > 20 ||
    searchThemes.some(
      (theme) =>
        typeof theme !== "string" ||
        !theme.trim() ||
        theme.trim().length > 80 ||
        theme.trim().split(/\s+/).length > 10,
    )
  ) {
    issues.push(
      "Search themes must contain no more than 20 unique, non-empty phrases of at most 80 characters and 10 words each.",
    );
  }

  if (Array.isArray(searchThemes)) {
    const validSearchThemes = searchThemes.filter(
      (theme): theme is string => typeof theme === "string",
    );

    const normalizedSearchThemes = validSearchThemes.map(
      (theme) => theme.trim().toLowerCase(),
    );

    if (
      new Set(normalizedSearchThemes).size !==
      normalizedSearchThemes.length
    ) {
      issues.push("Duplicate Performance Max search themes are not allowed.");
    }
  }

  if (
    !Array.isArray(input.campaignConversionGoals) ||
    input.campaignConversionGoals.length === 0
  ) {
    issues.push("At least one verified campaign conversion goal is required.");
  } else {
    const seenGoalPairs = new Set<string>();
    let hasBiddableGoal = false;

    for (const goal of input.campaignConversionGoals) {
      if (
        !goal ||
        typeof goal.category !== "string" ||
        !/^[A-Z][A-Z0-9_]*$/.test(goal.category) ||
        typeof goal.origin !== "string" ||
        !/^[A-Z][A-Z0-9_]*$/.test(goal.origin) ||
        typeof goal.biddable !== "boolean"
      ) {
        issues.push("A campaign conversion goal contains invalid fields.");
        break;
      }

      const pair = `${goal.category}|${goal.origin}`;

      if (seenGoalPairs.has(pair)) {
        issues.push("Duplicate campaign conversion goal pairs are not allowed.");
        break;
      }

      seenGoalPairs.add(pair);

      if (goal.biddable) {
        hasBiddableGoal = true;
      }
    }

    if (!hasBiddableGoal) {
      issues.push("At least one verified campaign conversion goal must be biddable.");
    }
  }

  if (!assets.businessName) {
    issues.push("A Business Name asset is required.");
  }

  if (assets.headlines.length < 3 || assets.headlines.length > 15) {
    issues.push("Provide between 3 and 15 headlines.");
  }

  if (
    assets.longHeadlines.length < 1 ||
    assets.longHeadlines.length > 5
  ) {
    issues.push("Provide between 1 and 5 long headlines.");
  }

  if (
    assets.descriptions.length < 2 ||
    assets.descriptions.length > 5
  ) {
    issues.push("Provide between 2 and 5 descriptions.");
  }

  if (assets.landscapeImages.length < 1 || assets.landscapeImages.length > 20) {
    issues.push("Provide between 1 and 20 landscape images.");
  }

  if (assets.squareImages.length < 1 || assets.squareImages.length > 20) {
    issues.push("Provide between 1 and 20 square images.");
  }

  if (assets.logos.length < 1 || assets.logos.length > 5) {
    issues.push("Provide between 1 and 5 Logo assets.");
  }

  const allAssets = [
    assets.businessName,
    ...assets.headlines,
    ...assets.longHeadlines,
    ...assets.descriptions,
    ...assets.landscapeImages,
    ...assets.squareImages,
    ...assets.logos,
  ];

  for (const resourceName of allAssets) {
    if (!isValidResourceName(resourceName, customerId)) {
      issues.push(
        "An asset resource is invalid or belongs to another customer.",
      );
      break;
    }
  }

  if (
    !input.biddingConfiguration ||
    Object.keys(input.biddingConfiguration).length === 0
  ) {
    issues.push("A validated bidding configuration is required.");
  }

  if (issues.length > 0) {
    return {
      valid: false,
      issues,
      operations: [],
    };
  }

  const campaignTemporaryResourceName =
    `customers/${customerId}/campaigns/-2`;

  const assetGroupTemporaryResourceName =
    `customers/${customerId}/assetGroups/-3`;

  const operations: PerformanceMaxCampaignMutationOperation[] = [];

  // 1. Create the paused Performance Max campaign using
  // the existing budget created and recorded by the API route.
  operations.push({
    campaignOperation: {
      create: {
        resourceName: campaignTemporaryResourceName,
        name: input.campaignName.trim(),
        status: "PAUSED",
        advertisingChannelType: "PERFORMANCE_MAX",
        campaignBudget: input.budgetResourceName,
        containsEuPoliticalAdvertising:
          "DOES_NOT_CONTAIN_EU_POLITICAL_ADVERTISING",
        brandGuidelinesEnabled: true,
        ...input.biddingConfiguration,
      },
    },
  });

  // 2. Link Business Name at campaign level.
  operations.push({
    campaignAssetOperation: {
      create: {
        campaign: campaignTemporaryResourceName,
        asset: assets.businessName,
        fieldType: "BUSINESS_NAME",
      },
    },
  });

  // 3. Link all logos at campaign level.
  for (const logo of assets.logos) {
    operations.push({
      campaignAssetOperation: {
        create: {
          campaign: campaignTemporaryResourceName,
          asset: logo,
          fieldType: "LOGO",
        },
      },
    });
  }

  // 4. Configure campaign-level conversion goals atomically.
  for (const goal of input.campaignConversionGoals) {
    operations.push({
      campaignConversionGoalOperation: {
        update: {
          resourceName:
            `customers/${customerId}/campaignConversionGoals/-2~${goal.category}~${goal.origin}`,
          biddable: goal.biddable,
        },
        updateMask: "biddable",
      },
    });
  }

  // 5. Create the paused asset group.
  operations.push({
    assetGroupOperation: {
      create: {
        resourceName: assetGroupTemporaryResourceName,
        campaign: campaignTemporaryResourceName,
        name: input.assetGroupName.trim(),
        finalUrls: [input.finalUrl.trim()],
        status: "PAUSED",
      },
    },
  });

  // 5. Link all asset-group creative assets.
  addAssetGroupLinks(
    operations,
    assetGroupTemporaryResourceName,
    "HEADLINE",
    assets.headlines,
  );

  addAssetGroupLinks(
    operations,
    assetGroupTemporaryResourceName,
    "LONG_HEADLINE",
    assets.longHeadlines,
  );

  addAssetGroupLinks(
    operations,
    assetGroupTemporaryResourceName,
    "DESCRIPTION",
    assets.descriptions,
  );

  addAssetGroupLinks(
    operations,
    assetGroupTemporaryResourceName,
    "MARKETING_IMAGE",
    assets.landscapeImages,
  );

  addAssetGroupLinks(
    operations,
    assetGroupTemporaryResourceName,
    "SQUARE_MARKETING_IMAGE",
    assets.squareImages,
  );

  addAssetGroupLinks(
    operations,
    assetGroupTemporaryResourceName,
    "PORTRAIT_MARKETING_IMAGE",
    assets.portraitImages,
  );

  // Link optional YouTube video assets.
  const youtubeVideoAssetResourceNames = [
    ...(input.youtubeVideoAssetResourceName
      ? [input.youtubeVideoAssetResourceName]
      : []),
    ...(input.youtubeVideoAssetResourceNames ?? []),
  ];

  const uniqueYoutubeVideoAssetResourceNames = [
    ...new Set(youtubeVideoAssetResourceNames),
  ];

  if (uniqueYoutubeVideoAssetResourceNames.length > 0) {
    addAssetGroupLinks(
      operations,
      assetGroupTemporaryResourceName,
      "YOUTUBE_VIDEO",
      uniqueYoutubeVideoAssetResourceNames,
    );
  }

  // Add Search Theme signals to the newly created asset group.
  // These operations are appended to preserve the existing response indexes.
  for (const theme of searchThemes) {
    operations.push({
      assetGroupSignalOperation: {
        create: {
          assetGroup: assetGroupTemporaryResourceName,
          searchTheme: {
            text: theme.trim(),
          },
        },
      },
    });
  }

  return {
    valid: true,
    issues: [],
    campaignTemporaryResourceName,
    assetGroupTemporaryResourceName,
    operations,
  };
}

export async function createPerformanceMaxCampaign(
  options: CreatePerformanceMaxCampaignOptions,
): Promise<CreatePerformanceMaxCampaignResult> {
  const build = buildPerformanceMaxCampaignOperations(options.input);

  if (!build.valid) {
    throw new Error(
      `Performance Max campaign validation failed: ${build.issues.join(" ")}`,
    );
  }

  const requestFn = options.googleAdsRequestFn ?? googleAdsRequest;
  const validateOnly = options.validateOnly === true;

  const response =
    await requestFn<PerformanceMaxCampaignMutationResponse>(
      options.refreshToken,
      options.input.customerId,
      "googleAds:mutate",
      {
        method: "POST",
        body: JSON.stringify({
          mutateOperations: build.operations,
          partialFailure: false,
          validateOnly,
        }),
      },
    );

  if (validateOnly) {
    return {
      validationOnly: true,
      mutationResponse: response,
    };
  }

  const responses = response.mutateOperationResponses ?? [];

  const campaignResourceName =
    responses[0]?.campaignResult?.resourceName;

  const assetGroupOperationIndex =
    2 +
    options.input.assets.logos.length +
    options.input.campaignConversionGoals.length;

  const assetGroupResourceName =
    responses[assetGroupOperationIndex]?.assetGroupResult?.resourceName;

  const customerId = cleanCustomerId(options.input.customerId);

  if (
    typeof campaignResourceName !== "string" ||
    !new RegExp(`^customers/${customerId}/campaigns/\\d+$`).test(
      campaignResourceName,
    )
  ) {
    throw new Error(
      "Google Ads did not return a valid Performance Max campaign resource name.",
    );
  }

  if (
    typeof assetGroupResourceName !== "string" ||
    !new RegExp(`^customers/${customerId}/assetGroups/\\d+$`).test(
      assetGroupResourceName,
    )
  ) {
    throw new Error(
      "Google Ads did not return a valid Performance Max asset group resource name.",
    );
  }

  const expectedAssetGroupAssociationCount =
    options.input.assets.headlines.length +
    options.input.assets.longHeadlines.length +
    options.input.assets.descriptions.length +
    options.input.assets.landscapeImages.length +
    options.input.assets.squareImages.length +
    options.input.assets.portraitImages.length;

  const assetGroupAssociationResponses = responses.slice(
    assetGroupOperationIndex + 1,
    assetGroupOperationIndex + 1 +
      expectedAssetGroupAssociationCount,
  );

  const successfulAssetGroupAssociations =
    assetGroupAssociationResponses.filter(
      (mutationResponse) =>
        typeof mutationResponse.assetGroupAssetResult?.resourceName ===
          "string" &&
        mutationResponse.assetGroupAssetResult.resourceName.length > 0,
    );

  if (
    assetGroupAssociationResponses.length !==
      expectedAssetGroupAssociationCount ||
    successfulAssetGroupAssociations.length !==
      expectedAssetGroupAssociationCount
  ) {
    throw new Error(
      `Performance Max asset-group creative associations incomplete: expected ${expectedAssetGroupAssociationCount}, received ${successfulAssetGroupAssociations.length}.`,
    );
  }

  return {
    validationOnly: false,
    campaignResourceName,
    assetGroupResourceName,
    mutationResponse: response,
  };
}
