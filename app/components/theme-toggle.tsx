"use client";

import { useSyncExternalStore } from "react";
import { useTheme } from "next-themes";

const subscribe = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

export default function ThemeToggle() {
  const { theme, setTheme, resolvedTheme } = useTheme();

  const mounted = useSyncExternalStore(
    subscribe,
    getClientSnapshot,
    getServerSnapshot
  );

  if (!mounted) {
    return (
      <div className="h-9 w-[72px] rounded-full border border-gray-200 bg-gray-100 dark:border-gray-700 dark:bg-gray-800" />
    );
  }

  const isDark = theme === "dark" || (theme === "system" && resolvedTheme === "dark");

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? "light" : "dark")}
      aria-label={`Switch to ${isDark ? "light" : "dark"} theme`}
      className="relative flex h-9 w-[72px] items-center rounded-full border border-gray-200 bg-gray-100 p-1 transition-colors dark:border-gray-700 dark:bg-gray-800"
    >
      <span
        className={`flex h-7 w-7 items-center justify-center rounded-full bg-white text-sm shadow-sm transition-transform dark:bg-gray-700 ${
          isDark ? "translate-x-8" : "translate-x-0"
        }`}
      >
        {isDark ? "🌙" : "☀️"}
      </span>

      <span className="absolute left-2 text-xs opacity-60">
        ☀
      </span>

      <span className="absolute right-2 text-xs opacity-60">
        ☾
      </span>
    </button>
  );
}