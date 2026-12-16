"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../../lib/supabase";
import Navbar from "../../components/navbar";

export default function AdAccountsPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function checkAuth() {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.push("/login");
        return;
      }

      setLoading(false);
    }

    checkAuth();
  }, [router]);

  if (loading) {
    return (
      <>
        <Navbar />
        <main className="min-h-screen bg-gray-950 text-white flex items-center justify-center">
          <p className="text-gray-400">Loading...</p>
        </main>
      </>
    );
  }

  return (
    <>
      <Navbar />

      <main className="min-h-screen bg-gray-950 text-white">
        <div className="max-w-6xl mx-auto px-6 py-10">

          <div className="mb-10">
            <button
              onClick={() => router.push("/dashboard")}
              className="text-sm text-gray-400 hover:text-white mb-5"
            >
              ← Dashboard
            </button>

            <h1 className="text-3xl md:text-4xl font-bold">
              Ad Accounts
            </h1>

            <p className="text-gray-400 mt-3 max-w-2xl">
              Connect your advertising accounts so AdCampin can analyze
              campaign performance and help manage your advertising.
            </p>
          </div>

          <section>
            <h2 className="text-xl font-semibold mb-5">
              Connect an advertising platform
            </h2>

            <div className="grid md:grid-cols-2 gap-6">

              {/* Google Ads */}
              <div className="border border-gray-800 bg-black/30 rounded-2xl p-7">

                <div className="w-12 h-12 rounded-xl bg-white flex items-center justify-center mb-5">
                  <span className="text-black font-bold text-lg">
                    G
                  </span>
                </div>

                <h3 className="text-xl font-semibold">
                  Google Ads
                </h3>

                <p className="text-gray-400 text-sm leading-6 mt-3">
                  Connect a Google Ads account to analyze campaigns,
                  advertising spend, conversions, bidding and performance.
                </p>

                <button
                  onClick={() => {
                    window.location.href = "/api/ad-manager/google/connect";
                  }}
                  className="mt-6 w-full bg-white text-black px-5 py-3 rounded-lg font-medium hover:bg-gray-200 transition"
                >
                  Connect Google Ads
                </button>

                <p className="text-xs text-gray-600 mt-3 text-center">
                  Google Ads integration coming next
                </p>
              </div>

            </div>
          </section>

          {/* Connected accounts */}
          <section className="mt-12">

            <h2 className="text-xl font-semibold mb-5">
              Connected Accounts
            </h2>

            <div className="border border-gray-800 rounded-2xl bg-black/20 p-8 text-center">

              <p className="text-gray-400">
                No advertising accounts connected yet.
              </p>

              <p className="text-sm text-gray-600 mt-2">
                Connect Google Ads to begin.
              </p>

            </div>

          </section>

        </div>
      </main>
    </>
  );
}