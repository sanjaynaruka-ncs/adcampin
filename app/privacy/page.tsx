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
            Last updated: December 26, 2026
          </p>

          <p className="mb-8 leading-7">
            AdCampin (&quot;we&quot;, &quot;our&quot;, or &quot;us&quot;) respects your privacy and is
            committed to protecting your personal data. This Privacy Policy
            explains how we collect, use, store, disclose, retain and protect
            information when you use the AdCampin AI Ad Manager platform and
            related services.
          </p>

          {/* 1. INFORMATION WE COLLECT */}

          <h2 className="mb-4 mt-12 text-2xl font-semibold text-gray-900 dark:text-white">
            1. Information We Collect
          </h2>

          <p className="mb-4 leading-7">
            Depending on the features you use and the third-party services you
            connect, AdCampin may collect or process the following categories of
            information:
          </p>

          <ul className="mb-8 list-disc space-y-2 pl-6 leading-7">
            <li>Email address and account authentication information.</li>
            <li>Account profile and organization information.</li>
            <li>
              Business profile information, including business details,
              products, services and target audiences.
            </li>
            <li>
              Campaign information and content that you enter, upload or create
              through AdCampin.
            </li>
            <li>Usage data and interactions with platform features.</li>
            <li>Payment and subscription information.</li>
            <li>Device, browser and technical information.</li>
            <li>
              Information obtained from third-party services that you
              voluntarily connect to AdCampin.
            </li>
          </ul>

          {/* 2. GOOGLE ADS DATA */}

          <h2 className="mb-4 mt-12 text-2xl font-semibold text-gray-900 dark:text-white">
            2. Google Ads Data and Google API Access
          </h2>

          <p className="mb-4 leading-7">
            AdCampin allows users to voluntarily connect their Google Ads
            accounts through Google&apos;s OAuth authorization process. When you
            authorize this connection, AdCampin requests access to Google Ads
            data through the following Google Ads API scope:
          </p>

          <p className="mb-4 break-all rounded-xl bg-gray-100 p-4 font-mono text-sm text-gray-800 dark:bg-white/5 dark:text-gray-200">
            https://www.googleapis.com/auth/adwords
          </p>

          <p className="mb-4 leading-7">
            The Google Ads information accessed depends on the accounts you
            authorize, the permissions granted and the features you use. It may
            include the following categories:
          </p>

          <ul className="mb-6 list-disc space-y-2 pl-6 leading-7">
            <li>
              <strong>Account information:</strong> Google Ads customer IDs,
              account names, currency codes, time zones and account-related
              metadata.
            </li>
            <li>
              <strong>Campaign information:</strong> campaign identifiers,
              names, types, statuses, budgets, campaign settings and dates.
            </li>
            <li>
              <strong>Performance information:</strong> impressions, clicks,
              conversions, advertising costs, conversion values, click-through
              rates, average cost per click, cost per conversion, conversion
              rates and return on ad spend, where available.
            </li>
            <li>
              <strong>Google authorization information:</strong> the authorized
              Google account email address, granted permissions and
              connection-related information.
            </li>
          </ul>

          <h3 className="mb-3 mt-8 text-lg font-semibold text-gray-900 dark:text-white">
            Categories of Google Ads Data
          </h3>

          <p className="mb-4 leading-7">
            Google Ads information processed by AdCampin may include:
          </p>

          <ul className="mb-6 list-disc space-y-2 pl-6 leading-7">
            <li>
              <strong>Raw data:</strong> account identifiers, campaign details,
              individual performance metrics and other records retrieved from
              the authorized Google Ads account.
            </li>
            <li>
              <strong>Aggregated or anonymized data:</strong> summarized
              campaign performance metrics and statistical information derived
              from available advertising records.
            </li>
            <li>
              <strong>Derived data:</strong> calculated performance indicators,
              comparisons, ratios, campaign diagnostics and recommendations
              generated from authorized advertising data.
            </li>
          </ul>

          <h3 className="mb-3 mt-8 text-lg font-semibold text-gray-900 dark:text-white">
            How We Use Google Ads Data
          </h3>

          <p className="mb-4 leading-7">
            AdCampin processes Google Ads data only to provide, maintain and
            support the user-facing features requested by the connected user,
            including:
          </p>

          <ul className="mb-6 list-disc space-y-2 pl-6 leading-7">
            <li>Connecting and identifying authorized Google Ads accounts.</li>
            <li>
              Synchronizing account, campaign and advertising performance
              information.
            </li>
            <li>
              Displaying campaign information, analytics, dashboards and
              reports.
            </li>
            <li>
              Calculating advertising performance indicators and campaign
              comparisons.
            </li>
            <li>
              Supporting campaign management, diagnostics and optimization
              workflows.
            </li>
            <li>
              Generating campaign insights and recommendations when requested by
              the user.
            </li>
            <li>
              Maintaining the authorized connection and providing the requested
              integration features.
            </li>
          </ul>

          <h3 className="mb-3 mt-8 text-lg font-semibold text-gray-900 dark:text-white">
            AI Processing of Information
          </h3>

          <p className="mb-4 leading-7">
            AdCampin provides AI-powered features through which users may submit
            campaign prompts, business information, advertising content and
            other information for processing by external AI service providers.
          </p>

          <p className="mb-4 leading-7">
            Information that a user voluntarily includes in an AI prompt may be
            transmitted to the applicable AI provider to generate the requested
            response. Users should avoid including unnecessary personal
            information or confidential information in AI prompts.
          </p>

          <p className="mb-4 leading-7">
            Where Google Ads information is used as an input to an AI-powered
            feature, the processing must be limited to what is necessary to
            provide that specific user-requested feature. Such information must
            not be used for unrelated purposes, generalized AI or machine
            learning model training, or advertising purposes.
          </p>

          <p className="mb-4 leading-7">
            AdCampin does not sell Google Ads API data, use it to serve targeted
            or personalized advertising, or use it to determine creditworthiness
            or lending eligibility.
          </p>

          <p className="mb-8 leading-7">
            Our handling of Google user data is subject to the Google API
            Services User Data Policy, including its Limited Use requirements.
          </p>

          {/* 3. HOW WE USE INFORMATION */}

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
            <li>
              To provide AI-powered campaign recommendations based on
              information submitted to AI features.
            </li>
            <li>To support campaign creation and optimization workflows.</li>
            <li>To manage user accounts, organizations and subscriptions.</li>
            <li>To process payments and billing.</li>
            <li>To maintain platform security and prevent misuse.</li>
            <li>To improve platform functionality and reliability.</li>
            <li>To communicate important updates and service notifications.</li>
          </ul>

          {/* 4. THIRD-PARTY DATA SHARING */}

          <h2 className="mb-4 mt-12 text-2xl font-semibold text-gray-900 dark:text-white">
            4. Third-Party Services and Data Sharing
          </h2>

          <p className="mb-4 leading-7">
            AdCampin uses third-party service providers to operate its platform
            and deliver features requested by users. Depending on the feature
            being used, these providers may process information necessary to
            provide their services.
          </p>

          <ul className="mb-6 list-disc space-y-2 pl-6 leading-7">
            <li>
              <strong>Supabase:</strong> authentication, database infrastructure
              and storage of application information, including account and
              organization records, support and sales conversations, business
              profile information, and synchronized Google Ads account, campaign
              and performance records.
            </li>

            <li>
              <strong>OpenAI:</strong> processing content submitted to
              AdCampin&apos;s AI-powered features, including campaign planning and
              campaign-building inputs, relevant business profile and target
              audience information, campaign plans and configuration details,
              and messages submitted through the support and sales chat
              features.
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

          <h3 className="mb-3 mt-8 text-lg font-semibold text-gray-900 dark:text-white">
            Information Processed by OpenAI
          </h3>

          <p className="mb-4 leading-7">
            When users use AdCampin&apos;s AI features, information submitted for
            those features may be sent to OpenAI for processing. Depending on
            the feature, this may include:
          </p>

          <ul className="mb-6 list-disc space-y-2 pl-6 leading-7">
            <li>
              Business details, products and services, unique selling points,
              website or destination URLs, and other relevant business profile
              information.
            </li>

            <li>
              Campaign objectives, advertising budgets, campaign duration,
              target locations, audience preferences, and other campaign
              planning inputs.
            </li>

            <li>
              Campaign plans and campaign configuration information used during
              campaign-building workflows, which may include geographic
              targeting configuration.
            </li>

            <li>
              Messages submitted through the support chat, together with
              relevant previous messages in the same conversation and internal
              product information used to answer support questions.
            </li>

            <li>
              Messages submitted through the sales chat, relevant previous
              messages in the same conversation, and the visitor&apos;s name where
              provided.
            </li>
          </ul>

          <p className="mb-4 leading-7">
            Contact details such as email addresses and phone numbers collected
            through the sales chat are stored in AdCampin&apos;s application database
            and are not intentionally included as separate fields in the OpenAI
            request. Information that a visitor chooses to include directly in a
            chat message may, however, be processed as part of that message.
          </p>

          <p className="mb-4 leading-7">
            Based on the AI workflows reviewed, existing Google Ads customer IDs
            and historical Google Ads campaign performance metrics are not
            included in the reviewed OpenAI requests. Google Ads account,
            campaign and performance records are stored and processed through
            AdCampin&apos;s application infrastructure to provide the connected
            Google Ads features.
          </p>

          <p className="mb-4 leading-7">
            The OpenAI usage-monitoring function retrieves account-level API
            usage information for AdCampin&apos;s usage monitoring. It does not
            submit user messages, business profiles or Google Ads information as
            part of that usage check.
          </p>

          <h3 className="mb-3 mt-8 text-lg font-semibold text-gray-900 dark:text-white">
            OpenAI Data Retention and Processing
          </h3>

          <p className="mb-4 leading-7">
            AdCampin uses the OpenAI API to process information submitted to
            its AI-powered features. API data is not used by OpenAI to train
            or improve its models by default, unless the API organization
            explicitly opts in to data sharing.
          </p>

          <p className="mb-4 leading-7">
            AdCampin configures its Responses API requests with the store
            parameter set to false to prevent the API from saving response
            objects as application state for later retrieval. This setting
            does not disable OpenAI&apos;s separate abuse-monitoring processes.
          </p>

          <p className="mb-4 leading-7">
            Under OpenAI&apos;s standard API data retention practices, abuse
            monitoring logs may contain prompts, responses and related
            metadata and are retained for up to 30 days, unless a longer
            retention period is required by law or reasonably necessary to
            protect OpenAI&apos;s services or others from harm. Different
            retention arrangements, including Zero Data Retention or
            Modified Abuse Monitoring, require OpenAI approval. AdCampin
            does not claim to have either arrangement unless separately
            approved by OpenAI.
          </p>

          <p className="mb-4 leading-7">
            AdCampin has disabled optional API data-sharing settings for
            model improvement and evaluation or fine-tuning in its OpenAI
            organization settings.
          </p>

          <p className="mb-4 leading-7">
            We do not sell Google Ads API data or share it with third parties
            for their independent advertising purposes. Service providers
            process information as necessary to provide, maintain and secure the
            requested AdCampin functionality, subject to applicable
            requirements.
          </p>

          <p className="mb-8 leading-7">
            AdCampin does not use Google Ads API data to train generalized
            artificial intelligence or machine learning models. Our handling of
            Google user data remains subject to the Google API Services User
            Data Policy, including its Limited Use requirements.
          </p>

          {/* 5. DATA SECURITY */}

          <h2 className="mb-4 mt-12 text-2xl font-semibold text-gray-900 dark:text-white">
            5. Data Security
          </h2>

          <p className="mb-4 leading-7">
            We implement technical and organizational measures designed to
            protect personal information and Google user data against
            unauthorized access, disclosure, alteration and destruction.
          </p>

          <ul className="mb-6 list-disc space-y-2 pl-6 leading-7">
            <li>
              Google Ads OAuth credentials are stored on server-side
              infrastructure and are not exposed to the browser.
            </li>
            <li>
              Newly stored Google Ads refresh tokens are encrypted before
              storage using AES-256-GCM encryption.
            </li>
            <li>
              Access to application data and credentials is restricted through
              server-side application controls and applicable access
              permissions.
            </li>
            <li>
              HTTPS is used for secure communication with the public application
              and supported external services.
            </li>
          </ul>

          <p className="mb-4 leading-7">
            Certain older connection records may use a legacy storage format and
            are subject to migration to the current encrypted format.
          </p>

          <p className="mb-8 leading-7">
            We periodically review our security practices and safeguards.
            However, no method of internet transmission or electronic storage
            can be guaranteed to be completely secure.
          </p>

          {/* 6. DATA RETENTION */}

          <h2 className="mb-4 mt-12 text-2xl font-semibold text-gray-900 dark:text-white">
            6. Data Retention and Google Ads Disconnection
          </h2>

          <p className="mb-4 leading-7">
            We retain personal information and Google Ads data for as long as
            reasonably necessary to provide requested services, maintain account
            functionality, comply with legal obligations, resolve disputes and
            enforce agreements.
          </p>

          <h3 className="mb-3 mt-8 text-lg font-semibold text-gray-900 dark:text-white">
            Disconnecting Google Ads
          </h3>

          <p className="mb-4 leading-7">
            When a user disconnects Google Ads through AdCampin:
          </p>

          <ul className="mb-6 list-disc space-y-2 pl-6 leading-7">
            <li>The Google Ads connection is disabled within AdCampin.</li>
            <li>
              Stored Google Ads refresh-token credentials are cleared from the
              connection record.
            </li>
            <li>
              Associated Google Ads accounts are marked inactive to stop further
              synchronization.
            </li>
            <li>
              Previously imported account, campaign and performance history is
              retained.
            </li>
          </ul>

          <p className="mb-4 leading-7">
            Disconnecting Google Ads inside AdCampin does not automatically
            delete previously imported Google Ads information. Users who want
            their stored historical information removed must submit a separate
            data deletion request.
          </p>

          <h3 className="mb-3 mt-8 text-lg font-semibold text-gray-900 dark:text-white">
            Retention Period
          </h3>

          <p className="mb-8 leading-7">
            AdCampin does not currently apply a fixed automatic deletion period
            to imported Google Ads campaign and performance history. Such
            information is retained until it is deleted following a valid
            request or otherwise removed in accordance with applicable legal and
            operational requirements.
          </p>

          {/* 7. DATA DELETION */}

          <h2 className="mb-4 mt-12 text-2xl font-semibold text-gray-900 dark:text-white">
            7. Data Deletion Requests
          </h2>

          <p className="mb-4 leading-7">
            Users may request deletion of their personal information and Google
            Ads information stored by AdCampin by contacting:
          </p>

          <p className="mb-4 font-semibold text-gray-900 dark:text-white">
            privacy@adcampin.com
          </p>

          <p className="mb-4 leading-7">
            Please identify the AdCampin account and organization associated
            with the request and specify whether the request concerns Google Ads
            connection information, imported campaign and performance history,
            or other account information.
          </p>

          <p className="mb-4 leading-7">
            We may need to verify the identity and authority of the person
            submitting a request before processing it. Valid requests will be
            reviewed and processed in accordance with applicable legal
            requirements.
          </p>

          <p className="mb-4 leading-7">
            Certain information may be retained where necessary for legal
            compliance, security, accounting or dispute resolution.
          </p>

          <p className="mb-8 leading-7">
            Removing AdCampin&apos;s stored credentials through the disconnect
            feature does not necessarily revoke the authorization granted within
            your Google Account. You can separately review and manage
            third-party application access through your Google Account settings.
          </p>

          {/* 8. PRIVACY RIGHTS */}

          <h2 className="mb-4 mt-12 text-2xl font-semibold text-gray-900 dark:text-white">
            8. Your Privacy Rights
          </h2>

          <p className="mb-4 leading-7">
            Depending on your location and applicable privacy laws, you may have
            the right to:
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

          {/* 9. LEGAL BASIS */}

          <h2 className="mb-4 mt-12 text-2xl font-semibold text-gray-900 dark:text-white">
            9. Legal Basis for Processing
          </h2>

          <p className="mb-8 leading-7">
            Where applicable, including for users in the European Economic Area,
            we process personal information based on contractual necessity, user
            consent, compliance with legal obligations and legitimate interests
            such as maintaining service security, preventing misuse and
            improving platform reliability.
          </p>

          {/* 10. COOKIES */}

          <h2 className="mb-4 mt-12 text-2xl font-semibold text-gray-900 dark:text-white">
            10. Cookies and Tracking Technologies
          </h2>

          <p className="mb-8 leading-7">
            AdCampin may use cookies and similar technologies to maintain
            authentication sessions, remember preferences, support platform
            functionality, understand usage patterns and improve performance.
          </p>

          {/* 11. CHILDREN */}

          <h2 className="mb-4 mt-12 text-2xl font-semibold text-gray-900 dark:text-white">
            11. Children&apos;s Privacy
          </h2>

          <p className="mb-8 leading-7">
            AdCampin is not intended for individuals under the age of 13. We do
            not knowingly collect personal information from children. If we
            become aware that a child has provided personal information, we will
            take appropriate steps to address and remove such information.
          </p>

          {/* 12. POLICY CHANGES */}

          <h2 className="mb-4 mt-12 text-2xl font-semibold text-gray-900 dark:text-white">
            12. Changes to This Privacy Policy
          </h2>

          <p className="mb-8 leading-7">
            We may update this Privacy Policy periodically to reflect changes in
            our services, data practices or legal requirements. When changes are
            made, we will update the &quot;Last updated&quot; date at the top of this
            page. Where required, we will provide additional notice or request
            consent for material changes.
          </p>

          {/* 13. CONTACT */}

          <h2 className="mb-4 mt-12 text-2xl font-semibold text-gray-900 dark:text-white">
            13. Contact Us
          </h2>

          <p className="leading-7">
            If you have questions about this Privacy Policy, our handling of
            Google user data, or wish to exercise your privacy rights or request
            data deletion, please contact:
          </p>

          <p className="mt-4 font-semibold text-gray-900 dark:text-white">
            privacy@adcampin.com
          </p>
        </article>
      </main>
    </>
  );
}
