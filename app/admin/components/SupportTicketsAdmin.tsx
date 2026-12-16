
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

type TicketStatus = "Pending" | "Completed";
type TicketFilter = "All" | TicketStatus;

type SupportTicket = {
  id: string;
  user_id: string;
  subject: string;
  description: string;
  source: "dashboard" | "chatbot";
  conversation_id: string | null;
  status: TicketStatus;
  resolution_note: string | null;
  created_at: string;
  updated_at: string;
  customer_email: string | null;
};

type TicketsResponse = {
  success: boolean;
  tickets: SupportTicket[];
  summary: {
    total: number;
    pending: number;
    completed: number;
  };
};

export default function SupportTicketsAdmin() {
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [filter, setFilter] = useState<TicketFilter>("All");
  const [search, setSearch] = useState("");
  const [selectedTicket, setSelectedTicket] = useState<string | null>(null);
  const [completionTicket, setCompletionTicket] =
    useState<SupportTicket | null>(null);
  const [resolutionNote, setResolutionNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const loadTickets = useCallback(async (showLoading = false) => {
    if (showLoading) setLoading(true);

    try {
      const response = await fetch("/api/admin/support-tickets", {
        cache: "no-store",
      });

      const result = (await response.json()) as TicketsResponse & {
        error?: string;
      };

      if (!response.ok) {
        throw new Error(result.error || "Unable to load support tickets.");
      }

      setTickets(result.tickets ?? []);
      setError("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load support tickets.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTickets(true);

    const interval = window.setInterval(() => {
      void loadTickets();
    }, 10000);

    return () => window.clearInterval(interval);
  }, [loadTickets]);

  const summary = useMemo(
    () => ({
      total: tickets.length,
      pending: tickets.filter((ticket) => ticket.status === "Pending").length,
      completed: tickets.filter((ticket) => ticket.status === "Completed").length,
    }),
    [tickets],
  );

  const filteredTickets = useMemo(() => {
    const query = search.trim().toLowerCase();

    return tickets.filter((ticket) => {
      const matchesFilter =
        filter === "All" || ticket.status === filter;

      const matchesSearch =
        !query ||
        ticket.subject.toLowerCase().includes(query) ||
        (ticket.customer_email ?? "").toLowerCase().includes(query) ||
        ticket.id.toLowerCase().includes(query);

      return matchesFilter && matchesSearch;
    });
  }, [tickets, filter, search]);

  async function updateStatus(
    ticket: SupportTicket,
    status: TicketStatus,
    note = "",
  ) {
    setUpdatingId(ticket.id);
    setError("");

    try {
      const response = await fetch("/api/admin/support-tickets", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          id: ticket.id,
          status,
          resolution_note: note,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to update ticket status.");
      }

      setTickets((current) =>
        current.map((item) =>
          item.id === ticket.id
            ? {
                ...item,
                status: result.ticket.status,
                resolution_note: result.ticket.resolution_note ?? null,
                updated_at: result.ticket.updated_at,
              }
            : item,
        ),
      );

      setCompletionTicket(null);
      setResolutionNote("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update ticket status.",
      );
    } finally {
      setUpdatingId(null);
    }
  }

  function openCompletionDialog(ticket: SupportTicket) {
    setCompletionTicket(ticket);
    setResolutionNote("");
    setError("");
  }

  function closeCompletionDialog() {
    if (updatingId) return;

    setCompletionTicket(null);
    setResolutionNote("");
  }

  function formatDate(value: string) {
    return new Date(value).toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  return (
    <div className="space-y-6 text-white">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-white">
            Support Tickets
          </h1>
          <p className="mt-1 text-sm text-gray-400">
            Manage customer support requests.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadTickets(true)}
          disabled={loading}
          className="rounded-lg border border-gray-700 bg-[#111827] px-4 py-2 text-sm font-medium text-gray-200 transition hover:bg-gray-800 disabled:opacity-50"
        >
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      {/* Error Message */}
      {error && (
        <div className="rounded-lg border border-red-800 bg-red-950/40 px-4 py-3 text-sm text-red-300">
          {error}
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[
          { label: "Total Tickets", value: summary.total },
          { label: "Pending", value: summary.pending },
          { label: "Completed", value: summary.completed },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-xl border border-gray-700 bg-[#111827] p-5"
          >
            <p className="text-sm text-gray-400">{item.label}</p>
            <p className="mt-2 text-3xl font-semibold text-white">
              {item.value}
            </p>
          </div>
        ))}
      </div>

      {/* Filters and Search */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {(["All", "Pending", "Completed"] as TicketFilter[]).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setFilter(item)}
              className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
                filter === item
                  ? "bg-blue-600 text-white"
                  : "border border-gray-700 bg-[#111827] text-gray-300 hover:bg-gray-800"
              }`}
            >
              {item}
            </button>
          ))}
        </div>

        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search subject, email or ticket ID..."
          className="w-full rounded-lg border border-gray-700 bg-[#111827] px-4 py-2 text-sm text-white placeholder-gray-500 outline-none transition focus:border-blue-500 sm:max-w-sm"
        />
      </div>

      {/* Tickets List */}
      <div className="overflow-hidden rounded-xl border border-gray-700 bg-[#111827]">
        {loading && tickets.length === 0 ? (
          <div className="p-10 text-center text-sm text-gray-400">
            Loading support tickets...
          </div>
        ) : filteredTickets.length === 0 ? (
          <div className="p-10 text-center">
            <p className="font-medium text-gray-200">No tickets found</p>
            <p className="mt-1 text-sm text-gray-400">
              New customer support tickets will appear here.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-gray-700">
            {filteredTickets.map((ticket) => {
              const isExpanded = selectedTicket === ticket.id;
              const isUpdating = updatingId === ticket.id;

              return (
                <div key={ticket.id} className="p-5">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedTicket(isExpanded ? null : ticket.id)
                      }
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold text-white">
                          {ticket.subject}
                        </h3>

                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                            ticket.status === "Pending"
                              ? "bg-amber-500/10 text-amber-400"
                              : "bg-green-500/10 text-green-400"
                          }`}
                        >
                          {ticket.status}
                        </span>
                      </div>

                      <p className="mt-2 text-sm text-gray-300">
                        {ticket.customer_email || "Customer email unavailable"}
                      </p>

                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
                        <span>{formatDate(ticket.created_at)}</span>
                        <span>Source: {ticket.source}</span>
                        <span>ID: {ticket.id.slice(0, 8)}</span>
                      </div>
                    </button>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedTicket(isExpanded ? null : ticket.id)
                        }
                        className="rounded-lg border border-gray-700 bg-[#0b1220] px-3 py-2 text-sm font-medium text-gray-300 transition hover:bg-gray-800"
                      >
                        {isExpanded ? "Hide Details" : "View Details"}
                      </button>

                      <button
                        type="button"
                        disabled={isUpdating}
                        onClick={() => {
                          if (ticket.status === "Pending") {
                            openCompletionDialog(ticket);
                          } else {
                            void updateStatus(ticket, "Pending");
                          }
                        }}
                        className={`rounded-lg px-3 py-2 text-sm font-medium transition disabled:opacity-50 ${
                          ticket.status === "Pending"
                            ? "bg-green-600 text-white hover:bg-green-700"
                            : "bg-amber-600 text-white hover:bg-amber-700"
                        }`}
                      >
                        {isUpdating
                          ? "Updating..."
                          : ticket.status === "Pending"
                            ? "Mark Completed"
                            : "Reopen Ticket"}
                      </button>
                    </div>
                  </div>

                  {/* Expanded Ticket Details */}
                  {isExpanded && (
                    <div className="mt-5 rounded-lg border border-gray-700 bg-[#0b1220] p-4">
                      <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">
                        Ticket Description
                      </p>

                      <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-gray-200">
                        {ticket.description}
                      </p>

                      {ticket.resolution_note && (
                        <div className="mt-5 rounded-lg border border-green-800/60 bg-green-950/20 p-4">
                          <p className="text-xs font-semibold uppercase tracking-wide text-green-400">
                            Admin Resolution
                          </p>
                          <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-gray-200">
                            {ticket.resolution_note}
                          </p>
                        </div>
                      )}

                      {ticket.conversation_id && (
                        <p className="mt-4 break-all text-xs text-gray-500">
                          Conversation ID: {ticket.conversation_id}
                        </p>
                      )}

                      <p className="mt-2 text-xs text-gray-500">
                        Last updated: {formatDate(ticket.updated_at)}
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <p className="text-xs text-gray-500">
        Ticket list refreshes automatically every 10 seconds.
      </p>

      {/* Resolution Note Dialog */}
      {completionTicket && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeCompletionDialog();
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="resolution-dialog-title"
            className="w-full max-w-lg rounded-xl border border-gray-700 bg-[#111827] p-6 shadow-2xl"
          >
            <h2
              id="resolution-dialog-title"
              className="text-xl font-semibold text-white"
            >
              Complete Support Ticket
            </h2>

            <p className="mt-2 text-sm text-gray-400">
              Provide a resolution note for the customer before completing
              this ticket.
            </p>

            <div className="mt-4 rounded-lg border border-gray-700 bg-[#0b1220] p-3">
              <p className="text-sm font-medium text-white">
                {completionTicket.subject}
              </p>
              <p className="mt-1 text-xs text-gray-500">
                {completionTicket.customer_email ||
                  "Customer email unavailable"}
              </p>
            </div>

            <label
              htmlFor="resolution-note"
              className="mt-5 block text-sm font-medium text-gray-200"
            >
              Resolution Note
            </label>

            <textarea
              id="resolution-note"
              value={resolutionNote}
              onChange={(event) => setResolutionNote(event.target.value)}
              rows={5}
              maxLength={2000}
              placeholder="Explain what was resolved or what action was taken..."
              className="mt-2 w-full resize-y rounded-lg border border-gray-700 bg-[#0b1220] px-4 py-3 text-sm text-white placeholder-gray-500 outline-none transition focus:border-blue-500"
            />

            <div className="mt-2 flex items-center justify-between">
              <p className="text-xs text-gray-500">
                Minimum 10 characters required.
              </p>
              <p className="text-xs text-gray-500">
                {resolutionNote.trim().length}/2000
              </p>
            </div>

            {error && (
              <p className="mt-3 text-sm text-red-400">{error}</p>
            )}

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={closeCompletionDialog}
                disabled={updatingId === completionTicket.id}
                className="rounded-lg border border-gray-700 px-4 py-2 text-sm font-medium text-gray-300 transition hover:bg-gray-800 disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={
                  resolutionNote.trim().length < 10 ||
                  resolutionNote.trim().length > 2000 ||
                  updatingId === completionTicket.id
                }
                onClick={() =>
                  void updateStatus(
                    completionTicket,
                    "Completed",
                    resolutionNote.trim(),
                  )
                }
                className="rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {updatingId === completionTicket.id
                  ? "Completing..."
                  : "Confirm Completion"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
