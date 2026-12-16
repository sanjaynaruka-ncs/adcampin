
import { NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase-server";
import { supabaseAdmin } from "@/lib/supabase-admin";

export const runtime = "nodejs";

function isAdminEmail(email: string | undefined): boolean {
  const adminEmails = String(process.env.ADMIN_EMAILS || "")
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);

  const normalizedEmail = email?.trim().toLowerCase();

  return Boolean(
    normalizedEmail && adminEmails.includes(normalizedEmail),
  );
}

export async function GET(
  request: Request,
  context: { params: Promise<{ conversationId: string }> },
) {
  try {
    const supabase = await getSupabaseServerClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { success: false, error: "Please sign in to use support chat." },
        { status: 401 },
      );
    }

    if (isAdminEmail(user.email)) {
      return NextResponse.json(
        { success: false, error: "Support chat is unavailable for admins." },
        { status: 403 },
      );
    }

    const { conversationId } = await context.params;

    if (
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        conversationId,
      )
    ) {
      return NextResponse.json(
        { success: false, error: "Invalid conversation." },
        { status: 400 },
      );
    }

    const { data: conversation, error: conversationError } =
      await supabaseAdmin
        .from("support_conversations")
        .select("id, subject, status, created_at, updated_at")
        .eq("id", conversationId)
        .eq("user_id", user.id)
        .maybeSingle();

    if (conversationError) throw conversationError;

    if (!conversation) {
      return NextResponse.json(
        { success: false, error: "Conversation not found." },
        { status: 404 },
      );
    }

    const { data: messages, error: messagesError } =
      await supabaseAdmin
        .from("support_chat_messages")
        .select("id, role, content, created_at")
        .eq("conversation_id", conversationId)
        .eq("user_id", user.id)
        .order("created_at", { ascending: true })
        .limit(200);

    if (messagesError) throw messagesError;

    return NextResponse.json({
      success: true,
      conversation,
      messages: messages ?? [],
    });
  } catch (error) {
    console.error("Support chat history lookup failed:", error);

    return NextResponse.json(
      { success: false, error: "Unable to load this conversation." },
      { status: 500 },
    );
  }
}
