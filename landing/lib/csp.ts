import { isDemoMode } from "@/lib/demoMode";

function originFromEnvUrl(url: string | undefined): string | null {
  if (!url) return null;
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
}

function unique(values: Array<string | null | undefined>): string[] {
  return [...new Set(values.filter((v): v is string => Boolean(v)))];
}

function parseCspSources(value: string | undefined): string[] {
  if (!value?.trim()) return [];
  return value
    .split(/[\s,]+/)
    .map((entry) => entry.trim())
    .filter(Boolean);
}

function sourcesFromEnv(envKey: string, defaults: string[]): string[] {
  const configured = parseCspSources(process.env[envKey]);
  return unique(configured.length > 0 ? configured : defaults);
}

const DEFAULT_SCRIPT_SRC = [
  "https://www.googletagmanager.com",
  "https://www.google-analytics.com",
  "https://checkout.razorpay.com",
  "https://cdn.razorpay.com",
  "https://cdn.rudderlabs.com",
  "https://s.go-mpulse.net",
  "https://*.go-mpulse.net",
];

const DEFAULT_STYLE_SRC = ["https://fonts.googleapis.com"];

const DEFAULT_FONT_SRC = ["https://fonts.gstatic.com"];

const DEFAULT_CONNECT_SRC = [
  "https://www.google-analytics.com",
  "https://analytics.google.com",
  "https://region1.google-analytics.com",
  "https://*.google-analytics.com",
  "https://*.analytics.google.com",
  "https://*.googletagmanager.com",
  "https://*.g.doubleclick.net",
  "https://stats.g.doubleclick.net",
  "https://checkout.razorpay.com",
  "https://api.razorpay.com",
  "https://lumberjack.razorpay.com",
  "https://lumberjack-cx.razorpay.com",
  "https://cdn.rudderlabs.com",
  "https://*.rudderlabs.com",
  "https://*.rudderstack.com",
  "https://s.go-mpulse.net",
  "https://*.go-mpulse.net",
  "https://*.akstat.io",
  "https://*.akamaihd.net",
  "https://*.reward360.in",
  "https://*.axis.bank.in",
  "https://*.axisbank.co.in",
  "https://*.axisbank.com",
];

const DEFAULT_FRAME_SRC = [
  "https://www.googletagmanager.com",
  "https://api.razorpay.com",
  "https://checkout.razorpay.com",
  "https://*.razorpay.com",
];

const DEFAULT_FORM_ACTION = [
  "https://*.axis.bank.in",
  "https://*.axisbank.co.in",
  "https://*.axisbank.com",
];

export function buildCspHeader(_nonce: string): string {
  const isDev = process.env.NODE_ENV === "development";

  const amsOrigin = originFromEnvUrl(process.env.NEXT_PUBLIC_AMS_DATA_PLANE_URL);
  const travelOrigin = originFromEnvUrl(process.env.NEXT_PUBLIC_TRAVEL_EDGE_URL);
  const siteOrigin = originFromEnvUrl(process.env.NEXT_PUBLIC_SITE_URL);
  const errorLogOrigin = originFromEnvUrl(process.env.NEXT_PUBLIC_ERROR_LOGGING_ENDPOINT);

  const scriptSrc = unique([
    "'self'",
    "'unsafe-inline'",
    ...sourcesFromEnv("CSP_SCRIPT_SRC", DEFAULT_SCRIPT_SRC),
    isDev ? "'unsafe-eval'" : null,
  ]);

  const styleSrc = unique([
    "'self'",
    "'unsafe-inline'",
    ...sourcesFromEnv("CSP_STYLE_SRC", DEFAULT_STYLE_SRC),
  ]);

  const imgSrc = unique([
    "'self'",
    "blob:",
    "data:",
    "https:",
    ...sourcesFromEnv("CSP_IMG_SRC", []),
  ]);

  const fontSrc = unique(["'self'", "data:", ...sourcesFromEnv("CSP_FONT_SRC", DEFAULT_FONT_SRC)]);

  const connectSrc = unique([
    "'self'",
    ...sourcesFromEnv("CSP_CONNECT_SRC", DEFAULT_CONNECT_SRC),
    amsOrigin,
    travelOrigin,
    siteOrigin,
    errorLogOrigin,
    isDev ? "ws:" : null,
    isDev ? "wss:" : null,
  ]);

  const frameSrc = unique(["'self'", ...sourcesFromEnv("CSP_FRAME_SRC", DEFAULT_FRAME_SRC)]);

  const formAction = unique([
    "'self'",
    ...sourcesFromEnv("CSP_FORM_ACTION", DEFAULT_FORM_ACTION),
    travelOrigin,
  ]);

  const workerSrc = unique(["'self'", "blob:", ...sourcesFromEnv("CSP_WORKER_SRC", [])]);

  const directives = [
    `default-src 'self'`,
    `script-src ${scriptSrc.join(" ")}`,
    `style-src ${styleSrc.join(" ")}`,
    `img-src ${imgSrc.join(" ")}`,
    `font-src ${fontSrc.join(" ")}`,
    `connect-src ${connectSrc.join(" ")}`,
    `frame-src ${frameSrc.join(" ")}`,
    `worker-src ${workerSrc.join(" ")}`,
    `form-action ${formAction.join(" ")}`,
    `base-uri 'self'`,
    `object-src 'none'`,
    `frame-ancestors 'none'`,
    // Without a back end this is a local demo over http; upgrading would break the network address.
    isDemoMode() ? null : `upgrade-insecure-requests`,
  ];

  return directives
    .filter(Boolean)
    .join("; ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

export function cspHeaderName(): string {
  const reportOnly = (process.env.CSP_REPORT_ONLY || "").toLowerCase() === "true";
  return reportOnly ? "Content-Security-Policy-Report-Only" : "Content-Security-Policy";
}
