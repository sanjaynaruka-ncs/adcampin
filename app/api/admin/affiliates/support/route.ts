
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { supabaseAdmin } from "@/lib/supabase-admin";

export async function GET(request: Request) {
  try {
    await requireAdmin();

    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");

    let query = supabaseAdmin
      .from("affiliate_support_tickets")
      .select(`
        id,
        ticket_number,
        affiliate_id,
        subject,
        category,
        priority,
        status,
        assigned_to,
        last_message_at,
        created_at,
        updated_at,
        affiliates (
          display_name,
          email,
          affiliate_code
        )
      `)
      .order("last_message_at", { ascending: false });

    if (
      status &&
      [
        "open",
        "in_progress",
        "waiting_on_affiliate",
        "resolved",
        "closed",
      ].includes(status)
    ) {
      query = query.eq("status", status);
    }

    const { data: tickets, error } = await query;

    if (error) {
      throw error;
    }

    return NextResponse.json(
      { success: true, tickets: tickets ?? [] },
      { headers: { "Cache-Control": "no-store, private" } },
    );
  } catch (error: unknown) {
    console.error("Admin Affiliate Support GET Error:", error);

    const message =
      error instanceof Error
        ? error.message
        : "Unable to load affiliate support tickets";

    if (message === "Unauthorized") {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    if (
      message === "Forbidden" ||
      message === "IP address not allowed"
    ) {
      return NextResponse.json(
        { success: false, error: "Forbidden" },
        { status: 403 },
      );
    }

    return NextResponse.json(
      {
        success: false,
        error: "Unable to load affiliate support tickets",
      },
      { status: 500 },
    );
  }
}
