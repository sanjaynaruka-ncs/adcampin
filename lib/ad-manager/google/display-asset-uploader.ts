import { googleAdsRequest } from "./client";

import {
  downloadAndInspectGoogleAdsImage,
} from "./performance-max-image-download";

import type { DisplayAssets } from "./display-assets";

type GoogleAdsAssetResponse = {
  results?: Array<{
    resourceName?: string;
  }>;
};

export interface UploadedDisplayAssets {
  businessName: string;
  headlines: string[];
  longHeadline: string;
  descriptions: string[];
  landscapeImages: string[];
  squareImages: string[];
  logoImages: string[];
  squareLogoImages: string[];
}

export type DisplayUploadedAssetField =
  keyof UploadedDisplayAssets | "logos";

export interface DisplayUploadedAssetEvent {
  field: DisplayUploadedAssetField;
  resourceName: string;
}

export interface DisplayAssetUploadOptions {
  refreshToken: string;
  customerId: string;
  assets: DisplayAssets;
  googleAdsRequestFn?: typeof googleAdsRequest;
  downloadImageFn?: typeof downloadAndInspectGoogleAdsImage;
  onAssetCreated?: (
    asset: DisplayUploadedAssetEvent,
  ) => Promise<void> | void;
}

interface ImageAssetInput {
  name: string;
  url: string;
}

type DisplayImageSpec = {
  label: string;
  minWidth: number;
  minHeight: number;
  aspectRatio: number;
};

const DISPLAY_IMAGE_SPECS: Record<
  "landscapeImages" | "squareImages",
  DisplayImageSpec
> = {
  landscapeImages: {
    label: "Display landscape image",
    minWidth: 600,
    minHeight: 314,
    aspectRatio: 1.91,
  },
  squareImages: {
    label: "Display square image",
    minWidth: 300,
    minHeight: 300,
    aspectRatio: 1,
  },
};

const DISPLAY_LOGO_SPECS: DisplayImageSpec[] = [
  {
    label: "Display landscape logo",
    minWidth: 512,
    minHeight: 128,
    aspectRatio: 4,
  },
  {
    label: "Display square logo",
    minWidth: 128,
    minHeight: 128,
    aspectRatio: 1,
  },
];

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
    "Google Ads did not return a valid Display asset resource name.",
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

function validateDisplayImageDimensions(
  field: "landscapeImages" | "squareImages",
  width: number,
  height: number,
): void {
  const spec = DISPLAY_IMAGE_SPECS[field];
  const actualRatio = width / height;
  const allowedDifference = spec.aspectRatio * 0.01;

  if (width < spec.minWidth || height < spec.minHeight) {
    throw new Error(
      `${spec.label} must be at least ` +
        `${spec.minWidth}x${spec.minHeight}px. ` +
        `Received ${width}x${height}px.`,
    );
  }

  if (Math.abs(actualRatio - spec.aspectRatio) > allowedDifference) {
    throw new Error(
      `${spec.label} must have an aspect ratio of ` +
        `${spec.aspectRatio.toFixed(2)} (±1%). ` +
        `Received ${width}x${height}px ` +
        `(ratio ${actualRatio.toFixed(3)}).`,
    );
  }
}

function validateDisplayLogoDimensions(
  width: number,
  height: number,
): void {
  const matches = DISPLAY_LOGO_SPECS.some((spec) => {
    if (width < spec.minWidth || height < spec.minHeight) {
      return false;
    }

    const actualRatio = width / height;
    const allowedDifference = spec.aspectRatio * 0.01;

    return Math.abs(actualRatio - spec.aspectRatio) <= allowedDifference;
  });

  if (!matches) {
    throw new Error(
      "Display logo must be either a landscape logo of at least " +
        "512x128px (4:1) or a square logo of at least 128x128px (1:1), " +
        "with a ±1% aspect-ratio tolerance.",
    );
  }
}

interface CreatedDisplayImageAsset {
  resourceName: string;
  width: number;
  height: number;
}

async function createImageAsset(
  refreshToken: string,
  customerId: string,
  input: ImageAssetInput,
  field: "landscapeImages" | "squareImages" | "logos",
  requestFn: typeof googleAdsRequest,
  downloadImageFn: typeof downloadAndInspectGoogleAdsImage,
): Promise<CreatedDisplayImageAsset> {
  const image = await downloadImageFn(input.url);

  if (field === "logos") {
    validateDisplayLogoDimensions(
      image.metadata.width,
      image.metadata.height,
    );
  } else {
    validateDisplayImageDimensions(
      field,
      image.metadata.width,
      image.metadata.height,
    );
  }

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

  return {
    resourceName: requiredResourceName(response, customerId),
    width: image.metadata.width,
    height: image.metadata.height,
  };
}

async function recordCreatedAsset(
  field: DisplayUploadedAssetField,
  resourceName: string,
  onAssetCreated?: DisplayAssetUploadOptions["onAssetCreated"],
): Promise<void> {
  await onAssetCreated?.({
    field,
    resourceName,
  });
}

async function createImageAssets(
  refreshToken: string,
  customerId: string,
  label: string,
  field: "landscapeImages" | "squareImages" | "logos",
  values: string[],
  requestFn: typeof googleAdsRequest,
  downloadImageFn: typeof downloadAndInspectGoogleAdsImage,
  onAssetCreated?: DisplayAssetUploadOptions["onAssetCreated"],
): Promise<string[]> {
  const resources: string[] = [];

  for (let index = 0; index < values.length; index++) {
    const createdAsset = await createImageAsset(
      refreshToken,
      customerId,
      {
        name: `AdCampin Display ${label} ${index + 1}`,
        url: values[index],
      },
      field,
      requestFn,
      downloadImageFn,
    );

    resources.push(createdAsset.resourceName);

    await recordCreatedAsset(
      field,
      createdAsset.resourceName,
      onAssetCreated,
    );
  }

  return resources;
}

async function createDisplayLogoAssets(
  refreshToken: string,
  customerId: string,
  values: string[],
  requestFn: typeof googleAdsRequest,
  downloadImageFn: typeof downloadAndInspectGoogleAdsImage,
  onAssetCreated?: DisplayAssetUploadOptions["onAssetCreated"],
): Promise<{
  logoImages: string[];
  squareLogoImages: string[];
}> {
  const logoImages: string[] = [];
  const squareLogoImages: string[] = [];

  for (let index = 0; index < values.length; index++) {
    const createdAsset = await createImageAsset(
      refreshToken,
      customerId,
      {
        name: `AdCampin Display Logo ${index + 1}`,
        url: values[index],
      },
      "logos",
      requestFn,
      downloadImageFn,
    );

    const { resourceName, width, height } = createdAsset;
    const ratio = width / height;

    const isSquare =
      width >= 128 &&
      height >= 128 &&
      Math.abs(ratio - 1) <= 0.01;

    if (isSquare) {
      squareLogoImages.push(resourceName);
    } else {
      logoImages.push(resourceName);
    }

    // Keep the existing recovery field name unchanged.
    await recordCreatedAsset(
      "logos",
      resourceName,
      onAssetCreated,
    );
  }

  return {
    logoImages,
    squareLogoImages,
  };
}

export async function uploadDisplayAssets(
  options: DisplayAssetUploadOptions,
): Promise<UploadedDisplayAssets> {
  const {
    refreshToken,
    customerId,
    assets,
  } = options;

  if (!/^\d+$/.test(cleanCustomerId(customerId))) {
    throw new Error("A valid Google Ads customer ID is required.");
  }

  const requestFn = options.googleAdsRequestFn ?? googleAdsRequest;
  const downloadImageFn =
    options.downloadImageFn ?? downloadAndInspectGoogleAdsImage;

  const uploaded: UploadedDisplayAssets = {
    businessName: assets.businessName.trim(),
    headlines: assets.headlines.map((text) => text.trim()),
    longHeadline: assets.longHeadline.trim(),
    descriptions: assets.descriptions.map((text) => text.trim()),
    landscapeImages: [],
    squareImages: [],
    logoImages: [],
    squareLogoImages: [],
  };
  
  uploaded.landscapeImages = await createImageAssets(
    refreshToken,
    customerId,
    "Landscape Image",
    "landscapeImages",
    assets.marketingImageUrls,
    requestFn,
    downloadImageFn,
    options.onAssetCreated,
  );

  uploaded.squareImages = await createImageAssets(
    refreshToken,
    customerId,
    "Square Image",
    "squareImages",
    assets.squareMarketingImageUrls,
    requestFn,
    downloadImageFn,
    options.onAssetCreated,
  );

  const uploadedLogos = await createDisplayLogoAssets(
    refreshToken,
    customerId,
    assets.logoUrls ?? [],
    requestFn,
    downloadImageFn,
    options.onAssetCreated,
  );

  uploaded.logoImages = uploadedLogos.logoImages;
  uploaded.squareLogoImages = uploadedLogos.squareLogoImages;

  return uploaded;
}
