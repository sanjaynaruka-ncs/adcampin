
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

  // The primary administrator is exempt from IP restrictions.
  // Google authentication and the configured admin email check above
  // are still mandatory.
  const isPrimaryAdmin = userEmail === "adcampindia@gmail.com";

  const requestHeaders = await headers();
  const host = requestHeaders.get("host") || "";

  const isLocalDevelopment =
    process.env.NODE_ENV !== "production" &&
    (
      host.startsWith("localhost:") ||
      host.startsWith("127.0.0.1:") ||
      host.startsWith("[::1]:")
    );

  if (!isLocalDevelopment && !isPrimaryAdmin) {
    const forwardedFor = requestHeaders.get("x-forwarded-for");
    const realIp = requestHeaders.get("x-real-ip");
    const clientIp =
      forwardedFor?.split(",")[0]?.trim() || realIp?.trim();

    const allowedIPs = [
      "49.36.239.241",
      "2405:201:5c0e:30b5:a9d1:8b78:9634:c97f",
    ];

    if (!clientIp || !allowedIPs.includes(clientIp)) {
      throw new Error("IP address not allowed");
    }
  }

  return {
    user,
    supabase: supabaseAdmin,
  };
}
