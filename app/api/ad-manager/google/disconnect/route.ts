
import { NextResponse } from "next/server";
import { getSupabaseServerClient } from "../../../../../lib/supabase-server";
import { getOrCreateOrganization } from "../../../../../lib/ad-manager/organization";
import { supabaseAdmin } from "../../../../../lib/supabase-admin";

export async function POST() {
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

    const { organizationId, role } = await getOrCreateOrganization(
      supabase,
      user.id
    );

    if (role !== "owner" && role !== "admin") {
      return NextResponse.json(
        {
          success: false,
          error:
            "Only organization owners and admins can disconnect Google Ads.",
        },
        { status: 403 }
      );
    }

    const now = new Date().toISOString();

    // Disable every Google Ads connection for this organization.
    // Clear locally stored credentials so AdCampin cannot reuse them.
    const { error: connectionError } = await supabaseAdmin
      .from("platform_connections")
      .update({
        status: "revoked",
        oauth_email: null,
        access_token_ciphertext: null,
        refresh_token_ciphertext: null,
        token_expires_at: null,
        scopes: [],
        last_error: null,
        updated_at: now,
      })
      .eq("organization_id", organizationId)
      .eq("platform", "google_ads");

    if (connectionError) {
      console.error(
        "[Google Ads Disconnect] Connection update failed:",
        connectionError.message
      );

      return NextResponse.json(
        {
          success: false,
          error: "Could not disable the Google Ads connection.",
        },
        { status: 500 }
      );
    }

    // Preserve imported account and historical campaign data.
    // Mark accounts inactive so they are excluded from synchronization.
    const { error: accountError } = await supabaseAdmin
      .from("ad_accounts")
      .update({
        status: "inactive",
        login_customer_id: null,
        updated_at: now,
      })
      .eq("organization_id", organizationId)
      .eq("platform", "google_ads");

    if (accountError) {
      console.error(
        "[Google Ads Disconnect] Account update failed:",
        accountError.message
      );

      return NextResponse.json(
        {
          success: false,
          error:
            "Google Ads credentials were disabled, but account records could not be marked inactive.",
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message:
        "Google Ads has been disconnected from AdCampin. Your imported historical campaign data has been retained.",
    });
  } catch (error) {
    console.error("[Google Ads Disconnect]", error);

    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Google Ads disconnection failed.",
      },
      { status: 500 }
    );
  }
}
