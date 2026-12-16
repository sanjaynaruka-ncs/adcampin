
export interface VerifiedGeoTarget {
  resourceName: string;
  name: string;
  canonicalName: string;
  targetType: string;
  countryCode: string;
  status: "ENABLED" | "REMOVAL_PLANNED" | "UNKNOWN";
}

export interface LocationCriterionOperation {
  create: {
    campaign: string;
    location: {
      geoTargetConstant: string;
    };
    negative: false;
  };
}

export interface LocationTargetingResult {
  valid: boolean;
  issues: string[];
  operations?: LocationCriterionOperation[];
}

const GEO_TARGET_RESOURCE_PATTERN = /^geoTargetConstants\/\d+$/;
const CAMPAIGN_RESOURCE_PATTERN = /^customers\/\d+\/campaigns\/\d+$/;

/**
 * Builds campaign location-criterion operations from Google Ads lookup
 * results. This function does not call Google Ads or verify remote state.
 */
export function buildLocationTargetingOperations(input: {
  campaignResourceName: string;
  targets: VerifiedGeoTarget[];
}): LocationTargetingResult {
  const issues: string[] = [];
  const campaignResourceName = input.campaignResourceName.trim();

  if (!CAMPAIGN_RESOURCE_PATTERN.test(campaignResourceName)) {
    issues.push("A valid Google Ads campaign resource name is required.");
  }

  if (!Array.isArray(input.targets) || input.targets.length === 0) {
    issues.push("Select at least one geographic target.");
    return { valid: false, issues };
  }

  const seen = new Set<string>();

  input.targets.forEach((target, index) => {
    const field = `targets[${index}]`;

    if (!target || typeof target !== "object") {
      issues.push(`${field}: A geographic target record is required.`);
      return;
    }

    const resourceName =
      typeof target.resourceName === "string"
        ? target.resourceName.trim()
        : "";

    if (!GEO_TARGET_RESOURCE_PATTERN.test(resourceName)) {
      issues.push(
        `${field}: A valid Google Ads geo-target resource name is required.`,
      );
    }

    if (target.status !== "ENABLED") {
      issues.push(`${field}: The geographic target must be ENABLED.`);
    }

    if (
      typeof target.name !== "string" ||
      !target.name.trim() ||
      typeof target.canonicalName !== "string" ||
      !target.canonicalName.trim() ||
      typeof target.targetType !== "string" ||
      !target.targetType.trim() ||
      typeof target.countryCode !== "string" ||
      !/^[A-Z]{2}$/.test(target.countryCode)
    ) {
      issues.push(
        `${field}: Complete location metadata is required from the lookup result.`,
      );
    }

    if (resourceName && seen.has(resourceName)) {
      issues.push(`${field}: Duplicate geographic targets are not allowed.`);
    }

    if (resourceName) {
      seen.add(resourceName);
    }
  });

  if (issues.length > 0) {
    return { valid: false, issues };
  }

  const normalizedTargets = input.targets.filter((target) => {
    const parts = target.canonicalName
      .split(",")
      .map((part) => part.trim().toLocaleLowerCase())
      .filter(Boolean);

    const targetType = target.targetType.trim().toLocaleLowerCase();

    return !input.targets.some((other) => {
      if (other === target) return false;

      const otherParts = other.canonicalName
        .split(",")
        .map((part) => part.trim().toLocaleLowerCase())
        .filter(Boolean);

      const otherType = other.targetType.trim().toLocaleLowerCase();

      if (other.countryCode !== target.countryCode) return false;

      if (targetType === "country") {
        return otherParts.length > 1 &&
          otherParts[otherParts.length - 1] === parts[0];
      }

      if (targetType === "state") {
        return otherParts.length > parts.length &&
          otherParts.slice(-parts.length).every(
            (part, index) => part === parts[index],
          ) &&
          (otherType === "city" || otherType === "district");
      }

      return false;
    });
  });

  if (normalizedTargets.length === 0) {
    return {
      valid: false,
      issues: ["At least one specific geographic target is required."],
    };
  }

  return {
    valid: true,
    issues: [],
    operations: normalizedTargets.map((target) => ({
      create: {
        campaign: campaignResourceName,
        location: {
          geoTargetConstant: target.resourceName.trim(),
        },
        negative: false,
      },
    })),
  };
}