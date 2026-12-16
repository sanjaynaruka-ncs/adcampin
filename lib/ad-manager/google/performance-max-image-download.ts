import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import https from "node:https";

import {
  validatePerformanceMaxImageMetadata,
  type PerformanceMaxImageKind,
  type PerformanceMaxImageMetadata,
} from "./performance-max-assets";
import {
  isBlockedPerformanceMaxIpv6,
  validateImageUrlSafety,
} from "./performance-max-image-safety";

const MAX_IMAGE_BYTES = 5_120 * 1_024;
const REQUEST_TIMEOUT_MS = 10_000;

export interface DownloadedPerformanceMaxImage {
  bytes: Buffer;
  metadata: PerformanceMaxImageMetadata;
  sourceUrl: string;
}

export interface DownloadedGoogleAdsImage {
  bytes: Buffer;
  metadata: {
    width: number;
    height: number;
    contentType: string;
    fileSizeBytes: number;
  };
  sourceUrl: string;
}

export class PerformanceMaxImageDownloadError extends Error {
  constructor(
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "PerformanceMaxImageDownloadError";
  }
}

function blockedIpv4(address: string): boolean {
  const parts = address.split(".").map(Number);

  if (
    parts.length !== 4 ||
    parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)
  ) {
    return true;
  }

  const [a, b, c] = parts;

  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && (b === 0 || b === 168)) ||
    (a === 192 && b === 0 && c === 0) ||
    (a === 198 && (b === 18 || b === 19 || b === 51)) ||
    (a === 203 && b === 0 && c === 113)
  );
}

function blockedAddress(address: string): boolean {
  const version = isIP(address);

  if (version === 4) return blockedIpv4(address);
  if (version !== 6) return true;

  return isBlockedPerformanceMaxIpv6(address, blockedIpv4);
}

async function resolvePublicAddress(hostname: string) {
  if (isIP(hostname)) {
    if (blockedAddress(hostname)) {
      throw new PerformanceMaxImageDownloadError(
        "IMAGE_URL_HOST_BLOCKED",
        "The image URL resolves to a blocked address.",
      );
    }

    return { address: hostname, family: isIP(hostname) as 4 | 6 };
  }

  let addresses: Array<{ address: string; family: number }>;

  try {
    addresses = await lookup(hostname, { all: true, verbatim: true });
  } catch {
    throw new PerformanceMaxImageDownloadError(
      "IMAGE_DNS_FAILED",
      "The image hostname could not be resolved.",
    );
  }

  if (
    addresses.length === 0 ||
    addresses.some((entry) => blockedAddress(entry.address))
  ) {
    throw new PerformanceMaxImageDownloadError(
      "IMAGE_URL_HOST_BLOCKED",
      "The image hostname resolves to a blocked or non-public address.",
    );
  }

  return addresses[0];
}

function inspectImage(bytes: Buffer): {
  contentType: string;
  width: number;
  height: number;
} {
  if (
    bytes.length >= 24 &&
    bytes.subarray(0, 8).equals(
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    )
  ) {
    return {
      contentType: "image/png",
      width: bytes.readUInt32BE(16),
      height: bytes.readUInt32BE(20),
    };
  }

  if (
    bytes.length >= 10 &&
    (bytes.toString("ascii", 0, 6) === "GIF87a" ||
      bytes.toString("ascii", 0, 6) === "GIF89a")
  ) {
    return {
      contentType: "image/gif",
      width: bytes.readUInt16LE(6),
      height: bytes.readUInt16LE(8),
    };
  }

  if (bytes.length >= 4 && bytes[0] === 0xff && bytes[1] === 0xd8) {
    let offset = 2;

    while (offset + 4 <= bytes.length) {
      if (bytes[offset] !== 0xff) {
        offset++;
        continue;
      }

      while (offset < bytes.length && bytes[offset] === 0xff) offset++;

      if (offset >= bytes.length) break;

      const marker = bytes[offset++];
      if (marker === 0xd8 || marker === 0xd9 || marker === 0x01) continue;
      if (marker >= 0xd0 && marker <= 0xd7) continue;

      if (offset + 2 > bytes.length) break;

      const segmentLength = bytes.readUInt16BE(offset);

      if (segmentLength < 2 || offset + segmentLength > bytes.length) break;

      const isStartOfFrame =
        [
          0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7,
          0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf,
        ].includes(marker);

      if (isStartOfFrame && segmentLength >= 7) {
        return {
          contentType: "image/jpeg",
          height: bytes.readUInt16BE(offset + 3),
          width: bytes.readUInt16BE(offset + 5),
        };
      }

      offset += segmentLength;
    }
  }

  throw new PerformanceMaxImageDownloadError(
    "IMAGE_CONTENT_INVALID",
    "The downloaded file is not a supported PNG, JPEG, or GIF image.",
  );
}

export async function downloadAndInspectGoogleAdsImage(
  imageUrl: string,
): Promise<DownloadedGoogleAdsImage> {
  const safety = validateImageUrlSafety(imageUrl);

  if (!safety.valid || !safety.normalizedUrl) {
    throw new PerformanceMaxImageDownloadError(
      safety.code ?? "IMAGE_URL_INVALID",
      safety.message ?? "Image URL is invalid.",
    );
  }

  const url = new URL(safety.normalizedUrl);
  const address = await resolvePublicAddress(url.hostname);
  const bytes = await requestImage(url, address);
  const inspected = inspectImage(bytes);

  return {
    bytes,
    metadata: {
      width: inspected.width,
      height: inspected.height,
      contentType: inspected.contentType,
      fileSizeBytes: bytes.length,
    },
    sourceUrl: url.toString(),
  };
}

function requestImage(
  url: URL,
  address: { address: string; family: number },
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const request = https.request(
      url,
      {
        method: "GET",
        headers: { accept: "image/jpeg,image/png,image/gif" },
        timeout: REQUEST_TIMEOUT_MS,
        servername: url.hostname,
        lookup: (_hostname, options, callback) => {
          const resolvedAddress = {
            address: address.address,
            family: address.family,
          };

          if (
            typeof options === "object" &&
            options !== null &&
            options.all === true
          ) {
            callback(null, [resolvedAddress]);
            return;
          }

          callback(
            null,
            resolvedAddress.address,
            resolvedAddress.family
          );
        },
      },
      (response) => {
        if (
          response.statusCode === 301 ||
          response.statusCode === 302 ||
          response.statusCode === 303 ||
          response.statusCode === 307 ||
          response.statusCode === 308
        ) {
          response.resume();
          reject(
            new PerformanceMaxImageDownloadError(
              "IMAGE_REDIRECT_BLOCKED",
              "Image URL redirects are not allowed.",
            ),
          );
          return;
        }

        if (response.statusCode !== 200) {
          response.resume();
          reject(
            new PerformanceMaxImageDownloadError(
              "IMAGE_HTTP_FAILED",
              `Image server returned HTTP ${response.statusCode ?? 0}.`,
            ),
          );
          return;
        }

        const declaredLength = Number(response.headers["content-length"]);

        if (
          Number.isFinite(declaredLength) &&
          declaredLength > MAX_IMAGE_BYTES
        ) {
          response.destroy();
          reject(
            new PerformanceMaxImageDownloadError(
              "IMAGE_FILE_SIZE_INVALID",
              "Image size exceeds the 5 MB limit.",
            ),
          );
          return;
        }

        const chunks: Buffer[] = [];
        let totalBytes = 0;

        response.on("data", (chunk: Buffer | string) => {
          const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
          totalBytes += buffer.length;

          if (totalBytes > MAX_IMAGE_BYTES) {
            response.destroy();
            reject(
              new PerformanceMaxImageDownloadError(
                "IMAGE_FILE_SIZE_INVALID",
                "Image size exceeds the 5 MB limit.",
              ),
            );
            return;
          }

          chunks.push(buffer);
        });

        response.on("end", () => resolve(Buffer.concat(chunks)));
        response.on("error", reject);
      },
    );

    request.on("timeout", () => {
      request.destroy(
        new PerformanceMaxImageDownloadError(
          "IMAGE_DOWNLOAD_TIMEOUT",
          "Image download timed out.",
        ),
      );
    });

    request.on("error", reject);
    request.end();
  });
}

export async function downloadAndValidatePerformanceMaxImage(
  imageUrl: string,
  kind: PerformanceMaxImageKind,
): Promise<DownloadedPerformanceMaxImage> {
  const safety = validateImageUrlSafety(imageUrl);

  if (!safety.valid || !safety.normalizedUrl) {
    throw new PerformanceMaxImageDownloadError(
      safety.code ?? "IMAGE_URL_INVALID",
      safety.message ?? "Image URL is invalid.",
    );
  }

  const url = new URL(safety.normalizedUrl);
  const address = await resolvePublicAddress(url.hostname);
  const bytes = await requestImage(url, address);
  const inspected = inspectImage(bytes);

  const metadata: PerformanceMaxImageMetadata = {
    kind,
    width: inspected.width,
    height: inspected.height,
    contentType: inspected.contentType,
    fileSizeBytes: bytes.length,
  };

  const issues = validatePerformanceMaxImageMetadata(metadata);

  if (issues.length > 0) {
    throw new PerformanceMaxImageDownloadError(
      issues[0].code,
      issues.map((issue) => issue.message).join(" "),
    );
  }

  return {
    bytes,
    metadata,
    sourceUrl: url.toString(),
  };
}

export async function downloadAndValidateGooglePerformanceMaxImage(
  imageUrl: string,
  kind: PerformanceMaxImageKind,
): Promise<DownloadedPerformanceMaxImage> {
  let url: URL;

  try {
    url = new URL(imageUrl);
  } catch {
    throw new PerformanceMaxImageDownloadError(
      "GOOGLE_IMAGE_URL_INVALID",
      "The Google Ads image URL is invalid.",
    );
  }

  if (
    url.protocol !== "https:" ||
    url.hostname.toLowerCase() !== "tpc.googlesyndication.com" ||
    url.port !== "" ||
    url.username !== "" ||
    url.password !== "" ||
    !url.pathname.startsWith("/simgad/") ||
    url.hash !== ""
  ) {
    throw new PerformanceMaxImageDownloadError(
      "GOOGLE_IMAGE_URL_HOST_BLOCKED",
      "The Google Ads image URL does not use an approved Google image host.",
    );
  }

  const address = await resolvePublicAddress(url.hostname);
  const bytes = await requestImage(url, address);
  const inspected = inspectImage(bytes);

  const metadata: PerformanceMaxImageMetadata = {
    kind,
    width: inspected.width,
    height: inspected.height,
    contentType: inspected.contentType,
    fileSizeBytes: bytes.length,
  };

  const issues = validatePerformanceMaxImageMetadata(metadata);

  if (issues.length > 0) {
    throw new PerformanceMaxImageDownloadError(
      issues[0].code,
      issues.map((issue) => issue.message).join(" "),
    );
  }

  return {
    bytes,
    metadata,
    sourceUrl: url.toString(),
  };
}

export function validatePerformanceMaxImageBytes(
  bytes: Buffer,
  kind: PerformanceMaxImageKind,
): DownloadedPerformanceMaxImage {
  if (!Buffer.isBuffer(bytes) || bytes.length <= 0) {
    throw new PerformanceMaxImageDownloadError(
      "IMAGE_CONTENT_INVALID",
      "The uploaded image is empty or invalid.",
    );
  }

  if (bytes.length > MAX_IMAGE_BYTES) {
    throw new PerformanceMaxImageDownloadError(
      "IMAGE_FILE_SIZE_INVALID",
      "Image size exceeds the 5 MB limit.",
    );
  }

  const inspected = inspectImage(bytes);

  const metadata: PerformanceMaxImageMetadata = {
    kind,
    width: inspected.width,
    height: inspected.height,
    contentType: inspected.contentType,
    fileSizeBytes: bytes.length,
  };

  const issues = validatePerformanceMaxImageMetadata(metadata);

  if (issues.length > 0) {
    throw new PerformanceMaxImageDownloadError(
      issues[0].code,
      issues.map((issue) => issue.message).join(" "),
    );
  }

  return {
    bytes,
    metadata,
    sourceUrl: "private-storage",
  };
}
