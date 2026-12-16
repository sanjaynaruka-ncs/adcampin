import { getSupabaseServerClient } from "@/lib/supabase-server";

import SalesChatWidget from "@/app/components/SalesChatWidget";

export default async function ChatbotGate() {
  const supabase = await getSupabaseServerClient();

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  // If authentication cannot be verified, do not show the sales chatbot.
  if (error) {
    return null;
  }

  // Logged-in users should not see the public sales chatbot.
  if (user) {
    const adminEmails = String(process.env.ADMIN_EMAILS || "")
      .split(",")
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean);

    const userEmail = user.email?.trim().toLowerCase();

    // Admins must never see the chatbot.
    if (userEmail && adminEmails.includes(userEmail)) {
      return null;
    }

    return null;
  }

  // Only logged-out visitors see the existing sales chatbot.
  return <SalesChatWidget />;
}