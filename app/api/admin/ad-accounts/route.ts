
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";

type AdAccountRow = {
  status?: unknown;
  platform?: unknown;
  [key: string]: unknown;
};

export async function GET() {
  try {
    const { supabase } = await requireAdmin();

    const { data: accounts, error } = await supabase
      .from("ad_accounts")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      throw error;
    }

    const accountRows = (accounts ?? []) as AdAccountRow[];

    const totalAccounts = accountRows.length;

    const activeAccounts = accountRows.filter(
      (account) =>
        String(account.status || "").toLowerCase() ===
        "active",
    ).length;

    const googleAccounts = accountRows.filter(
      (account) =>
        String(account.platform || "").toLowerCase() ===
        "google_ads",
    ).length;

    const accountSummary = accountRows.reduce(
      (acc: Record<string, number>, account) => {
        const platform = String(
          account.platform || "unknown",
        );

        acc[platform] = (acc[platform] || 0) + 1;

        return acc;
      },
      {},
    );

    return NextResponse.json({
      success: true,

      accounts: accounts ?? [],

      summary: {
        totalAccounts,
        activeAccounts,
        googleAccounts,
        accountSummary,
      },
    });
  } catch (error: unknown) {
    console.error(
      "Admin Ad Accounts Error:",
      error,
    );

    const message =
      error instanceof Error
        ? error.message
        : "Unauthorized";

    if (message === "Unauthorized") {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 },
      );
    }

    if (message === "Forbidden") {
      return NextResponse.json(
        { error: "Forbidden" },
        { status: 403 },
      );
    }

    return NextResponse.json(
      { error: message },
      { status: 500 },
    );
  }
}
