import {
  AjusteCriacaoSchema,
  AjustePatchSchema,
  AjusteSchema,
  CategoriaCriacaoSchema,
  CategoriaPatchSchema,
  CategoriaSchema,
  ConciliacaoSchema,
  ContaCriacaoSchema,
  ContaPatchSchema,
  ContaSchema,
  DiaSchema,
  LancamentoCriacaoSchema,
  LancamentoPatchSchema,
  LancamentoSchema,
  MesSchema,
  OrcamentoPutSchema,
  RecorrenteCriacaoSchema,
  RecorrentePatchSchema,
  RecorrenteSchema,
  Uuidv7Schema,
  diaLocal,
  doIso,
  paraIso,
  uuidv7,
  vencida,
  VALOR_ESTIMADO,
  type Ajuste,
  type Orcamento,
  type Recorrente,
} from "@anota/shared";
import type { Context } from "hono";
import { Hono } from "hono";
import type { ZodType } from "zod";
import { z } from "zod";
import { gerarContas } from "./contas";
import { atualizado, falha, lerConsulta, lerCorpo, uuidDoParametro, type Env } from "./http";
import type { LinhaGenerica } from "./registros";

type Valor = string | number | null;
type Objeto = Record<string, unknown>;

export interface TabelaFinanceira {
  chave: "accounts" | "categories" | "transactions" | "budgets" | "recurring_transactions" | "balance_adjustments" | "shopping_items" | "task_details" | "day_plans" | "career_worlds" | "career_phases" | "career_jobs" | "career_requirements" | "career_goals" | "career_targets" | "career_search";
  tabela: string;
  colunas: string[];
  booleanos: string[];
  listas: string[];
}

function definir(chave: TabelaFinanceira["chave"], colunas: string, booleanos: string[] = [], listas: string[] = []): TabelaFinanceira {
  return { chave, tabela: chave, colunas: colunas.split(", "), booleanos, listas };
}

const TS = "created_at, updated_at, deleted_at";

export const CONTAS = definir("accounts", `id, name, sort, archived, ${TS}`, ["archived"]);
export const CATEGORIAS = definir("categories", `id, name, icon, color, sort, ${TS}`);
export const LANCAMENTOS = definir(
  "transactions",
  `id, account_id, category_id, kind, amount_cents, description, notes, day, source, recurring_id, recurring_period, reimbursable_by, reimbursed_on, card_statement, ${TS}`
);
export const ORCAMENTOS = definir("budgets", `id, category_id, monthly_limit_cents, ${TS}`);
export const RECORRENTES = definir(
  "recurring_transactions",
  `id, description, amount_cents, kind, account_id, category_id, frequency, day_of_month, day_of_week, month, start_day, end_day, active, as_task, variable, ${TS}`,
  ["active", "as_task", "variable"]
);
export const AJUSTES = definir("balance_adjustments", `id, account_id, day, amount_cents, note, ${TS}`);

export const ITENS_COMPRA = definir("shopping_items", `id, title, quantity, checked_at, closed_at, ${TS}`);

export const DETALHES = definir(
  "task_details",
  `id, minutes, kind, place, next_step, steps, occurrence, step, wait_until, postponed, postponed_on, hidden_until, sessions, bill_id, paid_cents, ${TS}`,
  [],
  ["steps"]
);
export const PLANOS_DO_DIA = definir("day_plans", `id, day, task_ids, accepted_at, closed_at, ${TS}`, [], ["task_ids"]);

export const MUNDOS = definir("career_worlds", `id, sort, name, title, start_day, end_day, ready_when, ${TS}`);
export const FASES = definir(
  "career_phases",
  `id, world_id, sort, title, due_day, tasks, exchange, exchange_max, progress, compensated, review, reviewed_on, done_on, ${TS}`,
  [],
  ["tasks", "progress", "review"]
);
export const VAGAS = definir("career_jobs", `id, company, role, score, deadline, mode, reason, url, requirement_ids, source, area, level, place, certs, posted_on, seen_on, closed_on, confirmed, target_id, resume_ready, skipped_on, later_on, stage, sent_on, interviewed_on, ${TS}`, ["confirmed", "resume_ready"], ["requirement_ids"]);
export const REQUISITOS = definir("career_requirements", `id, title, jobs, level, terms, proof, ${TS}`, [], ["terms"]);
export const ALVOS = definir("career_goals", `id, kind, title, value, sort, ${TS}`);
export const METAS_FIXAS = definir("career_targets", `id, company, role, sort, names, requirement_ids, ${TS}`, [], ["names", "requirement_ids"]);
export const BUSCA = definir("career_search", `id, cities, day, step, position, found, added, closed, infra, finished_at, last_day, error, ${TS}`, [], ["cities"]);

export const TABELAS_FINANCEIRAS: TabelaFinanceira[] = [CONTAS, CATEGORIAS, LANCAMENTOS, ORCAMENTOS, RECORRENTES, AJUSTES, ITENS_COMPRA, DETALHES, PLANOS_DO_DIA, MUNDOS, FASES, VAGAS, REQUISITOS, ALVOS, METAS_FIXAS, BUSCA];

export function linhaFinanceira(t: TabelaFinanceira, objeto: Objeto): LinhaGenerica {
  const linha: LinhaGenerica = {};
  for (const coluna of t.colunas) {
    const valor = objeto[coluna];
    linha[coluna] = t.listas.includes(coluna) ? JSON.stringify(valor ?? []) : t.booleanos.includes(coluna) ? (valor === true ? 1 : 0) : ((valor ?? null) as Valor);
  }
  return linha;
}

export function objetoFinanceiro(t: TabelaFinanceira, linha: LinhaGenerica): Objeto {
  const objeto: Objeto = {};
  for (const coluna of t.colunas) {
    const valor = linha[coluna] ?? null;
    objeto[coluna] = t.listas.includes(coluna) ? (JSON.parse(String(valor ?? "[]")) as unknown) : t.booleanos.includes(coluna) ? valor === 1 : valor;
  }
  return objeto;
}

export function carimbo(anterior: unknown): string {
  return paraIso(atualizado(Date.now(), doIso(String(anterior)) ?? Date.now()));
}

export async function buscar(db: D1Database, t: TabelaFinanceira, id: string): Promise<LinhaGenerica | null> {
  return db.prepare(`SELECT ${t.colunas.join(", ")} FROM ${t.tabela} WHERE deleted_at IS NULL AND id = ?`).bind(id).first<LinhaGenerica>();
}

export async function inserir(db: D1Database, t: TabelaFinanceira, objeto: Objeto): Promise<void> {
  const linha = linhaFinanceira(t, objeto);
  await db
    .prepare(`INSERT INTO ${t.tabela} (${t.colunas.join(", ")}) VALUES (${t.colunas.map(() => "?").join(", ")})`)
    .bind(...t.colunas.map((c) => linha[c] ?? null))
    .run();
}

export async function gravar(db: D1Database, t: TabelaFinanceira, objeto: Objeto): Promise<void> {
  const linha = linhaFinanceira(t, objeto);
  const colunas = t.colunas.filter((c) => c !== "id");
  await db
    .prepare(`UPDATE ${t.tabela} SET ${colunas.map((c) => `${c} = ?`).join(", ")} WHERE id = ?`)
    .bind(...colunas.map((c) => linha[c] ?? null), objeto.id as string)
    .run();
}

interface Referencia {
  campo: string;
  tabela: TabelaFinanceira;
}

async function referenciaQuebrada(db: D1Database, refs: Referencia[], objeto: Objeto): Promise<string | null> {
  for (const ref of refs) {
    const valor = objeto[ref.campo];
    if (valor === null || valor === undefined) continue;
    const achou = await db.prepare(`SELECT id FROM ${ref.tabela.tabela} WHERE deleted_at IS NULL AND id = ?`).bind(valor as string).first();
    if (achou === null) return ref.campo;
  }
  return null;
}

interface Recurso {
  t: TabelaFinanceira;
  criacao: ZodType<Objeto, unknown>;
  patch: ZodType<Objeto, unknown>;
  completo: ZodType<unknown, unknown>;
  refs: Referencia[];
  ordem: string;
  extras?: Objeto;
  ajustar?: (anterior: Objeto, corpo: Objeto) => Objeto;
  depois?: (db: D1Database) => Promise<void>;
  lista?: (c: Context<Env>) => Promise<{ condicoes: string[]; vinculos: Valor[] } | Response>;
}

function rotasDe(r: Recurso): Hono<Env> {
  const rotas = new Hono<Env>();
  const nome = r.t.chave;

  rotas.post("/", async (c) => {
    const corpo = await lerCorpo(c, r.criacao);
    if (corpo instanceof Response) return corpo;
    const db = c.env.DB;
    if ((await db.prepare(`SELECT id FROM ${r.t.tabela} WHERE id = ?`).bind(corpo.id as string).first()) !== null) return falha(c, 409, "conflito");
    const quebrada = await referenciaQuebrada(db, r.refs, corpo);
    if (quebrada !== null) return falha(c, 400, "referencia_invalida", { campo: quebrada });
    const agora = paraIso(Date.now());
    const objeto = { ...r.extras, ...corpo, created_at: agora, updated_at: agora, deleted_at: null };
    await inserir(db, r.t, objeto);
    return c.json(objeto, 201);
  });

  rotas.get("/", async (c) => {
    const filtro = r.lista === undefined ? { condicoes: [], vinculos: [] } : await r.lista(c);
    if (filtro instanceof Response) return filtro;
    const condicoes = ["deleted_at IS NULL", ...filtro.condicoes];
    const { results } = await c.env.DB.prepare(`SELECT ${r.t.colunas.join(", ")} FROM ${r.t.tabela} WHERE ${condicoes.join(" AND ")} ORDER BY ${r.ordem}`)
      .bind(...filtro.vinculos)
      .all<LinhaGenerica>();
    return c.json({ [nome]: results.map((linha) => objetoFinanceiro(r.t, linha)) });
  });

  rotas.patch("/:id", async (c) => {
    const id = uuidDoParametro(c, "id");
    if (id instanceof Response) return id;
    const corpo = await lerCorpo(c, r.patch);
    if (corpo instanceof Response) return corpo;
    const db = c.env.DB;
    const anterior = await buscar(db, r.t, id);
    if (anterior === null) return falha(c, 404, "nao_encontrado");
    const objeto = { ...objetoFinanceiro(r.t, anterior), ...corpo, ...r.ajustar?.(anterior, corpo), updated_at: carimbo(anterior.updated_at) };
    const valido = r.completo.safeParse(objeto);
    if (!valido.success) return falha(c, 400, "corpo_invalido", z.treeifyError(valido.error));
    const quebrada = await referenciaQuebrada(db, r.refs, corpo);
    if (quebrada !== null) return falha(c, 400, "referencia_invalida", { campo: quebrada });
    await gravar(db, r.t, objeto);
    await r.depois?.(db);
    return c.json(objeto);
  });

  rotas.delete("/:id", async (c) => {
    const id = uuidDoParametro(c, "id");
    if (id instanceof Response) return id;
    const anterior = await buscar(c.env.DB, r.t, id);
    if (anterior === null) return falha(c, 404, "nao_encontrado");
    const data = carimbo(anterior.updated_at);
    await c.env.DB.prepare(`UPDATE ${r.t.tabela} SET deleted_at = ?, updated_at = ? WHERE id = ?`).bind(data, data, id).run();
    await r.depois?.(c.env.DB);
    return c.body(null, 204);
  });

  return rotas;
}

const ConsultaLancamentosSchema = z.strictObject({
  mes: MesSchema.optional(),
  de: DiaSchema.optional(),
  ate: DiaSchema.optional(),
  account_id: Uuidv7Schema.optional(),
  category_id: Uuidv7Schema.optional(),
});

async function filtroLancamentos(c: Context<Env>): Promise<{ condicoes: string[]; vinculos: Valor[] } | Response> {
  const consulta = await lerConsulta(c, ConsultaLancamentosSchema);
  if (consulta instanceof Response) return consulta;
  const condicoes: string[] = [];
  const vinculos: Valor[] = [];
  const adicionar = (condicao: string, valor: Valor | undefined): void => {
    if (valor === undefined) return;
    condicoes.push(condicao);
    vinculos.push(valor);
  };
  adicionar("substr(day, 1, 7) = ?", consulta.mes);
  adicionar("day >= ?", consulta.de);
  adicionar("day <= ?", consulta.ate);
  adicionar("account_id = ?", consulta.account_id);
  adicionar("category_id = ?", consulta.category_id);
  return { condicoes, vinculos };
}

export async function acertarEstimativas(db: D1Database): Promise<void> {
  const { results } = await db.prepare("SELECT id, amount_cents, updated_at FROM recurring_transactions WHERE deleted_at IS NULL AND variable = 1").all<{ id: string; amount_cents: number; updated_at: string }>();
  for (const r of results) {
    const ultimos = await db
      .prepare("SELECT amount_cents FROM transactions WHERE deleted_at IS NULL AND recurring_id = ? AND notes != ? ORDER BY recurring_period DESC LIMIT 3")
      .bind(r.id, VALOR_ESTIMADO)
      .all<{ amount_cents: number }>();
    if (ultimos.results.length === 0) continue;
    const media = Math.round(ultimos.results.reduce((s, l) => s + l.amount_cents, 0) / ultimos.results.length);
    if (media !== r.amount_cents) await db.prepare("UPDATE recurring_transactions SET amount_cents = ?, updated_at = ? WHERE id = ?").bind(media, carimbo(r.updated_at), r.id).run();
  }
}

const conta: Referencia = { campo: "account_id", tabela: CONTAS };
const categoria: Referencia = { campo: "category_id", tabela: CATEGORIAS };

export const rotasContas = rotasDe({ t: CONTAS, criacao: ContaCriacaoSchema, patch: ContaPatchSchema, completo: ContaSchema, refs: [], ordem: "sort, name, id" });
export const rotasCategorias = rotasDe({ t: CATEGORIAS, criacao: CategoriaCriacaoSchema, patch: CategoriaPatchSchema, completo: CategoriaSchema, refs: [], ordem: "sort, name, id" });
export const rotasLancamentos = rotasDe({
  t: LANCAMENTOS,
  criacao: LancamentoCriacaoSchema,
  patch: LancamentoPatchSchema,
  completo: LancamentoSchema,
  refs: [conta, categoria],
  ordem: "day DESC, created_at DESC, id DESC",
  extras: { source: "manual", recurring_id: null, recurring_period: null },
  ajustar: (anterior, corpo) => (anterior.notes === VALOR_ESTIMADO && corpo.amount_cents !== undefined && corpo.notes === undefined ? { notes: "" } : {}),
  depois: acertarEstimativas,
  lista: filtroLancamentos,
});
export const rotasRecorrentes = rotasDe({
  t: RECORRENTES,
  criacao: RecorrenteCriacaoSchema,
  patch: RecorrentePatchSchema,
  completo: RecorrenteSchema,
  refs: [conta, categoria],
  ordem: "description, id",
});
export const rotasAjustes = rotasDe({
  t: AJUSTES,
  criacao: AjusteCriacaoSchema,
  patch: AjustePatchSchema,
  completo: AjusteSchema,
  refs: [conta],
  ordem: "day DESC, created_at DESC, id DESC",
});

export async function saldoDaConta(db: D1Database, contaId: string): Promise<number> {
  const linha = await db
    .prepare(
      `SELECT
        (SELECT COALESCE(SUM(CASE kind WHEN 'income' THEN amount_cents ELSE -amount_cents END), 0) FROM transactions WHERE deleted_at IS NULL AND account_id = ?1)
        + (SELECT COALESCE(SUM(amount_cents), 0) FROM transactions WHERE deleted_at IS NULL AND account_id = ?1 AND kind = 'expense' AND reimbursed_on IS NOT NULL)
        + (SELECT COALESCE(SUM(amount_cents), 0) FROM balance_adjustments WHERE deleted_at IS NULL AND account_id = ?1) AS saldo`
    )
    .bind(contaId)
    .first<{ saldo: number }>();
  return linha?.saldo ?? 0;
}

export async function gerarRecorrentes(db: D1Database, hoje: string): Promise<number> {
  const { results } = await db
    .prepare(`SELECT ${RECORRENTES.colunas.join(", ")} FROM recurring_transactions WHERE deleted_at IS NULL AND active = 1 AND start_day <= ?1 AND (end_day IS NULL OR end_day >= ?1)`)
    .bind(hoje)
    .all<LinhaGenerica>();
  const agora = paraIso(Date.now());
  const insercoes: D1PreparedStatement[] = [];
  for (const linha of results) {
    const regra = objetoFinanceiro(RECORRENTES, linha) as unknown as Recorrente;
    const p = vencida(regra, hoje);
    if (p === null || regra.as_task) continue;
    const lancamento = linhaFinanceira(LANCAMENTOS, {
      id: uuidv7(),
      account_id: regra.account_id,
      category_id: regra.category_id,
      kind: regra.kind,
      amount_cents: regra.amount_cents,
      description: regra.description,
      notes: regra.variable ? VALOR_ESTIMADO : "",
      day: p.vencimento,
      source: "recurring",
      recurring_id: regra.id,
      recurring_period: p.periodo,
      reimbursable_by: null,
      reimbursed_on: null,
      card_statement: null,
      created_at: agora,
      updated_at: agora,
      deleted_at: null,
    });
    insercoes.push(
      db
        .prepare(`INSERT INTO transactions (${LANCAMENTOS.colunas.join(", ")}) VALUES (${LANCAMENTOS.colunas.map(() => "?").join(", ")}) ON CONFLICT (recurring_id, recurring_period) DO NOTHING`)
        .bind(...LANCAMENTOS.colunas.map((c) => lancamento[c] ?? null))
    );
  }
  if (insercoes.length === 0) return 0;
  const resultados = await db.batch(insercoes);
  return resultados.filter((r) => r.meta.changes > 0).length;
}

const TzSchema = z.coerce.number().int().min(-720).max(840).default(-180);
const ConsultaResumoSchema = z.strictObject({ mes: MesSchema.optional(), tz: TzSchema });

export const rotasFinancas: Hono<Env> = new Hono<Env>();

rotasFinancas.route("/contas", rotasContas);
rotasFinancas.route("/categorias", rotasCategorias);
rotasFinancas.route("/lancamentos", rotasLancamentos);
rotasFinancas.route("/recorrentes", rotasRecorrentes);
rotasFinancas.route("/ajustes", rotasAjustes);

rotasFinancas.get("/resumo", async (c) => {
  const consulta = await lerConsulta(c, ConsultaResumoSchema);
  if (consulta instanceof Response) return consulta;
  const db = c.env.DB;
  const hoje = diaLocal(Date.now(), consulta.tz);
  const gerados = await gerarRecorrentes(db, hoje);
  const tarefas_criadas = await gerarContas(db, hoje, consulta.tz);
  const mes = consulta.mes ?? hoje.slice(0, 7);
  const [contas, totais, porCategoria, metas, aReceber] = await db.batch([
    db.prepare(`SELECT ${CONTAS.colunas.join(", ")} FROM accounts WHERE deleted_at IS NULL ORDER BY sort, name, id`),
    db.prepare(
      `SELECT COALESCE(SUM(CASE WHEN kind = 'income' THEN amount_cents ELSE 0 END), 0) AS entradas,
              COALESCE(SUM(CASE WHEN kind = 'expense' AND reimbursable_by IS NULL THEN amount_cents ELSE 0 END), 0) AS saidas
       FROM transactions WHERE deleted_at IS NULL AND substr(day, 1, 7) = ?`
    ).bind(mes),
    db.prepare(
      `SELECT category_id, SUM(amount_cents) AS gasto FROM transactions
       WHERE deleted_at IS NULL AND kind = 'expense' AND reimbursable_by IS NULL AND substr(day, 1, 7) = ? GROUP BY category_id ORDER BY gasto DESC`
    ).bind(mes),
    db.prepare(`SELECT ${ORCAMENTOS.colunas.join(", ")} FROM budgets WHERE deleted_at IS NULL`),
    db.prepare(`SELECT COALESCE(SUM(amount_cents), 0) AS total FROM transactions WHERE deleted_at IS NULL AND kind = 'expense' AND reimbursable_by IS NOT NULL AND reimbursed_on IS NULL`),
  ]);
  const linhasContas = (contas?.results ?? []) as LinhaGenerica[];
  const saldos = await Promise.all(linhasContas.map((l) => saldoDaConta(db, String(l.id))));
  const gastos = new Map(((porCategoria?.results ?? []) as { category_id: string | null; gasto: number }[]).map((l) => [l.category_id, l.gasto]));
  const total = (totais?.results?.[0] ?? { entradas: 0, saidas: 0 }) as { entradas: number; saidas: number };
  return c.json({
    mes,
    gerados,
    tarefas_criadas,
    contas: linhasContas.map((l, i) => ({ ...objetoFinanceiro(CONTAS, l), saldo_cents: saldos[i] ?? 0 })),
    entradas_cents: total.entradas,
    saidas_cents: total.saidas,
    a_receber_cents: ((aReceber?.results?.[0] ?? { total: 0 }) as { total: number }).total,
    categorias: [...gastos.entries()].map(([category_id, gasto_cents]) => ({ category_id, gasto_cents })),
    metas: ((metas?.results ?? []) as LinhaGenerica[]).map((l) => {
      const meta = objetoFinanceiro(ORCAMENTOS, l) as unknown as Orcamento;
      return { ...meta, gasto_cents: gastos.get(meta.category_id) ?? 0 };
    }),
  });
});

rotasFinancas.put("/metas/:categoria", async (c) => {
  const categoriaId = uuidDoParametro(c, "categoria");
  if (categoriaId instanceof Response) return categoriaId;
  const corpo = await lerCorpo(c, OrcamentoPutSchema);
  if (corpo instanceof Response) return corpo;
  const db = c.env.DB;
  if ((await referenciaQuebrada(db, [categoria], { category_id: categoriaId })) !== null) return falha(c, 400, "referencia_invalida", { campo: "category_id" });
  const existente = await db.prepare(`SELECT ${ORCAMENTOS.colunas.join(", ")} FROM budgets WHERE category_id = ?`).bind(categoriaId).first<LinhaGenerica>();
  if (existente === null) {
    const agora = paraIso(Date.now());
    const meta: Orcamento = { id: uuidv7(), category_id: categoriaId, monthly_limit_cents: corpo.monthly_limit_cents, created_at: agora, updated_at: agora, deleted_at: null };
    await inserir(db, ORCAMENTOS, meta as unknown as Objeto);
    return c.json(meta, 201);
  }
  const meta: Orcamento = {
    ...(objetoFinanceiro(ORCAMENTOS, existente) as unknown as Orcamento),
    monthly_limit_cents: corpo.monthly_limit_cents,
    updated_at: carimbo(existente.updated_at),
    deleted_at: null,
  };
  await gravar(db, ORCAMENTOS, meta as unknown as Objeto);
  return c.json(meta);
});

rotasFinancas.delete("/metas/:categoria", async (c) => {
  const categoriaId = uuidDoParametro(c, "categoria");
  if (categoriaId instanceof Response) return categoriaId;
  const existente = await c.env.DB.prepare("SELECT updated_at FROM budgets WHERE deleted_at IS NULL AND category_id = ?").bind(categoriaId).first<{ updated_at: string }>();
  if (existente === null) return falha(c, 404, "nao_encontrado");
  const data = carimbo(existente.updated_at);
  await c.env.DB.prepare("UPDATE budgets SET deleted_at = ?, updated_at = ? WHERE category_id = ?").bind(data, data, categoriaId).run();
  return c.body(null, 204);
});

rotasFinancas.post("/conciliar", async (c) => {
  const corpo = await lerCorpo(c, ConciliacaoSchema);
  if (corpo instanceof Response) return corpo;
  const db = c.env.DB;
  if ((await db.prepare("SELECT id FROM balance_adjustments WHERE id = ?").bind(corpo.id).first()) !== null) return falha(c, 409, "conflito");
  if ((await referenciaQuebrada(db, [conta], corpo)) !== null) return falha(c, 400, "referencia_invalida", { campo: "account_id" });
  const diferenca = corpo.real_balance_cents - (await saldoDaConta(db, corpo.account_id));
  const agora = paraIso(Date.now());
  const ajuste: Ajuste = { id: corpo.id, account_id: corpo.account_id, day: corpo.day, amount_cents: diferenca, note: corpo.note, created_at: agora, updated_at: agora, deleted_at: null };
  await inserir(db, AJUSTES, ajuste as unknown as Objeto);
  return c.json(ajuste, 201);
});
