"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import Navbar from "../components/navbar";
import Script from "next/script";
import { supabaseBrowser } from "../../lib/supabase-browser";
import { countries } from "@/lib/countries";

type PlanKey = "trial" | "growth" | "pro" | "custom";

type RazorpayPaymentResponse = {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
};

type RazorpayCheckoutOptions = {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  handler: (response: RazorpayPaymentResponse) => Promise<void>;
  modal: {
    ondismiss: () => void;
  };
  theme: {
    color: string;
  };
};

declare global {
  interface Window {
    Razorpay?: new (
      options: RazorpayCheckoutOptions
    ) => {
      open: () => void;
    };
  }
}

function normalizePlan(value: string): PlanKey | null {
  const normalized = value.trim().toLowerCase();

  if (
    normalized === "trial" ||
    normalized === "trial plan"
  ) {
    return "trial";
  }

  if (normalized === "growth") {
    return "growth";
  }

  if (
    normalized === "pro" ||
    normalized === "professional"
  ) {
    return "pro";
  }

  if (
    normalized === "custom" ||
    normalized === "enterprise"
  ) {
    return "custom";
  }

  return null;
}

function CheckoutContent() {
  const params = useSearchParams();

  const [businessName, setBusinessName] = useState("");
  const [gstin, setGstin] = useState("");
  const [country, setCountry] = useState("India");
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [basePrice, setBasePrice] = useState<number | null>(null);
  const [gst, setGst] = useState<number | null>(null);
  const [totalPrice, setTotalPrice] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);

  const rawPlan = params.get("plan") || "trial";
  const plan = normalizePlan(rawPlan);

  const requestedBilling =
    params.get("billing") || "monthly";

  const billing =
    plan === "trial"
      ? "monthly"
      : requestedBilling === "yearly"
        ? "yearly"
        : "monthly";

  const planDisplayName =
    plan === "trial"
      ? "Trial Plan"
      : plan === "growth"
        ? "Growth"
        : plan === "pro"
          ? "Pro"
          : plan === "custom"
            ? "Custom"
            : "AdCampin";

  const billingDisplayName =
    plan === "trial"
      ? "One-time"
      : billing === "yearly"
        ? "Yearly"
        : "Monthly";

  const formatINR = (value: number) =>
    `₹${value.toLocaleString("en-IN")}`;
  
  const handlePay = async () => {
    if (loading) {
      return;
    }

    if (!plan) {
      alert("Invalid plan selected.");
      return;
    }

    if (plan === "custom") {
      window.location.href =
        "mailto:sales@adcampin.com?subject=Custom%20Plan%20Inquiry";
      return;
    }

    try {
      setLoading(true);

    const {
      data: { user },
    } = await supabaseBrowser.auth.getUser();

    const email = user?.email;

    const user_id = user?.id;

    if (!email || !user_id) {
      alert("Please login before making a payment.");
      return;
    }

    if (!businessName.trim()) {
      alert("Please enter your business name.");
      return;
    }

    if (!gstin.trim()) {
      alert("Please enter your GSTIN.");
      return;
    }

    if (!country.trim()) {
      alert("Please select your country.");
      return;
    }

      const selectedCountry =
        country.trim() || "India";

      const res = await fetch("/api/create-order", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          plan,
          billing,
          country: selectedCountry,
          business_name: businessName.trim(),
          gstin: gstin.trim(),
        }),
      });

      const order = await res.json();

      if (!res.ok || !order?.id) {
        alert(
          order?.error ||
            "Unable to create payment order.",
        );
        return;
      }

      setBasePrice(Number(order.baseAmount));
      setGst(Number(order.gst));
      setTotalPrice(Number(order.totalAmount));

      const razorpayKey =
        process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;

      if (!razorpayKey) {
        alert(
          "Payment system is not configured. Please contact support.",
        );
        return;
      }

      const options = {
        key: razorpayKey,
        amount: order.amount,
        currency: "INR",
        name: "AdCampin",
        description: `${planDisplayName} Plan`,
        order_id: order.id,

        handler: async function (response: RazorpayPaymentResponse) {
          console.log(
            "Razorpay Response:",
            response,
          );

          try {
            const paymentResponse = await fetch(
              "/api/payment-success",
              {
                method: "POST",
                headers: {
                  "Content-Type":
                    "application/json",
                },
                body: JSON.stringify({
                  razorpay_payment_id:
                    response.razorpay_payment_id,

                  razorpay_order_id:
                    response.razorpay_order_id,

                  razorpay_signature:
                    response.razorpay_signature,
                }),
              },
            );

            const paymentResult =
              await paymentResponse.json();

            if (
              !paymentResponse.ok ||
              !paymentResult.success
            ) {
              throw new Error(
                paymentResult.message ||
                  "Payment verification failed.",
              );
            }

            window.location.href =
              "/payment-success";
          } catch (error) {
            console.error(
              "Payment verification error:",
              error,
            );

            alert(
              error instanceof Error
                ? error.message
                : "Payment verification failed. Please contact support.",
            );
          }
        },

        modal: {
          ondismiss: function () {
            setLoading(false);
          },
        },

        theme: {
          color: "#2563eb",
        },
      };

      const Razorpay = window.Razorpay;

      if (!Razorpay) {
        alert(
          "Payment system not loaded. Please refresh.",
        );
        return;
      }

      const razor = new Razorpay(options);

      razor.open();
    } catch (error) {
      console.error(
        "Payment initialization error:",
        error,
      );

      alert(
        error instanceof Error
          ? error.message
          : "Unable to start payment. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  if (!plan) {
    return (
      <>
        <Navbar />

        <main className="min-h-screen bg-gradient-to-b from-[#0b1b3b] to-black px-6 py-20 text-white">
          <div className="mx-auto max-w-3xl">
            <div className="rounded-xl border border-red-400/20 bg-red-400/10 p-8 text-center">
              <h1 className="text-2xl font-bold">
                Invalid Plan
              </h1>

              <p className="mt-3 text-gray-300">
                The selected AdCampin plan could not be
                found.
              </p>
            </div>
          </div>
        </main>
      </>
    );
  }

  return (
    <>
      <Script
        src="https://checkout.razorpay.com/v1/checkout.js"
        strategy="afterInteractive"
      />

      <Navbar />

      <main className="min-h-screen bg-gradient-to-b from-[#0b1b3b] to-black px-4 py-12 text-white sm:px-6 sm:py-20">
        <div className="mx-auto max-w-3xl">
          <h1 className="mb-10 text-center text-3xl font-bold sm:mb-12 sm:text-4xl">
            Complete Your Purchase
          </h1>

          <div className="rounded-xl border border-white/10 bg-white/5 p-5 backdrop-blur sm:p-10">
            <div className="space-y-5 text-base sm:text-lg">
              <div className="flex items-center justify-between gap-4">
                <span className="text-gray-300">
                  Plan
                </span>

                <span className="font-semibold text-right">
                  {planDisplayName}
                </span>
              </div>

              <div className="flex items-center justify-between gap-4">
                <span className="text-gray-300">
                  Billing
                </span>

                <span className="text-right">
                  {billingDisplayName}
                </span>
              </div>

              {basePrice !== null && (
                <>
                  <div className="border-t border-white/10 pt-5">
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-gray-300">
                        Subtotal
                      </span>

                      <span>
                        {formatINR(basePrice)}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-4">
                    <span className="text-gray-300">
                      {gst && gst > 0
                        ? "GST (18%)"
                        : "GST"}
                    </span>

                    <span>
                      {formatINR(gst ?? 0)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-4 border-t border-white/10 pt-5 text-xl">
                    <span className="text-gray-300">
                      Total
                    </span>

                    <span className="font-bold">
                      {formatINR(totalPrice ?? 0)}
                    </span>
                  </div>
                </>
              )}

              {basePrice === null && (
                <div className="border-t border-white/10 pt-5 text-center text-sm text-gray-400">
                  Final price and applicable GST will be
                  calculated securely when you continue.
                </div>
              )}
            </div>

            <div className="mt-8">
              <label
                htmlFor="business_name"
                className="mb-2 block text-sm text-gray-300"
              >
                Business Name
              </label>
              <input
                type="text"
                placeholder="Enter Business Name"
                id="business_name"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                required
                className="w-full mt-6 p-3 rounded-lg bg-white/10 border border-white/20 text-white placeholder-gray-400"
              />
            </div>

            <div className="mt-4">
              <label
                htmlFor="gstin"
                className="mb-2 block text-sm text-gray-300"
              >
                GSTIN
              </label>

            <input
              type="text"
              placeholder="Enter GSTIN"
              id="gstin"
              value={gstin}
              onChange={(e) => setGstin(e.target.value)}
              required
              className="w-full mt-4 p-3 rounded-lg bg-white/10 border border-white/20 text-white placeholder-gray-400"
            />
            </div>

            <div className="relative mt-4">
              <label
                htmlFor="country"
                className="mb-2 block text-sm text-gray-300"
              >
                Country
              </label>

              <input
                id="country"
                type="text"
                placeholder="Select Country"
                value={country}
                required
                autoComplete="off"
                onChange={(e) => {
                  const value = e.target.value;

                  setCountry(value);

                  if (!value.trim()) {
                    setSuggestions([]);
                    return;
                  }

                  const filtered = countries.filter(
                    (c: string) =>
                      c
                        .toLowerCase()
                        .includes(
                          value.toLowerCase(),
                        ),
                  );

                  setSuggestions(
                    filtered.slice(0, 6),
                  );
                }}
                onFocus={() => {
                  if (country.trim()) {
                    const filtered =
                      countries.filter(
                        (c: string) =>
                          c
                            .toLowerCase()
                            .includes(
                              country.toLowerCase(),
                            ),
                      );

                    setSuggestions(
                      filtered.slice(0, 6),
                    );
                  }
                }}
                className="w-full rounded-lg border border-white/20 bg-white/10 p-3 text-white outline-none placeholder:text-gray-400 focus:border-blue-500"
              />

              {suggestions.length > 0 && (
                <div className="absolute z-20 mt-1 max-h-60 w-full overflow-y-auto rounded-lg border border-white/20 bg-[#101827] shadow-xl">
                  {suggestions.map(
                    (c: string) => (
                      <button
                        type="button"
                        key={c}
                        onClick={() => {
                          setCountry(c);
                          setSuggestions([]);
                          setBasePrice(null);
                          setGst(null);
                          setTotalPrice(null);
                        }}
                        className="block w-full p-3 text-left text-sm text-white hover:bg-white/10"
                      >
                        {c}
                      </button>
                    ),
                  )}
                </div>
              )}
            </div>

            <div className="mt-6 rounded-lg border border-blue-400/20 bg-blue-400/5 p-4 text-sm text-gray-300">
              {country === "India"
                ? "18% GST is applicable to purchases from India."
                : "GST is currently not charged for purchases from outside India."}
            </div>

            <button
              type="button"
              onClick={handlePay}
              disabled={loading}
              className="mt-8 w-full rounded-lg bg-blue-600 py-3 text-lg font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading
                ? "Processing..."
                : `Pay for ${planDisplayName}`}
            </button>

            <p className="mt-4 text-center text-xs leading-5 text-gray-500">
              Your payment is securely processed through
              Razorpay. The final amount is calculated on
              the server using the selected plan and
              billing cycle.
            </p>
          </div>
        </div>
      </main>
    </>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#0b1b3b] p-10 text-white">
          Loading...
        </div>
      }
    >
      <CheckoutContent />
    </Suspense>
  );
}