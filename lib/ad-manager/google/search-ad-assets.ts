export type SearchKeywordMatchType = "EXACT" | "PHRASE" | "BROAD";

export interface SearchKeyword {
  text: string;
  matchType: SearchKeywordMatchType;
}

export interface SearchAdAssets {
  finalUrl: string;
  headlines: string[];
  descriptions: string[];
  keywords: SearchKeyword[];
}

export interface SearchAdAssetIssue {
  code: string;
  field: string;
  message: string;
}

export interface SearchAdAssetValidation {
  valid: boolean;
  issues: SearchAdAssetIssue[];
}

function isPublicHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);

    return (
      (url.protocol === "https:" || url.protocol === "http:") &&
      Boolean(url.hostname) &&
      !url.username &&
      !url.password &&
      !url.hostname.endsWith(".localhost") &&
      url.hostname !== "localhost"
    );
  } catch {
    return false;
  }
}

export function validateSearchAdAssets(
  input: unknown,
): SearchAdAssetValidation {
  const issues: SearchAdAssetIssue[] = [];

  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return {
      valid: false,
      issues: [{
        code: "ASSETS_INVALID",
        field: "assets",
        message: "Search ad assets must be an object.",
      }],
    };
  }

  const assets = input as Partial<SearchAdAssets>;

  if (
    typeof assets.finalUrl !== "string" ||
    !isPublicHttpUrl(assets.finalUrl.trim())
  ) {
    issues.push({
      code: "FINAL_URL_INVALID",
      field: "finalUrl",
      message: "Provide a valid public HTTP or HTTPS destination URL.",
    });
  }

  const headlines = Array.isArray(assets.headlines)
    ? assets.headlines
    : [];

  if (headlines.length < 3) {
    issues.push({
      code: "HEADLINES_INSUFFICIENT",
      field: "headlines",
      message: "At least 3 distinct headlines are required.",
    });
  }

  if (headlines.length > 15) {
    issues.push({
      code: "HEADLINES_TOO_MANY",
      field: "headlines",
      message: "A responsive search ad supports at most 15 headlines.",
    });
  }

  validateTextAssets(
    headlines,
    "headlines",
    30,
    "HEADLINE",
    issues,
  );

  const descriptions = Array.isArray(assets.descriptions)
    ? assets.descriptions
    : [];

  if (descriptions.length < 2) {
    issues.push({
      code: "DESCRIPTIONS_INSUFFICIENT",
      field: "descriptions",
      message: "At least 2 distinct descriptions are required.",
    });
  }

  if (descriptions.length > 4) {
    issues.push({
      code: "DESCRIPTIONS_TOO_MANY",
      field: "descriptions",
      message: "A responsive search ad supports at most 4 descriptions.",
    });
  }

  validateTextAssets(
    descriptions,
    "descriptions",
    90,
    "DESCRIPTION",
    issues,
  );

  const keywords = Array.isArray(assets.keywords)
    ? assets.keywords
    : [];

  if (keywords.length === 0) {
    issues.push({
      code: "KEYWORDS_REQUIRED",
      field: "keywords",
      message: "At least one search keyword is required.",
    });
  }

  const seenKeywords = new Set<string>();

  keywords.forEach((keyword, index) => {
    const field = `keywords[${index}]`;

    if (
      !keyword ||
      typeof keyword !== "object" ||
      typeof keyword.text !== "string" ||
      !keyword.text.trim()
    ) {
      issues.push({
        code: "KEYWORD_INVALID",
        field,
        message: "Each keyword must contain non-empty text.",
      });
      return;
    }

    const text = keyword.text.trim();
    const wordCount = text.split(/\s+/).length;

    if (text.length > 80 || wordCount > 10) {
      issues.push({
        code: "KEYWORD_TOO_LONG",
        field,
        message: "A keyword must be at most 80 characters and 10 words.",
      });
    }

    const matchType = keyword.matchType;

    if (
      matchType !== "EXACT" &&
      matchType !== "PHRASE" &&
      matchType !== "BROAD"
    ) {
      issues.push({
        code: "KEYWORD_MATCH_TYPE_INVALID",
        field,
        message: "Use EXACT, PHRASE, or BROAD as the keyword match type.",
      });
    }

    const normalized = `${text.toLowerCase()}|${String(matchType)}`;

    if (seenKeywords.has(normalized)) {
      issues.push({
        code: "KEYWORD_DUPLICATE",
        field,
        message: "Duplicate keyword text and match type are not allowed.",
      });
    }

    seenKeywords.add(normalized);
  });

  return {
    valid: issues.length === 0,
    issues,
  };
}

function validateTextAssets(
  values: unknown[],
  field: string,
  maxLength: number,
  prefix: string,
  issues: SearchAdAssetIssue[],
): void {
  const seen = new Set<string>();

  values.forEach((value, index) => {
    const itemField = `${field}[${index}]`;

    if (typeof value !== "string" || !value.trim()) {
      issues.push({
        code: `${prefix}_INVALID`,
        field: itemField,
        message: "Text assets must be non-empty strings.",
      });
      return;
    }

    const text = value.trim();

    if (text.length > maxLength) {
      issues.push({
        code: `${prefix}_TOO_LONG`,
        field: itemField,
        message: `Text assets must be at most ${maxLength} characters.`,
      });
    }

    const normalized = text.toLocaleLowerCase();

    if (seen.has(normalized)) {
      issues.push({
        code: `${prefix}_DUPLICATE`,
        field: itemField,
        message: "Duplicate text assets are not allowed.",
      });
    }

    seen.add(normalized);
  });
}
