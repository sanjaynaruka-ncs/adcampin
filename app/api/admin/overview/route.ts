import { NextResponse } from "next/server";
import { getAdminOverviewData } from "@/lib/admin-overview";

export async function GET() {
  try {
    const data = await getAdminOverviewData();

    return NextResponse.json(data);
  } catch (error: unknown) {
    console.error("Admin Overview Error:", error);

    const message =
      error instanceof Error ? error.message : "Unauthorized";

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
      { status: message === "IP address not allowed" ? 403 : 500 },
    );
  }
}