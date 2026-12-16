/**
 * ============================================================================
 * AdCampin — Contact Page
 * ============================================================================
 *
 * PURPOSE
 * - Provides the public Contact Us form.
 * - Sends submitted messages to the existing /api/contact endpoint.
 * - Preserves the existing loading, success, reset, and submission behavior.
 * - Uses the global Navbar with Light / Dark theme support.
 *
 * THEME
 * - Supports both Light and Dark themes through Tailwind dark: variants.
 * - Does not manage theme state locally.
 * - Theme switching is handled globally by ThemeToggle / next-themes.
 *
 * FORM BEHAVIOR
 * - Name, email, and message remain required.
 * - Existing hidden honeypot field is preserved.
 * - Existing POST endpoint is preserved.
 * - Existing success state and form reset behavior are preserved.
 *
 * IMPORTANT
 * - No API behavior has been changed.
 * - No existing form fields have been removed.
 * - No existing submission functionality has been removed.
 * ============================================================================
 */

"use client";

import { useState } from "react";
import Navbar from "../components/navbar";

export default function ContactPage() {
  /**
   * Indicates whether the contact form is currently being submitted.
   */
  const [loading, setLoading] = useState(false);

  /**
   * Indicates that the contact form was successfully submitted.
   */
  const [success, setSuccess] = useState(false);

  /**
   * --------------------------------------------------------------------------
   * FORM SUBMISSION
   * --------------------------------------------------------------------------
   *
   * Sends the form data to the existing /api/contact endpoint.
   */
  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setLoading(true);
    setSuccess(false);

    const form = e.currentTarget;

    const data = {
      name: (form.elements.namedItem("name") as HTMLInputElement).value,
      email: (form.elements.namedItem("email") as HTMLInputElement).value,
      message: (form.elements.namedItem("message") as HTMLTextAreaElement)
        .value,
    };

    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      });

      const result = await res.json();

      if (result.success) {
        setSuccess(true);
        form.reset();
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      {/* ================================================================== */}
      {/* GLOBAL NAVIGATION                                                  */}
      {/* ================================================================== */}

      <Navbar />

      {/* ================================================================== */}
      {/* CONTACT CONTENT                                                     */}
      {/* ================================================================== */}

      <main className="min-h-screen bg-white text-slate-950 transition-colors dark:bg-black dark:text-white">
        <div className="mx-auto max-w-3xl px-6 py-20">
          {/* Page Heading */}
          <h1 className="mb-4 text-4xl font-bold tracking-tight text-slate-950 dark:text-white">
            Contact Us
          </h1>

          {/* Introduction */}
          <p className="mb-10 leading-7 text-slate-600 dark:text-gray-400">
            Have questions about AdCampin? Send us a message and our team will
            get back to you as soon as possible.
          </p>

          {/* ================================================================= */}
          {/* SUCCESS MESSAGE                                                   */}
          {/* ================================================================= */}

          {success && (
            <div
              role="status"
              className="mb-6 rounded-lg border border-green-500/30 bg-green-500/10 p-4 text-green-700 dark:text-green-400"
            >
              ✅ Your message has been sent successfully. We’ll get back to
              you soon.
            </div>
          )}

          {/* ================================================================= */}
          {/* CONTACT FORM                                                      */}
          {/* ================================================================= */}

          <form
            onSubmit={handleSubmit}
            className="space-y-6 rounded-xl border border-slate-200 bg-slate-50 p-8 shadow-sm backdrop-blur transition-colors dark:border-white/10 dark:bg-white/5"
          >
            {/* =============================================================== */}
            {/* HONEYPOT FIELD                                                   */}
            {/* =============================================================== */}

            <input
              type="text"
              name="website"
              autoComplete="off"
              tabIndex={-1}
              aria-hidden="true"
              className="hidden"
            />

            {/* =============================================================== */}
            {/* NAME                                                             */}
            {/* =============================================================== */}

            <div>
              <label
                htmlFor="contact-name"
                className="mb-2 block text-sm font-medium text-slate-700 dark:text-gray-400"
              >
                Your Name
              </label>

              <input
                id="contact-name"
                name="name"
                type="text"
                required
                placeholder="John Doe"
                className="w-full rounded-lg border border-slate-200 bg-white p-3 text-slate-950 placeholder-slate-400 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-white/10 dark:bg-black/40 dark:text-white dark:placeholder-gray-500 dark:focus:border-blue-500"
              />
            </div>

            {/* =============================================================== */}
            {/* EMAIL                                                            */}
            {/* =============================================================== */}

            <div>
              <label
                htmlFor="contact-email"
                className="mb-2 block text-sm font-medium text-slate-700 dark:text-gray-400"
              >
                Email Address
              </label>

              <input
                id="contact-email"
                name="email"
                type="email"
                required
                placeholder="john@email.com"
                className="w-full rounded-lg border border-slate-200 bg-white p-3 text-slate-950 placeholder-slate-400 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-white/10 dark:bg-black/40 dark:text-white dark:placeholder-gray-500 dark:focus:border-blue-500"
              />
            </div>

            {/* =============================================================== */}
            {/* MESSAGE                                                          */}
            {/* =============================================================== */}

            <div>
              <label
                htmlFor="contact-message"
                className="mb-2 block text-sm font-medium text-slate-700 dark:text-gray-400"
              >
                Message
              </label>

              <textarea
                id="contact-message"
                name="message"
                required
                rows={5}
                placeholder="How can we help you?"
                className="w-full resize-y rounded-lg border border-slate-200 bg-white p-3 text-slate-950 placeholder-slate-400 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-white/10 dark:bg-black/40 dark:text-white dark:placeholder-gray-500 dark:focus:border-blue-500"
              />
            </div>

            {/* =============================================================== */}
            {/* SUBMIT BUTTON                                                    */}
            {/* =============================================================== */}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-blue-600 py-3 font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? "Sending..." : "Send Message"}
            </button>
          </form>
        </div>
      </main>
    </>
  );
}