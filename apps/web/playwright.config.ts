import { defineConfig, devices } from "@playwright/test";

const PORTA = 8791;
const TOKEN_E2E = "token-e2e";

const wrangler = "pnpm --filter @anota/server exec wrangler";
const persistir = "--persist-to ../web/.e2e";

export default defineConfig({
  testDir: "e2e",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI === undefined ? 0 : 1,
  reporter: process.env.CI === undefined ? "list" : [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: `http://127.0.0.1:${PORTA}`,
    timezoneId: "America/Sao_Paulo",
    locale: "pt-BR",
    reducedMotion: "reduce",
    viewport: { width: 1440, height: 900 },
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 }, ...(process.env.CI === undefined ? { channel: "chrome" } : {}) } }],
  webServer: {
    command: [
      "rm -rf .e2e",
      "pnpm build",
      `${wrangler} d1 migrations apply anota --local ${persistir}`,
      `${wrangler} dev --local --port ${PORTA} --var AUTH_TOKEN:${TOKEN_E2E} ${persistir}`,
    ].join(" && "),
    url: `http://127.0.0.1:${PORTA}/`,
    reuseExistingServer: false,
    timeout: 180_000,
    stdout: "ignore",
    stderr: "pipe",
  },
});
