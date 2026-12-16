import Navbar from "../components/navbar";

export default function TermsPage() {
  return (
    <>
      {/* Global navigation and theme switch */}
      <Navbar />

      <main className="min-h-screen bg-white px-6 py-20 text-gray-700 transition-colors dark:bg-[#0b0f19] dark:text-gray-300">
        <article className="mx-auto max-w-4xl">
          {/* ---------------------------------------------------------------- */}
          {/* Page Header                                                       */}
          {/* ---------------------------------------------------------------- */}

          <h1 className="mb-10 text-4xl font-bold text-gray-900 dark:text-white">
            Terms of Service
          </h1>

          <p className="mb-6 text-gray-500 dark:text-gray-400">
            Last updated: {new Date().getFullYear()}
          </p>

          <p className="mb-8 leading-7">
            These Terms of Service (&quot;Terms&quot;) govern your access to and use of
            the AdCampin platform and services. By accessing or using AdCampin,
            you agree to be bound by these Terms.
          </p>

          {/* ---------------------------------------------------------------- */}
          {/* 1. USE OF THE SERVICE                                            */}
          {/* ---------------------------------------------------------------- */}

          <h2 className="mb-4 mt-12 text-2xl font-semibold text-gray-900 dark:text-white">
            1. Use of the Service
          </h2>

          <p className="mb-6 leading-7">
            AdCampin provides AI-powered tools for analyzing advertising
            campaigns, generating recommendations, monitoring performance,
            supporting campaign optimization, and managing related advertising
            workflows. You agree to use the platform only for lawful purposes
            and in accordance with these Terms.
          </p>

          {/* ---------------------------------------------------------------- */}
          {/* 2. USER ACCOUNTS                                                  */}
          {/* ---------------------------------------------------------------- */}

          <h2 className="mb-4 mt-12 text-2xl font-semibold text-gray-900 dark:text-white">
            2. User Accounts
          </h2>

          <p className="mb-4 leading-7">
            To access certain features of AdCampin, you must create an
            account. You agree to:
          </p>

          <ul className="mb-8 list-disc space-y-2 pl-6 leading-7">
            <li>Provide accurate and complete information</li>
            <li>Maintain the security of your account credentials</li>
            <li>Notify us immediately of unauthorized access</li>
            <li>Accept responsibility for activities under your account</li>
          </ul>

          {/* ---------------------------------------------------------------- */}
          {/* 3. PAYMENTS AND SUBSCRIPTIONS                                    */}
          {/* ---------------------------------------------------------------- */}

          <h2 className="mb-4 mt-12 text-2xl font-semibold text-gray-900 dark:text-white">
            3. Payments and Subscriptions
          </h2>

          <p className="mb-4 leading-7">
            Some features of AdCampin require a paid subscription. By
            purchasing a subscription you agree to the following:
          </p>

          <ul className="mb-8 list-disc space-y-2 pl-6 leading-7">
            <li>Subscription fees are billed in advance</li>
            <li>
              All payments are processed securely through third-party payment
              providers
            </li>
            <li>Subscription pricing may change with prior notice</li>
            <li>Taxes may apply depending on your location</li>
          </ul>

          <p className="mb-8 leading-7">
            Failure to pay subscription fees may result in suspension or
            termination of your account.
          </p>

          {/* ---------------------------------------------------------------- */}
          {/* 4. AI-GENERATED CONTENT AND RECOMMENDATIONS                       */}
          {/* ---------------------------------------------------------------- */}

          <h2 className="mb-4 mt-12 text-2xl font-semibold text-gray-900 dark:text-white">
            4. AI-Generated Content and Recommendations
          </h2>

          <p className="mb-8 leading-7">
            AdCampin uses artificial intelligence to analyze advertising data
            and provide recommendations, insights, optimization suggestions,
            and related marketing content. While we strive for accuracy and
            quality, AI-generated results and recommendations may not always be
            accurate or suitable for every use case. Users are responsible for
            reviewing and validating AI-generated results before using them in
            advertising campaigns or business decisions.
          </p>

          {/* ---------------------------------------------------------------- */}
          {/* 5. ACCEPTABLE USE                                                */}
          {/* ---------------------------------------------------------------- */}

          <h2 className="mb-4 mt-12 text-2xl font-semibold text-gray-900 dark:text-white">
            5. Acceptable Use Policy
          </h2>

          <p className="mb-4 leading-7">
            You agree not to use AdCampin for any unlawful or harmful
            activities, including but not limited to:
          </p>

          <ul className="mb-8 list-disc space-y-2 pl-6 leading-7">
            <li>Violating any applicable laws or regulations</li>
            <li>Generating deceptive or fraudulent advertising content</li>
            <li>
              Attempting to access or interfere with platform infrastructure
            </li>
            <li>Reverse engineering or exploiting the platform</li>
            <li>
              Using the platform to distribute malicious or harmful content
            </li>
          </ul>

          {/* ---------------------------------------------------------------- */}
          {/* 6. INTELLECTUAL PROPERTY                                         */}
          {/* ---------------------------------------------------------------- */}

          <h2 className="mb-4 mt-12 text-2xl font-semibold text-gray-900 dark:text-white">
            6. Intellectual Property
          </h2>

          <p className="mb-8 leading-7">
            The AdCampin platform, including software, design, branding, and
            content, is owned by AdCampin and protected by intellectual
            property laws. You may not copy, distribute, or reproduce any part
            of the platform without written permission.
          </p>

          {/* ---------------------------------------------------------------- */}
          {/* 7. TERMINATION                                                   */}
          {/* ---------------------------------------------------------------- */}

          <h2 className="mb-4 mt-12 text-2xl font-semibold text-gray-900 dark:text-white">
            7. Termination
          </h2>

          <p className="mb-8 leading-7">
            We reserve the right to suspend or terminate access to AdCampin if
            you violate these Terms or misuse the platform. Users may also
            terminate their account at any time by contacting support.
          </p>

          {/* ---------------------------------------------------------------- */}
          {/* 8. DISCLAIMER                                                    */}
          {/* ---------------------------------------------------------------- */}

          <h2 className="mb-4 mt-12 text-2xl font-semibold text-gray-900 dark:text-white">
            8. Disclaimer
          </h2>

          <p className="mb-8 leading-7">
            AdCampin is provided on an &quot;as is&quot; and &quot;as available&quot; basis without
            warranties of any kind. We do not guarantee that the platform will
            be uninterrupted, secure, or error-free.
          </p>

          {/* ---------------------------------------------------------------- */}
          {/* 9. LIMITATION OF LIABILITY                                       */}
          {/* ---------------------------------------------------------------- */}

          <h2 className="mb-4 mt-12 text-2xl font-semibold text-gray-900 dark:text-white">
            9. Limitation of Liability
          </h2>

          <p className="mb-8 leading-7">
            To the maximum extent permitted by law, AdCampin shall not be liable
            for any indirect, incidental, special, consequential, or punitive
            damages resulting from the use or inability to use the platform.
          </p>

          {/* ---------------------------------------------------------------- */}
          {/* 10. CHANGES TO THESE TERMS                                       */}
          {/* ---------------------------------------------------------------- */}

          <h2 className="mb-4 mt-12 text-2xl font-semibold text-gray-900 dark:text-white">
            10. Changes to These Terms
          </h2>

          <p className="mb-8 leading-7">
            We may update these Terms from time to time. Continued use of the
            platform after changes constitutes acceptance of the updated Terms.
          </p>

          {/* ---------------------------------------------------------------- */}
          {/* 11. GOVERNING LAW                                                */}
          {/* ---------------------------------------------------------------- */}

          <h2 className="mb-4 mt-12 text-2xl font-semibold text-gray-900 dark:text-white">
            11. Governing Law
          </h2>

          <p className="mb-8 leading-7">
            These Terms are governed by and construed in accordance with the
            laws applicable in your jurisdiction.
          </p>

          {/* ---------------------------------------------------------------- */}
          {/* 12. CONTACT                                                      */}
          {/* ---------------------------------------------------------------- */}

          <h2 className="mb-4 mt-12 text-2xl font-semibold text-gray-900 dark:text-white">
            12. Contact
          </h2>

          <p className="leading-7">
            If you have questions about these Terms, please contact:
          </p>

          <p className="mt-4 font-semibold text-gray-900 dark:text-white">
            <a
              href="mailto:support@adcampin.com"
              className="text-blue-600 hover:underline dark:text-blue-400"
            >
              support@adcampin.com
            </a>
          </p>
        </article>
      </main>
    </>
  );
}