"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase-browser";

type Message = {
  role: "user" | "assistant";
  content: string;
};

const STORAGE_KEY = "adcampin_sales_visitor_id";
const INVITE_STORAGE_KEY = "adcampin_chat_invite_shown";
const INVITE_DELAY_MS = 25_000;

export default function SalesChatWidget() {

  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [open, setOpen] = useState(false);
  const [visitorId, setVisitorId] = useState("");
  const [name, setName] = useState("");
  const [nameInput, setNameInput] = useState("");
  const [started, setStarted] = useState(false);
  const [message, setMessage] = useState("");
  const [showInvite, setShowInvite] = useState(false);
  const [inviteDismissed, setInviteDismissed] = useState(false);

  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content: "Hi! Welcome to AdCampin. What should I call you?",
    },
  ]);

  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState("");
  const [showContact, setShowContact] = useState(false);
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [marketingOptIn, setMarketingOptIn] = useState(false);
  const [phoneContactOptIn, setPhoneContactOptIn] = useState(false);

  const bottomRef = useRef<HTMLDivElement>(null);

  /**
   * Show the invitation once per browser session, after 25 seconds.
   * Opening the chat or dismissing the invitation cancels the timer.
   */
  useEffect(() => {
    if (open || inviteDismissed) return;

    try {
      if (sessionStorage.getItem(INVITE_STORAGE_KEY)) {
        return;
      }
    } catch {
      // If sessionStorage is unavailable, the invitation can still work.
    }

    const timer = window.setTimeout(() => {
      try {
        if (sessionStorage.getItem(INVITE_STORAGE_KEY)) {
          return;
        }

        sessionStorage.setItem(INVITE_STORAGE_KEY, "true");
      } catch {
        // Continue showing the invitation if sessionStorage is unavailable.
      }

      setShowInvite(true);
    }, INVITE_DELAY_MS);

    return () => window.clearTimeout(timer);
  }, [open, inviteDismissed]);

  /**
   * Create or restore the anonymous visitor ID.
   * This does not sign the visitor into Supabase Auth.
   */


  useEffect(() => {
    let mounted = true;

    async function loadSession() {
      const {
        data: { session },
      } = await supabaseBrowser.auth.getSession();

      if (mounted) {
        setIsAuthenticated(Boolean(session?.user));
      }
    }

    void loadSession();

    const {
      data: { subscription },
    } = supabaseBrowser.auth.onAuthStateChange((_event, session) => {
      if (mounted) {
        setIsAuthenticated(Boolean(session?.user));
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    try {
      let id = localStorage.getItem(STORAGE_KEY);

      if (!id) {
        id = crypto.randomUUID();
        localStorage.setItem(STORAGE_KEY, id);
      }

      setVisitorId(id);
    } catch {
      // Fall back to an in-memory ID if browser storage is unavailable.
      setVisitorId(crypto.randomUUID());
    }
  }, []);

  /**
   * Keep the newest message visible when messages or loading state change.
   */
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  /**
   * Start a conversation after the visitor enters their name.
   */
  async function startChat(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const enteredName = nameInput.trim();

    if (!enteredName || !visitorId || loading) return;

    setLoading(true);
    setNotice("");

    try {
      const response = await fetch("/api/sales-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "start",
          visitorId,
          name: enteredName,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || "Could not start the chat.");
      }

      setName(enteredName);
      setStarted(true);

      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          content: `Nice to meet you, ${enteredName}! Tell me a little about your business. What products or services do you offer?`,
        },
      ]);
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "Could not start the chat.",
      );
    } finally {
      setLoading(false);
    }
  }

  /**
   * Send a visitor message and append the AI advisor's response.
   */
  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const text = message.trim();

    if (!text || !visitorId || loading || !started) return;

    setMessage("");
    setMessages((current) => [
      ...current,
      { role: "user", content: text },
    ]);
    setLoading(true);
    setNotice("");

    try {
      const response = await fetch("/api/sales-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "message",
          visitorId,
          name,
          message: text,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || "The advisor could not respond.");
      }

      setMessages((current) => [
        ...current,
        { role: "assistant", content: data.reply },
      ]);
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "Message failed. Try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  /**
   * Save the visitor's optional email, phone number, and separate contact preferences.
   */
  async function saveContact(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const email = contactEmail.trim();
    const phone = contactPhone.trim();

    if (!visitorId || (!email && !phone) || loading) return;

    setLoading(true);
    setNotice("");

    try {
      const response = await fetch("/api/sales-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_contact",
          visitorId,
          email,
          phone,
          marketingOptIn,
          phoneContactOptIn,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || "Could not save your contact details.");
      }

      setShowContact(false);
      setNotice("Your contact details have been saved.");
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : "Could not save your contact details.",
      );
    } finally {
      setLoading(false);
    }
  }

  /**
   * Open the chat from the invitation and stop the invitation animation.
   */
  function openChatFromInvite() {
    setShowInvite(false);
    setOpen(true);
  }

  /**
   * Dismiss the invitation for the rest of this component session.
   */
  function dismissInvite() {
    setInviteDismissed(true);
    setShowInvite(false);
  }


if (isAuthenticated !== false) {
  return null;
}

return (
  <div className="fixed bottom-5 right-5 z-[100] font-sans">

      {open && (
        <section
          aria-label="AdCampin AI advisor chat"
          className="mb-4 flex h-[min(620px,78vh)] w-[min(420px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-2xl"
        >
          <header className="flex items-center justify-between bg-slate-950 px-5 py-4 text-white">
            <div>
              <p className="font-semibold">AdCampin Advisor</p>
              <p className="text-xs text-slate-300">
                Your advertising growth partner
              </p>
            </div>

            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close chat"
              className="rounded-lg px-3 py-1 text-xl hover:bg-white/10"
            >
              ×
            </button>
          </header>

          <div
            aria-live="polite"
            className="flex-1 space-y-3 overflow-y-auto p-4"
          >
            {messages.map((item, index) => {
              const showPlanComparison =
                item.role === "assistant" &&
                /₹\s?1,?499|₹\s?4,?999|₹\s?9,?999/i.test(item.content);

              const showWhatsAppContact =
                item.role === "assistant" &&
                item.content.includes("[[SHOW_WHATSAPP_CONTACT]]");

              const displayContent = item.content
                .replace("[[SHOW_WHATSAPP_CONTACT]]", "")
                .replace(/\*\*/g, "")
                .trim();

              return (
                <div key={`${index}-${item.role}`} className="space-y-3">
                  <div
                    className={`max-w-[90%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm ${
                      item.role === "user"
                        ? "ml-auto bg-blue-600 text-white"
                        : "bg-slate-100 text-slate-800"
                    }`}
                  >
                    {displayContent}
                  </div>

                  {showWhatsAppContact && (
                    <a
                      href={`https://wa.me/917014210085?text=${encodeURIComponent(
                        `Hi, I am ${name || "a visitor"}. You can contact me to explain more about AdCampin.`,
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex w-fit items-center gap-2 rounded-xl bg-green-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-green-700"
                    >
                      <span aria-hidden="true">◉</span>
                      Contact me on WhatsApp
                    </a>
                  )}

                  {showPlanComparison && (
                    <div className="space-y-2">
                      <p className="px-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
                        AdCampin Plans
                      </p>

                      <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-bold text-slate-900">
                            Starter
                          </span>
                          <span className="rounded-full bg-blue-50 px-2 py-1 text-[10px] font-semibold text-blue-700">
                            Entry plan
                          </span>
                        </div>
                        <p className="mt-2 text-2xl font-bold text-slate-950">
                          ₹1,499
                          <span className="text-xs font-normal text-slate-500">
                            /month
                          </span>
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          ₹14,388/year · ₹1,199/month equivalent
                        </p>
                        <div className="mt-3 border-t border-slate-100 pt-2 text-xs font-medium text-slate-700">
                          2,000 credits/month
                        </div>
                      </div>

                      <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
                        <span className="text-sm font-bold text-slate-900">
                          Growth
                        </span>
                        <p className="mt-2 text-2xl font-bold text-slate-950">
                          ₹4,999
                          <span className="text-xs font-normal text-slate-500">
                            /month
                          </span>
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          ₹47,988/year · ₹3,999/month equivalent
                        </p>
                        <div className="mt-3 border-t border-slate-100 pt-2 text-xs font-medium text-slate-700">
                          8,000 credits/month
                        </div>
                      </div>

                      <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
                        <span className="text-sm font-bold text-slate-900">
                          Pro
                        </span>
                        <p className="mt-2 text-2xl font-bold text-slate-950">
                          ₹9,999
                          <span className="text-xs font-normal text-slate-500">
                            /month
                          </span>
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          ₹95,988/year · ₹7,999/month equivalent
                        </p>
                        <div className="mt-3 border-t border-slate-100 pt-2 text-xs font-medium text-slate-700">
                          18,000 credits/month
                        </div>
                      </div>

                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                        <span className="text-sm font-bold text-slate-900">
                          Custom
                        </span>
                        <p className="mt-1 text-sm text-slate-600">
                          Tailored pricing based on your business requirements.
                        </p>
                      </div>

                      <p className="px-1 text-[11px] leading-relaxed text-slate-500">
                        Google Ads advertising spend is separate and paid
                        directly to Google. Annual prices are billed upfront
                        for the full year.
                      </p>
                    </div>
                  )}
                </div>
              );
            })}

            {loading && (
              <p className="text-sm text-slate-500">Typing…</p>
            )}

            <div ref={bottomRef} />
          </div>

          {!started ? (
            <form
              onSubmit={startChat}
              className="space-y-3 border-t p-4"
            >
              <label
                htmlFor="adcampin-chat-name"
                className="block text-sm font-medium"
              >
                What should we call you?
              </label>

              <input
                id="adcampin-chat-name"
                value={nameInput}
                onChange={(event) => setNameInput(event.target.value)}
                placeholder="Your name"
                maxLength={80}
                autoComplete="given-name"
                required
                className="w-full rounded-xl border border-slate-300 px-3 py-3 text-sm outline-none focus:border-blue-500"
              />

              <button
                type="submit"
                disabled={loading || !visitorId || !nameInput.trim()}
                className="w-full rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white disabled:opacity-50"
              >
                {loading ? "Starting…" : "Start chatting"}
              </button>
            </form>
          ) : showContact ? (
            <form
              onSubmit={saveContact}
              className="space-y-3 border-t p-4"
            >
              <p className="text-sm font-semibold text-slate-800">
                Contact details for follow-up
              </p>

              <label
                htmlFor="adcampin-chat-email"
                className="block text-sm font-medium"
              >
                Email address (optional)
              </label>

              <input
                id="adcampin-chat-email"
                type="email"
                value={contactEmail}
                onChange={(event) => setContactEmail(event.target.value)}
                placeholder="you@company.com"
                autoComplete="email"
                maxLength={254}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
              />

              <label
                htmlFor="adcampin-chat-phone"
                className="block text-sm font-medium"
              >
                Phone number (optional)
              </label>

              <input
                id="adcampin-chat-phone"
                type="tel"
                value={contactPhone}
                onChange={(event) => setContactPhone(event.target.value)}
                placeholder="+91 98765 43210"
                autoComplete="tel"
                maxLength={25}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
              />

              <label className="flex items-start gap-2 text-xs text-slate-600">
                <input
                  type="checkbox"
                  checked={marketingOptIn}
                  onChange={(event) => setMarketingOptIn(event.target.checked)}
                  className="mt-0.5"
                />

                <span>
                  I agree to receive product updates and promotional emails
                  from AdCampin. Optional.
                </span>
              </label>

              <label className="flex items-start gap-2 text-xs text-slate-600">
                <input
                  type="checkbox"
                  checked={phoneContactOptIn}
                  onChange={(event) =>
                    setPhoneContactOptIn(event.target.checked)
                  }
                  className="mt-0.5"
                />

                <span>
                  I agree to be contacted by phone regarding my AdCampin
                  enquiry. Optional.
                </span>
              </label>

              <button
                type="submit"
                disabled={loading || (!contactEmail.trim() && !contactPhone.trim())}
                className="w-full rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white disabled:opacity-50"
              >
                {loading ? "Saving…" : "Save contact details"}
              </button>

              <button
                type="button"
                onClick={() => setShowContact(false)}
                className="w-full rounded-xl border border-slate-300 px-4 py-2 text-sm"
              >
                Back to chat
              </button>
            </form>
          ) : (
            <div className="border-t p-3">
              <form onSubmit={sendMessage} className="flex gap-2">
                <input
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  placeholder="Tell me about your business…"
                  maxLength={2000}
                  aria-label="Your message"
                  className="min-w-0 flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
                />

                <button
                  type="submit"
                  disabled={loading || !message.trim()}
                  className="rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white disabled:opacity-50"
                >
                  Send
                </button>
              </form>

              <button
                type="button"
                onClick={() => {
                  setShowContact(true);
                  setNotice("");
                }}
                className="mt-2 w-full py-1 text-xs text-blue-600 hover:underline"
              >
                Share contact details for follow-up (optional)
              </button>
            </div>
          )}

          {notice && (
            <p
              role="status"
              className="border-t px-4 py-2 text-xs text-slate-600"
            >
              {notice}
            </p>
          )}
        </section>
      )}

      {/* Invitation appears once per browser session after 25 seconds. */}
      {showInvite && !open && !inviteDismissed && (
        <div className="absolute bottom-16 right-0 mb-2 w-[min(320px,calc(100vw-2rem))] rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-800 shadow-xl">
          <button
            type="button"
            onClick={dismissInvite}
            aria-label="Dismiss invitation"
            className="absolute right-2 top-2 rounded p-1 text-lg text-slate-500 hover:text-slate-900"
          >
            ×
          </button>

          <p className="pr-5 font-semibold">Exploring AdCampin?</p>

          <p className="mt-1 text-slate-600">
            Tell us what you want to achieve with Google Ads, and we’ll help
            you find the right solution.
          </p>

          <button
            type="button"
            onClick={openChatFromInvite}
            className="mt-3 font-semibold text-blue-600 hover:text-blue-700"
          >
            Chat with our AI advisor →
          </button>
        </div>
      )}

      {/* The global CSS class provides the periodic jumping animation. */}
      <button
        type="button"
        onClick={() => {
          setOpen((current) => !current);
          setShowInvite(false);
        }}
        aria-label={open ? "Close AdCampin chat" : "Chat with AdCampin"}
        aria-expanded={open}
        className={`ml-auto flex h-14 items-center gap-2 rounded-full bg-blue-600 px-5 font-semibold text-white shadow-xl transition hover:bg-blue-700 ${
          !open && !inviteDismissed ? "adcampin-chat-jump" : ""
        }`}
      >
        <span aria-hidden="true" className="text-xl">
          ✦
        </span>
        <span>{open ? "Close chat" : "Chat with AdCampin"}</span>
      </button>
    </div>
  );
}