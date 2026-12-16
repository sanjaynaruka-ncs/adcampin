
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import Navbar from "../components/navbar";
import { supabaseBrowser } from "../../lib/supabase-browser";

export default function Signup() {

  const router = useRouter();

  function getRedirectPath() {
    const requestedNext = new URLSearchParams(window.location.search).get("next");

    return requestedNext &&
      requestedNext.startsWith("/") &&
      !requestedNext.startsWith("//")
      ? requestedNext
      : "/dashboard";
  }

  const [message, setMessage] = useState("");  const [googleLoading, setGoogleLoading] = useState(false);

  async function handleGoogleSignup() {
    setMessage("");
    setGoogleLoading(true);

    const { error } = await supabaseBrowser.auth.signInWithOAuth({
      provider: "google",
      options: {
redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(getRedirectPath())}`,
      },
    });

    if (error) {
      setMessage(error.message);
      setGoogleLoading(false);
    }
  }

  return (
    <>
      <Navbar />

      <main className="min-h-screen bg-slate-50 px-6 py-16 text-slate-950 dark:bg-[#080b12] dark:text-white">
        <div className="mx-auto max-w-xl">
          <div className="mb-8 text-center">
            <div className="mb-4 inline-flex rounded-full border border-blue-200 bg-blue-50 px-4 py-2 text-sm font-medium text-blue-700 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-300">
              Start with AdCampin
            </div>

            <h1 className="text-4xl font-bold tracking-tight">
              Create your AdCampin account
            </h1>

            <p className="mt-4 text-slate-600 dark:text-slate-300">
              Create your account securely with Google.
              After signup, connect the Google Ads account you want
              AdCampin to manage.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              onClick={handleGoogleSignup}
              disabled={googleLoading}
              className="flex w-full items-center justify-center gap-3 rounded-xl border border-slate-300 bg-white px-5 py-3.5 font-semibold text-slate-900 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:hover:bg-slate-800"
            >
              <span className="text-lg font-bold">G</span>
              {googleLoading
                ? "Connecting to Google..."
                : "Continue with Google"}
            </button>

            {message && (
              <div className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
                {message}
              </div>
            )}

            <div className="mt-7 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800 dark:border-blue-900 dark:bg-blue-950/30 dark:text-blue-200">
              <strong>Next step:</strong> after signing in, connect
              your Google Ads account and select the advertising
              accounts you want AdCampin to manage.
            </div>

            <p className="mt-7 text-center text-sm text-slate-500 dark:text-slate-400">
              Already have an account?{" "}
              <button
                type="button"
              onClick={() => {
                const redirectPath = getRedirectPath();

                router.push(
                  redirectPath === "/dashboard"
                    ? "/login"
                    : `/login?next=${encodeURIComponent(redirectPath)}`,
                );
              }}
                className="font-semibold text-blue-600 hover:underline dark:text-blue-400"
              >
                Login
              </button>
            </p>
          </div>
        </div>
      </main>
    </>
  );
}
