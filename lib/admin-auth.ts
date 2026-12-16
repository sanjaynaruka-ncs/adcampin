
import { headers } from "next/headers";
import { getSupabaseServerClient } from "@/lib/supabase-server";
import { supabaseAdmin } from "@/lib/supabase-admin";

export async function requireAdmin() {
  const supabase = await getSupabaseServerClient();

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    throw new Error("Unauthorized");
  }

  const { data: settings, error: settingsError } = await supabaseAdmin
    .from("admin_settings")
    .select("admin_email, allowed_ip, is_enabled")
    .eq("id", 1)
    .single();

  if (settingsError || !settings) {
    throw new Error("Admin security settings unavailable");
  }

  if (settings.is_enabled !== true) {
    throw new Error("Admin access disabled");
  }

  const userEmail = user.email?.trim().toLowerCase();
  const allowedEmail = settings.admin_email?.trim().toLowerCase();

  if (!userEmail || userEmail !== allowedEmail) {
    throw new Error("Forbidden");
  }

  const requestHeaders = await headers();
  const host = requestHeaders.get("host") || "";

  const isLocalDevelopment =
    process.env.NODE_ENV !== "production" &&
    (
      host.startsWith("localhost:") ||
      host.startsWith("127.0.0.1:") ||
      host.startsWith("[::1]:")
    );

  if (!isLocalDevelopment) {
    const forwardedFor = requestHeaders.get("x-forwarded-for");
    const realIp = requestHeaders.get("x-real-ip");

    const clientIp =
      forwardedFor?.split(",")[0]?.trim() || realIp?.trim();

    const allowedIp = String(settings.allowed_ip).trim();

    if (!clientIp || clientIp !== allowedIp) {
      throw new Error("IP address not allowed");
    }
  }

  return {
    user,
    supabase: supabaseAdmin,
  };
}
