
import { NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase-server";

export async function GET() {
  try {
    const supabase = await getSupabaseServerClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { eligible: false },
        { status: 401 },
      );
    }

    const adminEmails = String(process.env.ADMIN_EMAILS || "")
      .split(",")
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean);

    const userEmail = user.email?.trim().toLowerCase();

    if (userEmail && adminEmails.includes(userEmail)) {
      return NextResponse.json({ eligible: false });
    }

    return NextResponse.json({ eligible: true });
  } catch (error) {
    console.error("Support chat access check failed:", error);

    return NextResponse.json(
      { eligible: false },
      { status: 500 },
    );
  }
}
