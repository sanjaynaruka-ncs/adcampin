
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";

type AdminAlertRow = {
  status?: unknown;
  severity?: unknown;
  [key: string]: unknown;
};

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Unauthorized";
}

export async function GET() {
  try {
    const { supabase } = await requireAdmin();

    const { data: alerts, error } = await supabase
      .from("admin_alerts")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      throw error;
    }

    const rows = (alerts ?? []) as AdminAlertRow[];

    const open = rows.filter(
      (alert) =>
        String(alert.status || "").toLowerCase() === "open",
    );

    const critical = open.filter(
      (alert) =>
        String(alert.severity || "").toLowerCase() === "critical",
    );

    const warning = open.filter(
      (alert) =>
        String(alert.severity || "").toLowerCase() === "warning",
    );

    return NextResponse.json({
      success: true,
      alerts: rows,
      summary: {
        total: rows.length,
        open: open.length,
        critical: critical.length,
        warning: warning.length,
      },
    });
  } catch (error: unknown) {
    console.error("Admin Alerts Error:", error);

    const message = getErrorMessage(error);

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

export async function PATCH(req: Request) {
  try {
    const { supabase } = await requireAdmin();

    const body = await req.json();

    const alertId = String(body.id || "").trim();

    if (!alertId) {
      return NextResponse.json(
        { error: "Alert ID is required." },
        { status: 400 },
      );
    }

    const status =
      body.status === "open" ||
      body.status === "acknowledged" ||
      body.status === "resolved"
        ? body.status
        : "resolved";

    const { data: alert, error } = await supabase
      .from("admin_alerts")
      .update({
        status,
        resolved_at:
          status === "resolved"
            ? new Date().toISOString()
            : null,
      })
      .eq("id", alertId)
      .select("*")
      .single();

    if (error) {
      throw error;
    }

    return NextResponse.json({
      success: true,
      alert,
    });
  } catch (error: unknown) {
    console.error("Admin Alert Update Error:", error);

    const message = getErrorMessage(error);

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
