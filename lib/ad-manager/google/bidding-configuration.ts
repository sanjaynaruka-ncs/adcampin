
import {
  normalizeBiddingStrategy,
} from "./bidding-strategy-normalizer";

export interface BiddingConfigurationResult {
  valid: boolean;
  strategy: string;
  configuration?: Record<string, unknown>;
  error?: string;
}

export interface PerformanceMaxBiddingOptions {
  conversionConfigurationVerified?: boolean;
  deferConversionVerification?: boolean;
  targetCpaMicros?: number;
  targetRoas?: number;
}

export function buildValidatedBiddingConfiguration(
  campaignType: string,
  value: unknown,
  options: PerformanceMaxBiddingOptions = {},
): BiddingConfigurationResult {
  const strategy = normalizeBiddingStrategy(value);

  if (strategy === "UNKNOWN") {
    return {
      valid: false,
      strategy,
      error:
        "The bidding strategy is unrecognized. Select an explicitly supported strategy before continuing.",
    };
  }

  if (campaignType === "APP") {
    if (strategy !== "MAXIMIZE_INSTALLS") {
      return {
        valid: false,
        strategy,
        error:
          "App Install campaigns support only Maximize Installs without a target CPI.",
      };
    }

    return {
      valid: true,
      strategy,
      configuration: {
        maximizeConversions: {},
      },
    };
  }

  if (
    campaignType === "SEARCH" &&
    strategy === "MANUAL_CPC"
  ) {
    return {
      valid: true,
      strategy,
      configuration: { manualCpc: {} },
    };
  }

  if (
    campaignType === "SEARCH" &&
    strategy === "MAXIMIZE_CLICKS"
  ) {
    return {
      valid: true,
      strategy,
      configuration: { targetSpend: {} },
    };
  }

  if (
    campaignType === "SEARCH" &&
    strategy === "MAXIMIZE_CONVERSIONS"
  ) {
    if (
      options.conversionConfigurationVerified !== true &&
      options.deferConversionVerification !== true
    ) {
      return {
        valid: false,
        strategy,
        error:
          "Search Maximize Conversions requires verified conversion configuration.",
      };
    }

    return {
      valid: true,
      strategy,
      configuration: {
        maximizeConversions: {},
      },
    };
  }

  if (
    campaignType === "SEARCH" &&
    strategy === "MAXIMIZE_CONVERSION_VALUE"
  ) {
    return {
      valid: false,
      strategy,
      error:
        "Maximize Conversion Value requires verified conversion configuration and explicit value-based bidding readiness before execution.",
    };
  }

  if (
    campaignType === "DEMAND_GEN" &&
    strategy === "MAXIMIZE_CLICKS"
  ) {
    return {
      valid: true,
      strategy,
      configuration: { targetSpend: {} },
    };
  }

  if (
    campaignType === "DEMAND_GEN" &&
    strategy === "MAXIMIZE_CONVERSIONS"
  ) {
    return {
      valid: false,
      strategy,
      error:
        "Maximize Conversions requires verified conversion configuration before execution.",
    };
  }

  if (
    campaignType === "DEMAND_GEN" &&
    strategy === "MAXIMIZE_CONVERSION_VALUE"
  ) {
    return {
      valid: false,
      strategy,
      error:
        "Maximize Conversion Value requires verified conversion configuration and explicit value-based bidding readiness before execution.",
    };
  }

    if (campaignType === "DISPLAY") {
    const supportedDisplayStrategies = [
      "MAXIMIZE_CLICKS",
      "MAXIMIZE_CONVERSIONS",
      "TARGET_CPA",
      "TARGET_ROAS",
      "MAXIMIZE_CONVERSION_VALUE",
    ];

    if (!supportedDisplayStrategies.includes(strategy)) {
      return {
        valid: false,
        strategy,
        error: `${strategy} is not supported for Display campaigns.`,
      };
    }

    if (strategy === "MAXIMIZE_CLICKS") {
      return {
        valid: true,
        strategy,
        configuration: { targetSpend: {} },
      };
    }

if (
  options.conversionConfigurationVerified !== true &&
  options.deferConversionVerification !== true
) {
  return {
    valid: false,
    strategy,
    error:
      "Display conversion-based bidding requires verified conversion configuration.",
  };
}

    if (strategy === "TARGET_CPA") {
      if (
        !Number.isSafeInteger(options.targetCpaMicros) ||
        (options.targetCpaMicros ?? 0) <= 0
      ) {
        return {
          valid: false,
          strategy,
          error: "Target CPA must be a positive integer in micros.",
        };
      }

      return {
        valid: true,
        strategy,
        configuration: {
          maximizeConversions: {
            targetCpaMicros: options.targetCpaMicros,
          },
        },
      };
    }

    if (strategy === "TARGET_ROAS") {
      if (
        !Number.isFinite(options.targetRoas) ||
        (options.targetRoas ?? 0) <= 0
      ) {
        return {
          valid: false,
          strategy,
          error: "Target ROAS must be a positive number.",
        };
      }

      return {
        valid: true,
        strategy,
        configuration: {
          maximizeConversionValue: {
            targetRoas: options.targetRoas,
          },
        },
      };
    }

    if (strategy === "MAXIMIZE_CONVERSIONS") {
      return {
        valid: true,
        strategy,
        configuration: {
          maximizeConversions: {},
        },
      };
    }

    if (strategy === "MAXIMIZE_CONVERSION_VALUE") {
      return {
        valid: true,
        strategy,
        configuration: {
          maximizeConversionValue: {},
        },
      };
    }
  }

  if (campaignType === "PERFORMANCE_MAX") {
    if (![
      "MAXIMIZE_CONVERSIONS",
      "TARGET_CPA",
      "TARGET_ROAS",
      "MAXIMIZE_CONVERSION_VALUE",
    ].includes(strategy)) {
      return {
        valid: false,
        strategy,
        error:
          `${strategy} is not supported for Performance Max campaigns.`,
      };
    }

    if (options.conversionConfigurationVerified !== true) {
      return {
        valid: false,
        strategy,
        error:
          "Performance Max bidding requires verified conversion configuration.",
      };
    }

    if (strategy === "TARGET_CPA") {
      if (
        !Number.isSafeInteger(options.targetCpaMicros) ||
        (options.targetCpaMicros ?? 0) <= 0
      ) {
        return {
          valid: false,
          strategy,
          error: "Target CPA must be a positive integer in micros.",
        };
      }

      return {
        valid: true,
        strategy,
        configuration: {
          maximizeConversions: {
            targetCpaMicros: options.targetCpaMicros,
          },
        },
      };
    }

    if (strategy === "TARGET_ROAS") {
      if (
        !Number.isFinite(options.targetRoas) ||
        (options.targetRoas ?? 0) <= 0
      ) {
        return {
          valid: false,
          strategy,
          error: "Target ROAS must be a positive number.",
        };
      }

      return {
        valid: true,
        strategy,
        configuration: {
          maximizeConversionValue: {
            targetRoas: options.targetRoas,
          },
        },
      };
    }

    if (strategy === "MAXIMIZE_CONVERSIONS") {
      return {
        valid: true,
        strategy,
        configuration: {
          maximizeConversions: {},
        },
      };
    }

    return {
      valid: true,
      strategy,
      configuration: {
        maximizeConversionValue: {},
      },
    };
  }

  return {
    valid: false,
    strategy,
    error:
      `${strategy} has no validated execution configuration for ${campaignType}.`,
  };
}
