import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // README uses 127.0.0.1; Next 16 blocks cross-site dev origins by default.
  allowedDevOrigins: ["127.0.0.1"],
  serverExternalPackages: ["@electric-sql/pglite"],
  cacheComponents: true,
  partialPrefetching: true,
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
