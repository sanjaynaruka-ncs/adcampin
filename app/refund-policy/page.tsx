import Navbar from "../components/navbar";

export default function RefundPolicyPage() {
  return (
    <>
      {/* Global navigation and theme switch */}
      <Navbar />

      <main className="min-h-screen bg-white px-6 py-20 text-gray-700 transition-colors dark:bg-[#0b0f19] dark:text-gray-300">
        <div className="mx-auto max-w-3xl space-y-6">
          {/* -------------------------------------------------------------- */}
          {/* Page heading                                                    */}
          {/* -------------------------------------------------------------- */}

          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
            Refund &amp; Cancellation Policy
          </h1>

          <p className="leading-7">
            At AdCampin, we strive to provide high-quality AI-powered
            advertising management services.
          </p>

          {/* -------------------------------------------------------------- */}
          {/* 1. SUBSCRIPTION CANCELLATION                                   */}
          {/* -------------------------------------------------------------- */}

          <h2 className="pt-4 font-semibold text-gray-900 dark:text-white">
            1. Subscription Cancellation
          </h2>

          <p className="leading-7">
            Users can cancel their subscription at any time from their account
            dashboard. Cancellation will prevent future billing but does not
            affect the current billing cycle.
          </p>

          {/* -------------------------------------------------------------- */}
          {/* 2. REFUND POLICY                                               */}
          {/* -------------------------------------------------------------- */}

          <h2 className="pt-4 font-semibold text-gray-900 dark:text-white">
            2. Refund Policy
          </h2>

          <p className="leading-7">
            All payments made are non-refundable. Once a subscription is
            activated, we do not offer refunds for unused time or services.
          </p>

          {/* -------------------------------------------------------------- */}
          {/* 3. EXCEPTIONS                                                  */}
          {/* -------------------------------------------------------------- */}

          <h2 className="pt-4 font-semibold text-gray-900 dark:text-white">
            3. Exceptions
          </h2>

          <p className="leading-7">
            Refunds may be considered only in cases of duplicate payment or
            technical errors, subject to review.
          </p>

          {/* -------------------------------------------------------------- */}
          {/* 4. CONTACT                                                     */}
          {/* -------------------------------------------------------------- */}

          <h2 className="pt-4 font-semibold text-gray-900 dark:text-white">
            4. Contact
          </h2>

          <p className="leading-7">
            For refund-related queries, contact{" "}
            <a
              href="mailto:support@adcampin.com"
              className="font-medium text-blue-600 hover:underline dark:text-blue-400"
            >
              support@adcampin.com
            </a>
            .
          </p>
        </div>
      </main>
    </>
  );
}