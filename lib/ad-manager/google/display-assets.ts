export interface DisplayAssets {
  businessName: string;
  finalUrl: string;
  headlines: string[];
  longHeadline: string;
  descriptions: string[];
  marketingImageUrls: string[];
  squareMarketingImageUrls: string[];
  logoUrls?: string[];
}

export interface DisplayAssetValidationResult {
  valid: boolean;
  errors: string[];
}

const MAX_BUSINESS_NAME_LENGTH = 25;
const MAX_SHORT_HEADLINE_LENGTH = 30;
const MAX_LONG_HEADLINE_LENGTH = 90;
const MAX_DESCRIPTION_LENGTH = 90;
const MAX_MARKETING_IMAGES = 15;
const MAX_LOGOS = 5;

function isValidHttpsUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && Boolean(url.hostname);
  } catch {
    return false;
  }
}

function validateUrlList(
  urls: string[],
  fieldName: string,
  errors: string[],
): void {
  urls.forEach((url, index) => {
    if (typeof url !== "string" || !isValidHttpsUrl(url)) {
      errors.push(
        `${fieldName}[${index + 1}] must be a valid HTTPS URL.`,
      );
    }
  });
}

export function validateDisplayAssets(
  assets: DisplayAssets,
): DisplayAssetValidationResult {
  const errors: string[] = [];

  if (!assets.businessName.trim()) {
    errors.push("Business name is required.");
  } else if (assets.businessName.trim().length > MAX_BUSINESS_NAME_LENGTH) {
    errors.push(
      `Business name must not exceed ${MAX_BUSINESS_NAME_LENGTH} characters.`,
    );
  }

  if (!isValidHttpsUrl(assets.finalUrl)) {
    errors.push("Final URL must be a valid HTTPS URL.");
  }

  if (
    assets.headlines.length < 1 ||
    assets.headlines.length > 5
  ) {
    errors.push("Provide between 1 and 5 short headlines.");
  }

  assets.headlines.forEach((headline, index) => {
    if (!headline.trim()) {
      errors.push(`Headline ${index + 1} cannot be empty.`);
    } else if (headline.length > MAX_SHORT_HEADLINE_LENGTH) {
      errors.push(
        `Headline ${index + 1} exceeds ${MAX_SHORT_HEADLINE_LENGTH} characters.`,
      );
    }
  });

  if (!assets.longHeadline.trim()) {
    errors.push("A long headline is required.");
  } else if (assets.longHeadline.length > MAX_LONG_HEADLINE_LENGTH) {
    errors.push(
      `Long headline must not exceed ${MAX_LONG_HEADLINE_LENGTH} characters.`,
    );
  }

  if (
    assets.descriptions.length < 1 ||
    assets.descriptions.length > 5
  ) {
    errors.push("Provide between 1 and 5 descriptions.");
  }

  assets.descriptions.forEach((description, index) => {
    if (!description.trim()) {
      errors.push(`Description ${index + 1} cannot be empty.`);
    } else if (description.length > MAX_DESCRIPTION_LENGTH) {
      errors.push(
        `Description ${index + 1} exceeds ${MAX_DESCRIPTION_LENGTH} characters.`,
      );
    }
  });

  if (assets.marketingImageUrls.length < 1) {
    errors.push("At least one landscape marketing image is required.");
  }

  if (assets.squareMarketingImageUrls.length < 1) {
    errors.push("At least one square marketing image is required.");
  }

  const totalMarketingImages =
    assets.marketingImageUrls.length +
    assets.squareMarketingImageUrls.length;

  if (totalMarketingImages > MAX_MARKETING_IMAGES) {
    errors.push(
      `Combined marketing images must not exceed ${MAX_MARKETING_IMAGES}.`,
    );
  }

  validateUrlList(
    assets.marketingImageUrls,
    "Landscape marketing image",
    errors,
  );

  validateUrlList(
    assets.squareMarketingImageUrls,
    "Square marketing image",
    errors,
  );

  const logos = assets.logoUrls ?? [];

  if (logos.length > MAX_LOGOS) {
    errors.push(`Logos must not exceed ${MAX_LOGOS}.`);
  }

  validateUrlList(logos, "Logo", errors);

  return {
    valid: errors.length === 0,
    errors,
  };
}
