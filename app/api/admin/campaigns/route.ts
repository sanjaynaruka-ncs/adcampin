
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";

type AdminCampaignRow = {
  status?: unknown;
  daily_budget?: unknown;
  objective?: unknown;
  [key: string]: unknown;
};

export async function GET() {
  try {
    const { supabase } = await requireAdmin();

    const { data: campaigns, error } = await supabase
      .from("ad_manager_campaigns")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      throw error;
    }

    const campaignRows = (campaigns ?? []) as AdminCampaignRow[];

    const totalCampaigns = campaignRows.length;

    const activeCampaigns = campaignRows.filter(
      (campaign) =>
        String(campaign.status || "").toLowerCase() === "active",
    ).length;

    const pausedCampaigns = campaignRows.filter(
      (campaign) =>
        String(campaign.status || "").toLowerCase() === "paused",
    ).length;

    const totalBudget = campaignRows.reduce(
      (sum: number, campaign) =>
        sum + Number(campaign.daily_budget || 0),
      0,
    );

    const objectiveCounts = campaignRows.reduce(
      (acc: Record<string, number>, campaign) => {
        const objective = String(
          campaign.objective || "unknown",
        );

        acc[objective] = (acc[objective] || 0) + 1;

        return acc;
      },
      {},
    );

    return NextResponse.json({
      success: true,
      campaigns: campaigns ?? [],
      summary: {
        totalCampaigns,
        activeCampaigns,
        pausedCampaigns,
        totalBudget,
        objectiveCounts,
      },
    });
  } catch (error: unknown) {
    console.error("Admin Campaigns Error:", error);

    const message =
      error instanceof Error ? error.message : "Unauthorized";

    if (message === "Unauthorized") {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 },
      );
    }

    if (message === "Forbidden") {
      return NextResponse.json(
        { error: "Forbidden" },
        { status: 403 },
      );
    }

    return NextResponse.json(
      { error: message },
      { status: 500 },
    );
  }
}
