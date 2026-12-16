import Navbar from "../components/navbar";

export default function ShippingPolicyPage() {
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
            Shipping Policy
          </h1>

          <p className="leading-7">
            AdCampin is a digital SaaS platform. No physical products are
            shipped.
          </p>

          {/* -------------------------------------------------------------- */}
          {/* 1. SERVICE DELIVERY                                             */}
          {/* -------------------------------------------------------------- */}

          <h2 className="pt-4 font-semibold text-gray-900 dark:text-white">
            1. Service Delivery
          </h2>

          <p className="leading-7">
            Upon successful payment, access to the purchased plan is granted
            instantly.
          </p>

          {/* -------------------------------------------------------------- */}
          {/* 2. DELIVERY METHOD                                               */}
          {/* -------------------------------------------------------------- */}

          <h2 className="pt-4 font-semibold text-gray-900 dark:text-white">
            2. Delivery Method
          </h2>

          <p className="leading-7">
            All services are delivered electronically via the user dashboard.
          </p>

          {/* -------------------------------------------------------------- */}
          {/* 3. DELAYS                                                       */}
          {/* -------------------------------------------------------------- */}

          <h2 className="pt-4 font-semibold text-gray-900 dark:text-white">
            3. Delays
          </h2>

          <p className="leading-7">
            In rare cases of technical issues, access may be delayed. Our team
            will resolve such issues promptly.
          </p>

          {/* -------------------------------------------------------------- */}
          {/* 4. CONTACT                                                      */}
          {/* -------------------------------------------------------------- */}

          <h2 className="pt-4 font-semibold text-gray-900 dark:text-white">
            4. Contact
          </h2>

          <p className="leading-7">
            For any delivery-related concerns, contact{" "}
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