import { NextResponse } from "next/server";
import { getSupabaseServerClient } from "../../../../../lib/supabase-server";
import { getOrCreateOrganization } from "../../../../../lib/ad-manager/organization";

import { getGoogleAdsConnection } from "../../../../../lib/ad-manager/google/google-ads-connection";

import {
  listAccessibleGoogleAdsCustomers,
} from "../../../../../lib/ad-manager/google/accounts";

export async function GET() {
  try {
    const supabase = await getSupabaseServerClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        {
          success: false,
          error: "Authentication required.",
        },
        { status: 401 }
      );
    }

    const { organizationId } = await getOrCreateOrganization(
      supabase,
      user.id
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
        { status: connectionMissing ? 404 : 500 }
      );
    }

    const accounts = await listAccessibleGoogleAdsCustomers(
      connection.refreshToken
    );

    return NextResponse.json({
      success: true,
      accounts,
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to discover Google Ads accounts.",
      },
      { status: 500 }
    );
  }
}
