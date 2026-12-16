"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

import Navbar from "../components/navbar";
import Turnstile from "../components/Turnstile";
import { supabaseBrowser } from "../../lib/supabase-browser";

/**
 * Main login form.
 *
 * Kept separate from LoginPage so useSearchParams() remains inside
 * the required Suspense boundary.
 */
function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const requestedNext = searchParams.get("next");
  const redirectPath =
    requestedNext && requestedNext.startsWith("/") && !requestedNext.startsWith("//")
      ? requestedNext
      : "/dashboard";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaError, setCaptchaError] = useState(false);

  /**
   * Read authentication errors returned to /login and prevent
   * authenticated users from remaining on the login page.
   */
  useEffect(() => {
    const error = searchParams.get("error");

    if (error) {
      setMessage(error);
    }

    async function checkSession() {
      const { data } = await supabaseBrowser.auth.getUser();

      if (data.user) {
        router.replace(redirectPath);
      }
    }

    checkSession();
  }, [router, searchParams, redirectPath]);

  /**
   * Email/password authentication.
   *
   * Existing behavior is preserved:
   * - Validate email
   * - Validate password
   * - Authenticate through Supabase
   * - Redirect to dashboard
   */
  async function handleLogin() {
    setMessage("");

    if (!email.trim()) {
      setMessage("Please enter your email address.");
      return;
    }

    if (!password) {
      setMessage("Please enter your password.");
      return;
    }

    if (!captchaToken) {
      setMessage("Please complete the CAPTCHA verification.");
      return;
    }

    setLoading(true);

    try {
      const { error } = await supabaseBrowser.auth.signInWithPassword({
        email: email.trim(),
        password,
        options: {
          captchaToken,
        },
      });

      if (error) {
        setMessage(error.message);
        return;
      }

      router.push(redirectPath);
      router.refresh();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to sign in. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  /**
   * Google OAuth authentication.
   *
   * Supabase handles the Google authorization flow and returns
   * to the application's SSR authentication callback.
   *
   * The callback then redirects the authenticated user to /dashboard.
   */
  async function handleGoogleLogin() {
    setMessage("");
    setGoogleLoading(true);

    try {
      const { error } = await supabaseBrowser.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(redirectPath)}`,
        },
      });

      if (error) {
        setMessage(error.message);
        setGoogleLoading(false);
      }
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to continue with Google."
      );

      setGoogleLoading(false);
    }
  }

  return (
    <>
      <Navbar />

      <main className="min-h-[calc(100vh-72px)] bg-white text-slate-950 transition-colors dark:bg-[#080b12] dark:text-white">
        <div className="mx-auto flex min-h-[calc(100vh-72px)] max-w-md items-center px-6 py-16">
          <div className="w-full">
            <div className="mb-8 text-center">
              <h1 className="text-4xl font-bold tracking-tight">
                Welcome back
              </h1>

              <p className="mt-3 text-slate-600 dark:text-slate-400">
                Sign in to your AdCampin account.
              </p>
            </div>

            {/*
             * Authentication card.
             *
             * The card follows the existing AdCampin light/dark visual
             * system while keeping enough separation from the page itself.
             */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-7 shadow-sm transition-colors dark:border-white/10 dark:bg-[#10151f]">
              {/*
               * Google Sign-In
               *
               * IMPORTANT THEME FIX:
               *
               * The Google button intentionally uses the SAME primary
               * button treatment as the normal Sign In button.
               *
               * Light theme:
               * - AdCampin dark primary background
               * - White text
               *
               * Dark theme:
               * - AdCampin white primary background
               * - Dark text
               *
               * The Google G remains multicolor so users can immediately
               * recognize the Google authentication provider.
               *
               * This prevents the Google button from appearing as a separate
               * white/gray component in light mode or a separate dark-gray
               * component in dark mode.
               */}
              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={googleLoading || loading}
                aria-label="Continue with Google"
                className="flex min-h-12 w-full items-center justify-center gap-3 rounded-lg bg-slate-950 px-4 py-3 font-semibold text-white shadow-sm transition hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-300 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-200 dark:focus:ring-white/20"
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                  className="shrink-0"
                >
                  <path
                    fill="#4285F4"
                    d="M21.35 12.23c0-.79-.07-1.55-.23-2.27H12v4.3h5.23a4.47 4.47 0 0 1-1.94 2.93v2.43h3.14c1.84-1.69 2.92-4.18 2.92-7.39Z"
                  />

                  <path
                    fill="#34A853"
                    d="M12 21.5c2.63 0 4.84-.87 6.45-2.36l-3.14-2.43c-.87.58-1.98.92-3.31.92-2.54 0-4.69-1.72-5.46-4.03H3.3v2.51A9.75 9.75 0 0 0 12 21.5Z"
                  />

                  <path
                    fill="#FBBC05"
                    d="M6.54 13.6a5.86 5.86 0 0 1 0-3.2V7.89H3.3a9.75 9.75 0 0 0 0 8.22l3.24-2.51Z"
                  />

                  <path
                    fill="#EA4335"
                    d="M12 6.38c1.43 0 2.72.49 3.73 1.45l2.8-2.8C16.84 3.45 14.63 2.5 12 2.5a9.75 9.75 0 0 0-8.7 5.39l3.24 2.51C7.31 8.1 9.46 6.38 12 6.38Z"
                  />
                </svg>

                <span>
                  {googleLoading ? "Connecting..." : "Continue with Google"}
                </span>
              </button>

              {/* Divider between Google OAuth and email/password login. */}
              <div className="my-6 flex items-center gap-4">
                <div className="h-px flex-1 bg-slate-200 dark:bg-white/10" />

                <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
                  or
                </span>

                <div className="h-px flex-1 bg-slate-200 dark:bg-white/10" />
              </div>

              <div className="space-y-5">
                {/* Email */}
                <div>
                  <label
                    htmlFor="email"
                    className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
                  >
                    Email
                  </label>

                  <input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    autoComplete="email"
                    className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-slate-500 focus:ring-2 focus:ring-slate-200 dark:border-white/10 dark:bg-[#0b0f18] dark:text-white dark:placeholder:text-slate-500 dark:focus:border-white/30 dark:focus:ring-white/10"
                  />
                </div>

                {/* Password */}
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <label
                      htmlFor="password"
                      className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                    >
                      Password
                    </label>

                    <Link
                      href="/forgot-password"
                      className="text-sm text-slate-600 transition hover:text-slate-950 dark:text-slate-400 dark:hover:text-white"
                    >
                      Forgot password?
                    </Link>
                  </div>

                  <input
                    id="password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        handleLogin();
                      }
                    }}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-slate-500 focus:ring-2 focus:ring-slate-200 dark:border-white/10 dark:bg-[#0b0f18] dark:text-white dark:placeholder:text-slate-500 dark:focus:border-white/30 dark:focus:ring-white/10"
                  />
                </div>

                {/* Authentication error / status message */}
                {message && (
                  <div
                    role="alert"
                    className="rounded-lg border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:text-red-400"
                  >
                    {message}
                  </div>
                )}

                <Turnstile
                    onVerify={(token) => {
                      setCaptchaToken(token);
                      setCaptchaError(false);
                    }}
                    onError={() => {
                      setCaptchaToken("");
                      setCaptchaError(true);
                    }}
                  />

                  {captchaError && (
                    <p className="text-sm text-red-600">
                      CAPTCHA verification failed. Please try again.
                    </p>
                  )}

                {/* Email/password login */}
                <button
                  type="button"
                  onClick={handleLogin}
                  disabled={loading || googleLoading}
                  className="w-full rounded-lg bg-slate-950 px-4 py-3 font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-200"
                >
                  {loading ? "Signing in..." : "Sign In"}
                </button>
              </div>

              {/* Signup link */}
              <p className="mt-7 text-center text-sm text-slate-600 dark:text-slate-400">
                Don&apos;t have an account?{" "}
                <Link
                  href="/signup"
                  className="font-semibold text-slate-950 hover:underline dark:text-white"
                >
                  Get Started
                </Link>
              </p>
            </div>
          </div>
        </div>
      </main>
    </>
  );
}

/**
 * Page-level Suspense boundary required by useSearchParams().
 */
export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-white dark:bg-[#080b12]" />
      }
    >
      <LoginContent />
    </Suspense>
  );
}