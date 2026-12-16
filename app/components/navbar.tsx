"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { User } from "@supabase/supabase-js";
import Image from "next/image";

import { supabaseBrowser } from "../../lib/supabase-browser";
import ThemeToggle from "./theme-toggle";

export default function Navbar() {
  const router = useRouter();

  /**
   * Current authenticated Supabase user.
   *
   * null means there is currently no authenticated user.
   */
  const [user, setUser] = useState<User | null>(null);
  const [businessLogo, setBusinessLogo] = useState<string | null>(null);

  /**
   * Controls the responsive mobile navigation menu.
   */
  const [menuOpen, setMenuOpen] = useState(false);

  /**
   * --------------------------------------------------------------------------
   * SUPABASE AUTHENTICATION
   * --------------------------------------------------------------------------
   *
   * Load the current session when the Navbar mounts and subscribe to future
   * authentication changes.
   *
   * This keeps the Navbar synchronized after:
   * - Login
   * - Signup
   * - Logout
   * - Session restoration
   * - Other Supabase auth state changes
   */
  useEffect(() => {
    let mounted = true;

    /**
     * Load the current authenticated session.
     *
     * getSession() is intentionally used here because the Navbar only needs
     * the current client-side session state to determine which navigation
     * controls should be displayed.
     */
    async function loadSession() {
      const {
        data: { session },
      } = await supabaseBrowser.auth.getSession();

      if (!mounted) return;

      setUser(session?.user ?? null);
    }

    loadSession();

    /**
     * Keep the Navbar synchronized with future authentication changes.
     */
    const {
      data: { subscription },
    } = supabaseBrowser.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;

      setUser(session?.user ?? null);
    });

    /**
     * Clean up the component state and Supabase subscription when the Navbar
     * is unmounted.
     */
    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    let mounted = true;

    async function loadBusinessLogo() {
      if (!user?.id) {
        setBusinessLogo(null);
        return;
      }

      const { data, error } = await supabaseBrowser
        .from("business_profiles")
        .select("logo_url")
        .eq("user_id", user.id)
        .maybeSingle();

      if (!mounted) return;

      if (error) {
        console.error("Navbar business logo load error:", error);
        setBusinessLogo(null);
        return;
      }

      setBusinessLogo(data?.logo_url || null);
    }

    loadBusinessLogo();

    return () => {
      mounted = false;
    };
  }, [user?.id]);

  /**
   * --------------------------------------------------------------------------
   * LOGOUT
   * --------------------------------------------------------------------------
   *
   * Signs the current user out through Supabase, closes the mobile menu,
   * and redirects the user to the Login page.
   */
  async function handleLogout() {
    await supabaseBrowser.auth.signOut();

    setMenuOpen(false);

    router.push("/login");
  }

  /**
   * Close the mobile menu after navigating to a public page.
   */
  function closeMobileMenu() {
    setMenuOpen(false);
  }

  /**
   * --------------------------------------------------------------------------
   * NAVBAR
   * --------------------------------------------------------------------------
   */
  return (
<nav className="sticky top-0 z-50 isolate w-full border-b border-slate-200 bg-white text-slate-950 shadow-sm dark:border-white/10 dark:bg-[#0b0f18] dark:text-white">
      <div className="mx-auto flex min-h-[72px] max-w-7xl items-center justify-between px-6 md:px-10">

        {/* ================================================================== */}
        {/* LOGO                                                               */}
        {/* ================================================================== */}

        <Link
          href="/"
          aria-label="AdCampin Home"
          className="relative flex h-12 w-40 shrink-0 cursor-pointer items-center"
        >
          {/* Light-theme logo */}
          <Image
            src="/light-logo.webp"
            alt="AdCampin"
            fill
            priority
            sizes="160px"
            className="object-contain object-left dark:hidden"
          />

          {/* Dark-theme logo */}
          <Image
            src="/dark-logo.webp"
            alt="AdCampin"
            fill
            priority
            sizes="160px"
            className="hidden object-contain object-left dark:block"
          />
        </Link>

        {/* ================================================================== */}
        {/* DESKTOP NAVIGATION                                                 */}
        {/* ================================================================== */}

        <div className="hidden items-center gap-5 md:flex">

          {/* About */}
          <Link
            href="/about"
            className="text-sm font-medium text-slate-700 transition hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
          >
            About
          </Link>

          {/* How It Works */}
          <Link
            href="/how-it-works"
            className="text-sm font-medium text-slate-700 transition hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
          >
            How It Works
          </Link>

              {/* Pricing */}
              <Link
                href="/pricing"
                onClick={closeMobileMenu}
                className="text-sm font-medium text-slate-700 transition hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
              >
                Pricing
              </Link>

              {/* Blogs */}
              <Link
                href="/blogs/"
                onClick={closeMobileMenu}
                className="text-sm font-medium text-slate-700 transition hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
              >
                Blogs
              </Link>

          {/* Dashboard */}
          {user && (
            <Link
              href="/dashboard"
              className="text-sm font-medium text-slate-700 transition hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
            >
              Dashboard
            </Link>
          )}

          {/* Login */}
          {!user && (
            <button
              type="button"
              onClick={() => router.push("/login")}
              className="text-sm font-medium text-slate-700 transition hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
            >
              Login
            </button>
          )}

          {/* Logout */}
          {user && (
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-lg bg-red-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-red-600"
            >
              Sign Out
            </button>
          )}

          {/* Global Theme Toggle */}
          <ThemeToggle />

          {/* Signed-in business logo / signed-out Get Started */}
          {user ? (
            <Link
              href="/dashboard/settings"
              aria-label="Business Profile"
              title="Business Profile"
              className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-slate-200 bg-slate-100 transition hover:ring-2 hover:ring-blue-500 dark:border-white/15 dark:bg-white/10"
            >
              {businessLogo ? (
                <Image
                  src={businessLogo}
                  alt="Business Profile"
                  width={40}
                  height={40}
                  unoptimized
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="text-sm font-semibold text-slate-700 dark:text-white">
                  {String(user.email || "B").charAt(0).toUpperCase()}
                </span>
              )}
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => router.push("/signup")}
              className="rounded-lg bg-slate-950 px-5 py-2 text-sm font-medium text-white transition hover:bg-slate-800 dark:bg-white dark:text-black dark:hover:bg-gray-200"
            >
              Get Started
            </button>
          )}
        </div>

        {/* ================================================================== */}
        {/* MOBILE CONTROLS                                                    */}
        {/* ================================================================== */}

        <div className="flex items-center gap-3 md:hidden">

          {/* Global Theme Toggle */}
          <ThemeToggle />

          {/* Mobile Hamburger */}
          <button
            type="button"
            aria-label={
              menuOpen ? "Close navigation menu" : "Open navigation menu"
            }
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((current) => !current)}
            className="rounded-lg border border-slate-200 px-3 py-2 text-2xl leading-none text-slate-700 transition hover:bg-slate-100 dark:border-white/10 dark:text-white dark:hover:bg-white/10"
          >
            {menuOpen ? "×" : "☰"}
          </button>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* MOBILE MENU                                                          */}
      {/* ==================================================================== */}

      {menuOpen && (
        <div className="border-t border-slate-200 bg-white px-6 py-5 dark:border-white/10 dark:bg-[#0b0f18] md:hidden">
          <div className="flex flex-col gap-4">

            {/* About */}
            <Link
              href="/about"
              onClick={closeMobileMenu}
              className="text-sm font-medium text-slate-700 transition hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
            >
              About
            </Link>

            {/* How It Works */}
            <Link
              href="/how-it-works"
              onClick={closeMobileMenu}
              className="text-sm font-medium text-slate-700 transition hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
            >
              How It Works
            </Link>

            {/* Pricing */}
            <Link
              href="/pricing"
              onClick={closeMobileMenu}
              className="text-sm font-medium text-slate-700 transition hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
            >
              Pricing
            </Link>

            {/* Dashboard */}
            {user && (
              <Link
                href="/dashboard"
                onClick={closeMobileMenu}
                className="text-sm font-medium text-slate-700 transition hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
              >
                Dashboard
              </Link>
            )}

            {/* Login */}
            {!user && (
              <button
                type="button"
                onClick={() => {
                  closeMobileMenu();
                  router.push("/login");
                }}
                className="text-left text-sm font-medium text-slate-700 transition hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
              >
                Sign In
              </button>
            )}

            {/* Logout */}
            {user && (
              <button
                type="button"
                onClick={handleLogout}
                className="rounded-lg bg-red-500 px-4 py-2 text-left text-sm font-medium text-white transition hover:bg-red-600"
              >
                Sign Out
              </button>
            )}

            {/* Signed-in business profile / signed-out Get Started */}
            {user ? (
              <Link
                href="/dashboard/settings"
                onClick={closeMobileMenu}
                className="flex items-center gap-3 rounded-lg py-2 text-sm font-medium text-slate-700 dark:text-slate-200"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-slate-200 bg-slate-100 dark:border-white/15 dark:bg-white/10">
                  {businessLogo ? (
                    <Image
                      src={businessLogo}
                      alt="Business Profile"
                      width={36}
                      height={36}
                      unoptimized
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span>
                      {String(user.email || "B").charAt(0).toUpperCase()}
                    </span>
                  )}
                </span>
                Business Profile
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => {
                  closeMobileMenu();
                  router.push("/signup");
                }}
                className="rounded-lg bg-slate-950 px-5 py-2 text-left text-sm font-medium text-white transition hover:bg-slate-800 dark:bg-white dark:text-black dark:hover:bg-gray-200"
              >
                Get Started
              </button>
            )}
          </div>
        </div>
      )}
    </nav>
  );
}