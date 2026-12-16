import { createHash } from "node:crypto";

import { googleAdsRequest } from "./client";
import {
  downloadAndValidateGooglePerformanceMaxImage,
} from "./performance-max-image-download";
import type {
  PerformanceMaxImageKind,
} from "./performance-max-assets";

export interface PmaxResolvedStoredImage {
  kind: PerformanceMaxImageKind;
  path: string;
  bytes: Buffer;
  sha256: string;
  contentType: string;
  fileSizeBytes: number;
  width: number;
  height: number;
}

export interface PmaxAssetLookupInput {
  refreshToken: string;
  customerId: string;
  businessName: string;
  headlines: string[];
  longHeadlines: string[];
  descriptions: string[];
  images: PmaxResolvedStoredImage[];
  googleAdsRequestFn?: typeof googleAdsRequest;
  downloadImageFn?: typeof downloadAndValidateGooglePerformanceMaxImage;
}

export interface PmaxResolvedTextAsset {
  text: string;
  resourceName: string | null;
  matched: boolean;
}

export interface PmaxResolvedImageAsset {
  kind: PerformanceMaxImageKind;
  path: string;
  resourceName: string | null;
  matched: boolean;
  sha256: string;
}

export interface PmaxAssetLookupResult {
  customerId: string;
  businessName: PmaxResolvedTextAsset;
  headlines: PmaxResolvedTextAsset[];
  longHeadlines: PmaxResolvedTextAsset[];
  descriptions: PmaxResolvedTextAsset[];
  images: PmaxResolvedImageAsset[];
  reusableAssetCount: number;
  newAssetCount: number;
}

interface GoogleAdsAssetRow {
  asset?: {
    resourceName?: string;
    id?: string | number;
    type?: string;
    status?: string;
    textAsset?: {
      text?: string;
    };
    imageAsset?: {
      fileSize?: string | number;
      mimeType?: string;
      fullSize?: {
        url?: string;
        widthPixels?: string | number;
        heightPixels?: string | number;
      };
    };
  };
}

interface GoogleAdsSearchStreamBatch {
  results?: GoogleAdsAssetRow[];
}

interface GoogleAdsAsset {
  resourceName: string;
  type: string;
  text?: string;
  imageUrl?: string;
  mimeType?: string;
  fileSizeBytes?: number;
  width?: number;
  height?: number;
}

function cleanCustomerId(value: string): string {
  return value.replace(/-/g, "").trim();
}

function normalizeText(value: string): string {
  return value
    .normalize("NFKC")
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase("en");
}

function getGoogleMimeType(contentType: string): string | null {
  switch (contentType.toLowerCase()) {
    case "image/jpeg":
      return "IMAGE_JPEG";
    case "image/png":
      return "IMAGE_PNG";
    case "image/gif":
      return "IMAGE_GIF";
    default:
      return null;
  }
}

function getRows(
  response: GoogleAdsSearchStreamBatch[],
): GoogleAdsAssetRow[] {
  if (!Array.isArray(response)) {
    throw new Error(
      "Google Ads returned an invalid asset search response.",
    );
  }

  return response.flatMap((batch) => batch.results ?? []);
}

function getAssetRecords(
  rows: GoogleAdsAssetRow[],
  customerId: string,
): GoogleAdsAsset[] {
  const expectedPrefix = `customers/${customerId}/assets/`;

  const records: GoogleAdsAsset[] = [];

  for (const row of rows) {
    const asset = row.asset;

    if (
      !asset ||
      typeof asset.resourceName !== "string" ||
      !asset.resourceName.startsWith(expectedPrefix) ||
      asset.status === "REMOVED"
    ) {
      continue;
    }

    if (asset.type === "TEXT") {
      records.push({
        resourceName: asset.resourceName,
        type: asset.type,
        text: asset.textAsset?.text,
      });

      continue;
    }

    if (asset.type === "IMAGE") {
      records.push({
        resourceName: asset.resourceName,
        type: asset.type,
        imageUrl: asset.imageAsset?.fullSize?.url,
        mimeType: asset.imageAsset?.mimeType,
        fileSizeBytes: Number(asset.imageAsset?.fileSize),
        width: Number(asset.imageAsset?.fullSize?.widthPixels),
        height: Number(asset.imageAsset?.fullSize?.heightPixels),
      });
    }
  }

  return records;
}

function findTextAsset(
  requestedText: string,
  assets: GoogleAdsAsset[],
): string | null {
  const normalizedRequested = normalizeText(requestedText);

  if (!normalizedRequested) {
    return null;
  }

  const matches = assets
    .filter(
      (asset) =>
        asset.type === "TEXT" &&
        typeof asset.text === "string" &&
        normalizeText(asset.text) === normalizedRequested,
    )
    .sort((a, b) => a.resourceName.localeCompare(b.resourceName));

  return matches[0]?.resourceName ?? null;
}

function resolveTextList(
  requestedTexts: string[],
  assets: GoogleAdsAsset[],
): PmaxResolvedTextAsset[] {
  return requestedTexts.map((text) => {
    const resourceName = findTextAsset(text, assets);

    return {
      text,
      resourceName,
      matched: resourceName !== null,
    };
  });
}

function getSha256(bytes: Buffer): string {
  return createHash("sha256").update(bytes).digest("hex");
}

function imageMetadataMatches(
  stored: PmaxResolvedStoredImage,
  candidate: GoogleAdsAsset,
): boolean {
  const expectedMimeType = getGoogleMimeType(stored.contentType);

  return (
    expectedMimeType !== null &&
    candidate.type === "IMAGE" &&
    candidate.mimeType === expectedMimeType &&
    candidate.width === stored.width &&
    candidate.height === stored.height &&
    candidate.fileSizeBytes === stored.fileSizeBytes &&
    typeof candidate.imageUrl === "string" &&
    candidate.imageUrl.length > 0
  );
}

async function findMatchingImageAsset(
  stored: PmaxResolvedStoredImage,
  candidates: GoogleAdsAsset[],
  hashCache: Map<string, string>,
  downloadImageFn: typeof downloadAndValidateGooglePerformanceMaxImage,
): Promise<string | null> {
  for (const candidate of candidates) {
    if (!imageMetadataMatches(stored, candidate)) {
      continue;
    }

    const imageUrl = candidate.imageUrl!;

    let candidateHash = hashCache.get(imageUrl);

    if (!candidateHash) {
      const downloaded = await downloadImageFn(
        imageUrl,
        stored.kind,
      );

      candidateHash = getSha256(downloaded.bytes);
      hashCache.set(imageUrl, candidateHash);
    }

    if (candidateHash === stored.sha256) {
      return candidate.resourceName;
    }
  }

  return null;
}

export async function resolveExistingPerformanceMaxAssets(
  input: PmaxAssetLookupInput,
): Promise<PmaxAssetLookupResult> {
  const customerId = cleanCustomerId(input.customerId);

  if (!/^\d{10}$/.test(customerId)) {
    throw new Error("A valid Google Ads customer ID is required.");
  }

  if (!input.refreshToken.trim()) {
    throw new Error("A Google Ads refresh token is required.");
  }

  if (!input.businessName.trim()) {
    throw new Error("A business name is required.");
  }

  const query = `
    SELECT
      asset.id,
      asset.resource_name,
      asset.type,
      asset.status,
      asset.text_asset.text,
      asset.image_asset.file_size,
      asset.image_asset.mime_type,
      asset.image_asset.full_size.url,
      asset.image_asset.full_size.width_pixels,
      asset.image_asset.full_size.height_pixels
    FROM asset
    WHERE asset.status != 'REMOVED'
    ORDER BY asset.id
  `;

  const googleAdsRequestFn =
    input.googleAdsRequestFn ?? googleAdsRequest;

  const response =
    await googleAdsRequestFn<GoogleAdsSearchStreamBatch[]>(
      input.refreshToken,
      customerId,
      "googleAds:searchStream",
      {
        method: "POST",
        body: JSON.stringify({ query }),
      },
    );

  const assets = getAssetRecords(getRows(response), customerId);
  const textAssets = assets.filter((asset) => asset.type === "TEXT");
  const imageAssets = assets.filter((asset) => asset.type === "IMAGE");

  const businessNameResource = findTextAsset(
    input.businessName,
    textAssets,
  );

  const businessName: PmaxResolvedTextAsset = {
    text: input.businessName,
    resourceName: businessNameResource,
    matched: businessNameResource !== null,
  };

  const headlines = resolveTextList(input.headlines, textAssets);
  const longHeadlines = resolveTextList(
    input.longHeadlines,
    textAssets,
  );
  const descriptions = resolveTextList(
    input.descriptions,
    textAssets,
  );

  const hashCache = new Map<string, string>();
  const resolvedImages: PmaxResolvedImageAsset[] = [];

  for (const storedImage of input.images) {
    const resourceName = await findMatchingImageAsset(
      storedImage,
      imageAssets,
      hashCache,
      input.downloadImageFn ??
        downloadAndValidateGooglePerformanceMaxImage,
    );

    resolvedImages.push({
      kind: storedImage.kind,
      path: storedImage.path,
      resourceName,
      matched: resourceName !== null,
      sha256: storedImage.sha256,
    });
  }

  const allTextAssets = [
    businessName,
    ...headlines,
    ...longHeadlines,
    ...descriptions,
  ];

  const reusableAssetCount = [
    ...allTextAssets,
    ...resolvedImages,
  ].filter((asset) => asset.matched).length;

  const totalAssetCount =
    allTextAssets.length + resolvedImages.length;

  return {
    customerId,
    businessName,
    headlines,
    longHeadlines,
    descriptions,
    images: resolvedImages,
    reusableAssetCount,
    newAssetCount: totalAssetCount - reusableAssetCount,
  };
}
