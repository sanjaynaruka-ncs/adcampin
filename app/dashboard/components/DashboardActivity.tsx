"use client";

import { BarChart3 } from "lucide-react";

export default function DashboardActivity() {
  const days = ["Thu", "Fri", "Sat", "Sun", "Mon", "Tue", "Wed"];

  return (
    <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-semibold text-slate-900 dark:text-white">
            Campaign activity
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Performance activity across the last 7 days
          </p>
        </div>

        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
          <BarChart3 className="h-5 w-5" />
        </div>
      </div>

      <div className="mt-6 flex h-44 items-end gap-3">
        {days.map((day) => (
          <div key={day} className="flex flex-1 flex-col items-center gap-2">
            <div className="flex h-32 w-full items-end justify-center rounded-lg bg-slate-50 dark:bg-slate-800/60">
              <div className="h-1 w-full rounded-t-lg bg-slate-300 dark:bg-slate-600" />
            </div>

            <span className="text-xs text-slate-400 dark:text-slate-500">
              {day}
            </span>
          </div>
        ))}
      </div>

      <div className="mt-4 rounded-xl border border-dashed border-slate-200 px-4 py-3 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
        Campaign activity will appear here once performance data is available.
      </div>
    </section>
  );
}
