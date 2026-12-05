import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    // PGlite cold start is ~2s locally and can exceed Vitest's 5s default in CI.
    testTimeout: 15_000,
    include: [
      "src/packages/**/tests/**/*.test.ts",
      "src/lib/**/*.test.ts",
      "src/components/tests/**/*.test.tsx",
    ],
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
