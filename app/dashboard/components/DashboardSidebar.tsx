"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";

type DashboardSidebarProps = {
  displayName: string;
  email: string | null | undefined;
  role: string;
};

type MenuItem = {
  label: string;
  href: string;
  icon: string;
  available?: boolean;
};

const menuItems: MenuItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: "▦", available: true },
  { label: "Settings", href: "/dashboard/settings", icon: "⚙", available: true },
  { label: "Campaigns", href: "/dashboard/campaigns", icon: "◉", available: true },
  { label: "Analytics", href: "/dashboard/analytics", icon: "▥", available: true },
  { label: "Billing", href: "/dashboard/billing", icon: "▭", available: true },
  { label: "AI Credits", href: "/dashboard/ai-credits", icon: "✦", available: true },
  { label: "Leads", href: "/dashboard/leads", icon: "♧", available: true },
  { label: "Reports", href: "/dashboard/reports", icon: "▥", available: true },
  { label: "Scripts", href: "/dashboard/scripts", icon: "▱", available: true },
  { label: "Support Tickets", href: "/dashboard/support-tickets", icon: "✉", available: true },
];

const agencyItems: MenuItem[] = [
  { label: "Agency Hub", href: "/dashboard/agency-hub", icon: "▥", available: false },
];

function SidebarIcon({ symbol }: { symbol: string }) {
  return (
    <span
      aria-hidden="true"
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[22px] leading-none"
    >
      {symbol}
    </span>
  );
}

export default function DashboardSidebar({
  displayName,
  email,
  role,
}: DashboardSidebarProps) {
  const pathname = usePathname();

  const initial =
    displayName?.trim()?.charAt(0)?.toUpperCase() ||
    email?.trim()?.charAt(0)?.toUpperCase() ||
    "A";

  return (
    <aside className="hidden min-h-screen w-[270px] shrink-0 flex-col border-r border-slate-200 bg-white text-slate-700 transition-colors dark:border-white/10 dark:bg-[#0b0f17] dark:text-slate-300 lg:flex">
      <div className="flex h-[108px] items-center border-b border-slate-200 px-8 dark:border-white/10">
        <Link
          href="/"
          aria-label="AdCampin Dashboard"
          className="relative flex h-12 w-40 shrink-0 items-center"
        >
          <Image
            src="/light-logo.webp"
            alt="AdCampin"
            fill
            priority
            sizes="160px"
            className="object-contain object-left dark:hidden"
          />

          <Image
            src="/dark-logo.webp"
            alt="AdCampin"
            fill
            priority
            sizes="160px"
            className="hidden object-contain object-left dark:block"
          />
        </Link>
      </div>

      <div className="px-6 pt-7">
        <Link
          href="/dashboard/create-campaign"
          className="flex h-14 w-full items-center justify-center gap-3 rounded-2xl bg-blue-600 px-5 text-base font-bold text-white shadow-sm transition hover:bg-blue-700"
        >
          <span className="text-xl leading-none">+</span>
          <span>New Campaign</span>
        </Link>
      </div>

      <nav className="flex-1 overflow-y-auto px-4 py-7">
        <div className="space-y-1">
          {menuItems.map((item) => {
            const active =
              item.href === "/dashboard"
                ? pathname === "/dashboard"
                : pathname.startsWith(item.href);

            if (!item.available) {
              return (
                <div
                  key={item.label}
                  className="flex h-14 items-center gap-3 rounded-2xl px-4 text-slate-400 dark:text-slate-600"
                >
                  <SidebarIcon symbol={item.icon} />
                  <span className="flex-1 text-[17px] font-medium">
                    {item.label}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-slate-400 dark:bg-white/5 dark:text-slate-600">
                    Soon
                  </span>
                </div>
              );
            }

            return (
              <Link
                key={item.label}
                href={item.href}
                className={`flex h-14 items-center gap-3 rounded-2xl px-4 transition ${
                  active
                    ? "bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-950 dark:text-slate-400 dark:hover:bg-white/5 dark:hover:text-white"
                }`}
              >
                <SidebarIcon symbol={item.icon} />
                <span className="flex-1 text-[17px] font-medium">
                  {item.label}
                </span>

                {active ? (
                  <span className="h-2 w-2 rounded-full bg-blue-600 dark:bg-blue-400" />
                ) : null}
              </Link>
            );
          })}
        </div>

        <div className="my-7 border-t border-slate-200 dark:border-white/10" />

        <div className="px-4 pb-2 text-xs font-bold uppercase tracking-[0.18em] text-slate-400 dark:text-slate-600">
          Agency
        </div>

        <div className="mt-2">
          {agencyItems.map((item) => (
            <div
              key={item.label}
              className="flex h-14 items-center gap-3 rounded-2xl px-4 text-slate-400 dark:text-slate-600"
            >
              <SidebarIcon symbol={item.icon} />
              <span className="flex-1 text-[17px] font-medium">
                {item.label}
              </span>
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-slate-400 dark:bg-white/5 dark:text-slate-600">
                Agency
              </span>
            </div>
          ))}
        </div>
      </nav>

      <div className="border-t border-slate-200 p-5 dark:border-white/10">
        <div className="flex items-center gap-3 rounded-2xl px-2 py-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blue-600 text-lg font-bold text-white">
            {initial}
          </div>

          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-slate-950 dark:text-white">
              {displayName}
            </p>
            <p className="mt-0.5 text-xs font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
              {role || "Owner"}
            </p>
          </div>
        </div>
      </div>
    </aside>
  );
}
