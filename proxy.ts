
import { createServerClient } from "@supabase/ssr";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { supabaseAdmin } from "@/lib/supabase-admin";
import {
  AFFILIATE_REFERRAL_COOKIE,
  AFFILIATE_REFERRAL_MAX_AGE,
  createAffiliateReferralToken,
} from "@/lib/affiliate-referral";

export async function proxy(request: NextRequest) {
  const host = request.headers.get("host") || "";
  const { pathname } = request.nextUrl;

  let response = NextResponse.next();

  /**
   * Affiliate referral capture.
   *
   * Only approved affiliate codes are accepted.
   * A valid new click replaces the previous referral cookie.
   * Ordinary visits and invalid codes never overwrite it.
   */
  const referralCode =
    host === "www.adcampin.com" ||
    host === "adcampin.com" ||
    host.startsWith("localhost:")
      ? request.nextUrl.searchParams.get("ref")
      : null;

  if (
    referralCode &&
    /^[A-Z0-9]{6,16}$/i.test(referralCode) &&
    process.env.AFFILIATE_REFERRAL_SECRET &&
    Buffer.byteLength(process.env.AFFILIATE_REFERRAL_SECRET, "utf8") >= 32
  ) {
    try {
      const normalizedCode = referralCode.toUpperCase();

      const { data: affiliate, error: affiliateError } =
        await supabaseAdmin
          .from("affiliates")
          .select("id")
          .eq("affiliate_code", normalizedCode)
          .eq("status", "approved")
          .maybeSingle();

      if (affiliateError) {
        throw affiliateError;
      }

      if (affiliate) {
        const clickedAt = Date.now();

        const { data: click, error: clickError } =
          await supabaseAdmin
            .from("affiliate_clicks")
            .insert({
              affiliate_id: affiliate.id,
              landing_path: pathname,
            })
            .select("id")
            .single();

        if (clickError) {
          throw clickError;
        }

        if (click) {
          const token = createAffiliateReferralToken({
            affiliateId: affiliate.id,
            clickId: click.id,
            clickedAt,
            expiresAt:
              clickedAt + AFFILIATE_REFERRAL_MAX_AGE * 1000,
          });

          response.cookies.set(
            AFFILIATE_REFERRAL_COOKIE,
            token,
            {
              httpOnly: true,
              secure: process.env.NODE_ENV === "production",
              sameSite: "lax",
              path: "/",
              maxAge: AFFILIATE_REFERRAL_MAX_AGE,
            }
          );
        }
      }
    } catch (error) {
      console.error("Affiliate referral capture failed:", error);
    }
  }

  /**
   * Authentication guard.
   *
   * Only authenticate requests that actually require
   * server-side authentication.
   */
  const requiresAuthentication =
    pathname.startsWith("/dashboard") || pathname === "/login";

  if (requiresAuthentication) {
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return request.cookies.getAll();
          },
          setAll(cookiesToSet, headers) {
            cookiesToSet.forEach(({ name, value }) => {
              request.cookies.set(name, value);
            });

            response = NextResponse.next({
              request: {
                headers: new Headers(request.headers),
              },
            });

            cookiesToSet.forEach(({ name, value, options }) => {
              response.cookies.set(name, value, options);
            });

            Object.entries(headers).forEach(([key, value]) => {
              response.headers.set(key, value);
            });
          },
        },
      }
    );

    const {
      data: { user },
    } = await supabase.auth.getUser();

    // Keep the configured administrator out of the customer application.
    if (user?.email) {
      const { data: adminSettings, error: adminSettingsError } =
        await supabaseAdmin
          .from("admin_settings")
          .select("admin_email")
          .eq("id", 1)
          .single();

      // Fail closed if administrator configuration cannot be verified.
      if (adminSettingsError || !adminSettings?.admin_email) {
        console.error(
          "Administrator configuration unavailable in proxy:",
          adminSettingsError
        );

        return new NextResponse(
          "Authentication configuration is temporarily unavailable. Please try again later.",
          { status: 503 }
        );
      }

      const isConfiguredAdmin =
        user.email.trim().toLowerCase() ===
        adminSettings.admin_email.trim().toLowerCase();

      if (
        isConfiguredAdmin &&
        (pathname.startsWith("/dashboard") || pathname === "/login")
      ) {
        const redirectResponse = NextResponse.redirect(
          new URL("/admin", request.url)
        );

        response.cookies.getAll().forEach((cookie) => {
          redirectResponse.cookies.set(cookie);
        });

        return redirectResponse;
      }
    }

    // Protect the entire dashboard.
    if (pathname.startsWith("/dashboard") && !user) {
      const redirectResponse = NextResponse.redirect(
        new URL("/login", request.url)
      );

      response.cookies.getAll().forEach((cookie) => {
        redirectResponse.cookies.set(cookie);
      });

      return redirectResponse;
    }

    // If already logged in, don't show the login page.
    if (pathname === "/login" && user) {
      const redirectResponse = NextResponse.redirect(
        new URL("/dashboard", request.url)
      );

      response.cookies.getAll().forEach((cookie) => {
        redirectResponse.cookies.set(cookie);
      });

      return redirectResponse;
    }
  }

  /**
   * LearnPlayLab subdomain.
   */
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/learnplaylab/") ||
    pathname.includes(".")
  ) {
    return response;
  }

  if (host === "learnplaylab.adcampin.com") {
    if (pathname !== "/") {
      return NextResponse.rewrite(
        new URL(`/learnplaylab${pathname}`, request.url)
      );
    }

    return NextResponse.rewrite(
      new URL("/learnplaylab", request.url)
    );
  }

  return response;
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};
