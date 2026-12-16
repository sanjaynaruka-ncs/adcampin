"use client";

import Link from "next/link";

type AdminSectionPageProps = {
  title: string;
  description: string;
  apiPath?: string;
};

export default function AdminSectionPage({
  title,
  description,
  apiPath,
}: AdminSectionPageProps) {
  return (
    <main className="min-h-screen bg-slate-50 px-4 py-6 text-slate-950 dark:bg-[#080b12] dark:text-white sm:px-6 lg:px-8">
      <div className="mx-auto max-w-[1500px]">
        <div className="mb-8">
          <Link
            href="/admin"
            className="text-sm font-medium text-blue-600 hover:text-blue-500 dark:text-blue-400"
          >
            ← Admin Overview
          </Link>

          <p className="mt-6 text-sm font-medium text-blue-600 dark:text-blue-400">
            AdCampin Internal Operations
          </p>

          <h1 className="mt-1 text-3xl font-bold tracking-tight">
            {title}
          </h1>

          <p className="mt-2 max-w-3xl text-sm text-slate-500 dark:text-slate-400">
            {description}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-[#0d1119]">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
            {title} module
          </p>

          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            This section is connected to the Admin Control Center.
          </p>

          {apiPath ? (
            <p className="mt-4 rounded-lg bg-slate-100 px-4 py-3 font-mono text-xs text-slate-600 dark:bg-white/5 dark:text-slate-400">
              API: {apiPath}
            </p>
          ) : null}
        </div>
      </div>
    </main>
  );
}