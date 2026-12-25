import { defineConfig, devices } from "@playwright/test";

const PORTA = Number(process.env.ANOTA_E2E_PORTA ?? 8791);
const PRONTO = process.env.ANOTA_E2E_PRONTO !== undefined;
const TOKEN_E2E = "token-e2e";

const wrangler = "pnpm --filter @anota/server exec wrangler";
const banco = PORTA === 8791 ? ".e2e" : `.e2e/${PORTA}`;
const persistir = `--persist-to ../web/${banco}`;

export default defineConfig({
  testDir: "e2e",
  outputDir: `test-results/${PORTA}`,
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
      `rm -rf ${banco}`,
      ...(PRONTO ? [] : ["pnpm build"]),
      `${wrangler} d1 migrations apply anota --local ${persistir}`,
      `${wrangler} dev --local --port ${PORTA} --inspector-port ${PORTA + 1000} --var AUTH_TOKEN:${TOKEN_E2E} ${persistir}`,
    ].join(" && "),
    url: `http://127.0.0.1:${PORTA}/`,
    reuseExistingServer: false,
    timeout: 180_000,
    stdout: "ignore",
    stderr: "pipe",
  },
});
