import { uuidv7 } from "@anota/shared";
import { env } from "cloudflare:test";
import { beforeEach, describe, expect, it } from "vitest";
import { gerarContas } from "./contas";
import { gerarRecorrentes } from "./financas";
import { app } from "./index";
import { limparBanco } from "./testes/banco";

type Json = Record<string, unknown>;

async function chamar(caminho: string, metodo = "GET", corpo?: unknown): Promise<Response> {
  return app.request(caminho, { method: metodo, headers: { Authorization: "Bearer token-de-teste" }, ...(corpo === undefined ? {} : { body: JSON.stringify(corpo) }) }, env);
}
async function criar(caminho: string, corpo: Json): Promise<Json> {
  const r = await chamar(caminho, "POST", { id: uuidv7(), ...corpo });
  expect(r.status).toBe(201);
  return (await r.json()) as Json;
}
const tarefas = async (): Promise<Json[]> => (await env.DB.prepare("SELECT * FROM tasks ORDER BY due_at").all<Json>()).results;
const lancamentos = async (): Promise<Json[]> => (await env.DB.prepare("SELECT * FROM transactions WHERE deleted_at IS NULL").all<Json>()).results;

async function conta(extra: Json = {}): Promise<Json> {
  const c = await criar("/v1/financas/contas", { name: "Conta" });
  return criar("/v1/financas/recorrentes", { account_id: c.id, kind: "expense", amount_cents: 123456, description: "aluguel", day_of_month: 10, start_day: "2026-01-01", as_task: true, ...extra });
}

beforeEach(limparBanco);

describe("conta que vira tarefa", () => {
  it("cria a tarefa cinco dias antes, uma vez só, e não lança o gasto sozinha", async () => {
    await conta();
    expect(await gerarContas(env.DB, "2026-12-04", -180)).toBe(0);
    expect(await gerarContas(env.DB, "2026-12-05", -180)).toBe(1);
    expect(await gerarContas(env.DB, "2026-12-11", -180)).toBe(0);
    expect(await gerarRecorrentes(env.DB, "2026-12-11")).toBe(0);
    expect(await tarefas()).toMatchObject([{ title: "Pagar aluguel", due_at: "2026-12-10T03:00:00.000Z", inbox: 0, notes: "R$ 1.234,56 · ao concluir, entra no Dinheiro." }]);
    expect(await lancamentos()).toEqual([]);
  });

  it("a conta do dia 2 aparece ainda no mês anterior", async () => {
    await conta({ day_of_month: 2 });
    await gerarContas(env.DB, "2026-12-29", -180);
    expect((await tarefas()).map((t) => t.due_at)).toContain("2027-01-02T03:00:00.000Z");
  });

  it("concluir lança, reabrir desfaz e concluir de novo refaz o mesmo lançamento", async () => {
    const regra = await conta();
    await gerarContas(env.DB, "2026-12-10", -180);
    const id = String((await tarefas())[0]?.id);
    await chamar(`/v1/tasks/${id}/complete?tz=-180`, "POST");
    const [primeiro] = await lancamentos();
    expect(primeiro).toMatchObject({ amount_cents: 123456, recurring_id: regra.id, recurring_period: "2026-12", source: "recurring" });
    await chamar(`/v1/tasks/${id}/reopen`, "POST");
    expect(await lancamentos()).toEqual([]);
    await chamar(`/v1/tasks/${id}/complete?tz=-180`, "POST");
    expect((await lancamentos()).map((l) => l.id)).toEqual([primeiro?.id]);
  });

  it("lançamento excluído à mão não volta, e excluir a tarefa pula o mês", async () => {
    await conta();
    await gerarContas(env.DB, "2026-12-10", -180);
    const id = String((await tarefas())[0]?.id);
    await chamar(`/v1/tasks/${id}/complete?tz=-180`, "POST");
    await chamar(`/v1/financas/lancamentos/${String((await lancamentos())[0]?.id)}`, "DELETE");
    const outra = await criar("/v1/tasks", { title: "outra" });
    await chamar(`/v1/tasks/${String(outra.id)}/complete?tz=-180`, "POST");
    expect(await lancamentos()).toEqual([]);
    await chamar(`/v1/tasks/${id}`, "DELETE");
    expect(await gerarContas(env.DB, "2026-12-12", -180)).toBe(0);
  });

  it("conclusão que chega pelo sync do iPhone também lança", async () => {
    await conta();
    await gerarContas(env.DB, "2026-12-10", -180);
    const pull = (await (await chamar("/v1/sync")).json()) as { tasks: Json[] };
    const feito = "2099-12-10T15:00:00.000Z";
    const r = await chamar("/v1/sync?tz=-180", "POST", { tasks: [{ ...pull.tasks[0], status: "done", completed_at: feito, updated_at: feito }] });
    expect(r.status).toBe(200);
    expect(await lancamentos()).toMatchObject([{ day: "2099-12-10", amount_cents: 123456 }]);
  });

  it("marcar como tarefa depois de o mês já ter sido lançado não cria outra", async () => {
    const regra = await conta({ as_task: false });
    await gerarRecorrentes(env.DB, "2026-12-10");
    await chamar(`/v1/financas/recorrentes/${String(regra.id)}`, "PATCH", { as_task: true });
    expect(await gerarContas(env.DB, "2026-12-11", -180)).toBe(0);
  });
});

describe("compras", () => {
  it("cria, marca, desmarca e fecha só os marcados, lançando o total", async () => {
    const c = await criar("/v1/financas/contas", { name: "Conta" });
    const leite = await criar("/v1/compras", { title: "leite", quantity: "2 l" });
    await criar("/v1/compras", { title: "café" });
    const marcar = async (checked: boolean): Promise<Json> => (await (await chamar(`/v1/compras/${String(leite.id)}`, "PATCH", { checked })).json()) as Json;
    expect((await marcar(true)).checked_at).not.toBeNull();
    expect((await marcar(false)).checked_at).toBeNull();
    await marcar(true);
    const fechar = await chamar("/v1/compras/fechar", "POST", { transaction: { id: uuidv7(), account_id: c.id, kind: "expense", amount_cents: 1890, description: "mercado", day: "2026-12-24" } });
    expect(await fechar.json()).toMatchObject({ fechados: 1, transaction: { amount_cents: 1890 } });
    expect(await lancamentos()).toHaveLength(1);
    const lista = (await (await chamar("/v1/compras")).json()) as { shopping_items: Json[] };
    expect(lista.shopping_items.map((i) => i.title)).toEqual(["café"]);
    const pull = (await (await chamar("/v1/sync")).json()) as { shopping_items: Json[] };
    expect(pull.shopping_items).toHaveLength(2);
  });

  it("conta inexistente não fecha a lista", async () => {
    const item = await criar("/v1/compras", { title: "leite" });
    await chamar(`/v1/compras/${String(item.id)}`, "PATCH", { checked: true });
    const r = await chamar("/v1/compras/fechar", "POST", { transaction: { id: uuidv7(), account_id: uuidv7(), kind: "expense", amount_cents: 1, description: "x", day: "2026-12-24" } });
    expect(r.status).toBe(400);
    expect(((await (await chamar("/v1/compras")).json()) as { shopping_items: Json[] }).shopping_items).toHaveLength(1);
  });
});
