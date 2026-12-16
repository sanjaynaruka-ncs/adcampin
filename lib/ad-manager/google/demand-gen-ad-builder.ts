
import type { DemandGenAssets } from "./demand-gen-assets";
import type { UploadedDemandGenAssets } from "./demand-gen-asset-uploader";

export interface DemandGenMultiAssetAdResource {
  name: string;
  finalUrls: string[];
  demandGenMultiAssetAd: {
    businessName: string;
    headlines: Array<{ text: string }>;
    descriptions: Array<{ text: string }>;
    marketingImages?: Array<{ asset: string }>;
    squareMarketingImages?: Array<{ asset: string }>;
    portraitMarketingImages?: Array<{ asset: string }>;
    tallPortraitMarketingImages?: Array<{ asset: string }>;
    classicDisplayImages?: Array<{ asset: string }>;
    logoImages: Array<{ asset: string }>;
    callToActionText?: string;
  };
}

export interface DemandGenAdBuilderOptions {
  assets: DemandGenAssets;
  uploadedAssets: UploadedDemandGenAssets;
  adName?: string;
}

function toTextAssets(values: string[]): Array<{ text: string }> {
  return values
    .map((value) => value.trim())
    .filter((value) => value.length > 0)
    .map((text) => ({ text }));
}

function toImageAssets(
  resourceNames: string[],
): Array<{ asset: string }> {
  return resourceNames
    .filter(
      (resourceName) =>
        typeof resourceName === "string" &&
        resourceName.trim().length > 0,
    )
    .map((asset) => ({ asset }));
}

export function buildDemandGenMultiAssetAd(
  options: DemandGenAdBuilderOptions,
): DemandGenMultiAssetAdResource {
  const { assets, uploadedAssets } = options;

  const demandGenMultiAssetAd: DemandGenMultiAssetAdResource["demandGenMultiAssetAd"] =
    {
      businessName: assets.businessName.trim(),
      headlines: toTextAssets(assets.headlines),
      descriptions: toTextAssets(assets.descriptions),
      logoImages: toImageAssets(uploadedAssets.logos),
    };

  const marketingImages = toImageAssets(
    uploadedAssets.marketingImages,
  );

  const squareMarketingImages = toImageAssets(
    uploadedAssets.squareMarketingImages,
  );

  const portraitMarketingImages = toImageAssets(
    uploadedAssets.portraitMarketingImages,
  );

  const tallPortraitMarketingImages = toImageAssets(
    uploadedAssets.tallPortraitMarketingImages,
  );

  const classicDisplayImages = toImageAssets(
    uploadedAssets.classicDisplayImages,
  );

  if (marketingImages.length > 0) {
    demandGenMultiAssetAd.marketingImages = marketingImages;
  }

  if (squareMarketingImages.length > 0) {
    demandGenMultiAssetAd.squareMarketingImages =
      squareMarketingImages;
  }

  if (portraitMarketingImages.length > 0) {
    demandGenMultiAssetAd.portraitMarketingImages =
      portraitMarketingImages;
  }

  if (tallPortraitMarketingImages.length > 0) {
    demandGenMultiAssetAd.tallPortraitMarketingImages =
      tallPortraitMarketingImages;
  }

  if (classicDisplayImages.length > 0) {
    demandGenMultiAssetAd.classicDisplayImages =
      classicDisplayImages;
  }

  if (
    typeof assets.callToActionText === "string" &&
    assets.callToActionText.trim().length > 0
  ) {
    demandGenMultiAssetAd.callToActionText =
      assets.callToActionText.trim();
  }

  return {
    name:
      options.adName?.trim() ||
      `AdCampin Demand Gen Multi-asset Ad`,
    finalUrls: [assets.finalUrl.trim()],
    demandGenMultiAssetAd,
  };
}
