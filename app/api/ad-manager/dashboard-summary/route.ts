import { NextResponse } from "next/server";
import { getSupabaseServerClient } from "../../../../lib/supabase-server";

export async function GET() {
  try {
    const supabase = await getSupabaseServerClient();

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data: membership, error: membershipError } = await supabase
      .from("organization_members")
      .select("organization_id")
      .eq("user_id", user.id)
      .limit(1)
      .maybeSingle();

    if (membershipError) {
      throw membershipError;
    }

    if (!membership?.organization_id) {
      return NextResponse.json({
        activeCampaigns: 0,
        totalCampaigns: 0,
        totalSpend: 0,
        currency: "INR",
        leads: 0,
        hotLeads: 0,
      });
    }

    const { data: accounts, error: accountsError } = await supabase
      .from("ad_accounts")
      .select("id, currency_code")
      .eq("organization_id", membership.organization_id);

    if (accountsError) {
      throw accountsError;
    }

    const accountIds = (accounts ?? []).map((account) => account.id);

    if (!accountIds.length) {
      return NextResponse.json({
        activeCampaigns: 0,
        totalCampaigns: 0,
        totalSpend: 0,
        currency: "INR",
        leads: 0,
        hotLeads: 0,
      });
    }

    const { data: campaigns, error: campaignsError } = await supabase
      .from("ad_manager_campaigns")
      .select("id, status")
      .in("ad_account_id", accountIds);

    if (campaignsError) {
      throw campaignsError;
    }

    const campaignIds = (campaigns ?? []).map((campaign) => campaign.id);

    let totalSpend = 0;

    if (campaignIds.length) {
      const { data: metrics, error: metricsError } = await supabase
        .from("campaign_metrics")
        .select("spend")
        .in("campaign_id", campaignIds);

      if (metricsError) {
        throw metricsError;
      }

      totalSpend = (metrics ?? []).reduce(
        (sum, row) => sum + Number(row.spend ?? 0),
        0
      );
    }

    const activeCampaigns = (campaigns ?? []).filter((campaign) =>
      ["ENABLED", "ACTIVE", "RUNNING"].includes(
        String(campaign.status ?? "").toUpperCase()
      )
    ).length;

    return NextResponse.json({
      activeCampaigns,
      totalCampaigns: campaigns?.length ?? 0,
      totalSpend,
      currency: accounts?.[0]?.currency_code ?? "INR",
      leads: 0,
      hotLeads: 0,
    });
  } catch (error) {
    console.error("Dashboard summary error:", error);

    return NextResponse.json(
      { error: "Unable to load dashboard summary." },
      { status: 500 }
    );
  }
}
