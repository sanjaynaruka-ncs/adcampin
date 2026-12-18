
import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { getGoogleAdsAuthorizationUrl } from "../../../../../lib/ad-manager/google/oauth";
import { getSupabaseServerClient } from "../../../../../lib/supabase-server";
import { getOrCreateOrganization } from "../../../../../lib/ad-manager/organization";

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

  const { role } = await getOrCreateOrganization(supabase, user.id);

  if (role !== "owner" && role !== "admin") {
    return NextResponse.json(
      {
        success: false,
        error: "Only organization owners and admins can connect Google Ads.",
      },
      { status: 403 }
    );
  }

  const state = randomBytes(32).toString("hex");

  const response = NextResponse.redirect(
    getGoogleAdsAuthorizationUrl(state)
  );

  response.cookies.set("adcampin_google_oauth_state", state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 600,
  });

  return response;
}
