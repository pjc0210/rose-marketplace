import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cache Components is left off on purpose: every page is private to the
  // signed-in user, so pages render per request and are never shared.
  // Room for five compressed photos. Vercel's own limit is 4.5 MB.
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
