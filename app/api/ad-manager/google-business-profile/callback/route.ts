import { NextRequest, NextResponse } from "next/server";

import {
  getGoogleBusinessProfileOAuthClient,
} from "../../../../../lib/ad-manager/google/business-profile-oauth";

import {
  encryptBusinessProfileToken,
} from "../../../../../lib/ad-manager/google/business-profile-token-crypto";

import {
  getOrCreateOrganization,
} from "../../../../../lib/ad-manager/organization";

import {
  getSupabaseServerClient,
} from "../../../../../lib/supabase-server";

import {
  supabaseAdmin,
} from "../../../../../lib/supabase-admin";

const STATE_COOKIE =
  "adcampin_google_business_profile_oauth_state";

export async function GET(request: NextRequest) {
  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

  const supabase = await getSupabaseServerClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.redirect(new URL("/login", appUrl));
  }

  const state = request.nextUrl.searchParams.get("state");
  const storedState = request.cookies.get(STATE_COOKIE)?.value;

  if (!state || !storedState || state !== storedState) {
    const response = NextResponse.redirect(
      new URL("/onboarding?google_business_profile=invalid_state", appUrl)
    );

    response.cookies.delete(STATE_COOKIE);
    return response;
  }

  const oauthError = request.nextUrl.searchParams.get("error");

  if (oauthError) {
    const response = NextResponse.redirect(
      new URL(
        `/onboarding?google_business_profile=error&reason=${encodeURIComponent(
          oauthError
        )}`,
        appUrl
      )
    );

    response.cookies.delete(STATE_COOKIE);
    return response;
  }

  const code = request.nextUrl.searchParams.get("code");

  if (!code) {
    const response = NextResponse.redirect(
      new URL("/onboarding?google_business_profile=missing_code", appUrl)
    );

    response.cookies.delete(STATE_COOKIE);
    return response;
  }

  try {
    const oauthClient = getGoogleBusinessProfileOAuthClient();
    const { tokens } = await oauthClient.getToken(code);

    if (!tokens.refresh_token) {
      const response = NextResponse.redirect(
        new URL(
          "/onboarding?google_business_profile=refresh_token_missing",
          appUrl
        )
      );

      response.cookies.delete(STATE_COOKIE);
      return response;
    }

    const { organizationId } = await getOrCreateOrganization(
      supabase,
      user.id
    );

    const { error: connectionError } = await supabaseAdmin
      .from("google_business_profile_connections")
      .upsert(
        {
          organization_id: organizationId,
          status: "connected",
          access_token_ciphertext: tokens.access_token
            ? encryptBusinessProfileToken(tokens.access_token)
            : null,
          refresh_token_ciphertext: encryptBusinessProfileToken(
            tokens.refresh_token
          ),
          token_expires_at: tokens.expiry_date
            ? new Date(tokens.expiry_date).toISOString()
            : null,
          scopes: tokens.scope
            ? tokens.scope.split(/\s+/).filter(Boolean)
            : [],
          last_connected_at: new Date().toISOString(),
          last_error: null,
          updated_at: new Date().toISOString(),
        },
        {
          onConflict: "organization_id",
        }
      );

    if (connectionError) {
      throw new Error("Failed to save Google Business Profile connection.");
    }

    const response = NextResponse.redirect(
      new URL(
        "/onboarding?google_business_profile=connected",
        appUrl
      )
    );

    response.cookies.delete(STATE_COOKIE);
    return response;
  } catch {
    console.error("Google Business Profile OAuth callback failed.");

    const response = NextResponse.redirect(
      new URL(
        "/onboarding?google_business_profile=error",
        appUrl
      )
    );

    response.cookies.delete(STATE_COOKIE);
    return response;
  }
}