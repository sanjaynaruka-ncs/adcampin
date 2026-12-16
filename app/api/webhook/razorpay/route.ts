import { NextResponse } from "next/server";
import crypto from "crypto";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { Resend } from "resend";
import {
  getPlanName,
  type PlanKey,
} from "@/lib/pricing";

export const runtime = "nodejs";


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
  country: string;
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

  let y = 730;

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

  drawLeft(
    "TAX INVOICE",
    18,
  );

  drawRight(
    `Invoice No: ${invoice_number}`,
  );

  y -= 18;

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

  if (
    country.toLowerCase() === "india" &&
    placeOfSupplyStateCode
  ) {
    drawLeft(
      `Place of Supply (State Code): ${placeOfSupplyStateCode}`,
    );
  }

  y -= 15;

  drawLeft(
    `AdCampin ${plan} Plan (${billing})`,
  );

  y -= 10;

  drawRight(
    `Subtotal: Rs. ${baseAmount}`,
  );

  y -= 18;

  if (country.toLowerCase() === "india") {
    const isSameState = placeOfSupplyStateCode === "08";

    if (isSameState) {
      const cgst = Math.round(gst / 2);
      const sgst = gst - cgst;

      drawRight(`CGST (9%): Rs. ${cgst}`);

      y -= 18;

      drawRight(`SGST (9%): Rs. ${sgst}`);

      y -= 18;
    } else {
      drawRight(`IGST (18%): Rs. ${gst}`);

      y -= 18;
    }
  } else {
    drawRight("GST: Rs. 0");

    y -= 18;
  }

  drawRight(
    `Total: Rs. ${total}`,
    14,
  );

  y -= 25;

  drawLeft(
    `Payment ID: ${payment_id}`,
  );

  y -= 20;

  if (
    country.toLowerCase() !==
    "india"
  ) {
    drawLeft(
      "Export of Services – GST not applicable under LUT",
      10,
    );

    y -= 10;
  }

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
    const body = await req.text();

    console.log("Razorpay webhook received");

    const signature = req.headers.get(
      "x-razorpay-signature",
    );

    const secret =
      process.env.RAZORPAY_WEBHOOK_SECRET;

    if (!signature || !secret) {
      return NextResponse.json(
        { success: false },
        { status: 400 },
      );
    }

    const expectedSignature = crypto
      .createHmac("sha256", secret)
      .update(body)
      .digest("hex");

    const expectedBuffer = Buffer.from(
      expectedSignature,
      "hex",
    );

    const signatureBuffer = Buffer.from(
      signature,
      "hex",
    );

    if (
      expectedBuffer.length !== signatureBuffer.length ||
      !crypto.timingSafeEqual(
        expectedBuffer,
        signatureBuffer,
      )
    ) {
      console.log(
        "Invalid Razorpay webhook signature",
      );

      return NextResponse.json(
        { success: false },
        { status: 400 },
      );
    }

    const event = JSON.parse(body);


    // Handle lost Razorpay disputes separately from subscription payments.
    if (event.event === "payment.dispute.lost") {
      const dispute = event.payload?.dispute?.entity;
      const disputePayment = event.payload?.payment?.entity;

      const disputeId = dispute?.id;
      const disputePaymentId = dispute?.payment_id;
      const amountDeducted = Number(dispute?.amount_deducted);

      const validChargeback =
        typeof disputeId === "string" &&
        disputeId.trim().length > 0 &&
        typeof disputePaymentId === "string" &&
        disputePaymentId.trim().length > 0 &&
        disputePayment?.id === disputePaymentId &&
        dispute?.status === "lost" &&
        dispute?.currency === "INR" &&
        disputePayment?.currency === "INR" &&
        Number.isSafeInteger(amountDeducted) &&
        amountDeducted > 0;

      if (!validChargeback) {
        console.error("Invalid Razorpay lost-dispute payload:", {
          disputeId,
          disputePaymentId,
          disputeStatus: dispute?.status,
        });

        return NextResponse.json(
          {
            success: false,
            message: "Invalid lost-dispute payload.",
          },
          { status: 400 },
        );
      }

      const { data: reversalRows, error: reversalError } =
        await supabaseAdmin.rpc(
          "reverse_affiliate_commission_for_chargeback",
          {
            p_razorpay_payment_id: disputePaymentId,
            p_chargeback_id: disputeId,
            p_source_amount_paise: amountDeducted,
            p_reason: `Razorpay chargeback lost: ${
              dispute.reason_code || "unspecified reason"
            }`,
          },
        );

      if (reversalError) {
        console.error(
          "Affiliate chargeback reversal failed:",
          reversalError,
        );
        throw reversalError;
      }

      const reversalResult = reversalRows?.[0]?.result || "no_result";

      console.log("Affiliate chargeback processing:", {
        disputeId,
        disputePaymentId,
        amountDeducted,
        result: reversalResult,
      });

      return NextResponse.json({
        success: true,
        chargeback: true,
        result: reversalResult,
      });
    }

    if (
      event.event !== "payment.captured" &&
      event.event !== "order.paid"
    ) {
      return NextResponse.json({
        success: true,
        ignored: true,
      });
    }

    const payment =
      event.payload?.payment?.entity;

    const order =
      event.payload?.order?.entity;

    const paymentId = payment?.id;

    const orderId =
      payment?.order_id || order?.id;

    if (!paymentId || !orderId) {
      return NextResponse.json(
        {
          success: false,
          message: "Missing payment or order ID",
        },
        { status: 400 },
      );
    }

    const paymentNotes = payment?.notes || {};

    const notes =
      Object.keys(paymentNotes).length > 0
        ? paymentNotes
        : order?.notes || {};

    const email = String(
      notes.email ||
      payment?.email ||
      "",
    ).trim();

    const user_id = String(
      notes.user_id || "",
    ).trim();

    const plan = normalizePlan(
      notes.plan,
    );

    if (!plan) {
      console.error(
        "Invalid plan in Razorpay webhook:",
        notes.plan,
      );

      return NextResponse.json(
        { success: false },
        { status: 400 },
      );
    }

    if (plan === "custom") {
      return NextResponse.json({
        success: true,
        ignored: true,
      });
    }

    if (!user_id || !email) {
      console.error(
        "Missing user ID or email in Razorpay webhook",
        {
          paymentId,
          user_id,
          email,
        },
      );

      return NextResponse.json(
        {
          success: false,
          message: "Missing user information",
        },
        { status: 400 },
      );
    }

    const billing = notes.billing;

    if (billing !== "monthly" && billing !== "yearly") {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid billing cycle in Razorpay webhook.",
        },
        { status: 400 },
      );
    }

    const country = String(notes.country || "India");

    // Strictly verify the captured payment against Razorpay notes.
    const verifiedBaseAmount = Number(notes.base_amount);
    const verifiedGstAmount = Number(notes.gst);
    const expectedTotal = Number(notes.total_amount);

    const paidAmountPaise = Number(payment?.amount);
    const orderAmountPaise =
      order?.amount === undefined ? null : Number(order.amount);

    const validAmounts =
      Number.isSafeInteger(verifiedBaseAmount) &&
      verifiedBaseAmount > 0 &&
      Number.isSafeInteger(verifiedGstAmount) &&
      verifiedGstAmount >= 0 &&
      Number.isSafeInteger(expectedTotal) &&
      expectedTotal === verifiedBaseAmount + verifiedGstAmount &&
      Number.isSafeInteger(paidAmountPaise) &&
      paidAmountPaise > 0 &&
      paidAmountPaise === expectedTotal * 100 &&
      (
        orderAmountPaise === null ||
        (
          Number.isSafeInteger(orderAmountPaise) &&
          orderAmountPaise === expectedTotal * 100
        )
      );

    if (
      payment?.status !== "captured" ||
      payment?.currency !== "INR" ||
      (order?.id && order.id !== orderId) ||
      !validAmounts
    ) {
      console.error("Razorpay webhook payment verification failed.", {
        paymentId,
        orderId,
      });

      return NextResponse.json(
        {
          success: false,
          message: "Payment amount or order verification failed.",
        },
        { status: 400 },
      );
    }

    const amount = paidAmountPaise / 100;
    const commissionBaseAmountPaise = verifiedBaseAmount * 100;
    const commissionTotalAmountPaise = expectedTotal * 100;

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
        p_amount: amount,
        p_razorpay_payment_id: paymentId,
        p_razorpay_order_id: orderId,
        p_business_name: String(notes.business_name || ""),
        p_gstin: String(notes.gstin || ""),
        p_sac_code: String(notes.sac_code || "997331"),
        p_country: country,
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
        "Subscription activation returned no result",
      );
    }

    const invoice_number =
      activation.invoice_number;

    if (!invoice_number) {
      throw new Error(
        "Subscription activation returned no invoice number",
      );
    }

    // Process affiliate commission after verified payment activation.
    // This RPC is idempotent, so duplicate webhook deliveries are safe.
    const { data: commissionRows, error: commissionError } =
      await supabaseAdmin.rpc("process_affiliate_commission", {
        p_razorpay_payment_id: paymentId,
        p_razorpay_order_id: orderId,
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

    if (!activation.processed) {
      console.log(
        "Duplicate Razorpay webhook ignored:",
        paymentId,
      );

      return NextResponse.json({
        success: true,
        duplicate: true,
        invoice_number,
      });
    }

    console.log(
      "Subscription activated:",
      {
        paymentId,
        plan,
        billing,
        invoice_number,
      },
    );

    const baseAmount =
      Number(notes.base_amount) ||
      (
        country.toLowerCase() === "india"
          ? Math.round(amount / 1.18)
          : amount
      );

    const gst =
      Number(notes.gst) ||
      (
        country.toLowerCase() === "india"
          ? amount - baseAmount
          : 0
      );

    const total = amount;

    if (email) {
      try {
        const pdfBuffer =
          await generateInvoicePDF({
            email,
            plan: getPlanName(plan),
            billing,
            baseAmount,
            gst,
            total,
            payment_id: paymentId,
            invoice_number,
            gstin: notes.gstin || undefined,
            business_name:
              notes.business_name || undefined,
            country,
            sacCode: String(notes.sac_code || "997331"),
            placeOfSupplyStateCode: String(
              notes.place_of_supply_state_code || "",
            ),
          });

        console.log(
          "Invoice generated:",
          invoice_number,
        );

        const resend = new Resend(
          process.env.RESEND_API_KEY,
        );

        const emailResult =
          await resend.emails.send({
            from:
              "AdCampin <invoice@adcampin.com>",
            to: email,
            subject:
              "Your AdCampin Invoice",
            html: `
              <h2>Payment Successful 🎉</h2>
              <p>Your AdCampin invoice is attached.</p>
              <p>Plan: ${getPlanName(plan)}</p>
              <p>Billing: ${billing}</p>
            `,
            attachments: [
              {
                filename:
                  `invoice-${invoice_number}.pdf`,
                content: pdfBuffer,
              },
            ],
          });

        if (emailResult.error) {
          console.error(
            "Invoice email delivery failed:",
            emailResult.error,
          );
        } else {
          console.log(
            "Invoice email sent to:",
            email,
          );
        }
      } catch (emailError) {
        console.error(
          "Invoice generation or email failed:",
          emailError,
        );
      }
    }

    return NextResponse.json({
      success: true,
      invoice_number,
    });
  } catch (error) {
    console.error(
      "Razorpay webhook error:",
      error,
    );

    return NextResponse.json(
      { success: false },
      { status: 500 },
    );
  }
}