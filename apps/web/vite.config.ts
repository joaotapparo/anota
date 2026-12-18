import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: { outDir: "../server/public", emptyOutDir: true },
  server: { proxy: { "/v1": "http://localhost:8787" } },
  test: { include: ["src/**/*.test.ts"] },
});
