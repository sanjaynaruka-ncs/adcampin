
import { google } from "googleapis";

const clientId = process.env.GOOGLE_ADS_CLIENT_ID;
const clientSecret = process.env.GOOGLE_ADS_CLIENT_SECRET;

export function getGoogleOAuthClient() {
  if (!clientId || !clientSecret) {
    throw new Error("Google OAuth credentials are not configured.");
  }

  return new google.auth.OAuth2(
    clientId,
    clientSecret,
    `${process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"}/api/ad-manager/google/callback`
  );
}

export function getGoogleAdsAuthorizationUrl(state: string) {
  const client = getGoogleOAuthClient();

  return client.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    state,
    scope: [
      "https://www.googleapis.com/auth/adwords",
      "openid",
      "https://www.googleapis.com/auth/userinfo.email",
    ],
  });
}
