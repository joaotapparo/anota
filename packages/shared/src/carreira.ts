import { z } from "zod";
import { diasEntre, somarDias } from "./habitos";
import { DiaSchema, IsoSchema, Uuidv7Schema } from "./schemas";

const Carimbos = { created_at: IsoSchema, updated_at: IsoSchema, deleted_at: IsoSchema.nullable() } as const;
const Texto = z.string().trim().min(1, { message: "é obrigatório" }).max(300, { message: "deve ter no máximo 300 caracteres" });
const Ordem = z.number().int().min(0).max(10_000);

export const MundoSchema = z.strictObject({ id: Uuidv7Schema, sort: Ordem, name: Texto, title: Texto, start_day: DiaSchema, end_day: DiaSchema, ready_when: Texto, ...Carimbos });
export type Mundo = z.infer<typeof MundoSchema>;

export const TarefaDeFaseSchema = z.strictObject({
  key: z.string().regex(/^[a-z0-9-]{1,60}$/),
  title: Texto,
  target: z.number().int().min(1).max(1_000),
  source: z.enum(["manual", "job", "interviews", "weeks", "sent"]),
  job_id: Uuidv7Schema.nullable(),
});
export type TarefaDeFase = z.infer<typeof TarefaDeFaseSchema>;

const ProgressoDaFase = {
  progress: z.record(z.string().regex(/^[a-z0-9-]{1,60}$/), z.number().int().min(0).max(1_000)),
  compensated: z.number().int().min(0).max(3),
  review: z.array(z.number().int().min(0).max(2)).max(3),
  reviewed_on: DiaSchema.nullable(),
  done_on: DiaSchema.nullable(),
} as const;

export const FaseSchema = z.strictObject({
  id: Uuidv7Schema,
  world_id: Uuidv7Schema,
  sort: Ordem,
  title: Texto,
  due_day: DiaSchema,
  tasks: z.array(TarefaDeFaseSchema).min(1).max(12),
  exchange: z.enum(["interviews", "accepted"]).nullable(),
  exchange_max: z.number().int().min(0).max(3),
  ...ProgressoDaFase,
  ...Carimbos,
});
export type Fase = z.infer<typeof FaseSchema>;
export const FasePatchSchema = z.strictObject(ProgressoDaFase).partial();
export type FasePatch = z.infer<typeof FasePatchSchema>;

export const ESTAGIOS = ["want", "sent", "interview", "offer", "closed"] as const;
export type EstagioDaVaga = (typeof ESTAGIOS)[number];

const AndamentoDaVaga = { stage: z.enum(ESTAGIOS), sent_on: DiaSchema.nullable(), interviewed_on: DiaSchema.nullable() } as const;
const andamentoCoerente = (v: { stage: EstagioDaVaga; sent_on: string | null; interviewed_on: string | null }): boolean =>
  v.stage === "want" ? v.sent_on === null && v.interviewed_on === null : v.sent_on !== null && ((v.stage !== "interview" && v.stage !== "offer") || v.interviewed_on !== null);
const Incoerente = { message: "as datas não combinam com o andamento", path: ["stage"] };

export const AREAS_DA_VAGA = ["offensive", "appsec", "soc", "iam", "infra", "grc"] as const;
export type AreaDaVaga = (typeof AREAS_DA_VAGA)[number];
export const NIVEIS_DA_VAGA = ["", "intern", "junior", "mid", "senior", "specialist", "lead"] as const;
export type NivelDaVaga = (typeof NIVEIS_DA_VAGA)[number];
export const LOCAIS_DA_VAGA = ["", "remote", "near", "far"] as const;
export type LocalDaVaga = (typeof LOCAIS_DA_VAGA)[number];

const TriagemDaVaga = { resume_ready: z.boolean(), skipped_on: DiaSchema.nullable(), later_on: DiaSchema.nullable() } as const;

export const VagaSchema = z
  .strictObject({
    id: Uuidv7Schema,
    company: Texto,
    role: Texto,
    score: z.number().min(0).max(10).nullable(),
    deadline: DiaSchema.nullable(),
    mode: z.string().max(100),
    reason: z.string().max(500),
    url: z.string().max(500),
    requirement_ids: z.array(Uuidv7Schema).max(50),
    source: z.string().max(40),
    area: z.enum(AREAS_DA_VAGA),
    level: z.enum(NIVEIS_DA_VAGA),
    place: z.enum(LOCAIS_DA_VAGA),
    certs: z.string().max(200),
    posted_on: DiaSchema.nullable(),
    seen_on: DiaSchema,
    closed_on: DiaSchema.nullable(),
    confirmed: z.boolean(),
    target_id: Uuidv7Schema.nullable(),
    ...TriagemDaVaga,
    ...AndamentoDaVaga,
    ...Carimbos,
  })
  .refine(andamentoCoerente, Incoerente);
export type Vaga = z.infer<typeof VagaSchema>;
export const VagaPatchSchema = z.strictObject(AndamentoDaVaga).refine(andamentoCoerente, Incoerente);
export type VagaPatch = z.infer<typeof VagaPatchSchema>;
export const TriagemPatchSchema = z.strictObject(TriagemDaVaga).partial();
export type TriagemPatch = z.infer<typeof TriagemPatchSchema>;

export const RequisitoSchema = z.strictObject({ id: Uuidv7Schema, title: Texto, jobs: z.number().int().min(0).max(100_000), level: z.number().int().min(0).max(2), terms: z.array(z.string().min(2).max(60)).max(40), proof: z.string().max(300), ...Carimbos });
export type Requisito = z.infer<typeof RequisitoSchema>;
export const RequisitoPatchSchema = z.strictObject({ level: z.number().int().min(0).max(2) });
export type RequisitoPatch = z.infer<typeof RequisitoPatchSchema>;

export const AlvoSchema = z.strictObject({ id: Uuidv7Schema, kind: z.enum(["weekly", "interviews", "certificate"]), title: Texto, value: z.number().int().min(0).max(1_000_000), sort: Ordem, ...Carimbos });
export type Alvo = z.infer<typeof AlvoSchema>;

export const MetaFixaSchema = z.strictObject({ id: Uuidv7Schema, company: Texto, role: z.string().max(300), sort: Ordem, names: z.array(z.string().min(2).max(100)).max(20), requirement_ids: z.array(Uuidv7Schema).max(50), ...Carimbos });
export type MetaFixa = z.infer<typeof MetaFixaSchema>;

const Contador = z.number().int().min(0).max(1_000_000);
export const BuscaSchema = z.strictObject({
  id: Uuidv7Schema,
  cities: z.array(z.string().min(2).max(100)).max(100),
  day: DiaSchema.nullable(),
  step: Contador,
  position: Contador,
  found: Contador,
  added: Contador,
  closed: Contador,
  infra: Contador,
  finished_at: IsoSchema.nullable(),
  last_day: DiaSchema.nullable(),
  error: z.string().max(200).nullable(),
  ...Carimbos,
});
export type Busca = z.infer<typeof BuscaSchema>;

export const META_SEMANAL = 60;
export const LIMITE_SEM_ENTREVISTA = 300;

export const segundaDe = (dia: string): string => somarDias(dia, -((new Date(`${dia}T00:00:00Z`).getUTCDay() + 6) % 7));

export function mandadasPorSemana(vagas: readonly Vaga[]): Map<string, number> {
  const semanas = new Map<string, number>();
  for (const v of vagas) {
    if (v.sent_on === null) continue;
    const s = segundaDe(v.sent_on);
    semanas.set(s, (semanas.get(s) ?? 0) + 1);
  }
  return semanas;
}

export const doMeuNivel = (v: Pick<Vaga, "level">): boolean => v.level === "" || v.level === "intern" || v.level === "junior" || v.level === "mid";
export const serve = (v: Pick<Vaga, "level" | "place">): boolean => doMeuNivel(v) && v.place !== "far";
export const naFila = (v: Vaga, hoje: string): boolean => v.stage === "want" && v.closed_on === null && v.skipped_on === null && (v.deadline === null || v.deadline >= hoje);

export function metaDaSemana(vagas: readonly Vaga[], segunda: string, metaSemanal: number): number {
  const domingo = somarDias(segunda, 6);
  const depois = (d: string | null): boolean => d === null || d > domingo;
  const oferta = vagas.filter((v) => (v.sent_on !== null && v.sent_on <= domingo ? v.sent_on >= segunda : (serve(v) || v.resume_ready) && v.seen_on <= domingo && depois(v.closed_on) && depois(v.skipped_on) && (v.deadline === null || v.deadline >= segunda))).length;
  return Math.min(metaSemanal, oferta);
}

const PESO_DA_AREA: Record<AreaDaVaga, number> = { offensive: 0, appsec: 0, soc: 1, iam: 2, infra: 3, grc: 4 };

export function filaDeVagas(vagas: readonly Vaga[], requisitos: readonly Requisito[], hoje: string): Vaga[] {
  const nivel = new Map(requisitos.map((r) => [r.id, r.level]));
  const chaves = new Map(
    vagas.map((v) => {
      const falta = v.requirement_ids.length === 0 ? 0.5 : v.requirement_ids.filter((id) => (nivel.get(id) ?? 0) === 0).length / v.requirement_ids.length;
      const prazo = v.deadline !== null && diasEntre(hoje, v.deadline) <= 7;
      return [v.id, [v.later_on === hoje ? 1 : 0, v.resume_ready ? 0 : 1, prazo ? 0 : 1, v.target_id !== null && doMeuNivel(v) ? 0 : 1, serve(v) ? 0 : 1, PESO_DA_AREA[v.area], falta, v.place === "remote" || v.place === "near" ? 0 : 1]] as const;
    }),
  );
  return vagas
    .filter((v) => naFila(v, hoje))
    .toSorted((a, b) => {
      const [x, y] = [chaves.get(a.id) ?? [], chaves.get(b.id) ?? []];
      const i = x.findIndex((n, k) => n !== y[k]);
      return i >= 0 ? (x[i] ?? 0) - (y[i] ?? 0) : (a.deadline ?? "9").localeCompare(b.deadline ?? "9") || (b.posted_on ?? "").localeCompare(a.posted_on ?? "") || a.id.localeCompare(b.id);
    });
}

export function moverVaga(v: VagaPatch, stage: EstagioDaVaga, hoje: string): VagaPatch {
  if (stage === "want") return { stage, sent_on: null, interviewed_on: null };
  const sent_on = v.sent_on ?? hoje;
  if (stage === "sent") return { stage, sent_on, interviewed_on: null };
  return { stage, sent_on, interviewed_on: stage === "closed" ? v.interviewed_on : (v.interviewed_on ?? hoje) };
}

export function mandadasSemEntrevista(vagas: readonly Vaga[], fases: readonly Fase[]): number {
  const marcos = [...vagas.map((v) => v.interviewed_on), ...fases.filter((f) => f.exchange === "interviews").map((f) => f.reviewed_on)].filter((d) => d !== null);
  const ultimo = marcos.toSorted().at(-1) ?? "";
  return vagas.filter((v) => v.sent_on !== null && v.sent_on > ultimo).length;
}

export interface TarefaVistaDaFase extends TarefaDeFase {
  tem: number;
  feita: boolean;
}

export interface FaseVista {
  fase: Fase;
  mundo: number;
  tarefas: TarefaVistaDaFase[];
  aberta: boolean;
  pronta: boolean;
  feita: boolean;
  emRevisao: boolean;
  agora: boolean;
}

export interface MundoVisto {
  mundo: Mundo;
  fases: FaseVista[];
  aberto: boolean;
  feito: boolean;
}

export interface Percurso {
  mundos: MundoVisto[];
  agora: FaseVista | null;
  feitas: number;
  total: number;
}

export function percurso(mundos: readonly Mundo[], fases: readonly Fase[], vagas: readonly Vaga[], hoje: string, metaSemanal = META_SEMANAL): Percurso {
  const seca = mandadasSemEntrevista(vagas, fases);
  const porId = new Map(vagas.map((v) => [v.id, v]));
  const sobra = {
    interviews: vagas.filter((v) => v.interviewed_on !== null).length,
    weeks: [...mandadasPorSemana(vagas)].filter(([segunda, n]) => n >= metaDaSemana(vagas, segunda, metaSemanal)).length,
    sent: vagas.filter((v) => v.sent_on !== null).length,
  };
  for (const f of fases) for (const t of f.tasks) if (f.done_on !== null && t.source !== "manual" && t.source !== "job") sobra[t.source] -= f.progress[t.key] ?? 0;

  const quanto = (f: Fase, t: TarefaDeFase): number => {
    if (t.source === "job") return t.job_id !== null && (porId.get(t.job_id)?.stage ?? "want") !== "want" ? t.target : 0;
    if (t.source === "manual" || f.done_on !== null) return Math.min(t.target, f.progress[t.key] ?? 0);
    const tem = Math.max(0, Math.min(t.target, sobra[t.source]));
    sobra[t.source] -= tem;
    return tem;
  };

  const vistos: MundoVisto[] = [];
  for (const [i, mundo] of mundos.toSorted((a, b) => a.sort - b.sort).entries()) {
    const aberto = hoje >= mundo.start_day || vistos.every((m) => m.feito);
    const doMundo = fases
      .filter((f) => f.world_id === mundo.id)
      .toSorted((a, b) => a.sort - b.sort)
      .map((fase): FaseVista => {
        const extra = fase.exchange === null ? 0 : fase.compensated;
        const tarefas = fase.tasks.map((t) => {
          const tem = quanto(fase, t);
          return { ...t, tem, feita: tem + extra >= t.target };
        });
        const pronta = fase.reviewed_on !== null || tarefas.every((t) => t.feita);
        const emRevisao = fase.exchange !== null && !pronta && (fase.compensated >= fase.exchange_max || (fase.exchange === "interviews" && seca >= LIMITE_SEM_ENTREVISTA));
        return { fase, mundo: i, tarefas, aberta: aberto, pronta, feita: fase.done_on !== null && pronta, emRevisao, agora: false };
      });
    vistos.push({ mundo, fases: doMundo, aberto, feito: doMundo.length > 0 && doMundo.every((f) => f.feita) });
  }
  const agora = vistos.findLast((m) => m.aberto && !m.feito && m.fases.length > 0)?.fases.find((f) => !f.feita) ?? null;
  if (agora !== null) agora.agora = true;
  const todas = vistos.flatMap((m) => m.fases);
  return { mundos: vistos, agora, feitas: todas.filter((f) => f.feita).length, total: todas.length };
}

export const concluirFase = (v: FaseVista, hoje: string): FasePatch | null =>
  !v.aberta || v.feita || !v.pronta ? null : { progress: { ...v.fase.progress, ...Object.fromEntries(v.tarefas.map((t) => [t.key, t.tem])) }, done_on: hoje };

export function tocarTarefa(v: FaseVista, key: string): FasePatch | null {
  const t = v.tarefas.find((x) => x.key === key);
  if (!v.aberta || t === undefined || t.source !== "manual") return null;
  const tem = t.tem < t.target ? t.tem + 1 : t.target === 1 ? 0 : t.tem;
  return tem === t.tem ? null : { progress: { ...v.fase.progress, [key]: tem }, ...(tem < t.tem ? { done_on: null } : {}) };
}

export const compensar = (v: FaseVista): FasePatch | null => (v.aberta && !v.pronta && !v.emRevisao && v.fase.exchange !== null && v.fase.compensated < v.fase.exchange_max ? { compensated: v.fase.compensated + 1 } : null);

export function revisar(v: FaseVista, item: number, hoje: string): FasePatch | null {
  if (!v.aberta || !v.emRevisao) return null;
  const review = v.fase.review.includes(item) ? v.fase.review.filter((x) => x !== item) : [...v.fase.review, item].toSorted();
  return { review, reviewed_on: review.length === 3 ? hoje : null };
}
