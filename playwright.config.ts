import "dotenv/config";
import { defineConfig, devices } from "@playwright/test";
/** Places real orders in whatever database .env points to, so use a development database. */
export default defineConfig({
  testDir: "e2e", workers: 1, timeout: 60_000, retries: 0, reporter: "list",
  use: { baseURL: process.env.E2E_URL ?? "http://localhost:3000", trace: "retain-on-failure", screenshot: "only-on-failure" },
  projects: [{ name: "desktop", use: { ...devices["Desktop Chrome"] } }, { name: "phone", use: { ...devices["Pixel 7"] }, testMatch: /shop\.spec/ }],
  webServer: process.env.E2E_URL ? undefined : { command: "npm run start", url: "http://localhost:3000/robots.txt", reuseExistingServer: true, timeout: 60_000 },
});
