
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Unauthorized";
}

export async function GET() {
  try {
    const { supabase } = await requireAdmin();

    const { data: logs, error } = await supabase
      .from("admin_audit_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(500);

    if (error) {
      throw error;
    }

    return NextResponse.json({
      success: true,
      logs: logs ?? [],
      total: logs?.length ?? 0,
    });
  } catch (error: unknown) {
    console.error("Admin Audit Logs Error:", error);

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
