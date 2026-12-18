
import Navbar from "../components/navbar";

export default function TermsPage() {
  return (
    <>
      <Navbar />

      <main className="min-h-screen bg-white px-6 py-20 text-gray-700 transition-colors dark:bg-[#0b0f19] dark:text-gray-300">
        <article className="mx-auto max-w-4xl">
          <h1 className="mb-6 text-4xl font-bold text-gray-900 dark:text-white">
            Terms of Service
          </h1>

          <p className="mb-6 text-gray-500 dark:text-gray-400">
            Last updated: December 18, 2026
          </p>

          <p className="mb-8 leading-7">
            These Terms of Service (&quot;Terms&quot;) govern your access to
            and use of the AdCampin platform and services. By accessing or
            using AdCampin, you agree to be bound by these Terms. Please read
            them together with our{" "}
            <a
              href="/privacy"
              className="text-blue-600 hover:underline dark:text-blue-400"
            >
              Privacy Policy
            </a>
            .
          </p>

          <h2 className="mb-4 mt-12 text-2xl font-semibold text-gray-900 dark:text-white">
            1. Use of the Service
          </h2>

          <p className="mb-4 leading-7">
            AdCampin provides AI-powered tools and services for analyzing
            advertising campaigns, generating recommendations, monitoring
            performance, supporting campaign optimization, creating
            advertising campaigns and managing related advertising
            workflows.
          </p>

          <p className="mb-8 leading-7">
            Features and functionality may depend on your subscription,
            account permissions, integrations and the availability of
            third-party services. You agree to use AdCampin only for lawful
            purposes and in accordance with these Terms and applicable
            third-party platform policies.
          </p>

          <h2 className="mb-4 mt-12 text-2xl font-semibold text-gray-900 dark:text-white">
            2. User Accounts and Authorization
          </h2>

          <p className="mb-4 leading-7">
            To access certain features, you must create an AdCampin account.
            You agree to:
          </p>

          <ul className="mb-6 list-disc space-y-2 pl-6 leading-7">
            <li>Provide accurate and complete registration information.</li>
            <li>Maintain the security and confidentiality of your account credentials.</li>
            <li>Notify us promptly of suspected unauthorized access or account misuse.</li>
            <li>Accept responsibility for activities carried out through your account.</li>
            <li>Ensure that individuals using your organization account have appropriate authorization.</li>
          </ul>

          <p className="mb-8 leading-7">
            You must have the legal authority and necessary permissions to
            connect advertising accounts, submit business information and
            authorize actions involving third-party accounts. You must not
            connect an account belonging to another person or organization
            without appropriate authorization.
          </p>

          <h2 className="mb-4 mt-12 text-2xl font-semibold text-gray-900 dark:text-white">
            3. Third-Party Integrations
          </h2>

          <p className="mb-4 leading-7">
            AdCampin may allow you to connect third-party services, including
            Google Ads, through authorization methods such as OAuth. When
            you connect an external account, you authorize AdCampin to
            access the information and perform the operations permitted by
            the permissions you grant and the features you use.
          </p>

          <p className="mb-4 leading-7">
            You remain responsible for:
          </p>

          <ul className="mb-6 list-disc space-y-2 pl-6 leading-7">
            <li>Having the authority to connect and manage the external account.</li>
            <li>Complying with the third-party service terms, policies and advertising requirements.</li>
            <li>Reviewing campaign settings, budgets, targeting and changes before authorizing or applying them.</li>
            <li>Maintaining the accuracy and legality of information and advertising content submitted through connected accounts.</li>
          </ul>

          <p className="mb-4 leading-7">
            Third-party platforms operate independently of AdCampin. Their
            services, APIs, permissions, policies, features and availability
            may change, be restricted or be discontinued. We do not
            guarantee uninterrupted access to any third-party integration.
          </p>

          <p className="mb-8 leading-7">
            You may disconnect an integration through the available
            AdCampin controls. Disconnecting an integration stops AdCampin
            from using the stored connection credentials for that
            integration and may disable related functionality. Previously
            imported information may remain stored in accordance with our
            Privacy Policy. Disconnecting through AdCampin does not
            necessarily revoke permissions directly with the third-party
            provider; you may need to manage those permissions separately
            through the provider&apos;s account settings.
          </p>

          <h2 className="mb-4 mt-12 text-2xl font-semibold text-gray-900 dark:text-white">
            4. Payments and Subscriptions
          </h2>

          <p className="mb-4 leading-7">
            Some AdCampin features require a paid subscription. Applicable
            plan prices, billing periods and payment terms are displayed
            during purchase or subscription checkout.
          </p>

          <ul className="mb-6 list-disc space-y-2 pl-6 leading-7">
            <li>Subscription fees are payable according to the billing terms displayed at purchase.</li>
            <li>Payments are processed through third-party payment providers.</li>
            <li>Applicable taxes may be charged depending on your location and legal requirements.</li>
            <li>Subscription prices and plans may change with appropriate prior notice.</li>
            <li>Access to paid features may be restricted if payment is unsuccessful or outstanding amounts remain unpaid.</li>
          </ul>

          <p className="mb-8 leading-7">
            Cancellation, refunds and related payment conditions are
            governed by the applicable purchase terms and our{" "}
            <a
              href="/refund-policy"
              className="text-blue-600 hover:underline dark:text-blue-400"
            >
              Refund Policy
            </a>
            .
          </p>

          <h2 className="mb-4 mt-12 text-2xl font-semibold text-gray-900 dark:text-white">
            5. AI-Generated Content and Recommendations
          </h2>

          <p className="mb-4 leading-7">
            AdCampin uses artificial intelligence to process information
            submitted to AI-powered features and provide recommendations,
            insights, campaign suggestions, optimization guidance and
            related marketing content.
          </p>

          <p className="mb-4 leading-7">
            AI-generated results may be incomplete, inaccurate, outdated or
            unsuitable for a particular business or advertising objective.
            They are provided as assistance and should not be treated as
            guaranteed results or professional legal, financial or
            advertising compliance advice.
          </p>

          <p className="mb-8 leading-7">
            You are responsible for reviewing and validating AI-generated
            content, campaign configurations, targeting, budgets and
            recommendations before using or applying them. You remain
            responsible for the advertising decisions and business outcomes
            associated with your campaigns.
          </p>

          <h2 className="mb-4 mt-12 text-2xl font-semibold text-gray-900 dark:text-white">
            6. Acceptable Use Policy
          </h2>

          <p className="mb-4 leading-7">
            You agree not to use AdCampin for unlawful, fraudulent,
            abusive or harmful activities, including:
          </p>

          <ul className="mb-8 list-disc space-y-2 pl-6 leading-7">
            <li>Violating applicable laws, regulations or third-party platform policies.</li>
            <li>Creating deceptive, fraudulent, misleading or prohibited advertising content.</li>
            <li>Connecting or accessing advertising accounts without proper authorization.</li>
            <li>Attempting to access, disrupt or interfere with platform infrastructure, accounts or security.</li>
            <li>Reverse engineering, exploiting or attempting to compromise the platform.</li>
            <li>Using AdCampin to distribute malware or other harmful content.</li>
            <li>Circumventing platform restrictions, usage limits or security controls.</li>
          </ul>

          <h2 className="mb-4 mt-12 text-2xl font-semibold text-gray-900 dark:text-white">
            7. Intellectual Property and User Content
          </h2>

          <p className="mb-4 leading-7">
            The AdCampin platform, including its software, design, branding,
            interface and original platform content, is owned by AdCampin
            or its applicable licensors and is protected by intellectual
            property laws. You may not copy, reproduce, distribute or
            commercially exploit protected platform materials without
            appropriate permission.
          </p>

          <p className="mb-4 leading-7">
            You retain the rights you hold in the business information,
            advertising materials, campaign content and other information
            that you submit to AdCampin (&quot;User Content&quot;).
          </p>

          <p className="mb-8 leading-7">
            You grant AdCampin permission to host, process, display and use
            User Content only as reasonably necessary to provide, maintain,
            secure and improve the services you request, subject to our
            Privacy Policy and applicable law. You represent that you have
            the necessary rights and permissions to submit such content and
            authorize its processing for these purposes.
          </p>

          <h2 className="mb-4 mt-12 text-2xl font-semibold text-gray-900 dark:text-white">
            8. Privacy and Data Handling
          </h2>

          <p className="mb-8 leading-7">
            Our collection, use, storage, sharing, retention and deletion
            of personal information and connected advertising account data
            are explained in our{" "}
            <a
              href="/privacy"
              className="text-blue-600 hover:underline dark:text-blue-400"
            >
              Privacy Policy
            </a>
            . By using AdCampin, you acknowledge that you have had the
            opportunity to review that policy.
          </p>

          <h2 className="mb-4 mt-12 text-2xl font-semibold text-gray-900 dark:text-white">
            9. Suspension and Termination
          </h2>

          <p className="mb-4 leading-7">
            We may suspend or terminate access to AdCampin, in whole or in
            part, where reasonably necessary due to violation of these
            Terms, suspected fraud, security concerns, unlawful activity,
            misuse of the platform or failure to meet applicable payment
            obligations.
          </p>

          <p className="mb-4 leading-7">
            You may stop using AdCampin and request account termination by
            contacting support. Any applicable subscription cancellation
            and payment conditions will continue to apply.
          </p>

          <p className="mb-8 leading-7">
            Suspending or terminating an account may disable connected
            integrations and platform features. Disconnecting an
            integration or terminating an account does not automatically
            mean that all previously stored information is deleted.
            Information may be retained or deleted in accordance with our
            Privacy Policy and applicable legal requirements.
          </p>

          <h2 className="mb-4 mt-12 text-2xl font-semibold text-gray-900 dark:text-white">
            10. Disclaimer of Warranties
          </h2>

          <p className="mb-8 leading-7">
            To the maximum extent permitted by applicable law, AdCampin is
            provided on an &quot;as is&quot; and &quot;as available&quot; basis
            without warranties of any kind, whether express, implied or
            statutory. We do not guarantee that the platform will be
            uninterrupted, secure, error-free or continuously compatible
            with third-party services. We do not guarantee any particular
            advertising performance, conversion rate, revenue, return on
            advertising spend or business outcome.
          </p>

          <h2 className="mb-4 mt-12 text-2xl font-semibold text-gray-900 dark:text-white">
            11. Limitation of Liability
          </h2>

          <p className="mb-8 leading-7">
            To the maximum extent permitted by applicable law, AdCampin
            shall not be liable for indirect, incidental, special,
            consequential, exemplary or punitive damages, including loss
            of profits, revenue, business opportunities, data or goodwill
            arising from or related to the use of, or inability to use,
            the platform or third-party integrations. Nothing in these
            Terms excludes or limits liability that cannot lawfully be
            excluded or limited under applicable law.
          </p>

          <h2 className="mb-4 mt-12 text-2xl font-semibold text-gray-900 dark:text-white">
            12. Changes to These Terms
          </h2>

          <p className="mb-8 leading-7">
            We may update these Terms to reflect changes in our services,
            business practices or legal requirements. We will update the
            &quot;Last updated&quot; date when changes are made and provide
            additional notice where required. Continued use of AdCampin
            after revised Terms take effect constitutes acceptance of
            those Terms to the extent permitted by applicable law.
          </p>

          <h2 className="mb-4 mt-12 text-2xl font-semibold text-gray-900 dark:text-white">
            13. Governing Law and Jurisdiction
          </h2>

          <p className="mb-8 leading-7">
            These Terms are governed by the laws applicable to the legal
            entity operating AdCampin, subject to mandatory consumer
            protection and other applicable legal requirements. Any
            applicable court jurisdiction or dispute resolution
            arrangements will be determined in accordance with the
            governing law and the legal entity&apos;s place of
            establishment.
          </p>

          <h2 className="mb-4 mt-12 text-2xl font-semibold text-gray-900 dark:text-white">
            14. Contact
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
