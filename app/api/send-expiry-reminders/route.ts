
import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { Resend } from "resend";

async function handleExpiryReminders(req: Request) {
  try {
    const cronSecret = process.env.CRON_SECRET;
    const authorization = req.headers.get("authorization");

    if (!cronSecret || authorization !== `Bearer ${cronSecret}`) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 },
      );
    }

    if (!process.env.RESEND_API_KEY) {
      throw new Error("RESEND_API_KEY is not configured");
    }

    const resend = new Resend(process.env.RESEND_API_KEY);

    const now = new Date();
    const nowIso = now.toISOString();
    const threeDaysLater = new Date(
      now.getTime() + 3 * 24 * 60 * 60 * 1000,
    ).toISOString();

    const staleClaimBefore = new Date(
      now.getTime() - 15 * 60 * 1000,
    ).toISOString();

    const { data: users, error: fetchError } = await supabaseAdmin
      .from("profiles")
      .select(
        "id, plan, plan_expires_at, expiry_reminder_sent_at, expiry_reminder_claimed_at",
      )
      .eq("subscription_status", "active")
      .in("plan", ["starter", "growth", "pro"])
      .gte("plan_expires_at", nowIso)
      .lte("plan_expires_at", threeDaysLater)
      .is("expiry_reminder_sent_at", null);

    if (fetchError) {
      throw fetchError;
    }

    if (!users || users.length === 0) {
      return NextResponse.json({
        success: true,
        message: "No subscriptions expiring soon",
        sent: 0,
        failed: 0,
        skipped: 0,
      });
    }

    // Fetch all Auth users, including users beyond the first page.
    const authUsers: Array<{ id: string; email?: string }> = [];
    let page = 1;
    const perPage = 1000;

    while (true) {
      const { data, error } = await supabaseAdmin.auth.admin.listUsers({
        page,
        perPage,
      });

      if (error) {
        throw error;
      }

      authUsers.push(...data.users);

      if (data.users.length < perPage) {
        break;
      }

      page += 1;
    }

    const emailByUserId = new Map(
      authUsers.map((user) => [user.id, user.email]),
    );

    let sent = 0;
    let failed = 0;
    let skipped = 0;

    for (const user of users) {
      const claimTime = new Date().toISOString();

      // Atomically claim the reminder.
      // A claim older than 15 minutes can be retried.
      const { data: claimedUser, error: claimError } = await supabaseAdmin
        .from("profiles")
        .update({
          expiry_reminder_claimed_at: claimTime,
        })
        .eq("id", user.id)
        .is("expiry_reminder_sent_at", null)
        .or(
          `expiry_reminder_claimed_at.is.null,expiry_reminder_claimed_at.lt.${staleClaimBefore}`,
        )
        .select("id")
        .maybeSingle();

      if (claimError) {
        console.error("Reminder claim error:", user.id, claimError);
        failed += 1;
        continue;
      }

      if (!claimedUser) {
        skipped += 1;
        continue;
      }

      const releaseClaim = async () => {
        const { error } = await supabaseAdmin
          .from("profiles")
          .update({
            expiry_reminder_claimed_at: null,
          })
          .eq("id", user.id)
          .eq("expiry_reminder_claimed_at", claimTime)
          .is("expiry_reminder_sent_at", null);

        if (error) {
          console.error("Could not release reminder claim:", user.id, error);
        }
      };

      try {
        const email = emailByUserId.get(user.id);

        if (!email) {
          await releaseClaim();
          skipped += 1;
          continue;
        }

        const expiryDate = new Intl.DateTimeFormat("en-IN", {
          day: "numeric",
          month: "long",
          year: "numeric",
          timeZone: "Asia/Kolkata",
        }).format(new Date(user.plan_expires_at));

        const { error: emailError } = await resend.emails.send({
          from: "AdCampin <support@adcampin.com>",
          to: email,
          subject: "Your AdCampin plan is expiring soon ⏳",
          html: `
            <h2>Your plan expires soon</h2>
            <p>Your <strong>${user.plan}</strong> plan will expire on
            <strong>${expiryDate}</strong>.</p>

            <p>Don't lose access to premium features.</p>

            <a href="https://www.adcampin.com/pricing"
              style="background:#2563eb;color:white;padding:10px 20px;border-radius:6px;text-decoration:none;">
              Upgrade Now
            </a>

            <p style="margin-top:20px;font-size:12px;color:#888;">
              — AdCampin Team
            </p>
          `,
        });

        if (emailError) {
          throw emailError;
        }

        // Mark as sent only after Resend reports success.
        const { error: updateError } = await supabaseAdmin
          .from("profiles")
          .update({
            expiry_reminder_sent_at: new Date().toISOString(),
            expiry_reminder_claimed_at: null,
          })
          .eq("id", user.id)
          .eq("expiry_reminder_claimed_at", claimTime)
          .is("expiry_reminder_sent_at", null);

        if (updateError) {
          throw updateError;
        }

        sent += 1;
      } catch (emailError) {
        console.error("Reminder email failed:", user.id, emailError);
        await releaseClaim();
        failed += 1;
      }
    }

    return NextResponse.json({
      success: true,
      processed: users.length,
      sent,
      failed,
      skipped,
    });
  } catch (error) {
    console.error("Expiry reminder error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to process expiry reminders" },
      { status: 500 },
    );
  }
}

export async function GET(req: Request) {
  return handleExpiryReminders(req);
}

export async function POST(req: Request) {
  return handleExpiryReminders(req);
}
