
"use client";

import {
  type BusinessProfile,
  getBusinessProfileCompletion,
} from "../../../lib/ad-manager/business-profile-completion";

export type { BusinessProfile } from "../../../lib/ad-manager/business-profile-completion";

type Props = {
  profile: BusinessProfile | null;
  showAction?: boolean;
};

export default function DashboardProfileCompletion({
  profile,
  showAction = true,
}: Props) {

  const {
    completedItems,
    totalItems,
    percentage,
    isComplete,
    items,
  } = getBusinessProfileCompletion(profile);

  const incompleteItems = items.filter((item) => !item.complete);

  return (
    <section
      aria-labelledby="profile-completion-heading"
      className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#0d1119] sm:p-6"
    >
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 flex-1 items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300">
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                className="h-6 w-6"
              >
                <path
                  d="M8 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M8 3h8v4H8zM7 12h10M7 16h7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2
                  id="profile-completion-heading"
                  className="text-lg font-bold"
                >
                  Profile Completion Status
                </h2>

                <span
                  className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                    isComplete
                      ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300"
                      : "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300"
                  }`}
                >
                  {isComplete ? "Complete" : "In progress"}
                </span>
              </div>

              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                {isComplete
                  ? "Your business profile is complete. You're ready to prepare campaigns."
                  : "Complete the remaining information below to prepare your business profile for campaigns."}
              </p>

              <div className="mt-4 flex items-center gap-3">
                <div
                  className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10"
                  role="progressbar"
                  aria-label="Business profile completion"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={percentage}
                >
                  <div
                    className="h-full rounded-full bg-blue-600 transition-all duration-300"
                    style={{ width: `${percentage}%` }}
                  />
                </div>

                <span className="w-12 text-right text-sm font-bold tabular-nums">
                  {percentage}%
                </span>
              </div>

              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                {completedItems} of {totalItems} profile items completed
              </p>
            </div>
          </div>

          {showAction && (
            <a
              href="/dashboard/settings?tab=business-profile"
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700"
            >
              {isComplete ? "Review profile" : "Complete profile"}
              <span aria-hidden="true">→</span>
            </a>
          )}
        </div>

        {isComplete ? (
          <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-500/20 dark:bg-emerald-500/5">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
              <svg
                aria-hidden="true"
                viewBox="0 0 20 20"
                fill="none"
                className="h-4 w-4"
              >
                <path
                  d="m5 10 3.2 3.2L15 6.5"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>

            <div>
              <p className="text-sm font-semibold text-emerald-800 dark:text-emerald-300">
                All profile sections are complete!
              </p>
              <p className="mt-1 text-sm text-emerald-700 dark:text-emerald-400">
                No further business profile information is required.
              </p>
            </div>
          </div>
        ) : (
          <div className="border-t border-slate-100 pt-5 dark:border-white/10">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Information still required
              </h3>

              <span className="text-xs font-medium text-amber-700 dark:text-amber-300">
                {incompleteItems.length}{" "}
                {incompleteItems.length === 1 ? "section" : "sections"} remaining
              </span>
            </div>

            <div className="space-y-3">
              {incompleteItems.map((item) => (
                <div
                  key={item.key}
                  className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 dark:border-amber-500/20 dark:bg-amber-500/5"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
                          <svg
                            aria-hidden="true"
                            viewBox="0 0 20 20"
                            fill="none"
                            className="h-3.5 w-3.5"
                          >
                            <path
                              d="M10 5.5v5M10 14h.01"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                            />
                            <circle
                              cx="10"
                              cy="10"
                              r="8"
                              stroke="currentColor"
                              strokeWidth="1.5"
                            />
                          </svg>
                        </span>

                        <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                          {item.label}
                        </h4>
                      </div>

                      <ul className="ml-7 mt-2 list-disc space-y-1 pl-4 text-sm text-slate-600 dark:text-slate-400">
                        {item.missingFields.map((field) => (
                          <li key={field}>{field}</li>
                        ))}
                      </ul>
                    </div>

                    <a
                      href={`/dashboard/settings?tab=business-profile#${item.sectionId}`}
                      className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-blue-700 transition hover:text-blue-800 dark:text-blue-300 dark:hover:text-blue-200"
                    >
                      Go to section
                      <span aria-hidden="true">→</span>
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
