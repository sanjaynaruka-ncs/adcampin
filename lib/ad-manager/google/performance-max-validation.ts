import {
  validatePerformanceMaxAssets,
  type PerformanceMaxAssets,
  type PerformanceMaxAssetIssue,
} from "./performance-max-assets";

export type PerformanceMaxBiddingStrategy =
  | "MAXIMIZE_CONVERSIONS"
  | "TARGET_CPA"
  | "TARGET_ROAS"
  | "MAXIMIZE_CONVERSION_VALUE";

export interface PerformanceMaxExecutionInput {
  campaignName: string;
  dailyBudgetMicros: number;
  biddingStrategy: string;
  assets: PerformanceMaxAssets;
  conversionConfigurationVerified: boolean;
  targetCpaMicros?: number;
  targetRoas?: number;
}

export interface PerformanceMaxExecutionValidation {
  valid: boolean;
  issues: Array<{
    code: string;
    field: string;
    message: string;
  }>;
}

const SUPPORTED_BIDDING_STRATEGIES =
  new Set<PerformanceMaxBiddingStrategy>([
    "MAXIMIZE_CONVERSIONS",
    "TARGET_CPA",
    "TARGET_ROAS",
    "MAXIMIZE_CONVERSION_VALUE",
  ]);

export function validatePerformanceMaxExecutionInput(
  input: PerformanceMaxExecutionInput,
): PerformanceMaxExecutionValidation {
  const issues: PerformanceMaxExecutionValidation["issues"] = [];

  if (!input.campaignName.trim()) {
    issues.push({
      code: "CAMPAIGN_NAME_REQUIRED",
      field: "campaignName",
      message: "A campaign name is required.",
    });
  }

  if (
    !Number.isSafeInteger(input.dailyBudgetMicros) ||
    input.dailyBudgetMicros <= 0
  ) {
    issues.push({
      code: "DAILY_BUDGET_INVALID",
      field: "dailyBudgetMicros",
      message: "Daily budget must be a positive integer in micros.",
    });
  }

  const strategy = input.biddingStrategy.trim().toUpperCase();

  if (
    !SUPPORTED_BIDDING_STRATEGIES.has(
      strategy as PerformanceMaxBiddingStrategy,
    )
  ) {
    issues.push({
      code: "BIDDING_STRATEGY_UNSUPPORTED",
      field: "biddingStrategy",
      message: "The selected Performance Max bidding strategy is unsupported.",
    });
  } else if (!input.conversionConfigurationVerified) {
    issues.push({
      code: "CONVERSION_CONFIGURATION_UNVERIFIED",
      field: "conversionConfigurationVerified",
      message:
        "Verify Google Ads conversion configuration before enabling this bidding strategy.",
    });
  }

  if (
    strategy === "TARGET_CPA" &&
    (!Number.isSafeInteger(input.targetCpaMicros) ||
      (input.targetCpaMicros ?? 0) <= 0)
  ) {
    issues.push({
      code: "TARGET_CPA_INVALID",
      field: "targetCpaMicros",
      message: "Target CPA must be a positive integer in micros.",
    });
  }

  if (
    strategy === "TARGET_ROAS" &&
    (!Number.isFinite(input.targetRoas) ||
      (input.targetRoas ?? 0) <= 0)
  ) {
    issues.push({
      code: "TARGET_ROAS_INVALID",
      field: "targetRoas",
      message: "Target ROAS must be a positive number.",
    });
  }

  const assetResult = validatePerformanceMaxAssets(input.assets);

  for (const issue of assetResult.issues as PerformanceMaxAssetIssue[]) {
    issues.push({
      code: issue.code,
      field: String(issue.field),
      message: issue.message,
    });
  }

  return {
    valid: issues.length === 0,
    issues,
  };
}
