
import "server-only";

import { supabaseAdmin } from "../../supabase-admin";
import { decryptGoogleAdsToken } from "./google-ads-token-crypto";

type GetGoogleAdsConnectionOptions = {
  organizationId: string;
  connectionId?: string;
};

export async function getGoogleAdsConnection({
  organizationId,
  connectionId,
}: GetGoogleAdsConnectionOptions) {
  if (!organizationId) {
    throw new Error("Organization ID is required.");
  }

  let query = supabaseAdmin
    .from("platform_connections")
    .select("id, refresh_token_ciphertext, oauth_email")
    .eq("organization_id", organizationId)
    .eq("platform", "google_ads")
    .eq("status", "connected");

  if (connectionId) {
    query = query.eq("id", connectionId);
  } else {
    query = query
      .order("created_at", { ascending: false })
      .limit(1);
  }

  const { data: connection, error } = await query.maybeSingle();

  if (error) {
    console.error(
      "[Google Ads] Failed to load connection:",
      error.message
    );
    throw new Error("Unable to load Google Ads connection.");
  }

  if (!connection?.refresh_token_ciphertext) {
    throw new Error("No connected Google Ads refresh token was found.");
  }

  let refreshToken: string;

  try {
    refreshToken = decryptGoogleAdsToken(
      connection.refresh_token_ciphertext
    );
  } catch {
    console.error(
      "[Google Ads] Stored refresh token could not be decrypted."
    );
    throw new Error("Google Ads credentials could not be accessed.");
  }

   return {
    id: connection.id,
    refreshToken,
    oauth_email: connection.oauth_email ?? null,
  };
}
