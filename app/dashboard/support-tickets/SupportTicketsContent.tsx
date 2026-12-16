
"use client";

import { FormEvent, useEffect, useState } from "react";

type SupportTicket = {
  id: string;
  subject: string;
  description: string;
  source: "dashboard" | "chatbot";
  status: "Pending" | "Completed";
  resolution_note: string | null;
  created_at: string;
  updated_at: string;
};

export default function SupportTicketsContent() {
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [subject, setSubject] = useState("");
  const [otherSubject, setOtherSubject] = useState("");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showForm, setShowForm] = useState(false);

  async function loadTickets() {
    try {
      setError("");

      const response = await fetch("/api/support-tickets", {
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || "Unable to load support tickets.");
      }

      setTickets(data.tickets ?? []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load support tickets.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadTickets();
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (submitting) return;

    setSubmitting(true);
    setError("");
    setNotice("");

    try {
      const response = await fetch("/api/support-tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject: subject === "Other" ? otherSubject.trim() : subject,
          description,
          source: "dashboard",
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || "Unable to create support ticket.");
      }

      setTickets((current) => [data.ticket, ...current]);
      setSubject("");
      setOtherSubject("");
      setDescription("");
      setShowForm(false);
      setNotice("Your support ticket has been submitted successfully.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to create support ticket.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-[#0d1119] sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-3xl">
              Support Tickets
            </h1>

            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              Submit a support request and keep track of its progress.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setShowForm((current) => !current);
              setError("");
              setNotice("");
            }}
            className="inline-flex items-center justify-center rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700"
          >
            {showForm ? "Cancel" : "+ Create Ticket"}
          </button>
        </div>
      </section>

      {notice && (
        <div
          role="status"
          className="rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700 dark:border-green-500/20 dark:bg-green-500/10 dark:text-green-400"
        >
          {notice}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400"
        >
          {error}
        </div>
      )}

      {showForm && (
        <section className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-[#0d1119] sm:p-8">
          <h2 className="text-lg font-bold text-slate-950 dark:text-white">
            Create a Support Ticket
          </h2>

          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Describe the issue you&apos;re experiencing.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            <div>
              <label
                htmlFor="ticket-subject"
                className="mb-2 block text-sm font-semibold text-slate-700 dark:text-slate-300"
              >
                Subject
              </label>
              <select
                id="ticket-subject"
                value={subject}
                onChange={(event) => {
                  setSubject(event.target.value);
                  setOtherSubject("");
                }}
                required
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-blue-500 dark:border-white/10 dark:bg-[#0d1119] dark:text-white"
              >
                <option value="">Select an issue category</option>
                <option value="Account & Login">Account & Login</option>
                <option value="Business Profile">Business Profile</option>
                <option value="Campaigns">Campaigns</option>
                <option value="Payments & Billing">Payments & Billing</option>
                <option value="AI Credits">AI Credits</option>
                <option value="Leads & Reports">Leads & Reports</option>
                <option value="Technical Issue">Technical Issue</option>
                <option value="Other">Other</option>
              </select>

              {subject === "Other" && (
                <input
                  type="text"
                  value={otherSubject}
                  onChange={(event) => setOtherSubject(event.target.value)}
                  minLength={3}
                  maxLength={120}
                  required
                  placeholder="Enter your subject"
                  className="mt-3 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-blue-500 dark:border-white/10 dark:bg-white/5 dark:text-white"
                />
              )}
            </div>

            <div>
              <label
                htmlFor="ticket-description"
                className="mb-2 block text-sm font-semibold text-slate-700 dark:text-slate-300"
              >
                Description
              </label>

              <textarea
                id="ticket-description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                minLength={10}
                maxLength={5000}
                required
                rows={5}
                placeholder="Explain the issue in detail..."
                className="w-full resize-y rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-blue-500 dark:border-white/10 dark:bg-white/5 dark:text-white"
              />

              <p className="mt-1 text-right text-xs text-slate-400">
                {description.length}/5000
              </p>
            </div>

            <div className="flex flex-wrap justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                disabled={submitting}
                className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={
                  submitting ||
                  !subject ||
                  (subject === "Other" && otherSubject.trim().length < 3) ||
                  description.trim().length < 10
                }
                className="rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting ? "Submitting..." : "Submit Ticket"}
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="rounded-[28px] border border-slate-200 bg-white shadow-sm dark:border-white/10 dark:bg-[#0d1119]">
        <div className="border-b border-slate-200 px-6 py-5 dark:border-white/10 sm:px-8">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-slate-950 dark:text-white">
              Your Tickets
            </h2>

            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600 dark:bg-white/5 dark:text-slate-300">
              {tickets.length} Total
            </span>
          </div>
        </div>

        <div className="p-6 sm:p-8">
          {loading ? (
            <p className="py-8 text-center text-sm text-slate-500">
              Loading support tickets...
            </p>
          ) : tickets.length === 0 ? (
            <div className="py-10 text-center">
              <div className="text-4xl">✉</div>

              <h3 className="mt-4 font-semibold text-slate-900 dark:text-white">
                No support tickets yet
              </h3>

              <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                Create a ticket if you need help with AdCampin.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {tickets.map((ticket) => (
                <article
                  key={ticket.id}
                  className="rounded-2xl border border-slate-200 p-5 dark:border-white/10"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <h3 className="font-semibold text-slate-900 dark:text-white">
                        {ticket.subject}
                      </h3>

                      <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-slate-600 dark:text-slate-400">
                        {ticket.description}
                      </p>
                    </div>

                    <span
                      className={`inline-flex w-fit shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
                        ticket.status === "Completed"
                          ? "bg-green-100 text-green-700 dark:bg-green-500/10 dark:text-green-400"
                          : "bg-amber-100 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400"
                      }`}
                    >
                      {ticket.status}
                    </span>
                  </div>

                  {ticket.status === "Completed" && ticket.resolution_note && (
                    <div className="mt-5 rounded-xl border border-green-200 bg-green-50 p-4 dark:border-green-500/20 dark:bg-green-500/10">
                      <div className="flex items-center gap-2">
                        <span className="text-green-600 dark:text-green-400">
                          ✓
                        </span>
                        <h4 className="text-sm font-semibold text-green-800 dark:text-green-400">
                          Support Team Resolution
                        </h4>
                      </div>

                      <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-green-800 dark:text-green-300">
                        {ticket.resolution_note}
                      </p>
                    </div>
                  )}

                  <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-slate-100 pt-3 text-xs text-slate-400 dark:border-white/5">
                    <span>
                      Submitted:{" "}
                      {new Date(ticket.created_at).toLocaleString("en-IN")}
                    </span>

                    <span>
                      Source: {ticket.source === "chatbot" ? "Support Chat" : "Dashboard"}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
