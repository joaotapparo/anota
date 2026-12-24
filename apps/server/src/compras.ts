import { ItemCompraCriacaoSchema, ItemCompraPatchSchema, LancamentoCriacaoSchema, paraIso, type ItemCompra, type Lancamento } from "@anota/shared";
import { Hono } from "hono";
import { z } from "zod";
import { ITENS_COMPRA, LANCAMENTOS, buscar, carimbo, gravar, inserir, linhaFinanceira, objetoFinanceiro } from "./financas";
import { falha, lerCorpo, uuidDoParametro, type Env } from "./http";
import type { LinhaGenerica } from "./registros";

const FecharSchema = z.strictObject({ transaction: LancamentoCriacaoSchema.nullable().default(null) });

export const rotasCompras: Hono<Env> = new Hono<Env>();

rotasCompras.get("/", async (c) => {
  const { results } = await c.env.DB.prepare(`SELECT ${ITENS_COMPRA.colunas.join(", ")} FROM shopping_items WHERE deleted_at IS NULL AND closed_at IS NULL ORDER BY created_at, id`).all<LinhaGenerica>();
  return c.json({ shopping_items: results.map((l) => objetoFinanceiro(ITENS_COMPRA, l)) });
});

rotasCompras.post("/", async (c) => {
  const corpo = await lerCorpo(c, ItemCompraCriacaoSchema);
  if (corpo instanceof Response) return corpo;
  if ((await c.env.DB.prepare("SELECT id FROM shopping_items WHERE id = ?").bind(corpo.id).first()) !== null) return falha(c, 409, "conflito");
  const agora = paraIso(Date.now());
  const item: ItemCompra = { ...corpo, checked_at: null, closed_at: null, created_at: agora, updated_at: agora, deleted_at: null };
  await inserir(c.env.DB, ITENS_COMPRA, { ...item });
  return c.json(item, 201);
});

rotasCompras.post("/fechar", async (c) => {
  const corpo = await lerCorpo(c, FecharSchema);
  if (corpo instanceof Response) return corpo;
  const db = c.env.DB;
  const agora = paraIso(Date.now());
  const operacoes = [db.prepare("UPDATE shopping_items SET closed_at = ?1, updated_at = MAX(?1, updated_at) WHERE deleted_at IS NULL AND closed_at IS NULL AND checked_at IS NOT NULL").bind(agora)];
  const novo = corpo.transaction;
  let lancamento: Lancamento | null = null;
  if (novo !== null) {
    if ((await db.prepare("SELECT id FROM transactions WHERE id = ?").bind(novo.id).first()) !== null) return falha(c, 409, "conflito");
    if ((await db.prepare("SELECT id FROM accounts WHERE deleted_at IS NULL AND id = ?").bind(novo.account_id).first()) === null) return falha(c, 400, "referencia_invalida", { campo: "account_id" });
    if (novo.category_id !== null && (await db.prepare("SELECT id FROM categories WHERE deleted_at IS NULL AND id = ?").bind(novo.category_id).first()) === null) return falha(c, 400, "referencia_invalida", { campo: "category_id" });
    lancamento = { ...novo, source: "manual", recurring_id: null, recurring_period: null, created_at: agora, updated_at: agora, deleted_at: null };
    const linha = linhaFinanceira(LANCAMENTOS, { ...lancamento });
    operacoes.push(db.prepare(`INSERT INTO transactions (${LANCAMENTOS.colunas.join(", ")}) VALUES (${LANCAMENTOS.colunas.map(() => "?").join(", ")})`).bind(...LANCAMENTOS.colunas.map((x) => linha[x] ?? null)));
  }
  const [fechados] = await db.batch(operacoes);
  return c.json({ fechados: fechados?.meta.changes ?? 0, transaction: lancamento });
});

rotasCompras.patch("/:id", async (c) => {
  const id = uuidDoParametro(c, "id");
  if (id instanceof Response) return id;
  const corpo = await lerCorpo(c, ItemCompraPatchSchema);
  if (corpo instanceof Response) return corpo;
  const linha = await buscar(c.env.DB, ITENS_COMPRA, id);
  if (linha === null) return falha(c, 404, "nao_encontrado");
  const atual = objetoFinanceiro(ITENS_COMPRA, linha) as unknown as ItemCompra;
  const updated_at = carimbo(atual.updated_at);
  const item: ItemCompra = {
    ...atual,
    title: corpo.title ?? atual.title,
    quantity: corpo.quantity ?? atual.quantity,
    checked_at: corpo.checked === undefined ? atual.checked_at : corpo.checked ? (atual.checked_at ?? updated_at) : null,
    closed_at: corpo.closed === undefined ? atual.closed_at : corpo.closed ? (atual.closed_at ?? updated_at) : null,
    updated_at,
  };
  await gravar(c.env.DB, ITENS_COMPRA, { ...item });
  return c.json(item);
});

rotasCompras.delete("/:id", async (c) => {
  const id = uuidDoParametro(c, "id");
  if (id instanceof Response) return id;
  const linha = await buscar(c.env.DB, ITENS_COMPRA, id);
  if (linha === null) return falha(c, 404, "nao_encontrado");
  const agora = carimbo(linha.updated_at);
  await c.env.DB.prepare("UPDATE shopping_items SET deleted_at = ?1, updated_at = ?1 WHERE id = ?2").bind(agora, id).run();
  return c.body(null, 204);
});
