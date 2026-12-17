import { doIso, paraIso, type Area, type Projeto, uuidv7 } from "@anota/shared";
import { env } from "cloudflare:test";
import { Hono } from "hono";
import { beforeEach, describe, expect, it } from "vitest";
import { rotasAreas } from "./areas";
import { agoraMs, type Env } from "./http";
import { rotasProjetos } from "./projetos";
import { COLUNAS_TAREFA, type LinhaTarefa } from "./registros";
import { limparBanco } from "./testes/banco";

interface ProjetosResposta {
  projects: Projeto[];
}
interface ErroResposta {
  erro: string;
  detalhes?: unknown;
}

const app = new Hono<Env>().route("/v1/areas", rotasAreas).route("/v1/projects", rotasProjetos);

async function area(corpo: Record<string, unknown>): Promise<Area> {
  const resposta = await app.request("/v1/areas", { method: "POST", body: JSON.stringify(corpo) }, env);
  expect(resposta.status).toBe(201);
  return (await resposta.json()) as Area;
}

async function criarProjeto(corpo: Record<string, unknown>): Promise<Response> {
  return app.request("/v1/projects", { method: "POST", body: JSON.stringify(corpo) }, env);
}

async function projeto(corpo: Record<string, unknown>): Promise<Projeto> {
  const resposta = await criarProjeto(corpo);
  expect(resposta.status).toBe(201);
  return (await resposta.json()) as Projeto;
}

const erroDe = async (resposta: Response): Promise<ErroResposta> => (await resposta.json()) as ErroResposta;

function cresceu(depois: string | null | undefined, antes: string): boolean {
  const depoisMs = depois === null || depois === undefined ? null : doIso(depois);
  const antesMs = doIso(antes);
  return depoisMs !== null && antesMs !== null && depoisMs > antesMs;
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

describe("POST /v1/projects", () => {
  it("cria com os padrões aplicados e timestamps canônicos", async () => {
    const resposta = await criarProjeto({ id: uuidv7(), name: "Metas" });
    expect(resposta.status).toBe(201);
    const criado = (await resposta.json()) as Projeto;
    expect(criado).toEqual({
      id: expect.any(String),
      name: "Metas",
      area_id: null,
      notes: "",
      archived: false,
      created_at: expect.any(String),
      updated_at: expect.any(String),
      deleted_at: null,
    });
    expect(criado.created_at).toBe(criado.updated_at);
    expect(doIso(criado.updated_at)).not.toBeNull();
  });

  it("responde 201 com área válida e 400 referencia_invalida para área inexistente ou deletada", async () => {
    const valida = await area({ id: uuidv7(), name: "Trabalho" });
    const comArea = await projeto({ id: uuidv7(), name: "Com área", area_id: valida.id });
    expect(comArea.area_id).toBe(valida.id);
    const apagada = await area({ id: uuidv7(), name: "Efêmera" });
    await app.request(`/v1/areas/${apagada.id}`, { method: "DELETE" }, env);
    for (const areaId of [uuidv7(), apagada.id]) {
      const resposta = await criarProjeto({ id: uuidv7(), name: "Sem área", area_id: areaId });
      expect(resposta.status).toBe(400);
      expect(await erroDe(resposta)).toEqual({ erro: "referencia_invalida", detalhes: { campo: "area_id" } });
    }
  });

  it("responde 409 conflito para id duplicado", async () => {
    const id = uuidv7();
    await projeto({ id, name: "Primeiro" });
    const resposta = await criarProjeto({ id, name: "Segundo" });
    expect(resposta.status).toBe(409);
    expect(await erroDe(resposta)).toEqual({ erro: "conflito" });
  });
});

describe("GET /v1/projects", () => {
  it("inclui os arquivados, exclui os deletados e ordena por name", async () => {
    const beta = await projeto({ id: uuidv7(), name: "Beta" });
    const alfa = await projeto({ id: uuidv7(), name: "Alfa", archived: true });
    const apagado = await projeto({ id: uuidv7(), name: "Aaa" });
    const deletar = await app.request(`/v1/projects/${apagado.id}`, { method: "DELETE" }, env);
    expect(deletar.status).toBe(204);
    const resposta = await app.request("/v1/projects", {}, env);
    expect(resposta.status).toBe(200);
    const { projects } = (await resposta.json()) as ProjetosResposta;
    expect(projects.map((p) => p.id)).toEqual([alfa.id, beta.id]);
    expect(projects[0]?.archived).toBe(true);
    expect(projects[1]?.archived).toBe(false);
  });
});

describe("PATCH /v1/projects/:id", () => {
  it("muda só archived e notes, faz updated_at crescer e devolve o registro completo", async () => {
    const valida = await area({ id: uuidv7(), name: "Com área" });
    const criado = await projeto({ id: uuidv7(), name: "Original", area_id: valida.id });
    const resposta = await app.request(`/v1/projects/${criado.id}`, { method: "PATCH", body: JSON.stringify({ archived: true, notes: "Novas notas" }) }, env);
    expect(resposta.status).toBe(200);
    const atualizado = (await resposta.json()) as Projeto;
    expect(atualizado).toEqual({ ...criado, archived: true, notes: "Novas notas", updated_at: expect.any(String) });
    expect(atualizado.name).toBe("Original");
    expect(atualizado.area_id).toBe(valida.id);
    expect(cresceu(atualizado.updated_at, criado.updated_at)).toBe(true);
    expect(doIso(atualizado.updated_at)).not.toBeNull();
  });

  it("limpa a área com area_id nulo", async () => {
    const valida = await area({ id: uuidv7(), name: "Com área" });
    const criado = await projeto({ id: uuidv7(), name: "Original", area_id: valida.id });
    const resposta = await app.request(`/v1/projects/${criado.id}`, { method: "PATCH", body: JSON.stringify({ area_id: null }) }, env);
    expect(resposta.status).toBe(200);
    const atualizado = (await resposta.json()) as Projeto;
    expect(atualizado.area_id).toBeNull();
    expect(atualizado.name).toBe("Original");
  });

  it("responde 400 referencia_invalida para área inexistente", async () => {
    const criado = await projeto({ id: uuidv7(), name: "Original" });
    const resposta = await app.request(`/v1/projects/${criado.id}`, { method: "PATCH", body: JSON.stringify({ area_id: uuidv7() }) }, env);
    expect(resposta.status).toBe(400);
    expect(await erroDe(resposta)).toEqual({ erro: "referencia_invalida", detalhes: { campo: "area_id" } });
  });

  it("responde 404 nao_encontrado para id inexistente", async () => {
    const resposta = await app.request(`/v1/projects/${uuidv7()}`, { method: "PATCH", body: JSON.stringify({ name: "X" }) }, env);
    expect(resposta.status).toBe(404);
    expect(await erroDe(resposta)).toEqual({ erro: "nao_encontrado" });
  });

  it("responde 400 corpo_invalido para corpo vazio e parametro_invalido para id malformado", async () => {
    const criado = await projeto({ id: uuidv7(), name: "Original" });
    const vazia = await app.request(`/v1/projects/${criado.id}`, { method: "PATCH", body: JSON.stringify({}) }, env);
    expect(vazia.status).toBe(400);
    expect(await erroDe(vazia)).toHaveProperty("erro", "corpo_invalido");
    const malformado = await app.request("/v1/projects/1", { method: "PATCH", body: JSON.stringify({ name: "X" }) }, env);
    expect(malformado.status).toBe(400);
    expect(await erroDe(malformado)).toEqual({ erro: "parametro_invalido" });
  });
});

describe("DELETE /v1/projects/:id", () => {
  it("faz soft delete, limpa project_id das tarefas vivas, não toca a tarefa deletada e responde 404 na segunda chamada", async () => {
    const valida = await area({ id: uuidv7(), name: "Área do projeto" });
    const criado = await projeto({ id: uuidv7(), name: "Para apagar", area_id: valida.id });
    const herdeira = await inserirTarefa({ project_id: criado.id, area_id: valida.id });
    const propria = await inserirTarefa({ project_id: criado.id, area_id: null });
    const apagada = await inserirTarefa({ project_id: criado.id, deleted_at: paraIso(agoraMs()), updated_at: "2020-01-01T00:00:00.000Z" });

    const resposta = await app.request(`/v1/projects/${criado.id}`, { method: "DELETE" }, env);
    expect(resposta.status).toBe(204);
    expect(await resposta.text()).toBe("");

    const herdeiraDepois = await env.DB.prepare(`SELECT ${COLUNAS_TAREFA} FROM tasks WHERE id = ?`).bind(herdeira.id).first<LinhaTarefa>();
    expect(herdeiraDepois?.project_id).toBeNull();
    expect(herdeiraDepois?.area_id).toBe(valida.id);
    expect(cresceu(herdeiraDepois?.updated_at, herdeira.updated_at)).toBe(true);

    const propriaDepois = await env.DB.prepare(`SELECT ${COLUNAS_TAREFA} FROM tasks WHERE id = ?`).bind(propria.id).first<LinhaTarefa>();
    expect(propriaDepois?.project_id).toBeNull();
    expect(cresceu(propriaDepois?.updated_at, propria.updated_at)).toBe(true);

    const apagadaDepois = await env.DB.prepare(`SELECT ${COLUNAS_TAREFA} FROM tasks WHERE id = ?`).bind(apagada.id).first<LinhaTarefa>();
    expect(apagadaDepois?.project_id).toBe(criado.id);
    expect(apagadaDepois?.updated_at).toBe("2020-01-01T00:00:00.000Z");
    expect(apagadaDepois?.deleted_at).not.toBeNull();

    const segunda = await app.request(`/v1/projects/${criado.id}`, { method: "DELETE" }, env);
    expect(segunda.status).toBe(404);
    expect(await erroDe(segunda)).toEqual({ erro: "nao_encontrado" });
  });

  it("responde 404 para id inexistente e parametro_invalido para id malformado", async () => {
    const inexistente = await app.request(`/v1/projects/${uuidv7()}`, { method: "DELETE" }, env);
    expect(inexistente.status).toBe(404);
    expect(await erroDe(inexistente)).toEqual({ erro: "nao_encontrado" });
    const malformado = await app.request("/v1/projects/1", { method: "DELETE" }, env);
    expect(malformado.status).toBe(400);
    expect(await erroDe(malformado)).toEqual({ erro: "parametro_invalido" });
  });
});
