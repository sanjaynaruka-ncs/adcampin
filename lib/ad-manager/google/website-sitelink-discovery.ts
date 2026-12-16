import * as cheerio from "cheerio";

import { lookup } from "node:dns/promises";

import { isIP } from "node:net";

import { request as httpsRequest } from "node:https";

import type { LookupFunction } from "node:net";

export interface WebsiteSitelinkCandidate {
  url: string;
  title: string;
  description: string;
}

export interface WebsiteSitelinkDiscoveryResult {
  homepage: string;
  candidates: WebsiteSitelinkCandidate[];
  pagesScanned: number;
  errors: string[];
}

const MAX_PAGES = 30;

const MAX_LINKS_PER_PAGE = 100;

const REQUEST_TIMEOUT_MS = 8000;

const MAX_REDIRECTS = 3;

const MAX_HTML_RESPONSE_BYTES = 2 * 1024 * 1024; // 2 MB

const BLOCKED_PATH_PATTERN =
  /\/(login|logout|register|signup|signin|account|cart|checkout|payment|privacy|terms|wp-admin|admin)(\/|$)/i;

const BLOCKED_EXTENSIONS =
  /\.(pdf|jpg|jpeg|png|gif|webp|svg|zip|rar|mp4|mp3|doc|docx|xls|xlsx|css|js)(\/|$)/i;

function isPublicIp(ip: string): boolean {
  if (isIP(ip) === 4) {
    const parts = ip.split(".").map(Number);

    if (parts.length !== 4) return false;

    const [a, b] = parts;

    if (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      a >= 224 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 192 && b === 0)
    ) {
      return false;
    }

    return true;
  }

  if (isIP(ip) === 6) {
    const normalized = ip.toLowerCase();

    // Allow only globally routable IPv6 addresses.
    if (
      normalized === "::1" ||
      normalized.startsWith("fe80:") ||
      normalized.startsWith("fc") ||
      normalized.startsWith("fd") ||
      normalized.startsWith("::ffff:")
    ) {
      return false;
    }

    // Global unicast IPv6 currently occupies 2000::/3.
    return normalized.startsWith("2") || normalized.startsWith("3");
  }

  return false;
}

async function isSafeHost(hostname: string): Promise<boolean> {
  const normalized = hostname.toLowerCase();

  if (
    normalized === "localhost" ||
    normalized.endsWith(".localhost") ||
    normalized.endsWith(".local") ||
    normalized.endsWith(".internal")
  ) {
    return false;
  }

  // Reject IP literals unless they are verified public IP addresses.
  if (isIP(normalized)) {
    return isPublicIp(normalized);
  }

  try {
    const records = await lookup(normalized, { all: true });

    return (
      records.length > 0 &&
      records.every((record) => isPublicIp(record.address))
    );
  } catch {
    return false;
  }
}

function normalizeUrl(value: string, baseUrl: string): URL | null {
  try {
    const url = new URL(value, baseUrl);

    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.port ||
      url.hostname.toLowerCase() !==
        new URL(baseUrl).hostname.toLowerCase()
    ) {
      return null;
    }

    url.hash = "";
    url.search = "";

    if (url.pathname !== "/") {
      url.pathname = url.pathname.replace(/\/+$/, "");
    }

    return url;
  } catch {
    return null;
  }
}

function isEligiblePageUrl(url: URL): boolean {
  const pathname = url.pathname.toLowerCase();

  if (BLOCKED_PATH_PATTERN.test(pathname)) return false;
  if (BLOCKED_EXTENSIONS.test(pathname)) return false;

  if (pathname.split("/").filter(Boolean).length > 5) {
    return false;
  }

  return true;
}

function cleanText(value: string, maxLength: number): string {
  return value
    .replace(/\s+/g, " ")
    .replace(/[\u0000-\u001f]/g, "")
    .trim()
    .slice(0, maxLength);
}

async function safeFetch(
  initialUrl: URL,
  homepageHost: string,
): Promise<Response | null> {
  let currentUrl = initialUrl;

  for (let redirectCount = 0; redirectCount <= MAX_REDIRECTS; redirectCount++) {
    if (
      currentUrl.protocol !== "https:" ||
      currentUrl.hostname.toLowerCase() !== homepageHost ||
      currentUrl.username ||
      currentUrl.password ||
      currentUrl.port
    ) {
      return null;
    }

    if (!(await isSafeHost(currentUrl.hostname))) {
      return null;
    }

    let response: Response;

    try {
      response = await new Promise<Response>((resolve, reject) => {
        const pinnedLookup = ((
          hostname: string,
          options: { all?: boolean },
          callback: (
            error: NodeJS.ErrnoException | null,
            address?: string | Array<{ address: string; family: number }>,
            family?: number,
          ) => void,
        ) => {
          lookup(hostname, { all: true })
            .then((addresses) => {
              if (
                addresses.length === 0 ||
                addresses.some((record) => !isPublicIp(record.address))
              ) {
                const error = new Error(
                  "Connection blocked: hostname resolved to a non-public IP address.",
                ) as NodeJS.ErrnoException;

                error.code = "EPERM";
                callback(error);
                return;
              }

              if (options.all) {
                callback(null, addresses);
                return;
              }

              const firstAddress = addresses[0];
              callback(null, firstAddress.address, firstAddress.family);
            })
            .catch((error: NodeJS.ErrnoException) => {
              callback(error);
            });
        }) as LookupFunction;

        const request = httpsRequest(
          currentUrl,
          {
            method: "GET",
            signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
            lookup: pinnedLookup,
            headers: {
              "User-Agent": "AdCampin-SitelinkDiscovery/1.0",
              Accept: "text/html,application/xml,text/xml;q=0.9",
            },
          },
          (incomingResponse) => {
            const chunks: Buffer[] = [];

            let receivedBytes = 0;

            incomingResponse.on("data", (chunk: Buffer) => {
              const buffer = Buffer.from(chunk);

              receivedBytes += buffer.length;

              if (receivedBytes > MAX_HTML_RESPONSE_BYTES) {
                const error = new Error(
                  "Website response exceeded the 2 MB size limit.",
                );

                incomingResponse.destroy(error);

                reject(error);

                return;
              }

              chunks.push(buffer);
            });

            incomingResponse.on("end", () => {
              const status = incomingResponse.statusCode ?? 500;

              const headers = new Headers();

              for (const [key, value] of Object.entries(
                incomingResponse.headers,
              )) {
                if (value === undefined) continue;

                headers.set(
                  key,
                  Array.isArray(value) ? value.join(", ") : value,
                );
              }

              const body =
                status === 204 || status === 304
                  ? null
                  : Buffer.concat(chunks);

              resolve(
                new Response(body, {
                  status,
                  headers,
                }),
              );
            });

            incomingResponse.on("error", reject);
          },
        );

        request.on("error", reject);
        request.end();
      });
    } catch {
      return null;
    }

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");

      if (!location || redirectCount === MAX_REDIRECTS) {
        return null;
      }

      const nextUrl = normalizeUrl(location, currentUrl.toString());

      if (!nextUrl) {
        return null;
      }

      currentUrl = nextUrl;
      continue;
    }

    if (!response.ok) {
      return null;
    }

    return response;
  }

  return null;
}

function extractPageMetadata(
  html: string,
  url: string,
): WebsiteSitelinkCandidate | null {
  const $ = cheerio.load(html);

  $("script,style,noscript,iframe,svg").remove();

  const title =
    cleanText($("title").first().text(), 200) ||
    cleanText(
      $('meta[property="og:title"]').attr("content") || "",
      200,
    ) ||
    cleanText($("h1").first().text(), 200);

  const description =
    cleanText(
      $('meta[name="description"]').attr("content") || "",
      500,
    ) ||
    cleanText(
      $('meta[property="og:description"]').attr("content") || "",
      500,
    );

  if (!title) return null;

  return {
    url,
    title,
    description,
  };
}

async function fetchPage(
  url: URL,
  homepageHost: string,
): Promise<{
  candidate: WebsiteSitelinkCandidate | null;
  links: URL[];
}> {
  const response = await safeFetch(url, homepageHost);

  if (!response) {
    return { candidate: null, links: [] };
  }

  const contentType = response.headers.get("content-type") || "";

  if (!contentType.toLowerCase().includes("text/html")) {
    return { candidate: null, links: [] };
  }

  const html = await response.text();

  const $ = cheerio.load(html);

  const candidate = extractPageMetadata(html, url.toString());

  const links: URL[] = [];

  $("a[href]").each((_, element) => {
    if (links.length >= MAX_LINKS_PER_PAGE) return;

    const href = $(element).attr("href");

    if (!href) return;

    const normalized = normalizeUrl(href, url.toString());

    if (!normalized || !isEligiblePageUrl(normalized)) {
      return;
    }

    links.push(normalized);
  });

  return { candidate, links };
}

export async function discoverWebsiteSitelinkCandidates(
  homepageUrl: string,
): Promise<WebsiteSitelinkDiscoveryResult> {
  const errors: string[] = [];
  const candidates: WebsiteSitelinkCandidate[] = [];

  let homepage: URL;

  try {
    homepage = new URL(homepageUrl);
  } catch {
    throw new Error("The Business Profile homepage URL is invalid.");
  }

  if (
    homepage.protocol !== "https:" ||
    homepage.username ||
    homepage.password ||
    homepage.port
  ) {
    throw new Error("The homepage must be a valid HTTPS URL.");
  }

  homepage.hash = "";
  homepage.search = "";

  if (!(await isSafeHost(homepage.hostname))) {
    throw new Error(
      "The homepage host could not be verified as publicly accessible.",
    );
  }

  const homepageHost = homepage.hostname.toLowerCase();
  const queue: URL[] = [homepage];
  const visited = new Set<string>();

  while (queue.length > 0 && visited.size < MAX_PAGES) {
    const currentUrl = queue.shift()!;

    const normalizedKey = currentUrl.toString();

    if (visited.has(normalizedKey)) continue;

    visited.add(normalizedKey);

    try {
      const { candidate, links } = await fetchPage(
        currentUrl,
        homepageHost,
      );

      if (candidate) {
        candidates.push(candidate);
      }

      for (const link of links) {
        const key = link.toString();

        if (
          !visited.has(key) &&
          queue.length + visited.size < MAX_PAGES * 3
        ) {
          queue.push(link);
        }
      }
    } catch {
      errors.push(`Failed to process: ${currentUrl.pathname}`);
    }
  }

  // Keep homepage as the first candidate.
  candidates.sort((a, b) => {
    if (a.url === homepage.toString()) return -1;
    if (b.url === homepage.toString()) return 1;
    return 0;
  });

  // Remove duplicate titles and URLs.
  const uniqueCandidates: WebsiteSitelinkCandidate[] = [];
  const seenUrls = new Set<string>();
  const seenTitles = new Set<string>();

  for (const candidate of candidates) {
    const normalizedTitle = candidate.title.toLowerCase();
    const normalizedUrl = candidate.url.toLowerCase();

    if (
      seenUrls.has(normalizedUrl) ||
      seenTitles.has(normalizedTitle)
    ) {
      continue;
    }

    seenUrls.add(normalizedUrl);
    seenTitles.add(normalizedTitle);
    uniqueCandidates.push(candidate);
  }

  return {
    homepage: homepage.toString(),
    candidates: uniqueCandidates,
    pagesScanned: visited.size,
    errors,
  };
}