
"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";

type Conversation = {
  id: string;
  subject: string;
  status: "open" | "closed";
  created_at: string;
  updated_at: string;
};

type Message = {
  id?: string;
  role: "user" | "assistant";
  content: string;
  created_at?: string;
};

export default function SupportChatWidget() {
    useEffect(() => {
    function handleContextualSupport(event: Event) {
      const customEvent = event as CustomEvent<{ message?: string }>;
      const contextualMessage = customEvent.detail?.message?.trim();

      setOpen(true);

      if (contextualMessage) {
        setMessage(contextualMessage);
      }
    }

    window.addEventListener(
      "adcampin:open-support",
      handleContextualSupport,
    );

    return () => {
      window.removeEventListener(
        "adcampin:open-support",
        handleContextualSupport,
      );
    };
  }, []);
  const [eligible, setEligible] = useState(false);
  const [checkedAccess, setCheckedAccess] = useState(false);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState("");
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [conversationId, setConversationId] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [message, setMessage] = useState("");

  const bottomRef = useRef<HTMLDivElement>(null);


  useEffect(() => {
    async function handleContextualSupport(event: Event) {
      const customEvent = event as CustomEvent<{ message?: string }>;
      const contextualMessage = customEvent.detail?.message?.trim();

      setOpen(true);

      if (!contextualMessage) return;

      setMessage(contextualMessage);

      if (conversationId || loading) return;

      setLoading(true);
      setNotice("");

      try {
        const response = await fetch("/api/support-chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "create" }),
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(data.error || "Could not start a support conversation.");
        }

        const created = data.conversation as Conversation;

        setConversations((current) => [
          created,
          ...current.filter((item) => item.id !== created.id),
        ]);
        setConversationId(created.id);
        setMessages([
          {
            role: "assistant",
            content: "Hi! I'm AdCampin Support. How can I help you with the platform today?",
          },
        ]);
      } catch (error) {
        setNotice(
          error instanceof Error
            ? error.message
            : "Could not start a support conversation.",
        );
      } finally {
        setLoading(false);
      }
    }

    window.addEventListener("adcampin:open-support", handleContextualSupport);

    return () => {
      window.removeEventListener("adcampin:open-support", handleContextualSupport);
    };
  }, [conversationId, loading]);

    useEffect(() => {
    function handleContextualSupport(event: Event) {
      const customEvent = event as CustomEvent<{ message?: string }>;
      const contextualMessage = customEvent.detail?.message?.trim();

      setOpen(true);

      if (contextualMessage) {
        setMessage(contextualMessage);
      }
    }

    window.addEventListener("adcampin:open-support", handleContextualSupport);

    return () => {
      window.removeEventListener(
        "adcampin:open-support",
        handleContextualSupport,
      );
    };
  }, []);

  const loadConversations = useCallback(async () => {
    const response = await fetch("/api/support-chat", {
      cache: "no-store",
    });
    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(data.error || "Could not load support conversations.");
    }

    setConversations(data.conversations ?? []);
  }, []);

  const loadHistory = useCallback(async (id: string) => {
    const response = await fetch(
      `/api/support-chat/${encodeURIComponent(id)}`,
      { cache: "no-store" },
    );
    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(data.error || "Could not load this conversation.");
    }

    setConversationId(data.conversation.id);
    setMessages(data.messages ?? []);
  }, []);

  useEffect(() => {
    let mounted = true;

    async function initialize() {
      try {
        const response = await fetch("/api/support-chat/access", {
          cache: "no-store",
        });
        const data = await response.json();

        if (!mounted) return;

        if (!response.ok || !data.eligible) {
          setEligible(false);
          return;
        }

        setEligible(true);

        const listResponse = await fetch("/api/support-chat", {
          cache: "no-store",
        });
        const listData = await listResponse.json();

        if (!listResponse.ok || !listData.success) {
          throw new Error(
            listData.error || "Could not load support conversations.",
          );
        }

        if (!mounted) return;

        const items: Conversation[] = listData.conversations ?? [];
        setConversations(items);

        if (items.length > 0) {
          const first = items[0];
          const historyResponse = await fetch(
            `/api/support-chat/${encodeURIComponent(first.id)}`,
            { cache: "no-store" },
          );
          const historyData = await historyResponse.json();

          if (!historyResponse.ok || !historyData.success) {
            throw new Error(
              historyData.error || "Could not load conversation history.",
            );
          }

          if (!mounted) return;

          setConversationId(first.id);
          setMessages(historyData.messages ?? []);
        }
      } catch (error) {
        if (mounted) {
          setNotice(
            error instanceof Error
              ? error.message
              : "Could not initialize support chat.",
          );
        }
      } finally {
        if (mounted) setCheckedAccess(true);
      }
    }

    void initialize();

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading, open]);

  async function startConversation() {
    if (loading) return;

    setLoading(true);
    setNotice("");

    try {
      const response = await fetch("/api/support-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "create" }),
      });
      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || "Could not start a conversation.");
      }

      const created = data.conversation as Conversation;

      setConversations((current) => [created, ...current]);
      setConversationId(created.id);
      setMessages([
        {
          role: "assistant",
          content:
            "Hi! I'm AdCampin Support. How can I help you with the platform today?",
        },
      ]);
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : "Could not start a conversation.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function selectConversation(id: string) {
    if (loading || id === conversationId) return;

    setLoading(true);
    setNotice("");

    try {
      await loadHistory(id);
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : "Could not load this conversation.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const text = message.trim();

    if (!text || loading) return;

    if (!conversationId) {
      setNotice("Start a support conversation first.");
      return;
    }

    if (text.length > 2000) {
      setNotice("Messages must be 2,000 characters or fewer.");
      return;
    }

    setMessage("");
    setNotice("");
    setMessages((current) => [...current, { role: "user", content: text }]);
    setLoading(true);

    try {
      const response = await fetch("/api/support-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "message",
          conversationId,
          message: text,
        }),
      });
      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || "Could not send your message.");
      }

      setMessages((current) => [
        ...current,
        { role: "assistant", content: data.reply },
      ]);

      await loadConversations();
    } catch (error) {
      setMessages((current) => current.slice(0, -1));
      setMessage(text);
      setNotice(
        error instanceof Error ? error.message : "Support chat failed.",
      );
    } finally {
      setLoading(false);
    }
  }

  if (!checkedAccess || !eligible) return null;

  return (
    <div className="fixed bottom-5 right-5 z-[100] font-sans">
      {open && (
        <section className="mb-3 flex h-[min(620px,75vh)] w-[min(380px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl dark:border-gray-700 dark:bg-gray-900">
          <header className="flex items-center justify-between bg-indigo-600 px-4 py-3 text-white">
            <div>
              <h2 className="font-semibold">AdCampin Support</h2>
              <p className="text-xs text-indigo-100">
                Help with your account and platform
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close support chat"
              className="rounded-lg px-3 py-1 text-xl hover:bg-indigo-500"
            >
              ×
            </button>
          </header>

          <div className="flex gap-2 border-b border-gray-200 p-3 dark:border-gray-700">
            <button
              type="button"
              onClick={() => void startConversation()}
              disabled={loading}
              className="rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              + New conversation
            </button>

            <select
              aria-label="Previous support conversations"
              value={conversationId}
              onChange={(event) => void selectConversation(event.target.value)}
              disabled={loading || conversations.length === 0}
              className="min-w-0 flex-1 rounded-lg border border-gray-300 bg-white px-2 text-sm text-gray-800 dark:border-gray-600 dark:bg-gray-800 dark:text-white"
            >
              {conversations.length === 0 ? (
                <option value="">No previous conversations</option>
              ) : (
                conversations.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.subject}
                    {item.status === "closed" ? " (Closed)" : ""}
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto p-4">
            {messages.length === 0 && (
              <div className="rounded-xl bg-gray-100 p-3 text-sm text-gray-700 dark:bg-gray-800 dark:text-gray-200">
                Start a conversation whenever you need help with AdCampin.
              </div>
            )}

            {messages.map((item, index) => (
              <div
                key={item.id ?? `${item.role}-${index}`}
                className={`flex ${
                  item.role === "user" ? "justify-end" : "justify-start"
                }`}
              >
                <div
                  className={`max-w-[88%] whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-sm ${
                    item.role === "user"
                      ? "bg-indigo-600 text-white"
                      : "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-100"
                  }`}
                >
                  {item.content}
                </div>
              </div>
            ))}

            {loading && (
              <p className="text-xs text-gray-500">Typing…</p>
            )}

            <div ref={bottomRef} />
          </div>

          {notice && (
            <p
              role="status"
              className="border-t border-red-100 bg-red-50 px-3 py-2 text-xs text-red-700"
            >
              {notice}
            </p>
          )}

          <form
            onSubmit={sendMessage}
            className="flex items-end gap-2 border-t border-gray-200 p-3 dark:border-gray-700"
          >
            <textarea
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              placeholder="Type your message…"
              aria-label="Your support message"
              rows={2}
              maxLength={2000}
              disabled={loading || !conversationId}
              className="min-w-0 flex-1 resize-none rounded-xl border border-gray-300 bg-white p-3 text-sm text-gray-900 outline-none focus:border-indigo-500 dark:border-gray-600 dark:bg-gray-800 dark:text-white"
            />
            <button
              type="submit"
              disabled={loading || !message.trim() || !conversationId}
              className="rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Send
            </button>
          </form>
        </section>
      )}

      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setOpen((current) => !current)}
          aria-expanded={open}
          className={`flex items-center gap-2 rounded-full bg-indigo-600 px-5 py-3 font-semibold text-white shadow-lg transition hover:bg-indigo-700 ${
  open ? "" : "animate-[supportBounce_3s_ease-in-out_infinite]"
}`}
        >
          <span aria-hidden="true"></span>
          <span>Support</span>
        </button>
      </div>
    </div>
  );
}
