import { z } from "zod";
import { DiaSchema, IsoSchema, Uuidv7Schema } from "./schemas";

export const PassoSchema = z.strictObject({
  title: z.string().trim().min(1, { message: "é obrigatório" }).max(200, { message: "deve ter no máximo 200 caracteres" }),
  minutes: z.number().int().min(1).max(600),
  wait: z.boolean(),
});
export type Passo = z.infer<typeof PassoSchema>;

const CamposDetalhe = {
  minutes: z.number().int().min(1).max(600).nullable(),
  kind: z.enum(["do", "session", "decide"]),
  place: z.enum(["work", "home", "any"]).nullable(),
  next_step: z.string().trim().max(500, { message: "deve ter no máximo 500 caracteres" }),
  steps: z.array(PassoSchema).max(12, { message: "deve ter no máximo 12 passos" }),
  occurrence: Uuidv7Schema.nullable(),
  step: z.number().int().min(0).max(12),
  wait_until: IsoSchema.nullable(),
  postponed: z.number().int().min(0).max(1_000),
  postponed_on: DiaSchema.nullable(),
  hidden_until: IsoSchema.nullable(),
  sessions: z.number().int().min(0).max(10_000),
  bill_id: Uuidv7Schema.nullable(),
  paid_cents: z.number().int().min(1).max(99_999_999_999).nullable(),
} as const;
const Carimbos = { created_at: IsoSchema, updated_at: IsoSchema, deleted_at: IsoSchema.nullable() } as const;

export const DetalheSchema = z.strictObject({ id: Uuidv7Schema, ...CamposDetalhe, ...Carimbos });
export type Detalhe = z.infer<typeof DetalheSchema>;
export const DetalhePutSchema = z.strictObject(CamposDetalhe);
export type DetalhePut = z.infer<typeof DetalhePutSchema>;

const CamposDoDia = {
  task_ids: z.array(Uuidv7Schema).max(3, { message: "deve ter no máximo 3 tarefas" }),
  accepted_at: IsoSchema.nullable(),
  closed_at: IsoSchema.nullable(),
} as const;
export const PlanoDoDiaSchema = z.strictObject({ id: Uuidv7Schema, day: DiaSchema, ...CamposDoDia, ...Carimbos });
export type PlanoDoDia = z.infer<typeof PlanoDoDiaSchema>;
export const PlanoDoDiaPutSchema = z.strictObject(CamposDoDia);

export const TRABALHO = { de: 480, ate: 1020 } as const;
export const COMECO_LIVRE = 540;
export const FIM_DO_DIA = 1290;
const RESPIRO = 10;
const CURTA = 10;
const MAX_NO_PLANO = 3;

export interface ItemDoPlano {
  id: string;
  minutes: number;
  place: "work" | "home" | "any";
  atraso: number | null;
  hora: number | null;
  fixada: boolean;
  repete: boolean;
  adiada: number;
  idade: number;
  escondida: boolean;
  pronta: boolean;
}

export interface Contexto {
  agora: number;
  util: boolean;
  eventos: readonly (readonly [number, number])[];
}

export interface Encaixe {
  id: string;
  em: number;
}

export function pontos(t: ItemDoPlano): number {
  const prazo = t.atraso === null ? 0 : 100 + Math.min(t.atraso, 10);
  return (t.pronta ? 300 : 0) + prazo + (t.fixada ? 40 : 0) + (t.repete && (t.atraso ?? 0) > 0 ? 18 : 0) + Math.min(t.adiada, 10) * 7 + Math.floor(Math.min(t.idade, 30) / 3) - Math.floor(t.minutes / 10);
}

const trabalhando = (c: Contexto, m: number): boolean => c.util && m >= TRABALHO.de && m < TRABALHO.ate;

export function pode(t: ItemDoPlano, c: Contexto, m: number): boolean {
  if (trabalhando(c, m)) return t.place === "work" || (t.place === "any" && t.minutes <= CURTA);
  return t.place !== "work" || t.atraso !== null;
}

export function livres(c: Contexto): [number, number][] {
  const trechos: [number, number][] = c.util ? [[TRABALHO.de, TRABALHO.ate], [TRABALHO.ate + 15, FIM_DO_DIA]] : [[COMECO_LIVRE, FIM_DO_DIA]];
  const eventos = c.eventos.toSorted((a, b) => a[0] - b[0]);
  return trechos.flatMap(([inicio, fim]) => {
    const saida: [number, number][] = [];
    let de = Math.max(inicio, c.agora);
    for (const [i, f] of eventos) {
      if (f <= de || i >= fim) continue;
      if (i > de) saida.push([de, i]);
      de = Math.max(de, f);
    }
    if (de < fim) saida.push([de, fim]);
    return saida;
  });
}

const porPontos = (a: ItemDoPlano, b: ItemDoPlano): number => pontos(b) - pontos(a) || a.id.localeCompare(b.id);

export function planejar(itens: readonly ItemDoPlano[], c: Contexto): Encaixe[] {
  const blocos = livres(c);
  const plano: Encaixe[] = [];
  for (const t of itens.filter((x) => !x.escondida).toSorted(porPontos)) {
    if (plano.length === MAX_NO_PLANO) break;
    if (t.hora !== null) {
      if (t.hora >= c.agora) plano.push({ id: t.id, em: t.hora });
      else plano.push({ id: t.id, em: c.agora });
      continue;
    }
    const bloco = blocos.find(([de, ate]) => ate - de >= t.minutes && pode(t, c, de));
    if (bloco === undefined) continue;
    plano.push({ id: t.id, em: bloco[0] });
    bloco[0] = Math.min(bloco[1], bloco[0] + t.minutes + RESPIRO);
  }
  return plano.sort((a, b) => a.em - b.em || a.id.localeCompare(b.id));
}

export function folga(c: Contexto): { minutos: number; ate: number } {
  if (c.eventos.some(([i, f]) => i <= c.agora && c.agora < f)) return { minutos: 0, ate: c.agora };
  const limite = trabalhando(c, c.agora) ? TRABALHO.ate : FIM_DO_DIA;
  const ate = c.eventos.reduce((menor, [i]) => (i > c.agora && i < menor ? i : menor), limite);
  return { minutos: Math.max(0, ate - c.agora), ate };
}

export function eAgora(itens: readonly ItemDoPlano[], c: Contexto, plano: readonly string[] = []): string | null {
  const { minutos } = folga(c);
  const cabem = itens.filter((t) => !t.escondida && t.minutes <= minutos && (t.pronta || pode(t, c, c.agora)) && (t.hora === null || t.hora <= c.agora + 15));
  const ordem = cabem.toSorted((a, b) => Number(b.pronta) - Number(a.pronta) || Number(plano.includes(b.id)) - Number(plano.includes(a.id)) || porPontos(a, b));
  return ordem[0]?.id ?? null;
}

export function minutosDe(d: Pick<Detalhe, "minutes" | "kind"> | null, passo: Passo | null): number {
  if (passo !== null) return passo.minutes;
  return d?.minutes ?? (d?.kind === "decide" ? 5 : d?.kind === "session" ? 45 : 25);
}

export function lugarDe(d: Pick<Detalhe, "place"> | null, area: string | null): "work" | "home" | "any" {
  if (d !== null && d.place !== null) return d.place;
  return area !== null && /^trabalho\b/i.test(area.trim()) ? "work" : "any";
}
