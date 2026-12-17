import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: "./wrangler.jsonc" },
      miniflare: {
        // The plugin loads secrets from a local .dev.vars when it exists, which would make a test
        // pass on one machine and fail in CI. The token is fixed here instead.
        bindings: { AUTH_TOKEN: "token-de-teste" },
      },
    }),
  ],
});
