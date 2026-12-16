
import type { SupabaseClient } from "@supabase/supabase-js";

import { getOrCreateOrganization } from "../organization";
import { getGoogleAdsConnection } from "./google-ads-connection";
import { googleAdsServiceRequest } from "./client";
import {
  resolveSavedBusinessLocation,
  type GeoTargetSuggestion,
  type SavedBusinessLocation,
} from "./geo-target-resolver";

type GeoTargetConstant = {
  resourceName?: string;
  name?: string;
  canonicalName?: string;
  targetType?: string;
  countryCode?: string;
  status?: string;
};

type GeoTargetSuggestionResponse = {
  geoTargetConstantSuggestions?: Array<{
    searchTerm?: string;
    geoTargetConstant?: GeoTargetConstant;
  }>;
};

export type ResolvedBusinessGeoTarget = {
  location: SavedBusinessLocation;
  target: GeoTargetSuggestion;
};

export type BusinessGeoTargetResolution = {
  valid: boolean;
  targets: ResolvedBusinessGeoTarget[];
  issues: string[];
};

function toVerifiedSuggestion(
  target: GeoTargetConstant | undefined,
): GeoTargetSuggestion | null {
  if (
    !target ||
    typeof target.resourceName !== "string" ||
    !/^geoTargetConstants\/\d+$/.test(target.resourceName)
  ) {
    return null;
  }

  const status =
    target.status === "ENABLED" || target.status === "REMOVAL_PLANNED"
      ? target.status
      : "UNKNOWN";

  return {
    resourceName: target.resourceName,
    name: target.name ?? "",
    canonicalName: target.canonicalName ?? "",
    targetType: target.targetType ?? "",
    countryCode: target.countryCode ?? "",
    status,
  };
}

async function suggestTargets(
  refreshToken: string,
  query: string,
): Promise<GeoTargetSuggestion[]> {
  const response =
    await googleAdsServiceRequest<GeoTargetSuggestionResponse>(
      refreshToken,
      "geoTargetConstants:suggest",
      {
        method: "POST",
        body: JSON.stringify({
          locationNames: { names: [query] },
          locale: "en",
        }),
      },
    );

  console.error("[GOOGLE ADS GEO SUGGESTIONS]", {
    query,
    suggestions: (response.geoTargetConstantSuggestions ?? []).map((item) => ({
      searchTerm: item.searchTerm ?? null,
      resourceName: item.geoTargetConstant?.resourceName ?? null,
      name: item.geoTargetConstant?.name ?? null,
      canonicalName: item.geoTargetConstant?.canonicalName ?? null,
      targetType: item.geoTargetConstant?.targetType ?? null,
      countryCode: item.geoTargetConstant?.countryCode ?? null,
      status: item.geoTargetConstant?.status ?? null,
    })),
  });

  return (response.geoTargetConstantSuggestions ?? [])
    .map((item) => toVerifiedSuggestion(item.geoTargetConstant))
    .filter(
      (target): target is GeoTargetSuggestion => target !== null,
    );
}

function queryVariants(location: SavedBusinessLocation): string[] {
  const country = location.country.trim();
  const state = location.state.trim();
  const city = location.city.trim();

  const candidates = [
    [city, state, country].filter(Boolean).join(", "),
    [state, country].filter(Boolean).join(", "),
    country,
  ];

  return [...new Set(candidates.filter(Boolean))];
}

export async function resolveBusinessGeoTargets(input: {
  supabase: SupabaseClient;
  userId: string;
  locations: SavedBusinessLocation[];
}): Promise<BusinessGeoTargetResolution> {
  const locations = input.locations;

  if (locations.length === 0) {
    return {
      valid: false,
      targets: [],
      issues: ["No saved Business Profile locations were provided."],
    };
  }

  const { organizationId } = await getOrCreateOrganization(
    input.supabase,
    input.userId,
  );

  const connection = await getGoogleAdsConnection({
    organizationId,
  });

  const targets: ResolvedBusinessGeoTarget[] = [];
  const issues: string[] = [];
  const seenResources = new Set<string>();

  for (const location of locations) {
    if (
      !location.country.trim() ||
      (location.city.trim() && !location.state.trim())
    ) {
      issues.push(
        `The saved location "${[
          location.city,
          location.state,
          location.country,
        ]
          .filter(Boolean)
          .join(", ")}" is incomplete.`,
      );
      continue;
    }

    const variants = queryVariants(location);
    let resolution: ReturnType<typeof resolveSavedBusinessLocation> | null =
      null;

    for (const query of variants) {
      const suggestions = await suggestTargets(
        connection.refreshToken,
        query,
      );

      const candidateResolution = resolveSavedBusinessLocation({
        location,
        suggestions,
      });

      if (candidateResolution.valid) {
        resolution = candidateResolution;
        break;
      }

      if (
        candidateResolution.issue?.includes("Multiple Google Ads geo-target")
      ) {
        resolution = candidateResolution;
      }
    }

    if (!resolution?.valid || !resolution.target) {
      issues.push(
        `Could not uniquely resolve "${[
          location.city,
          location.state,
          location.country,
        ]
          .filter(Boolean)
          .join(", ")}" to an enabled Google Ads geographic target.`,
      );
      continue;
    }

    const resourceName = resolution.target.resourceName;

    if (seenResources.has(resourceName)) {
      continue;
    }

    seenResources.add(resourceName);
    targets.push({
      location,
      target: resolution.target,
    });
  }

  return {
    valid: issues.length === 0 && targets.length > 0,
    targets,
    issues,
  };
}
