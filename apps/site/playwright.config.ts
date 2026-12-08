import { defineConfig } from "@playwright/test";

// THE HOME IN A REAL BROWSER, at a phone's width and a desktop's. Against the built site on this machine by default
// (`pnpm --filter site e2e` builds and serves it), or against any address in E2E_URL (the live site after a deploy).
const url = process.env.E2E_URL;
const PORT = 3416;

export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: url ?? `http://localhost:${PORT}`,
    // This Mac's resolver may miss the bare domain: E2E_RESOLVE maps it (e.g. "supacrm.ai 216.150.1.1").
    launchOptions: process.env.E2E_RESOLVE ? { args: [`--host-resolver-rules=MAP ${process.env.E2E_RESOLVE}`] } : {},
  },
  projects: [{ name: "chromium", use: { browserName: "chromium" } }],
  webServer: url ? undefined : { command: `pnpm build && pnpm next start --port ${PORT}`, port: PORT, timeout: 240_000, reuseExistingServer: !process.env.CI },
});
