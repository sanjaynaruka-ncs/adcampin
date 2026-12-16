
import { redirect } from "next/navigation";
import { getSupabaseServerClient } from "@/lib/supabase-server";
import { getOrCreateOrganization } from "@/lib/ad-manager/organization";

import DashboardSidebar from "../components/DashboardSidebar";
import Navbar from "@/app/components/navbar";
import SupportTicketsContent from "./SupportTicketsContent";

export default async function SupportTicketsPage() {
  const supabase = await getSupabaseServerClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const metadata = user.user_metadata as
    | { full_name?: string; name?: string }
    | null
    | undefined;

  const displayName =
    metadata?.full_name ||
    metadata?.name ||
    user.email?.split("@")[0] ||
    "there";

  const { role } = await getOrCreateOrganization(supabase, user.id);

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
              <SupportTicketsContent />
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
