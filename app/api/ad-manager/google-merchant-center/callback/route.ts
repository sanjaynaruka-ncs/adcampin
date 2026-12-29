import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

  const response = NextResponse.redirect(
    new URL(
      "/onboarding?google_merchant_center=unavailable",
      appUrl,
    ),
  );

  response.cookies.delete(
    "adcampin_google_merchant_center_oauth_state",
  );

  return response;
}