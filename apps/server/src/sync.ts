import { IsoSchema, SyncPushSchema, doIso, idOcorrencia, lerRecorrencia, paraIso, proximoVencimento, type Tarefa } from "@anota/shared";
import { Hono } from "hono";
import { z } from "zod";
import { agoraMs, lerConsulta, lerCorpo, type Env } from "./http";
import {
  COLUNAS_AREA, COLUNAS_HABITO, COLUNAS_HABITO_CHECK, COLUNAS_PROJETO, COLUNAS_REGISTRO, COLUNAS_REGISTRO_META, COLUNAS_TAREFA,
  areaDeLinha, habitoCheckDeLinha, habitoDeLinha, linhaDeArea, linhaDeHabito, linhaDeHabitoCheck, linhaDeProjeto, linhaDeRegistro, linhaDeRegistroMeta, linhaDeTarefa,
  projetoDeLinha, registroDeLinha, registroMetaDeLinha, tarefaDeLinha, type LinhaGenerica,
} from "./registros";
import { acertarContas } from "./contas";
import { acertarEstimativas } from "./financas";
import { TABELAS_FINANCEIRAS, linhaFinanceira, objetoFinanceiro } from "./financas";

export const SOBREPOSICAO_MS = 5_000;

const TzSchema = z.coerce.number().int().min(-720).max(840).default(-180);
const ConsultaPullSchema = z.strictObject({ since: IsoSchema.optional() });
const ConsultaPushSchema = z.strictObject({ tz: TzSchema });

type Valor = string | number | null;
type Chave = "areas" | "projects" | "tasks" | "habits" | "habit_checks" | "registros" | "registro_metas" | (typeof TABELAS_FINANCEIRAS)[number]["chave"];

interface Tabela {
  chave: Chave;
  tabela: string;
  colunas: string[];
  linhaDe: (json: never) => LinhaGenerica;
  deLinha: (linha: never) => unknown;
}

function tabela<L>(definicao: Omit<Tabela, "linhaDe" | "deLinha"> & { linhaDe: (json: never) => L; deLinha: (linha: L) => unknown }): Tabela {
  return { ...definicao, linhaDe: definicao.linhaDe as Tabela["linhaDe"], deLinha: definicao.deLinha as Tabela["deLinha"] };
}

const TABELAS: Tabela[] = [
  tabela({ chave: "areas", tabela: "areas", colunas: COLUNAS_AREA.split(", "), linhaDe: linhaDeArea, deLinha: areaDeLinha }),
  tabela({ chave: "projects", tabela: "projects", colunas: COLUNAS_PROJETO.split(", "), linhaDe: linhaDeProjeto, deLinha: projetoDeLinha }),
  tabela({ chave: "tasks", tabela: "tasks", colunas: COLUNAS_TAREFA.split(", "), linhaDe: linhaDeTarefa, deLinha: tarefaDeLinha }),
  tabela({ chave: "habits", tabela: "habits", colunas: COLUNAS_HABITO.split(", "), linhaDe: linhaDeHabito, deLinha: habitoDeLinha }),
  tabela({ chave: "habit_checks", tabela: "habit_checks", colunas: COLUNAS_HABITO_CHECK.split(", "), linhaDe: linhaDeHabitoCheck, deLinha: habitoCheckDeLinha }),
  tabela({ chave: "registros", tabela: "registros", colunas: COLUNAS_REGISTRO.split(", "), linhaDe: linhaDeRegistro, deLinha: registroDeLinha }),
  tabela({ chave: "registro_metas", tabela: "registro_metas", colunas: COLUNAS_REGISTRO_META.split(", "), linhaDe: linhaDeRegistroMeta, deLinha: registroMetaDeLinha }),
  ...TABELAS_FINANCEIRAS.map((t) =>
    tabela({ chave: t.chave, tabela: t.tabela, colunas: t.colunas, linhaDe: (json: Record<string, unknown>) => linhaFinanceira(t, json), deLinha: (linha: LinhaGenerica) => objetoFinanceiro(t, linha) })
  ),
];

const COLUNAS_TAREFA_LISTA = COLUNAS_TAREFA.split(", ");
const INSERIR_TAREFA_SE_FALTA = `INSERT INTO tasks (${COLUNAS_TAREFA}) VALUES (${COLUNAS_TAREFA_LISTA.map(() => "?").join(", ")}) ON CONFLICT DO NOTHING`;

const UNICAS: Partial<Record<string, string>> = { registro_metas: "kind", budgets: "category_id", day_plans: "day" };

function sqlDeUpsert(colunas: string[], tabela: string): string {
  const atualizadas = colunas.filter((coluna) => coluna !== "id").map((coluna) => `${coluna} = excluded.${coluna}`);
  const porId = `ON CONFLICT (id) DO UPDATE SET ${atualizadas.join(", ")} WHERE excluded.updated_at > ${tabela}.updated_at`;
  const unica = UNICAS[tabela];
  const porUnica =
    unica === undefined
      ? ""
      : ` ON CONFLICT (${unica}) DO UPDATE SET ${colunas
          .filter((coluna) => coluna !== "id" && coluna !== "created_at" && coluna !== unica)
          .map((coluna) => `${coluna} = excluded.${coluna}`)
          .join(", ")} WHERE excluded.updated_at > ${tabela}.updated_at`;
  return `INSERT INTO ${tabela} (${colunas.join(", ")}) VALUES (${colunas.map(() => "?").join(", ")}) ${porId}${porUnica}`;
}

function valoresDe(linha: LinhaGenerica, colunas: string[]): Valor[] {
  return colunas.map((coluna) => linha[coluna] ?? null);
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
  const resultados = await c.env.DB.batch(TABELAS.map((t) => c.env.DB.prepare(`SELECT * FROM ${t.tabela} ${filtro} ORDER BY updated_at, id`).bind(...vinculos)));
  const saida: Partial<Record<Chave, unknown[]>> & { cursor: string } = { cursor };
  TABELAS.forEach((t, i) => {
    saida[t.chave] = linhasDe<LinhaGenerica>(resultados[i]).map((linha) => t.deLinha(linha as never));
  });
  return c.json(saida);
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
    ...TABELAS.flatMap((t) => (corpo[t.chave] as unknown[]).map((item) => db.prepare(sqlDeUpsert(t.colunas, t.tabela)).bind(...valoresDe(t.linhaDe(item as never), t.colunas)))),
    ...geradas.map((t) => db.prepare(INSERIR_TAREFA_SE_FALTA).bind(...valoresDe({ ...linhaDeTarefa(t) }, COLUNAS_TAREFA_LISTA))),
  ];
  let criadas = 0;
  if (operacoes.length > 0) {
    const resultados = await db.batch(operacoes);
    criadas = resultados.slice(resultados.length - geradas.length).filter((r) => r.meta.changes > 0).length;
  }
  if (corpo.tasks.length > 0) await acertarContas(db, consulta.tz);
  if (corpo.transactions.length > 0) await acertarEstimativas(db);
  return c.json({ ...Object.fromEntries(TABELAS.map((t) => [t.chave, (corpo[t.chave] as unknown[]).length])), criadas } as Record<Chave | "criadas", number>);
});
