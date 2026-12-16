"use client";

import { useMemo, useState } from "react";

type LeadStatus = "hot" | "warm" | "cold";

type Lead = {
  id: string;
  name: string;
  phone: string;
  email: string;
  status: LeadStatus;
};

const filters = [
  { id: "all", label: "All" },
  { id: "hot", label: "Hot" },
  { id: "warm", label: "Warm" },
  { id: "cold", label: "Cold" },
] as const;

const leads: Lead[] = [];

export default function LeadsContent() {
  const [activeFilter, setActiveFilter] = useState<(typeof filters)[number]["id"]>(
    "all"
  );
  const [search, setSearch] = useState("");

  const filteredLeads = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    return leads.filter((lead) => {
      const matchesFilter =
        activeFilter === "all" || lead.status === activeFilter;

      const matchesSearch =
        !normalizedSearch ||
        lead.name.toLowerCase().includes(normalizedSearch) ||
        lead.phone.toLowerCase().includes(normalizedSearch) ||
        lead.email.toLowerCase().includes(normalizedSearch);

      return matchesFilter && matchesSearch;
    });
  }, [activeFilter, search]);

  const counts = {
    all: leads.length,
    hot: leads.filter((lead) => lead.status === "hot").length,
    warm: leads.filter((lead) => lead.status === "warm").length,
    cold: leads.filter((lead) => lead.status === "cold").length,
  };

  return (
    <div className="mx-auto max-w-[1500px]">
      <section className="mb-6">
        <h1 className="text-3xl font-black tracking-tight text-slate-950 dark:text-white sm:text-4xl">
          Lead Inbox
        </h1>

        <p className="mt-1 text-base text-slate-500 dark:text-slate-400">
          {leads.length} total {leads.length === 1 ? "lead" : "leads"}
        </p>
      </section>

      <section className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-2">
          {filters.map((filter) => {
            const isActive = activeFilter === filter.id;

            return (
              <button
                key={filter.id}
                type="button"
                onClick={() => setActiveFilter(filter.id)}
                className={`flex items-center gap-2 rounded-full border px-4 py-2.5 text-sm font-bold transition ${
                  isActive
                    ? "border-slate-500 bg-slate-500 text-white dark:border-slate-600 dark:bg-slate-600"
                    : "border-slate-200 bg-white text-slate-500 hover:border-slate-300 hover:text-slate-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:border-white/20 dark:hover:text-white"
                }`}
              >
                <span>
                  {filter.id === "all"
                    ? "♙"
                    : filter.id === "hot"
                      ? "♨"
                      : filter.id === "warm"
                        ? "⌁"
                        : "❄"}
                </span>

                <span>{filter.label}</span>

                <span
                  className={`rounded-full px-2 py-0.5 text-xs ${
                    isActive
                      ? "bg-white/20 text-white"
                      : "bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-slate-400"
                  }`}
                >
                  {counts[filter.id]}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:w-[280px]">
          <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">
            ⌕
          </span>

          <input
            type="text"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by name or phone"
            className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-11 pr-4 text-sm font-medium text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 dark:border-white/10 dark:bg-white/5 dark:text-white dark:placeholder:text-slate-500"
          />
        </div>
      </section>

      <section className="min-h-[250px] rounded-[24px] border border-slate-200 bg-white shadow-sm dark:border-white/10 dark:bg-[#0d1119]">
        {filteredLeads.length === 0 ? (
          <div className="flex min-h-[250px] flex-col items-center justify-center px-6 py-16 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100 text-3xl text-slate-300 dark:bg-white/5 dark:text-slate-600">
              ♙
            </div>

            <h2 className="mt-5 text-base font-black text-slate-700 dark:text-slate-200">
              {search || activeFilter !== "all"
                ? "No matching leads"
                : "No leads found"}
            </h2>

            <p className="mt-2 max-w-md text-sm leading-6 text-slate-400 dark:text-slate-500">
              {search || activeFilter !== "all"
                ? "Try changing your search or filter."
                : "Leads from your campaigns will appear here."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <div className="min-w-[760px]">
              <div className="grid grid-cols-[1.5fr_1.2fr_1.5fr_120px] gap-4 border-b border-slate-200 px-6 py-4 text-xs font-black uppercase tracking-wider text-slate-400 dark:border-white/10">
                <span>Name</span>
                <span>Phone</span>
                <span>Email</span>
                <span>Status</span>
              </div>

              {filteredLeads.map((lead) => (
                <div
                  key={lead.id}
                  className="grid grid-cols-[1.5fr_1.2fr_1.5fr_120px] gap-4 border-b border-slate-100 px-6 py-5 text-sm last:border-0 dark:border-white/5"
                >
                  <span className="font-bold text-slate-900 dark:text-white">
                    {lead.name}
                  </span>

                  <span className="text-slate-500 dark:text-slate-400">
                    {lead.phone}
                  </span>

                  <span className="text-slate-500 dark:text-slate-400">
                    {lead.email}
                  </span>

                  <span className="font-bold capitalize text-slate-600 dark:text-slate-300">
                    {lead.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}