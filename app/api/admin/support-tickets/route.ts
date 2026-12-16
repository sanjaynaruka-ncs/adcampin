
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";

export const runtime = "nodejs";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET() {
  try {
    const { supabase } = await requireAdmin();

    const { data: tickets, error } = await supabase
      .from("support_tickets")
      .select(
        "id, user_id, subject, description, source, conversation_id, status, resolution_note, created_at, updated_at",
      )
      .order("created_at", { ascending: false });

    if (error) throw error;

    const rows = await Promise.all(
      (tickets ?? []).map(async (ticket) => {
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.admin.getUserById(ticket.user_id);

        return {
          ...ticket,
          customer_email: userError ? null : user?.email ?? null,
        };
      }),
    );

    return NextResponse.json({
      success: true,
      tickets: rows,
      summary: {
        total: rows.length,
        pending: rows.filter((ticket) => ticket.status === "Pending").length,
        completed: rows.filter((ticket) => ticket.status === "Completed").length,
      },
    });
  } catch (error: unknown) {
    console.error("Admin Support Tickets Error:", error);

    const message =
      error instanceof Error ? error.message : "Unable to load tickets.";

    if (message === "Unauthorized") {
      return NextResponse.json({ error: message }, { status: 401 });
    }

    if (message === "Forbidden" || message === "IP address not allowed") {
      return NextResponse.json({ error: message }, { status: 403 });
    }

    return NextResponse.json({ error: message }, { status: 500 });
  }
}


export async function PATCH(request: Request) {
  try {
    const { supabase } = await requireAdmin();

    const body = await request.json();

    const id = String(body.id || "").trim();
    const status = body.status;
    const resolutionNote = String(body.resolution_note || "").trim();

    if (!UUID_REGEX.test(id)) {
      return NextResponse.json(
        { error: "A valid ticket ID is required." },
        { status: 400 },
      );
    }

    if (status !== "Pending" && status !== "Completed") {
      return NextResponse.json(
        { error: "Invalid ticket status." },
        { status: 400 },
      );
    }

    if (status === "Completed" && resolutionNote.length < 10) {
      return NextResponse.json(
        {
          error: "Please provide a resolution note of at least 10 characters.",
        },
        { status: 400 },
      );
    }

    if (resolutionNote.length > 2000) {
      return NextResponse.json(
        { error: "Resolution note cannot exceed 2000 characters." },
        { status: 400 },
      );
    }

    const { data: ticket, error } = await supabase
      .from("support_tickets")
      .update({
        status,
        resolution_note: status === "Completed" ? resolutionNote : null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select(
        "id, user_id, subject, description, source, conversation_id, status, resolution_note, created_at, updated_at",
      )
      .single();

    if (error) throw error;

    return NextResponse.json({
      success: true,
      ticket,
    });
  } catch (error: unknown) {
    console.error("Admin Support Ticket Update Error:", error);

    const message =
      error instanceof Error ? error.message : "Unable to update ticket.";

    if (message === "Unauthorized") {
      return NextResponse.json({ error: message }, { status: 401 });
    }

    if (message === "Forbidden" || message === "IP address not allowed") {
      return NextResponse.json({ error: message }, { status: 403 });
    }

    return NextResponse.json({ error: message }, { status: 500 });
  }
}

