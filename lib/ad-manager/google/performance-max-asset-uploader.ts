
import { googleAdsRequest } from "./client";
import {
  downloadAndValidatePerformanceMaxImage,
} from "./performance-max-image-download";
import type {
  PerformanceMaxAssets,
  PerformanceMaxImageKind,
} from "./performance-max-assets";

type GoogleAdsAssetResponse = {
  results?: Array<{
    resourceName?: string;
  }>;
};

export interface UploadedPerformanceMaxAssets {
  businessName: string;
  headlines: string[];
  longHeadlines: string[];
  descriptions: string[];
  landscapeImages: string[];
  squareImages: string[];
  portraitImages: string[];
  logos: string[];
}

export type PerformanceMaxUploadedAssetField =
  keyof UploadedPerformanceMaxAssets;

export interface PerformanceMaxUploadedAssetEvent {
  field: PerformanceMaxUploadedAssetField;
  resourceName: string;
}

export interface PerformanceMaxAssetUploadOptions {
  refreshToken: string;
  customerId: string;
  assets: PerformanceMaxAssets;
  googleAdsRequestFn?: typeof googleAdsRequest;
  downloadImageFn?: typeof downloadAndValidatePerformanceMaxImage;
  onAssetCreated?: (
    asset: PerformanceMaxUploadedAssetEvent,
  ) => Promise<void> | void;
}

interface TextAssetInput {
  name: string;
  text: string;
}

interface ImageAssetInput {
  name: string;
  url: string;
  kind: PerformanceMaxImageKind;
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
    "Google Ads did not return a valid asset resource name.",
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

async function createImageAsset(
  refreshToken: string,
  customerId: string,
  input: ImageAssetInput,
  requestFn: typeof googleAdsRequest,
  downloadImageFn: typeof downloadAndValidatePerformanceMaxImage,
): Promise<string> {
  const image = await downloadImageFn(input.url, input.kind);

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
  field: PerformanceMaxUploadedAssetField,
  resourceName: string,
  onAssetCreated?: PerformanceMaxAssetUploadOptions["onAssetCreated"],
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
  field: PerformanceMaxUploadedAssetField,
  values: string[],
  requestFn: typeof googleAdsRequest,
  onAssetCreated?: PerformanceMaxAssetUploadOptions["onAssetCreated"],
): Promise<string[]> {
  const resources: string[] = [];

  for (let index = 0; index < values.length; index++) {
    const resourceName = await createTextAsset(
      refreshToken,
      customerId,
      {
        name: `AdCampin PMax ${label} ${index + 1}`,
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
  field: PerformanceMaxUploadedAssetField,
  values: string[],
  kind: PerformanceMaxImageKind,
  requestFn: typeof googleAdsRequest,
  downloadImageFn: typeof downloadAndValidatePerformanceMaxImage,
  onAssetCreated?: PerformanceMaxAssetUploadOptions["onAssetCreated"],
): Promise<string[]> {
  const resources: string[] = [];

  for (let index = 0; index < values.length; index++) {
    const resourceName = await createImageAsset(
      refreshToken,
      customerId,
      {
        name: `AdCampin PMax ${label} ${index + 1}`,
        url: values[index],
        kind,
      },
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

export async function uploadPerformanceMaxAssets(
  options: PerformanceMaxAssetUploadOptions,
): Promise<UploadedPerformanceMaxAssets> {
  const { refreshToken, customerId, assets } = options;

  if (!/^\d+$/.test(cleanCustomerId(customerId))) {
    throw new Error("A valid Google Ads customer ID is required.");
  }

  const requestFn = options.googleAdsRequestFn ?? googleAdsRequest;
  const downloadImageFn =
    options.downloadImageFn ?? downloadAndValidatePerformanceMaxImage;

  const uploaded: UploadedPerformanceMaxAssets = {
    businessName: "",
    headlines: [],
    longHeadlines: [],
    descriptions: [],
    landscapeImages: [],
    squareImages: [],
    portraitImages: [],
    logos: [],
  };

  uploaded.businessName = await createTextAsset(
    refreshToken,
    customerId,
    {
      name: "AdCampin PMax Business Name",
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

  uploaded.longHeadlines = await createTextAssets(
    refreshToken,
    customerId,
    "Long Headline",
    "longHeadlines",
    assets.longHeadlines,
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

  uploaded.landscapeImages = await createImageAssets(
    refreshToken,
    customerId,
    "Landscape Image",
    "landscapeImages",
    assets.landscapeImageUrls,
    "landscape",
    requestFn,
    downloadImageFn,
    options.onAssetCreated,
  );

  uploaded.squareImages = await createImageAssets(
    refreshToken,
    customerId,
    "Square Image",
    "squareImages",
    assets.squareImageUrls,
    "square",
    requestFn,
    downloadImageFn,
    options.onAssetCreated,
  );

  uploaded.portraitImages = await createImageAssets(
    refreshToken,
    customerId,
    "Portrait Image",
    "portraitImages",
    assets.portraitImageUrls,
    "portrait",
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
    "logo",
    requestFn,
    downloadImageFn,
    options.onAssetCreated,
  );

  return uploaded;
}
