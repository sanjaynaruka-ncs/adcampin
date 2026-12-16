import { NextResponse } from "next/server";

import { getSupabaseServerClient } from "@/lib/supabase-server";
import { supabaseAdmin } from "@/lib/supabase-admin";

function validateOptionalText(
  value: unknown,
  maxLength: number,
): string | null {
  if (value === undefined || value === null || value === "") {
    return null;
  }

  if (typeof value !== "string") {
    throw new Error("Invalid application field");
  }

  const normalized = value.trim();

  if (normalized.length > maxLength) {
    throw new Error(`A field exceeds the ${maxLength}-character limit`);
  }

  return normalized || null;
}

export async function GET() {
  try {
    const authClient = await getSupabaseServerClient();

    const {
      data: { user },
      error: authError,
    } = await authClient.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { success: false, error: "Authentication required" },
        { status: 401 },
      );
    }

    const { data: affiliate, error } = await supabaseAdmin
      .from("affiliates")
      .select(
        "id, affiliate_code, status, display_name, email, country, whatsapp_number, whatsapp_consent, whatsapp_consent_at, website, promotion_method, audience_description, applied_at, reviewed_at, rejection_reason",
      )
      .eq("user_id", user.id)
      .maybeSingle();

    if (error) {
      throw error;
    }

    return NextResponse.json({
      success: true,
      hasApplied: Boolean(affiliate),
      email: user.email?.trim().toLowerCase() ?? "",
      application: affiliate,
    });
  } catch (error: unknown) {
    console.error("Affiliate Application GET Error:", error);

    return NextResponse.json(
      { success: false, error: "Unable to retrieve application" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const authClient = await getSupabaseServerClient();

    const {
      data: { user },
      error: authError,
    } = await authClient.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { success: false, error: "Authentication required" },
        { status: 401 },
      );
    }

    if (!user.email) {
      return NextResponse.json(
        { success: false, error: "Your account needs a verified email address" },
        { status: 400 },
      );
    }

    const body = await request.json();

    const displayName =
      typeof body.displayName === "string"
        ? body.displayName.trim()
        : "";

    const country = validateOptionalText(body.country, 100);

    const whatsappNumber =
      typeof body.whatsappNumber === "string"
        ? body.whatsappNumber.replace(/[\s()-]/g, "")
        : "";

    if (!/^\+[1-9]\d{7,14}$/.test(whatsappNumber)) {
      return NextResponse.json(
        {
          success: false,
          error: "Enter a valid WhatsApp number with country code, e.g. +919876543210",
        },
        { status: 400 },
      );
    }

    if (body.whatsappConsent !== true) {
      return NextResponse.json(
        {
          success: false,
          error: "Please agree to WhatsApp contact to submit your application",
        },
        { status: 400 },
      );
    }

    const website = validateOptionalText(body.website, 500);
    const promotionMethod = validateOptionalText(
      body.promotionMethod,
      1000,
    );
    const audienceDescription = validateOptionalText(
      body.audienceDescription,
      2000,
    );

    if (!displayName || displayName.length > 150) {
      return NextResponse.json(
        { success: false, error: "Enter a valid display name (maximum 150 characters)" },
        { status: 400 },
      );
    }

    if (website) {
      let parsedWebsite: URL;

      try {
        parsedWebsite = new URL(website);
      } catch {
        return NextResponse.json(
          { success: false, error: "Enter a valid website URL" },
          { status: 400 },
        );
      }

      if (
        !["http:", "https:"].includes(parsedWebsite.protocol) ||
        !parsedWebsite.hostname.includes(".")
      ) {
        return NextResponse.json(
          { success: false, error: "Enter a valid HTTP or HTTPS website URL" },
          { status: 400 },
        );
      }
    }

    const normalizedEmail = user.email.trim().toLowerCase();

    const { data: existing, error: existingError } =
      await supabaseAdmin
        .from("affiliates")
        .select("id, status")
        .eq("user_id", user.id)
        .maybeSingle();

    if (existingError) {
      throw existingError;
    }

    if (existing) {
      return NextResponse.json(
        {
          success: false,
          error: "You have already submitted an affiliate application",
          status: existing.status,
        },
        { status: 409 },
      );
    }

    const { data: affiliate, error: insertError } = await supabaseAdmin
      .from("affiliates")
      .insert({
        user_id: user.id,
        affiliate_code: null,
        status: "pending",
        display_name: displayName,
        email: normalizedEmail,
        country,
        whatsapp_number: whatsappNumber,
        whatsapp_consent: true,
        whatsapp_consent_at: new Date().toISOString(),
        website,
        promotion_method: promotionMethod,
        audience_description: audienceDescription,
      })
      .select(
        "id, affiliate_code, status, display_name, email, country, whatsapp_number, whatsapp_consent, whatsapp_consent_at, website, promotion_method, audience_description, applied_at",
      )
      .single();

    if (insertError) {
      if (insertError.code === "23505") {
        return NextResponse.json(
          {
            success: false,
            error: "You have already submitted an affiliate application",
          },
          { status: 409 },
        );
      }

      throw insertError;
    }

    if (!affiliate) {
      throw new Error("Unable to create affiliate application");
    }

    return NextResponse.json(
      {
        success: true,
        message: "Affiliate application submitted successfully",
        application: affiliate,
      },
      { status: 201 },
    );
  } catch (error: unknown) {
    console.error("Affiliate Application POST Error:", error);

    const message =
      error instanceof Error
        ? error.message
        : "Unable to submit affiliate application";

    return NextResponse.json(
      {
        success: false,
        error: message,
      },
      { status: 500 },
    );
  }
}