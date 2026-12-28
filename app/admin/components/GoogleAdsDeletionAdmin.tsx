"use client";

import { useCallback, useEffect, useState } from "react";

type DeletionEvent = {
  id: string;
  event_type?: string | null;
  from_status?: string | null;
  to_status?: string | null;
  actor_user_id?: string | null;
  created_at?: string | null;
};

type DeletionRequest = {
  id: string;
  request_reference: string;
  organization_id: string;
  requester_email?: string | null;
  requested_by?: string | null;
  requested_scope: string;
  status: string;
  request_notes?: string | null;
  admin_notes?: string | null;
  created_at?: string | null;
  verified_at?: string | null;
  events?: DeletionEvent[];
};

type ApiResponse = {
  requests?: DeletionRequest[];
  error?: string;
};

type ImpactItem = {
  key: string;
  label: string;
  count: number;
  classification: string;
};

type ImpactPreview = {
  success: boolean;
  previewOnly: boolean;
  deletionRequest: {
    id: string;
    requestedScope: string;
    status: string;
    createdAt: string;
  };
  inventory: ImpactItem[];
  safeguards: string[];
  error?: string;
};

const statusStyles: Record<string, string> = {
  pending_verification:
    "bg-amber-100 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300",
  verified:
    "bg-blue-100 text-blue-800 dark:bg-blue-500/10 dark:text-blue-300",
  processing:
    "bg-violet-100 text-violet-800 dark:bg-violet-500/10 dark:text-violet-300",
  completed:
    "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300",
  rejected:
    "bg-red-100 text-red-800 dark:bg-red-500/10 dark:text-red-300",
};

function formatDate(value?: string | null) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleString();
}

function formatLabel(value?: string | null) {
  if (!value) return "—";

  return value
    .replaceAll("_", " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

export default function GoogleAdsDeletionAdmin() {
  const [requests, setRequests] = useState<DeletionRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [previewLoadingId, setPreviewLoadingId] = useState("");
  const [previews, setPreviews] = useState<
    Record<string, ImpactPreview>
  >({});
  const [previewErrors, setPreviewErrors] = useState<
    Record<string, string>
  >({});
  const [statusUpdatingId, setStatusUpdatingId] = useState("");
  const [statusMessages, setStatusMessages] = useState<
    Record<string, string>
  >({});
  const [processingRequestId, setProcessingRequestId] = useState("");
  const [processResults, setProcessResults] = useState<
    Record<string, string>
  >({});

  const loadRequests = useCallback(async () => {
    setError("");

    try {
      const response = await fetch(
        "/api/admin/google-ads-deletion-requests",
        {
          method: "GET",
          cache: "no-store",
        },
      );

      const result = (await response.json()) as ApiResponse;

      if (!response.ok) {
        throw new Error(
          result.error || "Unable to load deletion requests.",
        );
      }

      setRequests(result.requests ?? []);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load deletion requests.",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  const loadImpactPreview = async (requestId: string) => {
    setPreviewLoadingId(requestId);

    setPreviewErrors((current) => ({
      ...current,
      [requestId]: "",
    }));

    try {
      const response = await fetch(
        `/api/admin/google-ads-deletion-preview?requestId=${encodeURIComponent(requestId)}`,
        {
          method: "GET",
          cache: "no-store",
        },
      );

      const result = (await response.json()) as ImpactPreview;

      if (!response.ok) {
        throw new Error(
          result.error || "Unable to calculate impact preview.",
        );
      }

      setPreviews((current) => ({
        ...current,
        [requestId]: result,
      }));
    } catch (err: unknown) {
      setPreviewErrors((current) => ({
        ...current,
        [requestId]:
          err instanceof Error
            ? err.message
            : "Unable to calculate impact preview.",
      }));
    } finally {
      setPreviewLoadingId("");
    }
  };

    const startDeletionReview = async (item: DeletionRequest) => {
    const confirmed = window.confirm(
      `Prepare deletion for this customer request?\n\nRequest ID: ${item.request_reference}\nCustomer: ${item.requester_email || "Email unavailable"}\nScope: ${formatLabel(item.requested_scope)}\n\nThe system will calculate the deletion impact. No data will be deleted yet.`,
    );

    if (!confirmed) return;

    setStatusUpdatingId(item.id);
    setStatusMessages((current) => ({
      ...current,
      [item.id]: "",
    }));

    try {
      const response = await fetch(
        "/api/admin/google-ads-deletion-requests",
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            requestId: item.id,
            status: "processing",
            adminNotes: item.admin_notes ?? "",
          }),
        },
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.error || "Unable to prepare deletion.",
        );
      }

      setStatusMessages((current) => ({
        ...current,
        [item.id]: "Preparing deletion impact summary. No customer data has been deleted.",
      }));

      await loadRequests();
      await loadImpactPreview(item.id);
    } catch (err: unknown) {
      setStatusMessages((current) => ({
        ...current,
        [item.id]:
          err instanceof Error
            ? `ERROR: ${err.message}`
            : "ERROR: Unable to prepare deletion.",
      }));
    } finally {
      setStatusUpdatingId("");
    }
  };

  const updateRequestStatus = async (
    item: DeletionRequest,
    nextStatus: "verified" | "rejected",
  ) => {
    const actionLabel =
      nextStatus === "verified"
        ? "verify this customer deletion request"
        : "reject this customer deletion request";

    const confirmed = window.confirm(
      `Are you sure you want to ${actionLabel}?\n\nRequest ID: ${item.request_reference}\nCustomer: ${item.requester_email || "Email unavailable"}\n\nNo customer data will be deleted.`,
    );

    if (!confirmed) return false;

    const adminNotes = window.prompt(
      "Optional admin note for the audit history:",
      item.admin_notes ?? "",
    );

    if (adminNotes === null) return false;

    setStatusUpdatingId(item.id);
    setStatusMessages((current) => ({
      ...current,
      [item.id]: "",
    }));

    try {
      const response = await fetch(
        "/api/admin/google-ads-deletion-requests",
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            requestId: item.id,
            status: nextStatus,
            adminNotes,
          }),
        },
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.error || "Unable to update deletion request status.",
        );
      }

      setPreviews((current) => {
        const next = { ...current };
        delete next[item.id];
        return next;
      });

      setStatusMessages((current) => ({
        ...current,
        [item.id]: result.message || "Request status updated successfully.",
      }));

      await loadRequests();
      return true;
    } catch (err: unknown) {
      setStatusMessages((current) => ({
        ...current,
        [item.id]:
          err instanceof Error
            ? `ERROR: ${err.message}`
            : "ERROR: Unable to update request status.",
      }));

      return false;
    } finally {
      setStatusUpdatingId("");
    }
  };

    const processDeletion = async (item: DeletionRequest) => {
    const preview = previews[item.id];

    if (
      item.status !== "processing" ||
      !preview ||
      !preview.success ||
      !preview.previewOnly
    ) {
      return;
    }

    const inventorySummary = preview.inventory
      .map(
        (entry) =>
          `${entry.label}: ${entry.count} (${formatLabel(entry.classification)})`,
      )
      .join("\n");

    const campaignWarning =
      item.requested_scope === "campaign_data"
        ? "\n\nIMPORTANT: The Google Ads connection remains active. A future sync may import campaign data again."
        : "";

    const confirmed = window.confirm(
      `You are about to permanently process this verified Google Ads deletion request.\n\nRequest ID: ${item.request_reference}\nCustomer: ${item.requester_email || "Email unavailable"}\nScope: ${formatLabel(item.requested_scope)}\n\nImpact preview:\n${inventorySummary}${campaignWarning}\n\nThis action cannot be undone. Continue?`,
    );

    if (!confirmed) return;

    setProcessingRequestId(item.id);
    setProcessResults((current) => ({
      ...current,
      [item.id]: "",
    }));

    try {
      const response = await fetch(
        "/api/admin/google-ads-deletion-process",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ requestId: item.id }),
        },
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.error || "Unable to process deletion request.",
        );
      }

      setProcessResults((current) => ({
        ...current,
        [item.id]: JSON.stringify(result.result, null, 2),
      }));

      setPreviews((current) => {
        const next = { ...current };
        delete next[item.id];
        return next;
      });

      await loadRequests();
    } catch (err: unknown) {
      setProcessResults((current) => ({
        ...current,
        [item.id]:
          err instanceof Error
            ? `ERROR: ${err.message}`
            : "ERROR: Unable to process deletion request.",
      }));
    } finally {
      setProcessingRequestId("");
    }
  };

  const refresh = () => {
    setRefreshing(true);
    setPreviews({});
    setPreviewErrors({});
    void loadRequests();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
            System compliance
          </p>

          <h1 className="mt-1 text-2xl font-bold text-slate-950 dark:text-white">
            Google Ads Data Deletion
          </h1>

          <p className="mt-2 max-w-3xl text-sm text-slate-500 dark:text-slate-400">
            Review customer deletion requests, verification status,
            and audit history. This screen does not delete or modify
            customer data.
          </p>
        </div>

        <button
          type="button"
          onClick={refresh}
          disabled={loading || refreshing}
          className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5"
        >
          {refreshing ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: "Total Requests",
            value: requests.length,
          },
          {
            label: "Pending Verification",
            value: requests.filter(
              (item) => item.status === "pending_verification",
            ).length,
          },
          {
            label: "Verified",
            value: requests.filter(
              (item) => item.status === "verified",
            ).length,
          },
          {
            label: "Processing",
            value: requests.filter(
              (item) => item.status === "processing",
            ).length,
          },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-[#101722]"
          >
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {item.label}
            </p>

            <p className="mt-2 text-3xl font-bold text-slate-950 dark:text-white">
              {item.value}
            </p>
          </div>
        ))}
      </div>

      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300">
          {error}
        </div>
      ) : null}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-white/10 dark:bg-[#101722]">
        <div className="border-b border-slate-200 px-5 py-4 dark:border-white/10">
          <h2 className="font-semibold text-slate-950 dark:text-white">
            Customer deletion requests
          </h2>

          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Requests and their recorded audit events.
          </p>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Loading deletion requests...
          </div>
        ) : requests.length === 0 ? (
          <div className="p-8 text-center">
            <p className="font-medium text-slate-700 dark:text-slate-200">
              No deletion requests found.
            </p>

            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              New customer requests will appear here.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-white/10">
            {requests.map((item) => (
              <div key={item.id} className="space-y-4 p-5">
                <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-start">
                  <div className="min-w-0">
                    <p className="font-mono text-xs font-semibold text-blue-600 dark:text-blue-400">
                      Request ID: {item.request_reference}
                    </p>

                    <p className="mt-2 text-sm font-semibold text-slate-900 dark:text-white">
                      {formatLabel(item.requested_scope)}
                    </p>

                    <p className="mt-1 break-all text-xs text-slate-500 dark:text-slate-400">
                      Customer: {item.requester_email || "Email unavailable"}
                    </p>

                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Submitted: {formatDate(item.created_at)}
                    </p>
                  </div>

                  <span
                    className={`inline-flex w-fit rounded-full px-3 py-1 text-xs font-semibold ${
                      statusStyles[item.status] ??
                      "bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-300"
                    }`}
                  >
                    {formatLabel(item.status)}
                  </span>
                </div>

                {item.request_notes ? (
                  <div className="rounded-xl bg-slate-50 p-3 text-sm text-slate-600 dark:bg-white/5 dark:text-slate-300">
                    <span className="font-semibold">Customer note: </span>
                    {item.request_notes}
                  </div>
                ) : null}

                {item.admin_notes ? (
                  <div className="rounded-xl bg-blue-50 p-3 text-sm text-blue-800 dark:bg-blue-500/10 dark:text-blue-300">
                    <span className="font-semibold">Admin notes: </span>
                    {item.admin_notes}
                  </div>
                ) : null}

                {item.status === "pending_verification" && (
                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        void updateRequestStatus(item, "verified")
                      }
                      disabled={statusUpdatingId === item.id}
                      className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {statusUpdatingId === item.id
                        ? "Updating..."
                        : "Verify Request"}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        void updateRequestStatus(item, "rejected")
                      }
                      disabled={statusUpdatingId === item.id}
                      className="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Reject Request
                    </button>
                  </div>
                )}

                {item.status === "verified" && (
                  <button
                    type="button"
                    onClick={() => void startDeletionReview(item)}
                    disabled={statusUpdatingId === item.id}
                    className="rounded-xl bg-red-600 px-5 py-3 text-sm font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {statusUpdatingId === item.id
                      ? "Preparing deletion..."
                      : "Delete Requested Data"}
                  </button>
                )}

                {statusMessages[item.id] ? (
                  <p
                    role="status"
                    aria-live="polite"
                    className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
                  >
                    {statusMessages[item.id]}
                  </p>
                ) : null}

                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Audit history
                  </p>

                  {item.events?.length ? (
                    <div className="space-y-2">
                      {item.events.map((event) => (
                        <div
                          key={event.id}
                          className="flex flex-col justify-between gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-white/10 sm:flex-row"
                        >
                          <span className="font-medium text-slate-700 dark:text-slate-200">
                            {formatLabel(event.event_type)}
                            {event.to_status
                              ? ` — ${formatLabel(event.to_status)}`
                              : ""}
                          </span>

                          <span className="text-slate-500 dark:text-slate-400">
                            {formatDate(event.created_at)}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      No audit events recorded.
                    </p>
                  )}
                </div>

                {(item.status === "verified" ||
                  item.status === "processing") && (
                  <div className="space-y-3">
                    {!previews[item.id] && (
                      <button
                        type="button"
                        onClick={() => void loadImpactPreview(item.id)}
                        disabled={previewLoadingId === item.id}
                        className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5"
                      >
                        {previewLoadingId === item.id
                          ? "Preparing deletion summary..."
                          : "Retry deletion summary"}
                      </button>
                    )}

                    {previewErrors[item.id] ? (
                      <p className="text-sm text-red-600 dark:text-red-400">
                        {previewErrors[item.id]}
                      </p>
                    ) : null}

                    {previews[item.id] ? (
                      <div className="space-y-4 rounded-xl border border-slate-200 p-4 dark:border-white/10">
                        <div>
                          <h3 className="font-semibold text-slate-900 dark:text-white">
                            Read-only data inventory
                          </h3>

                          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                            Requested scope:{" "}
                            {formatLabel(
                              previews[item.id].deletionRequest.requestedScope,
                            )}
                          </p>

                            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                            Categories outside the requested scope are marked
                            Not In Scope. Preserved items are not deletion targets.
                            </p>
                        </div>

                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-sm">
                            <thead>
                              <tr className="border-b border-slate-200 text-xs text-slate-500 dark:border-white/10 dark:text-slate-400">
                                <th className="py-2 pr-4">Data category</th>
                                <th className="py-2 pr-4 text-right">Count</th>
                                <th className="py-2">Review classification</th>
                              </tr>
                            </thead>

                            <tbody>
                              {previews[item.id].inventory.map((entry) => (
                                <tr
                                  key={entry.key}
                                  className="border-b border-slate-100 last:border-0 dark:border-white/5"
                                >
                                  <td className="py-2 pr-4 text-slate-700 dark:text-slate-200">
                                    {entry.label}
                                  </td>

                                  <td className="py-2 pr-4 text-right font-semibold tabular-nums text-slate-900 dark:text-white">
                                    {entry.count.toLocaleString()}
                                  </td>

                                  <td className="py-2 text-xs text-slate-500 dark:text-slate-400">
                                    {formatLabel(entry.classification)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>

                        <div>
                          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            Safeguards
                          </p>

                          <ul className="list-disc space-y-1 pl-5 text-xs text-slate-600 dark:text-slate-300">
                            {previews[item.id].safeguards.map(
                              (safeguard) => (
                                <li key={safeguard}>{safeguard}</li>
                              ),
                            )}
                          </ul>
                        </div>
                      </div>
                      ) : null}

                      {item.status === "processing" &&
                      previews[item.id]?.success &&
                      previews[item.id]?.previewOnly ? (
                        <button
                          type="button"
                          onClick={() => void processDeletion(item)}
                          disabled={processingRequestId === item.id}
                          className="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {processingRequestId === item.id
                            ? "Processing deletion..."
                            : "Confirm Permanent Deletion"}
                        </button>
                      ) : null}

                      {processResults[item.id] ? (
                        <pre className="overflow-x-auto whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-300">
                          {processResults[item.id]}
                        </pre>
                      ) : null}
                    </div>
                  )}

                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-300">
                  Permanent deletion requires a successful impact summary
                  and your explicit final confirmation. Preserved data
                  will not be deleted.
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}