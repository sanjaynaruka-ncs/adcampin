
import { NextResponse } from "next/server";

import {
  getOrCreateOrganization,
} from "../../../../../lib/ad-manager/organization";

import {
  listMerchantCenterAccounts,
} from "../../../../../lib/ad-manager/google/merchant-center-accounts";

import {
  decryptMerchantCenterToken,
} from "../../../../../lib/ad-manager/google/merchant-center-token-crypto";

import {
  getSupabaseServerClient,
} from "../../../../../lib/supabase-server";

import {
  supabaseAdmin,
} from "../../../../../lib/supabase-admin";

export async function GET() {
  try {
    const supabase = await getSupabaseServerClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      );
    }

    const { organizationId } =
      await getOrCreateOrganization(supabase, user.id);

    const { data: connection, error: connectionError } =
      await supabaseAdmin
        .from("google_merchant_center_connections")
        .select("status, refresh_token_ciphertext")
        .eq("organization_id", organizationId)
        .maybeSingle();

    if (connectionError) {
      console.error(
        "Merchant Center connection lookup failed:",
        connectionError.message
      );

      return NextResponse.json(
        { error: "Unable to load Merchant Center connection." },
        { status: 500 }
      );
    }

    if (
      !connection ||
      connection.status !== "connected" ||
      !connection.refresh_token_ciphertext
    ) {
      return NextResponse.json(
        {
          error: "Google Merchant Center is not connected.",
        },
        { status: 409 }
      );
    }

    const refreshToken = decryptMerchantCenterToken(
      connection.refresh_token_ciphertext
    );

    const accounts =
      await listMerchantCenterAccounts(refreshToken);

    return NextResponse.json({
      success: true,
      accounts,
      count: accounts.length,
    });
  } catch (error) {
    console.error(
      "Merchant Center account discovery route failed:",
      error instanceof Error
        ? {
            name: error.name,
            message: error.message,
          }
        : "Unknown error"
    );

    return NextResponse.json(
      {
        error: "Unable to retrieve Merchant Center accounts.",
      },
      { status: 500 }
    );
  }
}
