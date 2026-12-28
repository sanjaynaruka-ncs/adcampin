import { redirect } from "next/navigation";
import { cookies, headers } from "next/headers";

import { requireAdmin } from "@/lib/admin-auth";

import AdminSidebar from "./components/AdminSidebar";
import AdminHeader from "./components/AdminHeader";
import SupportTicketsAdmin from "./components/SupportTicketsAdmin";
import AffiliatesAdmin from "./components/AffiliatesAdmin";
import BlogsAdmin from "./components/BlogsAdmin";
import GoogleAdsDeletionAdmin from "./components/GoogleAdsDeletionAdmin";
import { getAdminOverviewData } from "@/lib/admin-overview";

type Section =
  | "overview"
  | "customers"
  | "revenue"
  | "payments"
  | "expenses"
  | "ai-usage"
  | "usage"
  | "campaigns"
  | "affiliates"
  | "support-tickets"
  | "blogs"
  | "tax"
  | "upcoming-payments"
  | "invoices"
  | "reports"
  | "alerts"
  | "system"
  | "audit-logs"
  | "google-ads-deletion";

type AdminUser = {
  id: string;
  email?: string | null;
  plan?: string | null;
  email_confirmed?: boolean | null;
  ai_credits?: number | null;
  total_campaigns_created?: number | null;
  last_sign_in_at?: string | null;
  created_at?: string | null;
};

type AdminPayment = {
  id: string;
  created_at?: string | null;
  user_email?: string | null;
  plan?: string | null;
  billing?: string | null;
  amount?: number | null;
  razorpay_payment_id?: string | null;
  razorpay_order_id?: string | null;
};

type AdminExpense = {
  id: string;
  service_name?: string | null;
  category?: string | null;
  amount?: number | null;
  billing_cycle?: string | null;
  next_due_date?: string | null;
  payment_status?: string | null;
  auto_renew?: boolean | null;
};

type UsageBreakdown = {
  requests?: number | null;
  input_tokens?: number | null;
  output_tokens?: number | null;
  total_tokens?: number | null;
  credits_used?: number | null;
  estimated_cost_usd?: number | null;
};

type AdminCampaign = {
  id: string;
  name?: string | null;
  campaign_name?: string | null;
  status?: string | null;
  objective?: string | null;
  daily_budget?: number | null;
  created_at?: string | null;
};

type AdminInvoice = {
  id: string;
  invoice_number?: string | null;
  created_at?: string | null;
  user_email?: string | null;
  plan?: string | null;
  billing?: string | null;
  amount?: number | null;
  razorpay_payment_id?: string | null;
};

type AdminAlert = {
  id: string;
  title?: string | null;
  severity?: string | null;
  status?: string | null;
  source?: string | null;
  created_at?: string | null;
};

type AdminAuditLog = {
  id: string;
  created_at?: string | null;
  action?: string | null;
  target_type?: string | null;
  target_id?: string | null;
  admin_user_id?: string | null;
};

type AdminSummary = {
  totalPayments?: number | null;
  totalRevenue?: number | null;
  monthlyRevenue?: number | null;
  planRevenue?: Record<string, number>;
  totalExpenses?: number | null;
  totalRecords?: number | null;
  serviceExpenses?: Record<string, number>;
  totalRequests?: number | null;
  totalInputTokens?: number | null;
  totalOutputTokens?: number | null;
  totalCredits?: number | null;
  unpricedRequests?: number | null;
  totalCostUsd?: number | null;
  modelUsage?: Record<string, UsageBreakdown>;
  featureUsage?: Record<string, UsageBreakdown>;
  totalCampaigns?: number | null;
  activeCampaigns?: number | null;
  pausedCampaigns?: number | null;
  totalBudget?: number | null;
  totalAccounts?: number | null;
  activeAccounts?: number | null;
  googleAccounts?: number | null;
  totalCollected?: number | null;
  domesticTotal?: number | null;
  internationalTotal?: number | null;
  estimatedGst?: number | null;
  estimatedTaxableSales?: number | null;
  domesticPayments?: number | null;
  internationalPayments?: number | null;
  open?: number | null;
  critical?: number | null;
  warning?: number | null;
};

type AdminHealth = {
  status?: string | null;
  unresolvedAlerts?: number | null;
  failedSyncJobs?: number | null;
  pendingApprovals?: number | null;
  failedAiActions?: number | null;
};

type ApiResult = {
  success?: boolean;
  users?: AdminUser[];
  payments?: AdminPayment[];
  expenses?: AdminExpense[];
  campaigns?: AdminCampaign[];
  invoices?: AdminInvoice[];
  alerts?: AdminAlert[];
  logs?: AdminAuditLog[];
  summary?: AdminSummary;
  health?: AdminHealth;
};

type OverviewResponse = {
  success: boolean;
  overview: {
    totalUsers: number;
    totalRevenue: number;
    totalExpenses: number;
    netRevenue: number;
    totalAiCost: number | null;
    unpricedAiRequests: number;
    successfulPayments: number;
    unresolvedAlerts: number;
    plans: {
      free: number;
      trial: number;
      growth: number;
      pro: number;
      custom: number;
    };
  };
};

function formatCurrency(value: number | null | undefined) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(value || 0));
}

function formatDate(value: string | null | undefined) {
  if (!value) {
    return "—";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
  }).format(date);
}

function formatNumber(value: number | null | undefined) {
  return Number(value || 0).toLocaleString("en-IN");
}

function statusBadge(status: string | null | undefined) {
  const value = String(status || "unknown").toLowerCase();

  if (
    value === "active" ||
    value === "success" ||
    value === "healthy" ||
    value === "paid" ||
    value === "captured"
  ) {
    return "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400";
  }

  if (
    value === "failed" ||
    value === "critical" ||
    value === "overdue"
  ) {
    return "bg-red-100 text-red-700 dark:bg-red-500/10 dark:text-red-400";
  }

  if (
    value === "pending" ||
    value === "warning" ||
    value === "paused" ||
    value === "acknowledged"
  ) {
    return "bg-amber-100 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400";
  }

  return "bg-slate-100 text-slate-600 dark:bg-white/5 dark:text-slate-400";
}

function Badge({
  value,
}: {
  value: string | null | undefined;
}) {
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${statusBadge(
        value,
      )}`}
    >
      {String(value || "Unknown")}
    </span>
  );
}

function Card({
  title,
  value,
  description,
}: {
  title: string;
  value: string;
  description?: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#0d1119]">
      <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
        {title}
      </p>

      <p className="mt-3 text-2xl font-bold tracking-tight">
        {value}
      </p>

      {description ? (
        <p className="mt-2 text-xs text-slate-400 dark:text-slate-500">
          {description}
        </p>
      ) : null}
    </div>
  );
}

function SectionHeader({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <section className="mb-6">
      <p className="text-sm font-medium text-blue-600 dark:text-blue-400">
        {eyebrow}
      </p>

      <h2 className="mt-1 text-3xl font-bold tracking-tight">
        {title}
      </h2>

      <p className="mt-2 max-w-3xl text-sm text-slate-500 dark:text-slate-400">
        {description}
      </p>
    </section>
  );
}

function Table({
  headers,
  children,
}: {
  headers: string[];
  children: React.ReactNode;
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-white/10 dark:bg-[#0d1119]">
      <div className="overflow-x-auto">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 dark:border-white/10 dark:bg-white/[0.03]">
            <tr>
            {headers.map((header, index) => (
            <th
                key={`${header}-${index}`}
                className="whitespace-nowrap px-5 py-3 text-xs font-medium uppercase tracking-wider text-zinc-500"
            >
                  {header}
                </th>
              ))}
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-200 dark:divide-white/10">
            {children}
          </tbody>
        </table>
      </div>
    </div>
  );
}

async function apiFetch<T extends ApiResult>(
  path: string,
): Promise<T | null> {
  try {
    const cookieStore = await cookies();
    const requestHeaders = await headers();

    const cookieHeader = cookieStore
      .getAll()
      .map(({ name, value }) => `${name}=${value}`)
      .join("; ");

    const host =
      requestHeaders.get("x-forwarded-host") ||
      requestHeaders.get("host");

    if (!host) {
      console.error("Admin API fetch failed: request host unavailable.");
      return null;
    }

    const protocol =
      requestHeaders.get("x-forwarded-proto") || "https";

    const baseUrl = `${protocol}://${host}`;

    const forwardedFor = requestHeaders.get("x-forwarded-for");
    const realIp = requestHeaders.get("x-real-ip");

    const response = await fetch(`${baseUrl}${path}`, {
      cache: "no-store",
      headers: {
        Cookie: cookieHeader,
        ...(forwardedFor
          ? { "x-forwarded-for": forwardedFor }
          : {}),
        ...(realIp
          ? { "x-real-ip": realIp }
          : {}),
      },
    });

    if (!response.ok) {
      console.error(
        `Admin API request failed: ${path}`,
        response.status,
        await response.text(),
      );
      return null;
    }

    return response.json();
  } catch (error) {
    console.error("Admin API fetch exception:", error);
    return null;
  }
}

async function getOverview(): Promise<OverviewResponse | null> {
  try {
    return await getAdminOverviewData();
  } catch (error) {
    console.error("Admin Overview Load Error:", error);
    return null;
  }
}

async function renderOverview() {
  const data = await getOverview();

  if (!data?.success) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400">
        Unable to load admin overview.
      </div>
    );
  }

  const overview = data.overview;

  return (
    <>
      <SectionHeader
        eyebrow="AdCampin Internal Operations"
        title="Overview"
        description="Business, financial, customer, AI usage, and system information in one place."
      />

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card
          title="Total Users"
          value={formatNumber(overview.totalUsers)}
          description="Registered AdCampin users"
        />

        <Card
          title="Revenue"
          value={formatCurrency(overview.totalRevenue)}
          description="Recorded payments"
        />

        <Card
          title="Expenses"
          value={formatCurrency(overview.totalExpenses)}
          description="Recorded service expenses"
        />

        <Card
          title="Net Revenue"
          value={formatCurrency(overview.netRevenue)}
          description="Revenue minus expenses"
        />

        <Card
          title="AI Cost"
          value={
            overview.totalAiCost == null
              ? "Not fully priced"
              : `$${Number(overview.totalAiCost).toFixed(4)}`
          }
          description={`${formatNumber(overview.unpricedAiRequests)} unpriced AI requests`}
        />

        <Card
          title="Payments"
          value={formatNumber(
            overview.successfulPayments,
          )}
          description="Recorded successful payments"
        />

        <Card
          title="Open Alerts"
          value={formatNumber(
            overview.unresolvedAlerts,
          )}
          description="Alerts requiring attention"
        />
      </section>

      <section className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-[#0d1119]">
          <h3 className="text-lg font-semibold">
            Customer Plans
          </h3>

          <div className="mt-5 space-y-4">
            {[
              ["Free", overview.plans.free],
              ["Trial", overview.plans.trial],
              ["Growth", overview.plans.growth],
              ["Pro", overview.plans.pro],
              ["Custom", overview.plans.custom],
            ].map(([label, value]) => (
              <div
                key={String(label)}
                className="flex items-center justify-between"
              >
                <span className="text-sm text-slate-600 dark:text-slate-300">
                  {label}
                </span>

                <span className="text-sm font-semibold">
                  {formatNumber(Number(value))}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-[#0d1119]">
          <h3 className="text-lg font-semibold">
            Financial Snapshot
          </h3>

          <div className="mt-5 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-500 dark:text-slate-400">
                Gross Revenue
              </span>

              <span className="font-semibold">
                {formatCurrency(
                  overview.totalRevenue,
                )}
              </span>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-500 dark:text-slate-400">
                Expenses
              </span>

              <span className="font-semibold">
                {formatCurrency(
                  overview.totalExpenses,
                )}
              </span>
            </div>

            <div className="border-t border-slate-200 pt-4 dark:border-white/10">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">
                  Net Revenue
                </span>

                <span className="text-lg font-bold">
                  {formatCurrency(
                    overview.netRevenue,
                  )}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

async function renderCustomers() {
  const data = await apiFetch<ApiResult>(
    "/api/admin/users",
  );

  const users = data?.users ?? [];

  return (
    <>
      <SectionHeader
        eyebrow="Business"
        title="Customers"
        description="Registered customers, plans, credits, activity, and account status."
      />

      <section className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card
          title="Customers"
          value={formatNumber(users.length)}
        />

        <Card
          title="Paid Customers"
          value={formatNumber(
          users.filter((user) =>
            ["growth", "pro", "custom"].includes(
              String(user.plan).toLowerCase(),
            ),
          ).length
          )}
        />

        <Card
          title="Confirmed Emails"
          value={formatNumber(
            users.filter(
              (user) => user.email_confirmed,
            ).length
          )}
        />
      </section>

      <Table
        headers={[
          "Email",
          "Plan",
          "AI Credits",
          "Campaigns",
          "Last Sign In",
          "Created",
          "Email",
        ]}
      >
        {users.map((user) => (
          <tr key={user.id}>
            <td className="whitespace-nowrap px-5 py-4 font-medium">
              {user.email || "—"}
            </td>

            <td className="px-5 py-4">
              <Badge value={user.plan} />
            </td>

            <td className="px-5 py-4">
              {formatNumber(user.ai_credits)}
            </td>

            <td className="px-5 py-4">
              {formatNumber(
                user.total_campaigns_created,
              )}
            </td>

            <td className="whitespace-nowrap px-5 py-4 text-slate-500">
              {formatDate(user.last_sign_in_at)}
            </td>

            <td className="whitespace-nowrap px-5 py-4 text-slate-500">
              {formatDate(user.created_at)}
            </td>

            <td className="px-5 py-4">
              <Badge
                value={
                  user.email_confirmed
                    ? "Confirmed"
                    : "Unconfirmed"
                }
              />
            </td>
          </tr>
        ))}
      </Table>
    </>
  );
}

async function renderPayments() {
  const data = await apiFetch<ApiResult>(
    "/api/admin/payments",
  );

  const payments = data?.payments ?? [];
  const summary = data?.summary ?? {};

  return (
    <>
      <SectionHeader
        eyebrow="Business"
        title="Payments"
        description="Razorpay payment records and collected revenue."
      />

      <section className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card
          title="Total Payments"
          value={formatNumber(
            summary.totalPayments,
          )}
        />

        <Card
          title="Total Revenue"
          value={formatCurrency(
            summary.totalRevenue,
          )}
        />

        <Card
          title="This Month"
          value={formatCurrency(
            summary.monthlyRevenue,
          )}
        />
      </section>

      <Table
        headers={[
          "Date",
          "Email",
          "Plan",
          "Billing",
          "Amount",
          "Payment ID",
          "Order ID",
        ]}
      >
        {payments.map((payment) => (
          <tr key={payment.id}>
            <td className="whitespace-nowrap px-5 py-4">
              {formatDate(payment.created_at)}
            </td>

            <td className="px-5 py-4">
              {payment.user_email || "—"}
            </td>

            <td className="px-5 py-4">
              <Badge value={payment.plan} />
            </td>

            <td className="px-5 py-4">
              {payment.billing || "—"}
            </td>

            <td className="whitespace-nowrap px-5 py-4 font-semibold">
              {formatCurrency(payment.amount)}
            </td>

            <td className="px-5 py-4 text-xs text-slate-500">
              {payment.razorpay_payment_id || "—"}
            </td>

            <td className="px-5 py-4 text-xs text-slate-500">
              {payment.razorpay_order_id || "—"}
            </td>
          </tr>
        ))}
      </Table>
    </>
  );
}

async function renderRevenue() {
  const data = await apiFetch<ApiResult>(
    "/api/admin/payments",
  );

  const summary = data?.summary ?? {};
  const planRevenue = summary.planRevenue ?? {};

  return (
    <>
      <SectionHeader
        eyebrow="Business"
        title="Revenue"
        description="Revenue analysis based on the existing Razorpay payment records."
      />

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card
          title="Total Revenue"
          value={formatCurrency(
            summary.totalRevenue,
          )}
        />

        <Card
          title="This Month"
          value={formatCurrency(
            summary.monthlyRevenue,
          )}
        />

        <Card
          title="Payments"
          value={formatNumber(
            summary.totalPayments,
          )}
        />
      </section>

      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-[#0d1119]">
        <h3 className="text-lg font-semibold">
          Revenue by Plan
        </h3>

        <div className="mt-5 space-y-4">
          {Object.entries(planRevenue).map(
            ([plan, amount]) => (
              <div
                key={plan}
                className="flex items-center justify-between"
              >
                <span className="capitalize text-sm text-slate-600 dark:text-slate-300">
                  {plan}
                </span>

                <span className="font-semibold">
                  {formatCurrency(Number(amount))}
                </span>
              </div>
            ),
          )}
        </div>
      </section>
    </>
  );
}

async function renderExpenses() {
  const data = await apiFetch<ApiResult>(
    "/api/admin/expenses",
  );

  const expenses = data?.expenses ?? [];
  const summary = data?.summary ?? {};

  return (
    <>
      <SectionHeader
        eyebrow="Operations"
        title="Expenses"
        description="Operating services and recurring business expenses."
      />

      <section className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card
          title="Total Expenses"
          value={formatCurrency(
            summary.totalExpenses,
          )}
        />

        <Card
          title="Records"
          value={formatNumber(
            summary.totalRecords,
          )}
        />

        <Card
          title="Services"
          value={formatNumber(
            Object.keys(
              summary.serviceExpenses || {},
            ).length,
          )}
        />
      </section>

      <Table
        headers={[
          "Service",
          "Category",
          "Amount",
          "Cycle",
          "Next Due",
          "Status",
          "Auto Renew",
        ]}
      >
        {expenses.map((expense) => (
          <tr key={expense.id}>
            <td className="px-5 py-4 font-medium">
              {expense.service_name || "—"}
            </td>

            <td className="px-5 py-4">
              {expense.category || "—"}
            </td>

            <td className="px-5 py-4 font-semibold">
              {formatCurrency(expense.amount)}
            </td>

            <td className="px-5 py-4">
              {expense.billing_cycle || "—"}
            </td>

            <td className="px-5 py-4">
              {formatDate(expense.next_due_date)}
            </td>

            <td className="px-5 py-4">
              <Badge value={expense.payment_status} />
            </td>

            <td className="px-5 py-4">
              {expense.auto_renew ? "Yes" : "No"}
            </td>
          </tr>
        ))}
      </Table>
    </>
  );
}


async function renderAiUsage() {
  const data = await apiFetch<ApiResult>(
    "/api/admin/ai-usage",
  );

  const summary = data?.summary ?? {};
  const modelUsage = summary.modelUsage ?? {};
  const featureUsage = summary.featureUsage ?? {};

  const costLabel =
    summary.totalCostUsd == null
      ? "Not fully priced"
      : `$${Number(summary.totalCostUsd).toFixed(4)}`;

  return (
    <>
      <SectionHeader
        eyebrow="Operations"
        title="AI Usage"
        description="AI requests, token consumption, credits, estimated costs, and model and feature breakdowns."
      />

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Card
          title="Requests"
          value={formatNumber(summary.totalRequests)}
        />

        <Card
          title="Input Tokens"
          value={formatNumber(summary.totalInputTokens)}
        />

        <Card
          title="Output Tokens"
          value={formatNumber(summary.totalOutputTokens)}
        />

        <Card
          title="Estimated Cost"
          value={costLabel}
          description={`${formatNumber(summary.unpricedRequests)} unpriced requests`}
        />

        <Card
          title="Credits Used"
          value={formatNumber(summary.totalCredits)}
        />
      </section>

      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-[#0d1119]">
        <h3 className="text-lg font-semibold">
          Model Usage
        </h3>

        <div className="mt-5 space-y-4">
          {Object.entries(modelUsage).map(
            ([model, usage]) => (
              <div
                key={model}
                className="flex flex-col gap-3 rounded-xl border border-slate-200 p-4 dark:border-white/10 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="font-medium">
                    {model}
                  </p>

                  <p className="text-xs text-slate-500">
                    {formatNumber(usage.requests)} requests
                  </p>

                  <p className="mt-1 text-xs text-slate-500">
                    Input: {formatNumber(usage.input_tokens)}
                    {" · "}
                    Output: {formatNumber(usage.output_tokens)}
                  </p>
                </div>

                <div className="text-sm font-semibold">
                  {usage.estimated_cost_usd == null
                    ? "Not fully priced"
                    : `$${Number(usage.estimated_cost_usd).toFixed(4)}`}
                </div>
              </div>
            ),
          )}
        </div>
      </section>

      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-[#0d1119]">
        <h3 className="text-lg font-semibold">
          Feature Usage
        </h3>

        <p className="mt-1 text-sm text-slate-500">
          Token consumption across AdCampin features.
        </p>

        <div className="mt-5 space-y-4">
          {Object.entries(featureUsage).map(
            ([feature, usage]) => (
              <div
                key={feature}
                className="rounded-xl border border-slate-200 p-4 dark:border-white/10"
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-medium">
                      {feature.replace(/_/g, " ")}
                    </p>

                    <p className="text-xs text-slate-500">
                      {formatNumber(usage.requests)} requests
                    </p>
                  </div>

                  <p className="text-sm font-semibold">
                    {usage.estimated_cost_usd == null
                      ? "Not fully priced"
                      : `$${Number(usage.estimated_cost_usd).toFixed(4)}`}
                  </p>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-3 text-xs text-slate-500 sm:grid-cols-4">
                  <div>
                    Input
                    <p className="mt-1 font-semibold text-slate-900 dark:text-white">
                      {formatNumber(usage.input_tokens)}
                    </p>
                  </div>

                  <div>
                    Output
                    <p className="mt-1 font-semibold text-slate-900 dark:text-white">
                      {formatNumber(usage.output_tokens)}
                    </p>
                  </div>

                  <div>
                    Total Tokens
                    <p className="mt-1 font-semibold text-slate-900 dark:text-white">
                      {formatNumber(usage.total_tokens)}
                    </p>
                  </div>

                  <div>
                    Credits
                    <p className="mt-1 font-semibold text-slate-900 dark:text-white">
                      {formatNumber(usage.credits_used)}
                    </p>
                  </div>
                </div>
              </div>
            ),
          )}
        </div>
      </section>
    </>
  );
}


async function renderUsage() {
  const [campaignData, aiData, accountData] =
    await Promise.all([
      apiFetch<ApiResult>(
        "/api/admin/campaigns",
      ),
      apiFetch<ApiResult>(
        "/api/admin/ai-usage",
      ),
      apiFetch<ApiResult>(
        "/api/admin/ad-accounts",
      ),
    ]);

  const campaigns = campaignData?.summary ?? {};
  const ai = aiData?.summary ?? {};
  const accounts = accountData?.summary ?? {};

  return (
    <>
      <SectionHeader
        eyebrow="Operations"
        title="AdCampin Usage"
        description="Current usage of campaigns, AI operations, and connected advertising accounts."
      />

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card
          title="Campaigns"
          value={formatNumber(
            campaigns.totalCampaigns,
          )}
        />

        <Card
          title="Active Campaigns"
          value={formatNumber(
            campaigns.activeCampaigns,
          )}
        />

        <Card
          title="AI Requests"
          value={formatNumber(
            ai.totalRequests,
          )}
        />

        <Card
          title="Ad Accounts"
          value={formatNumber(
            accounts.totalAccounts,
          )}
        />

        <Card
          title="Active Accounts"
          value={formatNumber(
            accounts.activeAccounts,
          )}
        />

        <Card
          title="Google Accounts"
          value={formatNumber(
            accounts.googleAccounts,
          )}
        />

        <Card
          title="AI Credits Used"
          value={formatNumber(
            ai.totalCredits,
          )}
        />

        <Card
          title="Campaign Budget"
          value={formatCurrency(
            campaigns.totalBudget,
          )}
        />
      </section>
    </>
  );
}

async function renderCampaigns() {
  const data = await apiFetch<ApiResult>(
    "/api/admin/campaigns",
  );

  const campaigns = data?.campaigns ?? [];
  const summary = data?.summary ?? {};

  return (
    <>
      <SectionHeader
        eyebrow="Operations"
        title="Campaign Analytics"
        description="AdCampin campaign inventory, status, objectives, and managed budgets."
      />

      <section className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card
          title="Total Campaigns"
          value={formatNumber(
            summary.totalCampaigns,
          )}
        />

        <Card
          title="Active"
          value={formatNumber(
            summary.activeCampaigns,
          )}
        />

        <Card
          title="Paused"
          value={formatNumber(
            summary.pausedCampaigns,
          )}
        />

        <Card
          title="Daily Budget"
          value={formatCurrency(
            summary.totalBudget,
          )}
        />
      </section>

      <Table
        headers={[
          "Campaign",
          "Status",
          "Objective",
          "Daily Budget",
          "Created",
        ]}
      >
        {campaigns.map((campaign) => (
          <tr key={campaign.id}>
            <td className="px-5 py-4 font-medium">
              {campaign.name ||
                campaign.campaign_name ||
                campaign.id}
            </td>

            <td className="px-5 py-4">
              <Badge value={campaign.status} />
            </td>

            <td className="px-5 py-4">
              {campaign.objective || "—"}
            </td>

            <td className="px-5 py-4 font-semibold">
              {formatCurrency(
                campaign.daily_budget,
              )}
            </td>

            <td className="px-5 py-4">
              {formatDate(campaign.created_at)}
            </td>
          </tr>
        ))}
      </Table>
    </>
  );
}

async function renderInvoices() {
  const data = await apiFetch<ApiResult>(
    "/api/admin/invoices",
  );

  const invoices = data?.invoices ?? [];

  return (
    <>
      <SectionHeader
        eyebrow="Finance"
        title="Invoices"
        description="Invoice records generated from the existing payment records."
      />

      <section className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card
          title="Invoices"
          value={formatNumber(
            invoices.length,
          )}
        />

        <Card
          title="Invoice Value"
          value={formatCurrency(
            invoices.reduce(
              (sum, invoice) =>
                sum + Number(invoice.amount || 0),
              0,
            ),
          )}
        />
      </section>

      <Table
        headers={[
          "Invoice",
          "Date",
          "Customer",
          "Plan",
          "Billing",
          "Amount",
          "Payment ID",
        ]}
      >
        {invoices.map((invoice) => (
          <tr key={invoice.id}>
            <td className="px-5 py-4 font-medium">
              {invoice.invoice_number || "—"}
            </td>

            <td className="px-5 py-4">
              {formatDate(invoice.created_at)}
            </td>

            <td className="px-5 py-4">
              {invoice.user_email || "—"}
            </td>

            <td className="px-5 py-4">
              <Badge value={invoice.plan} />
            </td>

            <td className="px-5 py-4">
              {invoice.billing || "—"}
            </td>

            <td className="px-5 py-4 font-semibold">
              {formatCurrency(invoice.amount)}
            </td>

            <td className="px-5 py-4 text-xs text-slate-500">
              {invoice.razorpay_payment_id || "—"}
            </td>
          </tr>
        ))}
      </Table>
    </>
  );
}

async function renderTax() {
  const data = await apiFetch<ApiResult>(
    "/api/admin/tax",
  );

  const summary = data?.summary ?? {};

  return (
    <>
      <SectionHeader
        eyebrow="Finance"
        title="Tax & GST"
        description="Domestic and international payment totals with the existing GST calculation."
      />

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card
          title="Total Collected"
          value={formatCurrency(
            summary.totalCollected,
          )}
        />

        <Card
          title="Domestic Sales"
          value={formatCurrency(
            summary.domesticTotal,
          )}
        />

        <Card
          title="International Sales"
          value={formatCurrency(
            summary.internationalTotal,
          )}
        />

        <Card
          title="Estimated GST"
          value={formatCurrency(
            summary.estimatedGst,
          )}
        />

        <Card
          title="Estimated Taxable Sales"
          value={formatCurrency(
            summary.estimatedTaxableSales,
          )}
        />

        <Card
          title="Domestic Payments"
          value={formatNumber(
            summary.domesticPayments,
          )}
        />

        <Card
          title="International Payments"
          value={formatNumber(
            summary.internationalPayments,
          )}
        />
      </section>
    </>
  );
}

async function renderAlerts() {
  const data = await apiFetch<ApiResult>(
    "/api/admin/alerts",
  );

  const alerts = data?.alerts ?? [];
  const summary = data?.summary ?? {};

  return (
    <>
      <SectionHeader
        eyebrow="System"
        title="Alerts"
        description="Operational alerts requiring monitoring or action."
      />

      <section className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card
          title="Open"
          value={formatNumber(summary.open)}
        />

        <Card
          title="Critical"
          value={formatNumber(
            summary.critical,
          )}
        />

        <Card
          title="Warnings"
          value={formatNumber(
            summary.warning,
          )}
        />
      </section>

      <Table
        headers={[
          "Title",
          "Severity",
          "Status",
          "Source",
          "Created",
        ]}
      >
        {alerts.map((alert) => (
          <tr key={alert.id}>
            <td className="px-5 py-4 font-medium">
              {alert.title || "—"}
            </td>

            <td className="px-5 py-4">
              <Badge value={alert.severity} />
            </td>

            <td className="px-5 py-4">
              <Badge value={alert.status} />
            </td>

            <td className="px-5 py-4">
              {alert.source || "—"}
            </td>

            <td className="px-5 py-4">
              {formatDate(alert.created_at)}
            </td>
          </tr>
        ))}
      </Table>
    </>
  );
}

async function renderSystem() {
  const data = await apiFetch<ApiResult>(
    "/api/admin/system",
  );

  const health = data?.health ?? {};

  return (
    <>
      <SectionHeader
        eyebrow="System"
        title="System Health"
        description="Operational health across alerts, sync jobs, approvals, and AI actions."
      />

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card
          title="System Status"
          value={String(
            health.status || "unknown",
          ).toUpperCase()}
        />

        <Card
          title="Unresolved Alerts"
          value={formatNumber(
            health.unresolvedAlerts,
          )}
        />

        <Card
          title="Failed Sync Jobs"
          value={formatNumber(
            health.failedSyncJobs,
          )}
        />

        <Card
          title="Pending Approvals"
          value={formatNumber(
            health.pendingApprovals,
          )}
        />

        <Card
          title="Failed AI Actions"
          value={formatNumber(
            health.failedAiActions,
          )}
        />
      </section>
    </>
  );
}

async function renderAuditLogs() {
  const data = await apiFetch<ApiResult>(
    "/api/admin/audit-logs",
  );

  const logs = data?.logs ?? [];

  return (
    <>
      <SectionHeader
        eyebrow="System"
        title="Audit Logs"
        description="Administrative actions recorded by the AdCampin control center."
      />

      <Table
        headers={[
          "Date",
          "Action",
          "Target",
          "Target ID",
          "Admin",
        ]}
      >
        {logs.map((log) => (
          <tr key={log.id}>
            <td className="px-5 py-4">
              {formatDate(log.created_at)}
            </td>

            <td className="px-5 py-4 font-medium">
              {log.action || "—"}
            </td>

            <td className="px-5 py-4">
              {log.target_type || "—"}
            </td>

            <td className="px-5 py-4 text-xs text-slate-500">
              {log.target_id || "—"}
            </td>

            <td className="px-5 py-4 text-xs text-slate-500">
              {log.admin_user_id || "—"}
            </td>
          </tr>
        ))}
      </Table>
    </>
  );
}

async function renderUpcomingPayments() {
  const data = await apiFetch<ApiResult>(
    "/api/admin/expenses",
  );

const expenses = (data?.expenses ?? [])
  .filter((expense) => expense.next_due_date)
  .sort(
    (a, b) =>
      new Date(a.next_due_date ?? "").getTime() -
      new Date(b.next_due_date ?? "").getTime(),
  );

  return (
    <>
      <SectionHeader
        eyebrow="Finance"
        title="Upcoming Payments"
        description="Upcoming service payments based on the existing operating expense records."
      />

      <Table
        headers={[
          "Service",
          "Amount",
          "Due Date",
          "Cycle",
          "Status",
          "Auto Renew",
        ]}
      >
        {expenses.map((expense) => (
          <tr key={expense.id}>
            <td className="px-5 py-4 font-medium">
              {expense.service_name || "—"}
            </td>

            <td className="px-5 py-4 font-semibold">
              {formatCurrency(expense.amount)}
            </td>

            <td className="px-5 py-4">
              {formatDate(expense.next_due_date)}
            </td>

            <td className="px-5 py-4">
              {expense.billing_cycle || "—"}
            </td>

            <td className="px-5 py-4">
              <Badge value={expense.payment_status} />
            </td>

            <td className="px-5 py-4">
              {expense.auto_renew ? "Yes" : "No"}
            </td>
          </tr>
        ))}
      </Table>
    </>
  );
}

async function renderReports() {
  const [overviewData, paymentsData, expensesData, aiData] =
    await Promise.all([
      getOverview(),
      apiFetch<ApiResult>("/api/admin/payments"),
      apiFetch<ApiResult>("/api/admin/expenses"),
      apiFetch<ApiResult>("/api/admin/ai-usage"),
    ]);

  const overview = overviewData?.overview;
  const payments = paymentsData?.summary ?? {};
  const expenses = expensesData?.summary ?? {};
  const ai = aiData?.summary ?? {};

  return (
    <>
      <SectionHeader
        eyebrow="Finance"
        title="Reports"
        description="Current business, revenue, expense, and AI operating summary."
      />

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card
          title="Users"
            value={formatNumber(
            overview?.totalUsers || 0,
            )}
        />

        <Card
          title="Revenue"
          value={formatCurrency(
            overview?.totalRevenue || 0,
          )}
        />

        <Card
          title="Expenses"
          value={formatCurrency(
            expenses.totalExpenses || 0,
          )}
        />

        <Card
          title="Net Revenue"
          value={formatCurrency(
            overview?.netRevenue || 0,
          )}
        />

        <Card
          title="Payments"
          value={formatNumber(
            payments.totalPayments,
          )}
        />

        <Card
          title="Monthly Revenue"
          value={formatCurrency(
            payments.monthlyRevenue,
          )}
        />

        <Card
          title="AI Requests"
          value={formatNumber(
            ai.totalRequests,
          )}
        />

        <Card
          title="AI Cost"
          value={
            ai.totalCostUsd == null
              ? "Not fully priced"
              : `$${Number(ai.totalCostUsd).toFixed(2)}`
          }
          description={`${formatNumber(
            ai.unpricedRequests || 0,
          )} unpriced AI requests`}
        />
      </section>
    </>
  );
}

async function renderSection(section: Section) {
  switch (section) {
    case "customers":
      return renderCustomers();

    case "revenue":
      return renderRevenue();

    case "payments":
      return renderPayments();

    case "expenses":
      return renderExpenses();

    case "ai-usage":
      return renderAiUsage();

    case "usage":
      return renderUsage();

    case "campaigns":
      return renderCampaigns();

    case "affiliates":
      return <AffiliatesAdmin />;

    case "support-tickets":
      return <SupportTicketsAdmin />;

    case "blogs":
      return <BlogsAdmin />;

    case "tax":
      return renderTax();

    case "upcoming-payments":
      return renderUpcomingPayments();

    case "invoices":
      return renderInvoices();

    case "reports":
      return renderReports();

    case "alerts":
      return renderAlerts();

    case "system":
      return renderSystem();

    case "audit-logs":
      return renderAuditLogs();

    case "google-ads-deletion":
      return <GoogleAdsDeletionAdmin />;

    case "overview":
    default:
      return renderOverview();
  }
}

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{
    section?: string;
  }>;
}) {
  let adminEmail = "";

  try {
    const { user } = await requireAdmin();
    adminEmail = user.email || "";
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "";

    if (message === "Unauthorized") {
      redirect("/admin/login");
    }

    if (
      message === "Forbidden" ||
      message === "IP address not allowed" ||
      message === "Admin access disabled" ||
      message === "Admin security settings unavailable"
    ) {
      redirect("/");
    }

    throw error;
  }

  const params = await searchParams;

  const requestedSection = params.section || "overview";

  const validSections: Section[] = [
    "overview",
    "customers",
    "revenue",
    "payments",
    "expenses",
    "ai-usage",
    "usage",
    "campaigns",
    "affiliates",
    "support-tickets",
    "blogs",
    "tax",
    "upcoming-payments",
    "invoices",
    "reports",
    "alerts",
    "system",
    "audit-logs",
    "google-ads-deletion",
  ];

  const section: Section = validSections.includes(
    requestedSection as Section,
  )
    ? (requestedSection as Section)
    : "overview";

  const content = await renderSection(section);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-950 dark:bg-[#080b12] dark:text-white">
      <div className="flex min-h-screen">
        <AdminSidebar />

        <div className="flex min-w-0 flex-1 flex-col">
          <AdminHeader email={adminEmail} />

          <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-[1500px]">
              {content}
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}