
import Navbar from "../components/navbar";

export default function PrivacyPage() {
  return (
    <>
      <Navbar />

      <main className="min-h-screen bg-white px-6 py-20 text-gray-700 transition-colors dark:bg-[#0b0f19] dark:text-gray-300">
        <article className="mx-auto max-w-4xl">
          <h1 className="mb-6 text-4xl font-bold text-gray-900 dark:text-white">
            Privacy Policy
          </h1>

          <p className="mb-6 text-gray-500 dark:text-gray-400">
            Last updated: December 18, 2026
          </p>

          <p className="mb-8 leading-7">
            AdCampin (&quot;we&quot;, &quot;our&quot;, or &quot;us&quot;) respects your privacy and is
            committed to protecting your personal data. This Privacy Policy
            explains how we collect, use, store, disclose, and protect
            information when you use the AdCampin AI Ad Manager platform and
            related services.
          </p>

          <h2 className="mb-4 mt-12 text-2xl font-semibold text-gray-900 dark:text-white">
            1. Information We Collect
          </h2>

          <p className="mb-4 leading-7">
            Depending on the features you use, AdCampin may collect the
            following categories of information:
          </p>

          <ul className="mb-8 list-disc space-y-2 pl-6 leading-7">
            <li>Email address and account authentication information.</li>
            <li>Account profile and organization information.</li>
            <li>Business profile information, including business details, products, services and target audiences.</li>
            <li>Campaign information and content that you enter or create in AdCampin.</li>
            <li>Usage data and interactions with platform features.</li>
            <li>Payment and subscription information.</li>
            <li>Device, browser and technical information.</li>
            <li>Information obtained from third-party services that you choose to connect to AdCampin.</li>
          </ul>

          <h2 className="mb-4 mt-12 text-2xl font-semibold text-gray-900 dark:text-white">
            2. Google Ads Data and Google API Access
          </h2>

          <p className="mb-4 leading-7">
            AdCampin allows users to voluntarily connect their Google Ads
            accounts through Google&apos;s OAuth authorization process. When you
            authorize this connection, AdCampin requests access to Google Ads
            data using the Google Ads API scope:
          </p>

          <p className="mb-4 break-all rounded-xl bg-gray-100 p-4 font-mono text-sm text-gray-800 dark:bg-white/5 dark:text-gray-200">
            https://www.googleapis.com/auth/adwords
          </p>

          <p className="mb-4 leading-7">
            The Google Ads information accessed depends on the accounts you
            authorize and the features you use. It may include:
          </p>

          <ul className="mb-6 list-disc space-y-2 pl-6 leading-7">
            <li>
              <strong>Account information:</strong> Google Ads customer IDs,
              account names, currency codes, time zones and account-related
              metadata.
            </li>
            <li>
              <strong>Campaign information:</strong> campaign identifiers,
              names, types, statuses, budgets and campaign dates.
            </li>
            <li>
              <strong>Performance information:</strong> impressions, clicks,
              conversions, advertising costs, conversion values,
              click-through rates, average cost per click, cost per
              conversion, conversion rates and return on ad spend, where
              available.
            </li>
            <li>
              <strong>Google authorization information:</strong> the
              authorized Google account email address, granted permissions
              and connection-related information.
            </li>
          </ul>

          <h3 className="mb-3 mt-8 text-lg font-semibold text-gray-900 dark:text-white">
            How We Use Google Ads Data
          </h3>

          <p className="mb-4 leading-7">
            We use Google Ads data only to provide and support the
            user-facing AdCampin features requested by the connected user,
            including:
          </p>

          <ul className="mb-6 list-disc space-y-2 pl-6 leading-7">
            <li>Connecting and identifying authorized Google Ads accounts.</li>
            <li>Synchronizing account, campaign and advertising performance information.</li>
            <li>Displaying campaign information, analytics, dashboards and reports.</li>
            <li>Supporting available campaign management, diagnostics and optimization workflows.</li>
            <li>Maintaining the connection and providing the requested integration features.</li>
          </ul>

          <p className="mb-4 leading-7">
            AdCampin does not sell Google Ads API data, use it to serve
            advertising to users, or use it to train generalized artificial
            intelligence or machine learning models.
          </p>

          <p className="mb-8 leading-7">
            We do not use Google Ads API data for purposes unrelated to
            providing or maintaining the AdCampin features requested by the
            user. Our handling of Google user data is subject to the Google
            API Services User Data Policy, including its Limited Use
            requirements.
          </p>

          <h2 className="mb-4 mt-12 text-2xl font-semibold text-gray-900 dark:text-white">
            3. How We Use Your Information
          </h2>

          <p className="mb-4 leading-7">
            We use information collected through AdCampin for the following
            purposes:
          </p>

          <ul className="mb-8 list-disc space-y-2 pl-6 leading-7">
            <li>To provide and operate the AdCampin platform.</li>
            <li>To analyze advertising campaigns and performance.</li>
            <li>To provide AI-powered campaign recommendations based on content submitted to AI features.</li>
            <li>To support campaign creation and optimization workflows.</li>
            <li>To manage user accounts, organizations and subscriptions.</li>
            <li>To process payments and billing.</li>
            <li>To maintain platform security and prevent misuse.</li>
            <li>To improve platform functionality and reliability.</li>
            <li>To communicate important updates and service notifications.</li>
          </ul>

          <h2 className="mb-4 mt-12 text-2xl font-semibold text-gray-900 dark:text-white">
            4. Third-Party Services and Data Sharing
          </h2>

          <p className="mb-4 leading-7">
            AdCampin uses third-party service providers to operate its
            platform. Depending on the feature being used, these providers
            may process information necessary to deliver their services.
          </p>

          <ul className="mb-6 list-disc space-y-2 pl-6 leading-7">
            <li>
              <strong>Supabase:</strong> authentication, database
              infrastructure and storage of application information,
              including synchronized Google Ads account, campaign and
              performance records.
            </li>
            <li>
              <strong>OpenAI:</strong> processing content submitted to
              AdCampin AI features, such as campaign prompts and support
              conversations.
            </li>
            <li>
              <strong>Razorpay:</strong> payment processing and billing.
            </li>
            <li>
              <strong>Vercel:</strong> application hosting and infrastructure.
            </li>
            <li>
              <strong>Resend:</strong> transactional email delivery.
            </li>
            <li>
              <strong>Google:</strong> OAuth authentication and Google Ads API
              services when a user chooses to connect a Google Ads account.
            </li>
          </ul>

          <p className="mb-4 leading-7">
            We do not sell Google Ads API data or share it with third parties
            for their independent advertising purposes. Google Ads
            information is processed by service providers only as necessary
            to operate, secure and deliver the requested AdCampin
            functionality, subject to applicable requirements.
          </p>

          <p className="mb-8 leading-7">
            Content that users voluntarily submit to AI features may be
            processed by OpenAI to provide those features. Google Ads API
            data is not used by AdCampin to train generalized AI or machine
            learning models.
          </p>

          <h2 className="mb-4 mt-12 text-2xl font-semibold text-gray-900 dark:text-white">
            5. Data Security
          </h2>

          <p className="mb-4 leading-7">
            We implement technical and organizational measures designed to
            protect information from unauthorized access, disclosure,
            alteration or destruction.
          </p>

          <p className="mb-4 leading-7">
            Google Ads OAuth credentials are stored on server-side
            infrastructure and are not exposed to the browser. Newly stored
            Google Ads refresh tokens are encrypted before storage using
            AES-256-GCM encryption.
          </p>

          <p className="mb-8 leading-7">
            Certain older connection records may use a legacy storage format
            and are subject to migration to the current encrypted format.
            We also use access restrictions and other safeguards to protect
            stored information. No method of internet transmission or
            electronic storage can be guaranteed to be completely secure.
          </p>

          <h2 className="mb-4 mt-12 text-2xl font-semibold text-gray-900 dark:text-white">
            6. Data Retention and Google Ads Disconnection
          </h2>

          <p className="mb-4 leading-7">
            We retain information for as long as reasonably necessary to
            provide our services, maintain user-requested functionality,
            comply with legal obligations, resolve disputes and enforce
            agreements.
          </p>

          <p className="mb-4 leading-7">
            When a user disconnects Google Ads through AdCampin:
          </p>

          <ul className="mb-6 list-disc space-y-2 pl-6 leading-7">
            <li>The Google Ads connection is disabled within AdCampin.</li>
            <li>Stored Google Ads refresh-token credentials are cleared from the connection record.</li>
            <li>Associated Google Ads accounts are marked inactive to stop further synchronization.</li>
            <li>Previously imported account, campaign and performance history is retained.</li>
          </ul>

          <p className="mb-4 leading-7">
            Disconnecting Google Ads inside AdCampin is not the same as
            deleting previously imported Google Ads data. Users who also
            want their stored historical information removed must submit a
            separate data deletion request.
          </p>

          <p className="mb-8 leading-7">
            AdCampin does not currently apply a fixed automatic deletion
            period to imported Google Ads campaign and performance history.
            Such information is retained until it is deleted following a
            valid request or otherwise removed in accordance with applicable
            legal and operational requirements.
          </p>

          <h2 className="mb-4 mt-12 text-2xl font-semibold text-gray-900 dark:text-white">
            7. Data Deletion Requests
          </h2>

          <p className="mb-4 leading-7">
            Users may request deletion of their personal information and
            Google Ads information stored by AdCampin by contacting us at
            privacy@adcampin.com.
          </p>

          <p className="mb-4 leading-7">
            Please identify the AdCampin account and organization associated
            with the request and specify whether the request concerns
            Google Ads connection information, imported campaign and
            performance history, or other account information.
          </p>

          <p className="mb-4 leading-7">
            We may need to verify the identity and authority of the person
            submitting a request before processing it. We will review and
            process valid requests in accordance with applicable law.
            Certain information may be retained where required for legal
            compliance, security, accounting or dispute resolution.
          </p>

          <p className="mb-8 leading-7">
            Removing AdCampin&apos;s stored credentials through the disconnect
            feature does not necessarily remove the authorization granted
            within your Google Account. You can separately review and
            manage third-party application access through your Google
            Account settings.
          </p>

          <h2 className="mb-4 mt-12 text-2xl font-semibold text-gray-900 dark:text-white">
            8. Your Privacy Rights
          </h2>

          <p className="mb-4 leading-7">
            Depending on your location and applicable privacy laws, you may
            have the right to:
          </p>

          <ul className="mb-8 list-disc space-y-2 pl-6 leading-7">
            <li>Access personal information we hold about you.</li>
            <li>Request correction of inaccurate information.</li>
            <li>Request deletion of personal information.</li>
            <li>Request restriction of certain processing activities.</li>
            <li>Request data portability where applicable.</li>
            <li>Object to certain types of processing where applicable.</li>
            <li>Withdraw consent where processing is based on consent.</li>
          </ul>

          <h2 className="mb-4 mt-12 text-2xl font-semibold text-gray-900 dark:text-white">
            9. Legal Basis for Processing
          </h2>

          <p className="mb-8 leading-7">
            Where applicable, including for users in the European Economic
            Area, we process personal information based on contractual
            necessity, user consent, compliance with legal obligations and
            legitimate interests such as maintaining service security,
            preventing misuse and improving platform reliability.
          </p>

          <h2 className="mb-4 mt-12 text-2xl font-semibold text-gray-900 dark:text-white">
            10. Cookies and Tracking Technologies
          </h2>

          <p className="mb-8 leading-7">
            AdCampin may use cookies and similar technologies to maintain
            authentication sessions, remember preferences, support platform
            functionality, understand usage patterns and improve
            performance.
          </p>

          <h2 className="mb-4 mt-12 text-2xl font-semibold text-gray-900 dark:text-white">
            11. Children&apos;s Privacy
          </h2>

          <p className="mb-8 leading-7">
            AdCampin is not intended for individuals under the age of 13.
            We do not knowingly collect personal information from children.
            If we become aware that a child has provided personal
            information, we will take appropriate steps to address and
            remove such information.
          </p>

          <h2 className="mb-4 mt-12 text-2xl font-semibold text-gray-900 dark:text-white">
            12. Changes to This Privacy Policy
          </h2>

          <p className="mb-8 leading-7">
            We may update this Privacy Policy periodically to reflect
            changes in our services, data practices or legal requirements.
            When changes are made, we will update the &quot;Last updated&quot; date
            at the top of this page. Where required, we will provide
            additional notice or request consent for material changes.
          </p>

          <h2 className="mb-4 mt-12 text-2xl font-semibold text-gray-900 dark:text-white">
            13. Contact Us
          </h2>

          <p className="leading-7">
            If you have questions about this Privacy Policy, our handling
            of Google Ads data, or wish to exercise your privacy rights or
            request data deletion, please contact:
          </p>

          <p className="mt-4 font-semibold text-gray-900 dark:text-white">
            privacy@adcampin.com
          </p>
        </article>
      </main>
    </>
  );
}
