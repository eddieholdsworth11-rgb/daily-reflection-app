import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // Holds navigations and Saves made with no signal, and retries them when it returns.
    useOffline: true,
    serverActions: {
      // Room for a ten-minute recording (src/server/journal/speech.ts), within Vercel's 4.5 MB
      // limit on one request. Every other action sends far less.
      bodySizeLimit: "4.4mb",
    },
  },
  async headers() {
    return [
      {
        // The browser must always fetch the latest service worker.
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
        ],
      },
    ];
  },
};

export default nextConfig;
