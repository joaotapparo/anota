import { uuidv7, type Area, type Habito, type HabitoCheck } from "@anota/shared";
import { env } from "cloudflare:test";
import { Hono } from "hono";
import { beforeEach, describe, expect, it } from "vitest";
import { rotasAreas } from "./areas";
import { rotasHabitos } from "./habitos";
import type { Env } from "./http";
import { limparBanco } from "./testes/banco";

const app = new Hono<Env>().route("/v1/habits", rotasHabitos).route("/v1/areas", rotasAreas);

interface Erro {
  erro: string;
  detalhes?: { campo?: string };
}

async function chamada(caminho: string, metodo: string, corpo?: unknown): Promise<Response> {
  return app.request(`/v1/habits${caminho}`, { method: metodo, ...(corpo === undefined ? {} : { body: JSON.stringify(corpo) }) }, env);
}

async function criar(parcial: Record<string, unknown> = {}): Promise<Habito> {
  const resposta = await chamada("", "POST", { id: uuidv7(), title: "Lavar roupa", ...parcial });
  expect(resposta.status).toBe(201);
  return (await resposta.json()) as Habito;
}

const erroDe = async (resposta: Response): Promise<Erro> => (await resposta.json()) as Erro;

describe("hábitos", () => {
  beforeEach(limparBanco);

  it("cria com os padrões, lista pelo sync e recusa id repetido", async () => {
    const habito = await criar();
    expect(habito).toMatchObject({ title: "Lavar roupa", notes: "", area_id: null, frequency: "daily", archived: false, deleted_at: null });
    expect(habito.created_at).toBe(habito.updated_at);

    expect((await chamada("", "POST", { id: habito.id, title: "Outro" })).status).toBe(409);
    expect((await chamada("", "POST", { id: uuidv7(), title: "   " })).status).toBe(400);
    expect((await chamada("", "POST", { id: uuidv7(), title: "X", frequency: "weekly:" })).status).toBe(400);
    expect((await chamada("", "POST", { id: uuidv7(), title: "X", frequency: "interval:0" })).status).toBe(400);
  });

  it("área inexistente é recusada na criação e na edição", async () => {
    const area = (await (await app.request("/v1/areas", { method: "POST", body: JSON.stringify({ id: uuidv7(), name: "Casa" }) }, env)).json()) as Area;
    const resposta = await chamada("", "POST", { id: uuidv7(), title: "X", area_id: uuidv7() });
    expect(resposta.status).toBe(400);
    expect((await erroDe(resposta)).detalhes?.campo).toBe("area_id");

    const habito = await criar({ area_id: area.id });
    expect(habito.area_id).toBe(area.id);
    expect((await chamada(`/${habito.id}`, "PATCH", { area_id: uuidv7() })).status).toBe(400);
  });

  it("edita só o que foi mandado e carimba updated_at acima do anterior", async () => {
    const habito = await criar();
    const resposta = await chamada(`/${habito.id}`, "PATCH", { title: "Lavar louça", frequency: "weekly:MON,WED", archived: true });
    expect(resposta.status).toBe(200);
    const editado = (await resposta.json()) as Habito;
    expect(editado).toMatchObject({ title: "Lavar louça", frequency: "weekly:MON,WED", archived: true, notes: "", created_at: habito.created_at });
    expect(editado.updated_at > habito.updated_at).toBe(true);

    expect((await chamada(`/${habito.id}`, "PATCH", {})).status).toBe(400);
    expect((await chamada(`/${uuidv7()}`, "PATCH", { title: "Nada" })).status).toBe(404);
    expect((await chamada("/nao-e-uuid", "PATCH", { title: "Nada" })).status).toBe(400);
  });

  it("marca e desmarca um dia, e remarcar revive o mesmo check", async () => {
    const habito = await criar();
    const resposta = await chamada(`/${habito.id}/check`, "POST", { day: "2026-12-18" });
    expect(resposta.status).toBe(201);
    const check = (await resposta.json()) as HabitoCheck;
    expect(check).toMatchObject({ habit_id: habito.id, day: "2026-12-18", deleted_at: null });

    expect((await chamada(`/${habito.id}/check`, "DELETE")).status).toBe(404);
    expect((await chamada(`/${habito.id}/check/2026-12-18`, "DELETE")).status).toBe(204);
    expect(await env.DB.prepare("SELECT deleted_at FROM habit_checks WHERE id = ?").bind(check.id).first()).toMatchObject({ deleted_at: expect.any(String) });

    expect((await chamada(`/${habito.id}/check`, "POST", { day: "2026-12-18" })).status).toBe(200);
    const revivido = (await (await chamada(`/${habito.id}/check`, "POST", { day: "2026-12-18" })).json()) as HabitoCheck;
    expect(revivido.id).toBe(check.id);
    expect(revivido.deleted_at).toBeNull();
    expect(revivido.updated_at > check.updated_at).toBe(true);
    expect(await env.DB.prepare("SELECT COUNT(*) AS n FROM habit_checks").first()).toMatchObject({ n: 1 });
  });

  it("check aceita id do cliente, recusa dia inválido e hábito inexistente", async () => {
    const habito = await criar();
    const id = uuidv7();
    const resposta = await chamada(`/${habito.id}/check`, "POST", { day: "2026-12-18", id });
    expect((await resposta.json()) as HabitoCheck).toMatchObject({ id, day: "2026-12-18" });
    expect((await chamada(`/${habito.id}/check`, "POST", { day: "2026-02-30" })).status).toBe(400);
    expect((await chamada(`/${habito.id}/check`, "POST", { day: "18/12/2026" })).status).toBe(400);
    expect((await chamada(`/${habito.id}/check`, "POST", {})).status).toBe(400);
    expect((await chamada(`/${uuidv7()}/check`, "POST", { day: "2026-12-18" })).status).toBe(404);
    expect((await chamada(`/${uuidv7()}/check/2026-12-18`, "DELETE")).status).toBe(404);
  });

  it("excluir apaga o hábito e os checks em cascata", async () => {
    const habito = await criar();
    const check = (await (await chamada(`/${habito.id}/check`, "POST", { day: "2026-12-18" })).json()) as HabitoCheck;
    expect((await chamada(`/${habito.id}`, "DELETE")).status).toBe(204);
    expect((await chamada(`/${habito.id}`, "DELETE")).status).toBe(404);
    expect(await env.DB.prepare("SELECT deleted_at FROM habits WHERE id = ?").bind(habito.id).first()).toMatchObject({ deleted_at: expect.any(String) });
    expect(await env.DB.prepare("SELECT deleted_at FROM habit_checks WHERE id = ?").bind(check.id).first()).toMatchObject({ deleted_at: expect.any(String) });
  });
});
