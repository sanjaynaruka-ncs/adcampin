/**
 * Valid states for a Google Ads campaign creation operation.
 */
export type CampaignOperationStatus =
  | "pending"
  | "budget_created"
  | "campaign_created"
  | "completed"
  | "failed"
  | "needs_reconciliation";

/**
 * Decision to make when a request reuses an existing idempotency key.
 */
export type DuplicateOperationDecision =
  | "RETURN_EXISTING_CAMPAIGN"
  | "BLOCK_RETRY";

/**
 * Checks a runtime value against the operation states supported by the
 * database constraint. Unknown values must never authorize a duplicate return.
 */
export function isCampaignOperationStatus(
  value: unknown,
): value is CampaignOperationStatus {
  return (
    value === "pending" ||
    value === "budget_created" ||
    value === "campaign_created" ||
    value === "completed" ||
    value === "failed" ||
    value === "needs_reconciliation"
  );
}

/**
 * Determines how to handle a duplicate campaign-creation request.
 *
 * A completed operation may return its previously saved campaign.
 * Every other valid state must block a retry until the existing operation
 * has been checked. Runtime validation should be performed before calling
 * this function when the status originates from a database or external input.
 */
export function decideDuplicateCampaignOperation(
  status: CampaignOperationStatus,
): DuplicateOperationDecision {
  if (status === "completed") {
    return "RETURN_EXISTING_CAMPAIGN";
  }

  return "BLOCK_RETRY";
}

/**
 * Executes a callback only when a duplicate operation is explicitly marked
 * completed and its status is valid.
 *
 * The callback is intended for returning an already verified, saved campaign.
 * It must not perform campaign-creation mutations.
 *
 * For every other status, including missing or unknown values, the callback
 * is not executed. The caller can safely return a conflict or reconciliation
 * response instead.
 */
export async function handleDuplicateCampaignOperation<T>(
  status: unknown,
  returnExistingCampaign: () => Promise<T> | T,
): Promise<
  | { decision: "RETURN_EXISTING_CAMPAIGN"; value: T }
  | { decision: "BLOCK_RETRY" }
> {
  if (!isCampaignOperationStatus(status)) {
    return { decision: "BLOCK_RETRY" };
  }

  const decision = decideDuplicateCampaignOperation(status);

  if (decision === "BLOCK_RETRY") {
    return { decision: "BLOCK_RETRY" };
  }

  return {
    decision: "RETURN_EXISTING_CAMPAIGN",
    value: await returnExistingCampaign(),
  };
}
export interface FailedCampaignRecoveryInput {
  operation: {
    status: unknown;
    organization_id: unknown;
    user_id: unknown;
    ad_account_id: unknown;
    customer_id: unknown;
    campaign_resource_name: unknown;
    budget_resource_name: unknown;
    reconciliation_required: unknown;
    error_message: unknown;
    metadata: unknown;
  };
  expected: {
    organizationId: string;
    userId: string;
    adAccountId: string;
    customerId: string;
    campaignName: string;
    campaignType: string;
    dailyBudget: number;
    biddingStrategy: string;
    startDate: string;
    endDate: string | null;
    noEndDate: boolean;
  };
}

/**
 * Authorizes only the narrowly defined recovery of a failed campaign request
 * whose budget was recorded and whose campaign mutation was rejected.
 * This does not replace live Google Ads resource verification.
 */
export function isEligibleForFailedCampaignRecovery(
  input: FailedCampaignRecoveryInput,
): boolean {
  const { operation, expected } = input;

    // PMax, Shopping, and App campaigns require dedicated recovery
    // handling because child resources can be partially created.
    if (
      expected.campaignType === "PERFORMANCE_MAX" ||
      expected.campaignType === "SHOPPING" ||
      expected.campaignType === "MULTI_CHANNEL" ||
      expected.campaignType === "APP"
    ) {
      return false;
    }

  if (
    operation.status !== "failed" ||
    operation.organization_id !== expected.organizationId ||
    operation.user_id !== expected.userId ||
    operation.ad_account_id !== expected.adAccountId ||
    operation.customer_id !== expected.customerId ||
    operation.campaign_resource_name !== null ||
    typeof operation.budget_resource_name !== "string" ||
    operation.budget_resource_name.trim() === "" ||
    operation.reconciliation_required !== false ||
    typeof operation.error_message !== "string" ||
    !operation.error_message.includes("HTTP 400")
  ) {
    return false;
  }

  if (
    !Number.isFinite(expected.dailyBudget) ||
    expected.dailyBudget < 100
  ) {
    return false;
  }

  if (
    !operation.metadata ||
    typeof operation.metadata !== "object" ||
    Array.isArray(operation.metadata)
  ) {
    return false;
  }

  const metadata = operation.metadata as Record<string, unknown>;

  return (
    metadata.campaign_name === expected.campaignName &&
    metadata.campaign_type === expected.campaignType &&
    metadata.daily_budget === expected.dailyBudget &&
      metadata.bidding_strategy === expected.biddingStrategy &&
      metadata.start_date === expected.startDate &&
      metadata.end_date === expected.endDate &&
      metadata.no_end_date === expected.noEndDate
  );
}
