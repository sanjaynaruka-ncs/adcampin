
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { supabaseAdmin } from "@/lib/supabase-admin";

type RouteContext = {
  params: Promise<{ ticketId: string }>;
};

const VALID_STATUSES = [
  "open",
  "in_progress",
  "waiting_on_affiliate",
  "resolved",
  "closed",
] as const;

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "";
}

async function getAdminUser() {
  const { user } = await requireAdmin();

  return user;
}

export async function GET(
  _request: Request,
  context: RouteContext,
) {
  try {
    await getAdminUser();

    const { ticketId } = await context.params;

    const { data: ticket, error: ticketError } = await supabaseAdmin
      .from("affiliate_support_tickets")
      .select(`
        *,
        affiliates (
          display_name,
          email,
          affiliate_code
        )
      `)
      .eq("id", ticketId)
      .maybeSingle();

    if (ticketError) {
      throw ticketError;
    }

    if (!ticket) {
      return NextResponse.json(
        { success: false, error: "Ticket not found" },
        { status: 404 },
      );
    }

    const { data: messages, error: messagesError } = await supabaseAdmin
      .from("affiliate_support_messages")
      .select("id, sender_type, sender_user_id, message, created_at")
      .eq("ticket_id", ticketId)
      .order("created_at", { ascending: true });

    if (messagesError) {
      throw messagesError;
    }

    return NextResponse.json(
      {
        success: true,
        ticket,
        messages: messages ?? [],
      },
      { headers: { "Cache-Control": "no-store, private" } },
    );
  } catch (error: unknown) {
    console.error("Admin Affiliate Support Ticket GET Error:", error);

    const message = getErrorMessage(error);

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
      { success: false, error: "Unable to load ticket" },
      { status: 500 },
    );
  }
}

export async function PATCH(
  request: Request,
  context: RouteContext,
) {
  try {
    const adminUser = await getAdminUser();
    const { ticketId } = await context.params;
    const body = await request.json();

    const message = body.message === undefined
      ? ""
      : String(body.message).trim();

    const status = body.status === undefined
      ? undefined
      : String(body.status);

    if (
      status &&
      !VALID_STATUSES.includes(
        status as (typeof VALID_STATUSES)[number],
      )
    ) {
      return NextResponse.json(
        { success: false, error: "Invalid ticket status" },
        { status: 400 },
      );
    }

    if (
      body.message !== undefined &&
      (message.length < 1 || message.length > 10000)
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "Reply must be between 1 and 10000 characters",
        },
        { status: 400 },
      );
    }

    const { data: ticket, error: ticketError } = await supabaseAdmin
      .from("affiliate_support_tickets")
      .select("id, status")
      .eq("id", ticketId)
      .maybeSingle();

    if (ticketError) {
      throw ticketError;
    }

    if (!ticket) {
      return NextResponse.json(
        { success: false, error: "Ticket not found" },
        { status: 404 },
      );
    }

    if (message) {
      const { error: messageError } = await supabaseAdmin
        .from("affiliate_support_messages")
        .insert({
          ticket_id: ticketId,
          sender_type: "admin",
          sender_user_id: adminUser.id,
          message,
        });

      if (messageError) {
        throw messageError;
      }
    }

    const nextStatus =
      status || (message ? "waiting_on_affiliate" : ticket.status);

    const now = new Date().toISOString();

    const update: Record<string, string | null> = {
      status: nextStatus,
      last_message_at: now,
      updated_at: now,
    };

    if (nextStatus === "resolved") {
      update.resolved_at = now;
    } else if (nextStatus === "closed") {
      update.closed_at = now;
    } else {
      update.resolved_at = null;
      update.closed_at = null;
    }

    const { data: updatedTicket, error: updateError } = await supabaseAdmin
      .from("affiliate_support_tickets")
      .update(update)
      .eq("id", ticketId)
      .select("*")
      .single();

    if (updateError) {
      throw updateError;
    }

    return NextResponse.json({
      success: true,
      ticket: updatedTicket,
      message: message
        ? "Reply sent successfully"
        : "Ticket updated successfully",
    });
  } catch (error: unknown) {
    console.error("Admin Affiliate Support Ticket PATCH Error:", error);

    const message = getErrorMessage(error);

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
      { success: false, error: "Unable to update ticket" },
      { status: 500 },
    );
  }
}
