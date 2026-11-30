import path from "node:path";
import { defineConfig } from "vitest/config";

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
  },
});
