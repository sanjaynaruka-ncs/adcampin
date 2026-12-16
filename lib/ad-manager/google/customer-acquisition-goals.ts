export interface CustomerAcquisitionGoal {
  resourceName: string | null;
  goalType: string | null;
  optimizationEligibility: string | null;
}

export interface CustomerAcquisitionGoalDiscovery {
  found: boolean;
  eligible: boolean;
  goals: CustomerAcquisitionGoal[];
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return null;
  }

  return value as Record<string, unknown>;
}

function asNonEmptyString(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const normalized = value.trim();
  return normalized.length > 0 ? normalized : null;
}

/**
 * Parses a Google Ads search response without making API requests.
 * Eligibility is true only when Google explicitly returns ELIGIBLE.
 */
export function parseCustomerAcquisitionGoals(
  response: unknown,
): CustomerAcquisitionGoalDiscovery {
  const root = asRecord(response);
  const rows = Array.isArray(root?.results) ? root.results : [];
  const goals: CustomerAcquisitionGoal[] = [];

  for (const row of rows) {
    const rowRecord = asRecord(row);
    const goal = asRecord(rowRecord?.goal);

    if (!goal) {
      continue;
    }

    const goalType = asNonEmptyString(goal.goalType);

    if (goalType !== "NEW_CUSTOMER_ACQUISITION") {
      continue;
    }

    goals.push({
      resourceName: asNonEmptyString(goal.resourceName),
      goalType,
      optimizationEligibility: asNonEmptyString(
        goal.optimizationEligibility,
      ),
    });
  }

  return {
    found: goals.length > 0,
    eligible: goals.some(
      (goal) => goal.optimizationEligibility === "ELIGIBLE",
    ),
    goals,
  };
}

/**
 * Reads new-customer acquisition goals for a Google Ads customer.
 * This function performs a GAQL search only; it never mutates resources.
 */
export async function discoverCustomerAcquisitionGoals(
  refreshToken: string,
  customerId: string,
): Promise<CustomerAcquisitionGoalDiscovery> {
  const { googleAdsRequest } = await import("./client");

  const query = `
    SELECT
      goal.resource_name,
      goal.goal_type,
      goal.optimization_eligibility
    FROM goal
    WHERE goal.goal_type = NEW_CUSTOMER_ACQUISITION
  `;

  const response = await googleAdsRequest<unknown>(
    refreshToken,
    customerId,
    "googleAds:search",
    {
      method: "POST",
      body: JSON.stringify({ query }),
    },
  );

  return parseCustomerAcquisitionGoals(response);
}

