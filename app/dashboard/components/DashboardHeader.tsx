"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { useTheme } from "next-themes";

import { supabaseBrowser } from "@/lib/supabase-browser";

type DashboardHeaderProps = {
  displayName: string;
  credits?: number | null;
  planLabel?: string | null;
};

export default function DashboardHeader({
  displayName,
  credits = null,
  planLabel = "TRIAL",
}: DashboardHeaderProps) {
  const firstName =
    displayName?.trim()?.split(/\s+/)[0] || "there";

  const { resolvedTheme, setTheme } = useTheme();

  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const darkMode = mounted && resolvedTheme === "dark";

  async function handleLogout() {
    await supabaseBrowser.auth.signOut();
    window.location.href = "/";
  }

  function toggleTheme() {
    setTheme(darkMode ? "light" : "dark");
  }

  return (
    <header className="sticky top-0 z-30 flex h-[76px] items-center justify-between border-b border-slate-200 bg-white/95 px-5 backdrop-blur transition-colors dark:border-white/10 dark:bg-[#0b0f17]/95 sm:px-8">
      <div className="min-w-0 lg:hidden">
        <Link
          href="/dashboard"
          className="text-xl font-bold tracking-tight text-slate-950 dark:text-white"
        >
          AdCampin<span className="text-blue-600">.</span>
        </Link>
      </div>

      <div className="ml-auto flex items-center gap-3">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={
            !mounted
              ? "Change theme"
              : darkMode
                ? "Switch to light theme"
                : "Switch to dark theme"
          }
          title={
            !mounted
              ? "Change theme"
              : darkMode
                ? "Switch to light theme"
                : "Switch to dark theme"
          }
          className="relative flex h-10 w-[76px] items-center rounded-full border border-slate-200 bg-slate-100 px-1.5 shadow-sm transition-colors dark:border-white/10 dark:bg-slate-800"
        >
          <span
            className={`absolute flex h-7 w-7 items-center justify-center rounded-full bg-white text-sm shadow-sm transition-transform duration-200 dark:bg-slate-950 ${
              darkMode ? "translate-x-[34px]" : "translate-x-0"
            }`}
          >
            {!mounted ? "◐" : darkMode ? "🌙" : "☀️"}
          </span>

          <span className="flex w-full items-center justify-between px-1 text-[11px]">
            <span className={darkMode ? "opacity-40" : "opacity-100"}>
              ☀
            </span>
            <span className={darkMode ? "opacity-100" : "opacity-40"}>
              ☾
            </span>
          </span>
        </button>

        <div className="hidden items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 shadow-sm dark:border-white/10 dark:bg-white/5 dark:text-slate-300 sm:flex">
          <span className="text-blue-600">ϟ</span>
          {credits === null ? "Credits" : `${credits} credits`}
        </div>

        <button
          type="button"
          aria-label="Notifications"
          className="flex h-10 w-10 items-center justify-center rounded-full border border-transparent text-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:text-slate-500 dark:hover:bg-white/5 dark:hover:text-white"
        >
          ♧
        </button>

<div className="relative">
  <button
    type="button"
    onClick={() =>
      setProfileMenuOpen((current) => !current)
    }
    className="flex items-center gap-2.5 rounded-xl px-2 py-1.5 transition hover:bg-slate-100 dark:hover:bg-white/5"
    aria-expanded={profileMenuOpen}
    aria-label="Open account menu"
  >
    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-600 text-sm font-bold text-white">
      {firstName.charAt(0).toUpperCase()}
    </div>

    <div className="hidden text-left sm:block">
      <p className="max-w-[130px] truncate text-sm font-bold text-slate-950 dark:text-white">
        {firstName}
      </p>

      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-slate-500 dark:bg-white/10 dark:text-slate-400">
        {planLabel || "TRIAL"}
      </span>
    </div>

    <span className="hidden text-slate-400 sm:block">
      {profileMenuOpen ? "⌃" : "⌄"}
    </span>
  </button>

  {profileMenuOpen && (
    <div className="absolute right-0 top-full z-50 mt-2 w-48 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-lg dark:border-white/10 dark:bg-[#10151f]">
      <Link
        href="/dashboard/settings"
        onClick={() => setProfileMenuOpen(false)}
        className="block px-4 py-3 text-sm font-medium text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/5"
      >
        Settings
      </Link>

      <button
        type="button"
        onClick={handleLogout}
        className="w-full px-4 py-3 text-left text-sm font-medium text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
      >
        Sign Out
      </button>
    </div>
  )}
</div>
      </div>
    </header>
  );
}
