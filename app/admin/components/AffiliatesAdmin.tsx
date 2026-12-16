"use client";

import { useCallback, useEffect, useState } from "react";
import AffiliatePerformancePanel from "./AffiliatePerformancePanel";
import AffiliatePayoutProfilesPanel from "./AffiliatePayoutProfilesPanel";
import AffiliateSupportAdmin from "./AffiliateSupportAdmin";
import {
  CheckCircle2,
  Clock3,
  Globe,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Users,
  XCircle,
} from "lucide-react";

type Affiliate = {
  id: string;
  affiliate_code: string | null;
  status: string;
  display_name: string;
  email: string;
  country: string | null;
  whatsapp_number: string | null;
  whatsapp_consent: boolean;
  whatsapp_consent_at: string | null;
  website: string | null;
  promotion_method: string | null;
  audience_description: string | null;
  applied_at: string;
  reviewed_at: string | null;
  rejection_reason: string | null;
  referral_count: number;
};

type Summary = {
  total: number;
  pending: number;
  approved: number;
  rejected: number;
  suspended: number;
};

const initialSummary: Summary = {
  total: 0,
  pending: 0,
  approved: 0,
  rejected: 0,
  suspended: 0,
};

function formatDate(value: string | null) {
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
    case "approved":
      return "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400";
    case "rejected":
      return "bg-red-100 text-red-700 dark:bg-red-500/10 dark:text-red-400";
    case "pending":
      return "bg-amber-100 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400";
    case "suspended":
      return "bg-slate-200 text-slate-700 dark:bg-white/10 dark:text-slate-300";
    default:
      return "bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300";
  }
}

export default function AffiliatesAdmin() {
  const [affiliates, setAffiliates] = useState<Affiliate[]>([]);
  const [summary, setSummary] = useState<Summary>(initialSummary);
const [selected, setSelected] = useState<Affiliate | null>(null);
const [performanceAffiliateId, setPerformanceAffiliateId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");
  const [filter, setFilter] = useState("all");

  const loadAffiliates = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/admin/affiliates", {
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || "Unable to load affiliates");
      }

      setAffiliates(result.affiliates || []);
      setSummary(result.summary || initialSummary);

      setSelected((current) => {
        if (!current) return null;

        return (
          result.affiliates.find(
            (affiliate: Affiliate) => affiliate.id === current.id,
          ) || null
        );
      });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Unable to load affiliates";
      setError(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAffiliates();
  }, [loadAffiliates]);

  async function updateStatus(
    status: "approved" | "rejected" | "suspended",
  ) {
    if (!selected || processing) return;

    if (status === "rejected" && !rejectionReason.trim()) {
      setError("Please enter a reason for rejecting this application.");
      return;
    }

    setProcessing(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch("/api/admin/affiliates", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          affiliateId: selected.id,
          status,
          rejectionReason:
            status === "rejected" ? rejectionReason.trim() : undefined,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || "Unable to update affiliate");
      }

      setSuccess(result.message || "Affiliate updated successfully.");
      setRejectionReason("");

      if (status === "approved") {
        setSelected(null);
      }

      await loadAffiliates();
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Unable to update affiliate";
      setError(message);
    } finally {
      setProcessing(false);
    }
  }

  const filteredAffiliates =
    filter === "all"
      ? affiliates
      : affiliates.filter((affiliate) => affiliate.status === filter);

  const cardClass =
    "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#10151f]";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold">Affiliate Management</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Review applications and manage AdCampin affiliates.
          </p>
        </div>

        <button
          onClick={loadAffiliates}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50 dark:border-white/10 dark:hover:bg-white/5"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 p-4 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">
          {error}
        </div>
      )}

      {success && (
        <div className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
          {success}
        </div>
      )}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {[
          { label: "Total", value: summary.total, icon: Users },
          { label: "Pending", value: summary.pending, icon: Clock3 },
          { label: "Approved", value: summary.approved, icon: CheckCircle2 },
          { label: "Rejected", value: summary.rejected, icon: XCircle },
          { label: "Suspended", value: summary.suspended, icon: ShieldCheck },
        ].map((item) => (
          <div key={item.label} className={cardClass}>
            <item.icon className="h-5 w-5 text-blue-600" />
            <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
              {item.label}
            </p>
            <p className="mt-1 text-2xl font-bold">{item.value}</p>
          </div>
        ))}
      </section>

      <section className={cardClass}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-lg font-bold">Affiliate applications</h2>

          <select
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#080b12]"
          >
            <option value="all">All applications</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="suspended">Suspended</option>
          </select>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin" />
            Loading applications...
          </div>
        ) : filteredAffiliates.length === 0 ? (
          <p className="py-16 text-center text-sm text-slate-500">
            No affiliate applications found.
          </p>
        ) : (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[850px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-400 dark:border-white/10">
                  <th className="px-3 py-3">Applicant</th>
                  <th className="px-3 py-3">Country</th>
                  <th className="px-3 py-3">Applied</th>
                  <th className="px-3 py-3">Referrals</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3">Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredAffiliates.map((affiliate) => (
                  <tr
                    key={affiliate.id}
                    className="border-b border-slate-100 dark:border-white/5"
                  >
                    <td className="px-3 py-4">
                      <p className="font-semibold">{affiliate.display_name}</p>
                      <p className="mt-1 text-xs text-slate-500">
                        {affiliate.email}
                      </p>
                    </td>
                    <td className="px-3 py-4">
                      {affiliate.country || "—"}
                    </td>
                    <td className="px-3 py-4 text-slate-500">
                      {formatDate(affiliate.applied_at)}
                    </td>
                    <td className="px-3 py-4">
                      {affiliate.referral_count}
                    </td>
                    <td className="px-3 py-4">
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${statusClass(affiliate.status)}`}
                      >
                        {affiliate.status}
                      </span>
                    </td>
                    <td className="px-3 py-4">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => {
                            setSelected(affiliate);
                            setPerformanceAffiliateId(null);
                            setRejectionReason("");
                            setError("");
                            setSuccess("");
                          }}
                          className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-white/10 dark:hover:bg-white/5"
                        >
                          Review
                        </button>

                        {affiliate.status === "approved" && (
                          <button
                            onClick={() => {
                              setSelected(null);
                              setPerformanceAffiliateId(affiliate.id);
                              setError("");
                              setSuccess("");
                            }}
                            className="rounded-lg border border-blue-200 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-50 dark:border-blue-500/30 dark:text-blue-400 dark:hover:bg-blue-500/10"
                          >
                            Performance
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <AffiliatePayoutProfilesPanel />

      <AffiliateSupportAdmin />

      {selected && (
        <section className={cardClass}>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 className="text-xl font-bold">
                {selected.display_name}
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                {selected.email}
              </p>
            </div>

            <div className="flex items-center gap-3">
              <span
                className={`w-fit rounded-full px-3 py-1 text-xs font-semibold capitalize ${statusClass(selected.status)}`}
              >
                {selected.status}
              </span>

              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close affiliate details"
                title="Close"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:border-white/10 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
              >
                <XCircle className="h-5 w-5" />
              </button>
            </div>
          </div>

          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            <div>
              <p className="text-xs text-slate-400">Country</p>
              <p className="mt-1 font-medium">{selected.country || "—"}</p>
            </div>

            <div>
              <p className="text-xs text-slate-400">Website / Social profile</p>
              {selected.website ? (
                <a
                  href={selected.website}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1 inline-flex items-center gap-1 break-all font-medium text-blue-600 hover:underline"
                >
                  <Globe className="h-4 w-4 shrink-0" />
                  {selected.website}
                </a>
              ) : (
                <p className="mt-1">—</p>
              )}
            </div>

            <div className="sm:col-span-2">
              <p className="text-xs text-slate-400">How they will promote AdCampin</p>
              <p className="mt-1 whitespace-pre-wrap text-sm">
                {selected.promotion_method || "Not provided"}
              </p>
            </div>

            <div className="sm:col-span-2">
              <p className="text-xs text-slate-400">Audience description</p>
              <p className="mt-1 whitespace-pre-wrap text-sm">
                {selected.audience_description || "Not provided"}
              </p>
            </div>

            <div>
              <p className="text-xs text-slate-400">WhatsApp number</p>
              <p className="mt-1 text-sm font-medium">
                {selected.whatsapp_number || "Not provided"}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {selected.whatsapp_consent
                  ? "WhatsApp contact consent given"
                  : "WhatsApp contact consent not given"}
              </p>
            </div>

            <div>
              <p className="text-xs text-slate-400">Application date</p>
              <p className="mt-1 text-sm">{formatDate(selected.applied_at)}</p>
            </div>

            <div>
              <p className="text-xs text-slate-400">Referral code</p>
              <p className="mt-1 font-mono text-sm">
                {selected.affiliate_code || "Generated on approval"}
              </p>
            </div>
          </div>

          {selected.status === "rejected" && selected.rejection_reason && (
            <div className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">
              <strong>Previous rejection reason:</strong>
              <p className="mt-1">{selected.rejection_reason}</p>
            </div>
          )}

          <div className="mt-7 border-t border-slate-200 pt-5 dark:border-white/10">
            {selected.status === "pending" && (
              <div className="flex flex-col gap-4">
                <div>
                  <label className="mb-2 block text-sm font-semibold">
                    Rejection reason (required when rejecting)
                  </label>
                  <textarea
                    rows={3}
                    maxLength={1000}
                    value={rejectionReason}
                    onChange={(event) =>
                      setRejectionReason(event.target.value)
                    }
                    placeholder="Explain why this application is not approved..."
                    className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm dark:border-white/10 dark:bg-[#080b12]"
                  />
                </div>

                <div className="flex flex-wrap gap-3">
                  <button
                    onClick={() => updateStatus("approved")}
                    disabled={processing}
                    className="rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    {processing ? "Processing..." : "Approve application"}
                  </button>

                  <button
                    onClick={() => updateStatus("rejected")}
                    disabled={processing}
                    className="rounded-xl bg-red-600 px-5 py-3 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                  >
                    Reject application
                  </button>
                </div>
              </div>
            )}

            {selected.status === "approved" && (
              <button
                onClick={() => updateStatus("suspended")}
                disabled={processing}
                className="rounded-xl bg-red-600 px-5 py-3 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
              >
                Suspend affiliate
              </button>
            )}

            {selected.status === "suspended" && (
              <button
                onClick={() => updateStatus("approved")}
                disabled={processing}
                className="rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                Reactivate affiliate
              </button>
            )}
          </div>
        </section>
      )}

      {performanceAffiliateId && (
        <AffiliatePerformancePanel
          affiliateId={performanceAffiliateId}
          onClose={() => setPerformanceAffiliateId(null)}
        />
      )}
    </div>
  );
}