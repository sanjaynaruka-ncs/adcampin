"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Navbar from "../components/navbar";
import { supabaseBrowser } from "../../lib/supabase-browser";

type GoogleAccount = {
  customer_id: string;
  resource_name: string;
  login_customer_id: string | null;
};

function OnboardingContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [loading, setLoading] = useState(true);
  const [connecting, setConnecting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [accounts, setAccounts] = useState<GoogleAccount[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [message, setMessage] = useState("");

  useEffect(() => {
    async function checkAuth() {
      const {
        data: { user },
      } = await supabaseBrowser.auth.getUser();

      if (!user) {
        router.replace("/login");
        return;
      }

      setLoading(false);

      if (searchParams.get("google") === "connected") {
        loadGoogleAccounts();
      }

      if (searchParams.get("google") === "error") {
        setMessage(
          searchParams.get("message") ??
            "Google Ads connection was not completed."
        );
      }
    }

    checkAuth();
  }, [router, searchParams]);

  async function loadGoogleAccounts() {
    setMessage("");
    setConnecting(true);

    try {
      const response = await fetch("/api/ad-manager/google/accounts", {
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.error ?? "Failed to discover Google Ads accounts."
        );
      }

      setAccounts(data.accounts ?? []);
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Failed to discover Google Ads accounts."
      );
    } finally {
      setConnecting(false);
    }
  }

  function toggleAccount(customerId: string) {
    setSelected((current) =>
      current.includes(customerId)
        ? current.filter((id) => id !== customerId)
        : [...current, customerId]
    );
  }

  async function saveAccounts() {
    if (selected.length === 0) {
      setMessage("Select at least one Google Ads account.");
      return;
    }

    setSaving(true);
    setMessage("");

    try {
      const response = await fetch(
        "/api/ad-manager/google/accounts/select",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            customer_ids: selected,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.error ?? "Failed to save Google Ads accounts."
        );
      }

      router.push("/dashboard");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Failed to save Google Ads accounts."
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <>
        <Navbar />
        <main className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#080b12]">
          <div className="text-slate-600 dark:text-slate-300">
            Loading...
          </div>
        </main>
      </>
    );
  }

  return (
    <>
      <Navbar />

      <main className="min-h-screen bg-slate-50 px-6 py-16 text-slate-950 dark:bg-[#080b12] dark:text-white">
        <div className="mx-auto max-w-4xl">
          <div className="mb-12 text-center">
            <div className="mb-4 inline-flex rounded-full border border-blue-200 bg-blue-50 px-4 py-2 text-sm font-medium text-blue-700 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-300">
              AdCampin Setup
            </div>

            <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
              Connect your advertising accounts
            </h1>

            <p className="mx-auto mt-4 max-w-2xl text-lg text-slate-600 dark:text-slate-300">
              Connect Google Ads so AdCampin can analyze campaign performance,
              identify opportunities and recommend actions.
            </p>
          </div>

          {!accounts.length && !connecting && (
            <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-6 flex items-center gap-4">
                <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-slate-100 text-2xl dark:bg-slate-800">
                  G
                </div>

                <div>
                  <h2 className="text-xl font-semibold">
                    Google Ads
                  </h2>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    Campaign analysis and optimization
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={connecting}
                onClick={() => {
                  setConnecting(true);
                  window.location.href =
                    "/api/ad-manager/google/connect";
                }}
                className="w-full rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white transition hover:bg-blue-700 disabled:opacity-60"
              >
                {connecting ? "Connecting..." : "Connect Google Ads"}
              </button>

              <button
                type="button"
                onClick={() => router.push("/dashboard")}
                className="mt-3 w-full rounded-xl border border-slate-300 px-5 py-3 font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Skip for now
              </button>
            </div>
          )}

          {connecting && !accounts.length && (
            <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="text-lg font-semibold">
                Discovering your Google Ads accounts...
              </div>
              <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                Please wait while AdCampin retrieves the accounts you can
                manage.
              </p>
            </div>
          )}

          {accounts.length > 0 && (
            <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-2xl font-bold">
                Select your Google Ads accounts
              </h2>

              <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                Choose the accounts you want AdCampin to manage.
              </p>

              <div className="mt-6 space-y-3">
                {accounts.map((account) => {
                  const isSelected = selected.includes(
                    account.customer_id
                  );

                  return (
                    <button
                      key={account.customer_id}
                      type="button"
                      onClick={() =>
                        toggleAccount(account.customer_id)
                      }
                      className={`flex w-full items-center justify-between rounded-xl border p-4 text-left transition ${
                        isSelected
                          ? "border-blue-500 bg-blue-50 dark:border-blue-500 dark:bg-blue-950/30"
                          : "border-slate-200 hover:border-slate-400 dark:border-slate-700 dark:hover:border-slate-500"
                      }`}
                    >
                      <div>
                        <div className="font-semibold">
                          Google Ads Account
                        </div>
                        <div className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                          Customer ID: {account.customer_id}
                        </div>
                      </div>

                      <div
                        className={`flex h-6 w-6 items-center justify-center rounded-full border ${
                          isSelected
                            ? "border-blue-600 bg-blue-600 text-white"
                            : "border-slate-400"
                        }`}
                      >
                        {isSelected ? "✓" : ""}
                      </div>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                disabled={saving || selected.length === 0}
                onClick={saveAccounts}
                className="mt-6 w-full rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving
                  ? "Saving..."
                  : `Continue with ${selected.length} account${
                      selected.length === 1 ? "" : "s"
                    }`}
              </button>
            </div>
          )}

          {message && (
            <div className="mx-auto mt-6 max-w-2xl rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
              {message}
            </div>
          )}
        </div>
      </main>
    </>
  );
}


export default function OnboardingPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#080b12]">
          <div className="text-slate-600 dark:text-slate-300">
            Loading...
          </div>
        </main>
      }
    >
      <OnboardingContent />
    </Suspense>
  );
}
