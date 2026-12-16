import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";

type AdminUserProfile = {
  id: string;
  plan: string | null;
  ai_credits: number | null;
  plan_expires_at: string | null;
  total_campaigns_created: number | null;
  created_at: string;
};

export async function GET() {
  try {
    const { supabase } = await requireAdmin();

    const { data: profiles, error: profilesError } = await supabase
      .from("profiles")
      .select(
        "id, plan, ai_credits, plan_expires_at, total_campaigns_created, created_at",
      )
      .order("created_at", { ascending: false });

    if (profilesError) {
      throw profilesError;
    }

    const { data: authData, error: authError } =
      await supabase.auth.admin.listUsers({
        page: 1,
        perPage: 1000,
      });

    if (authError) {
      throw authError;
    }

    const authUsers = authData.users ?? [];
    const profileRows = (profiles ?? []) as AdminUserProfile[];

    const users = profileRows.map((profile) => {
      const authUser = authUsers.find(
        (user) => user.id === profile.id,
      );

      return {
        id: profile.id,
        email: authUser?.email ?? null,
        created_at: profile.created_at,
        last_sign_in_at:
          authUser?.last_sign_in_at ?? null,
        plan: profile.plan ?? "free",
        ai_credits: profile.ai_credits ?? 0,
        plan_expires_at:
          profile.plan_expires_at ?? null,
        total_campaigns_created:
          profile.total_campaigns_created ?? 0,
        email_confirmed:
          Boolean(authUser?.email_confirmed_at),
      };
    });

    return NextResponse.json({
      success: true,
      users,
      total: users.length,
    });
  } catch (error: unknown) {
    console.error("Admin Users Error:", error);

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