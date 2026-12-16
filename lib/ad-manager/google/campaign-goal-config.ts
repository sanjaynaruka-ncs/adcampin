import type { CustomerAcquisitionMode } from "./customer-acquisition";

export interface CampaignGoalConfigInput {
  mode: CustomerAcquisitionMode;
  campaignResourceName: string;
  goalResourceName: string;
}

export interface CampaignGoalConfigResult {
  valid: boolean;
  operation?: Record<string, unknown>;
  error?: string;
  code?: string;
}

/**
 * Builds a Google Ads API v25 CampaignGoalConfig operation.
 * This helper never sends API requests.
 */
export function buildCampaignGoalConfigOperation(
  input: CampaignGoalConfigInput,
): CampaignGoalConfigResult {
  const campaignResourceName = input.campaignResourceName.trim();
  const goalResourceName = input.goalResourceName.trim();

  if (
    !/^customers\/\d+\/campaigns\/\d+$/.test(campaignResourceName)
  ) {
    return {
      valid: false,
      code: "INVALID_CAMPAIGN_RESOURCE_NAME",
      error: "A valid Google Ads campaign resource name is required.",
    };
  }

  if (!/^customers\/\d+\/goals\/\d+$/.test(goalResourceName)) {
    return {
      valid: false,
      code: "INVALID_GOAL_RESOURCE_NAME",
      error: "A valid Google Ads goal resource name is required.",
    };
  }

  const campaignCustomerId = campaignResourceName.split("/")[1];
  const goalCustomerId = goalResourceName.split("/")[1];

  if (campaignCustomerId !== goalCustomerId) {
    return {
      valid: false,
      code: "CAMPAIGN_GOAL_CUSTOMER_MISMATCH",
      error: "The campaign and acquisition goal must belong to the same Google Ads customer.",
    };
  }

  if (input.mode !== "NEW_CUSTOMERS_ONLY") {
    return {
      valid: false,
      code: "ACQUISITION_MODE_NOT_SUPPORTED_BY_BUILDER",
      error:
        "This payload builder currently supports NEW_CUSTOMERS_ONLY only.",
    };
  }

  return {
    valid: true,
    operation: {
      create: {
        campaign: campaignResourceName,
        goal: goalResourceName,
        campaignNewCustomerAcquisitionSettings: {
          targetOption: "TARGET_SPECIFIC",
        },
      },
    },
  };
}
