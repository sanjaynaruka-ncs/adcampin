
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import AffiliateSupport from "./AffiliateSupport";
import { getNames } from "country-list";
import {
  ArrowRight,
  BadgeCheck,
  Banknote,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Copy,
  Globe2,
  Loader2,
  Megaphone,
  ShieldCheck,
  Users,
  Wallet,
  XCircle,
} from "lucide-react";

type Application = {
  id: string;
  affiliate_code: string;
  status: string;
  display_name: string;
  email: string;
  country: string | null;
  whatsapp_number: string | null;
  whatsapp_consent: boolean;
  website: string | null;
  promotion_method: string | null;
  audience_description: string | null;
  applied_at: string;
  reviewed_at: string | null;
  rejection_reason: string | null;
};

type CommissionRow = {
  id: string;
  plan: string;
  billing: string;
  createdAt: string;
  originalAmountPaise: number;
  reversedAmountPaise: number;
  paid: boolean;
  status: string;
};

type PayoutRow = {
  id: string;
  paidAt: string | null;
  createdAt: string;
  amountPaise: number;
  payoutCurrency: string;
  payoutAmount: string | number | null;
  paymentReference: string | null;
  status: string;
};

type DashboardData = {
  success: boolean;
  hasApplied: boolean;
  affiliate: Application | null;
  referralLink?: string;
  summary?: {
    totalReferrals: number;
    payingReferrals: number;
    totalCommissionsPaise: number;
    totalReversedPaise: number;
    paidCommissionsPaise: number;
    onHoldCommissionsPaise: number;
    availableCommissionsPaise: number;
    outstandingRecoveryPaise: number;
    totalPayoutsPaise: number;
    payoutMinimumPaise: number;
  };
  referrals?: unknown[];
  commissions?: CommissionRow[];
  payouts?: PayoutRow[];
  balanceLedger?: unknown[];
  message?: string;
};

type PayoutProfile = {
  payoutMethod: "indian_bank" | "paypal";
  maskedIdentifier: string;
  status: "pending" | "verified" | "rejected";
  submittedAt: string;
  reviewedAt: string | null;
  reviewNotes: string | null;
};

type PayoutProfileResponse = {
  success: boolean;
  country: "IN" | "INTERNATIONAL";
  requiredPayoutMethod: "indian_bank" | "paypal";
  payoutCurrency: "INR" | "USD";
  minimumPayout: number;
  profile: PayoutProfile | null;
};

const formatINR = (paise: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format((Number(paise) || 0) / 100);

const formatDate = (value?: string | null) => {
  if (!value) return "—";

  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
};

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10 dark:border-white/10 dark:bg-[#0d1119] dark:text-white";
const countryNames = getNames().sort((a, b) => a.localeCompare(b));
const cardClass =
  "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#10151f]";

export default function AffiliatesPage() {
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [copySuccess, setCopySuccess] = useState(false);
  const [pageError, setPageError] = useState("");
  const [applicationError, setApplicationError] = useState("");
  const [payoutProfileError, setPayoutProfileError] = useState("");
  const [, setCopyError] = useState("");
  const [, setSuccess] = useState("");
  const [application, setApplication] = useState<Application | null>(null);
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);

  const [payoutProfile, setPayoutProfile] = useState<PayoutProfileResponse | null>(null);
  const [payoutProfileLoading, setPayoutProfileLoading] = useState(false);
  const [payoutProfileSaving, setPayoutProfileSaving] = useState(false);
  const [editingPayoutProfile, setEditingPayoutProfile] = useState(false);

  const [bankForm, setBankForm] = useState({
    accountHolderName: "",
    bankName: "",
    accountNumber: "",
    confirmAccountNumber: "",
    ifscCode: "",
  });

  const [paypalEmail, setPaypalEmail] = useState("");
  

  const [form, setForm] = useState({
    displayName: "",
    country: "",
    whatsappNumber: "",
    whatsappConsent: false,
    website: "",
    promotionMethod: "",
    audienceDescription: "",
  });

  const [countryOpen, setCountryOpen] = useState(false);

  const filteredCountryNames = countryNames
    .filter((country) =>
      country.toLowerCase().includes(form.country.trim().toLowerCase()),
    )
    .slice(0, 50);

  const loadPortal = useCallback(async () => {
    setLoading(true);
    setPageError("");

    try {
      const response = await fetch("/api/affiliates/application", {
        cache: "no-store",
      });

    if (response.status === 401) {
      window.location.href = "/login?next=%2Faffiliates";
      return;
    }

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || "Unable to load your application");
      }

    const currentApplication = result.application as Application | null;
    setApplication(currentApplication);

      if (currentApplication?.status === "approved") {
        const dashboardResponse = await fetch(
          "/api/affiliates/dashboard",
          { cache: "no-store" },
        );

        const dashboardResult = await dashboardResponse.json();

        if (!dashboardResponse.ok || !dashboardResult.success) {
          throw new Error(
            dashboardResult.error || "Unable to load affiliate dashboard",
          );
        }

        setDashboard(dashboardResult);

        setPayoutProfileLoading(true);

        try {
          const payoutResponse = await fetch(
            "/api/affiliates/payout-profile",
            { cache: "no-store" },
          );

          const payoutResult = await payoutResponse.json();

          if (!payoutResponse.ok || !payoutResult.success) {
            throw new Error(
              payoutResult.error || "Unable to load payout profile",
            );
          }

          setPayoutProfile(payoutResult as PayoutProfileResponse);
        } finally {
          setPayoutProfileLoading(false);
        }
      } else {
        setDashboard(null);
        setPayoutProfile(null);
      }
    } catch (err) {
      setPageError(
        err instanceof Error ? err.message : "Something went wrong",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPortal();
  }, [loadPortal]);


  async function submitApplication(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setApplicationError("");
    setSuccess("");
    setSubmitting(true);

    // Open a tab immediately during the user's click to avoid popup blocking.
    const whatsappWindow = window.open("about:blank", "_blank");

    const whatsappMessage = `Hi AdCampin Team,

I am ${form.displayName.trim()}. I have just submitted my affiliate application.

Please review and approve my application.

Thank you!`;

    const whatsappUrl = `https://wa.me/917014210085?text=${encodeURIComponent(
      whatsappMessage,
    )}`;

    try {
      const response = await fetch("/api/affiliates/application", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || "Unable to submit application");
      }

      setApplication(result.application);

      setSuccess(
        "Application submitted successfully! Your application has been received by the AdCampin team.",
      );

      if (whatsappWindow) {
        whatsappWindow.opener = null;
        whatsappWindow.location.href = whatsappUrl;
      } else {
        // Fallback if the browser blocks the new tab.
        window.location.href = whatsappUrl;
      }
    } catch (err) {
      if (whatsappWindow) {
        whatsappWindow.close();
      }

      setApplicationError(
        err instanceof Error ? err.message : "Unable to submit application",
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function copyReferralLink() {
    if (!dashboard?.referralLink) return;

    try {
      await navigator.clipboard.writeText(dashboard.referralLink);
      setCopySuccess(true);
      window.setTimeout(() => setCopySuccess(false), 2000);
    } catch {
      setCopyError("Unable to copy referral link. Please copy it manually.");
    }
  }

    async function submitPayoutProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPayoutProfileError("");
    setSuccess("");

    if (!payoutProfile) return;

    const isIndia = payoutProfile.requiredPayoutMethod === "indian_bank";

    if (
      isIndia &&
      bankForm.accountNumber !== bankForm.confirmAccountNumber
    ) {
      setPayoutProfileError("Bank account numbers do not match.");
      return;
    }

    setPayoutProfileSaving(true);

    try {
      const body = isIndia
        ? {
            payoutMethod: "indian_bank",
            accountHolderName: bankForm.accountHolderName,
            bankName: bankForm.bankName,
            accountNumber: bankForm.accountNumber,
            ifscCode: bankForm.ifscCode,
          }
        : {
            payoutMethod: "paypal",
            paypalEmail,
          };

      const response = await fetch("/api/affiliates/payout-profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || "Unable to save payout details");
      }

      const refreshResponse = await fetch(
        "/api/affiliates/payout-profile",
        { cache: "no-store" },
      );

      const refreshedProfile = await refreshResponse.json();

      if (!refreshResponse.ok || !refreshedProfile.success) {
        throw new Error("Details were submitted, but the profile could not be refreshed.");
      }

      setPayoutProfile(refreshedProfile as PayoutProfileResponse);
      setBankForm({
        accountHolderName: "",
        bankName: "",
        accountNumber: "",
        confirmAccountNumber: "",
        ifscCode: "",
      });
      setPaypalEmail("");

      setSuccess("Your payout details have been submitted for verification.");
    } catch (err) {
      setPayoutProfileError(
        err instanceof Error ? err.message : "Unable to save payout details",
      );
    } finally {
      setPayoutProfileSaving(false);
    }
  }

  function updateForm(
    field: keyof typeof form,
    value: string,
  ) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  const summary = dashboard?.summary ?? {
    totalReferrals: 0,
    payingReferrals: 0,
    totalCommissionsPaise: 0,
    totalReversedPaise: 0,
    paidCommissionsPaise: 0,
    onHoldCommissionsPaise: 0,
    availableCommissionsPaise: 0,
    outstandingRecoveryPaise: 0,
    totalPayoutsPaise: 0,
    payoutMinimumPaise: 100000,
  };

  return (
    <main className="min-h-screen bg-slate-50 text-slate-950 transition-colors dark:bg-[#080b12] dark:text-white">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <header className="mb-10 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <Link href="/" className="text-xl font-bold tracking-tight">
            AdCampin<span className="text-blue-600">.</span>
            <span className="ml-2 text-sm font-medium text-slate-500 dark:text-slate-400">
              Affiliates
            </span>
          </Link>
          <Link
            href="/dashboard"
            className="text-sm font-semibold text-slate-600 transition hover:text-blue-600 dark:text-slate-300"
          >
            Back to AdCampin <ArrowRight className="ml-1 inline h-4 w-4" />
          </Link>
        </header>

        <section className="mb-8 overflow-hidden rounded-[28px] bg-slate-950 px-6 py-10 text-white sm:px-10 sm:py-14">
          <div className="max-w-3xl">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold text-blue-200">
              <Globe2 className="h-4 w-4" />
              Worldwide Affiliate Program
            </div>

            <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">
              Grow with AdCampin.
              <br />
              Earn as you refer.
            </h1>

            <p className="mt-5 max-w-2xl text-sm leading-7 text-slate-300 sm:text-base">
              Introduce businesses to smarter AI-powered advertising.
              Earn 10% recurring commission on eligible subscription
              payments for the first 12 months of each referred customer.
            </p>

            <div className="mt-7 flex flex-wrap gap-6 text-sm text-slate-300">
              <span className="flex items-center gap-2">
                <BadgeCheck className="h-4 w-4 text-blue-300" />
                10% recurring commission
              </span>
              <span className="flex items-center gap-2">
                <CalendarDays className="h-4 w-4 text-blue-300" />
                First 12 months
              </span>
              <span className="flex items-center gap-2">
                <Wallet className="h-4 w-4 text-blue-300" />
                ₹1,000 minimum payout
              </span>
            </div>
          </div>
        </section>

        {pageError && (
          <div className="mb-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300">
            <XCircle className="mt-0.5 h-5 w-5 shrink-0" />
            {pageError}
          </div>
        )}
        {loading ? (
          <div className="flex min-h-64 items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
          </div>
        ) : !application ? (
          <div className="grid gap-8 lg:grid-cols-[0.85fr_1.15fr]">
            <div className="space-y-5">
              <div className={cardClass}>
                <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-500/10">
                  <Megaphone className="h-5 w-5" />
                </div>
                <h2 className="text-xl font-bold">How it works</h2>
                <div className="mt-6 space-y-5">
                  {[
                    ["Apply", "Tell us how you plan to promote AdCampin."],
                    ["Get approved", "Our team reviews your application manually."],
                    ["Share your link", "Introduce businesses using your unique link."],
                    ["Earn commissions", "Receive 10% on eligible subscription payments."],
                  ].map(([title, description], index) => (
                    <div key={title} className="flex gap-4">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-600 text-sm font-bold text-white">
                        {index + 1}
                      </div>
                      <div>
                        <p className="font-semibold">{title}</p>
                        <p className="mt-1 text-sm leading-6 text-slate-500 dark:text-slate-400">
                          {description}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className={cardClass}>
                <div className="flex items-center gap-3">
                  <ShieldCheck className="h-6 w-6 text-blue-600" />
                  <h3 className="font-semibold">Program transparency</h3>
                </div>
                <p className="mt-3 text-sm leading-6 text-slate-500 dark:text-slate-400">
                  Commissions are calculated on eligible subscription
                  amounts after discounts and excluding applicable taxes.
                  A 30-day hold applies before commissions become available.
                </p>
              </div>
            </div>

            <div className={cardClass}>
              <h2 className="text-2xl font-bold">Apply to become a partner</h2>
              <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                Complete the form below. Your application will be reviewed
                by the AdCampin team.
              </p>

              <form onSubmit={submitApplication} className="mt-7 space-y-5">
                <div>
                  <label className="mb-2 block text-sm font-semibold">
                    Display name *
                  </label>
                  <input
                    required
                    maxLength={150}
                    className={inputClass}
                    placeholder="Your name or business name"
                    value={form.displayName}
                    onChange={(e) => updateForm("displayName", e.target.value)}
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold">
                    WhatsApp number *
                  </label>
                  <input
                    type="tel"
                    required
                    maxLength={20}
                    className={inputClass}
                    placeholder="+91 9876543210"
                    autoComplete="tel"
                    value={form.whatsappNumber}
                    onChange={(e) =>
                      updateForm("whatsappNumber", e.target.value)
                    }
                  />
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    Include your country code. We will use this number to
                    contact you about your affiliate application and account.
                  </p>

                  <label className="mt-4 flex items-start gap-3 text-sm leading-6 text-slate-600 dark:text-slate-300">
                    <input
                      type="checkbox"
                      required
                      checked={form.whatsappConsent}
                      onChange={(e) =>
                        setForm((current) => ({
                          ...current,
                          whatsappConsent: e.target.checked,
                        }))
                      }
                      className="mt-1 h-4 w-4 shrink-0 rounded border-slate-300 text-blue-600"
                    />
                    <span>
                      I agree to be contacted by AdCampin on WhatsApp regarding
                      my affiliate application and account.
                    </span>
                  </label>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold">
                    Country
                  </label>

                  <div className="relative">
                    <input
                      type="text"
                      maxLength={100}
                      className={inputClass}
                      placeholder="Search or select your country"
                      autoComplete="off"
                      value={form.country}
                      onFocus={() => setCountryOpen(true)}
                      onBlur={() => setCountryOpen(false)}
                      onChange={(e) => {
                        updateForm("country", e.target.value);
                        setCountryOpen(true);
                      }}
                    />

                    {countryOpen && filteredCountryNames.length > 0 && (
                      <div className="absolute left-0 right-0 top-full z-50 mt-1 max-h-60 overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-xl dark:border-white/10 dark:bg-[#151b27]">
                        {filteredCountryNames.map((country) => (
                          <button
                            key={country}
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => {
                              updateForm("country", country);
                              setCountryOpen(false);
                            }}
                            className="block w-full px-4 py-2.5 text-left text-sm text-slate-800 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/10"
                          >
                            {country}
                          </button>
                        ))}
                      </div>
                    )}

                    {countryOpen &&
                      form.country.trim() !== "" &&
                      filteredCountryNames.length === 0 && (
                        <div className="absolute left-0 right-0 top-full z-50 mt-1 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-500 shadow-xl dark:border-white/10 dark:bg-[#151b27] dark:text-slate-400">
                          No matching country found.
                        </div>
                      )}
                  </div>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold">
                    Website or social profile
                  </label>
                  <input
                    type="url"
                    maxLength={500}
                    className={inputClass}
                    placeholder="https://example.com"
                    value={form.website}
                    onChange={(e) => updateForm("website", e.target.value)}
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold">
                    How will you promote AdCampin?
                  </label>
                  <textarea
                    rows={3}
                    maxLength={1000}
                    className={inputClass}
                    placeholder="Content, social media, blog, referrals, community..."
                    value={form.promotionMethod}
                    onChange={(e) => updateForm("promotionMethod", e.target.value)}
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold">
                    Describe your audience
                  </label>
                  <textarea
                    rows={3}
                    maxLength={2000}
                    className={inputClass}
                    placeholder="Who do you reach? Which businesses or industries?"
                    value={form.audienceDescription}
                    onChange={(e) => updateForm("audienceDescription", e.target.value)}
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ArrowRight className="h-4 w-4" />
                  )}
                  {submitting ? "Submitting..." : "Submit application"}
                </button>

                {applicationError && (
                  <div
                    role="alert"
                    className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300"
                  >
                    {applicationError}
                  </div>
                )}
              </form>
            </div>
          </div>
        ) : application.status !== "approved" ? (
          <div className="mx-auto max-w-2xl">
            <div className={cardClass}>
              <div className="flex flex-col items-center py-7 text-center">
                {application.status === "pending" ? (
                  <Clock3 className="h-14 w-14 text-amber-500" />
                ) : application.status === "rejected" ? (
                  <XCircle className="h-14 w-14 text-red-500" />
                ) : (
                  <ShieldCheck className="h-14 w-14 text-slate-500" />
                )}

                <h2 className="mt-5 text-2xl font-bold">
                  {application.status === "pending"
                    ? "Application under review"
                    : application.status === "rejected"
                      ? "Application not approved"
                      : "Affiliate account unavailable"}
                </h2>

                <p className="mt-3 max-w-lg text-sm leading-7 text-slate-500 dark:text-slate-400">
                  {application.status === "pending"
                    ? "Thank you for applying. Our team will review your application. Your referral link will become active after approval."
                    : application.status === "rejected"
                      ? "Your application was not approved at this time."
                      : "Your affiliate account is currently not active. Please contact AdCampin support if you need assistance."}
                </p>

                {application.rejection_reason && (
                  <div className="mt-5 w-full rounded-xl bg-red-50 p-4 text-left text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">
                    <strong>Review feedback:</strong>
                    <p className="mt-1">{application.rejection_reason}</p>
                  </div>
                )}

                <div className="mt-7 w-full rounded-xl bg-slate-50 p-4 text-left dark:bg-white/5">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                    Application details
                  </p>
                  <p className="mt-3 font-semibold">{application.display_name}</p>
                  <p className="mt-1 text-sm text-slate-500">{application.email}</p>
                  <p className="mt-2 text-xs text-slate-400">
                    Submitted {formatDate(application.applied_at)}
                  </p>
                </div>

                <button
                  onClick={loadPortal}
                  className="mt-6 rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold transition hover:bg-slate-50 dark:border-white/10 dark:hover:bg-white/5"
                >
                  Refresh application status
                </button>
              </div>
            </div>
          </div>
        ) : dashboard?.summary ? (
          <>
          <div className="space-y-7">
            <section className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-2xl font-bold">
                    Welcome, {application.display_name}
                  </h2>
                  <BadgeCheck className="h-6 w-6 text-blue-600" />
                </div>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Your AdCampin affiliate dashboard
                </p>
              </div>

              <button
                onClick={loadPortal}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold transition hover:bg-white dark:border-white/10 dark:hover:bg-white/5"
              >
                Refresh data
              </button>
            </section>

            <section className={cardClass}>
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
                    Your referral link
                  </p>
                  <p className="mt-2 break-all text-lg font-bold">
                    {dashboard.referralLink}
                  </p>
                  <p className="mt-2 text-xs text-slate-400">
                    Affiliate code: {application.affiliate_code}
                  </p>
                </div>

                <button
                  onClick={copyReferralLink}
                  className="flex shrink-0 items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700"
                >
                  {copySuccess ? (
                    <CheckCircle2 className="h-4 w-4" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                  {copySuccess ? "Copied" : "Copy link"}
                </button>
              </div>
            </section>

            <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {[
                {
                  label: "Total referrals",
                  value: summary.totalReferrals,
                  icon: Users,
                  color: "text-blue-600",
                },
                {
                  label: "Paying customers",
                  value: summary.payingReferrals,
                  icon: BadgeCheck,
                  color: "text-green-600",
                },
                {
                  label: "Available commissions",
                  value: formatINR(summary.availableCommissionsPaise),
                  icon: Wallet,
                  color: "text-blue-600",
                },
                {
                  label: "Total paid out",
                  value: formatINR(summary.totalPayoutsPaise),
                  icon: Banknote,
                  color: "text-green-600",
                },
              ].map((item) => (
                <div key={item.label} className={cardClass}>
                  <item.icon className={`h-6 w-6 ${item.color}`} />
                  <p className="mt-5 text-sm text-slate-500 dark:text-slate-400">
                    {item.label}
                  </p>
                  <p className="mt-2 text-2xl font-bold">{item.value}</p>
                </div>
              ))}
            </section>

            <section className="grid gap-4 md:grid-cols-3">
              <div className={cardClass}>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Commissions on hold
                </p>
                <p className="mt-2 text-xl font-bold">
                  {formatINR(summary.onHoldCommissionsPaise)}
                </p>
                <p className="mt-2 text-xs text-slate-400">
                  Subject to the 30-day hold
                </p>
              </div>

              <div className={cardClass}>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Total commissions reversed
                </p>
                <p className="mt-2 text-xl font-bold">
                  {formatINR(summary.totalReversedPaise)}
                </p>
                <p className="mt-2 text-xs text-slate-400">
                  Chargebacks and adjustments
                </p>
              </div>

              <div className={cardClass}>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Outstanding recovery
                </p>
                <p className="mt-2 text-xl font-bold">
                  {formatINR(summary.outstandingRecoveryPaise)}
                </p>
                <p className="mt-2 text-xs text-slate-400">
                  Deducted from future payouts
                </p>
              </div>
            </section>

                        <section className={cardClass}>
              <div className="flex items-center gap-3">
                <Wallet className="h-6 w-6 text-blue-600" />
                <div>
                  <h3 className="text-lg font-bold">Payout details</h3>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    Add the account where you want to receive your affiliate earnings.
                  </p>
                </div>
              </div>

              {payoutProfileLoading || !payoutProfile ? (
                <div className="flex items-center gap-2 py-8 text-sm text-slate-500">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Loading payout details...
                </div>
              ) : (
                <div className="mt-5 space-y-5">
                  <div className="rounded-xl bg-slate-50 p-4 dark:bg-white/5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold">
                          {payoutProfile.country === "IN"
                            ? "Indian bank account"
                            : "PayPal account"}
                        </p>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          Payout currency: {payoutProfile.payoutCurrency}
                          {" · "}
                          Minimum payout:{" "}
                          {payoutProfile.payoutCurrency === "INR" ? "₹" : "$"}
                          {payoutProfile.minimumPayout.toLocaleString("en-IN")}
                        </p>
                      </div>

                      {payoutProfile.profile && (
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${
                            payoutProfile.profile.status === "verified"
                              ? "bg-green-100 text-green-700 dark:bg-green-500/10 dark:text-green-300"
                              : payoutProfile.profile.status === "rejected"
                                ? "bg-red-100 text-red-700 dark:bg-red-500/10 dark:text-red-300"
                                : "bg-amber-100 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300"
                          }`}
                        >
                          {payoutProfile.profile.status}
                        </span>
                      )}
                    </div>

                    {payoutProfile.profile && (
                      <div className="mt-3 border-t border-slate-200 pt-3 dark:border-white/10">
                        <p className="text-sm font-medium">
                          {payoutProfile.profile.maskedIdentifier}
                        </p>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          Submitted {formatDate(payoutProfile.profile.submittedAt)}
                        </p>
                        {payoutProfile.profile.reviewNotes && (
                          <p className="mt-2 text-sm text-red-600 dark:text-red-300">
                            Review note: {payoutProfile.profile.reviewNotes}
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  {payoutProfile.profile?.status === "verified" && !editingPayoutProfile ? (
                    <div className="space-y-4">
                      <p className="flex items-center gap-2 text-sm text-green-700 dark:text-green-300">
                        <CheckCircle2 className="h-4 w-4" />
                        Your payout details have been verified.
                      </p>

                      <button
                        type="button"
                        onClick={() => setEditingPayoutProfile(true)}
                        className="inline-flex items-center justify-center gap-2 rounded-xl border border-blue-200 px-5 py-3 text-sm font-semibold text-blue-700 transition hover:bg-blue-50 dark:border-blue-500/30 dark:text-blue-300 dark:hover:bg-blue-500/10"
                      >
                        Edit payout details
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={submitPayoutProfile} className="space-y-4">
                      <p className="text-sm font-semibold">
                        {payoutProfile.profile
                          ? "Update payout details"
                          : "Add payout details"}
                      </p>

                      {payoutProfile.requiredPayoutMethod === "indian_bank" ? (
                        <>
                          <div>
                            <label className="mb-2 block text-sm font-medium">
                              Account holder name
                            </label>
                            <input
                              required
                              maxLength={120}
                              className={inputClass}
                              autoComplete="name"
                              value={bankForm.accountHolderName}
                              onChange={(e) =>
                                setBankForm((current) => ({
                                  ...current,
                                  accountHolderName: e.target.value,
                                }))
                              }
                              placeholder="Name as registered with your bank"
                            />
                          </div>

                          <div>
                            <label className="mb-2 block text-sm font-medium">
                              Bank name
                            </label>
                            <input
                              required
                              maxLength={120}
                              className={inputClass}
                              value={bankForm.bankName}
                              onChange={(e) =>
                                setBankForm((current) => ({
                                  ...current,
                                  bankName: e.target.value,
                                }))
                              }
                              placeholder="Your bank name"
                            />
                          </div>

                          <div>
                            <label className="mb-2 block text-sm font-medium">
                              Account number
                            </label>
                            <input
                              required
                              inputMode="numeric"
                              autoComplete="off"
                              maxLength={20}
                              className={inputClass}
                              value={bankForm.accountNumber}
                              onChange={(e) =>
                                setBankForm((current) => ({
                                  ...current,
                                  accountNumber: e.target.value.replace(/\s/g, ""),
                                }))
                              }
                              placeholder="Enter bank account number"
                            />
                          </div>

                          <div>
                            <label className="mb-2 block text-sm font-medium">
                              Confirm account number
                            </label>
                            <input
                              required
                              inputMode="numeric"
                              autoComplete="off"
                              maxLength={20}
                              className={inputClass}
                              value={bankForm.confirmAccountNumber}
                              onChange={(e) =>
                                setBankForm((current) => ({
                                  ...current,
                                  confirmAccountNumber: e.target.value.replace(/\s/g, ""),
                                }))
                              }
                              placeholder="Re-enter bank account number"
                            />
                          </div>

                          <div>
                            <label className="mb-2 block text-sm font-medium">
                              IFSC code
                            </label>
                            <input
                              required
                              maxLength={20}
                              autoComplete="off"
                              className={inputClass}
                              value={bankForm.ifscCode}
                              onChange={(e) =>
                                setBankForm((current) => ({
                                  ...current,
                                  ifscCode: e.target.value.replace(/\s/g, "").toUpperCase().slice(0, 11),
                                }))
                              }
                              placeholder="e.g. HDFC0001234"
                            />
                          </div>
                        </>
                      ) : (
                        <div>
                          <label className="mb-2 block text-sm font-medium">
                            PayPal receiving email
                          </label>
                          <input
                            required
                            type="email"
                            maxLength={254}
                            autoComplete="email"
                            className={inputClass}
                            value={paypalEmail}
                            onChange={(e) => setPaypalEmail(e.target.value)}
                            placeholder="your-paypal-email@example.com"
                          />
                        </div>
                      )}

                      {payoutProfile.requiredPayoutMethod === "paypal" && (
                        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-200">
                          International payouts are processed in USD. Your
                          final received amount may be lower due to PayPal
                          currency conversion, provider fees, and any
                          intermediary or receiving bank charges. Actual
                          charges depend on the payment route and provider.
                        </div>
                      )}

                      <p className="text-xs leading-5 text-slate-500 dark:text-slate-400">
                        Your payout details are encrypted and stored securely.
                        Only authorized AdCampin administrators can access
                        the information needed to process a payout. Updating
                        these details requires verification again.
                      </p>

                      <button
                        type="submit"
                        disabled={payoutProfileSaving}
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {payoutProfileSaving ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <ShieldCheck className="h-4 w-4" />
                        )}
                        {payoutProfileSaving
                          ? "Submitting..."
                        : "Submit payout details"}
                      </button>

                      {payoutProfileError && (
                        <div
                          role="alert"
                          className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300"
                        >
                          {payoutProfileError}
                        </div>
                      )}
                    </form>
                  )}
                </div>
              )}
            </section>

            <section className={cardClass}>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-bold">Commission history</h3>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    Track your eligible subscription commissions.
                  </p>
                </div>
                <Wallet className="h-6 w-6 text-blue-600" />
              </div>

              <div className="mt-5 overflow-x-auto">
                {dashboard.commissions?.length ? (
                  <table className="w-full min-w-[650px] text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs text-slate-400 dark:border-white/10">
                        <th className="px-3 py-3 font-semibold">Plan</th>
                        <th className="px-3 py-3 font-semibold">Date</th>
                        <th className="px-3 py-3 font-semibold">Commission</th>
                        <th className="px-3 py-3 font-semibold">Reversed</th>
                        <th className="px-3 py-3 font-semibold">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dashboard.commissions.map((commission) => (
                        <tr
                          key={commission.id}
                          className="border-b border-slate-100 last:border-0 dark:border-white/5"
                        >
                          <td className="px-3 py-4 font-semibold capitalize">
                            {commission.plan}
                            <span className="ml-1 text-xs font-normal text-slate-400">
                              / {commission.billing}
                            </span>
                          </td>
                          <td className="px-3 py-4 text-slate-500">
                            {formatDate(commission.createdAt)}
                          </td>
                          <td className="px-3 py-4 font-semibold">
                            {formatINR(commission.originalAmountPaise)}
                          </td>
                          <td className="px-3 py-4 text-slate-500">
                            {formatINR(commission.reversedAmountPaise)}
                          </td>
                          <td className="px-3 py-4">
                            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold capitalize text-slate-700 dark:bg-white/10 dark:text-slate-300">
                              {commission.paid ? "Paid" : commission.status.replaceAll("_", " ")}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <p className="py-8 text-center text-sm text-slate-500">
                    No commissions yet. Share your referral link to get started.
                  </p>
                )}
              </div>
            </section>

            <section className={cardClass}>
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold">Payout history</h3>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    Your completed affiliate payouts.
                  </p>
                </div>
                <Banknote className="h-6 w-6 text-blue-600" />
              </div>

              <div className="mt-5 overflow-x-auto">
                {dashboard.payouts?.length ? (
                  <table className="w-full min-w-[600px] text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs text-slate-400 dark:border-white/10">
                        <th className="px-3 py-3 font-semibold">Date</th>
                        <th className="px-3 py-3 font-semibold">INR ledger</th>
                        <th className="px-3 py-3 font-semibold">Paid amount</th>
                        <th className="px-3 py-3 font-semibold">Reference</th>
                        <th className="px-3 py-3 font-semibold">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dashboard.payouts.map((payout) => (
                        <tr
                          key={payout.id}
                          className="border-b border-slate-100 last:border-0 dark:border-white/5"
                        >
                          <td className="px-3 py-4">{formatDate(payout.paidAt || payout.createdAt)}</td>
                          <td className="px-3 py-4 font-semibold">
                            {formatINR(payout.amountPaise)}
                          </td>
                          <td className="px-3 py-4">
                            {payout.payoutCurrency} {Number(payout.payoutAmount).toFixed(2)}
                          </td>
                          <td className="px-3 py-4 text-slate-500">
                            {payout.paymentReference || "—"}
                          </td>
                          <td className="px-3 py-4 capitalize">
                            {payout.status}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <p className="py-8 text-center text-sm text-slate-500">
                    No payouts have been recorded yet.
                  </p>
                )}
              </div>
            </section>

            <AffiliateSupport />

            <p className="text-center text-xs leading-6 text-slate-400">
              Affiliate commissions are subject to program eligibility,
              payment verification, the 30-day hold and the ₹1,000 payout
              minimum. All ledger amounts are maintained in INR.
            </p>
          </div>
          </>
        ) : (
          <div className={`${cardClass} mx-auto max-w-2xl text-center`}>
            <Clock3 className="mx-auto h-10 w-10 text-blue-600" />
            <h2 className="mt-4 text-xl font-bold">
              Your dashboard is being prepared
            </h2>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              We couldn&apos;t retrieve your affiliate statistics. Please refresh.
            </p>
            <button
              onClick={loadPortal}
              className="mt-5 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white"
            >
              Try again
            </button>
          </div>
        )}

        <footer className="mt-12 border-t border-slate-200 pt-6 text-center text-xs text-slate-400 dark:border-white/10">
          © {new Date().getFullYear()} AdCampin. Affiliate Partner Program.
          <span className="mx-2">·</span>
          <Link href="/terms" className="hover:text-blue-600">
            Terms
          </Link>
          <span className="mx-2">·</span>
          <Link href="/contact" className="hover:text-blue-600">
            Support
          </Link>
        </footer>
      </div>
    </main>
  );
}
