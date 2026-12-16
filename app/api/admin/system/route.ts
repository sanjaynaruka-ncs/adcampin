import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";

type AdminStatusRow = Record<string, unknown> & {
  status: string | null;
};

export async function GET() {
  try {
    const { supabase } = await requireAdmin();

    const [
      alertsResult,
      syncJobsResult,
      approvalRequestsResult,
      aiActionsResult,
    ] = await Promise.all([
      supabase
        .from("admin_alerts")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100),

      supabase
        .from("sync_jobs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100),

      supabase
        .from("approval_requests")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100),

      supabase
        .from("ai_actions")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100),
    ]);

    if (alertsResult.error) {
      throw alertsResult.error;
    }

    if (syncJobsResult.error) {
      throw syncJobsResult.error;
    }

    if (approvalRequestsResult.error) {
      throw approvalRequestsResult.error;
    }

    if (aiActionsResult.error) {
      throw aiActionsResult.error;
    }

    const alerts = (alertsResult.data ?? []) as AdminStatusRow[];
    const syncJobs = (syncJobsResult.data ?? []) as AdminStatusRow[];
    const approvalRequests =
      (approvalRequestsResult.data ?? []) as AdminStatusRow[];
    const aiActions = (aiActionsResult.data ?? []) as AdminStatusRow[];

    const unresolvedAlerts = alerts.filter(
      (alert) =>
        String(alert.status || "").toLowerCase() !==
        "resolved",
    );

    const failedSyncJobs = syncJobs.filter(
      (job) =>
        String(job.status || "").toLowerCase() === "failed",
    );

    const pendingApprovals = approvalRequests.filter(
      (request) =>
        String(request.status || "").toLowerCase() ===
        "pending",
    );

    const failedAiActions = aiActions.filter(
      (action) =>
        String(action.status || "").toLowerCase() ===
        "failed",
    );

    return NextResponse.json({
      success: true,

      health: {
        status:
          unresolvedAlerts.length > 0 ||
          failedSyncJobs.length > 0 ||
          failedAiActions.length > 0
            ? "attention"
            : "healthy",

        unresolvedAlerts: unresolvedAlerts.length,
        failedSyncJobs: failedSyncJobs.length,
        pendingApprovals: pendingApprovals.length,
        failedAiActions: failedAiActions.length,
      },

      alerts,
      syncJobs,
      approvalRequests,
      aiActions,
    });
  } catch (error: unknown) {
    console.error("Admin System Health Error:", error);

    const message =
      error instanceof Error
        ? error.message
        : "Unauthorized";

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