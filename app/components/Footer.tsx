import Link from "next/link";
export default function Footer() {
  return (
    <footer className="border-t border-gray-200 bg-gray-50 py-16 text-gray-700 dark:border-gray-800 dark:bg-[#0b0f19] dark:text-gray-300">
      <div className="mx-auto max-w-6xl px-6">
        <div className="grid gap-10 md:grid-cols-5">

          {/* Logo / About */}
          <div>
            <h3 className="mb-4 text-xl font-bold text-gray-900 dark:text-white">
              AdCampin
            </h3>

            <p className="text-gray-600 dark:text-gray-400">
              AI-powered advertising management that helps businesses
              analyze campaigns, find optimization opportunities, and take
              smarter actions.
            </p>
          </div>

          {/* Product */}
          <div>
            <h4 className="mb-4 font-semibold text-gray-900 dark:text-white">
              Product
            </h4>

            <ul className="space-y-2">
              <li>
                <a
                  href="/pricing"
                  className="transition hover:text-blue-600 dark:hover:text-blue-400"
                >
                  Pricing
                </a>
              </li>

              <li>
                <a
                  href="/login"
                  className="transition hover:text-blue-600 dark:hover:text-blue-400"
                >
                  Login
                </a>
              </li>

              <li>
                <a
                  href="/signup"
                  className="transition hover:text-blue-600 dark:hover:text-blue-400"
                >
                  Get Started
                </a>
              </li>
            </ul>
          </div>

          {/* Company */}
          <div>
            <h4 className="mb-4 font-semibold text-gray-900 dark:text-white">
              Company
            </h4>
            <ul className="space-y-2">
              <li>
                <a
                  href="/about"
                  className="transition hover:text-blue-600 dark:hover:text-blue-400"
                >
                  About
                </a>
              </li>
              <li>
                <a
                  href="/contact"
                  className="transition hover:text-blue-600 dark:hover:text-blue-400"
                >
                  Contact
                </a>
              </li>
              <li>
                <a
                  href="/affiliates/"
                  className="transition hover:text-blue-600 dark:hover:text-blue-400"
                >
                  Affiliates
                </a>
              </li>

              <li>
                <Link
                  href="/blogs/"
                  className="transition hover:text-blue-600 dark:hover:text-blue-400"
                >
                  Blogs
                </Link>
              </li>
            </ul>
          </div>

          {/* Legal */}
          <div>
            <h4 className="mb-4 font-semibold text-gray-900 dark:text-white">
              Legal
            </h4>

            <ul className="space-y-2">
              <li>
                <a
                  href="/privacy"
                  className="transition hover:text-blue-600 dark:hover:text-blue-400"
                >
                  Privacy Policy
                </a>
              </li>

              <li>
                <a
                  href="/terms"
                  className="transition hover:text-blue-600 dark:hover:text-blue-400"
                >
                  Terms of Service
                </a>
              </li>

              <li>
                <a
                  href="/refund-policy"
                  className="transition hover:text-blue-600 dark:hover:text-blue-400"
                >
                  Refund Policy
                </a>
              </li>

              <li>
                <a
                  href="/shipping-policy"
                  className="transition hover:text-blue-600 dark:hover:text-blue-400"
                >
                  Shipping Policy
                </a>
              </li>
            </ul>
          </div>

          {/* Social */}
          <div>
            <h4 className="mb-4 font-semibold text-gray-900 dark:text-white">
              Social
            </h4>

            <ul className="space-y-2">
              <li>
                <a
                  href="https://www.youtube.com/@AdCampIn"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="transition hover:text-blue-600 dark:hover:text-blue-400"
                >
                  YouTube
                </a>
              </li>

              <li>
                <a
                  href="https://instagram.com/adcamp.india"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="transition hover:text-blue-600 dark:hover:text-blue-400"
                >
                  Instagram
                </a>
              </li>

              <li>
                <a
                  href="https://www.linkedin.com/company/107494017/admin/dashboard/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="transition hover:text-blue-600 dark:hover:text-blue-400"
                >
                  LinkedIn
                </a>
              </li>

              <li>
                <a
                  href="https://www.facebook.com/adcampin"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="transition hover:text-blue-600 dark:hover:text-blue-400"
                >
                  Facebook
                </a>
              </li>

              <li>
                <a
                  href="https://x.com/AdCampIn"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="transition hover:text-blue-600 dark:hover:text-blue-400"
                >
                  X (Twitter)
                </a>
              </li>

              <li>
                <a
                  href="https://in.pinterest.com/adcampin/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="transition hover:text-blue-600 dark:hover:text-blue-400"
                >
                  Pinterest
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 border-t border-gray-200 pt-8 text-center text-sm text-gray-500 dark:border-gray-800 dark:text-gray-500">
          © {new Date().getFullYear()} AdCampin. All rights reserved.
        </div>
      </div>
    </footer>
  );
}