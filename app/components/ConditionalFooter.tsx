"use client";

import { usePathname } from "next/navigation";
import Footer from "./Footer";

/**
 * ============================================================================
 * CONDITIONAL FOOTER
 * ============================================================================
 *
 * Displays the public website footer on public pages.
 *
 * The dashboard is an application interface and therefore does not use the
 * public marketing-site footer.
 *
 * Using usePathname() here makes the behavior independent of proxy headers
 * and Supabase session refreshes.
 * ============================================================================
 */

export default function ConditionalFooter() {
  const pathname = usePathname();

  /**
   * Hide the public footer on the dashboard and all dashboard sub-routes.
   */
  const isDashboard =
    pathname === "/dashboard" ||
    pathname.startsWith("/dashboard/");

  if (isDashboard) {
    return null;
  }

  return <Footer />;
}