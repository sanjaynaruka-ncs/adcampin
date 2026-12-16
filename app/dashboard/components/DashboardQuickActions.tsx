"use client";

import Link from "next/link";
import {
  Plus,
  BarChart3,
  Megaphone,
  Sparkles,
  ArrowRight,
} from "lucide-react";

const actions = [
  {
    title: "Create Campaign",
    description: "Launch a new AI-powered campaign",
    href: "/dashboard/create-campaign",
    icon: Plus,
  },
  {
    title: "View Campaigns",
    description: "Manage your existing campaigns",
    href: "/dashboard/campaigns",
    icon: Megaphone,
  },
  {
    title: "Performance",
    description: "See campaign performance",
    href: "/dashboard/performance",
    icon: BarChart3,
  },
  {
    title: "AI Manager",
    description: "Review AI recommendations",
    href: "/dashboard/ai-manager",
    icon: Sparkles,
  },
];

export default function DashboardQuickActions() {
  return (
    <section className="mt-6">
      <div className="mb-4">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
          Quick actions
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Manage your advertising from one place.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {actions.map((action) => {
          const Icon = action.icon;

          return (
            <Link
              key={action.title}
              href={action.href}
              className="group rounded-2xl border border-slate-200 bg-white p-5 transition hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
            >
              <div className="flex items-start justify-between">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  <Icon className="h-5 w-5" />
                </div>

                <ArrowRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-1 group-hover:text-slate-700 dark:group-hover:text-slate-200" />
              </div>

              <h3 className="mt-4 font-semibold text-slate-900 dark:text-white">
                {action.title}
              </h3>

              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                {action.description}
              </p>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
