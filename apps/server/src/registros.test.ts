import { uuidv7, type Registro, type RegistroMeta } from "@anota/shared";
import { env } from "cloudflare:test";
import { Hono } from "hono";
import { beforeEach, describe, expect, it } from "vitest";
import { autenticar } from "./auth";
import type { Env } from "./http";
import { rotasRegistroMetas, rotasRegistros } from "./rotasRegistros";
import { limparBanco } from "./testes/banco";

const app = new Hono<Env>().use("*", autenticar).route("/v1/registros", rotasRegistros).route("/v1/registro-metas", rotasRegistroMetas);

interface Erro {
  erro: string;
}

async function chamada(caminho: string, metodo = "GET", corpo?: unknown, comToken = true): Promise<Response> {
  const headers: Record<string, string> = comToken ? { Authorization: "Bearer token-de-teste" } : {};
  return app.request(
    caminho,
    {
      method: metodo,
      headers,
      ...(corpo === undefined ? {} : { body: JSON.stringify(corpo) }),
    },
    env
  );
}

async function criar(parcial: Record<string, unknown> = {}): Promise<Registro> {
  const resposta = await chamada("/v1/registros", "POST", {
    id: uuidv7(),
    kind: "agua",
    value: 250,
    unit: "ml",
    day: "2026-12-18",
    ...parcial,
  });
  expect(resposta.status).toBe(201);
  return (await resposta.json()) as Registro;
}

async function listar(consulta: string): Promise<Registro[]> {
  const resposta = await chamada(`/v1/registros${consulta}`);
  expect(resposta.status).toBe(200);
  return ((await resposta.json()) as { registros: Registro[] }).registros;
}

const erroDe = async (resposta: Response): Promise<Erro> => (await resposta.json()) as Erro;

describe("registros", () => {
  beforeEach(limparBanco);

  it("cria com os padrões, conflita em id repetido e recusa corpo inválido", async () => {
    const registro = await criar();
    expect(registro).toMatchObject({
      kind: "agua",
      value: 250,
      unit: "ml",
      notes: "",
      day: "2026-12-18",
      recorded_at: null,
      deleted_at: null,
    });
    expect(registro.created_at).toBe(registro.updated_at);
    expect(await criar({ value: null, unit: null, notes: "Só uma nota" })).toMatchObject({ value: null, unit: null, notes: "Só uma nota" });

    const repetido = await chamada("/v1/registros", "POST", {
      id: registro.id,
      kind: "agua",
      value: 1,
      unit: "ml",
      day: "2026-12-18",
    });
    expect(repetido.status).toBe(409);
    expect((await erroDe(repetido)).erro).toBe("conflito");
    expect(
      (
        await chamada("/v1/registros", "POST", {
          id: uuidv7(),
          kind: "peso",
          value: 1,
          day: "2026-12-18",
        })
      ).status
    ).toBe(400);
    expect(
      (
        await chamada("/v1/registros", "POST", {
          id: uuidv7(),
          kind: "agua",
          value: 1,
          day: "2026-02-30",
        })
      ).status
    ).toBe(400);
    expect(
      (
        await chamada("/v1/registros", "POST", {
          id: uuidv7(),
          kind: "agua",
          value: -1,
          day: "2026-12-18",
        })
      ).status
    ).toBe(400);
    expect(
      (
        await chamada("/v1/registros", "POST", {
          id: uuidv7(),
          kind: "agua",
          day: "2026-12-18",
        })
      ).status
    ).toBe(400);
  });

  it("exige token", async () => {
    for (const [caminho, metodo] of [
      ["/v1/registros?kind=agua", "GET"],
      ["/v1/registros", "POST"],
      [`/v1/registros/${uuidv7()}`, "PATCH"],
      [`/v1/registros/${uuidv7()}`, "DELETE"],
      ["/v1/registro-metas", "GET"],
      ["/v1/registro-metas/agua", "PUT"],
      ["/v1/registro-metas/agua", "DELETE"],
    ] as const) {
      const resposta = await chamada(caminho, metodo, metodo === "GET" || metodo === "DELETE" ? undefined : {}, false);
      expect(resposta.status, `${metodo} ${caminho}`).toBe(401);
      expect((await erroDe(resposta)).erro).toBe("nao_autorizado");
    }
  });

  it("lista o intervalo com bordas inclusivas, sem apagados e em ordem", async () => {
    const dia17 = await criar({ day: "2026-12-17" });
    const bordaDe = await criar({ day: "2026-12-18" });
    const semHora = await criar({ day: "2026-12-18" });
    const comHora = await criar({
      day: "2026-12-18",
      recorded_at: "2026-12-18T14:00:00.000Z",
    });
    const bordaAte = await criar({ day: "2026-12-19", value: null });
    const fora = await criar({ day: "2026-12-20" });
    const apagado = await criar({ day: "2026-12-18" });
    expect((await chamada(`/v1/registros/${apagado.id}`, "DELETE")).status).toBe(204);

    const lista = await listar("?kind=agua&de=2026-12-18&ate=2026-12-19");
    expect(lista.map((r) => r.id)).toEqual([comHora.id, bordaDe.id, semHora.id, bordaAte.id]);
    expect(lista.map((r) => r.id)).not.toContain(apagado.id);
    expect((await listar("?kind=agua")).map((r) => r.id)).toEqual([dia17.id, comHora.id, bordaDe.id, semHora.id, bordaAte.id, fora.id]);
    expect((await listar("?kind=agua&de=2026-12-19")).map((r) => r.id)).toEqual([bordaAte.id, fora.id]);
    expect((await listar("?kind=agua&ate=2026-12-17")).map((r) => r.id)).toEqual([dia17.id]);
  });

  it("recusa consulta sem kind, com intervalo trocado ou datas inválidas", async () => {
    for (const consulta of ["", "?de=2026-12-18", "?kind=agua&de=2026-12-19&ate=2026-12-18", "?kind=agua&de=ontem", "?kind=peso", "?kind=agua&outro=1"]) {
      const resposta = await chamada(`/v1/registros${consulta}`);
      expect(resposta.status, consulta).toBe(400);
      expect((await erroDe(resposta)).erro).toBe("consulta_invalida");
    }
  });

  it("edita só o que foi mandado, carimba updated_at e não aceita kind nem day", async () => {
    const registro = await criar();
    const resposta = await chamada(`/v1/registros/${registro.id}`, "PATCH", {
      value: 500,
      notes: "Depois do treino",
      recorded_at: "2026-12-18T14:00:00.000Z",
    });
    expect(resposta.status).toBe(200);
    const editado = (await resposta.json()) as Registro;
    expect(editado).toMatchObject({
      value: 500,
      unit: "ml",
      notes: "Depois do treino",
      recorded_at: "2026-12-18T14:00:00.000Z",
      kind: "agua",
      day: "2026-12-18",
      created_at: registro.created_at,
    });
    expect(editado.updated_at > registro.updated_at).toBe(true);
    expect(
      await (
        await chamada(`/v1/registros/${registro.id}`, "PATCH", {
          value: null,
          unit: null,
          recorded_at: null,
        })
      ).json()
    ).toMatchObject({ value: null, unit: null, recorded_at: null });

    expect((await chamada(`/v1/registros/${registro.id}`, "PATCH", {})).status).toBe(400);
    expect((await chamada(`/v1/registros/${registro.id}`, "PATCH", { kind: "agua" })).status).toBe(400);
    expect((await chamada(`/v1/registros/${registro.id}`, "PATCH", { value: -1 })).status).toBe(400);
    expect((await chamada(`/v1/registros/${uuidv7()}`, "PATCH", { value: 1 })).status).toBe(404);
    expect((await chamada("/v1/registros/nao-e-uuid", "PATCH", { value: 1 })).status).toBe(400);
  });

  it("excluir é soft delete e some da leitura", async () => {
    const registro = await criar();
    expect((await chamada(`/v1/registros/${registro.id}`, "DELETE")).status).toBe(204);
    expect((await chamada(`/v1/registros/${registro.id}`, "DELETE")).status).toBe(404);
    expect((await chamada(`/v1/registros/${registro.id}`, "PATCH", { value: 1 })).status).toBe(404);
    expect(await env.DB.prepare("SELECT deleted_at FROM registros WHERE id = ?").bind(registro.id).first()).toMatchObject({ deleted_at: expect.any(String) });
    expect(await listar("?kind=agua")).toEqual([]);
    expect((await chamada("/v1/registros/nao-e-uuid", "DELETE")).status).toBe(400);
  });
});

describe("metas de registro", () => {
  beforeEach(limparBanco);

  async function metas(): Promise<RegistroMeta[]> {
    const resposta = await chamada("/v1/registro-metas");
    expect(resposta.status).toBe(200);
    return ((await resposta.json()) as { metas: RegistroMeta[] }).metas;
  }

  it("cria, atualiza, revive depois de excluir e apaga", async () => {
    expect(await metas()).toEqual([]);

    const criadaResposta = await chamada("/v1/registro-metas/agua", "PUT", {
      goal: 2000,
    });
    expect(criadaResposta.status).toBe(200);
    const criada = (await criadaResposta.json()) as RegistroMeta;
    expect(criada).toMatchObject({
      kind: "agua",
      goal: 2000,
      deleted_at: null,
    });
    expect(criada.created_at).toBe(criada.updated_at);

    const atualizada = (await (await chamada("/v1/registro-metas/agua", "PUT", { goal: 2500 })).json()) as RegistroMeta;
    expect(atualizada).toMatchObject({
      id: criada.id,
      kind: "agua",
      goal: 2500,
      created_at: criada.created_at,
    });
    expect(atualizada.updated_at > criada.updated_at).toBe(true);
    expect(await metas()).toEqual([atualizada]);

    expect((await chamada("/v1/registro-metas/agua", "DELETE")).status).toBe(204);
    expect((await chamada("/v1/registro-metas/agua", "DELETE")).status).toBe(404);
    expect(await metas()).toEqual([]);
    expect(await env.DB.prepare("SELECT deleted_at FROM registro_metas WHERE id = ?").bind(criada.id).first()).toMatchObject({ deleted_at: expect.any(String) });

    const revivida = (await (await chamada("/v1/registro-metas/agua", "PUT", { goal: 3000 })).json()) as RegistroMeta;
    expect(revivida).toMatchObject({
      id: criada.id,
      kind: "agua",
      goal: 3000,
      deleted_at: null,
    });
    expect(revivida.updated_at > atualizada.updated_at).toBe(true);
    expect(await env.DB.prepare("SELECT COUNT(*) AS n FROM registro_metas").first()).toMatchObject({ n: 1 });
  });

  it("recusa kind desconhecido e corpo inválido", async () => {
    expect((await chamada("/v1/registro-metas/peso", "PUT", { goal: 1 })).status).toBe(400);
    expect((await chamada("/v1/registro-metas/agua", "PUT", { goal: -1 })).status).toBe(400);
    expect((await chamada("/v1/registro-metas/agua", "PUT", {})).status).toBe(400);
    expect((await chamada("/v1/registro-metas/peso", "DELETE")).status).toBe(400);
  });
});
