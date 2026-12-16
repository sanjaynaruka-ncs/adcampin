import { NextRequest, NextResponse } from "next/server";

import {
  getGoogleMerchantCenterOAuthClient,
} from "../../../../../lib/ad-manager/google/merchant-center-oauth";

import {
  encryptMerchantCenterToken,
} from "../../../../../lib/ad-manager/google/merchant-center-token-crypto";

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
  "adcampin_google_merchant_center_oauth_state";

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
      new URL(
        "/onboarding?google_merchant_center=invalid_state",
        appUrl
      )
    );

    response.cookies.delete(STATE_COOKIE);
    return response;
  }

  const oauthError = request.nextUrl.searchParams.get("error");

  if (oauthError) {
    const response = NextResponse.redirect(
      new URL(
        `/onboarding?google_merchant_center=error&reason=${encodeURIComponent(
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
      new URL(
        "/onboarding?google_merchant_center=missing_code",
        appUrl
      )
    );

    response.cookies.delete(STATE_COOKIE);
    return response;
  }

  try {
    const oauthClient = getGoogleMerchantCenterOAuthClient();

    const { tokens } = await oauthClient.getToken(code);

    if (!tokens.refresh_token) {
      const response = NextResponse.redirect(
        new URL(
          "/onboarding?google_merchant_center=refresh_token_missing",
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
      .from("google_merchant_center_connections")
      .upsert(
        {
          organization_id: organizationId,
          status: "connected",
          access_token_ciphertext: tokens.access_token
            ? encryptMerchantCenterToken(tokens.access_token)
            : null,
          refresh_token_ciphertext: encryptMerchantCenterToken(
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
      console.error(
        "Google Merchant Center connection save failed:",
        {
          code: connectionError.code,
          message: connectionError.message,
          details: connectionError.details,
          hint: connectionError.hint,
        }
      );

      throw new Error(
        "Failed to save Google Merchant Center connection."
      );
    }

    const response = NextResponse.redirect(
      new URL(
        "/onboarding?google_merchant_center=connected",
        appUrl
      )
    );

    response.cookies.delete(STATE_COOKIE);
    return response;
  } catch (error) {
    console.error(
      "Google Merchant Center OAuth callback failed:",
      error instanceof Error
        ? {
            name: error.name,
            message: error.message,
          }
        : "Unknown error"
    );

    const response = NextResponse.redirect(
      new URL(
        "/onboarding?google_merchant_center=error",
        appUrl
      )
    );

    response.cookies.delete(STATE_COOKIE);
    return response;
  }
}
