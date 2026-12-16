
import { googleAdsRequest } from "./client";

interface GoogleAdsSearchRow {
  campaign?: {
    id?: string | number;
    name?: string;
    campaignBudget?: string;
  };
  campaignBudget?: {
    resourceName?: string;
    status?: string;
    amountMicros?: string | number;
  };
}

interface GoogleAdsSearchStreamBatch {
  results?: GoogleAdsSearchRow[];
}

export interface CampaignRecoveryVerificationInput {
  refreshToken: string;
  customerId: string;
  loginCustomerId?: string | null;
  campaignName: string;
  budgetResourceName: string;
  expectedDailyBudget: number;
}

export interface CampaignRecoveryVerificationResult {
  valid: boolean;
  reason: string | null;
  budgetResourceName: string;
  existingCampaignResourceName: string | null;
}

export async function verifyCampaignRecoveryResources(
  input: CampaignRecoveryVerificationInput,
): Promise<CampaignRecoveryVerificationResult> {
  const customerId = input.customerId.replace(/-/g, "").trim();
  const budgetResourceName = input.budgetResourceName.trim();
  const campaignName = input.campaignName.trim();

  const invalid = (
    reason: string,
    existingCampaignResourceName: string | null = null,
  ): CampaignRecoveryVerificationResult => ({
    valid: false,
    reason,
    budgetResourceName,
    existingCampaignResourceName,
  });

  if (!/^\d+$/.test(customerId)) {
    return invalid("A valid Google Ads customer ID is required.");
  }

  if (
    budgetResourceName !==
    `customers/${customerId}/campaignBudgets/${budgetResourceName.split("/").pop()}`
  ) {
    return invalid(
      "The recorded budget resource does not belong to this Google Ads customer.",
    );
  }

  if (!campaignName) {
    return invalid("The original campaign name is missing.");
  }

  if (
    !Number.isFinite(input.expectedDailyBudget) ||
    input.expectedDailyBudget < 100
  ) {
    return invalid("The expected daily budget is invalid.");
  }

  const budgetQuery = `
    SELECT
      campaign_budget.resource_name,
      campaign_budget.status,
      campaign_budget.amount_micros
    FROM campaign_budget
    WHERE campaign_budget.resource_name = '${budgetResourceName}'
    LIMIT 1
  `;

  let budgetResponse: GoogleAdsSearchStreamBatch[];

  try {
    budgetResponse = await googleAdsRequest<GoogleAdsSearchStreamBatch[]>(
      input.refreshToken,
      customerId,
      "googleAds:searchStream",
      {
        method: "POST",
        body: JSON.stringify({ query: budgetQuery }),
        loginCustomerId: input.loginCustomerId,
      },
    );
  } catch {
    return invalid(
      "Google Ads budget verification failed. Manual review is required; recovery is not safe.",
    );
  }

  const budgetRows = Array.isArray(budgetResponse)
    ? budgetResponse.flatMap((batch) => batch.results ?? [])
    : [];

  const budget = budgetRows.find(
    (row) => row.campaignBudget?.resourceName === budgetResourceName,
  )?.campaignBudget;

  if (!budget) {
    return invalid(
      "The recorded budget could not be verified in Google Ads.",
    );
  }

  if (budget.status !== "ENABLED") {
    return invalid(
      "The recorded budget is not enabled. Manual review is required.",
    );
  }

  const actualAmountMicros = Number(budget.amountMicros);
  const expectedAmountMicros = Math.round(
    input.expectedDailyBudget * 1_000_000,
  );

  if (
    !Number.isSafeInteger(actualAmountMicros) ||
    actualAmountMicros !== expectedAmountMicros
  ) {
    return invalid(
      "The recorded budget amount does not match the original daily budget. Manual review is required.",
    );
  }

  const escapedCampaignName = campaignName
    .replace(/\\/g, "\\\\")
    .replace(/'/g, "\\'");

  const campaignQuery = `
    SELECT
      campaign.id,
      campaign.name,
      campaign.campaign_budget
    FROM campaign
    WHERE campaign.name = '${escapedCampaignName}'
    LIMIT 10
  `;

  let campaignResponse: GoogleAdsSearchStreamBatch[];

  try {
    campaignResponse = await googleAdsRequest<GoogleAdsSearchStreamBatch[]>(
      input.refreshToken,
      customerId,
      "googleAds:searchStream",
      {
        method: "POST",
        body: JSON.stringify({ query: campaignQuery }),
        loginCustomerId: input.loginCustomerId,
      },
    );
  } catch {
    return invalid(
      "Google Ads campaign verification failed. The campaign may already exist; manual review is required.",
    );
  }

  const campaignRows = Array.isArray(campaignResponse)
    ? campaignResponse.flatMap((batch) => batch.results ?? [])
    : [];

  const matchingCampaigns = campaignRows.filter(
    (row) => row.campaign?.name === campaignName,
  );

  if (matchingCampaigns.length > 0) {
    const campaign = matchingCampaigns[0].campaign;
    const campaignId = campaign?.id;

    return invalid(
      "A campaign with the original name already exists. Do not retry automatically.",
      campaignId
        ? `customers/${customerId}/campaigns/${campaignId}`
        : null,
    );
  }

  return {
    valid: true,
    reason: null,
    budgetResourceName,
    existingCampaignResourceName: null,
  };
}
