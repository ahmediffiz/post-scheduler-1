import { defineConfig } from "vitest/config";
import { resolve } from "path";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    env: {
      // src/db/index.ts throws at import time without this, which makes any
      // pure helper in a module that transitively imports the db untestable.
      // No connection is opened — the pool is lazy.
      DATABASE_URL: "postgresql://test:test@localhost:5432/test",
    },
  },
  resolve: {
    alias: { "@": resolve(__dirname, "./src") },
  },
  css: {
    // These are pure Node tests with no stylesheets. Without an inline
    // override Vite picks up postcss.config.mjs and pulls in Tailwind's
    // native lightningcss binary for no reason.
    postcss: { plugins: [] },
  },
});
