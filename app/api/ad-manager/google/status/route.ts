import { NextResponse } from "next/server";

import { getSupabaseServerClient } from "../../../../../lib/supabase-server";
import { getOrCreateOrganization } from "../../../../../lib/ad-manager/organization";
import { supabaseAdmin } from "../../../../../lib/supabase-admin";

export async function GET() {
  try {
    const supabase = await getSupabaseServerClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        {
          success: false,
          error: "Authentication required.",
        },
        { status: 401 },
      );
    }

    const { organizationId } = await getOrCreateOrganization(
      supabase,
      user.id,
    );

    const { data: adAccount, error: adAccountError } =
      await supabase
        .from("ad_accounts")
        .select(
          "external_account_id, account_name, platform_connection_id",
        )
        .eq("organization_id", organizationId)
        .eq("platform", "google_ads")
        .eq("status", "active")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

    if (adAccountError) {
      return NextResponse.json(
        {
          success: false,
          error: adAccountError.message,
        },
        { status: 500 },
      );
    }

    if (!adAccount?.platform_connection_id) {
      return NextResponse.json({
        success: true,
        connected: false,
      });
    }

    const { data: connection, error: connectionError } =
      await supabaseAdmin
        .from("platform_connections")
        .select("id")
        .eq("id", adAccount.platform_connection_id)
        .eq("organization_id", organizationId)
        .eq("platform", "google_ads")
        .eq("status", "connected")
        .maybeSingle();

    if (connectionError) {
      return NextResponse.json(
        {
          success: false,
          error: connectionError.message,
        },
        { status: 500 },
      );
    }

    if (!connection) {
      return NextResponse.json({
        success: true,
        connected: false,
      });
    }

    return NextResponse.json({
      success: true,
      connected: true,
      account: {
        customer_id: adAccount.external_account_id,
        account_name: adAccount.account_name,
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Unable to check Google Ads connection.",
      },
      { status: 500 },
    );
  }
}