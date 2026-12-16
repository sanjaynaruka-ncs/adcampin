export type ExecutionEnvironment = "TEST" | "PRODUCTION";

export interface EnvironmentGuardInput {
  environment: string | undefined;
  productionExecutionEnabled: boolean;
  accountVerified: boolean;
  accountIsTestAccount: boolean | null;
}

export interface EnvironmentGuardResult {
  allowed: boolean;
  environment: ExecutionEnvironment | null;
  reason: string;
}

export function checkExecutionEnvironment(
  input: EnvironmentGuardInput,
): EnvironmentGuardResult {
  const environment = input.environment;

  if (environment !== "TEST" && environment !== "PRODUCTION") {
    return {
      allowed: false,
      environment: null,
      reason: "Execution environment is missing or invalid. Execution is blocked.",
    };
  }

  if (!input.accountVerified) {
    return {
      allowed: false,
      environment,
      reason: "Google Ads account identity has not been verified. Execution is blocked.",
    };
  }

  if (input.accountIsTestAccount === null) {
    return {
      allowed: false,
      environment,
      reason: "Google Ads account test status could not be verified. Execution is blocked.",
    };
  }

  if (environment === "TEST") {
    if (input.accountIsTestAccount !== true) {
      return {
        allowed: false,
        environment,
        reason: "TEST environment requires a verified Google Ads test account.",
      };
    }

    return {
      allowed: true,
      environment,
      reason: "Verified Google Ads test account. TEST execution is permitted.",
    };
  }

  if (input.accountIsTestAccount !== false) {
    return {
      allowed: false,
      environment,
      reason: "PRODUCTION environment requires a verified non-test Google Ads account.",
    };
  }

  if (input.productionExecutionEnabled !== true) {
    return {
      allowed: false,
      environment,
      reason: "Production execution is disabled by the safety kill switch.",
    };
  }

  return {
    allowed: true,
    environment,
    reason: "Production account verified and production execution explicitly enabled.",
  };
}
