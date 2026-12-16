
import { googleAdsRequest } from "./client";

export type PerformanceMaxAssetFieldType =
  | "BUSINESS_NAME"
  | "HEADLINE"
  | "LONG_HEADLINE"
  | "DESCRIPTION"
  | "MARKETING_IMAGE"
  | "SQUARE_MARKETING_IMAGE"
  | "PORTRAIT_MARKETING_IMAGE"
  | "LOGO";

export interface PerformanceMaxAssetGroupResources {
  headlines: string[];
  longHeadlines: string[];
  descriptions: string[];
  landscapeImages: string[];
  squareImages: string[];
  portraitImages: string[];
}

export interface PerformanceMaxAssetGroupInput {
  customerId: string;
  campaignResourceName: string;
  assetGroupName: string;
  finalUrl: string;
  assets: PerformanceMaxAssetGroupResources;
}

export interface GoogleAdsMutateOperation {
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
      fieldType: PerformanceMaxAssetFieldType;
    };
  };
}

export interface PerformanceMaxAssetGroupBuildResult {
  valid: boolean;
  issues: string[];
  assetGroupResourceName?: string;
  operations: GoogleAdsMutateOperation[];
}

export interface PerformanceMaxAssetGroupMutationResponse {
  mutateOperationResponses?: Array<{
    assetGroupResult?: {
      resourceName?: string;
    };
    assetGroupAssetResult?: {
      resourceName?: string;
    };
  }>;
}

export interface CreatePerformanceMaxAssetGroupOptions {
  input: PerformanceMaxAssetGroupInput;
  refreshToken: string;
  googleAdsRequestFn?: typeof googleAdsRequest;
}

export interface CreatePerformanceMaxAssetGroupResult {
  assetGroupResourceName: string;
  mutationResponse: PerformanceMaxAssetGroupMutationResponse;
}

const ASSET_RESOURCE_NAME_PATTERN =
  /^customers\/\d+\/assets\/\d+$/;

function cleanCustomerId(customerId: string): string {
  return customerId.replace(/-/g, "").trim();
}

function isValidAssetResourceName(value: string): boolean {
  return ASSET_RESOURCE_NAME_PATTERN.test(value);
}

export function buildPerformanceMaxAssetGroupOperations(
  input: PerformanceMaxAssetGroupInput,
): PerformanceMaxAssetGroupBuildResult {
  const issues: string[] = [];
  const customerId = cleanCustomerId(input.customerId);

  if (!/^\d+$/.test(customerId)) {
    issues.push("A valid Google Ads customer ID is required.");
  }

  if (
    !/^customers\/\d+\/campaigns\/\d+$/.test(
      input.campaignResourceName,
    ) ||
    !input.campaignResourceName.startsWith(
      `customers/${customerId}/campaigns/`,
    )
  ) {
    issues.push(
      "The campaign resource must belong to the specified customer.",
    );
  }

  if (!input.assetGroupName.trim()) {
    issues.push("An asset group name is required.");
  }

  let finalUrlIsValid = false;

  try {
    const url = new URL(input.finalUrl);
    finalUrlIsValid =
      url.protocol === "https:" &&
      Boolean(url.hostname) &&
      !url.username &&
      !url.password;
  } catch {
    finalUrlIsValid = false;
  }

  if (!finalUrlIsValid) {
    issues.push("The final URL must be a valid HTTPS URL.");
  }

  const assets = input.assets;

  const assetLists: Array<{
    field: string;
    resources: string[];
    minimum: number;
    maximum: number;
    fieldType: PerformanceMaxAssetFieldType;
  }> = [
    {
      field: "headlines",
      resources: assets.headlines,
      minimum: 3,
      maximum: 15,
      fieldType: "HEADLINE",
    },
    {
      field: "longHeadlines",
      resources: assets.longHeadlines,
      minimum: 1,
      maximum: 5,
      fieldType: "LONG_HEADLINE",
    },
    {
      field: "descriptions",
      resources: assets.descriptions,
      minimum: 2,
      maximum: 5,
      fieldType: "DESCRIPTION",
    },
    {
      field: "landscapeImages",
      resources: assets.landscapeImages,
      minimum: 1,
      maximum: 20,
      fieldType: "MARKETING_IMAGE",
    },
    {
      field: "squareImages",
      resources: assets.squareImages,
      minimum: 1,
      maximum: 20,
      fieldType: "SQUARE_MARKETING_IMAGE",
    },
    {
      field: "portraitImages",
      resources: assets.portraitImages,
      minimum: 0,
      maximum: 20,
      fieldType: "PORTRAIT_MARKETING_IMAGE",
    },
  ];

  for (const list of assetLists) {
    if (
      list.resources.length < list.minimum ||
      list.resources.length > list.maximum
    ) {
      issues.push(
        `${list.field} must contain between ${list.minimum} and ${list.maximum} assets.`,
      );
    }

    for (const resourceName of list.resources) {
      if (
        typeof resourceName !== "string" ||
        !isValidAssetResourceName(resourceName) ||
        !resourceName.startsWith(`customers/${customerId}/assets/`)
      ) {
        issues.push(
          `${list.field} contains an invalid or mismatched asset resource name.`,
        );
        break;
      }
    }
  }

  if (issues.length > 0) {
    return { valid: false, issues, operations: [] };
  }

  const assetGroupResourceName =
    `customers/${customerId}/assetGroups/-1`;

  const operations: GoogleAdsMutateOperation[] = [
    {
      assetGroupOperation: {
        create: {
          resourceName: assetGroupResourceName,
          campaign: input.campaignResourceName,
          name: input.assetGroupName.trim(),
          finalUrls: [input.finalUrl.trim()],
          status: "PAUSED",
        },
      },
    },
  ];

  for (const list of assetLists) {
    for (const asset of list.resources) {
      operations.push({
        assetGroupAssetOperation: {
          create: {
            assetGroup: assetGroupResourceName,
            asset,
            fieldType: list.fieldType,
          },
        },
      });
    }
  }

  return {
    valid: true,
    issues: [],
    assetGroupResourceName,
    operations,
  };
}

export async function createPerformanceMaxAssetGroup(
  options: CreatePerformanceMaxAssetGroupOptions,
): Promise<CreatePerformanceMaxAssetGroupResult> {
  const buildResult = buildPerformanceMaxAssetGroupOperations(
    options.input,
  );

  if (!buildResult.valid || !buildResult.assetGroupResourceName) {
    throw new Error(
      `Performance Max asset group validation failed: ${buildResult.issues.join(" ")}`,
    );
  }

  const requestFn = options.googleAdsRequestFn ?? googleAdsRequest;

  const response =
    await requestFn<PerformanceMaxAssetGroupMutationResponse>(
      options.refreshToken,
      options.input.customerId,
      "googleAds:mutate",
      {
        method: "POST",
        body: JSON.stringify({
          mutateOperations: buildResult.operations,
          partialFailure: false,
          validateOnly: false,
        }),
      },
    );

  const mutationResponses = response.mutateOperationResponses ?? [];

  const createdResourceName =
    mutationResponses[0]?.assetGroupResult?.resourceName;

  if (
    typeof createdResourceName !== "string" ||
    !createdResourceName.startsWith(
      `customers/${cleanCustomerId(options.input.customerId)}/assetGroups/`,
    )
  ) {
    throw new Error(
      "Google Ads did not return a valid asset group resource name.",
    );
  }

  const expectedAssociationCount = buildResult.operations.length - 1;
  const successfulAssociationResponses = mutationResponses
    .slice(1)
    .filter(
      (mutationResponse) =>
        typeof mutationResponse.assetGroupAssetResult?.resourceName ===
        "string" &&
        mutationResponse.assetGroupAssetResult.resourceName.length > 0,
    );

  if (
    mutationResponses.length !== buildResult.operations.length ||
    successfulAssociationResponses.length !== expectedAssociationCount
  ) {
    throw new Error(
            `Performance Max asset-group associations incomplete: expected ${expectedAssociationCount}, received ${successfulAssociationResponses.length}.`,
    );
  }

  return {
    assetGroupResourceName: createdResourceName,
    mutationResponse: response,
  };
}
