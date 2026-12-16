
import type { CustomerAcquisitionMode } from "./customer-acquisition";
import type { CustomerAcquisitionGoalDiscovery } from "./customer-acquisition-goals";

export interface CustomerAcquisitionReadinessInput {
  mode: CustomerAcquisitionMode;
  goals: CustomerAcquisitionGoalDiscovery;
  conversionTrackingVerified?: boolean;
  conversionValueReady?: boolean;
}

export interface CustomerAcquisitionReadinessResult {
  ready: boolean;
  code: string;
  error?: string;
}

/**
 * Evaluates prerequisites only. This does not configure or mutate Google Ads.
 */
export function validateCustomerAcquisitionReadiness(
  input: CustomerAcquisitionReadinessInput,
): CustomerAcquisitionReadinessResult {
  if (input.mode === "OBSERVE_NEW_CUSTOMERS") {
    return {
      ready: false,
      code: "OBSERVATION_WORKFLOW_NOT_IMPLEMENTED",
      error:
        "New-customer observation is not executable until its reporting workflow is implemented.",
    };
  }

  if (!input.goals.found || !input.goals.eligible) {
    return {
      ready: false,
      code: "ELIGIBLE_ACQUISITION_GOAL_REQUIRED",
      error:
        "Google Ads must return an eligible new-customer acquisition goal before this mode can be configured.",
    };
  }

  if (input.mode === "NEW_CUSTOMERS_ONLY") {
    return {
      ready: false,
      code: "NEW_CUSTOMERS_ONLY_WORKFLOW_NOT_IMPLEMENTED",
      error:
        "New-customer-only execution requires a verified Google Ads configuration workflow.",
    };
  }

  if (
    input.mode === "VALUE_BASED_BIDDING" &&
    (
      input.conversionTrackingVerified !== true ||
      input.conversionValueReady !== true
    )
  ) {
    return {
      ready: false,
      code: "VERIFIED_CONVERSION_VALUE_READINESS_REQUIRED",
      error:
        "Value-based acquisition requires verified conversion tracking and conversion-value readiness.",
    };
  }

  if (input.mode === "VALUE_BASED_BIDDING") {
    return {
      ready: false,
      code: "VALUE_BASED_ACQUISITION_WORKFLOW_NOT_IMPLEMENTED",
      error:
        "Prerequisites are present, but value-based acquisition execution has not been implemented.",
    };
  }

  return {
    ready: false,
    code: "CUSTOMER_ACQUISITION_MODE_UNSUPPORTED",
    error: "The requested customer acquisition mode is not supported.",
  };
}
