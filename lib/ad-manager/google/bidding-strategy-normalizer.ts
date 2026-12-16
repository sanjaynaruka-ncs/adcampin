
import type { BiddingStrategy } from "./capability-validation";

/**
 * Converts recognized AI-generated bidding strategy labels into
 * canonical values. Ambiguous or unsupported labels are rejected.
 *
 * This function does not decide whether a strategy is valid for
 * a campaign type; capability-validation.ts handles that separately.
 */
export function normalizeBiddingStrategy(
  value: unknown,
): BiddingStrategy {
  if (typeof value !== "string" || !value.trim()) {
    return "UNKNOWN";
  }

  const normalized = value
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ");

  const exactAliases: Record<string, BiddingStrategy> = {
    "manual cpc": "MANUAL_CPC",
    "manual cost per click": "MANUAL_CPC",

    "maximize clicks": "MAXIMIZE_CLICKS",
    "maximum clicks": "MAXIMIZE_CLICKS",

    "maximize conversions": "MAXIMIZE_CONVERSIONS",
    "maximum conversions": "MAXIMIZE_CONVERSIONS",

    "maximize installs": "MAXIMIZE_INSTALLS",
    "maximum installs": "MAXIMIZE_INSTALLS",
    "maximize app installs": "MAXIMIZE_INSTALLS",

    "target cpa": "TARGET_CPA",
    "target cost per acquisition": "TARGET_CPA",

    "target roas": "TARGET_ROAS",
    "target return on ad spend": "TARGET_ROAS",

    "maximize conversion value": "MAXIMIZE_CONVERSION_VALUE",
    "maximum conversion value": "MAXIMIZE_CONVERSION_VALUE",

    "target cpv": "TARGET_CPV",
    "target cost per view": "TARGET_CPV",
  };

  return exactAliases[normalized] ?? "UNKNOWN";
}
