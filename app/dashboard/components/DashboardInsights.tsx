"use client";

import Link from "next/link";
import { ArrowRight, Bot, Lightbulb, Activity } from "lucide-react";

export default function DashboardInsights() {
  return (
    <section className="mt-6 grid gap-6 lg:grid-cols-3">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-100 text-violet-600 dark:bg-violet-950/50 dark:text-violet-400">
            <Bot className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-semibold text-slate-900 dark:text-white">
              AI Manager
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Autonomous campaign intelligence
            </p>
          </div>
        </div>

        <div className="mt-5 rounded-xl bg-slate-50 p-4 dark:bg-slate-800/60">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
            No recommendations yet
          </p>
          <p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">
            AI recommendations will appear here after campaign performance
            data is available.
          </p>
        </div>

        <Link
          href="/dashboard/ai-manager"
          className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-slate-700 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
        >
          Open AI Manager
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400">
            <Lightbulb className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-semibold text-slate-900 dark:text-white">
              AI Recommendations
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Decisions based on real campaign data
            </p>
          </div>
        </div>

        <div className="mt-5 rounded-xl bg-slate-50 p-4 dark:bg-slate-800/60">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
            Nothing needs your attention
          </p>
          <p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">
            When AdCampin detects an opportunity or issue, it will appear here
            for review.
          </p>
        </div>

        <Link
          href="/dashboard/ai-manager"
          className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-slate-700 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
        >
          View recommendations
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-semibold text-slate-900 dark:text-white">
              Campaign Health
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Live advertising status
            </p>
          </div>
        </div>

        <div className="mt-5 rounded-xl bg-slate-50 p-4 dark:bg-slate-800/60">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
            Connect an ad account
          </p>
          <p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">
            Connect Google Ads to start importing campaign performance and
            health data.
          </p>
        </div>

        <Link
          href="/dashboard/ad-accounts"
          className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-slate-700 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
        >
          Manage ad accounts
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </section>
  );
}
