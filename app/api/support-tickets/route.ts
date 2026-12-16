
import { NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase-server";
import { supabaseAdmin } from "@/lib/supabase-admin";

export const runtime = "nodejs";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function getAuthenticatedUser() {
  const supabase = await getSupabaseServerClient();

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) return null;

  return user;
}

export async function GET() {
  try {
    const user = await getAuthenticatedUser();

    if (!user) {
      return NextResponse.json(
        { success: false, error: "Please sign in to view your support tickets." },
        { status: 401 },
      );
    }

    const { data, error } = await supabaseAdmin
      .from("support_tickets")
.select("id, subject, description, source, conversation_id, status, resolution_note, created_at, updated_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (error) throw error;

    return NextResponse.json({
      success: true,
      tickets: data ?? [],
    });
  } catch (error) {
    console.error("Support ticket lookup failed:", error);

    return NextResponse.json(
      { success: false, error: "Unable to load support tickets." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await getAuthenticatedUser();

    if (!user) {
      return NextResponse.json(
        { success: false, error: "Please sign in to create a support ticket." },
        { status: 401 },
      );
    }

    const body = await request.json();

    const subject =
      typeof body?.subject === "string" ? body.subject.trim() : "";

    const description =
      typeof body?.description === "string" ? body.description.trim() : "";

    const source =
      body?.source === "chatbot" ? "chatbot" : "dashboard";

    const conversationId =
      typeof body?.conversation_id === "string"
        ? body.conversation_id
        : null;

    if (subject.length < 3 || subject.length > 120) {
      return NextResponse.json(
        { success: false, error: "Subject must be between 3 and 120 characters." },
        { status: 400 },
      );
    }

    if (description.length < 10 || description.length > 5000) {
      return NextResponse.json(
        { success: false, error: "Description must be between 10 and 5,000 characters." },
        { status: 400 },
      );
    }

    if (source === "chatbot" && !conversationId) {
      return NextResponse.json(
        { success: false, error: "A conversation is required for chatbot tickets." },
        { status: 400 },
      );
    }

    if (conversationId) {
      if (!UUID_REGEX.test(conversationId)) {
        return NextResponse.json(
          { success: false, error: "Invalid support conversation." },
          { status: 400 },
        );
      }

      const { data: conversation, error: conversationError } =
        await supabaseAdmin
          .from("support_conversations")
          .select("id")
          .eq("id", conversationId)
          .eq("user_id", user.id)
          .maybeSingle();

      if (conversationError) throw conversationError;

      if (!conversation) {
        return NextResponse.json(
          { success: false, error: "Support conversation not found." },
          { status: 404 },
        );
      }
    }

    const { data, error } = await supabaseAdmin
      .from("support_tickets")
      .insert({
        user_id: user.id,
        subject,
        description,
        source,
        conversation_id: conversationId,
        status: "Pending",
      })
.select("id, subject, description, source, conversation_id, status, resolution_note, created_at, updated_at")
      .single();

    if (error) throw error;

    return NextResponse.json({
      success: true,
      ticket: data,
      message: "Your support ticket has been created.",
    });
  } catch (error) {
    console.error("Support ticket creation failed:", error);

    return NextResponse.json(
      { success: false, error: "Unable to create support ticket." },
      { status: 500 },
    );
  }
}
