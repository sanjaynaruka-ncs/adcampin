import { redirect } from "next/navigation";

import { getSupabaseServerClient } from "@/lib/supabase-server";

import DashboardSidebar from "../components/DashboardSidebar";
import DashboardHeader from "../components/DashboardHeader";
import ReportsContent from "./ReportsContent";

export default async function ReportsPage() {
  const supabase = await getSupabaseServerClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const metadata = user.user_metadata as {
    full_name?: string;
    name?: string;
    credits?: number;
    credits_remaining?: number;
    plan?: string;
  } | null;

  const displayName =
    metadata?.full_name ||
    metadata?.name ||
    user.email?.split("@")[0] ||
    "there";

  const credits =
    typeof metadata?.credits_remaining === "number"
      ? metadata.credits_remaining
      : typeof metadata?.credits === "number"
        ? metadata.credits
        : null;

  const planLabel = String(metadata?.plan ?? "trial").toUpperCase();

  return (
    <div className="min-h-screen bg-slate-50 text-slate-950 transition-colors dark:bg-[#080b12] dark:text-white">
      <div className="flex min-h-screen">
        <DashboardSidebar
          displayName={displayName}
          email={user.email}
          role="Owner"
        />

        <div className="flex min-w-0 flex-1 flex-col">
          <DashboardHeader
            displayName={displayName}
            credits={credits}
            planLabel={planLabel}
          />

          <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
            <ReportsContent />
          </main>
        </div>
      </div>
    </div>
  );
}