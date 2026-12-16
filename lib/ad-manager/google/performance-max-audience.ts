
import { googleAdsRequest } from "./client";

type AudienceDemographics = {
  gender?: unknown;
  min_age?: unknown;
  max_age?: unknown;
  unknown_age?: unknown;
};

type AudienceDimension = {
  age?: {
    ageRanges?: Array<{
      minAge: number;
      maxAge?: number;
    }>;
    includeUndetermined?: boolean;
  };
  gender?: {
    genders?: string[];
    includeUndetermined?: boolean;
  };
};

type AudienceMutationResponse = {
  results?: Array<{
    resourceName?: string;
  }>;
};

const VALID_MIN_AGES = [18, 25, 35, 45, 55, 65];

const VALID_MAX_AGES = [24, 34, 44, 54, 64];

const LEGACY_MAX_AGE_MAP: Record<number, number | undefined> = {
  18: 24,
  25: 34,
  35: 44,
  45: 54,
  55: 64,
  65: undefined,
};

function normalizeAge(value: unknown): number | null {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const age = Number(value);

  if (!Number.isInteger(age) || !VALID_MIN_AGES.includes(age)) {
    throw new Error(
      "The saved audience minimum age is invalid.",
    );
  }

  return age;
}

function normalizeMaxAge(value: unknown): number | undefined | null {
  if (value === null || value === undefined || value === "") {
    return undefined;
  }

  const age = Number(value);

  if (!Number.isInteger(age)) {
    return null;
  }

  if (VALID_MAX_AGES.includes(age)) {
    return age;
  }

  if (Object.prototype.hasOwnProperty.call(LEGACY_MAX_AGE_MAP, age)) {
    return LEGACY_MAX_AGE_MAP[age];
  }

  return null;
}

export function buildPerformanceMaxAudienceDimensions(
  value: unknown,
): AudienceDimension[] {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value)
  ) {
    return [];
  }

  const demographics = value as AudienceDemographics;
  const dimensions: AudienceDimension[] = [];

  // Gender dimension
  const selectedGenders = Array.isArray(demographics.gender)
    ? demographics.gender
    : [];

  const genders: string[] = [];

  let includeUnknownGender = false;

  for (const gender of selectedGenders) {
    if (typeof gender !== "string") continue;

    const normalized = gender.trim().toLowerCase();

    if (normalized === "male") genders.push("MALE");
    if (normalized === "female") genders.push("FEMALE");
    if (normalized === "unknown") {
      includeUnknownGender = true;
    }
  }

  if (genders.length > 0 || includeUnknownGender) {
    dimensions.push({
      gender: {
        genders: [...new Set(genders)],
        includeUndetermined: includeUnknownGender,
      },
    });
  }

  // Age dimension
  const minAge = normalizeAge(demographics.min_age);
  const maxAge = normalizeMaxAge(demographics.max_age);

  if (maxAge === null) {
    throw new Error(
      "The saved audience maximum age is invalid.",
    );
  }

  if (minAge !== null) {
    if (maxAge !== undefined && maxAge <= minAge) {
      throw new Error(
        "The saved audience maximum age must be greater than its minimum age.",
      );
    }

    dimensions.push({
      age: {
        ageRanges: [
          {
            minAge,
            ...(maxAge !== undefined ? { maxAge } : {}),
          },
        ],
        includeUndetermined: demographics.unknown_age === true,
      },
    });
  } else if (demographics.unknown_age === true) {
    dimensions.push({
      age: {
        ageRanges: [],
        includeUndetermined: true,
      },
    });
  }

  return dimensions;
}

export async function createPerformanceMaxAudience(
  options: {
    refreshToken: string;
    customerId: string;
    assetGroupResourceName: string;
    dimensions: AudienceDimension[];
    googleAdsRequestFn?: typeof googleAdsRequest;
  },
): Promise<string> {
  if (options.dimensions.length === 0) {
    throw new Error(
      "No valid demographic audience dimensions were provided.",
    );
  }

  const requestFn =
    options.googleAdsRequestFn ?? googleAdsRequest;

  const response =
    await requestFn<AudienceMutationResponse>(
      options.refreshToken,
      options.customerId,
      "audiences:mutate",
      {
        method: "POST",
        body: JSON.stringify({
          operations: [
            {
              create: {
                scope: "ASSET_GROUP",
                assetGroup: options.assetGroupResourceName,
                dimensions: options.dimensions,
              },
            },
          ],
        }),
      },
    );

  const audienceResourceName =
    response.results?.[0]?.resourceName;

  const customerId = options.customerId.replace(/-/g, "").trim();

  if (
    typeof audienceResourceName !== "string" ||
    !new RegExp(
      `^customers/${customerId}/audiences/\\d+$`,
    ).test(audienceResourceName)
  ) {
    throw new Error(
      "Google Ads did not return a valid audience resource name.",
    );
  }

  return audienceResourceName;
}

export async function attachPerformanceMaxAudience(
  options: {
    refreshToken: string;
    customerId: string;
    assetGroupResourceName: string;
    audienceResourceName: string;
    googleAdsRequestFn?: typeof googleAdsRequest;
  },
): Promise<void> {
  const requestFn =
    options.googleAdsRequestFn ?? googleAdsRequest;

  await requestFn(
    options.refreshToken,
    options.customerId,
    "googleAds:mutate",
    {
      method: "POST",
      body: JSON.stringify({
        mutateOperations: [
          {
            assetGroupSignalOperation: {
              create: {
                assetGroup: options.assetGroupResourceName,
                audience: {
                  audience: options.audienceResourceName,
                },
              },
            },
          },
        ],
        partialFailure: false,
      }),
    },
  );
}
