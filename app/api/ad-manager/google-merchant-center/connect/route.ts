import { randomBytes } from "crypto";

import { NextResponse } from "next/server";

import {
  getGoogleMerchantCenterAuthorizationUrl,
} from "../../../../../lib/ad-manager/google/merchant-center-oauth";

import {
  getSupabaseServerClient,
} from "../../../../../lib/supabase-server";

export async function GET() {
  const supabase = await getSupabaseServerClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

  if (!user) {
    return NextResponse.redirect(new URL("/login", appUrl));
  }

  const state = randomBytes(32).toString("hex");

  const response = NextResponse.redirect(
    getGoogleMerchantCenterAuthorizationUrl(state)
  );

  response.cookies.set(
    "adcampin_google_merchant_center_oauth_state",
    state,
    {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 600,
    }
  );

  return response;
}
