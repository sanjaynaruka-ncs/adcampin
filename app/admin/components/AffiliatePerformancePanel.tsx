"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, RefreshCw, X } from "lucide-react";

type AffiliateReferral = {
  id: string;
  userId: string;
  referredAt: string;
  firstPaymentAt: string | null;
  commissionEligibleUntil: string | null;
  hasPaid: boolean;
  currentPlan: string;
  planExpiresAt: string | null;
  commissions: unknown[];
};

type AffiliateCommission = {
  id: string;
  created_at: string;
  plan: string | null;
  billing: string | null;
  base_amount_paise: number | null;
  remainingAmountPaise: number | null;
  status: string;
  hold_until: string | null;
};

type AffiliatePayout = {
  id: string;
  created_at: string;
  amount_paise: number | null;
  payout_currency: string | null;
  ledger_currency: string | null;
  status: string;
  payment_reference: string | null;
  paid_at: string | null;
};

type PerformanceData = {
  success: boolean;
  error?: string;
  affiliate: {
    id: string;
    affiliate_code: string | null;
    status: string;
    display_name: string;
    email: string;
    country: string | null;
  };
  summary: {
    totalClicks: number;
    totalReferrals: number;
    payingReferrals: number;
    totalCommissionPaise: number;
    totalReversedPaise: number;
    onHoldPaise: number;
    availablePaise: number;
    paidCommissionPaise: number;
    paidCommissionItemsPaise: number;
    outstandingRecoveryPaise: number;
    netEligiblePaise: number;
    payoutMinimumPaise: number;
    totalPayoutPaise: number;
  };
  recentClicks: {
    id: string;
    clicked_at: string;
    landing_path: string | null;
  }[];
  referrals: AffiliateReferral[];
  commissions: AffiliateCommission[];
  payouts: AffiliatePayout[];
  balanceLedger: unknown[];
};

type Props = {
  affiliateId: string;
  onClose: () => void;
};

function formatMoney(paise: number | null | undefined) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(paise || 0) / 100);
}

function formatDate(value: string | null | undefined) {
  if (!value) return "—";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "—"
    : new Intl.DateTimeFormat("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(date);
}

function statusClass(status: string) {
  switch (status) {
    case "paid":
    case "approved":
      return "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400";
    case "pending":
    case "on_hold":
      return "bg-amber-100 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400";
    case "reversed":
    case "failed":
    case "cancelled":
      return "bg-red-100 text-red-700 dark:bg-red-500/10 dark:text-red-400";
    default:
      return "bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300";
  }
}

function Metric({
  label,
  value,
  description,
}: {
  label: string;
  value: string | number;
  description?: string;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-[#080b12]">
      <p className="text-xs text-slate-500 dark:text-slate-400">{label}</p>
      <p className="mt-2 text-xl font-bold">{value}</p>
      {description && (
        <p className="mt-1 text-xs text-slate-500">{description}</p>
      )}
    </div>
  );
}

export default function AffiliatePerformancePanel({
  affiliateId,
  onClose,
}: Props) {
  const [data, setData] = useState<PerformanceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadPerformance = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(
        `/api/admin/affiliates/performance?affiliateId=${encodeURIComponent(affiliateId)}`,
        { cache: "no-store" },
      );

      const result = (await response.json()) as PerformanceData;

      if (!response.ok || !result.success) {
        throw new Error(result.error || "Unable to load affiliate performance");
      }

      setData(result);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load affiliate performance",
      );
    } finally {
      setLoading(false);
    }
  }, [affiliateId]);

  useEffect(() => {
    void loadPerformance();
  }, [loadPerformance]);

  const cardClass =
    "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#10151f]";

  return (
    <section className={cardClass}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-xl font-bold">Affiliate Performance</h2>
          <p className="mt-1 text-sm text-slate-500">
            {data?.affiliate.display_name || "Loading affiliate..."}
            {data?.affiliate.affiliate_code
              ? ` · ${data.affiliate.affiliate_code}`
              : ""}
          </p>
          {data?.affiliate.email && (
            <p className="mt-1 text-xs text-slate-500">
              {data.affiliate.email}
            </p>
          )}
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={loadPerformance}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold hover:bg-slate-50 disabled:opacity-50 dark:border-white/10 dark:hover:bg-white/5"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>

          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 dark:border-white/10 dark:hover:bg-white/10"
            aria-label="Close performance"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {loading && !data ? (
        <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin" />
          Loading affiliate performance...
        </div>
      ) : error ? (
        <div className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">
          {error}
        </div>
      ) : data ? (
        <>
          <div className="mt-6">
            <h3 className="mb-3 text-sm font-bold">Referral performance</h3>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <Metric label="Total Link Clicks" value={data.summary.totalClicks} />
              <Metric label="Total Referrals" value={data.summary.totalReferrals} />
              <Metric label="Paying Subscribers" value={data.summary.payingReferrals} />
              <Metric
                label="Click-to-Referral Rate"
                value={
                  data.summary.totalClicks
                    ? `${((data.summary.totalReferrals / data.summary.totalClicks) * 100).toFixed(1)}%`
                    : "0%"
                }
              />
            </div>
          </div>

          <div className="mt-7">
            <h3 className="mb-3 text-sm font-bold">Commission overview</h3>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <Metric label="Total Commission Generated" value={formatMoney(data.summary.totalCommissionPaise)} />
              <Metric label="Reversed Commission" value={formatMoney(data.summary.totalReversedPaise)} />
              <Metric label="Commission on Hold" value={formatMoney(data.summary.onHoldPaise)} />
              <Metric label="Available Commission" value={formatMoney(data.summary.availablePaise)} />
              <Metric label="Paid Commission" value={formatMoney(data.summary.paidCommissionItemsPaise)} />
              <Metric label="Outstanding Recovery" value={formatMoney(data.summary.outstandingRecoveryPaise)} />
              <Metric label="Net Eligible for Payout" value={formatMoney(data.summary.netEligiblePaise)} />
              <Metric label="Total Payouts Made" value={formatMoney(data.summary.totalPayoutPaise)} />
            </div>
            <p className="mt-3 text-xs text-slate-500">
              Minimum payout: {formatMoney(data.summary.payoutMinimumPaise)}.
              Net eligibility is indicative; the payout processing system remains authoritative.
            </p>
          </div>

          <div className="mt-7">
            <h3 className="mb-3 text-sm font-bold">Referred subscribers</h3>
            {data.referrals.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500 dark:border-white/10">
                No referrals yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[700px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs text-slate-400 dark:border-white/10">
                      <th className="px-3 py-3">Referred User ID</th>
                      <th className="px-3 py-3">Referral Date</th>
                      <th className="px-3 py-3">Current Plan</th>
                      <th className="px-3 py-3">First Payment</th>
                      <th className="px-3 py-3">Eligibility Until</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.referrals.map((referral) => (
                      <tr key={referral.id} className="border-b border-slate-100 dark:border-white/5">
                        <td className="px-3 py-4 font-mono text-xs">
                          {referral.userId}
                        </td>
                        <td className="px-3 py-4">{formatDate(referral.referredAt)}</td>
                        <td className="px-3 py-4 font-semibold">{referral.currentPlan}</td>
                        <td className="px-3 py-4">{formatDate(referral.firstPaymentAt)}</td>
                        <td className="px-3 py-4">{formatDate(referral.commissionEligibleUntil)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="mt-7">
            <h3 className="mb-3 text-sm font-bold">Commission transactions</h3>
            {data.commissions.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500 dark:border-white/10">
                No commission transactions yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[750px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs text-slate-400 dark:border-white/10">
                      <th className="px-3 py-3">Date</th>
                      <th className="px-3 py-3">Plan</th>
                      <th className="px-3 py-3">Billing</th>
                      <th className="px-3 py-3">Base Amount</th>
                      <th className="px-3 py-3">Commission</th>
                      <th className="px-3 py-3">Status</th>
                      <th className="px-3 py-3">Hold Until</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.commissions.map((commission) => (
                      <tr key={commission.id} className="border-b border-slate-100 dark:border-white/5">
                        <td className="px-3 py-4">{formatDate(commission.created_at)}</td>
                        <td className="px-3 py-4 font-semibold">{commission.plan || "—"}</td>
                        <td className="px-3 py-4">{commission.billing || "—"}</td>
                        <td className="px-3 py-4">{formatMoney(commission.base_amount_paise)}</td>
                        <td className="px-3 py-4 font-semibold">{formatMoney(commission.remainingAmountPaise)}</td>
                        <td className="px-3 py-4">
                          <span className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${statusClass(commission.status)}`}>
                            {commission.status}
                          </span>
                        </td>
                        <td className="px-3 py-4">{formatDate(commission.hold_until)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="mt-7">
            <h3 className="mb-3 text-sm font-bold">Payout history</h3>
            {data.payouts.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500 dark:border-white/10">
                No payouts yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[650px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs text-slate-400 dark:border-white/10">
                      <th className="px-3 py-3">Date</th>
                      <th className="px-3 py-3">Amount</th>
                      <th className="px-3 py-3">Currency</th>
                      <th className="px-3 py-3">Status</th>
                      <th className="px-3 py-3">Payment Reference</th>
                      <th className="px-3 py-3">Paid At</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.payouts.map((payout) => (
                      <tr key={payout.id} className="border-b border-slate-100 dark:border-white/5">
                        <td className="px-3 py-4">{formatDate(payout.created_at)}</td>
                        <td className="px-3 py-4 font-semibold">{formatMoney(payout.amount_paise)}</td>
                        <td className="px-3 py-4">{payout.payout_currency || payout.ledger_currency || "INR"}</td>
                        <td className="px-3 py-4">
                          <span className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${statusClass(payout.status)}`}>
                            {payout.status}
                          </span>
                        </td>
                        <td className="px-3 py-4">{payout.payment_reference || "—"}</td>
                        <td className="px-3 py-4">{formatDate(payout.paid_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="mt-7">
            <h3 className="mb-3 text-sm font-bold">Recent link clicks</h3>
            {data.recentClicks.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500 dark:border-white/10">
                No link clicks recorded yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[500px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs text-slate-400 dark:border-white/10">
                      <th className="px-3 py-3">Clicked At</th>
                      <th className="px-3 py-3">Landing Page</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.recentClicks.map((click) => (
                      <tr key={click.id} className="border-b border-slate-100 dark:border-white/5">
                        <td className="px-3 py-4">{formatDate(click.clicked_at)}</td>
                        <td className="px-3 py-4 font-mono text-xs">{click.landing_path || "/"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      ) : null}
    </section>
  );
}