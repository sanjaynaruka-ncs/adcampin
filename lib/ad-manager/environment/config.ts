import type { ExecutionEnvironment } from "./guard.ts";

export interface EnvironmentConfiguration {
  environment: ExecutionEnvironment | undefined;
  productionExecutionEnabled: boolean;
}

export type EnvironmentVariables = Record<string, string | undefined>;

export function readEnvironmentConfiguration(
  variables: EnvironmentVariables,
): EnvironmentConfiguration {
  const rawEnvironment = variables.ADCAMPIN_EXECUTION_ENVIRONMENT;

  const environment: ExecutionEnvironment | undefined =
    rawEnvironment === "TEST" || rawEnvironment === "PRODUCTION"
      ? rawEnvironment
      : undefined;

  return {
    environment,
    productionExecutionEnabled:
      variables.ADCAMPIN_PRODUCTION_EXECUTION_ENABLED === "true",
  };
}
