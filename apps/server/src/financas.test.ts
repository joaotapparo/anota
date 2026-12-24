import { uuidv7 } from "@anota/shared";
import { env } from "cloudflare:test";
import { Hono } from "hono";
import { beforeEach, describe, expect, it } from "vitest";
import { autenticar } from "./auth";
import { gerarRecorrentes, rotasFinancas } from "./financas";
import type { Env } from "./http";
import { rotasSync } from "./sync";
import { limparBanco } from "./testes/banco";

const app = new Hono<Env>().use("*", autenticar).route("/v1/financas", rotasFinancas).route("/v1/sync", rotasSync);

type Json = Record<string, unknown>;

async function chamada(caminho: string, metodo = "GET", corpo?: unknown): Promise<Response> {
  return app.request(caminho, { method: metodo, headers: { Authorization: "Bearer token-de-teste" }, ...(corpo === undefined ? {} : { body: JSON.stringify(corpo) }) }, env);
}

async function json<T = Json>(resposta: Response): Promise<T> {
  return (await resposta.json()) as T;
}

async function criar(caminho: string, corpo: Json): Promise<Json> {
  const resposta = await chamada(caminho, "POST", { id: uuidv7(), ...corpo });
  expect(resposta.status).toBe(201);
  return json(resposta);
}

async function base(): Promise<{ normal: string; vale: string; mercado: string; lazer: string }> {
  const normal = String((await criar("/v1/financas/contas", { name: "Conta" })).id);
  const vale = String((await criar("/v1/financas/contas", { name: "Vale", sort: 1 })).id);
  const mercado = String((await criar("/v1/financas/categorias", { name: "Mercado", icon: "cart", color: "#22aa55" })).id);
  const lazer = String((await criar("/v1/financas/categorias", { name: "Lazer" })).id);
  return { normal, vale, mercado, lazer };
}

async function resumo(mes = "2026-12"): Promise<Json & { contas: { id: string; saldo_cents: number }[]; metas: { category_id: string; gasto_cents: number }[] }> {
  const resposta = await chamada(`/v1/financas/resumo?mes=${mes}`);
  expect(resposta.status).toBe(200);
  return json(resposta);
}

beforeEach(limparBanco);

describe("lançamentos", () => {
  it("cria, lista por mês, edita e exclui", async () => {
    const { normal, mercado } = await base();
    const l = await criar("/v1/financas/lancamentos", { account_id: normal, category_id: mercado, kind: "expense", amount_cents: 4590, description: "feira", day: "2026-12-20" });
    expect(l).toMatchObject({ source: "manual", recurring_id: null, notes: "", reimbursable_by: null });
    await criar("/v1/financas/lancamentos", { account_id: normal, kind: "income", amount_cents: 100000, description: "salário", day: "2026-11-30" });

    const dezembro = await json<{ transactions: Json[] }>(await chamada("/v1/financas/lancamentos?mes=2026-12"));
    expect(dezembro.transactions.map((t) => t.description)).toEqual(["feira"]);

    const editado = await chamada(`/v1/financas/lancamentos/${String(l.id)}`, "PATCH", { amount_cents: 5000 });
    expect(await json(editado)).toMatchObject({ amount_cents: 5000, description: "feira" });

    expect((await chamada(`/v1/financas/lancamentos/${String(l.id)}`, "DELETE")).status).toBe(204);
    expect((await json<{ transactions: Json[] }>(await chamada("/v1/financas/lancamentos?mes=2026-12"))).transactions).toEqual([]);
  });

  it("recusa id repetido, conta inexistente e valor fracionado", async () => {
    const { normal } = await base();
    const id = uuidv7();
    const corpo = { id, account_id: normal, kind: "expense", amount_cents: 100, description: "x", day: "2026-12-20" };
    expect((await chamada("/v1/financas/lancamentos", "POST", corpo)).status).toBe(201);
    expect((await chamada("/v1/financas/lancamentos", "POST", corpo)).status).toBe(409);
    const semConta = await chamada("/v1/financas/lancamentos", "POST", { ...corpo, id: uuidv7(), account_id: uuidv7() });
    expect(semConta.status).toBe(400);
    expect(await json(semConta)).toEqual({ erro: "referencia_invalida", detalhes: { campo: "account_id" } });
    expect((await chamada("/v1/financas/lancamentos", "POST", { ...corpo, id: uuidv7(), amount_cents: 1.5 })).status).toBe(400);
  });
});

describe("resumo", () => {
  it("saldo por conta conta receitas, despesas, reembolsos devolvidos e ajustes", async () => {
    const { normal, vale, mercado } = await base();
    const lancar = (corpo: Json): Promise<Json> => criar("/v1/financas/lancamentos", { day: "2026-12-10", description: "x", ...corpo });
    await lancar({ account_id: normal, kind: "income", amount_cents: 500000 });
    await lancar({ account_id: normal, kind: "expense", amount_cents: 20000, category_id: mercado });
    await lancar({ account_id: normal, kind: "expense", amount_cents: 7000, reimbursable_by: "terceiro" });
    await lancar({ account_id: normal, kind: "expense", amount_cents: 3000, reimbursable_by: "terceiro", reimbursed_on: "2026-12-15" });
    await lancar({ account_id: vale, kind: "income", amount_cents: 80000 });
    await lancar({ account_id: vale, kind: "expense", amount_cents: 15000, category_id: mercado });
    await criar("/v1/financas/ajustes", { account_id: vale, day: "2026-12-11", amount_cents: -500 });

    const r = await resumo();
    expect(r.contas.find((c) => c.id === normal)?.saldo_cents).toBe(500000 - 20000 - 7000);
    expect(r.contas.find((c) => c.id === vale)?.saldo_cents).toBe(80000 - 15000 - 500);
    expect(r).toMatchObject({ entradas_cents: 580000, saidas_cents: 35000, a_receber_cents: 7000 });
    expect(r.categorias).toEqual([{ category_id: mercado, gasto_cents: 35000 }]);
  });

  it("metas mostram o gasto do mês sem as reembolsáveis, e o put reaproveita a meta excluída", async () => {
    const { normal, mercado, lazer } = await base();
    await criar("/v1/financas/lancamentos", { account_id: normal, category_id: mercado, kind: "expense", amount_cents: 12000, description: "a", day: "2026-12-02" });
    await criar("/v1/financas/lancamentos", { account_id: normal, category_id: mercado, kind: "expense", amount_cents: 9999, description: "b", day: "2026-12-03", reimbursable_by: "terceiro" });
    await criar("/v1/financas/lancamentos", { account_id: normal, category_id: mercado, kind: "expense", amount_cents: 5000, description: "c", day: "2026-11-03" });

    const criada = await chamada(`/v1/financas/metas/${mercado}`, "PUT", { monthly_limit_cents: 60000 });
    expect(criada.status).toBe(201);
    const id = (await json(criada)).id;
    expect((await resumo()).metas).toMatchObject([{ category_id: mercado, monthly_limit_cents: 60000, gasto_cents: 12000 }]);

    expect((await chamada(`/v1/financas/metas/${mercado}`, "DELETE")).status).toBe(204);
    expect((await resumo()).metas).toEqual([]);
    const recriada = await chamada(`/v1/financas/metas/${mercado}`, "PUT", { monthly_limit_cents: 70000 });
    expect(recriada.status).toBe(200);
    expect(await json(recriada)).toMatchObject({ id, monthly_limit_cents: 70000, deleted_at: null });
    expect((await chamada(`/v1/financas/metas/${uuidv7()}`, "PUT", { monthly_limit_cents: 1 })).status).toBe(400);
    expect((await chamada(`/v1/financas/metas/${lazer}`, "PUT", { monthly_limit_cents: 0 })).status).toBe(400);
  });

  it("conciliar grava a diferença entre o saldo real e o calculado", async () => {
    const { normal } = await base();
    await criar("/v1/financas/lancamentos", { account_id: normal, kind: "income", amount_cents: 10000, description: "x", day: "2026-12-01" });
    const ajuste = await criar("/v1/financas/conciliar", { account_id: normal, day: "2026-12-24", real_balance_cents: 9250, note: "banco" });
    expect(ajuste).toMatchObject({ amount_cents: -750, note: "banco" });
    expect((await resumo()).contas.find((c) => c.id === normal)?.saldo_cents).toBe(9250);
  });
});

describe("recorrentes", () => {
  it("geram um lançamento por período, uma vez só, mesmo depois de excluído", async () => {
    const { normal, lazer } = await base();
    const regra = await criar("/v1/financas/recorrentes", { account_id: normal, category_id: lazer, kind: "expense", amount_cents: 3990, description: "streaming", day_of_month: 5, start_day: "2026-01-01" });
    expect(await gerarRecorrentes(env.DB, "2026-12-04")).toBe(0);
    expect(await gerarRecorrentes(env.DB, "2026-12-05")).toBe(1);
    expect(await gerarRecorrentes(env.DB, "2026-12-24")).toBe(0);

    const { transactions } = await json<{ transactions: Json[] }>(await chamada("/v1/financas/lancamentos?mes=2026-12"));
    expect(transactions).toMatchObject([{ day: "2026-12-05", amount_cents: 3990, source: "recurring", recurring_id: regra.id, recurring_period: "2026-12", category_id: lazer }]);

    expect((await chamada(`/v1/financas/lancamentos/${String(transactions[0]?.id)}`, "DELETE")).status).toBe(204);
    expect(await gerarRecorrentes(env.DB, "2026-12-24")).toBe(0);
    expect(await gerarRecorrentes(env.DB, "2027-01-05")).toBe(1);
  });

  it("regra inativa não gera e trocar para semanal sem dia é recusado", async () => {
    const { normal } = await base();
    const regra = await criar("/v1/financas/recorrentes", { account_id: normal, kind: "expense", amount_cents: 100, description: "x", day_of_month: 1, start_day: "2026-01-01", active: false });
    expect(await gerarRecorrentes(env.DB, "2026-12-24")).toBe(0);
    const ruim = await chamada(`/v1/financas/recorrentes/${String(regra.id)}`, "PATCH", { frequency: "weekly" });
    expect(ruim.status).toBe(400);
    const boa = await chamada(`/v1/financas/recorrentes/${String(regra.id)}`, "PATCH", { frequency: "weekly", day_of_week: 4, active: true });
    expect(boa.status).toBe(200);
    expect(await gerarRecorrentes(env.DB, "2026-12-24")).toBe(1);
  });

  it("o resumo gera as recorrentes vencidas", async () => {
    const { normal } = await base();
    await criar("/v1/financas/recorrentes", { account_id: normal, kind: "income", amount_cents: 100, description: "x", day_of_month: 1, start_day: "2020-01-01" });
    const resposta = await chamada("/v1/financas/resumo");
    expect((await json(resposta)).gerados).toBe(1);
  });
});

describe("sync", () => {
  it("o pull traz as tabelas de finanças e o push grava, com meta mesclada por categoria", async () => {
    const { normal, mercado } = await base();
    await chamada(`/v1/financas/metas/${mercado}`, "PUT", { monthly_limit_cents: 1000 });
    const pull = await json<Record<string, Json[]>>(await chamada("/v1/sync"));
    expect(pull.accounts?.map((c) => c.name)).toEqual(["Conta", "Vale"]);
    expect(pull.accounts?.[0]?.archived).toBe(false);
    expect(pull.budgets).toHaveLength(1);

    const agora = new Date(Date.now() + 1000).toISOString();
    const lancamento = { id: uuidv7(), account_id: normal, category_id: null, kind: "expense", amount_cents: 250, description: "café", notes: "", day: "2026-12-24", source: "manual", recurring_id: null, recurring_period: null, reimbursable_by: null, reimbursed_on: null, card_statement: null, created_at: agora, updated_at: agora, deleted_at: null };
    const outraMeta = { id: uuidv7(), category_id: mercado, monthly_limit_cents: 5000, created_at: agora, updated_at: agora, deleted_at: null };
    const push = await chamada("/v1/sync?tz=-180", "POST", { transactions: [lancamento], budgets: [outraMeta] });
    expect(push.status).toBe(200);
    expect(await json(push)).toMatchObject({ transactions: 1, budgets: 1 });

    const r = await resumo();
    expect(r).toMatchObject({ saidas_cents: 250 });
    expect(r.metas).toMatchObject([{ category_id: mercado, monthly_limit_cents: 5000 }]);
  });
});
