
import { googleAdsRequest } from "./client";

import {
  downloadAndInspectGoogleAdsImage,
} from "./performance-max-image-download";

import type {
  DemandGenAssets,
} from "./demand-gen-assets";

type GoogleAdsAssetResponse = {
  results?: Array<{
    resourceName?: string;
  }>;
};

export interface UploadedDemandGenAssets {
  businessName: string;
  headlines: string[];
  descriptions: string[];
  marketingImages: string[];
  squareMarketingImages: string[];
  portraitMarketingImages: string[];
  tallPortraitMarketingImages: string[];
  classicDisplayImages: string[];
  logos: string[];
}

export type DemandGenUploadedAssetField =
  keyof UploadedDemandGenAssets;

export interface DemandGenUploadedAssetEvent {
  field: DemandGenUploadedAssetField;
  resourceName: string;
}

export interface DemandGenAssetUploadOptions {
  refreshToken: string;
  customerId: string;
  assets: DemandGenAssets;
  googleAdsRequestFn?: typeof googleAdsRequest;
  downloadImageFn?: typeof downloadAndInspectGoogleAdsImage;
  onAssetCreated?: (
    asset: DemandGenUploadedAssetEvent,
  ) => Promise<void> | void;
}

interface TextAssetInput {
  name: string;
  text: string;
}

interface ImageAssetInput {
  name: string;
  url: string;
}

function cleanCustomerId(customerId: string): string {
  return customerId.replace(/-/g, "").trim();
}

function requiredResourceName(
  response: GoogleAdsAssetResponse,
  customerId: string,
): string {
  const name = response.results?.[0]?.resourceName;

  if (typeof name === "string") {
    const expectedPrefix =
      `customers/${cleanCustomerId(customerId)}/assets/`;

    if (
      name.startsWith(expectedPrefix) &&
      /^\d+$/.test(name.slice(expectedPrefix.length))
    ) {
      return name;
    }
  }

  throw new Error(
    "Google Ads did not return a valid Demand Gen asset resource name.",
  );
}

function imageMimeType(contentType: string): string {
  switch (contentType.toLowerCase()) {
    case "image/jpeg":
      return "IMAGE_JPEG";
    case "image/png":
      return "IMAGE_PNG";
    case "image/gif":
      return "IMAGE_GIF";
    default:
      throw new Error("Unsupported Google Ads image format.");
  }
}

async function createTextAsset(
  refreshToken: string,
  customerId: string,
  input: TextAssetInput,
  requestFn: typeof googleAdsRequest,
): Promise<string> {
  const response = await requestFn<GoogleAdsAssetResponse>(
    refreshToken,
    customerId,
    "assets:mutate",
    {
      method: "POST",
      body: JSON.stringify({
        operations: [
          {
            create: {
              name: input.name,
              textAsset: {
                text: input.text,
              },
            },
          },
        ],
      }),
    },
  );

  return requiredResourceName(response, customerId);
}

type DemandGenImageSpec = {
  label: string;
  minWidth: number;
  minHeight: number;
  aspectRatio: number;
};

const DEMAND_GEN_IMAGE_SPECS: Partial<
  Record<DemandGenUploadedAssetField, DemandGenImageSpec>
> = {
  marketingImages: {
    label: "Landscape marketing image",
    minWidth: 600,
    minHeight: 314,
    aspectRatio: 1.91,
  },
  squareMarketingImages: {
    label: "Square marketing image",
    minWidth: 300,
    minHeight: 300,
    aspectRatio: 1,
  },
  portraitMarketingImages: {
    label: "Portrait marketing image",
    minWidth: 480,
    minHeight: 600,
    aspectRatio: 4 / 5,
  },
  tallPortraitMarketingImages: {
    label: "Tall portrait marketing image",
    minWidth: 600,
    minHeight: 1067,
    aspectRatio: 9 / 16,
  },
  logos: {
    label: "Logo",
    minWidth: 144,
    minHeight: 144,
    aspectRatio: 1,
  },
};

function validateDemandGenImageDimensions(
  field: DemandGenUploadedAssetField,
  width: number,
  height: number,
): void {
  const spec = DEMAND_GEN_IMAGE_SPECS[field];

  // Classic display images use separate display-ad dimensions.
  if (!spec) {
    return;
  }

  const actualRatio = width / height;
  const ratioDifference = Math.abs(actualRatio - spec.aspectRatio);
  const allowedDifference = spec.aspectRatio * 0.01;

  if (width < spec.minWidth || height < spec.minHeight) {
    throw new Error(
      `${spec.label} must be at least ${spec.minWidth}x${spec.minHeight}px. ` +
        `Received ${width}x${height}px.`,
    );
  }

  if (ratioDifference > allowedDifference) {
    throw new Error(
      `${spec.label} must have an aspect ratio of ${spec.aspectRatio.toFixed(2)} ` +
        `(±1%). Received ${width}x${height}px ` +
        `(ratio ${actualRatio.toFixed(3)}).`,
    );
  }
}

async function createImageAsset(
  refreshToken: string,
  customerId: string,
  input: ImageAssetInput,
  field: DemandGenUploadedAssetField,
  requestFn: typeof googleAdsRequest,
  downloadImageFn: typeof downloadAndInspectGoogleAdsImage,
): Promise<string> {
const image = await downloadImageFn(input.url);

validateDemandGenImageDimensions(
  field,
  image.metadata.width,
  image.metadata.height,
);

  const response = await requestFn<GoogleAdsAssetResponse>(
    refreshToken,
    customerId,
    "assets:mutate",
    {
      method: "POST",
      body: JSON.stringify({
        operations: [
          {
            create: {
              name: `${input.name} ${Date.now()}`,
              imageAsset: {
                data: image.bytes.toString("base64"),
                fileSize: String(image.metadata.fileSizeBytes),
                mimeType: imageMimeType(image.metadata.contentType),
                fullSize: {
                  heightPixels: String(image.metadata.height),
                  widthPixels: String(image.metadata.width),
                  url: image.sourceUrl,
                },
              },
            },
          },
        ],
      }),
    },
  );

  return requiredResourceName(response, customerId);
}

async function recordCreatedAsset(
  field: DemandGenUploadedAssetField,
  resourceName: string,
  onAssetCreated?: DemandGenAssetUploadOptions["onAssetCreated"],
): Promise<void> {
  await onAssetCreated?.({
    field,
    resourceName,
  });
}

async function createTextAssets(
  refreshToken: string,
  customerId: string,
  label: string,
  field: DemandGenUploadedAssetField,
  values: string[],
  requestFn: typeof googleAdsRequest,
  onAssetCreated?: DemandGenAssetUploadOptions["onAssetCreated"],
): Promise<string[]> {
  const resources: string[] = [];

  for (let index = 0; index < values.length; index++) {
    const resourceName = await createTextAsset(
      refreshToken,
      customerId,
      {
        name: `AdCampin Demand Gen ${label} ${index + 1}`,
        text: values[index].trim(),
      },
      requestFn,
    );

    resources.push(resourceName);

    await recordCreatedAsset(
      field,
      resourceName,
      onAssetCreated,
    );
  }

  return resources;
}

async function createImageAssets(
  refreshToken: string,
  customerId: string,
  label: string,
  field: DemandGenUploadedAssetField,
  values: string[],
  requestFn: typeof googleAdsRequest,
  downloadImageFn: typeof downloadAndInspectGoogleAdsImage,
  onAssetCreated?: DemandGenAssetUploadOptions["onAssetCreated"],
): Promise<string[]> {
  const resources: string[] = [];

  for (let index = 0; index < values.length; index++) {
const resourceName = await createImageAsset(
  refreshToken,
  customerId,
  {
    name: `AdCampin Demand Gen ${label} ${index + 1}`,
    url: values[index],
  },
  field,
  requestFn,
  downloadImageFn,
);

    resources.push(resourceName);

    await recordCreatedAsset(
      field,
      resourceName,
      onAssetCreated,
    );
  }

  return resources;
}

export async function uploadDemandGenAssets(
  options: DemandGenAssetUploadOptions,
): Promise<UploadedDemandGenAssets> {
  const { refreshToken, customerId, assets } = options;

  if (!/^\d+$/.test(cleanCustomerId(customerId))) {
    throw new Error("A valid Google Ads customer ID is required.");
  }

  const requestFn = options.googleAdsRequestFn ?? googleAdsRequest;

  const downloadImageFn =
    options.downloadImageFn ?? downloadAndInspectGoogleAdsImage;

  const uploaded: UploadedDemandGenAssets = {
    businessName: "",
    headlines: [],
    descriptions: [],
    marketingImages: [],
    squareMarketingImages: [],
    portraitMarketingImages: [],
    tallPortraitMarketingImages: [],
    classicDisplayImages: [],
    logos: [],
  };

  uploaded.businessName = await createTextAsset(
    refreshToken,
    customerId,
    {
      name: "AdCampin Demand Gen Business Name",
      text: assets.businessName.trim(),
    },
    requestFn,
  );

  await recordCreatedAsset(
    "businessName",
    uploaded.businessName,
    options.onAssetCreated,
  );

  uploaded.headlines = await createTextAssets(
    refreshToken,
    customerId,
    "Headline",
    "headlines",
    assets.headlines,
    requestFn,
    options.onAssetCreated,
  );

  uploaded.descriptions = await createTextAssets(
    refreshToken,
    customerId,
    "Description",
    "descriptions",
    assets.descriptions,
    requestFn,
    options.onAssetCreated,
  );

  uploaded.marketingImages = await createImageAssets(
    refreshToken,
    customerId,
    "Landscape Marketing Image",
    "marketingImages",
    assets.marketingImageUrls,
    requestFn,
    downloadImageFn,
    options.onAssetCreated,
  );

  uploaded.squareMarketingImages = await createImageAssets(
    refreshToken,
    customerId,
    "Square Marketing Image",
    "squareMarketingImages",
    assets.squareMarketingImageUrls,
    requestFn,
    downloadImageFn,
    options.onAssetCreated,
  );

  uploaded.portraitMarketingImages = await createImageAssets(
    refreshToken,
    customerId,
    "Portrait Marketing Image",
    "portraitMarketingImages",
    assets.portraitMarketingImageUrls,
    requestFn,
    downloadImageFn,
    options.onAssetCreated,
  );

  uploaded.tallPortraitMarketingImages = await createImageAssets(
    refreshToken,
    customerId,
    "Tall Portrait Marketing Image",
    "tallPortraitMarketingImages",
    assets.tallPortraitMarketingImageUrls,
    requestFn,
    downloadImageFn,
    options.onAssetCreated,
  );

  uploaded.classicDisplayImages = await createImageAssets(
    refreshToken,
    customerId,
    "Classic Display Image",
    "classicDisplayImages",
    assets.classicDisplayImageUrls,
    requestFn,
    downloadImageFn,
    options.onAssetCreated,
  );

  uploaded.logos = await createImageAssets(
    refreshToken,
    customerId,
    "Logo",
    "logos",
    assets.logoUrls,
    requestFn,
    downloadImageFn,
    options.onAssetCreated,
  );

  return uploaded;
}
