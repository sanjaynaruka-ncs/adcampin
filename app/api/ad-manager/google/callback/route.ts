
import { NextRequest, NextResponse } from "next/server";
import { getGoogleOAuthClient } from "../../../../../lib/ad-manager/google/oauth";
import { encryptGoogleAdsToken } from "../../../../../lib/ad-manager/google/google-ads-token-crypto";
import { getSupabaseServerClient } from "../../../../../lib/supabase-server";
import { getOrCreateOrganization } from "../../../../../lib/ad-manager/organization";
import { supabaseAdmin } from "../../../../../lib/supabase-admin";

export async function GET(request: NextRequest) {
  const supabase = await getSupabaseServerClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

  if (!user) {
    return NextResponse.redirect(new URL("/login", appUrl));
  }

  const state = request.nextUrl.searchParams.get("state");
  const storedState = request.cookies.get(
    "adcampin_google_oauth_state"
  )?.value;

  if (!state || !storedState || state !== storedState) {
    return NextResponse.json(
      {
        success: false,
        error: "Invalid or expired Google OAuth state.",
      },
      { status: 400 }
    );
  }

  const oauthError = request.nextUrl.searchParams.get("error");

  if (oauthError) {
    const response = NextResponse.redirect(
      new URL(
        `/dashboard/ad-accounts?google=error&message=${encodeURIComponent(
          oauthError
        )}`,
        appUrl
      )
    );

    response.cookies.delete("adcampin_google_oauth_state");

    return response;
  }

  const code = request.nextUrl.searchParams.get("code");

  if (!code) {
    return NextResponse.json(
      {
        success: false,
        error: "Missing Google authorization code.",
      },
      { status: 400 }
    );
  }

  try {
    const oauthClient = getGoogleOAuthClient();
    const { tokens } = await oauthClient.getToken(code);

    if (!tokens.refresh_token) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Google did not return a refresh token. Reconnect and approve access again.",
        },
        { status: 400 }
      );
    }

    oauthClient.setCredentials(tokens);

    const { data: googleIdentity } =
      await oauthClient.request<{
        email?: string;
        verified_email?: boolean;
      }>({
        url: "https://www.googleapis.com/oauth2/v2/userinfo",
      });

    const oauthEmail = googleIdentity.email
      ?.trim()
      .toLowerCase();

    if (!oauthEmail || googleIdentity.verified_email !== true) {
      return NextResponse.json(
        {
          success: false,
          error: "Could not verify the connected Google account email.",
        },
        { status: 400 }
      );
    }

    const { organizationId } = await getOrCreateOrganization(
      supabase,
      user.id
    );

    const {
      data: savedConnection,
      error: connectionError,
    } = await supabaseAdmin
      .from("platform_connections")
      .insert({
        organization_id: organizationId,
        platform: "google_ads",
        status: "connected",
        oauth_email: oauthEmail,
        access_token_ciphertext: null,
        refresh_token_ciphertext: encryptGoogleAdsToken(
          tokens.refresh_token
        ),
        token_expires_at: tokens.expiry_date
          ? new Date(tokens.expiry_date).toISOString()
          : null,
        scopes: tokens.scope
          ? tokens.scope.split(" ").filter(Boolean)
          : [],
        last_connected_at: new Date().toISOString(),
        last_error: null,
      })
      .select("id")
      .single();

    if (connectionError || !savedConnection) {
      return NextResponse.json(
        {
          success: false,
          error: "Failed to save Google Ads connection.",
        },
        { status: 500 }
      );
    }

    const { error: accountUpdateError } = await supabaseAdmin
      .from("ad_accounts")
      .update({
        platform_connection_id: savedConnection.id,
        login_customer_id: null,
      })
      .eq("organization_id", organizationId)
      .eq("platform", "google_ads");

    if (accountUpdateError) {
      console.error(
        "Google Ads account reconnection update failed."
      );

      return NextResponse.json(
        {
          success: false,
          error:
            "Google Ads connected, but existing ad accounts could not be relinked. Please select your ad account again.",
        },
        { status: 500 }
      );
    }

    const response = NextResponse.redirect(
      new URL("/onboarding?google=connected", appUrl)
    );

    response.cookies.delete("adcampin_google_oauth_state");

    return response;
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Google Ads connection failed.",
      },
      { status: 500 }
    );
  }
}
