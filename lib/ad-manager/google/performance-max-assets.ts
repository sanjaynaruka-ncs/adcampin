
export type LocalBusinessEligibility =
  | "verified"
  | "not_verified"
  | "not_required";

export interface PerformanceMaxAssets {
  businessName: string;
  finalUrl: string;
  headlines: string[];
  longHeadlines: string[];
  descriptions: string[];
  landscapeImageUrls: string[];
  squareImageUrls: string[];
  portraitImageUrls: string[];
  logoUrls: string[];
  localStoreCampaign: boolean;
  localBusinessEligibility: LocalBusinessEligibility;
}

export type PerformanceMaxMarketingImageSelection = Pick<
  PerformanceMaxAssets,
  "landscapeImageUrls" | "squareImageUrls" | "portraitImageUrls"
>;

export function selectPerformanceMaxMarketingImages(
  images: PerformanceMaxMarketingImageSelection,
): PerformanceMaxMarketingImageSelection {
  const selected: PerformanceMaxMarketingImageSelection = {
    landscapeImageUrls: [],
    squareImageUrls: [],
    portraitImageUrls: [],
  };

  if (images.landscapeImageUrls[0]) {
    selected.landscapeImageUrls.push(images.landscapeImageUrls[0]);
  }

  if (images.squareImageUrls[0]) {
    selected.squareImageUrls.push(images.squareImageUrls[0]);
  }

  const remaining = [
    {
      target: selected.landscapeImageUrls,
      values: images.landscapeImageUrls.slice(1),
    },
    {
      target: selected.squareImageUrls,
      values: images.squareImageUrls.slice(1),
    },
    {
      target: selected.portraitImageUrls,
      values: [...images.portraitImageUrls],
    },
  ];

  while (true) {
    let added = false;

    for (const group of remaining) {
      const nextImage = group.values.shift();

      if (nextImage) {
        group.target.push(nextImage);
        added = true;
      }
    }

    if (!added) {
      break;
    }
  }

  return selected;
}

export interface PerformanceMaxAssetIssue {
  code: string;
  field: keyof PerformanceMaxAssets;
  message: string;
}

export interface PerformanceMaxAssetValidationResult {
  valid: boolean;
  issues: PerformanceMaxAssetIssue[];
}


export type PerformanceMaxImageKind =
  | "landscape"
  | "square"
  | "portrait"
  | "logo";

export interface PerformanceMaxImageMetadata {
  kind: PerformanceMaxImageKind;
  width: number;
  height: number;
  contentType: string;
  fileSizeBytes: number;
}

export interface PerformanceMaxImageIssue {
  code: string;
  message: string;
}

const MAX_IMAGE_BYTES = 5_120 * 1_024;

export function validatePerformanceMaxImageMetadata(
  image: PerformanceMaxImageMetadata,
): PerformanceMaxImageIssue[] {
  const issues: PerformanceMaxImageIssue[] = [];

  const supportedTypes = new Set([
    "image/jpeg",
    "image/png",
    "image/gif",
  ]);

  if (!supportedTypes.has(image.contentType.toLowerCase())) {
    issues.push({
      code: "IMAGE_FORMAT_UNSUPPORTED",
      message: "Images must use JPEG, PNG, or GIF format.",
    });
  }

  if (
    !Number.isSafeInteger(image.fileSizeBytes) ||
    image.fileSizeBytes <= 0 ||
    image.fileSizeBytes > MAX_IMAGE_BYTES
  ) {
    issues.push({
      code: "IMAGE_FILE_SIZE_INVALID",
      message: "Image size must be greater than zero and no more than 5,120 KB.",
    });
  }

  if (
    !Number.isSafeInteger(image.width) ||
    !Number.isSafeInteger(image.height) ||
    image.width <= 0 ||
    image.height <= 0
  ) {
    issues.push({
      code: "IMAGE_DIMENSIONS_INVALID",
      message: "Image width and height must be positive integers.",
    });

    return issues;
  }

  if (image.kind === "landscape") {
    if (
      image.width < 600 ||
      image.height < 314 ||
      image.width / image.height < 1.90 ||
      image.width / image.height > 1.92
    ) {
      issues.push({
        code: "LANDSCAPE_IMAGE_SPEC_INVALID",
        message:
          "Landscape images must be at least 600 × 314 pixels and approximately 1.91:1.",
      });
    }
  } else if (image.kind === "portrait") {
    if (
      image.width < 480 ||
      image.height < 600 ||
      image.width / image.height < 0.79 ||
      image.width / image.height > 0.81
    ) {
      issues.push({
        code: "PORTRAIT_IMAGE_SPEC_INVALID",
        message:
          "Portrait marketing images must be at least 480 × 600 pixels and approximately 4:5.",
      });
    }
  } else if (image.kind === "square" || image.kind === "logo") {
    const minimumDimension = image.kind === "logo" ? 128 : 300;
    if (
      image.width < minimumDimension ||
      image.height < minimumDimension ||
      image.width / image.height < 0.98 ||
      image.width / image.height > 1.02
    ) {
      issues.push({
        code: "SQUARE_IMAGE_SPEC_INVALID",
        message:
          `${image.kind === "logo" ? "Logo" : "Square marketing image"} must be at least ` +
          `${minimumDimension} × ${minimumDimension} pixels and approximately 1:1.`,
      });
    }
  }

  return issues;
}

function isHttpsUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && Boolean(url.hostname);
  } catch {
    return false;
  }
}


function validateTextList(
  values: string[],
  field: keyof PerformanceMaxAssets,
  minimumCount: number,
  maximumCount: number,
  maximumLength: number,
  label: string,
  issues: PerformanceMaxAssetIssue[],
): void {
  const nonEmpty = values.filter(
    (value) => typeof value === "string" && value.trim().length > 0,
  );

  const normalizedValues = nonEmpty.map((value) =>
    value.trim().replace(/\s+/g, " ").toLowerCase(),
  );

  if (new Set(normalizedValues).size !== normalizedValues.length) {
    issues.push({
      code: `${String(field).toUpperCase()}_DUPLICATES`,
      field,
      message: `${label} must contain distinct, non-duplicate text.`,
    });
  }

  if (nonEmpty.length < minimumCount) {
    issues.push({
      code: `${String(field).toUpperCase()}_INSUFFICIENT`,
      field,
      message: `Provide at least ${minimumCount} non-empty ${label}.`,
    });
  }

  if (nonEmpty.length > maximumCount) {
    issues.push({
      code: `${String(field).toUpperCase()}_TOO_MANY`,
      field,
      message: `Provide no more than ${maximumCount} ${label}.`,
    });
  }

  values.forEach((value, index) => {
    if (typeof value !== "string" || value.trim().length === 0) {
      issues.push({
        code: `${String(field).toUpperCase()}_EMPTY`,
        field,
        message: `${label} item ${index + 1} must not be empty.`,
      });
    } else if (value.trim().length > maximumLength) {
      issues.push({
        code: `${String(field).toUpperCase()}_TOO_LONG`,
        field,
        message: `${label} item ${index + 1} exceeds ${maximumLength} characters.`,
      });
    }
  });
}
export type PerformanceMaxTextAssets = Pick<
  PerformanceMaxAssets,
  "businessName" | "finalUrl" | "headlines" | "longHeadlines" | "descriptions"
>;

export function validatePerformanceMaxTextAssets(
  assets: PerformanceMaxTextAssets,
): PerformanceMaxAssetValidationResult {
  const issues: PerformanceMaxAssetIssue[] = [];

  if (
    typeof assets.businessName !== "string" ||
    assets.businessName.trim().length === 0
  ) {
    issues.push({
      code: "BUSINESS_NAME_REQUIRED",
      field: "businessName",
      message: "A business name is required.",
    });
  } else if (assets.businessName.trim().length > 25) {
    issues.push({
      code: "BUSINESS_NAME_TOO_LONG",
      field: "businessName",
      message: "Business name must not exceed 25 characters.",
    });
  }

  if (
    typeof assets.finalUrl !== "string" ||
    !isHttpsUrl(assets.finalUrl.trim())
  ) {
    issues.push({
      code: "FINAL_URL_INVALID",
      field: "finalUrl",
      message: "The landing page must be a valid HTTPS URL.",
    });
  }

  validateTextList(
    assets.headlines,
    "headlines",
    10,
    15,
    30,
    "headlines",
    issues,
  );
  validateTextList(
    assets.longHeadlines,
    "longHeadlines",
    5,
    5,
    90,
    "long headlines",
    issues,
  );

  validateTextList(
    assets.descriptions,
    "descriptions",
    5,
    5,
    90,
    "descriptions",
    issues,
  );

  if (
    typeof assets.descriptions[0] !== "string" ||
    assets.descriptions[0].trim().length === 0 ||
    assets.descriptions[0].trim().length > 60
  ) {
    issues.push({
      code: "FIRST_DESCRIPTION_LENGTH_INVALID",
      field: "descriptions",
      message:
        "The first description must contain between 1 and 60 characters.",
    });
  }

  return {
    valid: issues.length === 0,
    issues,
  };
}

function validateHttpsUrlList(
  values: string[],
  field: keyof PerformanceMaxAssets,
  minimumCount: number,
  label: string,
  issues: PerformanceMaxAssetIssue[],
): void {
  const nonEmpty = values.filter(
    (value) => typeof value === "string" && value.trim().length > 0,
  );

  if (nonEmpty.length < minimumCount) {
    issues.push({
      code: `${String(field).toUpperCase()}_INSUFFICIENT`,
      field,
      message: `Provide at least ${minimumCount} ${label} URL(s).`,
    });
  }

  values.forEach((value, index) => {
    if (typeof value !== "string" || !isHttpsUrl(value.trim())) {
      issues.push({
        code: `${String(field).toUpperCase()}_INVALID_URL`,
        field,
        message: `${label} URL ${index + 1} must be a valid HTTPS URL.`,
      });
    }
  });
}

export function validatePerformanceMaxAssets(
  assets: PerformanceMaxAssets,
): PerformanceMaxAssetValidationResult {
  const textValidation = validatePerformanceMaxTextAssets(assets);
  const issues: PerformanceMaxAssetIssue[] = [...textValidation.issues];

  validateHttpsUrlList(
    assets.landscapeImageUrls,
    "landscapeImageUrls",
    1,
    "Landscape image",
    issues,
  );

  validateHttpsUrlList(
    assets.squareImageUrls,
    "squareImageUrls",
    1,
    "Square image",
    issues,
  );
  validateHttpsUrlList(
    assets.portraitImageUrls,
    "portraitImageUrls",
    0,
    "Portrait image",
    issues,
  );

    const totalMarketingImages =
    assets.landscapeImageUrls.length +
    assets.squareImageUrls.length +
    assets.portraitImageUrls.length;

  if (totalMarketingImages < 6) {
    issues.push({
      code: "MARKETING_IMAGES_INSUFFICIENT",
      field: "landscapeImageUrls",
      message:
        `At least 6 valid marketing images are required. Found ${totalMarketingImages}. Upload more images in Business Profile.`,
    });
  }
  validateHttpsUrlList(
    assets.logoUrls,
    "logoUrls",
    1,
    "Logo image",
    issues,
  );

  if (assets.landscapeImageUrls.length > 20) {
    issues.push({
      code: "LANDSCAPEIMAGEURLS_EXCESSIVE",
      field: "landscapeImageUrls",
      message: "Provide no more than 20 Landscape images.",
    });
  }

  if (assets.squareImageUrls.length > 20) {
    issues.push({
      code: "SQUAREIMAGEURLS_EXCESSIVE",
      field: "squareImageUrls",
      message: "Provide no more than 20 Square images.",
    });
  }
  if (assets.portraitImageUrls.length > 20) {
    issues.push({
      code: "PORTRAITIMAGEURLS_EXCESSIVE",
      field: "portraitImageUrls",
      message: "Provide no more than 20 Portrait images.",
    });
  }
  if (assets.logoUrls.length > 5) {
    issues.push({
      code: "LOGOURLS_EXCESSIVE",
      field: "logoUrls",
      message: "Provide no more than 5 Logo images.",
    });
  }

  if (
    assets.localStoreCampaign &&
    assets.localBusinessEligibility !== "verified"
  ) {
    issues.push({
      code: "LOCAL_BUSINESS_ELIGIBILITY_UNVERIFIED",
      field: "localBusinessEligibility",
      message:
        "Local store campaigns require explicitly verified local-business eligibility.",
    });
  }

  if (
    !assets.localStoreCampaign &&
    !["verified", "not_verified", "not_required"].includes(
      assets.localBusinessEligibility,
    )
  ) {
    issues.push({
      code: "LOCAL_BUSINESS_ELIGIBILITY_INVALID",
      field: "localBusinessEligibility",
      message: "The local-business eligibility value is invalid.",
    });
  }

  return {
    valid: issues.length === 0,
    issues,
  };
}
