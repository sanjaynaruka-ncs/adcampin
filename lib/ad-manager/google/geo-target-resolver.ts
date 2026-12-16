
import type { VerifiedGeoTarget } from "./location-targeting";

export interface SavedBusinessLocation {
  country: string;
  state: string;
  city: string;
}

export type GeoTargetSuggestion = VerifiedGeoTarget;

export interface GeoTargetResolution {
  valid: boolean;
  target?: VerifiedGeoTarget;
  issue?: string;
}

function normalize(value: string): string {
  return value.trim().toLocaleLowerCase().replace(/\s+/g, " ");
}

function locationParts(value: string): string[] {
  return value.split(",").map(normalize).filter(Boolean);
}

export function resolveSavedBusinessLocation(input: {
  location: SavedBusinessLocation;
  suggestions: GeoTargetSuggestion[];
}): GeoTargetResolution {
  const country = normalize(input.location.country);
  const state = normalize(input.location.state);
  const city = normalize(input.location.city);

  if (!country || (city && !state)) {
    return {
      valid: false,
      issue: "Country, state, and city are required for city-level resolution.",
    };
  }

  const matches = input.suggestions.filter((suggestion) => {
    if (
      !suggestion ||
      typeof suggestion.canonicalName !== "string" ||
      suggestion.status !== "ENABLED" ||
      !/^geoTargetConstants\/\d+$/.test(suggestion.resourceName)
    ) {
      return false;
    }

    const parts = locationParts(suggestion.canonicalName);
    const targetType = normalize(suggestion.targetType);

    if (city) {
      return (
        targetType === "city" &&
        parts.length >= 3 &&
        parts[0] === city &&
        parts[1] === state &&
        parts[parts.length - 1] === country
      );
    }

    if (state) {
      return (
        parts.length >= 2 &&
        targetType === "state" &&
        parts[0] === state &&
        parts[parts.length - 1] === country
      );
    }

    return (
      parts.length === 1 &&
      targetType === "country" &&
      parts[0] === country
    );
  });

  if (matches.length === 0) {
    return {
      valid: false,
      issue:
        "No exact enabled Google Ads geo-target match was found for the saved location.",
    };
  }

  if (matches.length > 1) {
    return {
      valid: false,
      issue:
        "Multiple Google Ads geo-target matches were found; automatic resolution requires an unambiguous match.",
    };
  }

  const target = matches[0];

  if (
    !target.name.trim() ||
    !target.canonicalName.trim() ||
    !target.targetType.trim() ||
    !/^[A-Z]{2}$/.test(target.countryCode)
  ) {
    return {
      valid: false,
      issue: "The matched Google Ads geo-target has incomplete metadata.",
    };
  }

  return { valid: true, target };
}
