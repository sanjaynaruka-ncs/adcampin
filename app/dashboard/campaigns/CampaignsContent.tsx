"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

type Campaign = {
  id: string;
  external_campaign_id: string | null;
  created_via: string | null;
  name: string | null;
  campaign_type: string | null;
  status: string | null;
  objective: string | null;
  bidding_strategy: string | null;
  daily_budget: number | null;
  start_date: string | null;
  end_date: string | null;
  last_synced_at: string | null;
  ad_accounts:
    | {
        account_name: string | null;
        currency_code: string | null;
      }
    | {
        account_name: string | null;
        currency_code: string | null;
      }[]
    | null;
};

type CampaignsContentProps = {
  campaigns: Campaign[];
  error: boolean;
};

function formatCurrency(value: number | null, currency = "INR") {
  if (value === null || !Number.isFinite(value)) return "—";

  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(value);
}

function normalizeStatus(status: string | null) {
  const value = (status ?? "").toUpperCase();

  if (value === "ENABLED" || value === "ACTIVE") return "ACTIVE";
  if (value === "PAUSED") return "PAUSED";
  if (value === "DRAFT") return "DRAFT";

  return value || "UNKNOWN";
}

function getPlatform(campaign: Campaign) {
  const type = (campaign.campaign_type ?? "").toLowerCase();

  if (
    type.includes("whatsapp") ||
    type.includes("click-to-whatsapp")
  ) {
    return "Meta";
  }

  return "Google";
}

function statusClasses(status: string) {
  switch (status) {
    case "ACTIVE":
      return "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400";
    case "PAUSED":
      return "bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400";
    case "DRAFT":
      return "bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300";
    default:
      return "bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-slate-400";
  }
}

export default function CampaignsContent({
  campaigns,
  error,
}: CampaignsContentProps) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [platformFilter, setPlatformFilter] = useState("ALL");
  const [originFilter, setOriginFilter] = useState("adcampin");

const router = useRouter();
const syncStarted = useRef(false);

const [updatingCampaignId, setUpdatingCampaignId] = useState<string | null>(
  null,
);
const [statusActionError, setStatusActionError] = useState<string | null>(
  null,
);
const [statusActionMessage, setStatusActionMessage] = useState<string | null>(
  null,
);

useEffect(() => {
  const url = new URL(window.location.href);

  if (url.searchParams.get("campaign_created") === "1") {
    setStatusActionMessage(
      "Campaign created successfully. You can manage its status below.",
    );

    url.searchParams.delete("campaign_created");

    window.history.replaceState(
      {},
      "",
      `${url.pathname}${url.search}${url.hash}`,
    );
  }
}, []);

useEffect(() => {
  if (syncStarted.current) return;

  syncStarted.current = true;

  async function synchronizeGoogleAds() {
    try {
      const response = await fetch("/api/ad-manager/google/sync", {
        method: "POST",
      });

      if (!response.ok) {
        console.error(
          "Google Ads campaign synchronization failed:",
          response.status,
        );
        return;
      }

      router.refresh();
    } catch (error) {
      console.error("Google Ads campaign synchronization error:", error);
    }
  }

  void synchronizeGoogleAds();
}, [router]);

const [pendingStatusChange, setPendingStatusChange] = useState<{
  campaign: Campaign;
  status: "ENABLED" | "PAUSED";
} | null>(null);

async function updateCampaignStatus(
  campaign: Campaign,
  nextStatus: "ENABLED" | "PAUSED",
) {
  setUpdatingCampaignId(campaign.id);
  setStatusActionError(null);
  setStatusActionMessage(null);

  try {
    const response = await fetch("/api/ad-manager/google/campaign-status", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        campaignId: campaign.id,
        status: nextStatus,
      }),
    });

    const result = await response.json();

    if (result.reconciled === true) {
      setStatusActionError(
        result.error ||
          "Campaign status was reconciled with Google Ads. The requested change was not confirmed.",
      );
      setPendingStatusChange(null);
      router.refresh();
      return;
    }

    if (!response.ok || !result.success) {
      throw new Error(result.error || "Unable to update campaign status.");
    }

    setStatusActionMessage(
      nextStatus === "ENABLED"
        ? "Campaign enabled successfully."
        : "Campaign paused successfully.",
    );
    setPendingStatusChange(null);
    router.refresh();
  } catch (error) {
    setStatusActionError(
      error instanceof Error
        ? error.message
        : "Unable to update campaign status.",
    );
  } finally {
    setUpdatingCampaignId(null);
  }
}

  const filteredCampaigns = useMemo(() => {
    const query = search.trim().toLowerCase();

    return campaigns.filter((campaign) => {
      const status = normalizeStatus(campaign.status);
      const platform = getPlatform(campaign);

      const matchesOrigin =
        originFilter === "ALL" ||
        campaign.created_via === originFilter;

      const matchesSearch =
        !query ||
        (campaign.name ?? "").toLowerCase().includes(query) ||
        (campaign.objective ?? "").toLowerCase().includes(query) ||
        (campaign.campaign_type ?? "").toLowerCase().includes(query);

      const matchesStatus =
        statusFilter === "ALL" || status === statusFilter;

      const matchesPlatform =
        platformFilter === "ALL" || platform === platformFilter;

      return (
        matchesOrigin &&
        matchesSearch &&
        matchesStatus &&
        matchesPlatform
      );
    });
  }, [campaigns, search, statusFilter, platformFilter, originFilter]);

  const statusFilters = [
    { label: "All", value: "ALL" },
    { label: "Active", value: "ACTIVE" },
    { label: "Paused", value: "PAUSED" },
    { label: "Draft", value: "DRAFT" },
  ];

  const platformFilters = [
    { label: "All platforms", value: "ALL" },
    { label: "Google", value: "Google" },
    { label: "Meta", value: "Meta" },
  ];

  return (
    <div className="space-y-6">
      {statusActionMessage && (
  <div
    role="status"
    className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-300"
  >
    <span className="flex items-center gap-2">
      <span aria-hidden="true">✓</span>
      {statusActionMessage}
    </span>

    <button
      type="button"
      onClick={() => setStatusActionMessage(null)}
      className="rounded-lg px-2 py-1 text-emerald-700 transition hover:bg-emerald-100 dark:text-emerald-300 dark:hover:bg-emerald-500/10"
      aria-label="Dismiss success message"
    >
      ✕
    </button>
  </div>
)}
      {statusActionError && (
  <div
    role="alert"
    className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300"
  >
    {statusActionError}
    <button
      type="button"
      onClick={() => setStatusActionError(null)}
      className="ml-3 underline"
    >
      Dismiss
    </button>
  </div>
)}
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-3xl font-black tracking-tight text-slate-950 dark:text-white sm:text-4xl">
            Campaigns
          </h1>

          <p className="mt-1 text-sm font-medium text-slate-500 dark:text-slate-400">
            {filteredCampaigns.length}{" "}
            {filteredCampaigns.length === 1 ? "campaign" : "campaigns"}
          </p>
        </div>

        <Link
          href="/dashboard/create-campaign"
          className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 text-sm font-bold text-white shadow-sm transition hover:bg-blue-700"
        >
          <span className="text-lg leading-none">+</span>
          Create Campaign
        </Link>
      </div>

            <div className="flex flex-wrap gap-2">
        {[
          { label: "AdCampin Campaigns", value: "adcampin" },
          { label: "Google Ads Imports", value: "google_ads" },
          { label: "All Origins", value: "ALL" },
        ].map((filter) => {
          const active = originFilter === filter.value;

          return (
            <button
              key={filter.value}
              type="button"
              onClick={() => setOriginFilter(filter.value)}
              className={`rounded-xl px-4 py-2.5 text-sm font-bold transition ${
                active
                  ? "bg-blue-600 text-white shadow-sm"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:bg-[#0d1119] dark:text-slate-300 dark:hover:bg-white/5"
              }`}
            >
              {filter.label}
            </button>
          );
        })}
      </div>

      <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
        <div className="relative min-w-0 flex-1">
          <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-lg text-slate-400">
            ⌕
          </span>

          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search campaigns..."
            className="h-12 w-full rounded-xl border border-slate-200 bg-white pl-11 pr-4 text-sm font-medium text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-500/10 dark:border-white/10 dark:bg-[#0d1119] dark:text-white dark:placeholder:text-slate-500"
          />
        </div>

        <div className="flex overflow-x-auto rounded-xl border border-slate-200 bg-white p-1 dark:border-white/10 dark:bg-[#0d1119]">
          {statusFilters.map((filter) => {
            const active = statusFilter === filter.value;

            return (
              <button
                key={filter.value}
                type="button"
                onClick={() => setStatusFilter(filter.value)}
                className={`whitespace-nowrap rounded-lg px-4 py-2.5 text-sm font-bold transition ${
                  active
                    ? "bg-slate-900 text-white shadow-sm dark:bg-white dark:text-slate-900"
                    : "text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/5 dark:hover:text-white"
                }`}
              >
                {filter.label}
              </button>
            );
          })}
        </div>

        <div className="flex overflow-x-auto rounded-xl border border-slate-200 bg-white p-1 dark:border-white/10 dark:bg-[#0d1119]">
          {platformFilters.map((filter) => {
            const active = platformFilter === filter.value;

            return (
              <button
                key={filter.value}
                type="button"
                onClick={() => setPlatformFilter(filter.value)}
                className={`whitespace-nowrap rounded-lg px-4 py-2.5 text-sm font-bold transition ${
                  active
                    ? "bg-blue-600 text-white shadow-sm"
                    : "text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/5 dark:hover:text-white"
                }`}
              >
                {filter.label}
              </button>
            );
          })}
        </div>
      </div>

      {platformFilter === "Meta" ? (
        <div className="flex min-h-[330px] flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white px-6 text-center shadow-sm dark:border-white/10 dark:bg-[#0d1119]">
          <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-3xl text-blue-600 dark:bg-blue-500/10">
            <span aria-hidden="true">✦</span>
          </div>

          <h2 className="text-2xl font-black text-slate-900 dark:text-white">
            Coming Soon
          </h2>

          <p className="mt-2 max-w-md text-sm leading-6 text-slate-500 dark:text-slate-400">
            Meta Ads campaign management is coming soon to AdCampin.
            You&apos;ll be able to manage your Facebook and Instagram campaigns here.
          </p>
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm font-semibold text-red-600 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300">
          Unable to load campaigns right now.
        </div>
      ) : filteredCampaigns.length === 0 ? (
        <div className="flex min-h-[330px] flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white px-6 text-center shadow-sm dark:border-white/10 dark:bg-[#0d1119]">
          <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-3xl text-blue-600 dark:bg-blue-500/10">
            ◫
          </div>

          <h2 className="text-lg font-black text-slate-900 dark:text-white">
            {campaigns.length === 0
              ? "No campaigns found"
              : "No campaigns match your filters"}
          </h2>

          <p className="mt-2 max-w-md text-sm leading-6 text-slate-500 dark:text-slate-400">
            {campaigns.length === 0
              ? "Create your first campaign to start managing your advertising with AdCampin."
              : "Try changing your search or filters to find the campaign you are looking for."}
          </p>

          {campaigns.length === 0 && (
            <Link
              href="/dashboard/create-campaign"
              className="mt-6 inline-flex h-11 items-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-bold text-white transition hover:bg-blue-700"
            >
              <span className="text-lg">+</span>
              Create Campaign
            </Link>
          )}
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-white/10 dark:bg-[#0d1119]">
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[900px]">
              <thead className="border-b border-slate-200 bg-slate-50 dark:border-white/10 dark:bg-white/[0.02]">
                <tr className="text-left text-xs font-bold uppercase tracking-wider text-slate-400">
                  <th className="px-6 py-4">Campaign</th>
                  <th className="px-6 py-4">Platform</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4">Daily budget</th>
                  <th className="px-6 py-4">Objective</th>
                  <th className="px-6 py-4">Action</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                {filteredCampaigns.map((campaign) => {
                  const account = Array.isArray(campaign.ad_accounts)
                    ? campaign.ad_accounts[0]
                    : campaign.ad_accounts;

                  const status = normalizeStatus(campaign.status);

                  return (
                    <tr
                      key={campaign.id}
                      className="transition hover:bg-slate-50 dark:hover:bg-white/[0.025]"
                    >
                      <td className="px-6 py-5">
                        <div className="font-bold text-slate-900 dark:text-white">
                          {campaign.name || "Unnamed campaign"}
                        </div>

                        <div className="mt-1 text-xs text-slate-400">
                          {campaign.campaign_type || "Google Ads"}
                        </div>
                      </td>

                      <td className="px-6 py-5">
                        <span className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 dark:text-slate-300">
                          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-xs font-black text-blue-600 dark:bg-blue-500/10 dark:text-blue-400">
                            {getPlatform(campaign).charAt(0)}
                          </span>
                          {getPlatform(campaign)}
                        </span>
                      </td>

                      <td className="px-6 py-5">
                        <span
                          className={`inline-flex rounded-full px-3 py-1.5 text-xs font-bold ${statusClasses(
                            status,
                          )}`}
                        >
                          {status}
                        </span>
                      </td>

                      <td className="px-6 py-5 text-sm font-semibold text-slate-700 dark:text-slate-300">
                        {formatCurrency(
                          campaign.daily_budget !== null
                            ? Number(campaign.daily_budget)
                            : null,
                          account?.currency_code || "INR",
                        )}
                      </td>

                    <td className="px-6 py-5 text-sm text-slate-500 dark:text-slate-400">
                      {campaign.objective || "—"}
                    </td>

                    <td className="px-6 py-5">
                      {getPlatform(campaign) === "Google" &&
                        campaign.external_campaign_id && (
                          <button
                            type="button"
                            disabled={updatingCampaignId === campaign.id}
                            onClick={() => {
                              setStatusActionError(null);
                              setStatusActionMessage(null);
                              setPendingStatusChange({
                                campaign,
                                status: status === "ACTIVE" ? "PAUSED" : "ENABLED",
                              });
                            }}
                            className={`rounded-lg px-3 py-2 text-xs font-bold text-white transition disabled:cursor-not-allowed disabled:opacity-50 ${
                              status === "ACTIVE"
                                ? "bg-amber-600 hover:bg-amber-700"
                                : "bg-emerald-600 hover:bg-emerald-700"
                            }`}
                          >
                            {updatingCampaignId === campaign.id
                              ? "Updating..."
                              : status === "ACTIVE"
                                ? "Pause"
                                : "Enable"}
                          </button>
                        )}
                    </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="divide-y divide-slate-100 md:hidden dark:divide-white/5">
            {filteredCampaigns.map((campaign) => {
              const account = Array.isArray(campaign.ad_accounts)
                ? campaign.ad_accounts[0]
                : campaign.ad_accounts;

              const status = normalizeStatus(campaign.status);

              return (
                <div key={campaign.id} className="p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h3 className="font-bold text-slate-900 dark:text-white">
                        {campaign.name || "Unnamed campaign"}
                      </h3>

                      <p className="mt-1 text-xs text-slate-400">
                        {campaign.campaign_type || "Google Ads"}
                      </p>
                    </div>

                    <span
                      className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold ${statusClasses(
                        status,
                      )}`}
                    >
                      {status}
                    </span>
                  </div>

                  <div className="mt-5 grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <p className="text-xs font-medium text-slate-400">
                        Daily budget
                      </p>

                      <p className="mt-1 font-bold text-slate-700 dark:text-slate-200">
                        {formatCurrency(
                          campaign.daily_budget !== null
                            ? Number(campaign.daily_budget)
                            : null,
                          account?.currency_code || "INR",
                        )}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs font-medium text-slate-400">
                        Objective
                      </p>

                      {getPlatform(campaign) === "Google" &&
                        campaign.external_campaign_id && (
                          <div className="col-span-2">
                            <button
                              type="button"
                              disabled={updatingCampaignId === campaign.id}
                              onClick={() =>
                                updateCampaignStatus(
                                  campaign,
                                  status === "ACTIVE" ? "PAUSED" : "ENABLED",
                                )
                              }
                              className={`w-full rounded-xl px-4 py-3 text-sm font-bold text-white transition disabled:cursor-not-allowed disabled:opacity-50 ${
                                status === "ACTIVE"
                                  ? "bg-amber-600 hover:bg-amber-700"
                                  : "bg-emerald-600 hover:bg-emerald-700"
                              }`}
                            >
                              {updatingCampaignId === campaign.id
                                ? "Updating..."
                                : status === "ACTIVE"
                                  ? "Pause Campaign"
                                  : "Enable Campaign"}
                            </button>
                          </div>
                        )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
           )}

      {pendingStatusChange && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setPendingStatusChange(null);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="campaign-status-dialog-title"
            aria-describedby="campaign-status-dialog-description"
            className="my-auto w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-white/10 dark:bg-[#0d1119]"
          >
            <div className="p-6 sm:p-7">
              <div className="flex items-start gap-4">
                <div
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${
                    pendingStatusChange.status === "ENABLED"
                      ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400"
                      : "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400"
                  }`}
                >
                  <span className="text-2xl" aria-hidden="true">
                    {pendingStatusChange.status === "ENABLED" ? "▶" : "Ⅱ"}
                  </span>
                </div>

                <div className="min-w-0 flex-1">
                  <h2
                    id="campaign-status-dialog-title"
                    className="text-xl font-black tracking-tight text-slate-950 dark:text-white"
                  >
                    {pendingStatusChange.status === "ENABLED"
                      ? "Enable campaign?"
                      : "Pause campaign?"}
                  </h2>

                  <p className="mt-1 break-words text-sm font-semibold text-slate-700 dark:text-slate-300">
                    {pendingStatusChange.campaign.name ||
                      "Unnamed campaign"}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setPendingStatusChange(null)}
                  disabled={updatingCampaignId !== null}
                  className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50 dark:hover:bg-white/10 dark:hover:text-white"
                  aria-label="Close confirmation"
                >
                  ✕
                </button>
              </div>

              <p
                id="campaign-status-dialog-description"
                className="mt-5 text-sm leading-6 text-slate-600 dark:text-slate-400"
              >
                {pendingStatusChange.status === "ENABLED"
                  ? "This will enable the campaign in Google Ads. Your ads may begin running and advertising charges may apply."
                  : "This will pause the campaign in Google Ads. Its ads will stop serving once Google Ads processes the change."}
              </p>

              <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-white/10 dark:bg-white/[0.04]">
                <div className="flex items-center justify-between gap-4">
                  <span className="text-sm font-medium text-slate-500 dark:text-slate-400">
                    Daily budget
                  </span>

                  <span className="text-base font-black text-slate-900 dark:text-white">
                    {formatCurrency(
                      pendingStatusChange.campaign.daily_budget !== null
                        ? Number(
                            pendingStatusChange.campaign.daily_budget,
                          )
                        : null,
                      (() => {
                        const account =
                          pendingStatusChange.campaign.ad_accounts;
                        const selectedAccount = Array.isArray(account)
                          ? account[0]
                          : account;

                        return selectedAccount?.currency_code || "INR";
                      })(),
                    )}
                  </span>
                </div>

                <p className="mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400">
                  {pendingStatusChange.status === "ENABLED"
                    ? "Actual spend depends on your Google Ads billing and campaign settings."
                    : "Pausing does not cancel charges already incurred."}
                </p>
              </div>

              <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  disabled={updatingCampaignId !== null}
                  onClick={() => setPendingStatusChange(null)}
                  className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 text-sm font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-white/10 dark:bg-transparent dark:text-slate-300 dark:hover:bg-white/5"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  disabled={updatingCampaignId !== null}
                  onClick={() =>
                    updateCampaignStatus(
                      pendingStatusChange.campaign,
                      pendingStatusChange.status,
                    )
                  }
                  className={`inline-flex h-11 items-center justify-center gap-2 rounded-xl px-5 text-sm font-bold text-white shadow-sm transition disabled:cursor-not-allowed disabled:opacity-60 ${
                    pendingStatusChange.status === "ENABLED"
                      ? "bg-emerald-600 hover:bg-emerald-700"
                      : "bg-amber-600 hover:bg-amber-700"
                  }`}
                >
                  {updatingCampaignId === pendingStatusChange.campaign.id
                    ? "Updating..."
                    : pendingStatusChange.status === "ENABLED"
                      ? "Enable campaign"
                      : "Pause campaign"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}