import {
  TarefaCriacaoSchema,
  TarefaPatchSchema,
  Uuidv7Schema,
  doIso,
  fimDoDiaLocal,
  idOcorrencia,
  lerRecorrencia,
  paraIso,
  proximoVencimento,
  type Tarefa,
} from "@anota/shared";
import { acertarContas } from "./contas";
import { Hono } from "hono";
import { z } from "zod";
import { agoraMs, atualizado, falha, lerConsulta, lerCorpo, uuidDoParametro, type Env } from "./http";
import { COLUNAS_TAREFA, linhaDeTarefa, tarefaDeLinha, type LinhaTarefa } from "./registros";

type Vista = "inbox" | "today" | { tipo: "area" | "project"; id: string };

const VistaSchema = z.string().transform((valor, ctx): Vista => {
  if (valor === "inbox" || valor === "today") return valor;
  const separador = valor.indexOf(":");
  const prefixo = separador === -1 ? "" : valor.slice(0, separador);
  const id = separador === -1 ? "" : valor.slice(separador + 1);
  if ((prefixo === "area" || prefixo === "project") && Uuidv7Schema.safeParse(id).success) return { tipo: prefixo, id };
  ctx.addIssue({ code: "custom", message: "deve ser inbox, today, area:<id> ou project:<id>" });
  return z.NEVER;
});

const TzSchema = z.coerce.number().int().min(-720).max(840).default(-180);
const ConsultaListaSchema = z.strictObject({ view: VistaSchema, tz: TzSchema });
const ConsultaTzSchema = z.strictObject({ tz: TzSchema });

const ABERTAS = "status = 'open' AND deleted_at IS NULL";
const PLACEHOLDERS = COLUNAS_TAREFA.split(", ").map(() => "?").join(", ");
const COLUNAS_COM_T = COLUNAS_TAREFA.split(", ")
  .map((coluna) => `t.${coluna}`)
  .join(", ");
const INSERIR_TAREFA = `INSERT INTO tasks (${COLUNAS_TAREFA}) VALUES (${PLACEHOLDERS})`;

export const rotasTarefas: Hono<Env> = new Hono<Env>();

function manter<T>(valor: T | undefined, atual: T): T {
  return valor === undefined ? atual : valor;
}

async function buscarTarefa(db: D1Database, id: string): Promise<LinhaTarefa | null> {
  return db.prepare(`SELECT ${COLUNAS_TAREFA} FROM tasks WHERE deleted_at IS NULL AND id = ?`).bind(id).first<LinhaTarefa>();
}

export async function referenciaValida(db: D1Database, tabela: "areas" | "projects", id: string): Promise<boolean> {
  const linha = await db.prepare(`SELECT id FROM ${tabela} WHERE id = ? AND deleted_at IS NULL`).bind(id).first();
  return linha !== null;
}

export async function erroDeReferencia(db: D1Database, area_id: string | null, project_id: string | null): Promise<"area_id" | "project_id" | null> {
  if (area_id !== null && !(await referenciaValida(db, "areas", area_id))) return "area_id";
  if (project_id !== null && !(await referenciaValida(db, "projects", project_id))) return "project_id";
  return null;
}

function inserirTarefa(db: D1Database, tarefa: Tarefa, ignorarConflito: boolean): D1PreparedStatement {
  const linha = linhaDeTarefa(tarefa);
  const consulta = ignorarConflito ? `${INSERIR_TAREFA} ON CONFLICT DO NOTHING` : INSERIR_TAREFA;
  return db.prepare(consulta).bind(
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
  );
}

rotasTarefas.get("/", async (c) => {
  const consulta = await lerConsulta(c, ConsultaListaSchema);
  if (consulta instanceof Response) return consulta;
  const db = c.env.DB;
  if (consulta.view === "inbox") {
    const { results } = await db
      .prepare(`SELECT ${COLUNAS_TAREFA} FROM tasks WHERE ${ABERTAS} AND inbox = 1 ORDER BY created_at, id`)
      .all<LinhaTarefa>();
    return c.json({ tasks: results.map(tarefaDeLinha) });
  }
  if (consulta.view === "today") {
    const fim = paraIso(fimDoDiaLocal(agoraMs(), consulta.tz));
    const { results } = await db
      .prepare(
        `SELECT ${COLUNAS_TAREFA} FROM tasks WHERE ${ABERTAS} AND (pinned = 1 OR (due_at IS NOT NULL AND due_at < ?)) ORDER BY due_at IS NULL, due_at, created_at, id`,
      )
      .bind(fim)
      .all<LinhaTarefa>();
    return c.json({ tasks: results.map(tarefaDeLinha) });
  }
  const vista = consulta.view;
  if (vista.tipo === "area") {
    if (!(await referenciaValida(db, "areas", vista.id))) return falha(c, 404, "nao_encontrado");
    const { results } = await db
      .prepare(
        `SELECT ${COLUNAS_COM_T} FROM tasks t LEFT JOIN projects p ON p.id = t.project_id AND p.deleted_at IS NULL WHERE t.status = 'open' AND t.deleted_at IS NULL AND COALESCE(t.area_id, p.area_id) = ? ORDER BY t.created_at, t.id`,
      )
      .bind(vista.id)
      .all<LinhaTarefa>();
    return c.json({ tasks: results.map(tarefaDeLinha) });
  }
  if (!(await referenciaValida(db, "projects", vista.id))) return falha(c, 404, "nao_encontrado");
  const { results } = await db
    .prepare(`SELECT ${COLUNAS_TAREFA} FROM tasks WHERE ${ABERTAS} AND project_id = ? ORDER BY created_at, id`)
    .bind(vista.id)
    .all<LinhaTarefa>();
  return c.json({ tasks: results.map(tarefaDeLinha) });
});

rotasTarefas.post("/", async (c) => {
  const corpo = await lerCorpo(c, TarefaCriacaoSchema);
  if (corpo instanceof Response) return corpo;
  const db = c.env.DB;
  if ((await db.prepare("SELECT id FROM tasks WHERE id = ?").bind(corpo.id).first()) !== null) return falha(c, 409, "conflito");
  const referencia = await erroDeReferencia(db, corpo.area_id, corpo.project_id);
  if (referencia !== null) return falha(c, 400, "referencia_invalida", { campo: referencia });
  const agora = paraIso(agoraMs());
  const tarefa: Tarefa = {
    ...corpo,
    series_id: corpo.recurrence === null ? null : corpo.id,
    series_idx: corpo.recurrence === null ? null : 0,
    status: "open",
    completed_at: null,
    created_at: agora,
    updated_at: agora,
    deleted_at: null,
  };
  await inserirTarefa(db, tarefa, false).run();
  return c.json(tarefa, 201);
});

rotasTarefas.patch("/:id", async (c) => {
  const id = uuidDoParametro(c, "id");
  if (id instanceof Response) return id;
  const corpo = await lerCorpo(c, TarefaPatchSchema);
  if (corpo instanceof Response) return corpo;
  const db = c.env.DB;
  const anterior = await buscarTarefa(db, id);
  if (anterior === null) return falha(c, 404, "nao_encontrado");
  const referencia = await erroDeReferencia(db, corpo.area_id ?? null, corpo.project_id ?? null);
  if (referencia !== null) return falha(c, 400, "referencia_invalida", { campo: referencia });
  let series_id = anterior.series_id;
  let series_idx = anterior.series_idx;
  if (corpo.recurrence !== undefined) {
    if (corpo.recurrence === null) {
      series_id = null;
      series_idx = null;
    } else {
      series_id = anterior.series_id ?? id;
      series_idx = anterior.series_idx ?? 0;
    }
  }
  const tarefa: Tarefa = {
    id: anterior.id,
    title: manter(corpo.title, anterior.title),
    notes: manter(corpo.notes, anterior.notes),
    area_id: manter(corpo.area_id, anterior.area_id),
    project_id: manter(corpo.project_id, anterior.project_id),
    inbox: manter(corpo.inbox, anterior.inbox !== 0),
    pinned: manter(corpo.pinned, anterior.pinned !== 0),
    due_at: manter(corpo.due_at, anterior.due_at),
    recurrence: manter(corpo.recurrence, anterior.recurrence),
    series_id,
    series_idx,
    status: anterior.status,
    completed_at: anterior.completed_at,
    created_at: anterior.created_at,
    updated_at: paraIso(atualizado(agoraMs(), doIso(anterior.updated_at))),
    deleted_at: anterior.deleted_at,
  };
  await db
    .prepare(
      "UPDATE tasks SET title = ?, notes = ?, area_id = ?, project_id = ?, inbox = ?, pinned = ?, due_at = ?, recurrence = ?, series_id = ?, series_idx = ?, updated_at = ? WHERE id = ?",
    )
    .bind(tarefa.title, tarefa.notes, tarefa.area_id, tarefa.project_id, tarefa.inbox ? 1 : 0, tarefa.pinned ? 1 : 0, tarefa.due_at, tarefa.recurrence, tarefa.series_id, tarefa.series_idx, tarefa.updated_at, id)
    .run();
  return c.json(tarefa);
});

rotasTarefas.delete("/:id", async (c) => {
  const id = uuidDoParametro(c, "id");
  if (id instanceof Response) return id;
  const anterior = await buscarTarefa(c.env.DB, id);
  if (anterior === null) return falha(c, 404, "nao_encontrado");
  const agora = agoraMs();
  await c.env.DB
    .prepare("UPDATE tasks SET deleted_at = ?, updated_at = ? WHERE id = ?")
    .bind(paraIso(agora), paraIso(atualizado(agora, doIso(anterior.updated_at))), id)
    .run();
  await acertarContas(c.env.DB, -180);
  return c.body(null, 204);
});

rotasTarefas.post("/:id/complete", async (c) => {
  const id = uuidDoParametro(c, "id");
  if (id instanceof Response) return id;
  const consulta = await lerConsulta(c, ConsultaTzSchema);
  if (consulta instanceof Response) return consulta;
  const db = c.env.DB;
  const anterior = await buscarTarefa(db, id);
  if (anterior === null) return falha(c, 404, "nao_encontrado");
  if (anterior.status === "done") return c.json(tarefaDeLinha(anterior));
  const agora = agoraMs();
  const carimbo = paraIso(atualizado(agora, doIso(anterior.updated_at)));
  const operacoes: D1PreparedStatement[] = [
    db.prepare("UPDATE tasks SET status = 'done', completed_at = ?, updated_at = ? WHERE id = ?").bind(carimbo, carimbo, id),
  ];
  if (anterior.recurrence !== null) {
    if (anterior.series_id === null || anterior.series_idx === null) throw new Error(`ocorrência inconsistente: ${id}`);
    const base = (anterior.due_at !== null ? doIso(anterior.due_at) : null) ?? agora;
    const proxima: Tarefa = {
      id: idOcorrencia(anterior.series_id, anterior.series_idx + 1),
      title: anterior.title,
      notes: anterior.notes,
      area_id: anterior.area_id,
      project_id: anterior.project_id,
      inbox: anterior.inbox !== 0,
      pinned: anterior.pinned !== 0,
      due_at: paraIso(proximoVencimento(lerRecorrencia(anterior.recurrence), base, consulta.tz)),
      recurrence: anterior.recurrence,
      series_id: anterior.series_id,
      series_idx: anterior.series_idx + 1,
      status: "open",
      completed_at: null,
      created_at: paraIso(agora),
      updated_at: paraIso(agora),
      deleted_at: null,
    };
    operacoes.push(inserirTarefa(db, proxima, true));
  }
  await db.batch(operacoes);
  await acertarContas(db, consulta.tz);
  return c.json({ ...tarefaDeLinha(anterior), status: "done", completed_at: carimbo, updated_at: carimbo } satisfies Tarefa);
});

rotasTarefas.post("/:id/reopen", async (c) => {
  const id = uuidDoParametro(c, "id");
  if (id instanceof Response) return id;
  const anterior = await buscarTarefa(c.env.DB, id);
  if (anterior === null) return falha(c, 404, "nao_encontrado");
  if (anterior.status === "open") return c.json(tarefaDeLinha(anterior));
  const carimbo = paraIso(atualizado(agoraMs(), doIso(anterior.updated_at)));
  await c.env.DB.prepare("UPDATE tasks SET status = 'open', completed_at = NULL, updated_at = ? WHERE id = ?").bind(carimbo, id).run();
  await acertarContas(c.env.DB, -180);
  return c.json({ ...tarefaDeLinha(anterior), status: "open", completed_at: null, updated_at: carimbo } satisfies Tarefa);
});

