"use client";

import { useEffect, useState } from "react";

type CampaignPlan = {
  recommended_campaign_type?: string;
  [key: string]: unknown;
};

type CampaignBuild = {
  campaign_type?: string;
  campaign_name?: string;
  objective?: string;
  daily_budget?: number | string;
  auto_pause_enabled?: boolean;
  bidding_strategy?: string;
  target_location?: string;
  targeting_strategy?: string;
  keyword_strategy?: string;
  devices?: string[];
  networks?: string[];
  required_assets?: string[];
  recommended_assets?: string[];
  setup_steps?: string[];
  warnings?: string[];
  ready_for_review?: boolean;
  [key: string]: unknown;
};

type CampaignData = {
  plan: CampaignPlan;
  build: CampaignBuild;
  campaignDurationDays?: number;
};

type CampaignCreationResponse = {
  success?: boolean;
  userMessage?: string;
  error?: string;
};

export default function CampaignReviewPage() {
  const [data, setData] = useState<CampaignData | null>(null);

  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");

  useEffect(() => {
    const stored = sessionStorage.getItem(
      "adcampin_campaign_build",
    );

    if (!stored) {
      window.location.href =
        "/dashboard/create-campaign";
      return;
    }

    try {
      const parsed = JSON.parse(stored);

      if (!parsed?.plan || !parsed?.build) {
        throw new Error(
          "Invalid campaign build data.",
        );
      }

      setData(parsed);
    } catch {
      sessionStorage.removeItem(
        "adcampin_campaign_build",
      );

      window.location.href =
        "/dashboard/create-campaign";
    }
  }, []);

  async function handleCreateCampaign() {
    if (!data || creating) {
      return;
    }

    setCreateError("");
    setCreating(true);

    try {
      if (!data.plan || !data.build) {
        throw new Error(
          "Campaign data is missing. Please return to campaign creation and try again.",
        );
      }

      const requestedCampaignType = String(
        data.plan.recommended_campaign_type ??
          data.build.campaign_type ??
          "",
      )
        .trim()
        .toLowerCase()
        .replace(/[_-]+/g, " ");

      if (
        requestedCampaignType.includes("performance max") ||
        requestedCampaignType === "pmax"
      ) {
        throw new Error(
          "Performance Max campaign creation is not enabled. You can review its assets, but no campaign or budget can be created.",
        );
      }

      if (data.build.ready_for_review !== true) {
        throw new Error(
          "This campaign is not ready for creation. Please return to campaign creation and run the campaign analysis again.",
        );
      }

      const response = await fetch(
        "/api/ad-manager/google/create-campaign",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            plan: data.plan,
            build: data.build,
            campaignDurationDays:
              data.campaignDurationDays ?? null,
            idempotencyKey: crypto.randomUUID(),
          }),
        },
      );

      let result: CampaignCreationResponse | null = null;

      try {
        result = (await response.json()) as CampaignCreationResponse;
      } catch {
        throw new Error(
          "The campaign creation service returned an invalid response.",
        );
      }

    if (!response.ok || !result?.success) {
      throw new Error(
        result?.userMessage ||
          result?.error ||
          "Unable to create the campaign.",
      );
    }
      sessionStorage.removeItem(
        "adcampin_campaign_build",
      );

    window.location.href =
      "/dashboard/campaigns?campaign_created=1";
    } catch (error) {
      setCreateError(
        error instanceof Error
          ? error.message
          : "Unable to create the campaign.",
      );
    } finally {
      setCreating(false);
    }
  }

  if (!data) {
    return (
      <main className="min-h-screen bg-slate-50 p-8 dark:bg-slate-950">
        <div className="mx-auto max-w-5xl">
          <div className="rounded-2xl border border-slate-200 bg-white p-8 dark:border-slate-800 dark:bg-slate-900">
            Loading campaign review...
          </div>
        </div>
      </main>
    );
  }

  const {
    plan,
    build,
    campaignDurationDays,
  } = data;

  const requestedCampaignType = String(
    plan.recommended_campaign_type ?? build.campaign_type ?? "",
  )
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, " ");

  const isPerformanceMaxCampaign =
    requestedCampaignType.includes("performance max") ||
    requestedCampaignType === "pmax";

  return (
    <main className="min-h-screen bg-slate-50 p-6 dark:bg-slate-950">
      <div className="mx-auto max-w-5xl space-y-6">
        <div>
          <p className="text-sm font-semibold text-slate-500">
            AdCampin
          </p>

          <h1 className="mt-1 text-3xl font-bold text-slate-950 dark:text-white">
            Campaign Review
          </h1>

          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            Your approved strategy has been converted into a
            campaign setup. Review everything before creating
            or launching the campaign.
          </p>
        </div>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-lg font-bold text-slate-950 dark:text-white">
            Campaign
          </h2>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-xs text-slate-500">
                Campaign name
              </p>

              <p className="mt-1 font-semibold">
                {build.campaign_name}
              </p>
            </div>

            <div>
              <p className="text-xs text-slate-500">
                Campaign type
              </p>

              <p className="mt-1 font-semibold">
                {build.campaign_type}
              </p>
            </div>

            <div>
              <p className="text-xs text-slate-500">
                Objective
              </p>

              <p className="mt-1 font-semibold">
                {build.objective}
              </p>
            </div>

            <div>
              <p className="text-xs text-slate-500">
                Daily budget
              </p>

              <p className="mt-1 font-semibold">
                ₹{build.daily_budget}
              </p>
            </div>

            <div>
              <p className="text-xs text-slate-500">
                Campaign duration
              </p>

              <p className="mt-1 font-semibold">
                {campaignDurationDays} days
              </p>
            </div>

            <div>
              <p className="text-xs text-slate-500">
                Google Ads end date
              </p>

              <p className="mt-1 font-semibold">
                None
              </p>
            </div>

            <div>
              <p className="text-xs text-slate-500">
                AdCampin auto-pause
              </p>

              <p className="mt-1 font-semibold">
                {build.auto_pause_enabled === true
                  ? "Enabled"
                  : "Not enabled"}
              </p>
            </div>

            {!isPerformanceMaxCampaign && (
              <div>
                <p className="text-xs text-slate-500">
                  Bidding
                </p>

                <p className="mt-1 font-semibold">
                  {build.bidding_strategy}
                </p>
              </div>
            )}

            <div>
              <p className="text-xs text-slate-500">
                Target location
              </p>

              <p className="mt-1 font-semibold">
                {build.target_location}
              </p>
            </div>
          </div>
        </section>

        {!isPerformanceMaxCampaign && (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-lg font-bold text-slate-950 dark:text-white">
              AI Strategy
            </h2>

            <div className="mt-5 space-y-4">
              <div>
                <p className="text-xs text-slate-500">
                  Targeting strategy
                </p>

                <p className="mt-1">
                  {build.targeting_strategy}
                </p>
              </div>

              <div>
                <p className="text-xs text-slate-500">
                  Keyword strategy
                </p>

                <p className="mt-1">
                  {build.keyword_strategy}
                </p>
              </div>

              <div>
                <p className="text-xs text-slate-500">
                  Devices
                </p>

                <div className="mt-2 flex flex-wrap gap-2">
                  {(build.devices || []).map(
                    (item: string) => (
                      <span
                        key={item}
                        className="rounded-full bg-slate-100 px-3 py-1 text-sm dark:bg-slate-800"
                      >
                        {item}
                      </span>
                    ),
                  )}
                </div>
              </div>

              <div>
                <p className="text-xs text-slate-500">
                  Networks
                </p>

                <div className="mt-2 flex flex-wrap gap-2">
                  {(build.networks || []).map(
                    (item: string) => (
                      <span
                        key={item}
                        className="rounded-full bg-slate-100 px-3 py-1 text-sm dark:bg-slate-800"
                      >
                        {item}
                      </span>
                    ),
                  )}
                </div>
              </div>
            </div>
          </section>
        )}

        <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-lg font-bold text-slate-950 dark:text-white">
            Required Assets
          </h2>

          <div className="mt-4 space-y-2">
            {(build.required_assets || []).map(
              (item: string) => (
                <div
                  key={item}
                  className="rounded-xl bg-slate-50 px-4 py-3 text-sm dark:bg-slate-800"
                >
                  {item}
                </div>
              ),
            )}
          </div>
        </section>

        {!isPerformanceMaxCampaign && (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-lg font-bold text-slate-950 dark:text-white">
              Recommended Assets
            </h2>

            <div className="mt-4 space-y-2">
              {(build.recommended_assets || []).map(
                (item: string) => (
                  <div
                    key={item}
                    className="rounded-xl bg-slate-50 px-4 py-3 text-sm dark:bg-slate-800"
                  >
                    {item}
                  </div>
                ),
              )}
            </div>
          </section>
        )}

        <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
                  {!isPerformanceMaxCampaign && (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-lg font-bold text-slate-950 dark:text-white">
              Campaign Setup
            </h2>

            <div className="mt-4 space-y-3">
              {(build.setup_steps || []).map(
                (item: string, index: number) => (
                  <div
                    key={`${index}-${item}`}
                    className="flex gap-3 rounded-xl bg-slate-50 px-4 py-3 text-sm dark:bg-slate-800"
                  >
                    <span className="font-bold">
                      {index + 1}.
                    </span>

                    <span>{item}</span>
                  </div>
                ),
              )}
            </div>
          </section>
        )}
        </section>

            {build.warnings && build.warnings.length > 0 && (
              <section className="rounded-2xl border border-amber-200 bg-amber-50 p-6 dark:border-amber-900 dark:bg-amber-950/30">
                <h2 className="text-lg font-bold text-amber-900 dark:text-amber-300">
                  Before You Continue
                </h2>

                <div className="mt-4 space-y-2">
                  {build.warnings.map(
                    (item: string) => (
                  <div
                    key={item}
                    className="text-sm text-amber-800 dark:text-amber-300"
                  >
                    • {item}
                  </div>
                ),
              )}
            </div>
          </section>
        )}

        <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-bold text-slate-950 dark:text-white">
                {isPerformanceMaxCampaign
                  ? "Performance Max asset review"
                  : "Ready to create this campaign?"}
              </h2>

              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                {isPerformanceMaxCampaign
                  ? "Your Performance Max assets can be reviewed here. Campaign creation is not enabled, and no Google Ads campaign or budget will be created."
                  : "AdCampin will create the campaign in Google Ads as paused. It will not start serving ads yet."}
              </p>

              {createError && (
                <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/20 dark:text-red-300">
                  {createError}
                </div>
              )}
            </div>

            {!isPerformanceMaxCampaign && (
              <button
                type="button"
                onClick={handleCreateCampaign}
                disabled={creating}
                className="rounded-xl bg-slate-950 px-6 py-3 font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-200"
              >
                {creating
                  ? "Creating Campaign..."
                  : "Create Campaign →"}
              </button>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}