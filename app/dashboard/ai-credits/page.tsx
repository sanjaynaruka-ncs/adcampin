
import { redirect } from "next/navigation";
import { getSupabaseServerClient } from "@/lib/supabase-server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import DashboardSidebar from "../components/DashboardSidebar";
import DashboardHeader from "../components/DashboardHeader";

type CreditReservation = {
  id: string;
  feature: "campaign_plan" | "campaign_build";
  credits: number;
  status: "reserved" | "committed" | "refunded";
  created_at: string;
  finalized_at: string | null;
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function getFeatureLabel(feature: CreditReservation["feature"]) {
  switch (feature) {
    case "campaign_plan":
      return "Campaign Plan";
    case "campaign_build":
      return "Build Campaign";
    default:
      return "AI Feature";
  }
}

function getStatusStyles(status: CreditReservation["status"]) {
  switch (status) {
    case "committed":
      return "border-emerald-500/20 bg-emerald-500/10 text-emerald-400";
    case "reserved":
      return "border-amber-500/20 bg-amber-500/10 text-amber-400";
    case "refunded":
      return "border-slate-500/20 bg-slate-500/10 text-slate-400";
    default:
      return "border-slate-500/20 bg-slate-500/10 text-slate-400";
  }
}

export default async function AICreditsPage() {
  const supabase = await getSupabaseServerClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const [profileResult, reservationsResult] = await Promise.all([
    supabaseAdmin
      .from("profiles")
      .select("ai_credits")
      .eq("id", user.id)
      .maybeSingle(),

    supabaseAdmin
      .from("ai_credit_reservations")
      .select("id, feature, credits, status, created_at, finalized_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
  ]);

  const balance =
    profileResult.data?.ai_credits != null
      ? Number(profileResult.data.ai_credits)
      : null;

  const reservations = (reservationsResult.data ??
    []) as CreditReservation[];

  const usedCredits = reservations
    .filter((item) => item.status === "committed")
    .reduce((total, item) => total + Number(item.credits), 0);

  const pendingCredits = reservations
    .filter((item) => item.status === "reserved")
    .reduce((total, item) => total + Number(item.credits), 0);

  const refundedCredits = reservations
    .filter((item) => item.status === "refunded")
    .reduce((total, item) => total + Number(item.credits), 0);

  const metadata = user.user_metadata ?? {};

  const displayName =
    metadata.full_name ||
    metadata.name ||
    user.email?.split("@")[0] ||
    "User";

  const planLabel = String(metadata.plan || "TRIAL").toUpperCase();

  return (
    <div className="min-h-screen bg-slate-50 text-slate-950 dark:bg-[#080b12] dark:text-white">
      <div className="flex min-h-screen">
        <DashboardSidebar
          displayName={displayName}
          email={user.email}
          role={String(metadata.role || "user")}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          <DashboardHeader
            displayName={displayName}
            credits={balance}
            planLabel={planLabel}
          />

          <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-[1500px] space-y-8">
              {/* Page Heading */}
              <div>
                <h1 className="text-2xl font-bold tracking-tight">
                  AI Credits
                </h1>
                <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                  Track your available credits and see how they are being used
                  across AI-powered features.
                </p>
              </div>

              {/* Credit Summary */}
              <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-2xl border border-indigo-500/20 bg-indigo-500/5 p-5">
                  <div className="flex items-center gap-2 text-sm text-indigo-600 dark:text-indigo-300">
                    <span className="text-lg">✦</span>
                    Available Credits
                  </div>
                  <div className="mt-4 text-3xl font-bold">
                    {balance === null
                      ? "—"
                      : balance.toLocaleString("en-IN")}
                  </div>
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    Your current account balance
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-white/[0.03]">
                  <div className="text-sm text-slate-500 dark:text-slate-400">
                    Credits Used
                  </div>
                  <div className="mt-4 text-3xl font-bold">
                    {usedCredits.toLocaleString("en-IN")}
                  </div>
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    Successfully completed AI operations
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-white/[0.03]">
                  <div className="text-sm text-slate-500 dark:text-slate-400">
                    Pending Credits
                  </div>
                  <div className="mt-4 text-3xl font-bold">
                    {pendingCredits.toLocaleString("en-IN")}
                  </div>
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    Reserved for ongoing operations
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-white/[0.03]">
                  <div className="text-sm text-slate-500 dark:text-slate-400">
                    Refunded Credits
                  </div>
                  <div className="mt-4 text-3xl font-bold">
                    {refundedCredits.toLocaleString("en-IN")}
                  </div>
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    Returned after cancelled operations
                  </p>
                </div>
              </section>

              {/* Credit History */}
              <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-white/10 dark:bg-white/[0.03]">
                <div className="border-b border-slate-200 px-5 py-5 dark:border-white/10 sm:px-6">
                  <h2 className="text-lg font-semibold">
                    Credit History
                  </h2>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    A record of AI credit reservations and their final status.
                  </p>
                </div>

                {profileResult.error && (
                  <div className="border-b border-red-500/20 bg-red-500/5 px-5 py-4 text-sm text-red-500">
                    Unable to load your current credit balance. Please refresh
                    the page.
                  </div>
                )}

                {reservationsResult.error ? (
                  <div className="px-5 py-12 text-center">
                    <p className="text-sm text-red-500">
                      Unable to load credit history. Please try again later.
                    </p>
                  </div>
                ) : reservations.length === 0 ? (
                  <div className="px-5 py-16 text-center">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-indigo-500/10 text-2xl text-indigo-400">
                      ✦
                    </div>
                    <h3 className="mt-4 text-base font-semibold">
                      No credit activity yet
                    </h3>
                    <p className="mx-auto mt-2 max-w-md text-sm text-slate-500 dark:text-slate-400">
                      Your AI credit transactions will appear here when you
                      start using AI-powered campaign features.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[650px] text-left text-sm">
                      <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500 dark:bg-white/[0.02] dark:text-slate-400">
                        <tr>
                          <th className="px-6 py-4 font-medium">Date</th>
                          <th className="px-6 py-4 font-medium">Feature</th>
                          <th className="px-6 py-4 text-right font-medium">
                            Credits
                          </th>
                          <th className="px-6 py-4 text-right font-medium">
                            Status
                          </th>
                        </tr>
                      </thead>

                      <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                        {reservations.map((item) => (
                          <tr
                            key={item.id}
                            className="transition-colors hover:bg-slate-50 dark:hover:bg-white/[0.02]"
                          >
                            <td className="whitespace-nowrap px-6 py-4 text-slate-600 dark:text-slate-300">
                              {formatDate(item.created_at)}
                            </td>

                            <td className="px-6 py-4 font-medium">
                              {getFeatureLabel(item.feature)}
                            </td>

                            <td className="px-6 py-4 text-right font-semibold tabular-nums">
                              {Number(item.credits).toLocaleString("en-IN")}
                            </td>

                            <td className="px-6 py-4 text-right">
                              <span
                                className={`inline-flex rounded-full border px-3 py-1 text-xs font-medium capitalize ${getStatusStyles(item.status)}`}
                              >
                                {item.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              <p className="text-xs text-slate-500 dark:text-slate-500">
                Credits are deducted when an AI operation is reserved.
                Refunded reservations are returned to your balance according to
                the applicable subscription rules.
              </p>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
