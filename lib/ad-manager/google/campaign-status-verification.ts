import { googleAdsRequest } from "./client";

type GoogleAdsCampaignStatus = "ENABLED" | "PAUSED";

interface GoogleAdsSearchRow {
  campaign?: {
    id?: string | number;
    status?: string;
  };
}

interface GoogleAdsSearchStreamBatch {
  results?: GoogleAdsSearchRow[];
}

export interface CampaignStatusVerificationInput {
  refreshToken: string;
  customerId: string;
  campaignId: string;
  loginCustomerId?: string | null;
}

export interface CampaignStatusVerificationResult {
  valid: boolean;
  status: GoogleAdsCampaignStatus | null;
  reason: string | null;
}

export async function verifyGoogleAdsCampaignStatus(
  input: CampaignStatusVerificationInput,
  request: typeof googleAdsRequest = googleAdsRequest,
): Promise<CampaignStatusVerificationResult> {
  const customerId = input.customerId.replace(/-/g, "").trim();
  const campaignId = input.campaignId.trim();

  const invalid = (
    reason: string,
  ): CampaignStatusVerificationResult => ({
    valid: false,
    status: null,
    reason,
  });

  if (!/^\d+$/.test(customerId)) {
    return invalid("A valid Google Ads customer ID is required.");
  }

  if (!/^\d+$/.test(campaignId)) {
    return invalid("A valid Google Ads campaign ID is required.");
  }

  const query = `
    SELECT
      campaign.id,
      campaign.status
    FROM campaign
    WHERE campaign.id = ${campaignId}
    LIMIT 1
  `;

  let response: GoogleAdsSearchStreamBatch[];

  try {
    response = await request<GoogleAdsSearchStreamBatch[]>(
      input.refreshToken,
      customerId,
      "googleAds:searchStream",
      {
        method: "POST",
        body: JSON.stringify({ query }),
        loginCustomerId: input.loginCustomerId,
      },
    );
  } catch {
    return invalid(
      "Google Ads campaign status verification failed. Manual reconciliation is required.",
    );
  }

  const rows = Array.isArray(response)
    ? response.flatMap((batch) => batch.results ?? [])
    : [];

  const campaign = rows.find(
    (row) => String(row.campaign?.id ?? "") === campaignId,
  )?.campaign;

  if (!campaign) {
    return invalid(
      "The campaign could not be verified in Google Ads.",
    );
  }

  if (campaign.status !== "ENABLED" && campaign.status !== "PAUSED") {
    return invalid(
      `Google Ads returned an unsupported campaign status: ${campaign.status ?? "unknown"}.`,
    );
  }

  return {
    valid: true,
    status: campaign.status,
    reason: null,
  };
}
