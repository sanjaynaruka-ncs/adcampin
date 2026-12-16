"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Clock3,
  Loader2,
  Mail,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from "lucide-react";

type PayoutProfile = {
  affiliateId: string;
  affiliate: {
    id: string;
    display_name: string;
    email: string;
    country: string | null;
    status: string;
  } | null;
  payoutMethod: "indian_bank" | "paypal";
  maskedIdentifier: string;
  status: "pending" | "verified" | "rejected";
  submittedAt: string;
  reviewedAt: string | null;
  reviewNotes: string | null;
  details: {
    accountHolderName?: string;
    bankName?: string;
    accountNumber?: string;
    ifscCode?: string;
    paypalEmail?: string;
  };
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
    case "verified":
      return "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400";
    case "rejected":
      return "bg-red-100 text-red-700 dark:bg-red-500/10 dark:text-red-400";
    default:
      return "bg-amber-100 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400";
  }
}

export default function AffiliatePayoutProfilesPanel() {
  const [profiles, setProfiles] = useState<PayoutProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadProfiles = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(
        "/api/admin/affiliates/payout-profiles",
        { cache: "no-store" },
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || "Unable to load payout profiles");
      }

      setProfiles(result.profiles ?? []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load payout profiles",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProfiles();
  }, [loadProfiles]);

  async function reviewProfile(
    affiliateId: string,
    status: "verified" | "rejected",
  ) {
    if (processingId) return;

    setProcessingId(affiliateId);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        "/api/admin/affiliates/payout-profiles",
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            affiliateId,
            status,
            reviewNotes: notes[affiliateId] || "",
          }),
        },
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || "Unable to review payout profile");
      }

      setSuccess(result.message || "Payout profile updated");
      await loadProfiles();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to review payout profile",
      );
    } finally {
      setProcessingId(null);
    }
  }

  const pendingCount = profiles.filter(
    (profile) => profile.status === "pending",
  ).length;

  return (
    <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#10151f]">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-bold">
            Payout Profile Verification
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Review affiliate bank and PayPal payment details.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-700 dark:bg-amber-500/10 dark:text-amber-400">
            {pendingCount} pending
          </span>

          <button
            type="button"
            onClick={loadProfiles}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50 dark:border-white/10 dark:hover:bg-white/5"
          >
            <RefreshCw
              className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
            />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">
          {error}
        </div>
      )}

      {success && (
        <div className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
          {success}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin" />
          Loading payout profiles...
        </div>
      ) : profiles.length === 0 ? (
        <p className="py-10 text-center text-sm text-slate-500">
          No payout profiles have been submitted yet.
        </p>
      ) : (
        <div className="space-y-4">
          {profiles.map((profile) => {
            const affiliate = profile.affiliate;
            const isProcessing = processingId === profile.affiliateId;

            return (
              <div
                key={profile.affiliateId}
                className="rounded-xl border border-slate-200 p-4 dark:border-white/10"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <p className="font-semibold">
                      {affiliate?.display_name || "Unknown affiliate"}
                    </p>
                    <p className="mt-1 text-sm text-slate-500">
                      {affiliate?.email || "—"}
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      {affiliate?.country || "Country unavailable"}
                    </p>
                  </div>

                  <span
                    className={`w-fit rounded-full px-3 py-1 text-xs font-semibold capitalize ${statusClass(profile.status)}`}
                  >
                    {profile.status}
                  </span>
                </div>

                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div>
                    <p className="text-xs text-slate-400">
                      Payout method
                    </p>
                    <p className="mt-1 text-sm font-semibold">
                      {profile.payoutMethod === "indian_bank"
                        ? "Indian bank account"
                        : "PayPal"}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-slate-400">
                      Submitted identifier
                    </p>
                    <p className="mt-1 text-sm font-semibold">
                      {profile.maskedIdentifier}
                    </p>
                  </div>

                  {profile.payoutMethod === "indian_bank" ? (
                    <>
                      <div>
                        <p className="text-xs text-slate-400">
                          Account holder
                        </p>
                        <p className="mt-1 text-sm font-medium">
                          {profile.details.accountHolderName}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs text-slate-400">
                          Bank name
                        </p>
                        <p className="mt-1 text-sm font-medium">
                          {profile.details.bankName}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs text-slate-400">
                          Account number
                        </p>
                        <p className="mt-1 break-all font-mono text-sm font-medium">
                          {profile.details.accountNumber}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs text-slate-400">
                          IFSC code
                        </p>
                        <p className="mt-1 font-mono text-sm font-medium">
                          {profile.details.ifscCode}
                        </p>
                      </div>
                    </>
                  ) : (
                    <div className="sm:col-span-2">
                      <p className="text-xs text-slate-400">
                        PayPal receiving email
                      </p>
                      <p className="mt-1 flex items-center gap-2 break-all text-sm font-medium">
                        <Mail className="h-4 w-4 shrink-0" />
                        {profile.details.paypalEmail}
                      </p>
                    </div>
                  )}

                  <div>
                    <p className="text-xs text-slate-400">
                      Submitted
                    </p>
                    <p className="mt-1 text-sm">
                      {formatDate(profile.submittedAt)}
                    </p>
                  </div>

                  {profile.reviewedAt && (
                    <div>
                      <p className="text-xs text-slate-400">
                        Last reviewed
                      </p>
                      <p className="mt-1 text-sm">
                        {formatDate(profile.reviewedAt)}
                      </p>
                    </div>
                  )}
                </div>

                {profile.reviewNotes && (
                  <div className="mt-4 rounded-lg bg-slate-50 p-3 text-sm dark:bg-white/5">
                    <p className="font-semibold">Previous review note</p>
                    <p className="mt-1 whitespace-pre-wrap text-slate-600 dark:text-slate-300">
                      {profile.reviewNotes}
                    </p>
                  </div>
                )}

                {profile.status === "pending" && (
                  <div className="mt-5 border-t border-slate-200 pt-4 dark:border-white/10">
                    <label className="mb-2 block text-sm font-semibold">
                      Review note (optional)
                    </label>

                    <textarea
                      rows={2}
                      maxLength={1000}
                      value={notes[profile.affiliateId] || ""}
                      onChange={(event) =>
                        setNotes((current) => ({
                          ...current,
                          [profile.affiliateId]: event.target.value,
                        }))
                      }
                      placeholder="Add a note for this verification decision..."
                      className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm dark:border-white/10 dark:bg-[#080b12]"
                    />

                    <div className="mt-3 flex flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          reviewProfile(profile.affiliateId, "verified")
                        }
                        disabled={Boolean(processingId)}
                        className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        {isProcessing ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <ShieldCheck className="h-4 w-4" />
                        )}
                        Verify details
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          reviewProfile(profile.affiliateId, "rejected")
                        }
                        disabled={Boolean(processingId)}
                        className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                      >
                        <XCircle className="h-4 w-4" />
                        Reject details
                      </button>
                    </div>
                  </div>
                )}

                {profile.status === "verified" && (
                  <p className="mt-4 flex items-center gap-2 text-sm font-medium text-emerald-600">
                    <CheckCircle2 className="h-4 w-4" />
                    Payment details verified
                  </p>
                )}

                {profile.status === "rejected" && (
                  <p className="mt-4 flex items-center gap-2 text-sm font-medium text-red-600">
                    <Clock3 className="h-4 w-4" />
                    Waiting for affiliate to submit corrected details
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}