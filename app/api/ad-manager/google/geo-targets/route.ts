
import { NextResponse } from "next/server";
import { getSupabaseServerClient } from "../../../../../lib/supabase-server";
import { getOrCreateOrganization } from "../../../../../lib/ad-manager/organization";
import { getGoogleAdsConnection } from "../../../../../lib/ad-manager/google/google-ads-connection";
import { googleAdsServiceRequest } from "../../../../../lib/ad-manager/google/client";

type GeoTargetConstant = {
  resourceName?: string;
  name?: string;
  canonicalName?: string;
  targetType?: string;
  countryCode?: string;
  status?: string;
};

type GeoTargetSuggestion = {
  searchTerm?: string;
  reach?: string;
  geoTargetConstant?: GeoTargetConstant;
  geoTargetConstantParents?: GeoTargetConstant[];
};

type GeoTargetSuggestionResponse = {
  geoTargetConstantSuggestions?: GeoTargetSuggestion[];
};

export async function POST(request: Request) {
  try {
    const body: unknown = await request.json();

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        { success: false, error: "A valid JSON request is required." },
        { status: 400 },
      );
    }

    const input = body as Record<string, unknown>;
    const query = typeof input.query === "string" ? input.query.trim() : "";
    const countryCode =
      typeof input.countryCode === "string"
        ? input.countryCode.trim().toUpperCase()
        : "";
    const locale =
      typeof input.locale === "string" ? input.locale.trim() : "en";

    if (query.length < 2 || query.length > 200) {
      return NextResponse.json(
        {
          success: false,
          error: "The location search must be between 2 and 200 characters.",
        },
        { status: 400 },
      );
    }

    if (countryCode && !/^[A-Z]{2}$/.test(countryCode)) {
      return NextResponse.json(
        {
          success: false,
          error: "countryCode must be a two-letter ISO country code.",
        },
        { status: 400 },
      );
    }

    if (!/^[a-zA-Z-]{2,10}$/.test(locale)) {
      return NextResponse.json(
        { success: false, error: "The locale is invalid." },
        { status: 400 },
      );
    }

    const supabase = await getSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { success: false, error: "Authentication required." },
        { status: 401 },
      );
    }

    const { organizationId } = await getOrCreateOrganization(
      supabase,
      user.id,
    );

    let connection;

    try {
      connection = await getGoogleAdsConnection({
        organizationId,
      });
    } catch (error) {
      const connectionMissing =
        error instanceof Error &&
        error.message.includes("No connected Google Ads refresh token");

      return NextResponse.json(
        {
          success: false,
          error: connectionMissing
            ? "No connected Google Ads account found."
            : "Failed to retrieve the Google Ads connection.",
        },
        { status: connectionMissing ? 404 : 500 },
      );
    }

    const response =
      await googleAdsServiceRequest<GeoTargetSuggestionResponse>(
        connection.refreshToken,
        "geoTargetConstants:suggest",
        {
          method: "POST",
          body: JSON.stringify({
            locationNames: { names: [query] },
            ...(countryCode ? { countryCode } : {}),
            locale,
          }),
        },
      );

    const suggestions = (response.geoTargetConstantSuggestions ?? [])
      .flatMap((item) => {
        const target = item.geoTargetConstant;

        if (
          !target?.resourceName ||
          !/^geoTargetConstants\/\d+$/.test(target.resourceName)
        ) {
          return [];
        }

        return [{
          resourceName: target.resourceName,
          name: target.name ?? "",
          canonicalName: target.canonicalName ?? "",
          targetType: target.targetType ?? "",
          countryCode: target.countryCode ?? "",
          status: target.status ?? "UNKNOWN",
          searchTerm: item.searchTerm ?? query,
          reach: item.reach ?? null,
          parents: (item.geoTargetConstantParents ?? []).map((parent) => ({
            resourceName: parent.resourceName ?? "",
            name: parent.name ?? "",
            canonicalName: parent.canonicalName ?? "",
            targetType: parent.targetType ?? "",
            countryCode: parent.countryCode ?? "",
            status: parent.status ?? "UNKNOWN",
          })),
        }];
      });

    return NextResponse.json({
      success: true,
      suggestions,
    });
  } catch (error) {
    console.error("[Google Ads Geo Targets] Lookup failed:", error);

    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error
          ? error.message
          : "Failed to look up geographic targets.",
      },
      { status: 502 },
    );
  }
}
