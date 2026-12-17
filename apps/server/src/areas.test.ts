import { doIso, paraIso, type Area, uuidv7 } from "@anota/shared";
import { env } from "cloudflare:test";
import { Hono } from "hono";
import { beforeEach, describe, expect, it } from "vitest";
import { rotasAreas } from "./areas";
import { agoraMs, type Env } from "./http";
import { COLUNAS_PROJETO, COLUNAS_TAREFA, type LinhaProjeto, type LinhaTarefa } from "./registros";
import { limparBanco } from "./testes/banco";

interface AreasResposta {
  areas: Area[];
}
interface ErroResposta {
  erro: string;
  detalhes?: unknown;
}

const app = new Hono<Env>().route("/v1/areas", rotasAreas);

async function criarArea(corpo: Record<string, unknown>): Promise<Response> {
  return app.request("/v1/areas", { method: "POST", body: JSON.stringify(corpo) }, env);
}

async function area(corpo: Record<string, unknown>): Promise<Area> {
  const resposta = await criarArea(corpo);
  expect(resposta.status).toBe(201);
  return (await resposta.json()) as Area;
}

const erroDe = async (resposta: Response): Promise<ErroResposta> => (await resposta.json()) as ErroResposta;

function cresceu(depois: string | null | undefined, antes: string): boolean {
  const depoisMs = depois === null || depois === undefined ? null : doIso(depois);
  const antesMs = doIso(antes);
  return depoisMs !== null && antesMs !== null && depoisMs > antesMs;
}

async function inserirProjeto(areaId: string | null): Promise<LinhaProjeto> {
  const instante = paraIso(agoraMs());
  const linha: LinhaProjeto = {
    id: uuidv7(),
    name: "Projeto de teste",
    area_id: areaId,
    notes: "",
    archived: 0,
    created_at: instante,
    updated_at: instante,
    deleted_at: null,
  };
  await env.DB.prepare("INSERT INTO projects (id, name, area_id, notes, archived, created_at, updated_at, deleted_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
    .bind(linha.id, linha.name, linha.area_id, linha.notes, linha.archived, linha.created_at, linha.updated_at, linha.deleted_at)
    .run();
  return linha;
}

async function inserirTarefa(campos: { area_id?: string | null; project_id?: string | null; deleted_at?: string; updated_at?: string }): Promise<LinhaTarefa> {
  const instante = campos.updated_at ?? paraIso(agoraMs());
  const linha: LinhaTarefa = {
    id: uuidv7(),
    title: "Tarefa de teste",
    notes: "",
    area_id: campos.area_id ?? null,
    project_id: campos.project_id ?? null,
    inbox: 1,
    pinned: 0,
    due_at: null,
    recurrence: null,
    series_id: null,
    series_idx: null,
    status: "open",
    completed_at: null,
    created_at: instante,
    updated_at: instante,
    deleted_at: campos.deleted_at ?? null,
  };
  await env.DB.prepare(
    "INSERT INTO tasks (id, title, notes, area_id, project_id, inbox, pinned, due_at, recurrence, series_id, series_idx, status, completed_at, created_at, updated_at, deleted_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
  )
    .bind(
      linha.id,
      linha.title,
      linha.notes,
      linha.area_id,
      linha.project_id,
      linha.inbox,
      linha.pinned,
      linha.due_at,
      linha.recurrence,
      linha.series_id,
      linha.series_idx,
      linha.status,
      linha.completed_at,
      linha.created_at,
      linha.updated_at,
      linha.deleted_at,
    )
    .run();
  return linha;
}

beforeEach(limparBanco);

describe("POST /v1/areas", () => {
  it("atribui o próximo sort, devolve 201 com o registro completo e respeita o sort explícito", async () => {
    const primeira = await area({ id: uuidv7(), name: "Trabalho" });
    expect(primeira).toEqual({
      id: expect.any(String),
      name: "Trabalho",
      sort: 1,
      created_at: expect.any(String),
      updated_at: expect.any(String),
      deleted_at: null,
    });
    expect(primeira.created_at).toBe(primeira.updated_at);
    expect(doIso(primeira.updated_at)).not.toBeNull();
    const segunda = await area({ id: uuidv7(), name: "Pessoal" });
    expect(segunda.sort).toBe(2);
    const explicita = await area({ id: uuidv7(), name: "Compras", sort: 10 });
    expect(explicita.sort).toBe(10);
  });

  it("responde 409 conflito para id duplicado, inclusive de área deletada", async () => {
    const id = uuidv7();
    await area({ id, name: "Original" });
    const duplicada = await criarArea({ id, name: "Outra" });
    expect(duplicada.status).toBe(409);
    expect(await erroDe(duplicada)).toEqual({ erro: "conflito" });
    const deletar = await app.request(`/v1/areas/${id}`, { method: "DELETE" }, env);
    expect(deletar.status).toBe(204);
    const tombstone = await criarArea({ id, name: "Outra" });
    expect(tombstone.status).toBe(409);
    expect(await erroDe(tombstone)).toEqual({ erro: "conflito" });
  });

  it("responde 400 corpo_invalido para corpo rejeitado pelo schema", async () => {
    for (const corpo of [{ name: "sem id" }, { id: uuidv7() }, { id: uuidv7(), name: "Com extra", extra: 1 }]) {
      const resposta = await criarArea(corpo);
      expect(resposta.status).toBe(400);
      expect(await erroDe(resposta)).toHaveProperty("erro", "corpo_invalido");
    }
  });
});

describe("GET /v1/areas", () => {
  it("devolve só as não deletadas, ordenadas por sort e depois por name", async () => {
    const beta = await area({ id: uuidv7(), name: "Beta", sort: 1 });
    const alfa = await area({ id: uuidv7(), name: "Alfa", sort: 1 });
    const inicio = await area({ id: uuidv7(), name: "Gama", sort: 0 });
    const apagada = await area({ id: uuidv7(), name: "Apagada", sort: 0 });
    const deletar = await app.request(`/v1/areas/${apagada.id}`, { method: "DELETE" }, env);
    expect(deletar.status).toBe(204);
    const resposta = await app.request("/v1/areas", {}, env);
    expect(resposta.status).toBe(200);
    const { areas } = (await resposta.json()) as AreasResposta;
    expect(areas.map((a) => a.id)).toEqual([inicio.id, alfa.id, beta.id]);
  });
});

describe("PATCH /v1/areas/:id", () => {
  it("muda só o que foi enviado, faz updated_at crescer e devolve o registro completo", async () => {
    const criada = await area({ id: uuidv7(), name: "Original", sort: 5 });
    const resposta = await app.request(`/v1/areas/${criada.id}`, { method: "PATCH", body: JSON.stringify({ name: "Renomeada" }) }, env);
    expect(resposta.status).toBe(200);
    const atualizada = (await resposta.json()) as Area;
    expect(atualizada).toEqual({ ...criada, name: "Renomeada", updated_at: expect.any(String) });
    expect(atualizada.sort).toBe(5);
    expect(cresceu(atualizada.updated_at, criada.updated_at)).toBe(true);
    expect(doIso(atualizada.updated_at)).not.toBeNull();
  });

  it("responde 404 nao_encontrado para id inexistente e para área deletada", async () => {
    const inexistente = await app.request(`/v1/areas/${uuidv7()}`, { method: "PATCH", body: JSON.stringify({ name: "X" }) }, env);
    expect(inexistente.status).toBe(404);
    expect(await erroDe(inexistente)).toEqual({ erro: "nao_encontrado" });
    const apagada = await area({ id: uuidv7(), name: "Apagada" });
    await app.request(`/v1/areas/${apagada.id}`, { method: "DELETE" }, env);
    const deletada = await app.request(`/v1/areas/${apagada.id}`, { method: "PATCH", body: JSON.stringify({ name: "X" }) }, env);
    expect(deletada.status).toBe(404);
    expect(await erroDe(deletada)).toEqual({ erro: "nao_encontrado" });
  });

  it("responde 400 para corpo vazio e parametro_invalido para id malformado", async () => {
    const criada = await area({ id: uuidv7(), name: "Original" });
    const vazia = await app.request(`/v1/areas/${criada.id}`, { method: "PATCH", body: JSON.stringify({}) }, env);
    expect(vazia.status).toBe(400);
    expect(await erroDe(vazia)).toHaveProperty("erro", "corpo_invalido");
    const malformado = await app.request("/v1/areas/1", { method: "PATCH", body: JSON.stringify({ name: "X" }) }, env);
    expect(malformado.status).toBe(400);
    expect(await erroDe(malformado)).toEqual({ erro: "parametro_invalido" });
  });
});

describe("DELETE /v1/areas/:id", () => {
  it("faz soft delete, limpa area_id de projetos e tarefas vivas, não toca a tarefa deletada e responde 404 na segunda chamada", async () => {
    const criada = await area({ id: uuidv7(), name: "Para apagar" });
    const projeto = await inserirProjeto(criada.id);
    const viva = await inserirTarefa({ area_id: criada.id, project_id: projeto.id });
    const apagada = await inserirTarefa({ area_id: criada.id, deleted_at: paraIso(agoraMs()), updated_at: "2020-01-01T00:00:00.000Z" });

    const resposta = await app.request(`/v1/areas/${criada.id}`, { method: "DELETE" }, env);
    expect(resposta.status).toBe(204);
    expect(await resposta.text()).toBe("");

    const listagem = await app.request("/v1/areas", {}, env);
    expect(((await listagem.json()) as AreasResposta).areas.map((a) => a.id)).not.toContain(criada.id);

    const projetoDepois = await env.DB.prepare(`SELECT ${COLUNAS_PROJETO} FROM projects WHERE id = ?`).bind(projeto.id).first<LinhaProjeto>();
    expect(projetoDepois?.area_id).toBeNull();
    expect(projetoDepois?.deleted_at).toBeNull();
    expect(cresceu(projetoDepois?.updated_at, projeto.updated_at)).toBe(true);

    const vivaDepois = await env.DB.prepare(`SELECT ${COLUNAS_TAREFA} FROM tasks WHERE id = ?`).bind(viva.id).first<LinhaTarefa>();
    expect(vivaDepois?.area_id).toBeNull();
    expect(vivaDepois?.project_id).toBe(projeto.id);
    expect(vivaDepois?.deleted_at).toBeNull();
    expect(cresceu(vivaDepois?.updated_at, viva.updated_at)).toBe(true);

    const apagadaDepois = await env.DB.prepare(`SELECT ${COLUNAS_TAREFA} FROM tasks WHERE id = ?`).bind(apagada.id).first<LinhaTarefa>();
    expect(apagadaDepois?.area_id).toBe(criada.id);
    expect(apagadaDepois?.updated_at).toBe("2020-01-01T00:00:00.000Z");
    expect(apagadaDepois?.deleted_at).not.toBeNull();

    const segunda = await app.request(`/v1/areas/${criada.id}`, { method: "DELETE" }, env);
    expect(segunda.status).toBe(404);
    expect(await erroDe(segunda)).toEqual({ erro: "nao_encontrado" });
  });

  it("responde 404 para id inexistente e parametro_invalido para id malformado", async () => {
    const inexistente = await app.request(`/v1/areas/${uuidv7()}`, { method: "DELETE" }, env);
    expect(inexistente.status).toBe(404);
    expect(await erroDe(inexistente)).toEqual({ erro: "nao_encontrado" });
    const malformado = await app.request("/v1/areas/1", { method: "DELETE" }, env);
    expect(malformado.status).toBe(400);
    expect(await erroDe(malformado)).toEqual({ erro: "parametro_invalido" });
  });
});
