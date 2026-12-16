import { googleAdsRequest } from "./client";

export type ConversionTrackingObjective =
  | "sales"
  | "leads"
  | "traffic"
  | "local";

type GoogleAdsRequest = typeof googleAdsRequest;

interface GoogleAdsCustomer {
  conversionTrackingSetting?: {
    conversionTrackingStatus?: string;
    googleAdsConversionCustomer?: string;
    conversionTrackingId?: string | number;
  };
}

interface GoogleAdsConversionAction {
  id?: string | number;
  resourceName?: string;
  name?: string;
  category?: string;
  origin?: string;
  type?: string;
  status?: string;
  primaryForGoal?: boolean;
  includeInConversionsMetric?: boolean;
}

interface GoogleAdsCustomerConversionGoal {
  resourceName?: string;
  category?: string;
  origin?: string;
  biddable?: boolean;
}

interface GoogleAdsMetrics {
  allConversions?: number | string;
  conversionLastConversionDate?: string;
  conversionLastReceivedRequestDateTime?: string;
}

interface GoogleAdsRow {
  customer?: GoogleAdsCustomer;
  conversionAction?: GoogleAdsConversionAction;
  customerConversionGoal?: GoogleAdsCustomerConversionGoal;
  metrics?: GoogleAdsMetrics;
}

interface GoogleAdsSearchStreamBatch {
  results?: GoogleAdsRow[];
}

export interface ConversionGoalPair {
  category: string;
  origin: string;
  customerBiddable: boolean;
}

export interface ConversionTrackingAction {
  id: string | null;
  resourceName: string | null;
  name: string;
  category: string;
  origin: string;
  type: string;
  status: string;
  primaryForGoal: boolean;
  includeInConversionsMetric: boolean;
  allConversions: number;
  lastConversionDate: string | null;
  lastTagActivity: string | null;
}

export interface ConversionTrackingVerificationResult {
  valid: boolean;
  objective: ConversionTrackingObjective;
  conversionTrackingStatus: string | null;
  trackingStatusEnabled: boolean;
  conversionCustomerId: string | null;
  conversionConfigurationVerified: boolean;
  tagActivityObserved: boolean;
  recordedConversionsObserved: boolean;
  customerGoals: ConversionGoalPair[];
  eligibleGoalPairs: ConversionGoalPair[];
  eligibleActions: ConversionTrackingAction[];
  actions: ConversionTrackingAction[];
  reason: string | null;
}

const TRACKING_ENABLED_STATUSES = new Set([
  "CONVERSION_TRACKING_MANAGED_BY_SELF",
  "CONVERSION_TRACKING_MANAGED_BY_ANOTHER_MANAGER",
  "CONVERSION_TRACKING_MANAGED_BY_THIS_MANAGER",
]);

const LEAD_CATEGORIES = new Set([
  "SUBMIT_LEAD_FORM",
  "QUALIFIED_LEAD",
  "CONVERTED_LEAD",
  "CONTACT",
  "IMPORTED_LEAD",
  "PHONE_CALL_LEAD",
  "REQUEST_QUOTE",
  "BOOK_APPOINTMENT",
  "SIGNUP",
]);

const LOCAL_GOAL_PAIRS = new Set([
  "STORE_VISIT|STORE",
]);

function normalizeCustomerId(value: string): string {
  return value.replace(/-/g, "").trim();
}

function extractCustomerId(resourceName: string): string | null {
  const match = resourceName.match(/^customers\/(\d+)$/);
  return match?.[1] ?? null;
}

function extractRows(response: unknown): GoogleAdsRow[] {
  if (!Array.isArray(response)) {
    return [];
  }

  return response.flatMap((batch) => {
    if (
      typeof batch !== "object" ||
      batch === null ||
      !Array.isArray(
        (batch as GoogleAdsSearchStreamBatch).results,
      )
    ) {
      return [];
    }

    return (batch as GoogleAdsSearchStreamBatch).results ?? [];
  });
}

function toNumber(value: unknown): number {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : 0;
  }

  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }

  return 0;
}

function goalPairKey(category: string, origin: string): string {
  return `${category}|${origin}`;
}

function matchesObjective(
  category: string,
  origin: string,
  objective: ConversionTrackingObjective,
): boolean {
  const key = goalPairKey(category, origin);

  switch (objective) {
    case "sales":
      return key === "PURCHASE|WEBSITE";

    case "leads":
      return (
        LEAD_CATEGORIES.has(category) &&
        origin !== "UNKNOWN" &&
        origin !== "UNSPECIFIED"
      );

    case "traffic":
      return key === "PAGE_VIEW|WEBSITE";

    case "local":
      return LOCAL_GOAL_PAIRS.has(key);

    default:
      return false;
  }
}

function mapConversionAction(
  action: GoogleAdsConversionAction,
  metrics: GoogleAdsMetrics = {},
): ConversionTrackingAction {
  return {
    id: action.id == null ? null : String(action.id),
    resourceName: action.resourceName ?? null,
    name: action.name ?? "Unnamed conversion",
    category: action.category ?? "UNSPECIFIED",
    origin: action.origin ?? "UNSPECIFIED",
    type: action.type ?? "UNSPECIFIED",
    status: action.status ?? "UNKNOWN",
    primaryForGoal: action.primaryForGoal === true,
    includeInConversionsMetric:
      action.includeInConversionsMetric === true,
    allConversions: toNumber(metrics.allConversions),
    lastConversionDate:
      metrics.conversionLastConversionDate ?? null,
    lastTagActivity:
      metrics.conversionLastReceivedRequestDateTime ?? null,
  };
}

export async function verifyConversionTracking(
  input: {
    refreshToken: string;
    customerId: string;
    objective: ConversionTrackingObjective;
    loginCustomerId?: string | null;
  },
  request: GoogleAdsRequest = googleAdsRequest,
): Promise<ConversionTrackingVerificationResult> {
  const customerId = normalizeCustomerId(input.customerId);

  const invalid = (
    reason: string,
    status: string | null = null,
    conversionCustomerId: string | null = null,
  ): ConversionTrackingVerificationResult => ({
    valid: false,
    objective: input.objective,
    conversionTrackingStatus: status,
    trackingStatusEnabled: false,
    conversionCustomerId,
    conversionConfigurationVerified: false,
    tagActivityObserved: false,
    recordedConversionsObserved: false,
    customerGoals: [],
    eligibleGoalPairs: [],
    eligibleActions: [],
    actions: [],
    reason,
  });

  if (!/^\d+$/.test(customerId)) {
    return invalid("A valid Google Ads customer ID is required.");
  }

  if (!input.refreshToken?.trim()) {
    return invalid("A Google Ads refresh token is required.");
  }

  if (
    !["sales", "leads", "traffic", "local"].includes(
      input.objective,
    )
  ) {
    return invalid("A supported Performance Max objective is required.");
  }

  const customerQuery = `
    SELECT
      customer.id,
      customer.conversion_tracking_setting.conversion_tracking_status,
      customer.conversion_tracking_setting.google_ads_conversion_customer,
      customer.conversion_tracking_setting.conversion_tracking_id
    FROM customer
    LIMIT 1
  `;

  const customerResponse = await request<GoogleAdsSearchStreamBatch[]>(
    input.refreshToken,
    customerId,
    "googleAds:searchStream",
    {
      method: "POST",
      body: JSON.stringify({ query: customerQuery }),
      loginCustomerId: input.loginCustomerId,
    },
  );

  const customer = extractRows(customerResponse)
    .find((row) => row.customer?.conversionTrackingSetting)
    ?.customer;

  const trackingSetting = customer?.conversionTrackingSetting;
  const trackingStatus =
    trackingSetting?.conversionTrackingStatus ?? null;

  const conversionCustomerResource =
    trackingSetting?.googleAdsConversionCustomer ?? "";

  const conversionCustomerId = extractCustomerId(
    conversionCustomerResource,
  );

  const trackingStatusEnabled =
    trackingStatus !== null &&
    TRACKING_ENABLED_STATUSES.has(trackingStatus);
  const inspectionCustomerId = conversionCustomerId ?? customerId;

  const goalsQuery = `
    SELECT
      customer_conversion_goal.resource_name,
      customer_conversion_goal.category,
      customer_conversion_goal.origin,
      customer_conversion_goal.biddable
    FROM customer_conversion_goal
  `;

  const goalsResponse = await request<GoogleAdsSearchStreamBatch[]>(
    input.refreshToken,
    inspectionCustomerId,
    "googleAds:searchStream",
    {
      method: "POST",
      body: JSON.stringify({ query: goalsQuery }),
    },
  );

  const customerGoals = extractRows(goalsResponse)
    .filter(
      (
        row,
      ): row is GoogleAdsRow & {
        customerConversionGoal: GoogleAdsCustomerConversionGoal;
      } => Boolean(row.customerConversionGoal),
    )
    .map((row) => ({
      category:
        row.customerConversionGoal.category ?? "UNSPECIFIED",
      origin:
        row.customerConversionGoal.origin ?? "UNSPECIFIED",
      customerBiddable:
        row.customerConversionGoal.biddable === true,
    }));

  const actionQuery = `
    SELECT
      conversion_action.id,
      conversion_action.resource_name,
      conversion_action.name,
      conversion_action.category,
      conversion_action.origin,
      conversion_action.type,
      conversion_action.status,
      conversion_action.primary_for_goal,
      conversion_action.include_in_conversions_metric,
      metrics.all_conversions,
      metrics.conversion_last_conversion_date,
      metrics.conversion_last_received_request_date_time
    FROM conversion_action
    WHERE conversion_action.status != 'REMOVED'
    ORDER BY conversion_action.name
  `;

  const actionResponse = await request<GoogleAdsSearchStreamBatch[]>(
    input.refreshToken,
    inspectionCustomerId,
    "googleAds:searchStream",
    {
      method: "POST",
      body: JSON.stringify({ query: actionQuery }),
    },
  );

  const actions = extractRows(actionResponse)
    .filter(
      (
        row,
      ): row is GoogleAdsRow & {
        conversionAction: GoogleAdsConversionAction;
      } => Boolean(row.conversionAction),
    )
    .map((row) =>
      mapConversionAction(
        row.conversionAction,
        row.metrics,
      ),
    );

  const eligibleGoalPairs = customerGoals.filter((goal) => {
    return (
      matchesObjective(
        goal.category,
        goal.origin,
        input.objective,
      ) &&
      goal.customerBiddable
    );
  });

  const eligibleGoalKeys = new Set(
    eligibleGoalPairs.map((goal) =>
      goalPairKey(goal.category, goal.origin),
    ),
  );

  const eligibleActions = actions.filter(
    (action) =>
      action.status === "ENABLED" &&
      action.primaryForGoal === true &&
      eligibleGoalKeys.has(
        goalPairKey(action.category, action.origin),
      ),
  );

  const conversionConfigurationVerified =
    trackingStatusEnabled &&
    conversionCustomerId !== null &&
    eligibleGoalPairs.length > 0 &&
    eligibleActions.length > 0;

  const tagActivityObserved = eligibleActions.some(
    (action) => Boolean(action.lastTagActivity),
  );

  const recordedConversionsObserved = eligibleActions.some(
    (action) => action.allConversions > 0,
  );

  return {
    valid: conversionConfigurationVerified,
    objective: input.objective,
    conversionTrackingStatus: trackingStatus,
    trackingStatusEnabled,
    conversionCustomerId,
    conversionConfigurationVerified,
    tagActivityObserved,
    recordedConversionsObserved,
    customerGoals,
    eligibleGoalPairs,
    eligibleActions,
    actions,
    reason: conversionConfigurationVerified
      ? null
      : !trackingStatusEnabled
        ? "Google Ads conversion tracking is not enabled. Existing goals and conversion actions were inspected, but tracking configuration cannot be verified."
        : !conversionCustomerId
          ? "Google Ads did not return a valid conversion-owning customer."
          : eligibleGoalPairs.length === 0
            ? `No matching customer conversion goal was found for the ${input.objective} objective.`
            : eligibleActions.length === 0
              ? `No enabled primary conversion action matching the customer goal was found for the ${input.objective} objective.`
              : "Conversion configuration could not be verified.",
  };
}