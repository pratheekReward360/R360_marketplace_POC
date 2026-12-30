import type { Metadata } from "next";
import { Lato } from "next/font/google";
import { headers } from "next/headers";
import "./globals.css";
import "./fonts.css";
import ThemeProviderWrapper from "@/components/ThemeProviderWrapper";
import PageViewTracker from "@/components/analytics/PageViewTracker";
import GoogleAnalytics from "@/components/analytics/GoogleAnalytics";
import {
  GoogleTagManagerNoscript,
  GoogleTagManagerScript,
} from "@/components/analytics/GoogleTagManager";
import commonEn from "@/config/locales/en/common.json";
import { properPath } from "@/lib/pathUtils";
import { Suspense } from "react";
import { AppRouterCacheProvider } from "@mui/material-nextjs/v15-appRouter";

const lato = Lato({
  variable: "--font-lato",
  subsets: ["latin"],
  weight: ["100", "300", "400", "700", "900"],
});

// Get base URL from environment or use default
const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://edgerewards.axisbank.co.in";
const siteUrl = baseUrl.startsWith("http") ? baseUrl : `https://${baseUrl}`;

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: commonEn.metadata.title,
    template: commonEn.metadata.titleTemplate || "%s | Axis Edge Rewards",
  },
  description: commonEn.metadata.description,
  keywords: commonEn.metadata.keywords?.split(", ") || [],
  authors: [{ name: commonEn.metadata.author || "Axis Bank" }],
  creator: "Axis Bank",
  publisher: "Axis Bank",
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
    locale: "en_US",
    alternateLocale: ["hi_IN"],
    url: siteUrl,
    siteName: commonEn.metadata.siteName || "Axis Edge Rewards",
    title: commonEn.metadata.title,
    description: commonEn.metadata.description,
    images: [
      {
        url: `${siteUrl}${properPath("/assets/edgeReward.svg")}`,
        width: 1200,
        height: 630,
        alt: "Axis Edge Rewards",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: commonEn.metadata.title,
    description: commonEn.metadata.description,
    images: [`${siteUrl}${properPath("/assets/edgeReward.svg")}`],
    creator: "@axisbank",
    site: "@axisbank",
  },
  alternates: {},
  category: "E-commerce",
  classification: "Rewards & Loyalty",
  other: {
    "apple-mobile-web-app-capable": "yes",
    "apple-mobile-web-app-status-bar-style": "default",
    "apple-mobile-web-app-title": "Axis Edge Rewards",
    "mobile-web-app-capable": "yes",
    "theme-color": "#A11450",
    "format-detection": "telephone=no",
  },
  icons: {
    icon: properPath("/favicon.ico"),
    shortcut: properPath("/favicon.ico"),
    apple: properPath("/favicon.ico"),
  },
  manifest: properPath("/manifest.json"),
  verification: {
    // google: "your-google-verification-code",
    // yandex: "your-yandex-verification-code",
    // yahoo: "your-yahoo-verification-code",
  },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;

  return (
    <html lang="en">
      <head>
        <GoogleTagManagerScript nonce={nonce} />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1.0, maximum-scale=5.0, user-scalable=yes, viewport-fit=cover"
        />
        <meta name="color-scheme" content="light" />
        <meta name="theme-color" content="#A11450" />
        <meta name="msapplication-TileColor" content="#A11450" />
        <meta name="msapplication-config" content="/browserconfig.xml" />
        <meta name="application-name" content="Axis Edge Rewards" />
        <meta httpEquiv="x-ua-compatible" content="IE=edge" />
        <link rel="icon" type="image/png" sizes="32x32" href={properPath("/favicon.ico")} />
        <link rel="icon" type="image/png" sizes="16x16" href={properPath("/favicon.ico")} />
        <link rel="mask-icon" href={properPath("/assets/edgeReward.svg")} color="#A11450" />
        <GoogleAnalytics nonce={nonce} />
      </head>
      <body className={`${lato.variable} antialiased flex flex-col min-h-screen`}>
        <GoogleTagManagerNoscript />
        <AppRouterCacheProvider options={nonce ? { nonce } : undefined}>
          <Suspense>
            <ThemeProviderWrapper>
              <PageViewTracker />
              {children}
            </ThemeProviderWrapper>
          </Suspense>
        </AppRouterCacheProvider>
      </body>
    </html>
  );
}
