
import { NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase-server";
import { requireAdmin } from "@/lib/admin-auth";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");

  if (!code) {
    return NextResponse.redirect(new URL("/", origin));
  }

  const supabase = await getSupabaseServerClient();

  const { error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    console.error("Admin OAuth callback error:", error);
    return NextResponse.redirect(new URL("/", origin));
  }

  try {
    await requireAdmin();

    return NextResponse.redirect(new URL("/admin", origin));
  } catch (error) {
    console.error("Admin authorization denied:", error);

    await supabase.auth.signOut();

    return NextResponse.redirect(new URL("/", origin));
  }
}
