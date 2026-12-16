export const PRICING = {
  // Retained for historical one-time purchases and existing records.
  trial: {
    key: "trial",
    name: "Trial Plan",
    monthly: 499,
    yearly: 499,
  },

  starter: {
    key: "starter",
    name: "Starter",
    monthly: 1499,
    yearly: 1199,
  },

  growth: {
    key: "growth",
    name: "Growth",
    monthly: 4999,
    yearly: 3999,
  },

  pro: {
    key: "pro",
    name: "Pro",
    monthly: 9999,
    yearly: 7999,
  },

  custom: {
    key: "custom",
    name: "Custom",
    monthly: null,
    yearly: null,
  },
} as const;

export type PlanKey = keyof typeof PRICING;

export type BillingCycle = "monthly" | "yearly";

/**
 * Returns the actual amount that should be charged for a plan
 * and billing cycle.
 *
 * Monthly:
 * - Growth: ₹4,999
 * - Pro: ₹9,999
 *
 * Yearly:
 * - Growth: ₹47,988
 *   (₹3,999 × 12)
 *
 * - Pro: ₹95,988
 *   (₹7,999 × 12)
 *
 * Trial:
 * - ₹499 one-time
 *
 * Custom:
 * - Returns null because pricing is negotiated separately.
 *
 * IMPORTANT:
 * The yearly value stored in PRICING is the monthly-equivalent
 * display price, not the final annual payment amount.
 */
export function getPlanPrice(
  plan: PlanKey,
  billing: BillingCycle
): number | null {
  const pricing = PRICING[plan];

  if (!pricing) {
    throw new Error(`Invalid plan: ${plan}`);
  }

  if (isCustomPlan(plan)) {
    return null;
  }

  if (isOneTimePlan(plan)) {
    return pricing.monthly;
  }

  if (billing === "yearly") {
    return (pricing.yearly ?? 0) * 12;
  }

  return pricing.monthly;
}

/**
 * Returns the monthly-equivalent price displayed for a plan.
 *
 * Example:
 * - Growth monthly: ₹4,999
 * - Growth yearly equivalent: ₹3,999/month
 *
 * This should be used by pricing UI when displaying the
 * monthly-equivalent yearly price.
 */
export function getMonthlyEquivalentPrice(
  plan: PlanKey,
  billing: BillingCycle
): number | null {
  const pricing = PRICING[plan];

  if (!pricing) {
    throw new Error(`Invalid plan: ${plan}`);
  }

  if (isCustomPlan(plan)) {
    return null;
  }

  if (isOneTimePlan(plan)) {
    return pricing.monthly;
  }

  return billing === "yearly"
    ? pricing.yearly
    : pricing.monthly;
}

/**
 * Returns the total price for 12 months of yearly billing.
 *
 * Example:
 * - Growth: ₹47,988
 * - Pro: ₹95,988
 *
 * Trial and Custom return null because they do not use
 * a standard yearly subscription.
 */
export function getAnnualPrice(plan: PlanKey): number | null {
  const pricing = PRICING[plan];

  if (!pricing) {
    throw new Error(`Invalid plan: ${plan}`);
  }

  if (isOneTimePlan(plan) || isCustomPlan(plan)) {
    return null;
  }

  return (pricing.yearly ?? 0) * 12;
}

/**
 * Returns the display name for a plan.
 *
 * Examples:
 * - trial → Trial Plan
 * - growth → Growth
 * - pro → Pro
 * - custom → Custom
 */
export function getPlanName(plan: PlanKey): string {
  const pricing = PRICING[plan];

  if (!pricing) {
    throw new Error(`Invalid plan: ${plan}`);
  }

  return pricing.name;
}

/**
 * Returns whether a plan is a one-time purchase.
 */
export function isOneTimePlan(plan: PlanKey): boolean {
  return plan === "trial";
}

/**
 * Returns whether a plan is a recurring subscription.
 */
export function isSubscriptionPlan(plan: PlanKey): boolean {
  return (
    plan === "starter" ||
    plan === "growth" ||
    plan === "pro"
  );
}

/**
 * Returns whether a plan uses custom pricing.
 */
export function isCustomPlan(plan: PlanKey): boolean {
  return plan === "custom";
}