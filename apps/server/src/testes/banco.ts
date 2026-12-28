import { env } from "cloudflare:test";

export async function limparBanco(): Promise<void> {
  await env.DB.batch([
    env.DB.prepare("DELETE FROM tasks"),
    env.DB.prepare("DELETE FROM projects"),
    env.DB.prepare("DELETE FROM areas"),
    env.DB.prepare("DELETE FROM registros"),
    env.DB.prepare("DELETE FROM registro_metas"),
    env.DB.prepare("DELETE FROM accounts"),
    env.DB.prepare("DELETE FROM categories"),
    env.DB.prepare("DELETE FROM transactions"),
    env.DB.prepare("DELETE FROM budgets"),
    env.DB.prepare("DELETE FROM recurring_transactions"),
    env.DB.prepare("DELETE FROM balance_adjustments"),
    env.DB.prepare("DELETE FROM bill_tasks"),
    env.DB.prepare("DELETE FROM shopping_items"),
    env.DB.prepare("DELETE FROM task_details"),
    env.DB.prepare("DELETE FROM day_plans"),
    env.DB.prepare("DELETE FROM career_worlds"),
    env.DB.prepare("DELETE FROM career_phases"),
    env.DB.prepare("DELETE FROM career_jobs"),
    env.DB.prepare("DELETE FROM career_requirements"),
    env.DB.prepare("DELETE FROM career_goals"),
    env.DB.prepare("DELETE FROM career_targets"),
    env.DB.prepare("DELETE FROM career_search"),
  ]);
}
