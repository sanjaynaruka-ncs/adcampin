import Navbar from "../components/navbar";

export default function PrivacyPage() {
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
            Privacy Policy
          </h1>

          <p className="mb-6 text-gray-500 dark:text-gray-400">
            Last updated: {new Date().getFullYear()}
          </p>

          <p className="mb-8 leading-7">
            AdCampin (&quot;we&quot;, &quot;our&quot;, or &quot;us&quot;) respects your privacy and is
            committed to protecting your personal data. This Privacy Policy
            explains how we collect, use, disclose, and safeguard your
            information when you use the AdCampin AI Ad Manager platform and
            services.
          </p>

          {/* ---------------------------------------------------------------- */}
          {/* 1. INFORMATION WE COLLECT                                        */}
          {/* ---------------------------------------------------------------- */}

          <h2 className="mb-4 mt-12 text-2xl font-semibold text-gray-900 dark:text-white">
            1. Information We Collect
          </h2>

          <p className="mb-4 leading-7">
            We may collect the following types of information when you use our
            platform:
          </p>

          <ul className="mb-8 list-disc space-y-2 pl-6 leading-7">
            <li>Email address and account credentials</li>
            <li>Account profile information</li>
            <li>Campaign data entered into the platform</li>
            <li>Usage data and interaction with features</li>
            <li>Payment and subscription information</li>
            <li>Device and browser information</li>
          </ul>

          {/* ---------------------------------------------------------------- */}
          {/* 2. HOW WE USE DATA                                               */}
          {/* ---------------------------------------------------------------- */}

          <h2 className="mb-4 mt-12 text-2xl font-semibold text-gray-900 dark:text-white">
            2. How We Use Your Information
          </h2>

          <p className="mb-4 leading-7">
            We use collected information for the following purposes:
          </p>

          <ul className="mb-8 list-disc space-y-2 pl-6 leading-7">
            <li>To provide and operate the AdCampin platform</li>
            <li>To analyze advertising campaigns and performance</li>
            <li>To provide AI-powered campaign recommendations</li>
            <li>To support campaign optimization workflows</li>
            <li>To manage user accounts and subscriptions</li>
            <li>To process payments and billing</li>
            <li>To improve platform functionality and performance</li>
            <li>
              To communicate important updates and service notifications
            </li>
          </ul>

          {/* ---------------------------------------------------------------- */}
          {/* 3. LEGAL BASIS                                                   */}
          {/* ---------------------------------------------------------------- */}

          <h2 className="mb-4 mt-12 text-2xl font-semibold text-gray-900 dark:text-white">
            3. Legal Basis for Processing (GDPR)
          </h2>

          <p className="mb-8 leading-7">
            If you are located in the European Economic Area, we process your
            personal data under the following legal bases: consent, contractual
            necessity, compliance with legal obligations, and legitimate
            interests such as improving our services and maintaining platform
            security.
          </p>

          {/* ---------------------------------------------------------------- */}
          {/* 4. THIRD-PARTY SERVICES                                          */}
          {/* ---------------------------------------------------------------- */}

          <h2 className="mb-4 mt-12 text-2xl font-semibold text-gray-900 dark:text-white">
            4. Third-Party Services
          </h2>

          <p className="mb-4 leading-7">
            AdCampin uses trusted third-party services to operate the platform.
            These services may process limited data necessary for functionality:
          </p>

          <ul className="mb-8 list-disc space-y-2 pl-6 leading-7">
            <li>Supabase – authentication and database infrastructure</li>
            <li>OpenAI – AI-powered analysis and recommendations</li>
            <li>Razorpay – payment processing and billing</li>
            <li>Vercel – application hosting and infrastructure</li>
            <li>Resend – transactional email delivery</li>
          </ul>

          {/* ---------------------------------------------------------------- */}
          {/* 5. DATA SECURITY                                                 */}
          {/* ---------------------------------------------------------------- */}

          <h2 className="mb-4 mt-12 text-2xl font-semibold text-gray-900 dark:text-white">
            5. Data Security
          </h2>

          <p className="mb-8 leading-7">
            We implement appropriate technical and organizational measures to
            protect your personal data from unauthorized access, disclosure,
            alteration, or destruction. While we strive to protect your
            information, no method of transmission over the internet is
            completely secure.
          </p>

          {/* ---------------------------------------------------------------- */}
          {/* 6. DATA RETENTION                                                */}
          {/* ---------------------------------------------------------------- */}

          <h2 className="mb-4 mt-12 text-2xl font-semibold text-gray-900 dark:text-white">
            6. Data Retention
          </h2>

          <p className="mb-8 leading-7">
            We retain personal data only as long as necessary to provide our
            services, comply with legal obligations, resolve disputes, and
            enforce agreements. Users may request deletion of their data at any
            time.
          </p>

          {/* ---------------------------------------------------------------- */}
          {/* 7. USER RIGHTS                                                   */}
          {/* ---------------------------------------------------------------- */}

          <h2 className="mb-4 mt-12 text-2xl font-semibold text-gray-900 dark:text-white">
            7. Your Privacy Rights (GDPR & CCPA)
          </h2>

          <p className="mb-4 leading-7">
            Depending on your location, you may have the following rights:
          </p>

          <ul className="mb-8 list-disc space-y-2 pl-6 leading-7">
            <li>Access the personal data we hold about you</li>
            <li>Request correction of inaccurate information</li>
            <li>Request deletion of your personal data</li>
            <li>Request restriction of processing</li>
            <li>Request data portability</li>
            <li>Object to certain types of processing</li>
          </ul>

          {/* ---------------------------------------------------------------- */}
          {/* 8. COOKIES                                                       */}
          {/* ---------------------------------------------------------------- */}

          <h2 className="mb-4 mt-12 text-2xl font-semibold text-gray-900 dark:text-white">
            8. Cookies and Tracking Technologies
          </h2>

          <p className="mb-8 leading-7">
            AdCampin may use cookies and similar technologies to enhance user
            experience, maintain session authentication, analyze usage
            patterns, and improve platform performance.
          </p>

          {/* ---------------------------------------------------------------- */}
          {/* 9. CHILDREN'S PRIVACY                                            */}
          {/* ---------------------------------------------------------------- */}

          <h2 className="mb-4 mt-12 text-2xl font-semibold text-gray-900 dark:text-white">
            9. Children&apos;s Privacy
          </h2>

          <p className="mb-8 leading-7">
            AdCampin is not intended for individuals under the age of 13. We do
            not knowingly collect personal information from children. If we
            become aware that a child has provided personal information, we will
            take steps to remove such data.
          </p>

          {/* ---------------------------------------------------------------- */}
          {/* 10. POLICY CHANGES                                               */}
          {/* ---------------------------------------------------------------- */}

          <h2 className="mb-4 mt-12 text-2xl font-semibold text-gray-900 dark:text-white">
            10. Changes to This Privacy Policy
          </h2>

          <p className="mb-8 leading-7">
            We may update this Privacy Policy periodically. When changes are
            made, we will update the &quot;Last updated&quot; date at the top of this
            page.
          </p>

          {/* ---------------------------------------------------------------- */}
          {/* 11. CONTACT                                                      */}
          {/* ---------------------------------------------------------------- */}

          <h2 className="mb-4 mt-12 text-2xl font-semibold text-gray-900 dark:text-white">
            11. Contact Us
          </h2>

          <p className="leading-7">
            If you have any questions about this Privacy Policy or wish to
            exercise your privacy rights, please contact us at:
          </p>

          <p className="mt-4 font-semibold text-gray-900 dark:text-white">
            privacy@adcampin.com
          </p>
        </article>
      </main>
    </>
  );
}