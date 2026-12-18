import { redirect } from "next/navigation";
import { getSupabaseServerClient } from "@/lib/supabase-server";
import { getOrCreateOrganization } from "@/lib/ad-manager/organization";
import { supabaseAdmin } from "@/lib/supabase-admin";

import DashboardSidebar from "./components/DashboardSidebar";
import Navbar from "@/app/components/navbar";
import DashboardLiveData from "./components/DashboardLiveData";
import DashboardQuickActions from "./components/DashboardQuickActions";
import DashboardActivity from "./components/DashboardActivity";
import DashboardInsights from "./components/DashboardInsights";
import DashboardCampaignList from "./components/DashboardCampaignList";
import DashboardGreeting from "./components/DashboardGreeting";
import DashboardProfileCompletion from "./components/DashboardProfileCompletion";

export default async function DashboardPage() {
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
    user.id
  );

  const {
    data: selectedGoogleAdsAccount,
    error: googleAdsAccountError,
  } = await supabase
    .from("ad_accounts")
    .select("platform_connection_id")
    .eq("organization_id", organizationId)
    .eq("platform", "google_ads")
    .eq("status", "active")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (googleAdsAccountError) {
    console.error(
      "Dashboard Google Ads account lookup error:",
      googleAdsAccountError.message
    );
  }

  let hasConnectedGoogleAdsAccount = false;

  if (selectedGoogleAdsAccount?.platform_connection_id) {
    const { data: googleAdsConnection, error: googleAdsConnectionError } =
      await supabaseAdmin
        .from("platform_connections")
        .select("id")
        .eq("id", selectedGoogleAdsAccount.platform_connection_id)
        .eq("organization_id", organizationId)
        .eq("platform", "google_ads")
        .eq("status", "connected")
        .maybeSingle();

    if (googleAdsConnectionError) {
      console.error(
        "Dashboard Google Ads connection lookup error:",
        googleAdsConnectionError.message
      );
    }

    hasConnectedGoogleAdsAccount = Boolean(googleAdsConnection);
  }

  const { data: businessProfileData, error: businessProfileError } =
  await supabase
    .from("business_profiles")
    .select(
      [
        "business_name",
        "business_type",
        "industry",
        "business_email",
        "business_phone",
        "business_address",
        "city",
        "country",
        "website",
        "logo_url",
        "product_service_details",
        "business_description",
        "unique_selling_point",
        "gstin",
        "gstin_status",
        "google_business_profile_url",
        "facebook_url",
        "instagram_url",
        "linkedin_url",
        "youtube_channel_url",
        "app_android_url",
        "app_ios_url",
        "target_customer_description",
        "target_customer_locations",
        "target_customer_age_ranges",
        "target_customer_languages",
        "target_customer_interests",
        "conversion_tracking_status",
        "conversion_tracking_notes",
        "target_customer_demographics",
        "business_video_url",
        "product_feed_url",
        "profile_completion_status",
      ].join(", ")
    )
    .eq("user_id", user.id)
    .maybeSingle();

if (businessProfileError) {
  console.error("Dashboard business profile load error:", businessProfileError);
}

const businessProfile = businessProfileData as
  | import("./components/DashboardProfileCompletion").BusinessProfile
  | null;


  const firstName =
    displayName.trim().split(/\s+/)[0] || "there";

  const today = new Intl.DateTimeFormat("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date());

  return (
    <div className="min-h-screen bg-slate-50 text-slate-950 transition-colors dark:bg-[#080b12] dark:text-white">
      <div className="flex min-h-screen">
        <DashboardSidebar
          displayName={displayName}
          email={user.email}
          role={role || "Owner"}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          <Navbar />

          <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-[1500px]">
              <section className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-[#0d1119] sm:p-8">
                <div className="flex flex-col gap-6 xl:flex-row xl:items-center xl:justify-between">
                  <div>
                    <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
                      Your workspace · {today}
                    </p>

                    <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-4xl">
                      <DashboardGreeting firstName={firstName} />
                    </h1>

                    <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500 dark:text-slate-400 sm:text-base">
                      Manage your advertising with AI that analyzes,
                      recommends, acts and verifies.
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-3">
                    <a
                      href="/dashboard/create-campaign"
                      className="inline-flex items-center justify-center rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
                    >
                      + New Campaign
                    </a>

                    {hasConnectedGoogleAdsAccount ? (
                      <a
                        href="/dashboard/ad-accounts"
                        className="inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-3 text-sm font-semibold text-emerald-700 transition hover:bg-emerald-100 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-400 dark:hover:bg-emerald-500/15"
                      >
                        <span>✓</span>
                        Manage Ad Accounts
                      </a>
                    ) : (
                      <a
                        href="/dashboard/settings?tab=integrations"
                        className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
                      >
                        Connect Ad Accounts
                      </a>
                    )}
                  </div>
                </div>
              </section>

              <DashboardProfileCompletion profile={businessProfile} />

              <div className="mt-6">
                <DashboardLiveData />
              </div>

              <DashboardQuickActions />

              <DashboardActivity />

              <DashboardCampaignList />

              <DashboardInsights />
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
