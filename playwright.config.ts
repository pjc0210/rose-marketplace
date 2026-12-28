import { defineConfig, devices } from "@playwright/test";
import { loadEnvFile } from "node:process";

loadEnvFile(".env.local");

export default defineConfig({
  testDir: "./e2e",
  reporter: "list",
  use: { ...devices["Pixel 7"], baseURL: "http://localhost:3100" },
  // Tests the production build. `npm run test:e2e` builds it first.
  webServer: {
    command: "npx next start --port 3100",
    url: "http://localhost:3100/login",
  },
});
