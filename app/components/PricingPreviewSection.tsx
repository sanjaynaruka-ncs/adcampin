"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { User } from "@supabase/supabase-js";

import { useHomepageVideo } from "../hooks/useHomepageVideo";
import { supabase } from "../../lib/supabase";
import { PRICING } from "../../lib/pricing";

const PLANS = [
  {
    key: "starter",
    name: "Starter",
    monthly: PRICING.starter.monthly,
    yearly: PRICING.starter.yearly,
    credits: 2000,
    description: "For individuals and small businesses getting started.",
    color: "blue",
    popular: false,
  },
  {
    key: "growth",
    name: "Growth",
    monthly: PRICING.growth.monthly,
    yearly: PRICING.growth.yearly,
    credits: 8000,
    description: "For growing businesses scaling their AI-powered marketing.",
    color: "green",
    popular: true,
  },
  {
    key: "pro",
    name: "Pro",
    monthly: PRICING.pro.monthly,
    yearly: PRICING.pro.yearly,
    credits: 18000,
    description: "For businesses with higher AI usage requirements.",
    color: "purple",
    popular: false,
  },
] as const;

function formatINR(value: number): string {
  return `₹${value.toLocaleString("en-IN")}`;
}

function formatCreditCost(price: number, credits: number): string {
  return `₹${(price / credits).toFixed(2)}`;
}

export default function PricingPreviewSection() {
  const {
    videoRef,
    isPlaying,
    setIsPlaying,
    soundEnabled,
    togglePlayback,
    toggleSound,
  } = useHomepageVideo();

  const [yearly, setYearly] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    async function checkUser() {
      try {
        const { data } = await supabase.auth.getUser();

        if (mounted) {
          setUser(data?.user ?? null);
        }
      } catch (error) {
        console.error("Unable to check authenticated user:", error);
      } finally {
        if (mounted) {
          setAuthLoading(false);
        }
      }
    }

    checkUser();

    return () => {
      mounted = false;
    };
  }, []);

  function getCheckoutUrl(
    planName: string,
    price: number,
  ): string {
    return `/checkout?plan=${encodeURIComponent(
      planName,
    )}&price=${price}&billing=${yearly ? "yearly" : "monthly"}`;
  }

  const colorClasses = {
    blue: "border-blue-200 dark:border-blue-900",
    green: "border-blue-600 dark:border-blue-500",
    purple: "border-purple-200 dark:border-purple-900",
  };

  const buttonClasses = {
    blue: "bg-blue-600 hover:bg-blue-700",
    green: "bg-blue-600 hover:bg-blue-700",
    purple: "bg-purple-600 hover:bg-purple-700",
  };

  return (
    <section
      id="pricing"
      className="bg-gray-50 py-20 text-gray-900 transition-colors dark:bg-[#0b1220] dark:text-white md:py-24"
    >
      <div className="mx-auto max-w-7xl px-6">
        {/* Section introduction and explainer video */}
        <div className="mb-14 flex flex-col items-center gap-10 lg:flex-row lg:justify-between">
          <div className="relative h-64 w-64 shrink-0 overflow-hidden rounded-full bg-gray-200 shadow-xl ring-4 ring-blue-100 dark:bg-gray-800 dark:ring-blue-500/20 md:h-72 md:w-72">
            <video
              ref={videoRef}
              src="/videos/pricing.mp4"
              className="h-full w-full object-cover"
              playsInline
              preload="auto"
              onPlay={() => setIsPlaying(true)}
              onPause={() => setIsPlaying(false)}
              onEnded={() => setIsPlaying(false)}
            />

            <div className="absolute inset-0 flex items-end justify-center gap-3 bg-gradient-to-t from-black/50 via-transparent to-transparent pb-5">
              <button
                type="button"
                onClick={togglePlayback}
                aria-label={isPlaying ? "Pause video" : "Play video"}
                className="flex h-11 w-11 items-center justify-center rounded-full bg-white/90 text-gray-900 shadow-lg transition hover:scale-105"
              >
                {isPlaying ? (
                  <svg
                    viewBox="0 0 24 24"
                    className="h-5 w-5 fill-current"
                    aria-hidden="true"
                  >
                    <path d="M7 5h4v14H7zM15 5h4v14h-4z" />
                  </svg>
                ) : (
                  <svg
                    viewBox="0 0 24 24"
                    className="h-5 w-5 fill-current"
                    aria-hidden="true"
                  >
                    <path d="M8 5v14l11-7z" />
                  </svg>
                )}
              </button>

              <button
                type="button"
                onClick={toggleSound}
                aria-label={soundEnabled ? "Mute video" : "Enable video sound"}
                aria-pressed={soundEnabled}
                className="flex h-11 w-11 items-center justify-center rounded-full bg-white/90 text-gray-900 shadow-lg transition hover:scale-105"
              >
                {soundEnabled ? (
                  <svg
                    viewBox="0 0 24 24"
                    className="h-5 w-5 fill-none stroke-current"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M11 5 6 9H3v6h3l5 4z" />
                    <path d="M15.5 8.5a5 5 0 0 1 0 7" />
                    <path d="M19 5a10 10 0 0 1 0 14" />
                  </svg>
                ) : (
                  <svg
                    viewBox="0 0 24 24"
                    className="h-5 w-5 fill-none stroke-current"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M11 5 6 9H3v6h3l5 4z" />
                    <path d="m17 9 5 6m0-6-5 6" />
                  </svg>
                )}
              </button>
            </div>
          </div>

          <div className="max-w-2xl flex-1 text-center lg:text-left">
            <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-blue-600 dark:text-blue-400">
              Simple. Transparent. Flexible.
            </p>

            <h2 className="mb-5 text-4xl font-bold tracking-tight md:text-5xl">
              Simple, Transparent Pricing
            </h2>

            <p className="mb-8 text-lg text-gray-600 dark:text-gray-400">
              Choose the right plan for your business. Scale your AI usage
              as you grow.
            </p>

            <div className="flex justify-center lg:justify-start">
              <div className="flex items-center gap-4 rounded-full border border-gray-200 bg-white px-5 py-3 shadow-sm dark:border-gray-700 dark:bg-gray-900">
                <span
                  className={`text-sm font-medium ${
                    !yearly
                      ? "text-gray-900 dark:text-white"
                      : "text-gray-500"
                  }`}
                >
                  Monthly
                </span>

                <button
                  type="button"
                  role="switch"
                  aria-checked={yearly}
                  aria-label="Toggle yearly billing"
                  onClick={() => setYearly((current) => !current)}
                  className={`relative h-7 w-14 shrink-0 rounded-full transition-colors ${
                    yearly
                      ? "bg-blue-600"
                      : "bg-gray-300 dark:bg-gray-700"
                  }`}
                >
                  <span
                    className={`absolute left-1 top-1 h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                      yearly ? "translate-x-7" : "translate-x-0"
                    }`}
                  />
                </button>

                <span
                  className={`text-sm font-medium ${
                    yearly
                      ? "text-gray-900 dark:text-white"
                      : "text-gray-500"
                  }`}
                >
                  Yearly
                </span>

                <span className="whitespace-nowrap rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-700 dark:bg-green-500/10 dark:text-green-400">
                  Save 20%
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Pricing cards */}
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          {PLANS.map((plan) => {
            const displayPrice = yearly ? plan.yearly : plan.monthly;
            const checkoutPrice = yearly
              ? plan.yearly * 12
              : plan.monthly;

            const creditCost = formatCreditCost(
              displayPrice,
              plan.credits,
            );

            return (
              <div
                key={plan.key}
                className={`relative flex flex-col rounded-2xl border bg-white p-7 shadow-sm dark:bg-gray-900/70 ${
                  colorClasses[plan.color]
                } ${
                  plan.popular ? "border-2 shadow-lg" : ""
                }`}
              >
                {plan.popular && (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-blue-600 px-4 py-1 text-xs font-semibold text-white">
                    Most Popular
                  </span>
                )}

                <div>
                  <h3 className="mb-4 text-xl font-semibold">
                    {plan.name}
                  </h3>

                  <p className="text-4xl font-bold tracking-tight">
                    {formatINR(displayPrice)}
                  </p>

                  <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                    / month
                  </p>

                  {yearly && (
                    <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                      {formatINR(checkoutPrice)} billed annually
                    </p>
                  )}

                  <p className="mt-5 min-h-12 text-sm text-gray-600 dark:text-gray-400">
                    {plan.description}
                  </p>

                  <div className="mt-6 rounded-xl bg-gray-50 p-4 dark:bg-gray-800">
                    <p className="text-2xl font-bold">
                      {plan.credits.toLocaleString("en-IN")}
                    </p>

                    <p className="text-sm text-gray-500 dark:text-gray-400">
                      AI credits per month
                    </p>

                    <div className="mt-3 border-t border-gray-200 pt-3 dark:border-gray-700">
                      <p className="text-sm font-semibold text-blue-600 dark:text-blue-400">
                        {creditCost} per credit
                      </p>

                      <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                        Effective cost per AI credit
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-auto pt-7">
                  {authLoading ? (
                    <button
                      type="button"
                      disabled
                      className="w-full cursor-not-allowed rounded-lg bg-gray-300 py-3 font-medium text-gray-500 dark:bg-gray-700 dark:text-gray-400"
                    >
                      Checking account...
                    </button>
                  ) : (
                    <Link
                      href={getCheckoutUrl(
                        plan.name,
                        checkoutPrice,
                      )}
                      className={`block w-full rounded-lg py-3 text-center font-medium text-white transition ${
                        buttonClasses[plan.color]
                      }`}
                    >
                      {user ? `Choose ${plan.name}` : `Get ${plan.name}`}
                    </Link>
                  )}
                </div>
              </div>
            );
          })}

          {/* Custom plan */}
          <div className="flex flex-col rounded-2xl border border-amber-300 bg-white p-7 shadow-sm dark:border-amber-400/30 dark:bg-gray-900/70">
            <div>
              <h3 className="mb-4 text-xl font-semibold">Custom</h3>

              <p className="text-3xl font-bold">Let&apos;s talk</p>

              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                Tailored pricing
              </p>

              <p className="mt-5 min-h-12 text-sm text-gray-600 dark:text-gray-400">
                For businesses with specific or higher-volume requirements.
              </p>

              <div className="mt-6 rounded-xl bg-gray-50 p-4 dark:bg-gray-800">
                <p className="text-lg font-semibold">
                  Built around your needs
                </p>

                <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                  Flexible credit allocation and custom solutions.
                </p>
              </div>
            </div>

            <div className="mt-auto pt-7">
              <a
                href="mailto:sales@adcampin.com?subject=Custom%20Plan%20Inquiry"
                className="block w-full rounded-lg bg-gray-900 py-3 text-center font-medium text-white transition hover:bg-gray-800 dark:bg-white dark:text-gray-900 dark:hover:bg-gray-200"
              >
                Contact Sales
              </a>
            </div>
          </div>
        </div>

        {/* Pricing notes */}
        <div className="mx-auto mt-10 max-w-3xl space-y-2 text-center text-xs text-gray-500 dark:text-gray-400">
          <p>
            All prices are exclusive of applicable taxes. 18% GST applies
            to Indian customers.
          </p>

          <p>
            Annual plans are billed upfront. Credits are granted monthly
            during the subscription period. Unused credits do not roll over.
          </p>

          <p>
            Effective cost per credit is calculated using the plan price
            divided by its monthly credit allocation.
          </p>
        </div>

        <div className="mt-10 text-center">
          <Link
            href="/pricing"
            className="text-lg font-semibold text-blue-600 hover:underline dark:text-blue-400"
          >
            View full pricing details →
          </Link>
        </div>
      </div>
    </section>
  );
}
