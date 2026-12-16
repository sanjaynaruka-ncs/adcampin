import {
  readEnvironmentConfiguration,
  type EnvironmentVariables,
} from "./config";

import {
  validateGoogleAdsAccountIdentity,
  type VerifiedGoogleAdsAccount,
} from "./account-verification";

import { checkExecutionEnvironment } from "./guard";

export interface ExecutionSafetyInput {
  environmentVariables: EnvironmentVariables;
  selectedCustomerId: string | undefined | null;
  verifiedAccount: VerifiedGoogleAdsAccount | null;
}

export interface ExecutionSafetyResult {
  allowed: boolean;
  environment: "TEST" | "PRODUCTION" | null;
  customerId: string | null;
  isTestAccount: boolean | null;
  reason: string;
}

export function evaluateExecutionSafety(
  input: ExecutionSafetyInput,
): ExecutionSafetyResult {
  const configuration = readEnvironmentConfiguration(
    input.environmentVariables,
  );

  const accountVerification = validateGoogleAdsAccountIdentity(
    input.selectedCustomerId,
    input.verifiedAccount,
  );

  if (!accountVerification.verified) {
    return {
      allowed: false,
      environment: configuration.environment ?? null,
      customerId: accountVerification.customerId,
      isTestAccount: accountVerification.isTestAccount,
      reason: accountVerification.reason,
    };
  }

  const guardResult = checkExecutionEnvironment({
    environment: configuration.environment,
    productionExecutionEnabled:
      configuration.productionExecutionEnabled,
    accountVerified: accountVerification.verified,
    accountIsTestAccount: accountVerification.isTestAccount,
  });

  return {
    allowed: guardResult.allowed,
    environment: guardResult.environment,
    customerId: accountVerification.customerId,
    isTestAccount: accountVerification.isTestAccount,
    reason: guardResult.reason,
  };
}