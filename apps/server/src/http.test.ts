import { AreaCriacaoSchema, uuidv7 } from "@anota/shared";
import { Hono } from "hono";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { atualizado, lerConsulta, lerCorpo, uuidDoParametro, type Env } from "./http";

interface CorpoErro {
  erro: string;
  detalhes?: unknown;
}

const app = new Hono<Env>();

app.post("/corpo", async (c) => {
  const corpo = await lerCorpo(c, AreaCriacaoSchema);
  if (corpo instanceof Response) return corpo;
  return c.json(corpo);
});

app.get("/consulta", async (c) => {
  const consulta = await lerConsulta(c, z.strictObject({ view: z.enum(["inbox", "today"]), tz: z.coerce.number().int().optional() }));
  if (consulta instanceof Response) return consulta;
  return c.json(consulta);
});

app.get("/id/:id", (c) => {
  const id = uuidDoParametro(c, "id");
  if (id instanceof Response) return id;
  return c.text(id);
});

const erroDe = async (resposta: Response): Promise<CorpoErro> => (await resposta.json()) as CorpoErro;

describe("lerCorpo", () => {
  it("devolve os dados validados com os padrões aplicados", async () => {
    const resposta = await app.request("/corpo", { method: "POST", body: JSON.stringify({ id: uuidv7(), name: "  Trabalho  " }) });
    expect(resposta.status).toBe(200);
    expect(((await resposta.json()) as { name: string }).name).toBe("Trabalho");
  });

  it("responde 400 corpo_invalido para JSON inválido ou vazio", async () => {
    for (const body of ["{nao é json", ""]) {
      const resposta = await app.request("/corpo", { method: "POST", body });
      expect(resposta.status).toBe(400);
      expect(await erroDe(resposta)).toEqual({ erro: "corpo_invalido" });
    }
  });

  it("responde 400 com detalhes quando o schema rejeita", async () => {
    const resposta = await app.request("/corpo", { method: "POST", body: JSON.stringify({ id: "x", extra: 1 }) });
    expect(resposta.status).toBe(400);
    const corpo = await erroDe(resposta);
    expect(corpo.erro).toBe("corpo_invalido");
    expect(corpo.detalhes).toHaveProperty("properties");
  });
});

describe("lerConsulta", () => {
  it("devolve os parâmetros convertidos", async () => {
    const resposta = await app.request("/consulta?view=today&tz=-180");
    expect(await resposta.json()).toEqual({ view: "today", tz: -180 });
  });

  it("responde 400 consulta_invalida quando falta ou sobra parâmetro", async () => {
    for (const caminho of ["/consulta", "/consulta?view=hoje", "/consulta?view=inbox&outro=1"]) {
      const resposta = await app.request(caminho);
      expect(resposta.status).toBe(400);
      expect(await erroDe(resposta)).toHaveProperty("erro", "consulta_invalida");
    }
  });
});

describe("uuidDoParametro", () => {
  it("aceita um UUIDv7 e rejeita o resto com 400 parametro_invalido", async () => {
    const id = uuidv7();
    expect(await (await app.request(`/id/${id}`)).text()).toBe(id);
    for (const caminho of ["/id/1", "/id/01a283df-9e00-4000-8000-000000000006"]) {
      const resposta = await app.request(caminho);
      expect(resposta.status).toBe(400);
      expect(await erroDe(resposta)).toEqual({ erro: "parametro_invalido" });
    }
  });
});

describe("atualizado", () => {
  it("é estritamente maior que o anterior", () => {
    expect(atualizado(1000, null)).toBe(1000);
    expect(atualizado(1000, 900)).toBe(1000);
    expect(atualizado(1000, 1000)).toBe(1001);
    expect(atualizado(1000, 5000)).toBe(5001);
  });
});
