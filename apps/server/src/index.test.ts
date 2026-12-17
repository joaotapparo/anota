import { doIso, idOcorrencia, uuidv7, type Area, type Tarefa } from "@anota/shared";
import { SELF } from "cloudflare:test";
import { beforeEach, describe, expect, it } from "vitest";
import { limiteFalhas } from "./auth";
import app from "./index";
import { limparBanco } from "./testes/banco";

const AUTORIZADO = { Authorization: "Bearer token-de-teste" };

async function json<T>(resposta: Response): Promise<T> {
  return (await resposta.json()) as T;
}

describe("API montada", () => {
  beforeEach(limparBanco);

  it("responde na raiz", async () => {
    const resposta = await SELF.fetch("http://anota.local/");

    expect(resposta.status).toBe(200);
    expect(await resposta.text()).toBe("anota");
  });

  it("expõe exatamente as rotas previstas e todas, fora a raiz, exigem token", async () => {
    const rotas = app.routes.filter((rota) => rota.method !== "ALL" && rota.path !== "/");

    expect(rotas.map((rota) => `${rota.method} ${rota.path}`).sort()).toEqual([
      "DELETE /v1/areas/:id",
      "DELETE /v1/projects/:id",
      "DELETE /v1/tasks/:id",
      "GET /v1/areas",
      "GET /v1/meta",
      "GET /v1/projects",
      "GET /v1/sync",
      "GET /v1/tasks",
      "PATCH /v1/areas/:id",
      "PATCH /v1/projects/:id",
      "PATCH /v1/tasks/:id",
      "POST /v1/areas",
      "POST /v1/projects",
      "POST /v1/sync",
      "POST /v1/tasks",
      "POST /v1/tasks/:id/complete",
      "POST /v1/tasks/:id/reopen",
    ]);

    for (const rota of rotas) {
      limiteFalhas.limpar();
      const resposta = await SELF.fetch(`http://anota.local${rota.path}`, { method: rota.method });
      expect(resposta.status, `${rota.method} ${rota.path}`).toBe(401);
      expect(resposta.headers.get("WWW-Authenticate")).toBe("Bearer");
    }
  });

  it("responde 404 em JSON para rota desconhecida", async () => {
    const resposta = await SELF.fetch("http://anota.local/v1/outra", { headers: AUTORIZADO });

    expect(resposta.status).toBe(404);
    expect(await json(resposta)).toEqual({ erro: "nao_encontrado" });
  });

  it("percorre o fluxo: meta, cria, lista, conclui recorrente, puxa e empurra", async () => {
    const area: Area = { id: uuidv7(), name: "Casa", sort: 1, created_at: "", updated_at: "", deleted_at: null };
    const meta = await SELF.fetch("http://anota.local/v1/meta", { headers: AUTORIZADO });
    expect(meta.status).toBe(200);
    expect(doIso((await json<{ agora: string }>(meta)).agora)).not.toBeNull();

    const criadaArea = await SELF.fetch("http://anota.local/v1/areas", { method: "POST", headers: AUTORIZADO, body: JSON.stringify({ id: area.id, name: area.name }) });
    expect(criadaArea.status).toBe(201);

    const id = uuidv7();
    const corpo = { id, title: "Revisar plano", area_id: area.id, inbox: false, recurrence: "weekly:SUN", due_at: "2026-12-20T12:00:00.000Z" };
    const criada = await SELF.fetch("http://anota.local/v1/tasks", { method: "POST", headers: AUTORIZADO, body: JSON.stringify(corpo) });
    expect(criada.status).toBe(201);
    expect(await json<Tarefa>(criada)).toMatchObject({ id, status: "open", series_id: id, series_idx: 0 });

    const lista = await SELF.fetch(`http://anota.local/v1/tasks?view=area:${area.id}`, { headers: AUTORIZADO });
    expect((await json<{ tasks: Tarefa[] }>(lista)).tasks.map((t) => t.id)).toEqual([id]);

    const concluida = await SELF.fetch(`http://anota.local/v1/tasks/${id}/complete`, { method: "POST", headers: AUTORIZADO });
    expect(concluida.status).toBe(200);
    expect(await json<Tarefa>(concluida)).toMatchObject({ id, status: "done" });

    const pull = await SELF.fetch("http://anota.local/v1/sync", { headers: AUTORIZADO });
    const estado = await json<{ cursor: string; areas: Area[]; tasks: Tarefa[] }>(pull);
    const proxima = estado.tasks.find((t) => t.id === idOcorrencia(id, 1));
    expect(proxima).toMatchObject({ title: "Revisar plano", series_idx: 1, due_at: "2026-12-27T12:00:00.000Z", status: "open" });

    const eco = await SELF.fetch("http://anota.local/v1/sync", { method: "POST", headers: AUTORIZADO, body: JSON.stringify({ areas: estado.areas, projects: [], tasks: estado.tasks }) });
    expect(eco.status).toBe(200);
    expect(await json(eco)).toEqual({ areas: 1, projects: 0, tasks: 2, criadas: 0 });
  });
});
