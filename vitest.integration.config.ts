import path from "node:path"
import { defineConfig } from "vitest/config"
import { TEST_DATABASE_URL } from "./tests/integration/test-env"

export default defineConfig({
  resolve: {
    alias: {
      "~": path.resolve(__dirname, "app"),
    },
  },
  test: {
    environment: "node",
    include: ["app/**/*.int.test.ts"],
    globalSetup: ["tests/integration/global-setup.ts"],
    env: {
      DATABASE_URL: TEST_DATABASE_URL,
      SESSION_SECRET: "test-session-secret",
      APP_PASSWORD: "test-password",
    },
    // Concurrent createOrder tests exercise real transactions in parallel.
    pool: "threads",
  },
})
