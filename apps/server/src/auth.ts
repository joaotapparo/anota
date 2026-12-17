import type { MiddlewareHandler } from "hono";
import { createMiddleware } from "hono/factory";
import { falha, type Env } from "./http";

export interface LimiteFalhas {
  registrar(chave: string): void;
  bloqueado(chave: string): boolean;
  limpar(): void;
}

const MAX_CHAVES = 10_000;

export function criarLimiteFalhas(opcoes: { max: number; janelaMs: number; agora: () => number }): LimiteFalhas {
  const falhas = new Map<string, number[]>();

  return {
    registrar(chave: string): void {
      const agora = opcoes.agora();
      const corte = agora - opcoes.janelaMs;
      for (const [k, lista] of falhas) {
        const vivas = lista.filter((instante) => instante > corte);
        if (vivas.length === 0) falhas.delete(k);
        else falhas.set(k, vivas);
      }
      if (falhas.size > MAX_CHAVES) falhas.clear();
      const lista = falhas.get(chave);
      if (lista) lista.push(agora);
      else falhas.set(chave, [agora]);
    },
    bloqueado(chave: string): boolean {
      const lista = falhas.get(chave);
      if (!lista) return false;
      const corte = opcoes.agora() - opcoes.janelaMs;
      const vivas = lista.filter((instante) => instante > corte);
      falhas.set(chave, vivas);
      return vivas.length >= opcoes.max;
    },
    limpar(): void {
      falhas.clear();
    },
  };
}

export const limiteFalhas: LimiteFalhas = criarLimiteFalhas({ max: 20, janelaMs: 60_000, agora: Date.now });

async function tokensIguais(recebido: string, esperado: string): Promise<boolean> {
  const codificador = new TextEncoder();
  const [hashRecebido, hashEsperado] = await Promise.all([
    crypto.subtle.digest("SHA-256", codificador.encode(recebido)),
    crypto.subtle.digest("SHA-256", codificador.encode(esperado)),
  ]);
  const bytesRecebidos = new Uint8Array(hashRecebido);
  const bytesEsperados = new Uint8Array(hashEsperado);
  let xor = 0;
  for (let i = 0; i < bytesRecebidos.length; i += 1) {
    const byteRecebido = bytesRecebidos[i];
    const byteEsperado = bytesEsperados[i];
    if (byteRecebido === undefined || byteEsperado === undefined) return false;
    xor |= byteRecebido ^ byteEsperado;
  }
  return xor === 0;
}

export const autenticar: MiddlewareHandler<Env> = createMiddleware<Env>(async (c, next) => {
  const chave = c.req.header("CF-Connecting-IP") ?? "sem-ip";
  if (limiteFalhas.bloqueado(chave)) {
    c.header("Retry-After", "60");
    return falha(c, 429, "limite_excedido");
  }
  const casa = /^Bearer (\S+)$/i.exec(c.req.header("Authorization") ?? "");
  const recebido = casa?.[1];
  const valido = recebido !== undefined && c.env.AUTH_TOKEN.length > 0 && (await tokensIguais(recebido, c.env.AUTH_TOKEN));
  if (!valido) {
    limiteFalhas.registrar(chave);
    c.header("WWW-Authenticate", "Bearer");
    return falha(c, 401, "nao_autorizado");
  }
  await next();
});
