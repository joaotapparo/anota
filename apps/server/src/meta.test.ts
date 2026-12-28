import { doIso } from "@anota/shared";
import { env } from "cloudflare:test";
import { Hono } from "hono";
import { describe, expect, it } from "vitest";
import type { Env } from "./http";
import { SCHEMA_VERSAO, rotasMeta } from "./meta";

const SO_DO_WEB = ["0009_vagas_dinamicas.sql"];

const app = new Hono<Env>().route("/v1/meta", rotasMeta);

interface CorpoMeta {
  schema: number;
  agora: string;
}

describe("GET /v1/meta", () => {
  it("devolve a versão do schema e o instante atual em ISO canônico", async () => {
    const resposta = await app.request("/v1/meta", undefined, env);
    expect(resposta.status).toBe(200);
    const corpo = (await resposta.json()) as CorpoMeta;
    expect(corpo.schema).toBe(8);
    const instante = doIso(corpo.agora);
    expect(instante).not.toBeNull();
    if (instante === null) return;
    expect(Math.abs(instante - Date.now())).toBeLessThan(5_000);
  });

  it("SCHEMA_VERSAO é o número de migrações que o iPhone precisa conhecer", async () => {
    const { results } = await env.DB.prepare("SELECT name FROM d1_migrations").all<{ name: string }>();
    expect(SCHEMA_VERSAO).toBe(results.filter((m) => !SO_DO_WEB.includes(m.name)).length);
  });
});
