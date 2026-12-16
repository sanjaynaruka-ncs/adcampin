import { redirect } from "next/navigation";
import { getSupabaseServerClient } from "../../../lib/supabase-server";
import { getOrCreateOrganization } from "../../../lib/ad-manager/organization";

import DashboardSidebar from "../components/DashboardSidebar";
import DashboardHeader from "../components/DashboardHeader";
import CampaignsContent from "./CampaignsContent";

export default async function CampaignsPage() {
  const supabase = await getSupabaseServerClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const metadata = user.user_metadata as
    | {
        full_name?: string;
        name?: string;
      }
    | null
    | undefined;

  const displayName =
    metadata?.full_name ||
    metadata?.name ||
    user.email?.split("@")[0] ||
    "there";

  const { organizationId, role } = await getOrCreateOrganization(
    supabase,
    user.id,
  );

  const { data: campaigns, error } = await supabase
    .from("ad_manager_campaigns")
    .select(
      `
        id,
        external_campaign_id,
        created_via,
        name,
        campaign_type,
        status,
        objective,
        bidding_strategy,
        daily_budget,
        start_date,
        end_date,
        last_synced_at,
        ad_accounts!inner(
          account_name,
          currency_code
        )
      `,
    )
    .eq("ad_accounts.organization_id", organizationId)
    .in("status", ["ENABLED", "ACTIVE", "PAUSED"])
    .order("updated_at", { ascending: false });

  return (
    <div className="min-h-screen bg-slate-50 text-slate-950 transition-colors dark:bg-[#080b12] dark:text-white">
      <div className="flex min-h-screen">
        <DashboardSidebar
          displayName={displayName}
          email={user.email}
          role={role || "Owner"}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          <DashboardHeader
            displayName={displayName}
            credits={null}
            planLabel="TRIAL"
          />

          <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-[1500px]">
              <CampaignsContent
                campaigns={campaigns ?? []}
                error={Boolean(error)}
              />
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
