import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Minimal image for Docker / NixOS (see Dockerfile + output docs).
  output: "standalone",
  // README uses 127.0.0.1; Next 16 blocks cross-site dev origins by default.
  allowedDevOrigins: ["127.0.0.1"],
  serverExternalPackages: ["@electric-sql/pglite", "pg"],
  // PGlite ships WASM + FS helpers that NFT can miss for /api/lists.
  outputFileTracingIncludes: {
    "/": [
      "./node_modules/@electric-sql/pglite/**/*",
      "./migrations/**/*",
    ],
    "/api/events": [
      "./node_modules/@electric-sql/pglite/**/*",
      "./migrations/**/*",
    ],
    "/api/scan": [
      "./node_modules/@electric-sql/pglite/**/*",
      "./migrations/**/*",
    ],
    "/api/lists/**": [
      "./node_modules/@electric-sql/pglite/**/*",
      "./migrations/**/*",
    ],
    "/api/save-counts": [
      "./node_modules/@electric-sql/pglite/**/*",
      "./migrations/**/*",
    ],
    "/api/invites/**": [
      "./node_modules/@electric-sql/pglite/**/*",
      "./migrations/**/*",
    ],
    "/api/handles": [
      "./node_modules/@electric-sql/pglite/**/*",
      "./migrations/**/*",
    ],
    "/api/venue-suggestions/**": [
      "./node_modules/@electric-sql/pglite/**/*",
      "./migrations/**/*",
    ],
    "/api/health": ["./migrations/**/*"],
    "/og": [
      "./src/app/og-fonts/**/*",
      "./node_modules/next/dist/compiled/@vercel/og/**/*",
    ],
    "/e/[id]": [
      "./node_modules/@electric-sql/pglite/**/*",
      "./migrations/**/*",
    ],
    "/e/[id]/opengraph-image": [
      "./node_modules/@electric-sql/pglite/**/*",
      "./migrations/**/*",
      "./src/app/og-fonts/**/*",
      "./node_modules/next/dist/compiled/@vercel/og/**/*",
      "./node_modules/sharp/**/*",
    ],
  },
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
