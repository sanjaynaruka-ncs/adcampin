"use client";

import { useEffect, useState } from "react";
import DashboardKpiCards from "./DashboardKpiCards";

type DashboardSummary = {
  activeCampaigns: number;
  totalCampaigns: number;
  totalSpend: number;
  currency: string;
  leads: number;
  hotLeads: number;
};

export default function DashboardLiveData() {
  const [data, setData] = useState<DashboardSummary | null>(null);

  useEffect(() => {
    let cancelled = false;

    fetch("/api/ad-manager/dashboard-summary", {
      cache: "no-store",
    })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error("Unable to load dashboard data.");
        }

        return response.json();
      })
      .then((result) => {
        if (!cancelled) {
          setData(result);
        }
      })
      .catch((error) => {
        console.error("Dashboard live data error:", error);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  if (!data) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="h-32 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-800"
          />
        ))}
      </div>
    );
  }

  return (
    <DashboardKpiCards
      activeCampaigns={data.activeCampaigns}
      totalLeads={data.leads}
      hotLeads={data.hotLeads}
      totalSpend={data.totalSpend}
      currency={data.currency}
    />
  );
}
