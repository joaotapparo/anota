import { env } from "cloudflare:test";

export async function limparBanco(): Promise<void> {
  await env.DB.batch([
    env.DB.prepare("DELETE FROM tasks"),
    env.DB.prepare("DELETE FROM projects"),
    env.DB.prepare("DELETE FROM areas"),
  ]);
}
