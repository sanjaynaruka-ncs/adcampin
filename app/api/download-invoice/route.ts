
export const runtime = "nodejs";

import { supabaseAdmin } from "@/lib/supabase-admin";
import { getSupabaseServerClient } from "@/lib/supabase-server";
import {
  PDFDocument,
  StandardFonts,
  rgb,
} from "pdf-lib";

export async function GET(req: Request) {
  try {
    // Authenticate the current user.
    const supabase = await getSupabaseServerClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return Response.json(
        { error: "Authentication required" },
        { status: 401 },
      );
    }

    const { searchParams } = new URL(req.url);
    const paymentId = searchParams.get("payment_id")?.trim();

    if (!paymentId) {
      return Response.json(
        { error: "Missing payment id" },
        { status: 400 },
      );
    }

    // Find the payment record, including stored invoice details.
    const { data, error } = await supabaseAdmin
      .from("payments")
      .select(
        "user_id, user_email, plan, billing, amount, razorpay_payment_id, razorpay_order_id, created_at, invoice_number, business_name, gstin, sac_code, country, place_of_supply_state_code",
      )
      .eq("razorpay_payment_id", paymentId)
      .maybeSingle();

    if (error || !data) {
      return Response.json(
        { error: "Invoice not found" },
        { status: 404 },
      );
    }

    // Verify payment ownership.
    const isOwner = data.user_id
      ? data.user_id === user.id
      : Boolean(
          user.email &&
          data.user_email &&
          data.user_email.toLowerCase() ===
            user.email.toLowerCase(),
        );

    if (!isOwner) {
      return Response.json(
        { error: "Invoice not found" },
        { status: 404 },
      );
    }

    if (
      !data.razorpay_order_id ||
      !data.invoice_number ||
      !data.created_at
    ) {
      return Response.json(
        {
          error:
            "Invoice details are incomplete. Please contact support.",
        },
        { status: 409 },
      );
    }

    // Retrieve the original Razorpay order.
    const razorpayKeyId = process.env.RAZORPAY_KEY_ID;
    const razorpayKeySecret = process.env.RAZORPAY_KEY_SECRET;

    if (!razorpayKeyId || !razorpayKeySecret) {
      throw new Error("Razorpay credentials are not configured.");
    }

    const authorization = Buffer.from(
      `${razorpayKeyId}:${razorpayKeySecret}`,
    ).toString("base64");

    const orderResponse = await fetch(
      `https://api.razorpay.com/v1/orders/${encodeURIComponent(
        data.razorpay_order_id,
      )}`,
      {
        method: "GET",
        headers: {
          Authorization: `Basic ${authorization}`,
        },
        cache: "no-store",
      },
    );

    if (!orderResponse.ok) {
      throw new Error(
        `Unable to retrieve Razorpay order: ${orderResponse.status}`,
      );
    }

    const order = await orderResponse.json();
    const notes = order.notes ?? {};

    // Validate the original checkout tax breakdown.
    const baseAmount = Number(notes.base_amount);
    const gstAmount = Number(notes.gst);
    const totalAmount = Number(notes.total_amount);
    const paidAmount = Number(data.amount);

    const amountsAreValid =
      Number.isSafeInteger(baseAmount) &&
      Number.isSafeInteger(gstAmount) &&
      Number.isSafeInteger(totalAmount) &&
      Number.isSafeInteger(paidAmount) &&
      baseAmount > 0 &&
      gstAmount >= 0 &&
      totalAmount === baseAmount + gstAmount &&
      totalAmount === paidAmount &&
      Number(order.amount) === totalAmount * 100 &&
      order.id === data.razorpay_order_id &&
      typeof notes.email === "string" &&
      notes.email.toLowerCase() ===
        data.user_email?.toLowerCase();

    if (!amountsAreValid) {
      return Response.json(
        {
          error:
            "The original invoice breakdown could not be verified. Please contact support.",
        },
        { status: 409 },
      );
    }

    // Prefer persisted invoice details, with Razorpay notes
    // as a fallback for older payment records.
    const businessName = String(
      data.business_name || notes.business_name || "",
    ).trim();

    const customerGstin = String(
      data.gstin || notes.gstin || "",
    ).trim().toUpperCase();

    const sacCode = String(
      data.sac_code || notes.sac_code || "997331",
    ).trim();

    const country = String(
      data.country || notes.country || "India",
    ).trim();

    const placeOfSupplyStateCode = String(
      data.place_of_supply_state_code ||
        notes.place_of_supply_state_code ||
        (/^\d{2}/.test(customerGstin)
          ? customerGstin.slice(0, 2)
          : ""),
    ).trim();

    const isIndia = country.toLowerCase() === "india";
    const isSameState = placeOfSupplyStateCode === "08";

    // Generate the invoice PDF.
    const pdfDoc = await PDFDocument.create();
    const page = pdfDoc.addPage([600, 800]);

    const font = await pdfDoc.embedFont(
      StandardFonts.Helvetica,
    );

    const boldFont = await pdfDoc.embedFont(
      StandardFonts.HelveticaBold,
    );

    page.drawRectangle({
      x: 40,
      y: 40,
      width: 520,
      height: 720,
      borderWidth: 1,
      borderColor: rgb(0, 0, 0),
    });

    const drawLeft = (
      value: string,
      y: number,
      size = 11,
      bold = false,
    ) => {
      page.drawText(value, {
        x: 60,
        y,
        size,
        font: bold ? boldFont : font,
      });
    };

    const drawRight = (
      value: string,
      y: number,
      size = 11,
      bold = false,
    ) => {
      const selectedFont = bold ? boldFont : font;
      const textWidth = selectedFont.widthOfTextAtSize(
        value,
        size,
      );

      page.drawText(value, {
        x: 540 - textWidth,
        y,
        size,
        font: selectedFont,
      });
    };

    const formatAmount = (amount: number) =>
      amount.toLocaleString("en-IN");

    const paymentDate = new Date(
      data.created_at,
    ).toLocaleDateString("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "2-digit",
      month: "long",
      year: "numeric",
    });

    const planName = String(data.plan || "")
      .trim()
      .replace(/\b\w/g, (character) =>
        character.toUpperCase(),
      );

    const billingName = String(data.billing || "")
      .trim()
      .replace(/\b\w/g, (character) =>
        character.toUpperCase(),
      );

    // Invoice header.
    drawLeft("TAX INVOICE", 720, 22, true);
    drawLeft("AdCampin", 680, 16, true);

    drawLeft(`Invoice No: ${data.invoice_number}`, 640);
    drawLeft(`Date: ${paymentDate}`, 620);

    // Seller details.
    drawLeft("Seller:", 575, 12, true);
    drawLeft("AdCampin", 555);
    drawLeft("GSTIN: 08ADDPN1868R2ZR", 537);
    drawLeft("G-2, A50A, Royal Kardhani -II,", 519);
    drawLeft("Kardhani, Kalwar Road,", 501);
    drawLeft("Jhotwara, Jaipur - 302012", 483);
    drawLeft("Rajasthan, India", 465);

    // Customer details.
    drawLeft("Customer:", 425, 12, true);

    let customerY = 405;

    if (businessName) {
      drawLeft(businessName, customerY);
      customerY -= 18;
    }

    if (customerGstin) {
      drawLeft(`GSTIN: ${customerGstin}`, customerY);
      customerY -= 18;
    }

    drawLeft(`Email: ${data.user_email || ""}`, customerY);
    customerY -= 18;

    drawLeft(`SAC Code: ${sacCode}`, customerY);
    customerY -= 18;

    if (isIndia && placeOfSupplyStateCode) {
      drawLeft(
        `Place of Supply (State Code): ${placeOfSupplyStateCode}`,
        customerY,
      );
      customerY -= 18;
    }

    page.drawLine({
      start: { x: 60, y: 330 },
      end: { x: 540, y: 330 },
      thickness: 1,
      color: rgb(0.65, 0.65, 0.65),
    });

    // Plan and amount details.
    drawLeft("Description", 305, 11, true);
    drawRight("Amount (INR)", 305, 11, true);

    drawLeft(
      `AdCampin ${planName} Plan (${billingName})`,
      275,
    );

    drawRight(
      `Rs. ${formatAmount(baseAmount)}`,
      275,
    );

    drawLeft("Subtotal", 240);
    drawRight(
      `Rs. ${formatAmount(baseAmount)}`,
      240,
    );

    // GST breakdown.
    let taxY = 210;

    if (isIndia && isSameState) {
      const cgst = Math.round(gstAmount / 2);
      const sgst = gstAmount - cgst;

      drawLeft("CGST (9%)", taxY);
      drawRight(`Rs. ${formatAmount(cgst)}`, taxY);

      taxY -= 22;

      drawLeft("SGST (9%)", taxY);
      drawRight(`Rs. ${formatAmount(sgst)}`, taxY);

      taxY -= 22;
    } else if (isIndia) {
      drawLeft("IGST (18%)", taxY);
      drawRight(
        `Rs. ${formatAmount(gstAmount)}`,
        taxY,
      );

      taxY -= 22;
    } else {
      drawLeft("Export of Services (0% GST)", taxY);
      drawRight("Rs. 0", taxY);

      taxY -= 22;
    }

    page.drawLine({
      start: { x: 60, y: taxY },
      end: { x: 540, y: taxY },
      thickness: 1,
      color: rgb(0.65, 0.65, 0.65),
    });

    const totalY = taxY - 28;

    drawLeft("Total Paid", totalY, 13, true);
    drawRight(
      `Rs. ${formatAmount(totalAmount)}`,
      totalY,
      13,
      true,
    );

    drawLeft(
      `Payment ID: ${data.razorpay_payment_id}`,
      totalY - 55,
      9,
    );

    drawLeft(
      "Thank you for your business!",
      75,
      12,
      true,
    );

    const pdfBytes = await pdfDoc.save();

    const safeInvoiceNumber = String(
      data.invoice_number,
    ).replace(/[^a-zA-Z0-9_-]/g, "-");

    return new Response(new Uint8Array(pdfBytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition":
          `attachment; filename=invoice-${safeInvoiceNumber}.pdf`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("Invoice Download Error:", error);

    return Response.json(
      { error: "Failed to generate invoice" },
      { status: 500 },
    );
  }
}
