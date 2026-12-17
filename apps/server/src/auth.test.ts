import { env } from "cloudflare:test";
import { Hono } from "hono";
import { beforeEach, describe, expect, it } from "vitest";
import { autenticar, criarLimiteFalhas, limiteFalhas } from "./auth";
import type { Env } from "./http";

const TOKEN = "token-de-teste";

interface CorpoErro {
  erro: string;
}

const app = new Hono<Env>();

app.use("*", autenticar);

app.get("/protegido", (c) => c.text("ok"));

async function pedir(authorization: string | undefined, ip: string, bindings: Cloudflare.Env = env): Promise<Response> {
  const headers: Record<string, string> = { "CF-Connecting-IP": ip };
  if (authorization !== undefined) headers.Authorization = authorization;
  return await app.request("/protegido", { headers }, bindings);
}

describe("autenticar", () => {
  beforeEach(() => {
    limiteFalhas.limpar();
  });

  it("recusa sem Authorization com 401 nao_autorizado e WWW-Authenticate: Bearer", async () => {
    const resposta = await pedir(undefined, "9.9.9.9");
    expect(resposta.status).toBe(401);
    expect(((await resposta.json()) as CorpoErro).erro).toBe("nao_autorizado");
    expect(resposta.headers.get("WWW-Authenticate")).toBe("Bearer");
  });

  it("recusa token sem o prefixo Bearer e prefixo com dois espaços", async () => {
    for (const authorization of [TOKEN, `Bearer  ${TOKEN}`]) {
      const resposta = await pedir(authorization, "9.9.9.9");
      expect(resposta.status).toBe(401);
      expect(((await resposta.json()) as CorpoErro).erro).toBe("nao_autorizado");
    }
  });

  it("recusa token errado, de mesmo tamanho ou de tamanho diferente", async () => {
    for (const authorization of [`Bearer tokem-de-teste`, `Bearer errado`]) {
      const resposta = await pedir(authorization, "9.9.9.9");
      expect(resposta.status).toBe(401);
      expect(((await resposta.json()) as CorpoErro).erro).toBe("nao_autorizado");
    }
  });

  it("aceita o token certo e o esquema em minúsculas", async () => {
    const certa = await pedir(`Bearer ${TOKEN}`, "7.7.7.1");
    expect(certa.status).toBe(200);
    expect(await certa.text()).toBe("ok");
    const minuscula = await pedir(`bearer ${TOKEN}`, "7.7.7.2");
    expect(minuscula.status).toBe(200);
    expect(await minuscula.text()).toBe("ok");
  });

  it("recusa mesmo com o header certo quando AUTH_TOKEN é vazio", async () => {
    const resposta = await pedir(`Bearer ${TOKEN}`, "6.6.6.6", { ...env, AUTH_TOKEN: "" });
    expect(resposta.status).toBe(401);
    expect(((await resposta.json()) as CorpoErro).erro).toBe("nao_autorizado");
  });

  it("bloqueia o IP após 20 falhas sem afetar os outros", async () => {
    for (let i = 0; i < 20; i += 1) {
      expect((await pedir("Bearer errado", "1.1.1.1")).status).toBe(401);
    }
    const excedida = await pedir("Bearer errado", "1.1.1.1");
    expect(excedida.status).toBe(429);
    expect(excedida.headers.get("Retry-After")).toBe("60");
    expect(((await excedida.json()) as CorpoErro).erro).toBe("limite_excedido");
    expect((await pedir(`Bearer ${TOKEN}`, "1.1.1.1")).status).toBe(429);
    expect((await pedir(`Bearer ${TOKEN}`, "2.2.2.2")).status).toBe(200);
    expect((await pedir("Bearer errado", "2.2.2.2")).status).toBe(401);
  });

  it("não conta acerto como falha", async () => {
    for (let i = 0; i < 19; i += 1) {
      expect((await pedir("Bearer errado", "3.3.3.3")).status).toBe(401);
    }
    expect((await pedir(`Bearer ${TOKEN}`, "3.3.3.3")).status).toBe(200);
    expect((await pedir("Bearer errado", "3.3.3.3")).status).toBe(401);
  });
});

describe("criarLimiteFalhas", () => {
  it("bloqueia só ao atingir o máximo", () => {
    const t = 0;
    const limite = criarLimiteFalhas({ max: 3, janelaMs: 60_000, agora: () => t });
    limite.registrar("a");
    limite.registrar("a");
    expect(limite.bloqueado("a")).toBe(false);
    limite.registrar("a");
    expect(limite.bloqueado("a")).toBe(true);
  });

  it("a janela desliza e as falhas antigas saem sozinhas", () => {
    let t = 0;
    const limite = criarLimiteFalhas({ max: 3, janelaMs: 60_000, agora: () => t });
    limite.registrar("a");
    limite.registrar("a");
    t = 30_000;
    limite.registrar("a");
    expect(limite.bloqueado("a")).toBe(true);
    t = 70_000;
    expect(limite.bloqueado("a")).toBe(false);
    limite.registrar("a");
    limite.registrar("a");
    expect(limite.bloqueado("a")).toBe(true);
  });

  it("as chaves são independentes", () => {
    const t = 0;
    const limite = criarLimiteFalhas({ max: 2, janelaMs: 60_000, agora: () => t });
    limite.registrar("a");
    limite.registrar("a");
    limite.registrar("b");
    expect(limite.bloqueado("a")).toBe(true);
    expect(limite.bloqueado("b")).toBe(false);
    expect(limite.bloqueado("c")).toBe(false);
  });

  it("limpar desbloqueia todas as chaves", () => {
    const t = 0;
    const limite = criarLimiteFalhas({ max: 1, janelaMs: 60_000, agora: () => t });
    limite.registrar("a");
    expect(limite.bloqueado("a")).toBe(true);
    limite.limpar();
    expect(limite.bloqueado("a")).toBe(false);
  });

  it("esvazia o mapa quando ele passa de 10.000 chaves", () => {
    const t = 0;
    const limite = criarLimiteFalhas({ max: 2, janelaMs: 60_000, agora: () => t });
    for (let i = 0; i < 10_002; i += 1) {
      limite.registrar(`k${i}`);
    }
    expect(limite.bloqueado("k0")).toBe(false);
    limite.registrar("k10001");
    expect(limite.bloqueado("k10001")).toBe(true);
  });
});
