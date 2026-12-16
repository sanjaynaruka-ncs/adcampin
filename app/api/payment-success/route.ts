export const runtime = "nodejs";

import { NextResponse } from "next/server";
import crypto from "crypto";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { getSupabaseServerClient } from "@/lib/supabase-server";
import { Resend } from "resend";
import {
  PDFDocument,
  StandardFonts,
  rgb,
} from "pdf-lib";
import {
  getPlanName,
  isOneTimePlan,
  type PlanKey,
} from "@/lib/pricing";


function normalizePlan(
  value: unknown,
): PlanKey | null {
  const normalized = String(value || "")
    .trim()
    .toLowerCase();

  // Trial is no longer available for new purchases.
  if (
    normalized === "trial" ||
    normalized === "trial plan"
  ) {
    return null;
  }

  if (normalized === "starter") {
    return "starter";
  }

  if (normalized === "growth") {
    return "growth";
  }

  if (
    normalized === "pro" ||
    normalized === "professional"
  ) {
    return "pro";
  }

  if (
    normalized === "custom" ||
    normalized === "enterprise"
  ) {
    return "custom";
  }

  return null;
}

async function generateInvoicePDF({
  email,
  plan,
  billing,
  baseAmount,
  gst,
  total,
  payment_id,
  invoice_number,
  gstin,
  business_name,
  country,
  sacCode,
  placeOfSupplyStateCode,
}: {
  email: string;
  plan: string;
  billing: string;
  baseAmount: number;
  gst: number;
  total: number;
  payment_id: string;
  invoice_number: string;
  gstin?: string;
  business_name?: string;
  country?: string;
  sacCode?: string;
  placeOfSupplyStateCode?: string;
}) {
  const pdfDoc =
    await PDFDocument.create();

  const page =
    pdfDoc.addPage([600, 800]);

  const font =
    await pdfDoc.embedFont(
      StandardFonts.Helvetica,
    );

  page.drawRectangle({
    x: 40,
    y: 40,
    width: 520,
    height: 720,
    borderWidth: 1,
    borderColor: rgb(0, 0, 0),
  });

  let y = 750;

  const drawLeft = (
    text: string,
    size = 12,
  ) => {
    page.drawText(text, {
      x: 50,
      y,
      size,
      font,
    });

    y -= 18;
  };

  const drawRight = (
    text: string,
    size = 12,
  ) => {
    page.drawText(text, {
      x: 350,
      y,
      size,
      font,
    });
  };

  y -= 10;

  drawLeft("TAX INVOICE", 18);

  drawRight(
    `Invoice No: ${invoice_number}`,
  );

  y -= 25;

  drawRight(
    `Date: ${new Date().toDateString()}`,
  );

  y -= 25;

  drawLeft("Seller", 14);
  drawLeft("AdCampin");
  drawLeft(
    "GSTIN: 08ADDPN1868R2ZR",
  );
  drawLeft(
    "Jaipur, Rajasthan, India",
  );

  y -= 10;

  drawLeft("Billed To", 14);

  if (business_name) {
    drawLeft(business_name);
  }

  if (gstin) {
    drawLeft(`GSTIN: ${gstin}`);
  }

  drawLeft(`Email: ${email}`);

  drawLeft(`SAC Code: ${sacCode || "997331"}`);

  if (country?.toLowerCase() === "india" && placeOfSupplyStateCode) {
    drawLeft(`Place of Supply (State Code): ${placeOfSupplyStateCode}`);
  }

  y -= 15;

  const tableStartY = y;

  page.drawRectangle({
    x: 50,
    y: y - 5,
    width: 500,
    height: 20,
    color: rgb(
      0.95,
      0.95,
      0.95,
    ),
  });

  page.drawText(
    "Description",
    {
      x: 60,
      y,
      size: 10,
      font,
    },
  );

  page.drawText(
    "Amount",
    {
      x: 450,
      y,
      size: 10,
      font,
    },
  );

  y -= 20;

  page.drawText(
    `AdCampin ${plan} Plan (${billing})`,
    {
      x: 60,
      y,
      size: 10,
      font,
    },
  );

  page.drawText(
    `Rs. ${baseAmount}`,
    {
      x: 450,
      y,
      size: 10,
      font,
    },
  );

  y -= 20;

  if (!country || country.toLowerCase() === "india") {
    const isSameState = placeOfSupplyStateCode === "08";

    if (isSameState) {
      const cgst = Math.round(gst / 2);
      const sgst = gst - cgst;

      page.drawText("CGST (9%)", {
        x: 60,
        y,
        size: 10,
        font,
      });

      page.drawText(`Rs. ${cgst}`, {
        x: 450,
        y,
        size: 10,
        font,
      });

      y -= 20;

      page.drawText("SGST (9%)", {
        x: 60,
        y,
        size: 10,
        font,
      });

      page.drawText(`Rs. ${sgst}`, {
        x: 450,
        y,
        size: 10,
        font,
      });

      y -= 20;
    } else {
      page.drawText("IGST (18%)", {
        x: 60,
        y,
        size: 10,
        font,
      });

      page.drawText(`Rs. ${gst}`, {
        x: 450,
        y,
        size: 10,
        font,
      });

      y -= 20;
    }
  } else {
    page.drawText("Export of Services (0% GST)", {
      x: 60,
      y,
      size: 10,
      font,
    });

    y -= 20;
  }

  page.drawLine({
    start: {
      x: 50,
      y,
    },
    end: {
      x: 550,
      y,
    },
    thickness: 1,
  });

  y -= 15;

  page.drawText(
    "Total",
    {
      x: 60,
      y,
      size: 12,
      font,
    },
  );

  page.drawText(
    `Rs. ${total}`,
    {
      x: 450,
      y,
      size: 12,
      font,
    },
  );

  y -= 25;

  page.drawRectangle({
    x: 50,
    y,
    width: 500,
    height:
      tableStartY - y + 20,
    borderWidth: 1,
    borderColor: rgb(
      0,
      0,
      0,
    ),
  });

  page.drawLine({
    start: {
      x: 400,
      y: tableStartY,
    },
    end: {
      x: 400,
      y,
    },
    thickness: 1,
  });

  y -= 20;

  if (
    country &&
    country.toLowerCase() !==
      "india"
  ) {
    drawLeft(
      "Note: Export of services – GST not applicable",
    );

    y -= 10;
  }

  drawLeft(
    `Payment ID: ${payment_id}`,
  );

  y -= 20;

  drawLeft(
    "Thank you for your business!",
  );

  const pdfBytes =
    await pdfDoc.save();

  return Buffer.from(pdfBytes);
}


export async function POST(
  req: Request,
) {
  try {
    const supabase = await getSupabaseServerClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user?.id) {
      return NextResponse.json(
        {
          success: false,
          message: "Please login to verify your payment.",
        },
        { status: 401 },
      );
    }

    const body = await req.json();

    const {
      razorpay_payment_id,
      razorpay_order_id,
      razorpay_signature,
    } = body;

    if (
      !razorpay_payment_id ||
      !razorpay_order_id ||
      !razorpay_signature
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Missing Razorpay payment verification data.",
        },
        { status: 400 },
      );
    }

    // Verify Razorpay payment signature.
    const secret =
      process.env.RAZORPAY_KEY_SECRET!;

    const generatedSignature =
      crypto
        .createHmac("sha256", secret)
        .update(
          `${razorpay_order_id}|${razorpay_payment_id}`,
        )
        .digest("hex");

    if (
      generatedSignature !==
      razorpay_signature
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid payment signature",
        },
        { status: 400 },
      );
    }

    // Prepare Razorpay API authentication.
    const razorpayKey =
      process.env.RAZORPAY_KEY_ID!;

    const razorpaySecret =
      process.env.RAZORPAY_KEY_SECRET!;

    const auth =
      Buffer.from(
        `${razorpayKey}:${razorpaySecret}`,
      ).toString("base64");

    // Verify Razorpay order.
    const orderRes = await fetch(
      `https://api.razorpay.com/v1/orders/${razorpay_order_id}`,
      {
        headers: {
          Authorization: `Basic ${auth}`,
        },
      },
    );

    const orderData = await orderRes.json();

    if (
      !orderRes.ok ||
      !orderData?.id
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Unable to verify Razorpay order.",
        },
        { status: 400 },
      );
    }

    const notes = orderData.notes || {};

        // The verified Razorpay order must belong to the logged-in user.
    if (
      !notes.user_id ||
      String(notes.user_id).trim() !== user.id
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "This payment order does not belong to your account.",
        },
        { status: 403 },
      );
    }

    const plan = normalizePlan(notes.plan);

    if (!plan) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Invalid plan attached to Razorpay order.",
        },
        { status: 400 },
      );
    }

    if (plan === "custom") {
      return NextResponse.json(
        {
          success: false,
          message:
            "Custom plans cannot be processed through Razorpay.",
        },
        { status: 400 },
      );
    }

    const billing =
      isOneTimePlan(plan)
        ? "monthly"
        : notes.billing === "yearly"
          ? "yearly"
          : "monthly";

    // Verify Razorpay payment is captured.
    const paymentRes = await fetch(
      `https://api.razorpay.com/v1/payments/${razorpay_payment_id}`,
      {
        headers: {
          Authorization: `Basic ${auth}`,
        },
      },
    );

    const paymentData = await paymentRes.json();

    if (
      !paymentRes.ok ||
      !paymentData ||
      paymentData.status !== "captured"
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Payment not captured",
        },
        { status: 400 },
      );
    }

    if (
      paymentData.order_id !==
      razorpay_order_id
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Payment order mismatch.",
        },
        { status: 400 },
      );
    }

    // Strictly verify the Razorpay order and captured payment.
    const verifiedBaseAmount = Number(notes.base_amount);
    const verifiedGstAmount = Number(notes.gst);
    const expectedTotal = Number(notes.total_amount);

    const paidAmountPaise = Number(paymentData.amount);
    const orderAmountPaise = Number(orderData.amount);

    const validAmounts =
      Number.isSafeInteger(verifiedBaseAmount) &&
      verifiedBaseAmount > 0 &&
      Number.isSafeInteger(verifiedGstAmount) &&
      verifiedGstAmount >= 0 &&
      Number.isSafeInteger(expectedTotal) &&
      expectedTotal === verifiedBaseAmount + verifiedGstAmount &&
      Number.isSafeInteger(paidAmountPaise) &&
      Number.isSafeInteger(orderAmountPaise) &&
      paidAmountPaise === expectedTotal * 100 &&
      orderAmountPaise === expectedTotal * 100;

    if (
      orderData.id !== razorpay_order_id ||
      orderData.currency !== "INR" ||
      paymentData.currency !== "INR" ||
      !validAmounts
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Payment amount or order verification failed.",
        },
        { status: 400 },
      );
    }

    const paidTotal = paidAmountPaise / 100;
    const commissionBaseAmountPaise = verifiedBaseAmount * 100;
    const commissionTotalAmountPaise = expectedTotal * 100;

    const user_id = notes.user_id;
    const email = notes.email;

    if (!user_id || !email) {
      return NextResponse.json(
        {
          success: false,
          message:
            "User information missing from Razorpay order.",
        },
        { status: 400 },
      );
    }

    // Atomically record payment, activate subscription,
    // and grant the initial subscription credits.
    const {
      data: activationRows,
      error: activationError,
    } = await supabaseAdmin.rpc(
      "activate_paid_subscription",
      {
        p_user_id: user_id,
        p_user_email: email,
        p_plan: plan,
        p_billing: billing,
        p_amount: paidTotal,
        p_razorpay_payment_id:
          razorpay_payment_id,
        p_razorpay_order_id:
          razorpay_order_id,
        p_business_name: String(notes.business_name || ""),
        p_gstin: String(notes.gstin || ""),
        p_sac_code: String(notes.sac_code || "997331"),
        p_country: String(notes.country || "India"),
        p_place_of_supply_state_code: String(
          notes.place_of_supply_state_code || "",
        ),
      },
    );

    if (activationError) {
      console.error(
        "Subscription activation failed:",
        activationError,
      );

      throw activationError;
    }

    const activation = activationRows?.[0];

    if (!activation) {
      throw new Error(
        "Subscription activation returned no result.",
      );
    }

    // Process affiliate commission after verified payment activation.
    // This RPC is idempotent, so duplicate payment callbacks are safe.
    const { data: commissionRows, error: commissionError } =
      await supabaseAdmin.rpc("process_affiliate_commission", {
        p_razorpay_payment_id: razorpay_payment_id,
        p_razorpay_order_id: razorpay_order_id,
        p_referred_user_id: user_id,
        p_plan: plan,
        p_billing: billing,
        p_base_amount_paise: commissionBaseAmountPaise,
        p_total_amount_paise: commissionTotalAmountPaise,
      });

    if (commissionError) {
      console.error(
        "Affiliate commission processing failed:",
        commissionError,
      );
      throw commissionError;
    }

    console.log(
      "Affiliate commission processing:",
      commissionRows?.[0]?.result || "no_result",
    );

    // Duplicate payment: do not activate or grant credits again.
    if (!activation.processed) {
      return NextResponse.json({
        success: true,
        message: "Payment already processed",
      });
    }

    const invoice_number =
      activation.invoice_number;

    if (!invoice_number) {
      throw new Error(
        "Invoice number missing from subscription activation.",
      );
    }

    // Prepare invoice information.
    const baseAmount =
      Number(notes.base_amount);

    const gstAmount =
      Number(notes.gst);

    const selectedCountry = String(notes.country || "India");
    const selectedGstin = String(notes.gstin || "");
    const selectedBusinessName = String(notes.business_name || "");
    const selectedSacCode = String(notes.sac_code || "997331");
    const selectedPlaceOfSupplyStateCode = String(
      notes.place_of_supply_state_code || "",
    );

    // Invoice generation and email are separate from
    // subscription activation. Their failure must not
    // report an activated payment as unsuccessful.
    try {
      const pdfBuffer =
        await generateInvoicePDF({
          email,
          plan: getPlanName(plan),
          billing,
          baseAmount,
          gst: gstAmount,
          total: paidTotal,
          payment_id: razorpay_payment_id,
          invoice_number,
          gstin: selectedGstin,
          business_name: selectedBusinessName,
          country: selectedCountry,
          sacCode: selectedSacCode,
          placeOfSupplyStateCode: selectedPlaceOfSupplyStateCode,
        });

      const resend =
        new Resend(
          process.env.RESEND_API_KEY,
        );

      const emailResult =
        await resend.emails.send({
          from:
            "AdCampin <invoice@adcampin.com>",
          to: email,
          subject:
            "Your AdCampin GST Invoice",
          html: `
            <h2>Payment Successful 🎉</h2>
            <p>Your AdCampin invoice is attached.</p>
            <p>Plan: ${getPlanName(plan)}</p>
            <p>Billing: ${billing}</p>
          `,
          attachments: [
            {
              filename:
                `invoice-${razorpay_payment_id}.pdf`,
              content: pdfBuffer,
            },
          ],
        });

      if (emailResult.error) {
        console.error(
          "Invoice email delivery failed:",
          emailResult.error,
        );
      }
    } catch (invoiceError) {
      console.error(
        "Invoice generation or email failed:",
        invoiceError,
      );
    }

    return NextResponse.json({
      success: true,
      invoice_number,
    });
  } catch (error) {
    console.error(
      "Payment API Error:",
      error,
    );

    return NextResponse.json(
      {
        success: false,
        message: "Payment processing failed.",
      },
      { status: 500 },
    );
  }
}