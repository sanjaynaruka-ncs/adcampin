
import { NextRequest, NextResponse } from "next/server";
import * as cheerio from "cheerio";

export const runtime = "nodejs";
export const maxDuration = 15;

type ImportedProduct = {
  sourceUrl: string;
  title: string;
  description: string;
  imageUrl: string;
  price: number | null;
  currency: string | null;
  brand: string | null;
  siteName: string;
};

const ALLOWED_PROTOCOLS = new Set(["http:", "https:"]);

function isPublicHostname(hostname: string): boolean {
  const host = hostname.toLowerCase();

  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host === "127.0.0.1" ||
    host === "::1" ||
    host === "0.0.0.0"
  ) {
    return false;
  }

  // Block private IPv4 ranges and non-public IP-like hosts.
  const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);

  if (ipv4) {
    const octets = ipv4.map(Number);

    if (octets.some((part) => part > 255)) return false;

    const [a, b] = octets;

    if (
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a >= 224 && a <= 255)
    ) {
      return false;
    }
  }

  // Reject common IPv6 private, loopback and link-local forms.
  if (
    host.startsWith("[fc") ||
    host.startsWith("[fd") ||
    host.startsWith("[fe80") ||
    host === "[::1]"
  ) {
    return false;
  }

  return true;
}

function validateProductUrl(rawUrl: string): URL {
  let url: URL;

  try {
    url = new URL(rawUrl);
  } catch {
    throw new Error("Please enter a valid product URL.");
  }

  if (!ALLOWED_PROTOCOLS.has(url.protocol)) {
    throw new Error("Only HTTP and HTTPS product URLs are supported.");
  }

  if (!isPublicHostname(url.hostname)) {
    throw new Error("This URL host is not allowed.");
  }

  if (url.username || url.password) {
    throw new Error("URLs containing credentials are not allowed.");
  }

  return url;
}

function resolveMetadataUrl(
  value: string | undefined,
  baseUrl: string,
): string {
  if (!value) return "";

  try {
    const resolved = new URL(value, baseUrl);

    if (
      !ALLOWED_PROTOCOLS.has(resolved.protocol) ||
      !isPublicHostname(resolved.hostname)
    ) {
      return "";
    }

    return resolved.toString();
  } catch {
    return "";
  }
}

function extractProductData(
  html: string,
  sourceUrl: string,
): ImportedProduct {
  const $ = cheerio.load(html);

  const getMeta = (...selectors: string[]): string => {
    for (const selector of selectors) {
      const value = $(selector).first().attr("content")?.trim();

      if (value) return value;
    }

    return "";
  };

  const title =
    getMeta(
      'meta[property="og:title"]',
      'meta[name="twitter:title"]',
    ) || $("title").first().text().trim();

  const description = getMeta(
    'meta[property="og:description"]',
    'meta[name="description"]',
    'meta[name="twitter:description"]',
  );

  let imageUrl = resolveMetadataUrl(
    getMeta(
      'meta[property="og:image"]',
      'meta[name="twitter:image"]',
    ),
    sourceUrl,
  );

  // Amazon-specific image fallbacks.
  if (!imageUrl) {
    const amazonImage =
      $("#landingImage").attr("data-old-hires") ||
      $("#landingImage").attr("src") ||
      $("#imgBlkFront").attr("src") ||
      $(".a-dynamic-image").first().attr("data-src") ||
      $(".a-dynamic-image").first().attr("src") ||
      $('[data-a-dynamic-image]').first().attr("data-a-dynamic-image");

    if (amazonImage) {
      let candidateImage = amazonImage;

      // Amazon sometimes stores image URLs inside JSON attributes.
      if (candidateImage.startsWith("{")) {
        try {
          const imageMap = JSON.parse(candidateImage);
          candidateImage = Object.keys(imageMap)[0] || "";
        } catch {
          candidateImage = "";
        }
      }

      imageUrl = resolveMetadataUrl(candidateImage, sourceUrl);
    }
  }

  let rawPrice = getMeta(
    'meta[property="product:price:amount"]',
    'meta[property="og:price:amount"]',
    'meta[itemprop="price"]',
  );

  let rawCurrency = getMeta(
    'meta[property="product:price:currency"]',
    'meta[property="og:price:currency"]',
    'meta[itemprop="priceCurrency"]',
  );

    // Amazon-specific price extraction fallback.
  if (!rawPrice) {
    const amazonPriceSelectors = [
      "#priceblock_dealprice",
      "#priceblock_saleprice",
      "#priceblock_ourprice",
      "#price_inside_buybox",
      "#corePrice_feature_div .a-offscreen",
      "#corePriceDisplay_desktop_feature_div .a-offscreen",
      "#apex_desktop .a-price .a-offscreen",
      "#priceToPay .a-offscreen",
      ".a-price:not(.a-text-price) .a-offscreen",
    ];

    for (const selector of amazonPriceSelectors) {
      const priceText = $(selector).first().text().trim();

      if (!priceText) continue;

      const match = priceText.match(/(?:₹|Rs\.?|INR)?\s*([\d,]+(?:\.\d{1,2})?)/i);

      if (match) {
        const numericPrice = Number(match[1].replace(/,/g, ""));

        if (Number.isFinite(numericPrice) && numericPrice > 0) {
          rawPrice = String(numericPrice);
          rawCurrency = "INR";
          break;
        }
      }
    }
  }

  // Fallback: extract price and currency from JSON-LD Product data.
  if (!rawPrice) {
    const jsonLdScripts = $('script[type="application/ld+json"]')
      .toArray()
      .map((element) => $(element).text().trim())
      .filter(Boolean);

    for (const scriptText of jsonLdScripts) {
      try {
        const parsed = JSON.parse(scriptText);

        const nodes: unknown[] = [];

        const collectNodes = (value: unknown): void => {
          if (Array.isArray(value)) {
            value.forEach(collectNodes);
            return;
          }

          if (!value || typeof value !== "object") return;

          const record = value as Record<string, unknown>;
          nodes.push(record);

          if (record["@graph"]) collectNodes(record["@graph"]);
          if (record["mainEntity"]) collectNodes(record["mainEntity"]);
          if (record["offers"]) collectNodes(record["offers"]);
        };

        collectNodes(parsed);

        for (const node of nodes) {
          const record = node as Record<string, unknown>;
          const type = record["@type"];

          const isProduct =
            type === "Product" ||
            (Array.isArray(type) && type.includes("Product"));

          if (!isProduct) continue;

          const offers = record["offers"];
          const offerList = Array.isArray(offers) ? offers : [offers];

          for (const offer of offerList) {
            if (!offer || typeof offer !== "object") continue;

            const offerRecord = offer as Record<string, unknown>;

            const candidatePrice =
              offerRecord["price"] ??
              offerRecord["lowPrice"] ??
              offerRecord["priceSpecification"];

            let priceValue: unknown = candidatePrice;

            if (
              candidatePrice &&
              typeof candidatePrice === "object"
            ) {
              const priceSpecification =
                candidatePrice as Record<string, unknown>;

              priceValue =
                priceSpecification["price"] ??
                priceSpecification["minPrice"];
            }

            if (
              typeof priceValue === "string" ||
              typeof priceValue === "number"
            ) {
              const normalizedPrice = String(priceValue).replace(
                /[^0-9.]/g,
                "",
              );

              const numericPrice = Number(normalizedPrice);

              if (
                Number.isFinite(numericPrice) &&
                numericPrice > 0
              ) {
                rawPrice = String(numericPrice);

                rawCurrency =
                  String(
                    offerRecord["priceCurrency"] ??
                      (candidatePrice &&
                      typeof candidatePrice === "object"
                        ? (
                            candidatePrice as Record<
                              string,
                              unknown
                            >
                          )["priceCurrency"]
                        : "") ??
                      "",
                  ).trim();

                break;
              }
            }
          }

          if (rawPrice) break;
        }

        if (rawPrice) break;
      } catch {
        // Ignore invalid JSON-LD blocks and continue checking others.
      }
    }
  }

  const brand =
    getMeta(
      'meta[property="product:brand"]',
      'meta[itemprop="brand"]',
    ) ||
    $('[itemprop="brand"]').first().text().trim();

  const parsedPrice = rawPrice
    ? Number(rawPrice.replace(/[^0-9.]/g, ""))
    : NaN;

  const siteName =
    getMeta('meta[property="og:site_name"]') ||
    new URL(sourceUrl).hostname.replace(/^www\./, "");

  return {
    sourceUrl,
    title: title.slice(0, 300),
    description: description.slice(0, 2000),
    imageUrl,
    price:
      Number.isFinite(parsedPrice) && parsedPrice > 0
        ? parsedPrice
        : null,
    currency: rawCurrency || null,
    brand: brand.slice(0, 200) || null,
    siteName,
  };
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);

    if (!body || typeof body.url !== "string") {
      return NextResponse.json(
        { success: false, error: "Product URL is required." },
        { status: 400 },
      );
    }

    const productUrl = validateProductUrl(body.url.trim());

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);

    let response: Response;

    try {
      response = await fetch(productUrl.toString(), {
        method: "GET",
        signal: controller.signal,
        redirect: "manual",
        headers: {
          "User-Agent":
            "Mozilla/5.0 (compatible; AdCampinProductImporter/1.0)",
          Accept: "text/html,application/xhtml+xml",
        },
      });
    } finally {
      clearTimeout(timeout);
    }

    // Do not follow redirects automatically. Redirect targets can create SSRF risk.
    if (response.status >= 300 && response.status < 400) {
      return NextResponse.json(
        {
          success: false,
          error:
            "The product page redirected the request. Redirected product URLs are not supported yet.",
        },
        { status: 422 },
      );
    }

    if (!response.ok) {
      return NextResponse.json(
        {
          success: false,
          error: `The product page could not be accessed (HTTP ${response.status}).`,
        },
        { status: 422 },
      );
    }

    const contentType = response.headers.get("content-type") || "";

    if (!contentType.toLowerCase().includes("text/html")) {
      return NextResponse.json(
        {
          success: false,
          error: "The provided URL did not return an HTML product page.",
        },
        { status: 422 },
      );
    }

    // Read the HTML response with a hard byte limit to prevent
    // oversized product pages from consuming excessive memory.
    const MAX_HTML_BYTES = 5_000_000;

    const contentLengthHeader = response.headers.get("content-length");
    const declaredContentLength = contentLengthHeader
      ? Number(contentLengthHeader)
      : null;

    if (
      declaredContentLength !== null &&
      Number.isFinite(declaredContentLength) &&
      declaredContentLength > MAX_HTML_BYTES
    ) {
      await response.body?.cancel();

      return NextResponse.json(
        {
          success: false,
          error:
            "The product page is too large to process. Try a product page with less content.",
        },
        { status: 413 },
      );
    }

    if (!response.body) {
      return NextResponse.json(
        {
          success: false,
          error: "The product page returned an empty response.",
        },
        { status: 422 },
      );
    }

    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let totalBytes = 0;

    try {
      while (true) {
        const { done, value } = await reader.read();

        if (done) break;

        totalBytes += value.byteLength;

        if (totalBytes > MAX_HTML_BYTES) {
          await reader.cancel();

          return NextResponse.json(
            {
              success: false,
              error:
                "The product page is too large to process. Try a product page with less content.",
            },
            { status: 413 },
          );
        }

        chunks.push(value);
      }
    } catch {
      await reader.cancel().catch(() => undefined);

      return NextResponse.json(
        {
          success: false,
          error: "Failed to read the product page response.",
        },
        { status: 422 },
      );
    }

    const htmlBytes = new Uint8Array(totalBytes);
    let offset = 0;

    for (const chunk of chunks) {
      htmlBytes.set(chunk, offset);
      offset += chunk.byteLength;
    }

    const html = new TextDecoder("utf-8").decode(htmlBytes);

    const product = extractProductData(html, productUrl.toString());

    if (!product.title && !product.imageUrl) {
      return NextResponse.json(
        {
          success: false,
          error:
            "We couldn't extract product information from this page. The store may block automated requests. You can enter product details manually.",
        },
        { status: 422 },
      );
    }

    return NextResponse.json({
      success: true,
      product,
      extraction: {
        title: Boolean(product.title),
        image: Boolean(product.imageUrl),
        description: Boolean(product.description),
        price: product.price !== null,
        brand: Boolean(product.brand),
      },
      message:
        "Product metadata extracted. Please review it before adding the product.",
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Product import failed.";

    return NextResponse.json(
      {
        success: false,
        error: message,
      },
      { status: 400 },
    );
  }
}
