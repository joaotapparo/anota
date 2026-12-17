declare global {
  namespace Cloudflare {
    interface Env {
      DB: D1Database;
      AUTH_TOKEN: string;
      TEST_MIGRATIONS: import("cloudflare:test").D1Migration[];
    }
  }
}

export {};
