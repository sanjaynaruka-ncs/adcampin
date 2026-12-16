
import {
  validateSearchAdAssets,
  type SearchAdAssets,
} from "./search-ad-assets";

export interface SearchResourceBuilderInput {
  campaignResourceName: string;
  campaignName: string;
  assets: SearchAdAssets;
}

export interface SearchAdGroupInput {
  adGroupResourceName: string;
  assets: SearchAdAssets;
}

export interface GoogleAdsMutateOperation {
  create: Record<string, unknown>;
}

export interface SearchResourceBuilderResult {
  valid: boolean;
  issues: string[];
  adGroupOperation?: GoogleAdsMutateOperation;
  keywordCriterionOperations?: GoogleAdsMutateOperation[];
  adGroupAdOperation?: GoogleAdsMutateOperation;
}

function isResourceName(value: string): boolean {
  return value.trim().length > 0 && !/\s/.test(value);
}

function normalizeName(value: string, maxLength = 255): string {
  return value.trim().slice(0, maxLength);
}

/**
 * Builds the paused Search ad group create operation.
 * No Google Ads API calls are performed here.
 */
export function buildSearchAdGroupOperation(
  input: Pick<SearchResourceBuilderInput, "campaignResourceName" | "campaignName">,
): SearchResourceBuilderResult {
  const campaignResourceName = input.campaignResourceName.trim();
  const campaignName = normalizeName(input.campaignName);

  const issues: string[] = [];

  if (!isResourceName(campaignResourceName)) {
    issues.push("A valid campaign resource name is required.");
  }

  if (!campaignName) {
    issues.push("A campaign name is required.");
  }

  if (issues.length > 0) {
    return { valid: false, issues };
  }

  return {
    valid: true,
    issues: [],
    adGroupOperation: {
      create: {
        campaign: campaignResourceName,
        name: normalizeName(`${campaignName} - Search Ad Group`),
        status: "ENABLED",
        type: "SEARCH_STANDARD",
      },
    },
  };
}

/**
 * Builds keyword criteria and a paused responsive search ad after
 * Google Ads has returned the created ad group's resource name.
 */
export function buildSearchAdGroupChildOperations(
  input: SearchAdGroupInput,
): SearchResourceBuilderResult {
  const adGroupResourceName = input.adGroupResourceName.trim();
  const validation = validateSearchAdAssets(input.assets);

  const issues = validation.issues.map(
    (issue) => `${issue.field}: ${issue.message}`,
  );

  if (!isResourceName(adGroupResourceName)) {
    issues.push("A valid ad group resource name is required.");
  }

  if (issues.length > 0) {
    return { valid: false, issues };
  }

  return {
    valid: true,
    issues: [],
    keywordCriterionOperations: input.assets.keywords.map((keyword) => ({
      create: {
        adGroup: adGroupResourceName,
        status: "ENABLED",
        keyword: {
          text: keyword.text.trim(),
          matchType: keyword.matchType,
        },
      },
    })),
    adGroupAdOperation: {
      create: {
        adGroup: adGroupResourceName,
        status: "ENABLED",
        ad: {
          finalUrls: [input.assets.finalUrl.trim()],
          responsiveSearchAd: {
            headlines: input.assets.headlines.map((text) => ({
              text: text.trim(),
            })),
            descriptions: input.assets.descriptions.map((text) => ({
              text: text.trim(),
            })),
          },
        },
      },
    },
  };
}
