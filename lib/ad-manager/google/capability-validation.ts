import {
  getCampaignCapability,
  type GoogleAdsCampaignType,
} from "./capability-registry";

export type BiddingStrategy =
  | "MANUAL_CPC"
  | "MAXIMIZE_CLICKS"
  | "MAXIMIZE_CONVERSIONS"
  | "MAXIMIZE_INSTALLS"
  | "TARGET_CPA"
  | "TARGET_ROAS"
  | "MAXIMIZE_CONVERSION_VALUE"
  | "TARGET_CPV"
  | "UNKNOWN";

export interface CampaignValidationInput {
  campaignType: GoogleAdsCampaignType;
  biddingStrategy: BiddingStrategy;
  targetCpa?: number | null;
  targetRoas?: number | null;
  hasConversionConfiguration?: boolean;
}

export interface ValidationIssue {
  code: string;
  field: string;
  message: string;
}

export interface CampaignValidationResult {
  valid: boolean;
  issues: ValidationIssue[];
}

const SUPPORTED_STRATEGIES: Record<
  GoogleAdsCampaignType,
  readonly BiddingStrategy[]
> = {
  SEARCH: [
    "MANUAL_CPC",
    "MAXIMIZE_CLICKS",
    "MAXIMIZE_CONVERSIONS",
    "TARGET_CPA",
    "TARGET_ROAS",
    "MAXIMIZE_CONVERSION_VALUE",
  ],
  DISPLAY: [
    "MANUAL_CPC",
    "MAXIMIZE_CLICKS",
    "MAXIMIZE_CONVERSIONS",
    "TARGET_CPA",
    "TARGET_ROAS",
    "MAXIMIZE_CONVERSION_VALUE",
  ],
  PERFORMANCE_MAX: [
    "MAXIMIZE_CONVERSIONS",
    "TARGET_CPA",
    "TARGET_ROAS",
    "MAXIMIZE_CONVERSION_VALUE",
  ],
  DEMAND_GEN: [
    "MAXIMIZE_CLICKS",
  ],
  SHOPPING: [],
  APP: ["MAXIMIZE_INSTALLS"],
  VIDEO: [],
};

export function validateCampaignConfiguration(
  input: CampaignValidationInput,
): CampaignValidationResult {
  const issues: ValidationIssue[] = [];
  const capability = getCampaignCapability(input.campaignType);

  if (!capability.creationImplemented) {
    issues.push({
      code: "CAMPAIGN_EXECUTION_NOT_IMPLEMENTED",
      field: "campaignType",
      message:
        `${capability.label} campaign execution is not enabled in AdCampin yet.`,
    });
  }

  if (
    !SUPPORTED_STRATEGIES[input.campaignType].includes(
      input.biddingStrategy,
    )
  ) {
    issues.push({
      code: "BIDDING_STRATEGY_NOT_SUPPORTED",
      field: "biddingStrategy",
      message:
        `${input.biddingStrategy} is not in AdCampin's current ` +
        `validated strategy list for ${capability.label}.`,
    });
  }

  if (
    input.biddingStrategy === "TARGET_CPA" &&
    (
      input.targetCpa == null ||
      !Number.isFinite(input.targetCpa) ||
      input.targetCpa <= 0
    )
  ) {
    issues.push({
      code: "TARGET_CPA_REQUIRED",
      field: "targetCpa",
      message: "A positive target CPA amount is required.",
    });
  }

  if (
    input.biddingStrategy === "TARGET_ROAS" &&
    (
      input.targetRoas == null ||
      !Number.isFinite(input.targetRoas) ||
      input.targetRoas <= 0
    )
  ) {
    issues.push({
      code: "TARGET_ROAS_REQUIRED",
      field: "targetRoas",
      message: "A positive target ROAS value is required.",
    });
  }

  if (
    [
      "MAXIMIZE_CONVERSIONS",
      "TARGET_CPA",
      "TARGET_ROAS",
      "MAXIMIZE_CONVERSION_VALUE",
    ].includes(input.biddingStrategy) &&
    input.hasConversionConfiguration !== true
  ) {
    issues.push({
      code: "CONVERSION_CONFIGURATION_REQUIRED",
      field: "hasConversionConfiguration",
      message:
        "This bidding strategy requires verified conversion configuration.",
    });
  }

  return {
    valid: issues.length === 0,
    issues,
  };
}
