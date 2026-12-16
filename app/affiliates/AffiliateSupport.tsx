
"use client";

import { useCallback, useEffect, useState } from "react";
import {
  LifeBuoy,
  MessageCircle,
  Plus,
  Send,
  ArrowLeft,
  RefreshCw,
  Loader2,
} from "lucide-react";

type TicketStatus =
  | "open"
  | "in_progress"
  | "waiting_on_affiliate"
  | "resolved"
  | "closed";

type Ticket = {
  id: string;
  ticket_number: number;
  subject: string;
  category: string;
  priority: string;
  status: TicketStatus;
  last_message_at: string;
  created_at: string;
};

type TicketMessage = {
  id: string;
  sender_type: "affiliate" | "admin";
  message: string;
  created_at: string;
};

const categories = [
  { value: "account", label: "Account" },
  { value: "referrals", label: "Referrals" },
  { value: "commissions", label: "Commissions" },
  { value: "payouts", label: "Payouts" },
  { value: "bank_details", label: "Bank details" },
  { value: "technical", label: "Technical issue" },
  { value: "other", label: "Other" },
];

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10 dark:border-white/10 dark:bg-[#0d1119] dark:text-white";

function formatDate(value: string) {
  return new Date(value).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function statusLabel(status: TicketStatus) {
  return status.replaceAll("_", " ");
}

function statusClass(status: TicketStatus) {
  if (status === "resolved" || status === "closed") {
    return "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400";
  }

  if (status === "waiting_on_affiliate") {
    return "bg-amber-100 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400";
  }

  if (status === "in_progress") {
    return "bg-blue-100 text-blue-700 dark:bg-blue-500/10 dark:text-blue-400";
  }

  return "bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-300";
}

export default function AffiliateSupport() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [messages, setMessages] = useState<TicketMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [conversationLoading, setConversationLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [showNewTicket, setShowNewTicket] = useState(false);
  const [subject, setSubject] = useState("");
  const [category, setCategory] = useState("account");
  const [newMessage, setNewMessage] = useState("");
  const [reply, setReply] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadTickets = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/affiliates/support", {
        cache: "no-store",
      });
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || "Unable to load support tickets.");
      }

      setTickets(result.tickets ?? []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load support tickets.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTickets();
  }, [loadTickets]);

  async function openTicket(ticket: Ticket) {
    setSelectedTicket(ticket);
    setShowNewTicket(false);
    setConversationLoading(true);
    setError("");
    setMessages([]);

    try {
      const response = await fetch(
        `/api/affiliates/support/${ticket.id}`,
        { cache: "no-store" },
      );
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || "Unable to load this conversation.");
      }

      setMessages(result.messages ?? []);
      if (result.ticket) setSelectedTicket(result.ticket);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load conversation.",
      );
    } finally {
      setConversationLoading(false);
    }
  }

  async function createTicket(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch("/api/affiliates/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject,
          category,
          message: newMessage,
        }),
      });
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || "Unable to create your ticket.");
      }

      setSubject("");
      setCategory("account");
      setNewMessage("");
      setShowNewTicket(false);
      setSuccess("Your support ticket has been submitted.");
      await loadTickets();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to create support ticket.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function sendReply(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedTicket || !reply.trim()) return;

    setSubmitting(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `/api/affiliates/support/${selectedTicket.id}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: reply.trim() }),
        },
      );
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || "Unable to send your reply.");
      }

      setReply("");
      await openTicket(selectedTicket);
      await loadTickets();
      setSuccess("Your reply has been sent.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to send your reply.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  const canReply =
    selectedTicket &&
    selectedTicket.status !== "resolved" &&
    selectedTicket.status !== "closed";

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#10151f]">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-blue-100 p-3 dark:bg-blue-500/10">
            <LifeBuoy className="h-6 w-6 text-blue-600" />
          </div>
          <div>
            <h3 className="text-lg font-bold">Affiliate Support</h3>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Contact our affiliate team and track your support requests.
            </p>
          </div>
        </div>

        {!selectedTicket && !showNewTicket && (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void loadTickets()}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold transition hover:bg-slate-50 disabled:opacity-50 dark:border-white/10 dark:hover:bg-white/5"
            >
              <RefreshCw className="h-4 w-4" />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => {
                setShowNewTicket(true);
                setError("");
                setSuccess("");
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" />
              New ticket
            </button>
          </div>
        )}
      </div>

      {(error || success) && (
        <div
          role={error ? "alert" : "status"}
          className={`mt-5 rounded-xl border p-3 text-sm ${
            error
              ? "border-red-200 bg-red-50 text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300"
              : "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-300"
          }`}
        >
          {error || success}
        </div>
      )}

      {showNewTicket ? (
        <div className="mt-6">
          <button
            type="button"
            onClick={() => {
              setShowNewTicket(false);
              setError("");
            }}
            className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-blue-600"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to tickets
          </button>

          <h4 className="mb-4 text-base font-bold">Create a support ticket</h4>

          <form onSubmit={createTicket} className="space-y-4">
            <div>
              <label className="mb-2 block text-sm font-medium">
                Subject
              </label>
              <input
                required
                minLength={5}
                maxLength={160}
                value={subject}
                onChange={(event) => setSubject(event.target.value)}
                className={inputClass}
                placeholder="Briefly describe what you need help with"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">
                Category
              </label>
              <select
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                className={inputClass}
              >
                {categories.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">
                Describe your issue
              </label>
              <textarea
                required
                minLength={1}
                maxLength={10000}
                rows={5}
                value={newMessage}
                onChange={(event) => setNewMessage(event.target.value)}
                className={inputClass}
                placeholder="Provide details so our team can assist you..."
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              {submitting ? "Submitting..." : "Submit ticket"}
            </button>
          </form>
        </div>
      ) : selectedTicket ? (
        <div className="mt-6">
          <button
            type="button"
            onClick={() => {
              setSelectedTicket(null);
              setMessages([]);
              setReply("");
              setError("");
              setSuccess("");
            }}
            className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-blue-600"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to all tickets
          </button>

          <div className="rounded-xl border border-slate-200 p-4 dark:border-white/10">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-slate-400">
                  TICKET #{selectedTicket.ticket_number}
                </p>
                <h4 className="mt-1 font-bold">{selectedTicket.subject}</h4>
              </div>
              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${statusClass(selectedTicket.status)}`}
              >
                {statusLabel(selectedTicket.status)}
              </span>
            </div>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              {categories.find((item) => item.value === selectedTicket.category)?.label ??
                selectedTicket.category}{" "}
              · Created {formatDate(selectedTicket.created_at)}
            </p>
          </div>

          {conversationLoading ? (
            <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-500">
              <Loader2 className="h-5 w-5 animate-spin" />
              Loading conversation...
            </div>
          ) : (
            <div className="mt-5 space-y-4">
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={`flex ${
                    message.sender_type === "affiliate"
                      ? "justify-end"
                      : "justify-start"
                  }`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl p-4 ${
                      message.sender_type === "affiliate"
                        ? "bg-blue-600 text-white"
                        : "border border-slate-200 bg-slate-50 text-slate-800 dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
                    }`}
                  >
                    <p className="mb-2 text-xs font-semibold opacity-70">
                      {message.sender_type === "affiliate"
                        ? "You"
                        : "AdCampin Support"}
                    </p>
                    <p className="whitespace-pre-wrap text-sm leading-6">
                      {message.message}
                    </p>
                    <p className="mt-2 text-right text-[11px] opacity-60">
                      {formatDate(message.created_at)}
                    </p>
                  </div>
                </div>
              ))}

              {messages.length === 0 && (
                <p className="py-6 text-center text-sm text-slate-500">
                  No messages in this conversation yet.
                </p>
              )}
            </div>
          )}

          {canReply ? (
            <form onSubmit={sendReply} className="mt-5 space-y-3">
              <textarea
                required
                maxLength={10000}
                rows={3}
                value={reply}
                onChange={(event) => setReply(event.target.value)}
                className={inputClass}
                placeholder="Write your reply..."
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={submitting || !reply.trim() || conversationLoading}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  Send reply
                </button>
              </div>
            </form>
          ) : (
            <p className="mt-5 rounded-xl bg-slate-100 p-4 text-sm text-slate-600 dark:bg-white/5 dark:text-slate-400">
              This ticket is closed. If you need further assistance, please
              create a new ticket.
            </p>
          )}
        </div>
      ) : loading ? (
        <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin" />
          Loading your support tickets...
        </div>
      ) : tickets.length === 0 ? (
        <div className="mt-6 rounded-xl border border-dashed border-slate-300 py-10 text-center dark:border-white/10">
          <MessageCircle className="mx-auto h-8 w-8 text-slate-400" />
          <p className="mt-3 font-semibold">No support tickets yet</p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Create a ticket if you need help with your affiliate account.
          </p>
          <button
            type="button"
            onClick={() => setShowNewTicket(true)}
            className="mt-4 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Create your first ticket
          </button>
        </div>
      ) : (
        <div className="mt-6 divide-y divide-slate-100 dark:divide-white/5">
          {tickets.map((ticket) => (
            <button
              type="button"
              key={ticket.id}
              onClick={() => void openTicket(ticket)}
              className="flex w-full items-center justify-between gap-4 py-4 text-left transition hover:bg-slate-50 dark:hover:bg-white/[0.03]"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-slate-400">
                    #{ticket.ticket_number}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold capitalize ${statusClass(ticket.status)}`}
                  >
                    {statusLabel(ticket.status)}
                  </span>
                </div>
                <p className="mt-2 truncate text-sm font-semibold">
                  {ticket.subject}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Updated {formatDate(ticket.last_message_at)}
                </p>
              </div>
              <MessageCircle className="h-5 w-5 shrink-0 text-slate-400" />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
