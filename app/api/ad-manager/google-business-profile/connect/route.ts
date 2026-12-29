import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json(
    {
      success: false,
      error: "Google Business Profile connection is currently unavailable.",
    },
    { status: 410 },
  );
}