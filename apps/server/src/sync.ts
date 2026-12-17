import { IsoSchema, SyncPushSchema, doIso, idOcorrencia, lerRecorrencia, paraIso, proximoVencimento, type Tarefa } from "@anota/shared";
import { Hono } from "hono";
import { z } from "zod";
import { agoraMs, lerConsulta, lerCorpo, type Env } from "./http";
import { areaDeLinha, linhaDeArea, linhaDeProjeto, linhaDeTarefa, projetoDeLinha, tarefaDeLinha, COLUNAS_AREA, COLUNAS_PROJETO, COLUNAS_TAREFA, type LinhaArea, type LinhaProjeto, type LinhaTarefa } from "./registros";

export const SOBREPOSICAO_MS = 5_000;

const TzSchema = z.coerce.number().int().min(-720).max(840).default(-180);
const ConsultaPullSchema = z.strictObject({ since: IsoSchema.optional() });
const ConsultaPushSchema = z.strictObject({ tz: TzSchema });

const UPSERT_AREA = `INSERT INTO areas (${COLUNAS_AREA}) VALUES (?, ?, ?, ?, ?, ?)
ON CONFLICT (id) DO UPDATE SET name = excluded.name, sort = excluded.sort, created_at = excluded.created_at, updated_at = excluded.updated_at, deleted_at = excluded.deleted_at
WHERE excluded.updated_at > areas.updated_at`;

const UPSERT_PROJETO = `INSERT INTO projects (${COLUNAS_PROJETO}) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
ON CONFLICT (id) DO UPDATE SET name = excluded.name, area_id = excluded.area_id, notes = excluded.notes, archived = excluded.archived, created_at = excluded.created_at, updated_at = excluded.updated_at, deleted_at = excluded.deleted_at
WHERE excluded.updated_at > projects.updated_at`;

const UPSERT_TAREFA = `INSERT INTO tasks (${COLUNAS_TAREFA}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
ON CONFLICT (id) DO UPDATE SET title = excluded.title, notes = excluded.notes, area_id = excluded.area_id, project_id = excluded.project_id, inbox = excluded.inbox, pinned = excluded.pinned, due_at = excluded.due_at, recurrence = excluded.recurrence, series_id = excluded.series_id, series_idx = excluded.series_idx, status = excluded.status, completed_at = excluded.completed_at, created_at = excluded.created_at, updated_at = excluded.updated_at, deleted_at = excluded.deleted_at
WHERE excluded.updated_at > tasks.updated_at`;

const INSERIR_TAREFA_SE_FALTA = `INSERT INTO tasks (${COLUNAS_TAREFA}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING`;

function ligarLinha(db: D1Database, sql: string, linha: (string | number | null)[]): D1PreparedStatement {
  return db.prepare(sql).bind(...linha);
}

function linhaArea(l: LinhaArea): (string | number | null)[] {
  return [l.id, l.name, l.sort, l.created_at, l.updated_at, l.deleted_at];
}

function linhaProjeto(l: LinhaProjeto): (string | number | null)[] {
  return [l.id, l.name, l.area_id, l.notes, l.archived, l.created_at, l.updated_at, l.deleted_at];
}

function linhaTarefa(l: LinhaTarefa): (string | number | null)[] {
  return [l.id, l.title, l.notes, l.area_id, l.project_id, l.inbox, l.pinned, l.due_at, l.recurrence, l.series_id, l.series_idx, l.status, l.completed_at, l.created_at, l.updated_at, l.deleted_at];
}

function proximaOcorrencia(t: Tarefa, agora: number, tz: number): Tarefa | null {
  if (t.status !== "done" || t.recurrence === null || t.deleted_at !== null || t.series_id === null || t.series_idx === null) return null;
  const base = (t.due_at !== null ? doIso(t.due_at) : null) ?? (t.completed_at !== null ? doIso(t.completed_at) : null) ?? agora;
  const instante = paraIso(agora);
  return {
    id: idOcorrencia(t.series_id, t.series_idx + 1),
    title: t.title,
    notes: t.notes,
    area_id: t.area_id,
    project_id: t.project_id,
    inbox: t.inbox,
    pinned: t.pinned,
    due_at: paraIso(proximoVencimento(lerRecorrencia(t.recurrence), base, tz)),
    recurrence: t.recurrence,
    series_id: t.series_id,
    series_idx: t.series_idx + 1,
    status: "open",
    completed_at: null,
    created_at: instante,
    updated_at: instante,
    deleted_at: null,
  };
}

function linhasDe<L>(resultado: D1Result | undefined): L[] {
  return (resultado?.results ?? []) as L[];
}

export const rotasSync: Hono<Env> = new Hono<Env>();

rotasSync.get("/", async (c) => {
  const consulta = await lerConsulta(c, ConsultaPullSchema);
  if (consulta instanceof Response) return consulta;
  const since = consulta.since;
  const cursor = paraIso(agoraMs() - SOBREPOSICAO_MS);
  const filtro = since === undefined ? "" : "WHERE updated_at >= ?";
  const vinculos: string[] = since === undefined ? [] : [since];
  const [areas, projects, tasks] = await c.env.DB.batch([
    c.env.DB.prepare(`SELECT ${COLUNAS_AREA} FROM areas ${filtro} ORDER BY updated_at, id`).bind(...vinculos),
    c.env.DB.prepare(`SELECT ${COLUNAS_PROJETO} FROM projects ${filtro} ORDER BY updated_at, id`).bind(...vinculos),
    c.env.DB.prepare(`SELECT ${COLUNAS_TAREFA} FROM tasks ${filtro} ORDER BY updated_at, id`).bind(...vinculos),
  ]);
  return c.json({
    cursor,
    areas: linhasDe<LinhaArea>(areas).map(areaDeLinha),
    projects: linhasDe<LinhaProjeto>(projects).map(projetoDeLinha),
    tasks: linhasDe<LinhaTarefa>(tasks).map(tarefaDeLinha),
  });
});

rotasSync.post("/", async (c) => {
  const consulta = await lerConsulta(c, ConsultaPushSchema);
  if (consulta instanceof Response) return consulta;
  const corpo = await lerCorpo(c, SyncPushSchema);
  if (corpo instanceof Response) return corpo;
  const db = c.env.DB;
  const agora = agoraMs();
  const geradas = corpo.tasks.flatMap((t) => proximaOcorrencia(t, agora, consulta.tz) ?? []);
  const operacoes: D1PreparedStatement[] = [
    ...corpo.areas.map((a) => ligarLinha(db, UPSERT_AREA, linhaArea(linhaDeArea(a)))),
    ...corpo.projects.map((p) => ligarLinha(db, UPSERT_PROJETO, linhaProjeto(linhaDeProjeto(p)))),
    ...corpo.tasks.map((t) => ligarLinha(db, UPSERT_TAREFA, linhaTarefa(linhaDeTarefa(t)))),
    ...geradas.map((t) => ligarLinha(db, INSERIR_TAREFA_SE_FALTA, linhaTarefa(linhaDeTarefa(t)))),
  ];
  let criadas = 0;
  if (operacoes.length > 0) {
    const resultados = await db.batch(operacoes);
    criadas = resultados.slice(resultados.length - geradas.length).filter((r) => r.meta.changes > 0).length;
  }
  return c.json({ areas: corpo.areas.length, projects: corpo.projects.length, tasks: corpo.tasks.length, criadas });
});
