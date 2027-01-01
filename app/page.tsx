import type { Metadata } from "next";

import Navbar from "./components/navbar";
import HeroSection from "./components/hero_section";
import FeaturesSection from "./components/features_section";
import HowItWorksSection from "./components/HowItWorksSection";
import PricingPreviewSection from "./components/PricingPreviewSection";
import CTASection from "./components/CTASection";

const siteUrl = "https://www.adcampin.com";

/* -------------------------------------------------------------------------- */
/* Homepage metadata                                                          */
/* -------------------------------------------------------------------------- */

export const metadata: Metadata = {
  title: "AdCampin — AI Ad Manager",

  description:
    "AdCampin is an AI Ad Manager that helps businesses analyze, optimize and manage advertising campaigns across Google Ads, Meta Ads and other advertising platforms.",

  keywords: [
    "AI Ad Manager",
    "AI advertising platform",
    "AI ads manager",
    "Google Ads AI",
    "Meta Ads AI",
    "Facebook Ads AI",
    "AI campaign optimization",
    "AI advertising automation",
    "ad campaign management",
    "AI marketing platform",
    "advertising automation",
    "AdCampin",
  ],

  alternates: {
    canonical: siteUrl,
  },

  robots: {
    index: true,
    follow: true,
  },

  openGraph: {
    type: "website",
    url: "https://www.adcampin.com",
    title: "AdCampin — AI Ad Manager",
    description:
      "Analyze, optimize and manage advertising campaigns with an AI-powered Ad Manager.",
    images: [
      {
        url: "/og-image.jpg",
        width: 1200,
        height: 630,
        type: "image/jpeg",
        alt: "AdCampin AI Ad Manager",
      },
    ],
  },

  twitter: {
    card: "summary_large_image",
    title: "AdCampin — AI Ad Manager",
    description:
      "Analyze, optimize and manage advertising campaigns with an AI-powered Ad Manager.",
    images: ["/og-image.jpg"],
  },

/**
 * ============================================================================
 * HOMEPAGE
 * ============================================================================
 */

export default function Home() {
  return (
    <>
      {/* ================================================================== */}
      {/* GLOBAL NAVIGATION                                                  */}
      {/* ================================================================== */}

      <Navbar />

      {/* ================================================================== */}
      {/* MAIN LANDING SECTIONS                                              */}
      {/* ================================================================== */}

      <HeroSection />

      <FeaturesSection />

      <HowItWorksSection />

      <PricingPreviewSection />

      <CTASection />

      {/* ================================================================== */}
      {/* AI AD MANAGER SEO / PRODUCT EXPLANATION                            */}
      {/* ================================================================== */}
      {/*
        PURPOSE:
        - Explain the current AdCampin product clearly to visitors and
          search engines.
        - Strengthen semantic relevance around AI-powered ad management.
        - Replace the previous ad-generator-only positioning.
        - Avoid links to the removed blog/programmatic SEO routes.
      */}


      <section className="relative overflow-hidden bg-slate-50 py-24 text-slate-900 transition-colors dark:bg-[#0b0f19] dark:text-white">
        <div className="pointer-events-none absolute -left-40 top-20 h-96 w-96 rounded-full bg-blue-500/10 blur-3xl" />
        <div className="pointer-events-none absolute -right-40 bottom-0 h-96 w-96 rounded-full bg-cyan-500/10 blur-3xl" />

        <div className="relative mx-auto max-w-7xl px-6">
          <div className="mx-auto mb-16 max-w-3xl text-center">
            <span className="mb-5 inline-flex items-center gap-2 rounded-full border border-blue-500/20 bg-blue-500/10 px-4 py-2 text-sm font-semibold text-blue-600 dark:text-blue-400">
              INTELLIGENT ADVERTISING MANAGEMENT
            </span>

            <h2 className="mb-6 text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl lg:text-5xl">
              Your Advertising Deserves
              <span className="block bg-gradient-to-r from-blue-600 to-cyan-500 bg-clip-text text-transparent">
                More Than Just Automation.
              </span>
            </h2>

            <p className="text-lg leading-8 text-slate-600 dark:text-slate-300">
              AdCampin is an AI-powered Ad Manager designed to help businesses
              analyze, optimize and manage advertising campaigns — all from
              one intelligent platform.
            </p>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm transition hover:-translate-y-1 hover:shadow-xl dark:border-white/10 dark:bg-white/[0.04]">
              <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-500/10 text-xl font-bold text-blue-600 dark:text-blue-400">
                01
              </div>
              <h3 className="mb-3 text-xl font-bold">Campaign Analysis</h3>
              <p className="leading-7 text-slate-600 dark:text-slate-400">
                Understand campaign performance, evaluate advertising metrics
                and identify inefficient spending using real campaign data.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm transition hover:-translate-y-1 hover:shadow-xl dark:border-white/10 dark:bg-white/[0.04]">
              <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-xl bg-cyan-500/10 text-xl font-bold text-cyan-600 dark:text-cyan-400">
                02
              </div>
              <h3 className="mb-3 text-xl font-bold">AI Recommendations</h3>
              <p className="leading-7 text-slate-600 dark:text-slate-400">
                Get AI-powered insights and optimization recommendations to
                make better-informed advertising decisions.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm transition hover:-translate-y-1 hover:shadow-xl dark:border-white/10 dark:bg-white/[0.04]">
              <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-500/10 text-xl font-bold text-indigo-600 dark:text-indigo-400">
                03
              </div>
              <h3 className="mb-3 text-xl font-bold">Approved Actions</h3>
              <p className="leading-7 text-slate-600 dark:text-slate-400">
                Review recommended campaign changes and take approved actions
                across supported advertising platforms.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm transition hover:-translate-y-1 hover:shadow-xl dark:border-white/10 dark:bg-white/[0.04]">
              <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-xl bg-violet-500/10 text-xl font-bold text-violet-600 dark:text-violet-400">
                04
              </div>
              <h3 className="mb-3 text-xl font-bold">Verified History</h3>
              <p className="leading-7 text-slate-600 dark:text-slate-400">
                Verify campaign actions and maintain an audit history of
                advertising activity.
              </p>
            </div>
          </div>

          <div className="mt-16 rounded-3xl border border-slate-200 bg-white p-8 shadow-sm dark:border-white/10 dark:bg-white/[0.04] md:p-12">
            <div className="mx-auto max-w-3xl text-center">
              <span className="text-sm font-bold uppercase tracking-[0.2em] text-blue-600 dark:text-blue-400">
                One Connected Workflow
              </span>

              <h3 className="mt-4 text-2xl font-bold sm:text-3xl">
                From Campaign Data to Smarter Decisions
              </h3>

              <p className="mt-4 leading-7 text-slate-600 dark:text-slate-400">
                Connect advertising accounts, analyze campaign performance,
                generate AI recommendations, take approved actions, verify
                results and maintain a complete history of campaign activity.
              </p>
            </div>

            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {[
                "Connect Accounts",
                "Analyze Performance",
                "AI Recommendations",
                "Approved Actions",
                "Verify & Track",
              ].map((step, index) => (
                <div
                  key={step}
                  className="relative flex items-center gap-3 rounded-xl bg-slate-50 p-4 dark:bg-white/[0.05]"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-600 text-sm font-bold text-white">
                    {index + 1}
                  </span>
                  <span className="text-sm font-semibold">{step}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="mx-auto mt-12 max-w-3xl text-center">
            <p className="text-base leading-8 text-slate-600 dark:text-slate-400">
              Built for businesses that want the benefits of AI-powered
              advertising management without manually monitoring every
              campaign, budget, bid, audience and performance signal
              themselves.
            </p>
          </div>
        </div>
      </section>


      {/* ================================================================== */}
      {/* LATEST GUIDES SECTION                                               */}
      {/* ================================================================== */}
      {/*
        The previous dynamic blog section has intentionally been removed.
        The old blog articles and /blog directory are no longer part of the
        application. A new blog/content system will be added later.
      */}

      {/* ================================================================== */}
      {/* INTERNAL SEO LINKS                                                  */}
      {/* ================================================================== */}
      {/*
        The previous hidden internal SEO links pointed to deleted blog
        articles. They have intentionally been removed so the homepage does
        not contain links to non-existent routes.
      */}

      {/* ================================================================== */}
      {/* JSON-LD STRUCTURED DATA                                             */}
      {/* ================================================================== */}

      <script
        type="application/ld+json"
        suppressHydrationWarning
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",

            "@type": "SoftwareApplication",

            name: "AdCampin",

            applicationCategory: "BusinessApplication",

            operatingSystem: "Web",

            url: siteUrl,

            description:
              "AI-powered advertising platform for analyzing, optimizing and managing advertising campaigns.",

            publisher: {
              "@type": "Organization",
              name: "AdCampin",
            },
          }),
        }}
      />
    </>
  );
}