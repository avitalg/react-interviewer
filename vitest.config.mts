import path from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const alias = { "@": path.resolve(import.meta.dirname, "src") };
// Off by default in the app; on here so the account gate stays covered.
const accountGate = { NEXT_PUBLIC_HARD_REQUIRES_ACCOUNT: "true" };

export default defineConfig({
  test: {
    testTimeout: 30_000,
    projects: [
      {
        resolve: { alias },
        test: {
          name: "unit",
          environment: "node",
          include: ["tests/**/*.test.ts"],
          env: accountGate,
        },
      },
      {
        plugins: [react()],
        resolve: { alias },
        test: {
          name: "components",
          environment: "jsdom",
          include: ["tests/components/**/*.test.tsx"],
          setupFiles: ["tests/setup/components.ts"],
          // Vitest keeps an inherited NODE_ENV=production (as on Vercel), which loads React's production
          // build and removes React.act. Component tests always need the development build.
          env: { NODE_ENV: "test", ...accountGate },
          css: false,
        },
      },
    ],
  },
});
