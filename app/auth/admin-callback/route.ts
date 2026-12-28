
import { NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase-server";
import { requireAdmin } from "@/lib/admin-auth";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");

  if (!code) {
    return NextResponse.redirect(
      new URL("/admin/login?error=Google%20authentication%20failed.", origin)
    );
  }

  const supabase = await getSupabaseServerClient();

  const { error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    console.error("Admin OAuth callback error:", error);
    return NextResponse.redirect(
      new URL(
        `/admin/login?error=${encodeURIComponent(error.message)}`,
        origin
      )
    );
  }

  try {
    await requireAdmin();

    return NextResponse.redirect(new URL("/admin", origin));
  } catch (error) {
    console.error("Admin authorization denied:", error);
    await supabase.auth.signOut();

    return NextResponse.redirect(
      new URL(
        `/admin/login?error=${encodeURIComponent(
          error instanceof Error ? error.message : "Administrator access denied."
        )}`,
        origin
      )
    );
  }
}
