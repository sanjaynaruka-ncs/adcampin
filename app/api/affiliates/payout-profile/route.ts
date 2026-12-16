
import { NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase-server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { encryptPayoutDetails } from "@/lib/affiliate-payout-encryption";

function maskEmail(email: string) {
  const [localPart, domain] = email.split("@");
  const visible = localPart.slice(0, 1);

  return `${visible}***@${domain}`;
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

    const { data: affiliate, error: affiliateError } = await supabaseAdmin
      .from("affiliates")
      .select("id, country, status")
      .eq("user_id", user.id)
      .maybeSingle();

    if (affiliateError) throw affiliateError;

    if (!affiliate || affiliate.status !== "approved") {
      return NextResponse.json(
        { success: false, error: "Approved affiliate account required" },
        { status: 403 },
      );
    }

    const { data: profile, error: profileError } = await supabaseAdmin
      .from("affiliate_payout_profiles")
      .select(
        "payout_method, masked_identifier, status, submitted_at, reviewed_at, review_notes",
      )
      .eq("affiliate_id", affiliate.id)
      .maybeSingle();

    if (profileError) throw profileError;

    const country = String(affiliate.country || "").trim().toLowerCase();
    const isIndia = country === "india" || country === "in";

    return NextResponse.json({
      success: true,
      country: isIndia ? "IN" : "INTERNATIONAL",
      requiredPayoutMethod: isIndia ? "indian_bank" : "paypal",
      payoutCurrency: isIndia ? "INR" : "USD",
      minimumPayout: isIndia ? 1000 : 100,
      profile: profile
        ? {
            payoutMethod: profile.payout_method,
            maskedIdentifier: profile.masked_identifier,
            status: profile.status,
            submittedAt: profile.submitted_at,
            reviewedAt: profile.reviewed_at,
            reviewNotes: profile.review_notes,
          }
        : null,
    });
  } catch (error) {
    console.error("Affiliate Payout Profile GET Error:", error);

    return NextResponse.json(
      { success: false, error: "Unable to load payout profile" },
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

    const { data: affiliate, error: affiliateError } = await supabaseAdmin
      .from("affiliates")
      .select("id, country, status")
      .eq("user_id", user.id)
      .maybeSingle();

    if (affiliateError) throw affiliateError;

    if (!affiliate || affiliate.status !== "approved") {
      return NextResponse.json(
        { success: false, error: "Approved affiliate account required" },
        { status: 403 },
      );
    }

    const country = String(affiliate.country || "").trim().toLowerCase();

    if (!country) {
      return NextResponse.json(
        { success: false, error: "Your affiliate country is not configured" },
        { status: 400 },
      );
    }

    const isIndia = country === "india" || country === "in";
    const requiredMethod = isIndia ? "indian_bank" : "paypal";

    const body = await request.json();

    if (body.payoutMethod !== requiredMethod) {
      return NextResponse.json(
        { success: false, error: "Invalid payout method for your country" },
        { status: 400 },
      );
    }

    let details: Record<string, string>;
    let maskedIdentifier: string;

    if (isIndia) {
      const accountHolderName = String(body.accountHolderName || "").trim();
      const bankName = String(body.bankName || "").trim();
      const accountNumber = String(body.accountNumber || "").replace(/\s/g, "");
        const ifscCode = String(body.ifscCode || "")
        .replace(/\s/g, "")
        .toUpperCase();

        if (accountHolderName.length < 2 || accountHolderName.length > 120) {
        return NextResponse.json(
            { success: false, error: "Account holder name must be between 2 and 120 characters" },
            { status: 400 },
        );
        }

        if (bankName.length < 2 || bankName.length > 120) {
        return NextResponse.json(
            { success: false, error: "Bank name must be between 2 and 120 characters" },
            { status: 400 },
        );
        }

        if (!/^[0-9]{6,20}$/.test(accountNumber)) {
        return NextResponse.json(
            { success: false, error: "Account number must contain 6–20 digits only" },
            { status: 400 },
        );
        }

        if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifscCode)) {
        return NextResponse.json(
            { success: false, error: "Please enter a valid 11-character IFSC code" },
            { status: 400 },
        );
        }

      details = {
        accountHolderName,
        bankName,
        accountNumber,
        ifscCode,
      };

      maskedIdentifier = `Bank account ending ${accountNumber.slice(-4)}`;
    } else {
      const paypalEmail = String(body.paypalEmail || "").trim().toLowerCase();

      if (
        paypalEmail.length > 254 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(paypalEmail)
      ) {
        return NextResponse.json(
          { success: false, error: "Please provide a valid PayPal email" },
          { status: 400 },
        );
      }

      details = { paypalEmail };
      maskedIdentifier = maskEmail(paypalEmail);
    }

    const encryptedDetails = encryptPayoutDetails(details);

    const { error: saveError } = await supabaseAdmin
      .from("affiliate_payout_profiles")
      .upsert(
        {
          affiliate_id: affiliate.id,
          payout_method: requiredMethod,
          encrypted_details: encryptedDetails,
          masked_identifier: maskedIdentifier,
          status: "pending",
          submitted_at: new Date().toISOString(),
          reviewed_at: null,
          reviewed_by: null,
          review_notes: null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "affiliate_id" },
      );

    if (saveError) throw saveError;

    return NextResponse.json({
      success: true,
      message: "Payout details submitted for verification",
      profile: {
        payoutMethod: requiredMethod,
        maskedIdentifier,
        status: "pending",
      },
    });
  } catch (error) {
    console.error("Affiliate Payout Profile POST Error:", error);

    return NextResponse.json(
      { success: false, error: "Unable to save payout details" },
      { status: 500 },
    );
  }
}
