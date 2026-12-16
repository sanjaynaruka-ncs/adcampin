import { google } from "googleapis";

const clientId = process.env.GOOGLE_ADS_CLIENT_ID;
const clientSecret = process.env.GOOGLE_ADS_CLIENT_SECRET;

const MERCHANT_CENTER_SCOPE =
  "https://www.googleapis.com/auth/content";

export function getGoogleMerchantCenterOAuthClient() {
  if (!clientId || !clientSecret) {
    throw new Error("Google OAuth credentials are not configured.");
  }

  return new google.auth.OAuth2(
    clientId,
    clientSecret,
    `${process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"}/api/ad-manager/google-merchant-center/callback`
  );
}

export function getGoogleMerchantCenterAuthorizationUrl(
  state: string
) {
  const client = getGoogleMerchantCenterOAuthClient();

  return client.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    state,
    scope: [MERCHANT_CENTER_SCOPE],
  });
}
