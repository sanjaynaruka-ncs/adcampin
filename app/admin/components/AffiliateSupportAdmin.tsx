
"use client";

import { useCallback, useEffect, useState } from "react";
import {
  LifeBuoy,
  MessageCircle,
  RefreshCw,
  Send,
  Loader2,
  ArrowLeft,
} from "lucide-react";

type TicketStatus =
  | "open"
  | "in_progress"
  | "waiting_on_affiliate"
  | "resolved"
  | "closed";

type AffiliateInfo = {
  display_name: string | null;
  email: string | null;
  affiliate_code: string | null;
};

type Ticket = {
  id: string;
  ticket_number: number;
  affiliate_id: string;
  subject: string;
  category: string;
  priority: string;
  status: TicketStatus;
  last_message_at: string;
  created_at: string;
  affiliates: AffiliateInfo | AffiliateInfo[] | null;
};

type TicketMessage = {
  id: string;
  sender_type: "affiliate" | "admin";
  sender_user_id: string;
  message: string;
  created_at: string;
};

const statuses: { value: TicketStatus; label: string }[] = [
  { value: "open", label: "Open" },
  { value: "in_progress", label: "In progress" },
  { value: "waiting_on_affiliate", label: "Waiting on affiliate" },
  { value: "resolved", label: "Resolved" },
  { value: "closed", label: "Closed" },
];

const categories: Record<string, string> = {
  account: "Account",
  referrals: "Referrals",
  commissions: "Commissions",
  payouts: "Payouts",
  bank_details: "Bank details",
  technical: "Technical",
  other: "Other",
};

function formatDate(value: string) {
  return new Date(value).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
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

function affiliateInfo(ticket: Ticket): AffiliateInfo {
  const emptyAffiliate: AffiliateInfo = {
    display_name: "",
    email: "",
    affiliate_code: "",
  };

  return Array.isArray(ticket.affiliates)
    ? ticket.affiliates[0] ?? emptyAffiliate
    : ticket.affiliates ?? emptyAffiliate;
}

export default function AffiliateSupportAdmin() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [messages, setMessages] = useState<TicketMessage[]>([]);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [conversationLoading, setConversationLoading] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [reply, setReply] = useState("");
  const [status, setStatus] = useState<TicketStatus>("open");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadTickets = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const query =
        filter === "all" ? "" : `?status=${encodeURIComponent(filter)}`;

      const response = await fetch(
        `/api/admin/affiliates/support${query}`,
        { cache: "no-store" },
      );
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || "Unable to load affiliate tickets.");
      }

      setTickets(result.tickets ?? []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load affiliate support tickets.",
      );
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    void loadTickets();
  }, [loadTickets]);

  async function openTicket(ticket: Ticket) {
    setSelectedTicket(ticket);
    setMessages([]);
    setReply("");
    setStatus(ticket.status);
    setError("");
    setSuccess("");
    setConversationLoading(true);

    try {
      const response = await fetch(
        `/api/admin/affiliates/support/${ticket.id}`,
        { cache: "no-store" },
      );
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || "Unable to load ticket conversation.");
      }

      if (result.ticket) {
        setSelectedTicket(result.ticket);
        setStatus(result.ticket.status);
      }

      setMessages(result.messages ?? []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load ticket conversation.",
      );
    } finally {
      setConversationLoading(false);
    }
  }

  async function updateTicket(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selectedTicket || processing) return;

    if (!reply.trim() && status === selectedTicket.status) {
      setError("Add a reply or change the ticket status.");
      return;
    }

    setProcessing(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `/api/admin/affiliates/support/${selectedTicket.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...(reply.trim() ? { message: reply.trim() } : {}),
            status,
          }),
        },
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || "Unable to update ticket.");
      }

      setReply("");
      setSuccess(
        reply.trim()
          ? "Your reply has been sent and the ticket updated."
          : "Ticket status updated successfully.",
      );

      await openTicket(selectedTicket);
      await loadTickets();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update ticket.",
      );
    } finally {
      setProcessing(false);
    }
  }

  const counts = {
    total: tickets.length,
    open: tickets.filter((ticket) => ticket.status === "open").length,
    waiting: tickets.filter(
      (ticket) => ticket.status === "waiting_on_affiliate",
    ).length,
    active: tickets.filter(
      (ticket) =>
        ticket.status === "in_progress" || ticket.status === "open",
    ).length,
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#10151f]">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-blue-100 p-3 dark:bg-blue-500/10">
            <LifeBuoy className="h-6 w-6 text-blue-600" />
          </div>
          <div>
            <h2 className="text-lg font-bold">Affiliate Support</h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Manage support requests from AdCampin affiliates.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void loadTickets()}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50 dark:border-white/10 dark:hover:bg-white/5"
        >
          <RefreshCw
            className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
          />
          Refresh
        </button>
      </div>

      {error && (
        <div className="mt-5 rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">
          {error}
        </div>
      )}

      {success && (
        <div className="mt-5 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
          {success}
        </div>
      )}

      {!selectedTicket ? (
        <>
          <div className="mt-6 grid gap-3 sm:grid-cols-4">
            {[
              { label: "Tickets shown", value: counts.total },
              { label: "Open", value: counts.open },
              { label: "Active", value: counts.active },
              { label: "Waiting on affiliate", value: counts.waiting },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-slate-200 p-4 dark:border-white/10"
              >
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {item.label}
                </p>
                <p className="mt-2 text-2xl font-bold">{item.value}</p>
              </div>
            ))}
          </div>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h3 className="font-bold">Support tickets</h3>
            <select
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#080b12]"
            >
              <option value="all">All tickets</option>
              {statuses.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          {loading ? (
            <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-500">
              <Loader2 className="h-5 w-5 animate-spin" />
              Loading tickets...
            </div>
          ) : tickets.length === 0 ? (
            <div className="py-12 text-center">
              <MessageCircle className="mx-auto h-8 w-8 text-slate-400" />
              <p className="mt-3 font-semibold">No affiliate tickets found</p>
              <p className="mt-1 text-sm text-slate-500">
                Tickets submitted by affiliates will appear here.
              </p>
            </div>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[850px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-400 dark:border-white/10">
                    <th className="px-3 py-3">Ticket</th>
                    <th className="px-3 py-3">Affiliate</th>
                    <th className="px-3 py-3">Category</th>
                    <th className="px-3 py-3">Last activity</th>
                    <th className="px-3 py-3">Status</th>
                    <th className="px-3 py-3">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {tickets.map((ticket) => {
                    const affiliate = affiliateInfo(ticket);

                    return (
                      <tr
                        key={ticket.id}
                        className="border-b border-slate-100 dark:border-white/5"
                      >
                        <td className="px-3 py-4">
                          <p className="font-semibold">
                            #{ticket.ticket_number}
                          </p>
                          <p className="mt-1 max-w-[220px] truncate text-xs text-slate-500">
                            {ticket.subject}
                          </p>
                        </td>
                        <td className="px-3 py-4">
                          <p className="font-medium">
                            {affiliate.display_name || "Affiliate"}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {affiliate.email || "—"}
                          </p>
                          {affiliate.affiliate_code && (
                            <p className="mt-1 font-mono text-xs text-slate-400">
                              {affiliate.affiliate_code}
                            </p>
                          )}
                        </td>
                        <td className="px-3 py-4 text-slate-500">
                          {categories[ticket.category] || ticket.category}
                        </td>
                        <td className="px-3 py-4 text-xs text-slate-500">
                          {formatDate(ticket.last_message_at)}
                        </td>
                        <td className="px-3 py-4">
                          <span
                            className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${statusClass(ticket.status)}`}
                          >
                            {ticket.status.replaceAll("_", " ")}
                          </span>
                        </td>
                        <td className="px-3 py-4">
                          <button
                            type="button"
                            onClick={() => void openTicket(ticket)}
                            className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-white/10 dark:hover:bg-white/5"
                          >
                            View ticket
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      ) : (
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
            Back to tickets
          </button>

          <div className="rounded-xl border border-slate-200 p-4 dark:border-white/10">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-slate-400">
                  TICKET #{selectedTicket.ticket_number}
                </p>
                <h3 className="mt-1 text-lg font-bold">
                  {selectedTicket.subject}
                </h3>
                <p className="mt-2 text-sm text-slate-500">
                  {affiliateInfo(selectedTicket).display_name || "Affiliate"}{" "}
                  · {affiliateInfo(selectedTicket).email || "—"}
                </p>
              </div>
              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${statusClass(selectedTicket.status)}`}
              >
                {selectedTicket.status.replaceAll("_", " ")}
              </span>
            </div>
            <p className="mt-3 text-xs text-slate-500">
              {categories[selectedTicket.category] || selectedTicket.category}
              {" · "}Created {formatDate(selectedTicket.created_at)}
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
                    message.sender_type === "admin"
                      ? "justify-end"
                      : "justify-start"
                  }`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl p-4 ${
                      message.sender_type === "admin"
                        ? "bg-blue-600 text-white"
                        : "border border-slate-200 bg-slate-50 text-slate-800 dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
                    }`}
                  >
                    <p className="mb-2 text-xs font-semibold opacity-70">
                      {message.sender_type === "admin"
                        ? "AdCampin Support"
                        : "Affiliate"}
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
                  No messages found for this ticket.
                </p>
              )}
            </div>
          )}

          <form onSubmit={updateTicket} className="mt-6 space-y-4">
            <div>
              <label className="mb-2 block text-sm font-semibold">
                Reply to affiliate
              </label>
              <textarea
                rows={4}
                maxLength={10000}
                value={reply}
                onChange={(event) => setReply(event.target.value)}
                placeholder="Write your response..."
                className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm outline-none focus:border-blue-500 dark:border-white/10 dark:bg-[#080b12]"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold">
                Ticket status
              </label>
              <select
                value={status}
                onChange={(event) =>
                  setStatus(event.target.value as TicketStatus)
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm dark:border-white/10 dark:bg-[#080b12]"
              >
                {statuses.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={
                  processing ||
                  conversationLoading ||
                  (!reply.trim() && status === selectedTicket.status)
                }
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {processing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                {processing ? "Saving..." : "Send reply / Update status"}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
