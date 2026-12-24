import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Vitest runs only the legal fee calculator's tests (npm run test:fee-calculator).
// Every other test in the repository uses node:test, so keep `include` narrow.
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  // postcss.config.mjs is for the site build; these tests load no styles.
  css: { postcss: { plugins: [] } },
  test: {
    include: ["src/lib/fee-calculator/**/*.test.ts", "src/components/fee-calculator/**/*.test.tsx"],
    environment: "node",
  },
});
