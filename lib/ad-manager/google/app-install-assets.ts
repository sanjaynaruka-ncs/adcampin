export interface AppInstallAssetIssue {
  code: string;
  field: "assets" | "headlines" | "descriptions";
  message: string;
}

export interface AppInstallAssetValidationResult {
  valid: boolean;
  issues: AppInstallAssetIssue[];
}

export function validateAppInstallAssets(
  input: unknown,
): AppInstallAssetValidationResult {
  const issues: AppInstallAssetIssue[] = [];

  if (
    !input ||
    typeof input !== "object" ||
    Array.isArray(input)
  ) {
    return {
      valid: false,
      issues: [
        {
          code: "APP_ASSETS_INVALID",
          field: "assets",
          message: "App install ad assets must be an object.",
        },
      ],
    };
  }

  const assets = input as {
    headlines?: unknown;
    descriptions?: unknown;
  };

  const validateTextList = (
    field: "headlines" | "descriptions",
    value: unknown,
    minimum: number,
    maximum: number,
    maxLength: number,
  ) => {
    const label =
      field === "headlines" ? "Headlines" : "Descriptions";

    const codePrefix =
      field === "headlines"
        ? "APP_HEADLINES"
        : "APP_DESCRIPTIONS";

    if (!Array.isArray(value)) {
      issues.push({
        code: `${codePrefix}_INVALID`,
        field,
        message: `${label} must be supplied as an array.`,
      });
      return;
    }

    if (value.length < minimum) {
      issues.push({
        code: `${codePrefix}_INSUFFICIENT`,
        field,
        message: `At least ${minimum} ${field} ${
          minimum === 1 ? "is" : "are"
        } required.`,
      });
    }

    if (value.length > maximum) {
      issues.push({
        code: `${codePrefix}_TOO_MANY`,
        field,
        message: `No more than ${maximum} ${field} are allowed.`,
      });
    }

    const seen = new Set<string>();

    value.forEach((item, index) => {
      if (typeof item !== "string" || !item.trim()) {
        issues.push({
          code: `${codePrefix}_EMPTY`,
          field,
          message: `${label} item ${index + 1} must not be empty.`,
        });
        return;
      }

      const normalized = item.trim();
      const characterCount = [...normalized].length;

      if (characterCount > maxLength) {
        issues.push({
          code: `${codePrefix}_TOO_LONG`,
          field,
          message: `${label} item ${index + 1} exceeds the ${maxLength}-character limit.`,
        });
      }

      const duplicateKey = normalized.toLocaleLowerCase();

      if (seen.has(duplicateKey)) {
        issues.push({
          code: `${codePrefix}_DUPLICATE`,
          field,
          message: `${label} must not contain duplicate text.`,
        });
      }

      seen.add(duplicateKey);
    });
  };

  validateTextList(
    "headlines",
    assets.headlines,
    2,
    5,
    30,
  );

  validateTextList(
    "descriptions",
    assets.descriptions,
    1,
    5,
    90,
  );

  return {
    valid: issues.length === 0,
    issues,
  };
}
export interface AppInstallBuildStatus {
  readyForReview: boolean;
  blockingReason: string;
  warnings: string[];
}

export function evaluateAppInstallBuild(
  input: unknown,
): AppInstallBuildStatus {
  const validation = validateAppInstallAssets(input);

  return {
    readyForReview: validation.valid,
    blockingReason: validation.valid
      ? ""
      : "App Install ad assets are incomplete or invalid. Fix the reported asset issues before campaign review.",
    warnings: validation.issues.map(
      (issue) =>
        `App Install asset validation (${issue.field}): ${issue.message}`,
    ),
  };
}