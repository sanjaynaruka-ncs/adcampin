"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";

type MenuItem = {
  label: string;
  section: string;
  icon: string;
};

const menuGroups = [
  {
    title: "Business",
    items: [
      { label: "Overview", section: "overview", icon: "▦" },
      { label: "Customers", section: "customers", icon: "♙" },
      { label: "Revenue", section: "revenue", icon: "₹" },
      { label: "Payments", section: "payments", icon: "▣" },
    ],
  },
  {
    title: "Operations",
    items: [
      { label: "Support Tickets", section: "support-tickets", icon: "✉" },
      { label: "Affiliates", section: "affiliates", icon: "♧" },
      { label: "Blogs", section: "blogs", icon: "✎" },
      { label: "Expenses", section: "expenses", icon: "↗" },
      { label: "AI Usage", section: "ai-usage", icon: "✦" },
      { label: "AdCampin Usage", section: "usage", icon: "◉" },
      { label: "Campaign Analytics", section: "campaigns", icon: "◫" },

    ],
  },
  {
    title: "Finance",
    items: [
      { label: "Tax & GST", section: "tax", icon: "₹" },
      { label: "Upcoming Payments", section: "upcoming-payments", icon: "◷" },
      { label: "Invoices", section: "invoices", icon: "▤" },
      { label: "Reports", section: "reports", icon: "▥" },
    ],
  },
  {
    title: "System",
    items: [
      { label: "Alerts", section: "alerts", icon: "!" },
      { label: "System Health", section: "system", icon: "♥" },
      { label: "Audit Logs", section: "audit-logs", icon: "≡" },
      {
        label: "Google Ads Data Deletion",
        section: "google-ads-deletion",
        icon: "⌫",
      },
    ],
  },
];

function SidebarIcon({ symbol }: { symbol: string }) {
  return (
    <span
      aria-hidden="true"
      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-sm text-slate-500 dark:bg-white/5 dark:text-slate-400"
    >
      {symbol}
    </span>
  );
}

export default function AdminSidebar() {
  const searchParams = useSearchParams();

  const currentSection =
    searchParams.get("section") || "overview";

  return (
    <aside className="hidden min-h-screen w-[270px] shrink-0 flex-col border-r border-slate-200 bg-white text-slate-700 dark:border-white/10 dark:bg-[#0b0f17] dark:text-slate-300 lg:flex">
      <div className="flex h-[90px] items-center border-b border-slate-200 px-7 dark:border-white/10">
        <Link
          href="/admin"
          className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white"
        >
          AdCampin
          <span className="ml-2 text-sm font-medium text-blue-500">
            ADMIN
          </span>
        </Link>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-6">
        {menuGroups.map((group) => (
          <div key={group.title} className="mb-7">
            <p className="px-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400 dark:text-slate-500">
              {group.title}
            </p>

            <nav className="mt-2 space-y-1">
              {group.items.map((item: MenuItem) => {
                const active =
                  currentSection === item.section;

                const href =
                  item.section === "overview"
                    ? "/admin"
                    : `/admin?section=${item.section}`;

                return (
                  <Link
                    key={item.section}
                    href={href}
                    className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                      active
                        ? "bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-400"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-950 dark:text-slate-400 dark:hover:bg-white/5 dark:hover:text-white"
                    }`}
                  >
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm ${
                        active
                          ? "bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-400"
                          : ""
                      }`}
                    >
                      <SidebarIcon symbol={item.icon} />
                    </span>

                    <span>{item.label}</span>

                    {active ? (
                      <span className="ml-auto text-xs text-blue-500">
                        •
                      </span>
                    ) : null}
                  </Link>
                );
              })}
            </nav>
          </div>
        ))}
      </div>

      <div className="border-t border-slate-200 p-4 dark:border-white/10">
        <Link
          href="/dashboard"
          className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-950 dark:text-slate-400 dark:hover:bg-white/5 dark:hover:text-white"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 dark:bg-white/5">
            ←
          </span>

          <span>Back to AdCampin</span>
        </Link>
      </div>
    </aside>
  );
}