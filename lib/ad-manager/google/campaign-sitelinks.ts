
import { googleAdsRequest } from "./client";
import type { WebsiteSitelinkCandidate } from "./website-sitelink-discovery";

export interface CampaignSitelinkResult {
  created: number;
  attached: number;
  requested: number;
  skipped: number;
  errors: string[];
  sitelinks: Array<{
    linkText: string;
    finalUrl: string;
    assetResourceName?: string;
  }>;
}

const MAX_SITELINKS = 6;
const MAX_LINK_TEXT_LENGTH = 25;
const MAX_DESCRIPTION_LENGTH = 35;

function cleanText(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function truncateAtWord(value: string, maxLength: number): string {
  const cleaned = cleanText(value);

  if (cleaned.length <= maxLength) return cleaned;

  const truncated = cleaned.slice(0, maxLength + 1);
  const lastSpace = truncated.lastIndexOf(" ");

  if (lastSpace > 0) {
    return truncated.slice(0, lastSpace).trim();
  }

  return cleaned.slice(0, maxLength).trim();
}

function splitDescription(description: string): [string, string] | null {
  const cleaned = cleanText(description);

  if (cleaned.length < 20) return null;

  const words = cleaned.split(" ");
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    if (word.length > MAX_DESCRIPTION_LENGTH) continue;

    const next = current ? `${current} ${word}` : word;

    if (next.length <= MAX_DESCRIPTION_LENGTH) {
      current = next;
    } else {
      if (current) lines.push(current);
      current = word;
    }

    if (lines.length === 2) break;
  }

  if (current && lines.length < 2) {
    lines.push(current);
  }

  if (lines.length < 2) return null;

  return [
    lines[0].slice(0, MAX_DESCRIPTION_LENGTH),
    lines[1].slice(0, MAX_DESCRIPTION_LENGTH),
  ];
}

function isValidInternalUrl(url: string, homepage: string): boolean {
  try {
    const parsed = new URL(url);
    const base = new URL(homepage);

    return (
      parsed.protocol === "https:" &&
      parsed.hostname.toLowerCase() === base.hostname.toLowerCase() &&
      !parsed.username &&
      !parsed.password &&
      !parsed.port
    );
  } catch {
    return false;
  }
}

function getSitelinkPriority(candidate: WebsiteSitelinkCandidate): number {
  const text = `${candidate.title} ${candidate.description}`.toLowerCase();

  // Products, services, solutions: highest priority.
  if (
    /\b(products?|services?|solutions?|what we do|offerings?)\b/i.test(text)
  ) {
    return 100;
  }

  // Pricing, plans, offers, and packages.
  if (
    /\b(pricing|price|plans?|packages?|offers?|deals?|discounts?)\b/i.test(text)
  ) {
    return 90;
  }

  // Conversion-focused pages.
  if (
    /\b(contact|book now|booking|appointment|get started|enquir|inquir|quote|request demo)\b/i.test(
      text,
    )
  ) {
    return 80;
  }

  // Trust and company information.
  if (
    /\b(about|our team|team|company|who we are|mission|story)\b/i.test(text)
  ) {
    return 70;
  }

  // Useful informational pages.
  if (
    /\b(faq|frequently asked|location|locations|portfolio|gallery|case studies|testimonials|reviews|blog)\b/i.test(
      text,
    )
  ) {
    return 60;
  }

  return 10;
}

function prepareSitelinks(
  candidates: WebsiteSitelinkCandidate[],
  homepage: string,
): WebsiteSitelinkCandidate[] {
  const selected: WebsiteSitelinkCandidate[] = [];
  const seenUrls = new Set<string>();
  const seenTexts = new Set<string>();

  const rankedCandidates = candidates
    .map((candidate, index) => ({
      candidate,
      index,
      priority: getSitelinkPriority(candidate),
    }))
    .sort((a, b) => b.priority - a.priority || a.index - b.index);

  for (const { candidate } of rankedCandidates) {
        if (!isValidInternalUrl(candidate.url, homepage)) continue;

    const normalizedUrl = candidate.url.replace(/\/+$/, "").toLowerCase();
    const normalizedHomepage = homepage.replace(/\/+$/, "").toLowerCase();

    if (normalizedUrl === normalizedHomepage) continue;
    if (seenUrls.has(normalizedUrl)) continue;

    const linkText = truncateAtWord(
      candidate.title,
      MAX_LINK_TEXT_LENGTH,
    );

    if (!linkText) continue;

    const normalizedText = linkText.toLowerCase();

    if (seenTexts.has(normalizedText)) continue;

    seenUrls.add(normalizedUrl);
    seenTexts.add(normalizedText);

    selected.push({
      ...candidate,
      title: linkText,
    });

    if (selected.length === MAX_SITELINKS) break;
  }

  return selected;
}

export async function createCampaignSitelinks(
  refreshToken: string,
  customerId: string,
  campaignResourceName: string,
  homepage: string,
  candidates: WebsiteSitelinkCandidate[],
  loginCustomerId?: string | null,
): Promise<CampaignSitelinkResult> {
  const result: CampaignSitelinkResult = {
    created: 0,
    attached: 0,
    requested: MAX_SITELINKS,
    skipped: 0,
    errors: [],
    sitelinks: [],
  };

  const selected = prepareSitelinks(candidates, homepage);

  result.skipped = Math.max(0, candidates.length - selected.length);

  if (selected.length === 0) {
    result.errors.push("No eligible internal sitelink pages were discovered.");
    return result;
  }

  for (const candidate of selected) {
    try {
      const descriptions = splitDescription(candidate.description);

      const assetPayload: Record<string, unknown> = {
        asset: {
          name: `AdCampin Sitelink - ${candidate.title}`,
          finalUrls: [candidate.url],
          sitelinkAsset: {
            linkText: candidate.title,
            ...(descriptions
              ? {
                  description1: descriptions[0],
                  description2: descriptions[1],
                }
              : {}),
          },
        },
      };

      const assetResponse = await googleAdsRequest<{
        results?: Array<{
          resourceName?: string;
        }>;
      }>(
        refreshToken,
        customerId,
        "assets:mutate",
        {
          method: "POST",
          body: JSON.stringify({
            operations: [{ create: assetPayload.asset }],
          }),
          loginCustomerId,
        },
      );

      const assetResourceName =
        assetResponse.results?.[0]?.resourceName;

      if (!assetResourceName) {
        throw new Error("Google Ads did not return an asset resource name.");
      }

      result.created++;

      await googleAdsRequest(
        refreshToken,
        customerId,
        "campaignAssets:mutate",
        {
          method: "POST",
          body: JSON.stringify({
            operations: [
              {
                create: {
                  campaign: campaignResourceName,
                  asset: assetResourceName,
                  fieldType: "SITELINK",
                },
              },
            ],
          }),
          loginCustomerId,
        },
      );

      result.attached++;

      result.sitelinks.push({
        linkText: candidate.title,
        finalUrl: candidate.url,
        assetResourceName,
      });
    } catch (error) {
      result.errors.push(
        `${candidate.title}: ${
          error instanceof Error ? error.message : "Unknown error"
        }`,
      );
    }
  }

  return result;
}
