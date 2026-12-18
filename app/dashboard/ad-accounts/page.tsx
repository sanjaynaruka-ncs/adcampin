
import { redirect } from "next/navigation";

import { getSupabaseServerClient } from "@/lib/supabase-server";
import { getOrCreateOrganization } from "@/lib/ad-manager/organization";

import DashboardSidebar from "../components/DashboardSidebar";
import Navbar from "@/app/components/navbar";

export default async function AdAccountsPage() {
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

  const { data: accounts, error } = await supabase
    .from("ad_accounts")
    .select(
      "id, external_account_id, account_name, currency_code, timezone, status, platform_connection_id, last_synced_at"
    )
    .eq("organization_id", organizationId)
    .eq("platform", "google_ads")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Ad Accounts loading error:", error.message);
  }

  const googleAdsAccounts = accounts ?? [];

  const hasConnectedAccounts = googleAdsAccounts.some(
    (account) =>
      account.status === "active" &&
      Boolean(account.platform_connection_id)
  );

  const canManageIntegrations = role === "owner" || role === "admin";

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

              <section className="mb-7 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-[#0d1119] sm:p-8">
                <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
                  Advertising integrations
                </p>

                <div className="mt-2 flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
                  <div>
                    <h1 className="text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
                      Manage Ad Accounts
                    </h1>

                    <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500 dark:text-slate-400">
                      View your connected advertising accounts, monitor their
                      connection status and manage your platform integrations.
                    </p>
                  </div>

                  {canManageIntegrations && (
                    <a
                      href="/dashboard/settings?tab=integrations"
                      className="inline-flex shrink-0 items-center justify-center rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700"
                    >
                      Manage Integrations
                    </a>
                  )}
                </div>
              </section>

              <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-[#0d1119] sm:p-8">
                <div className="mb-6 flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 text-lg font-black text-white">
                    G
                  </div>

                  <div>
                    <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                      Google Ads
                    </h2>

                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      Search, Display, Performance Max and Demand Gen
                    </p>
                  </div>
                </div>

                {error ? (
                  <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-500/20 dark:bg-red-500/5 dark:text-red-300">
                    Unable to load advertising accounts. Please refresh the
                    page or contact support.
                  </div>
                ) : googleAdsAccounts.length > 0 ? (
                  <div className="space-y-4">
                    {googleAdsAccounts.map((account) => {
                      const connected =
                        account.status === "active" &&
                        Boolean(account.platform_connection_id);

                      return (
                        <div
                          key={account.id}
                          className="rounded-2xl border border-slate-200 p-5 dark:border-white/10"
                        >
                          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                            <div>
                              <h3 className="font-bold text-slate-900 dark:text-white">
                                {account.account_name || "Google Ads account"}
                              </h3>

                              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                                Customer ID: {account.external_account_id}
                              </p>
                            </div>

                            <span
                              className={`inline-flex w-fit items-center gap-2 rounded-full px-3 py-1.5 text-xs font-bold ${
                                connected
                                  ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400"
                                  : "bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300"
                              }`}
                            >
                              {connected ? "✓ Connected" : "Inactive"}
                            </span>
                          </div>

                          <div className="mt-5 grid gap-4 border-t border-slate-100 pt-4 text-sm dark:border-white/10 sm:grid-cols-3">
                            <div>
                              <p className="text-xs text-slate-500 dark:text-slate-400">
                                Currency
                              </p>
                              <p className="mt-1 font-semibold text-slate-800 dark:text-slate-200">
                                {account.currency_code || "Not available"}
                              </p>
                            </div>

                            <div>
                              <p className="text-xs text-slate-500 dark:text-slate-400">
                                Time zone
                              </p>
                              <p className="mt-1 font-semibold text-slate-800 dark:text-slate-200">
                                {account.timezone || "Not available"}
                              </p>
                            </div>

                            <div>
                              <p className="text-xs text-slate-500 dark:text-slate-400">
                                Last synchronized
                              </p>
                              <p className="mt-1 font-semibold text-slate-800 dark:text-slate-200">
                                {account.last_synced_at
                                  ? new Date(
                                      account.last_synced_at
                                    ).toLocaleString("en-IN")
                                  : "Not synchronized yet"}
                              </p>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center dark:border-white/15">
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                      No Google Ads accounts selected
                    </h3>

                    <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-500 dark:text-slate-400">
                      Connect your Google Ads account and select the
                      advertising accounts you want to manage through AdCampin.
                    </p>
                  </div>
                )}

                {canManageIntegrations && (
                  <div className="mt-6 flex flex-wrap gap-3">
                    <a
                      href="/api/ad-manager/google/connect"
                      className="inline-flex items-center justify-center rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700"
                    >
                      {hasConnectedAccounts
                        ? "Connect Another Account"
                        : "Connect Google Ads"}
                    </a>

                    <a
                      href="/dashboard/settings?tab=integrations"
                      className="inline-flex items-center justify-center rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-white/10 dark:text-slate-200 dark:hover:bg-white/5"
                    >
                      Integration Settings
                    </a>
                  </div>
                )}
              </section>

            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
