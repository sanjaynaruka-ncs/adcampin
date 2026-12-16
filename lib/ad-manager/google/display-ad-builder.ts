import type { UploadedDisplayAssets } from "./display-asset-uploader";

export interface DisplayAdBuilderOptions {
  uploadedAssets: UploadedDisplayAssets;
  finalUrl: string;
}

export interface ResponsiveDisplayAdPayload {
  finalUrls: string[];
  responsiveDisplayAd: {
    businessName: string;
    headlines: Array<{ text: string }>;
    longHeadline: { text: string };
    descriptions: Array<{ text: string }>;
    marketingImages: Array<{ asset: string }>;
    squareMarketingImages: Array<{ asset: string }>;
    logoImages?: Array<{ asset: string }>;
    squareLogoImages?: Array<{ asset: string }>;
  };
}

function validateAssetResourceName(
  resourceName: string,
  fieldName: string,
): void {
  if (
    typeof resourceName !== "string" ||
    !/^customers\/\d+\/assets\/\d+$/.test(resourceName)
  ) {
    throw new Error(
      `Invalid Google Ads asset resource name in ${fieldName}.`,
    );
  }
}

function validateAssetList(
  resourceNames: string[],
  fieldName: string,
): void {
  if (!Array.isArray(resourceNames)) {
    throw new Error(`${fieldName} must be an array.`);
  }

  resourceNames.forEach((resourceName, index) => {
    validateAssetResourceName(
      resourceName,
      `${fieldName}[${index}]`,
    );
  });
}

function toAdImageAssets(
  resourceNames: string[],
  fieldName: string,
): Array<{ asset: string }> {
  validateAssetList(resourceNames, fieldName);
  return resourceNames.map((asset) => ({ asset }));
}

export function buildResponsiveDisplayAd(
  options: DisplayAdBuilderOptions,
): ResponsiveDisplayAdPayload {
  const {
    uploadedAssets,
    finalUrl,
  } = options;

  if (!uploadedAssets || typeof uploadedAssets !== "object") {
    throw new Error("Uploaded Display assets are required.");
  }

  if (
    typeof finalUrl !== "string" ||
    !finalUrl.trim() ||
    !/^https:\/\//i.test(finalUrl.trim())
  ) {
    throw new Error("A valid HTTPS final URL is required.");
  }

  if (!uploadedAssets.businessName.trim()) {
    throw new Error("Display business name is required.");
  }

  if (
    uploadedAssets.headlines.length < 1 ||
    uploadedAssets.headlines.length > 5
  ) {
    throw new Error("Display ads require 1 to 5 short headlines.");
  }

  if (
    uploadedAssets.headlines.some(
      (headline) => !headline.trim(),
    )
  ) {
    throw new Error("Display headlines cannot be empty.");
  }

  if (!uploadedAssets.longHeadline.trim()) {
    throw new Error("Display long headline is required.");
  }

  if (
    uploadedAssets.descriptions.length < 1 ||
    uploadedAssets.descriptions.length > 5
  ) {
    throw new Error("Display ads require 1 to 5 descriptions.");
  }

  if (
    uploadedAssets.descriptions.some(
      (description) => !description.trim(),
    )
  ) {
    throw new Error("Display descriptions cannot be empty.");
  }

  if (uploadedAssets.landscapeImages.length < 1) {
    throw new Error("At least one landscape marketing image is required.");
  }

  if (uploadedAssets.squareImages.length < 1) {
    throw new Error("At least one square marketing image is required.");
  }

  if (
    uploadedAssets.landscapeImages.length +
      uploadedAssets.squareImages.length >
    15
  ) {
    throw new Error("Combined marketing images cannot exceed 15.");
  }

  const logoCount =
    uploadedAssets.logoImages.length +
    uploadedAssets.squareLogoImages.length;

  if (logoCount > 5) {
    throw new Error("Combined logo images cannot exceed 5.");
  }

  const ad: ResponsiveDisplayAdPayload["responsiveDisplayAd"] = {
    businessName: uploadedAssets.businessName.trim(),

    headlines: uploadedAssets.headlines.map((text) => ({
      text: text.trim(),
    })),

    longHeadline: {
      text: uploadedAssets.longHeadline.trim(),
    },

    descriptions: uploadedAssets.descriptions.map((text) => ({
      text: text.trim(),
    })),

    marketingImages: toAdImageAssets(
      uploadedAssets.landscapeImages,
      "landscapeImages",
    ),

    squareMarketingImages: toAdImageAssets(
      uploadedAssets.squareImages,
      "squareImages",
    ),
  };

  if (uploadedAssets.logoImages.length > 0) {
    ad.logoImages = toAdImageAssets(
      uploadedAssets.logoImages,
      "logoImages",
    );
  }

  if (uploadedAssets.squareLogoImages.length > 0) {
    ad.squareLogoImages = toAdImageAssets(
      uploadedAssets.squareLogoImages,
      "squareLogoImages",
    );
  }

  return {
    finalUrls: [finalUrl.trim()],
    responsiveDisplayAd: ad,
  };
}