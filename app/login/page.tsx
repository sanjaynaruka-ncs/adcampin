
"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import Navbar from "../components/navbar";
import { supabaseBrowser } from "../../lib/supabase-browser";

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const requestedNext = searchParams.get("next");
  const redirectPath =
    requestedNext &&
    requestedNext.startsWith("/") &&
    !requestedNext.startsWith("//")
      ? requestedNext
      : "/dashboard";

  const [message, setMessage] = useState("");
  const [googleLoading, setGoogleLoading] = useState(false);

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

  async function handleGoogleLogin() {
    setMessage("");
    setGoogleLoading(true);

    try {
      const { error } = await supabaseBrowser.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(
            redirectPath
          )}`,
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

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-7 shadow-sm transition-colors dark:border-white/10 dark:bg-[#10151f]">
              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={googleLoading}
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

              {message && (
                <div
                  role="alert"
                  className="mt-5 rounded-lg border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:text-red-400"
                >
                  {message}
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </>
  );
}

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
