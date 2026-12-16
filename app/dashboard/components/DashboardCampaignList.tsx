"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Megaphone } from "lucide-react";

/**
 * ============================================================================
 * AdCampin — Dashboard Campaign List
 * ============================================================================
 *
 * PURPOSE
 * - Displays the latest campaigns on the dashboard.
 * - Reads campaign data from the authenticated dashboard API.
 * - Preserves light/dark theme support.
 * - Provides navigation to the full campaign management page.
 *
 * DATABASE COMPATIBILITY
 * - ad_manager_campaigns does NOT contain a currency_code column.
 * - Currency is therefore supplied by the dashboard API from the connected
 *   advertising account and falls back to INR when unavailable.
 *
 * SAFETY
 * - This component does not modify campaign data.
 * - It only performs an authenticated GET request.
 * - Existing campaign creation and campaign management workflows are untouched.
 * ============================================================================
 */

type Campaign = {
  id: string;
  name: string | null;
  campaign_type: string | null;
  status: string | null;
  objective: string | null;
  daily_budget: number | null;
  currency: string | null;
  updated_at: string | null;
};

function formatCurrency(
  value: number | null,
  currency: string | null
): string {
  const amount = Number(value ?? 0);
  const currencyCode = currency || "INR";

  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: currencyCode,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `₹${Math.round(amount).toLocaleString("en-IN")}`;
  }
}

function statusClasses(status: string | null): string {
  const normalized = String(status ?? "").toUpperCase();

  if (["ENABLED", "ACTIVE", "RUNNING"].includes(normalized)) {
    return "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400";
  }

  if (["PAUSED", "PAUSED_BY_SYSTEM"].includes(normalized)) {
    return "bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-400";
  }

  if (["REMOVED", "DELETED"].includes(normalized)) {
    return "bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-400";
  }

  return "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400";
}

function displayStatus(status: string | null): string {
  if (!status) {
    return "UNKNOWN";
  }

  return status.replace(/_/g, " ");
}

export default function DashboardCampaignList() {
  const [campaigns, setCampaigns] = useState<Campaign[] | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadCampaigns() {
      try {
        const response = await fetch("/api/ad-manager/dashboard-campaigns", {
          method: "GET",
          cache: "no-store",
        });

        const result = await response.json();

        if (!response.ok) {
          throw new Error(
            result?.error || "Unable to load campaigns."
          );
        }

        if (!cancelled) {
          setCampaigns(Array.isArray(result?.campaigns) ? result.campaigns : []);
        }
      } catch (error) {
        console.error("Dashboard campaigns error:", error);

        if (!cancelled) {
          setCampaigns([]);
        }
      }
    }

    loadCampaigns();

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="font-semibold text-slate-900 dark:text-white">
            Campaigns
          </h2>

          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Your latest campaigns
          </p>
        </div>

        <Link
          href="/dashboard/campaigns"
          className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-slate-600 transition hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
        >
          View all
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {!campaigns ? (
        <div
          aria-label="Loading campaigns"
          className="mt-5 h-24 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800"
        />
      ) : campaigns.length === 0 ? (
        <div className="mt-5 rounded-xl border border-dashed border-slate-200 px-5 py-8 text-center dark:border-slate-700">
          <Megaphone className="mx-auto h-7 w-7 text-slate-400" />

          <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-200">
            No campaigns yet
          </p>

          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Create your first AI-powered campaign in seconds.
          </p>

          <Link
            href="/dashboard/create-campaign"
            className="mt-4 inline-flex items-center rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100"
          >
            Create Campaign
          </Link>
        </div>
      ) : (
        <div className="mt-5 divide-y divide-slate-100 dark:divide-slate-800">
          {campaigns.map((campaign) => (
            <div
              key={campaign.id}
              className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <p className="truncate font-medium text-slate-900 dark:text-white">
                  {campaign.name || "Untitled campaign"}
                </p>

                <p className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">
                  {campaign.campaign_type ||
                    campaign.objective ||
                    "Campaign"}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-4">
                <span
                  className={`rounded-full px-2.5 py-1 text-xs font-medium ${statusClasses(
                    campaign.status
                  )}`}
                >
                  {displayStatus(campaign.status)}
                </span>

                <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  {formatCurrency(campaign.daily_budget, campaign.currency)}
                  /day
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
