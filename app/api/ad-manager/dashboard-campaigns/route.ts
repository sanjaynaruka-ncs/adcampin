import { NextResponse } from "next/server";
import { getSupabaseServerClient } from "../../../../lib/supabase-server";

/**
 * ============================================================================
 * AdCampin — Dashboard Campaigns API
 * ============================================================================
 *
 * PURPOSE
 * - Returns the latest campaigns belonging to the authenticated user's
 *   organization.
 *
 * AUTHORIZATION
 * - Requires an authenticated Supabase session.
 * - Resolves the user's organization through organization_members.
 * - Campaigns are restricted to advertising accounts belonging to that
 *   organization.
 *
 * DATABASE SCHEMA
 * - ad_accounts:
 *     id
 *     organization_id
 *     currency_code
 *
 * - ad_manager_campaigns:
 *     id
 *     ad_account_id
 *     name
 *     campaign_type
 *     status
 *     objective
 *     daily_budget
 *     updated_at
 *
 * IMPORTANT
 * - ad_manager_campaigns does NOT have a currency_code column.
 * - Currency is therefore read from the associated ad_accounts row.
 * - No campaign data is modified by this endpoint.
 * ============================================================================
 */

export async function GET() {
  try {
    const supabase = await getSupabaseServerClient();

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const { data: membership, error: membershipError } = await supabase
      .from("organization_members")
      .select("organization_id")
      .eq("user_id", user.id)
      .limit(1)
      .maybeSingle();

    if (membershipError) {
      console.error("Dashboard organization lookup error:", membershipError);
      throw membershipError;
    }

    if (!membership?.organization_id) {
      return NextResponse.json({ campaigns: [] });
    }

    const { data: accounts, error: accountsError } = await supabase
      .from("ad_accounts")
      .select("id, currency_code")
      .eq("organization_id", membership.organization_id);

    if (accountsError) {
      console.error("Dashboard ad account lookup error:", accountsError);
      throw accountsError;
    }

    const accountIds = (accounts ?? []).map((account) => account.id);

    if (!accountIds.length) {
      return NextResponse.json({ campaigns: [] });
    }

    const currencyByAccount = new Map<string, string>();

    for (const account of accounts ?? []) {
      currencyByAccount.set(
        account.id,
        account.currency_code || "INR"
      );
    }

    const { data: campaigns, error: campaignsError } = await supabase
      .from("ad_manager_campaigns")
      .select(
        "id, ad_account_id, name, campaign_type, status, objective, daily_budget, updated_at"
      )
      .in("ad_account_id", accountIds)
      .order("updated_at", { ascending: false })
      .limit(5);

    if (campaignsError) {
      console.error("Dashboard campaign lookup error:", campaignsError);
      throw campaignsError;
    }

    const normalizedCampaigns = (campaigns ?? []).map((campaign) => ({
      id: campaign.id,
      name: campaign.name ?? null,
      campaign_type: campaign.campaign_type ?? null,
      status: campaign.status ?? null,
      objective: campaign.objective ?? null,
      daily_budget:
        campaign.daily_budget === null ||
        campaign.daily_budget === undefined
          ? null
          : Number(campaign.daily_budget),
      currency: currencyByAccount.get(campaign.ad_account_id) ?? "INR",
      updated_at: campaign.updated_at ?? null,
    }));

    return NextResponse.json({
      campaigns: normalizedCampaigns,
    });
  } catch (error) {
    console.error("Dashboard campaigns error:", error);

    return NextResponse.json(
      { error: "Unable to load campaigns." },
      { status: 500 }
    );
  }
}
