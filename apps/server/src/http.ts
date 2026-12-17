import { Uuidv7Schema } from "@anota/shared";
import type { Context } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import type { ZodType } from "zod";
import { z } from "zod";

export type Env = { Bindings: Cloudflare.Env };

export function falha(c: Context<Env>, status: ContentfulStatusCode, erro: string, detalhes?: unknown): Response {
  return c.json(detalhes === undefined ? { erro } : { erro, detalhes }, status);
}

function validar<T>(c: Context<Env>, schema: ZodType<T, unknown>, bruto: unknown, erro: string): T | Response {
  const resultado = schema.safeParse(bruto);
  return resultado.success ? resultado.data : falha(c, 400, erro, z.treeifyError(resultado.error));
}

export async function lerCorpo<T>(c: Context<Env>, schema: ZodType<T, unknown>): Promise<T | Response> {
  let bruto: unknown;
  try {
    bruto = await c.req.json();
  } catch {
    return falha(c, 400, "corpo_invalido");
  }
  return validar(c, schema, bruto, "corpo_invalido");
}

export async function lerConsulta<T>(c: Context<Env>, schema: ZodType<T, unknown>): Promise<T | Response> {
  const consulta = Object.fromEntries(new URL(c.req.url).searchParams);
  return validar(c, schema, consulta, "consulta_invalida");
}

export function uuidDoParametro(c: Context<Env>, nome: string): string | Response {
  const valor = c.req.param(nome) ?? "";
  return Uuidv7Schema.safeParse(valor).success ? valor : falha(c, 400, "parametro_invalido");
}

export function agoraMs(): number {
  return Date.now();
}

export function atualizado(agora: number, anterior: number | null): number {
  return anterior === null ? agora : Math.max(agora, anterior + 1);
}
