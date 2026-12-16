
import { NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase-server";
import { supabaseAdmin } from "@/lib/supabase-admin";

const VALID_CATEGORIES = [
  "account",
  "referrals",
  "commissions",
  "payouts",
  "bank_details",
  "technical",
  "other",
] as const;

async function getApprovedAffiliate() {
  const authClient = await getSupabaseServerClient();
  const {
    data: { user },
    error: authError,
  } = await authClient.auth.getUser();

  if (authError || !user) {
    return { error: "Authentication required", status: 401 as const };
  }

  const { data: affiliate, error } = await supabaseAdmin
    .from("affiliates")
    .select("id, status")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) throw error;

  if (!affiliate || affiliate.status !== "approved") {
    return {
      error: "Approved affiliate account required",
      status: 403 as const,
    };
  }

  return { user, affiliate };
}

export async function GET() {
  try {
    const result = await getApprovedAffiliate();

    if ("error" in result) {
      return NextResponse.json(
        { success: false, error: result.error },
        { status: result.status },
      );
    }

    const { data: tickets, error } = await supabaseAdmin
      .from("affiliate_support_tickets")
      .select(
        "id, ticket_number, subject, category, priority, status, last_message_at, created_at, updated_at",
      )
      .eq("affiliate_id", result.affiliate.id)
      .order("last_message_at", { ascending: false });

    if (error) throw error;

    return NextResponse.json(
      { success: true, tickets: tickets ?? [] },
      { headers: { "Cache-Control": "no-store, private" } },
    );
  } catch (error) {
    console.error("Affiliate Support GET Error:", error);

    return NextResponse.json(
      { success: false, error: "Unable to load support tickets" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const result = await getApprovedAffiliate();

    if ("error" in result) {
      return NextResponse.json(
        { success: false, error: result.error },
        { status: result.status },
      );
    }

    const body = await request.json();

    const subject = String(body.subject || "").trim();
    const message = String(body.message || "").trim();
    const category = String(body.category || "");

    if (subject.length < 5 || subject.length > 160) {
      return NextResponse.json(
        { success: false, error: "Subject must be between 5 and 160 characters" },
        { status: 400 },
      );
    }

    if (message.length < 1 || message.length > 10000) {
      return NextResponse.json(
        { success: false, error: "Message must be between 1 and 10000 characters" },
        { status: 400 },
      );
    }

    if (!VALID_CATEGORIES.includes(category as typeof VALID_CATEGORIES[number])) {
      return NextResponse.json(
        { success: false, error: "Invalid ticket category" },
        { status: 400 },
      );
    }

    const { data: ticket, error: ticketError } = await supabaseAdmin
      .from("affiliate_support_tickets")
      .insert({
        affiliate_id: result.affiliate.id,
        subject,
        category,
        priority: "normal",
        status: "open",
        last_message_at: new Date().toISOString(),
      })
      .select(
        "id, ticket_number, subject, category, priority, status, created_at",
      )
      .single();

    if (ticketError) throw ticketError;

    const { error: messageError } = await supabaseAdmin
      .from("affiliate_support_messages")
      .insert({
        ticket_id: ticket.id,
        sender_type: "affiliate",
        sender_user_id: result.user.id,
        message,
      });

    if (messageError) {
      await supabaseAdmin
        .from("affiliate_support_tickets")
        .delete()
        .eq("id", ticket.id);

      throw messageError;
    }

    return NextResponse.json(
      {
        success: true,
        message: "Support ticket created successfully",
        ticket,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("Affiliate Support POST Error:", error);

    return NextResponse.json(
      { success: false, error: "Unable to create support ticket" },
      { status: 500 },
    );
  }
}
