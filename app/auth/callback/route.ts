
import { NextResponse } from "next/server";
import { cookies } from "next/headers";

import { getSupabaseServerClient } from "../../../lib/supabase-server";
import { supabaseAdmin } from "../../../lib/supabase-admin";

import {
  AFFILIATE_REFERRAL_COOKIE,
  verifyAffiliateReferralToken,
} from "../../../lib/affiliate-referral";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);

  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/dashboard";

  if (!code) {
    return NextResponse.redirect(
      new URL(
        `/login?error=${encodeURIComponent(
          "Google authentication did not return an authorization code."
        )}`,
        origin
      )
    );
  }

  const supabase = await getSupabaseServerClient();

  const { error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    console.error("Supabase OAuth callback error:", error);
    return NextResponse.redirect(
      new URL(
        `/login?error=${encodeURIComponent(error.message)}`,
        origin
      )
    );
  }

  // The configured administrator must never enter the customer login flow.
  const {
    data: { user: authenticatedUser },
    error: authenticatedUserError,
  } = await supabase.auth.getUser();

  if (authenticatedUserError || !authenticatedUser) {
    await supabase.auth.signOut();
    return NextResponse.redirect(
      new URL("/login?error=Unable%20to%20verify%20your%20account.", origin)
    );
  }

  const { data: adminSettings, error: adminSettingsError } =
    await supabaseAdmin
      .from("admin_settings")
      .select("admin_email")
      .eq("id", 1)
      .single();

  if (adminSettingsError || !adminSettings) {
    console.error("Unable to verify administrator configuration:", adminSettingsError);
    await supabase.auth.signOut();
    return NextResponse.redirect(
      new URL("/login?error=Account%20verification%20is%20temporarily%20unavailable.", origin)
    );
  }

  const isConfiguredAdmin =
    authenticatedUser.email?.trim().toLowerCase() ===
    adminSettings.admin_email?.trim().toLowerCase();

  if (isConfiguredAdmin) {
    await supabase.auth.signOut();
    return NextResponse.redirect(
      new URL(
        `/admin/login?error=${encodeURIComponent(
          "Please use the administrator login."
        )}`,
        origin
      )
    );
  }

  /**
   * Affiliate attribution.
   *
   * Only genuinely new Google accounts can be attributed.
   * Existing users logging in are never assigned a referral.
   */
  try {
    const cookieStore = await cookies();

    const referralCookie = cookieStore.get(
      AFFILIATE_REFERRAL_COOKIE
    )?.value;

    if (referralCookie) {
      const referral = verifyAffiliateReferralToken(referralCookie);

      if (referral) {
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();

        if (userError) {
          throw userError;
        }

        if (user?.created_at) {
          const accountCreatedAt = new Date(
            user.created_at
          ).getTime();

          const isNewAccount =
            Number.isFinite(accountCreatedAt) &&
            accountCreatedAt >= referral.clickedAt - 5 * 60 * 1000 &&
            accountCreatedAt <= Date.now() + 60_000;

          if (isNewAccount) {
            const { data: existingReferral, error: existingError } =
              await supabaseAdmin
                .from("affiliate_referrals")
                .select("id")
                .eq("referred_user_id", user.id)
                .maybeSingle();

            if (existingError) {
              throw existingError;
            }

            if (!existingReferral) {
              const { data: affiliate, error: affiliateError } =
                await supabaseAdmin
                  .from("affiliates")
                  .select("id")
                  .eq("id", referral.affiliateId)
                  .eq("status", "approved")
                  .maybeSingle();

              if (affiliateError) {
                throw affiliateError;
              }

              if (affiliate) {
                const { data: click, error: clickError } =
                  await supabaseAdmin
                    .from("affiliate_clicks")
                    .select("id")
                    .eq("id", referral.clickId)
                    .eq("affiliate_id", referral.affiliateId)
                    .maybeSingle();

                if (clickError) {
                  throw clickError;
                }

                if (click) {
                  const { error: insertError } =
                    await supabaseAdmin
                      .from("affiliate_referrals")
                      .insert({
                        affiliate_id: referral.affiliateId,
                        referred_user_id: user.id,
                        click_id: referral.clickId,
                        referred_at: new Date().toISOString(),
                      });

                  if (insertError) {
                    throw insertError;
                  }

                  // Attribution saved successfully.
                  cookieStore.set(
                    AFFILIATE_REFERRAL_COOKIE,
                    "",
                    {
                      httpOnly: true,
                      secure: process.env.NODE_ENV === "production",
                      sameSite: "lax",
                      path: "/",
                      maxAge: 0,
                    }
                  );
                }
              }
            } else {
              // This account already has an attribution.
              cookieStore.set(
                AFFILIATE_REFERRAL_COOKIE,
                "",
                {
                  httpOnly: true,
                  secure: process.env.NODE_ENV === "production",
                  sameSite: "lax",
                  path: "/",
                  maxAge: 0,
                }
              );
            }
          }
        }
      }
    }
  } catch (affiliateError) {
    // Affiliate failures must never prevent successful authentication.
    console.error(
      "Affiliate referral attribution failed:",
      affiliateError
    );
  } finally {
    // Clear the referral cookie after an authenticated callback.
    const cookieStore = await cookies();
    cookieStore.set(AFFILIATE_REFERRAL_COOKIE, "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 0,
    });
  }

  /**
   * Preserve the existing safe redirect behavior.
   */
  const requestedNext = new URL(next, origin);

  const safeNext =
    next.startsWith("/") && requestedNext.origin === origin
      ? `${requestedNext.pathname}${requestedNext.search}${requestedNext.hash}`
      : "/dashboard";

  return NextResponse.redirect(new URL(safeNext, origin));
}
