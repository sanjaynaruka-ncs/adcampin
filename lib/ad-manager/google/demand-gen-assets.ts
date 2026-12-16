export interface DemandGenImageAssets {
  marketingImageUrls: string[];
  squareMarketingImageUrls: string[];
  portraitMarketingImageUrls: string[];
  tallPortraitMarketingImageUrls: string[];
  classicDisplayImageUrls: string[];
  logoUrls: string[];
}

export interface DemandGenAssets extends DemandGenImageAssets {
  businessName: string;
  finalUrl: string;
  headlines: string[];
  descriptions: string[];
  callToActionText?: string;
}

export interface DemandGenAssetIssue {
  code: string;
  field: keyof DemandGenAssets;
  message: string;
}

export interface DemandGenAssetValidationResult {
  valid: boolean;
  issues: DemandGenAssetIssue[];
}

const MAX_MARKETING_IMAGES = 20;
const MAX_CLASSIC_DISPLAY_IMAGES = 20;
const MAX_LOGOS = 5;

function isHttpsUrl(value: unknown): boolean {
  if (typeof value !== "string") return false;

  try {
    const url = new URL(value.trim());

    return (
      url.protocol === "https:" &&
      url.hostname.length > 0 &&
      url.username === "" &&
      url.password === ""
    );
  } catch {
    return false;
  }
}

function getArray(values: unknown): unknown[] {
  return Array.isArray(values) ? values : [];
}

function validateTextList(
  values: unknown,
  field: keyof DemandGenAssets,
  label: string,
  minimumCount: number,
  maximumCount: number,
  maximumLength: number,
  issues: DemandGenAssetIssue[],
): void {
  if (!Array.isArray(values)) {
    issues.push({
      code: `${String(field).toUpperCase()}_INVALID`,
      field,
      message: `${label} must be provided as a list.`,
    });
    return;
  }

  const nonEmpty = values.filter(
    (value) => typeof value === "string" && value.trim().length > 0,
  );

  if (nonEmpty.length < minimumCount) {
    issues.push({
      code: `${String(field).toUpperCase()}_INSUFFICIENT`,
      field,
      message: `Provide at least ${minimumCount} ${label}.`,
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
        message: `${label} ${index + 1} must not be empty.`,
      });
      return;
    }

    if ([...value.trim()].length > maximumLength) {
      issues.push({
        code: `${String(field).toUpperCase()}_TOO_LONG`,
        field,
        message: `${label} ${index + 1} exceeds ${maximumLength} characters.`,
      });
    }
  });
}

function validateImageUrlList(
  values: unknown,
  field: keyof DemandGenAssets,
  label: string,
  issues: DemandGenAssetIssue[],
): void {
  if (!Array.isArray(values)) {
    issues.push({
      code: `${String(field).toUpperCase()}_INVALID`,
      field,
      message: `${label} must be provided as a list.`,
    });
    return;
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

export function validateDemandGenAssets(
  assets: DemandGenAssets,
): DemandGenAssetValidationResult {
  const issues: DemandGenAssetIssue[] = [];

  const safeAssets = assets ?? ({} as DemandGenAssets);

  if (
    typeof safeAssets.businessName !== "string" ||
    safeAssets.businessName.trim().length === 0
  ) {
    issues.push({
      code: "BUSINESS_NAME_REQUIRED",
      field: "businessName",
      message: "A business name is required.",
    });
  } else if ([...safeAssets.businessName.trim()].length > 25) {
    issues.push({
      code: "BUSINESS_NAME_TOO_LONG",
      field: "businessName",
      message: "Business name must not exceed 25 characters.",
    });
  }

  if (!isHttpsUrl(safeAssets.finalUrl)) {
    issues.push({
      code: "FINAL_URL_INVALID",
      field: "finalUrl",
      message: "The landing page must be a valid HTTPS URL.",
    });
  }

  validateTextList(
    safeAssets.headlines,
    "headlines",
    "headline",
    1,
    5,
    30,
    issues,
  );

  validateTextList(
    safeAssets.descriptions,
    "descriptions",
    "description",
    1,
    5,
    90,
    issues,
  );

  if (safeAssets.callToActionText !== undefined) {
    if (
      typeof safeAssets.callToActionText !== "string" ||
      safeAssets.callToActionText.trim().length === 0
    ) {
      issues.push({
        code: "CALL_TO_ACTION_INVALID",
        field: "callToActionText",
        message: "Call-to-action text must not be empty when provided.",
      });
    }
  }

  validateImageUrlList(
    safeAssets.marketingImageUrls,
    "marketingImageUrls",
    "Landscape marketing image",
    issues,
  );

  validateImageUrlList(
    safeAssets.squareMarketingImageUrls,
    "squareMarketingImageUrls",
    "Square marketing image",
    issues,
  );

  validateImageUrlList(
    safeAssets.portraitMarketingImageUrls,
    "portraitMarketingImageUrls",
    "Portrait marketing image",
    issues,
  );

  validateImageUrlList(
    safeAssets.tallPortraitMarketingImageUrls,
    "tallPortraitMarketingImageUrls",
    "Tall portrait marketing image",
    issues,
  );

  validateImageUrlList(
    safeAssets.classicDisplayImageUrls,
    "classicDisplayImageUrls",
    "Classic display image",
    issues,
  );

  validateImageUrlList(
    safeAssets.logoUrls,
    "logoUrls",
    "Logo image",
    issues,
  );

  const marketingImages = getArray(safeAssets.marketingImageUrls);
  const squareImages = getArray(safeAssets.squareMarketingImageUrls);
  const portraitImages = getArray(safeAssets.portraitMarketingImageUrls);
  const tallPortraitImages = getArray(safeAssets.tallPortraitMarketingImageUrls);
  const classicDisplayImages = getArray(safeAssets.classicDisplayImageUrls);
  const logos = getArray(safeAssets.logoUrls);

  const marketingImageCount =
    marketingImages.length +
    squareImages.length +
    portraitImages.length +
    tallPortraitImages.length;

  if (marketingImageCount > MAX_MARKETING_IMAGES) {
    issues.push({
      code: "MARKETING_IMAGES_TOO_MANY",
      field: "marketingImageUrls",
      message: `A maximum of ${MAX_MARKETING_IMAGES} marketing images is allowed across all marketing image formats.`,
    });
  }

  if (marketingImages.length === 0 && squareImages.length === 0) {
    issues.push({
      code: "MARKETING_IMAGES_REQUIRED",
      field: "marketingImageUrls",
      message:
        "At least one landscape marketing image or square marketing image is required.",
    });
  }

  if (classicDisplayImages.length > MAX_CLASSIC_DISPLAY_IMAGES) {
    issues.push({
      code: "CLASSIC_DISPLAY_IMAGES_TOO_MANY",
      field: "classicDisplayImageUrls",
      message: `Provide no more than ${MAX_CLASSIC_DISPLAY_IMAGES} classic display images.`,
    });
  }

  if (logos.length < 1) {
    issues.push({
      code: "LOGOS_REQUIRED",
      field: "logoUrls",
      message: "At least one logo image is required.",
    });
  }

  if (logos.length > MAX_LOGOS) {
    issues.push({
      code: "LOGOS_TOO_MANY",
      field: "logoUrls",
      message: `Provide no more than ${MAX_LOGOS} logo images.`,
    });
  }

  return {
    valid: issues.length === 0,
    issues,
  };
}