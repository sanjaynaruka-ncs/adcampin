import type { Metadata } from "next";
import { headers } from "next/headers";
import { Geist, Geist_Mono } from "next/font/google";
import { getSupabaseServerClient } from "@/lib/supabase-server";
import Script from "next/script";
import "./globals.css";
import ConditionalFooter from "@/app/components/ConditionalFooter";
import { ThemeProvider } from "@/app/components/theme-provider";
import SalesChatWidget from "@/app/components/SalesChatWidget";
import SupportChatWidget from "@/app/components/SupportChatWidget";
import ScrollToTop from "@/app/components/ScrollToTop";

/**
 * ============================================================================
 * GLOBAL SEO + INDEXING CONFIG
 * ============================================================================
 */

const siteUrl = "https://www.adcampin.com";

/**
 * ============================================================================
 * GLOBAL METADATA
 * ============================================================================
 */

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),

  title: {
    default: "AdCampin — AI Ad Manager",
    template: "%s | AdCampin",
  },

  description:
    "AdCampin is an AI Ad Manager that helps analyze, optimize and manage advertising campaigns across major advertising platforms.",

  keywords: [
    "AI ad manager",
    "AI advertising platform",
    "Google Ads AI",
    "AI campaign optimization",
    "AI advertising management",
    "advertising automation",
    "AI marketing platform",
    "AdCampin",
  ],

  alternates: {},

  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },

  openGraph: {
    type: "website",
    url: siteUrl,
    siteName: "AdCampin",
    title: "AdCampin — AI Ad Manager",
    description:
      "Analyze, optimize and manage advertising campaigns with AI.",
    images: [
      {
        url: "/og-image.jpg",
        width: 1200,
        height: 630,
        type: "image/jpeg",
        alt: "AdCampin AI Advertising Platform",
      },
    ],
  },

  twitter: {
    card: "summary_large_image",
    title: "AdCampin — AI Ad Manager",
    description:
      "Analyze, optimize and manage advertising campaigns with AI.",
      images: ["/og-image.jpg"],
  },

  icons: {
    icon: "/favicon.png",
  },

  verification: {
    google: "rSxHxCVfV9lASsz4y6MeWov8SqtcBEpKP15SHjOC2co",
  },
};

/**
 * ============================================================================
 * FONTS
 * ============================================================================
 */

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

/**
 * ============================================================================
 * ROOT LAYOUT
 *
 * The root layout is shared by the complete application.
 *
 * Footer behavior:
 * - Public pages display the global website footer.
 * - Dashboard pages do not display the global website footer.
 *
 * The pathname is obtained from the request headers configured by the
 * application's proxy. This prevents the dashboard from inheriting the
 * marketing-site footer while keeping it visible on the home page and all
 * other public pages.
 * ============================================================================
 */

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const requestHeaders = await headers();
  const pathname = requestHeaders.get("x-next-pathname") ?? "";

  const supabase = await getSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const showSupportChat = pathname !== "/" || Boolean(user);

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta name="theme-color" content="#000000" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1"
        />
      </head>

      {/* Google Analytics */}
      <Script
        src="https://www.googletagmanager.com/gtag/js?id=G-2ZZQPM9XM9"
        strategy="afterInteractive"
      />

      <Script id="google-analytics" strategy="afterInteractive">
        {`
          window.dataLayer = window.dataLayer || [];

          function gtag() {
            dataLayer.push(arguments);
          }

          gtag('js', new Date());

          gtag('config', 'G-2ZZQPM9XM9', {
            page_path: window.location.pathname,
          });
        `}
      </Script>

      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-white text-gray-900 dark:bg-[#0b0f19] dark:text-white`}
      >
        <ThemeProvider>
          {children}

          {/* Global structured data */}
          <Script
            id="global-organization-schema"
            type="application/ld+json"
            strategy="afterInteractive"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify({
                "@context": "https://schema.org",
                "@type": "Organization",
                name: "AdCampin",
                url: siteUrl,
                logo: `${siteUrl}/favicon.png`,
                sameAs: [],
              }),
            }}
          />

          {/*
            Public-site footer.

            The footer is intentionally excluded from the dashboard so the
            dashboard remains a dedicated application interface.
          */}
          <ConditionalFooter />
          <SalesChatWidget />
          {showSupportChat && <SupportChatWidget />}
          <ScrollToTop />
        </ThemeProvider>
      </body>
    </html>
  );
}