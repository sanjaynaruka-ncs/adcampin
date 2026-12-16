
import { redirect } from "next/navigation";
import Link from "next/link";

import { getSupabaseServerClient } from "@/lib/supabase-server";
import { supabaseAdmin } from "@/lib/supabase-admin";

import DashboardSidebar from "../components/DashboardSidebar";
import DashboardHeader from "../components/DashboardHeader";

function getPlanLabel(value: unknown) {
  const plan = String(value ?? "trial").toLowerCase();

  if (plan === "starter") return "Starter";
  if (plan === "growth") return "Growth";
  if (plan === "pro") return "Pro";
  if (plan === "custom") return "Custom";

  return "Trial";
}

function getPlanPrice(plan: string) {
  if (plan === "Starter") return "₹1,499 / month";
  if (plan === "Growth") return "₹4,999 / month";
  if (plan === "Pro") return "₹9,999 / month";
  if (plan === "Custom") return "Custom pricing";

  return "No active paid plan";
}

function formatDate(value: string | null) {
  if (!value) return "—";

  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

function formatAmount(value: number | null) {
  if (value === null || !Number.isFinite(value)) {
    return "—";
  }

  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

export default async function BillingPage() {
  const supabase = await getSupabaseServerClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const metadata = user.user_metadata as {
    full_name?: string;
    name?: string;
    plan?: string;
  } | null;

  const displayName =
    metadata?.full_name ||
    metadata?.name ||
    user.email?.split("@")[0] ||
    "there";

  const plan = getPlanLabel(metadata?.plan);

  // Fetch payments belonging to this authenticated user.
  const paymentColumns =
    "id, user_id, user_email, plan, billing, amount, created_at, razorpay_payment_id, invoice_number";

  const userPaymentsQuery = supabaseAdmin
    .from("payments")
    .select(paymentColumns)
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  // Include older payment records that predate user_id association.
  const legacyPaymentsQuery = user.email
    ? supabaseAdmin
        .from("payments")
        .select(paymentColumns)
        .is("user_id", null)
        .eq("user_email", user.email)
        .order("created_at", { ascending: false })
    : Promise.resolve({ data: [], error: null });

  const [userPaymentsResult, legacyPaymentsResult] =
    await Promise.all([
      userPaymentsQuery,
      legacyPaymentsQuery,
    ]);

  if (userPaymentsResult.error) {
    console.error(
      "Unable to load user payment history:",
      userPaymentsResult.error,
    );
  }

  if (legacyPaymentsResult.error) {
    console.error(
      "Unable to load legacy payment history:",
      legacyPaymentsResult.error,
    );
  }

  const paymentMap = new Map();

  for (const payment of [
    ...(userPaymentsResult.data ?? []),
    ...(legacyPaymentsResult.data ?? []),
  ]) {
    paymentMap.set(payment.id, payment);
  }

  const payments = Array.from(paymentMap.values()).sort(
    (a, b) =>
      new Date(b.created_at ?? 0).getTime() -
      new Date(a.created_at ?? 0).getTime(),
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-950 transition-colors dark:bg-[#080b12] dark:text-white">
      <div className="flex min-h-screen">
        <DashboardSidebar
          displayName={displayName}
          email={user.email}
          role="Owner"
        />

        <div className="flex min-w-0 flex-1 flex-col">
          <DashboardHeader
            displayName={displayName}
            credits={null}
            planLabel={plan.toUpperCase()}
          />

          <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-[1500px]">
              <div className="mb-8">
                <p className="text-sm font-semibold text-blue-600">
                  Account
                </p>

                <h1 className="mt-1 text-3xl font-black tracking-tight text-slate-950 dark:text-white">
                  Billing
                </h1>

                <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500 dark:text-slate-400">
                  Manage your AdCampin subscription, billing details and payments.
                </p>
              </div>

              <div className="grid gap-6 lg:grid-cols-[1.35fr_0.65fr]">
                <section className="rounded-[28px] border border-slate-200 bg-white p-7 shadow-sm dark:border-white/10 dark:bg-[#0d1119]">
                  <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-start">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-400">
                        Current plan
                      </p>

                      <h2 className="mt-2 text-3xl font-black text-slate-950 dark:text-white">
                        {plan}
                      </h2>

                      <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                        {getPlanPrice(plan)}
                      </p>
                    </div>

                    <span className="inline-flex w-fit rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400">
                      Active
                    </span>
                  </div>

                  <div className="mt-8 rounded-2xl bg-slate-50 p-5 dark:bg-white/5">
                    <p className="text-xs font-semibold text-slate-400">
                      Subscription
                    </p>

                    <p className="mt-2 text-lg font-bold text-slate-950 dark:text-white">
                      {plan === "Trial" ? "Trial account" : `${plan} subscription`}
                    </p>

                    <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                      Manage your plan or explore available subscription options.
                    </p>
                  </div>

                  <div className="mt-7 flex flex-wrap gap-3">
                    <Link
                      href="/pricing"
                      className="rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-blue-700"
                    >
                      Upgrade plan
                    </Link>

                    <Link
                      href="/pricing"
                      className="rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
                    >
                      View plans
                    </Link>
                  </div>
                </section>

                <section className="rounded-[28px] border border-slate-200 bg-white p-7 shadow-sm dark:border-white/10 dark:bg-[#0d1119]">
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-400">
                    Billing status
                  </p>

                  <div className="mt-5 flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-50 text-lg text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400">
                      ✓
                    </span>

                    <div>
                      <p className="font-bold text-slate-950 dark:text-white">
                        Account active
                      </p>

                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {user.email}
                      </p>
                    </div>
                  </div>

                  <div className="mt-7 border-t border-slate-100 pt-6 dark:border-white/10">
                    <p className="text-xs font-semibold text-slate-400">
                      Billing model
                    </p>

                    <p className="mt-2 text-sm font-semibold text-slate-700 dark:text-slate-200">
                      One-time payment / manual renewal
                    </p>

                    <p className="mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400">
                      Automatic recurring billing is not enabled yet.
                    </p>
                  </div>
                </section>
              </div>

              <section className="mt-6 overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-sm dark:border-white/10 dark:bg-[#0d1119]">
                <div className="border-b border-slate-100 px-7 py-6 dark:border-white/10">
                  <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                    <div>
                      <h2 className="text-xl font-black text-slate-950 dark:text-white">
                        Payment history
                      </h2>

                      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                        View your completed payments and download invoices.
                      </p>
                    </div>

                    <span className="w-fit rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-600 dark:bg-white/5 dark:text-slate-300">
                      {payments.length} {payments.length === 1 ? "payment" : "payments"}
                    </span>
                  </div>
                </div>

                {payments.length === 0 ? (
                  <div className="px-7 py-14 text-center">
                    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-2xl dark:bg-white/5">
                      ₹
                    </div>

                    <h3 className="mt-5 font-bold text-slate-950 dark:text-white">
                      No payment records yet
                    </h3>

                    <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500 dark:text-slate-400">
                      Your completed AdCampin payments and invoices will appear here.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[760px] text-left">
                      <thead className="bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-400 dark:bg-white/[0.03]">
                        <tr>
                          <th className="px-7 py-4">Date</th>
                          <th className="px-5 py-4">Plan</th>
                          <th className="px-5 py-4">Billing</th>
                          <th className="px-5 py-4">Invoice number</th>
                          <th className="px-5 py-4">Amount paid</th>
                          <th className="px-7 py-4 text-right">Invoice</th>
                        </tr>
                      </thead>

                      <tbody className="divide-y divide-slate-100 dark:divide-white/10">
                        {payments.map((payment) => (
                          <tr
                            key={payment.id}
                            className="transition hover:bg-slate-50/70 dark:hover:bg-white/[0.02]"
                          >
                            <td className="whitespace-nowrap px-7 py-5 text-sm text-slate-600 dark:text-slate-300">
                              {formatDate(payment.created_at)}
                            </td>

                            <td className="px-5 py-5">
                              <span className="font-bold text-slate-900 dark:text-white">
                                {getPlanLabel(payment.plan)}
                              </span>
                            </td>

                            <td className="whitespace-nowrap px-5 py-5 text-sm capitalize text-slate-600 dark:text-slate-300">
                              {payment.billing === "yearly" ? "Yearly" : "Monthly"}
                            </td>

                            <td className="whitespace-nowrap px-5 py-5 text-sm font-medium text-slate-600 dark:text-slate-300">
                              {payment.invoice_number || "Pending"}
                            </td>

                            <td className="whitespace-nowrap px-5 py-5 text-sm font-bold text-slate-900 dark:text-white">
                              {formatAmount(payment.amount)}
                            </td>

                            <td className="whitespace-nowrap px-7 py-5 text-right">
                              {payment.invoice_number && payment.razorpay_payment_id ? (
                                <a
                                  href={`/api/download-invoice?payment_id=${encodeURIComponent(payment.razorpay_payment_id)}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs font-bold text-blue-700 transition hover:bg-blue-100 dark:border-blue-500/20 dark:bg-blue-500/10 dark:text-blue-400 dark:hover:bg-blue-500/20"
                                >
                                  <svg
                                    xmlns="http://www.w3.org/2000/svg"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    className="h-4 w-4"
                                    aria-hidden="true"
                                  >
                                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                                    <path d="m7 10 5 5 5-5" />
                                    <path d="M12 15V3" />
                                  </svg>

                                  Download PDF
                                </a>
                              ) : (
                                <span className="text-xs font-medium text-slate-400">
                                  Not available
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
