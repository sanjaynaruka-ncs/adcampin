import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";

type AdminProfileRow = {
  id: string;
  plan: string | null;
  ai_credits: number | string | null;
  plan_expires_at: string | null;
  created_at: string;
};

type PlanSummary = {
  users: number;
  credits: number;
};

export async function GET() {
  try {
    const { supabase } = await requireAdmin();

    const { data: profiles, error } = await supabase
      .from("profiles")
      .select(
        "id, plan, ai_credits, plan_expires_at, created_at",
      )
      .order("created_at", { ascending: false });

    if (error) {
      throw error;
    }

    const profileRows = (profiles ?? []) as AdminProfileRow[];

    const planSummary = profileRows.reduce(
      (acc: Record<string, PlanSummary>, profile) => {
        const plan = String(
          profile.plan || "free",
        ).toLowerCase();

        if (!acc[plan]) {
          acc[plan] = {
            users: 0,
            credits: 0,
          };
        }

        acc[plan].users += 1;
        acc[plan].credits += Number(
          profile.ai_credits || 0,
        );

        return acc;
      },
      {},
    );

    return NextResponse.json({
      success: true,
      plans: planSummary,
      users: profileRows,
    });
  } catch (error: unknown) {
    console.error("Admin Plans Error:", error);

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