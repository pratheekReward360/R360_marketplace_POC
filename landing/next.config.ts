import type { NextConfig } from "next";

// EdgeStore and Edge Rewards 3.0 are separate apps. They are served on this site under these paths.
const EDGE_STORE_ORIGIN = process.env.EDGE_STORE_ORIGIN || "http://localhost:3201";
const EDGE_REWARDS_3_ORIGIN = process.env.EDGE_REWARDS_3_ORIGIN || "http://localhost:3202";

const nextConfig: NextConfig = {
  basePath: process.env.NEXT_PUBLIC_BASE_PATH || "",
  output: "standalone",
  // This app stands alone inside the POC folder; do not look for a workspace above it.
  turbopack: { root: __dirname },
  // Disable problematic caching that causes build issues
  experimental: {
    // Ensure consistent builds
    optimizePackageImports: [
      "@mui/material",
      "@mui/system",
      "@radix-ui/react-dialog",
      "@remixicon/react",
      "lucide-react",
    ],
  },
  // Clear cache on build issues
  onDemandEntries: {
    // Period (in ms) where the server will keep pages in the buffer
    maxInactiveAge: 25 * 1000,
    // Number of pages that should be kept simultaneously without being disposed
    pagesBufferLength: 2,
  },
  images: {
    unoptimized: true, // there's issue with proxy in uat and prod servers, so we need to disable image optimization
    remotePatterns: [
      { protocol: "https", hostname: "d2t4zwtead1tg4.cloudfront.net" },
      { protocol: "https", hostname: "d2hx8jjky1f7ly.cloudfront.net" },
      { protocol: "https", hostname: "d2ng6fe1xcwb5e.cloudfront.net" },
    ],
  },
  allowedDevOrigins: ["local-origin.dev", "*.local-origin.dev"],
  async rewrites() {
    return {
      beforeFiles: [
        { source: "/EdgeStore", destination: `${EDGE_STORE_ORIGIN}/EdgeStore` },
        { source: "/EdgeStore/:path*", destination: `${EDGE_STORE_ORIGIN}/EdgeStore/:path*` },
        { source: "/EdgeRewards3.0", destination: `${EDGE_REWARDS_3_ORIGIN}/EdgeRewards3.0` },
        {
          source: "/EdgeRewards3.0/:path*",
          destination: `${EDGE_REWARDS_3_ORIGIN}/EdgeRewards3.0/:path*`,
        },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
  async redirects() {
    return [
      {
        source: "/store/store",
        destination: "/store",
        permanent: true,
      },
      {
        source: "/store/vouchers",
        destination: "/vouchers",
        permanent: true,
      },
      {
        source: "/hi/:path*",
        destination: "/:path*",
        permanent: true,
      },
      {
        source: "/en/:path*",
        destination: "/:path*",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
