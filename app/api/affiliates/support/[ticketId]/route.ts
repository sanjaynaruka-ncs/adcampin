
import { NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase-server";
import { supabaseAdmin } from "@/lib/supabase-admin";

type RouteContext = {
  params: Promise<{ ticketId: string }>;
};

async function getAffiliateAndTicket(ticketId: string) {
  const authClient = await getSupabaseServerClient();

  const {
    data: { user },
    error: authError,
  } = await authClient.auth.getUser();

  if (authError || !user) {
    return { error: "Authentication required", status: 401 as const };
  }

  const { data: affiliate, error: affiliateError } = await supabaseAdmin
    .from("affiliates")
    .select("id, status")
    .eq("user_id", user.id)
    .maybeSingle();

  if (affiliateError) throw affiliateError;

  if (!affiliate || affiliate.status !== "approved") {
    return {
      error: "Approved affiliate account required",
      status: 403 as const,
    };
  }

  const { data: ticket, error: ticketError } = await supabaseAdmin
    .from("affiliate_support_tickets")
    .select("*")
    .eq("id", ticketId)
    .eq("affiliate_id", affiliate.id)
    .maybeSingle();

  if (ticketError) throw ticketError;

  if (!ticket) {
    return { error: "Ticket not found", status: 404 as const };
  }

  return { user, affiliate, ticket };
}

export async function GET(
  _request: Request,
  context: RouteContext,
) {
  try {
    const { ticketId } = await context.params;

    const result = await getAffiliateAndTicket(ticketId);

    if ("error" in result) {
      return NextResponse.json(
        { success: false, error: result.error },
        { status: result.status },
      );
    }

    const { data: messages, error } = await supabaseAdmin
      .from("affiliate_support_messages")
      .select("id, sender_type, message, created_at")
      .eq("ticket_id", result.ticket.id)
      .order("created_at", { ascending: true });

    if (error) throw error;

    return NextResponse.json(
      {
        success: true,
        ticket: result.ticket,
        messages: messages ?? [],
      },
      { headers: { "Cache-Control": "no-store, private" } },
    );
  } catch (error) {
    console.error("Affiliate Support Ticket GET Error:", error);

    return NextResponse.json(
      { success: false, error: "Unable to load ticket conversation" },
      { status: 500 },
    );
  }
}

export async function POST(
  request: Request,
  context: RouteContext,
) {
  try {
    const { ticketId } = await context.params;

    const result = await getAffiliateAndTicket(ticketId);

    if ("error" in result) {
      return NextResponse.json(
        { success: false, error: result.error },
        { status: result.status },
      );
    }

    if (["resolved", "closed"].includes(result.ticket.status)) {
      return NextResponse.json(
        { success: false, error: "This ticket is closed. Please create a new ticket." },
        { status: 409 },
      );
    }

    const body = await request.json();
    const message = String(body.message || "").trim();

    if (message.length < 1 || message.length > 10000) {
      return NextResponse.json(
        { success: false, error: "Message must be between 1 and 10000 characters" },
        { status: 400 },
      );
    }

    const { data: savedMessage, error: messageError } = await supabaseAdmin
      .from("affiliate_support_messages")
      .insert({
        ticket_id: result.ticket.id,
        sender_type: "affiliate",
        sender_user_id: result.user.id,
        message,
      })
      .select("id, sender_type, message, created_at")
      .single();

    if (messageError) throw messageError;

    const { error: updateError } = await supabaseAdmin
      .from("affiliate_support_tickets")
      .update({
        status: "open",
        last_message_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", result.ticket.id);

    if (updateError) throw updateError;

    return NextResponse.json({
      success: true,
      message: savedMessage,
    });
  } catch (error) {
    console.error("Affiliate Support Ticket POST Error:", error);

    return NextResponse.json(
      { success: false, error: "Unable to send ticket reply" },
      { status: 500 },
    );
  }
}
