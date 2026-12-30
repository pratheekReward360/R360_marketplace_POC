"use client";

import Script from "next/script";

function isEnabled() {
  const enabled = (process.env.NEXT_PUBLIC_GA_ENABLED || "").toLowerCase() === "true";
  const measurementId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;
  return Boolean(enabled && measurementId);
}

export default function GoogleAnalytics({ nonce }: { nonce?: string }) {
  if (!isEnabled()) return null;

  const measurementId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID!;

  return (
    <>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${measurementId}`}
        strategy="lazyOnload"
        nonce={nonce}
      />
      <Script id="ga4-init" strategy="lazyOnload" nonce={nonce}>
        {`
window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', '${measurementId}');
`}
      </Script>
    </>
  );
}
