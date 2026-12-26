import { z } from "zod";
import { diaSemana, somarDias } from "./habitos";
import { DiaSchema, IsoSchema, Uuidv7Schema } from "./schemas";
import { diasNoMes } from "./tempo";

const TimestampsSchema = { created_at: IsoSchema, updated_at: IsoSchema, deleted_at: IsoSchema.nullable() } as const;
const AoMenosUmCampo = { message: "deve ter pelo menos um campo" } as const;
const NomeSchema = z.string().trim().min(1, { message: "é obrigatório" }).max(200, { message: "deve ter no máximo 200 caracteres" });
const DescricaoSchema = z.string().trim().min(1, { message: "é obrigatória" }).max(500, { message: "deve ter no máximo 500 caracteres" });
const NotaSchema = z.string().max(2000, { message: "deve ter no máximo 2000 caracteres" });
const SortSchema = z.number().int({ message: "deve ser um inteiro" }).min(0, { message: "não pode ser negativo" }).max(1_000_000, { message: "deve ser no máximo 1000000" });
const CentavosSchema = z.number().int({ message: "deve ser em centavos inteiros" }).min(1, { message: "deve ser positivo" }).max(100_000_000_00, { message: "valor alto demais" });
const CentavosComSinalSchema = z.number().int({ message: "deve ser em centavos inteiros" }).min(-100_000_000_00, { message: "valor alto demais" }).max(100_000_000_00, { message: "valor alto demais" });
const CorSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/, { message: "deve ser uma cor #RRGGBB" });
const IconeSchema = z.string().trim().min(1).max(64, { message: "deve ter no máximo 64 caracteres" });
const MesSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, { message: "deve ser um mês AAAA-MM" });
const DevedorSchema = z.string().trim().min(1).max(64, { message: "deve ter no máximo 64 caracteres" });

export const TIPOS_DE_LANCAMENTO = ["income", "expense"] as const;
export const ORIGENS_DE_LANCAMENTO = ["manual", "bank", "recurring"] as const;
export const FREQUENCIAS_RECORRENTES = ["monthly", "weekly", "yearly"] as const;

const TipoSchema = z.enum(TIPOS_DE_LANCAMENTO);
const FrequenciaSchema = z.enum(FREQUENCIAS_RECORRENTES);

export { MesSchema };

export const ContaSchema = z.strictObject({
  id: Uuidv7Schema,
  name: NomeSchema,
  sort: SortSchema,
  archived: z.boolean(),
  ...TimestampsSchema,
});
export type Conta = z.infer<typeof ContaSchema>;

export const ContaCriacaoSchema = z.strictObject({
  id: Uuidv7Schema,
  name: NomeSchema,
  sort: SortSchema.default(0),
  archived: z.boolean().default(false),
});

export const ContaPatchSchema = z
  .strictObject({ name: NomeSchema.optional(), sort: SortSchema.optional(), archived: z.boolean().optional() })
  .refine((c) => Object.keys(c).length > 0, AoMenosUmCampo);

export const CategoriaSchema = z.strictObject({
  id: Uuidv7Schema,
  name: NomeSchema,
  icon: IconeSchema.nullable(),
  color: CorSchema.nullable(),
  sort: SortSchema,
  ...TimestampsSchema,
});
export type Categoria = z.infer<typeof CategoriaSchema>;

export const CategoriaCriacaoSchema = z.strictObject({
  id: Uuidv7Schema,
  name: NomeSchema,
  icon: IconeSchema.nullable().default(null),
  color: CorSchema.nullable().default(null),
  sort: SortSchema.default(0),
});

export const CategoriaPatchSchema = z
  .strictObject({ name: NomeSchema.optional(), icon: IconeSchema.nullable().optional(), color: CorSchema.nullable().optional(), sort: SortSchema.optional() })
  .refine((c) => Object.keys(c).length > 0, AoMenosUmCampo);

const CamposLancamento = {
  account_id: Uuidv7Schema,
  category_id: Uuidv7Schema.nullable(),
  kind: TipoSchema,
  amount_cents: CentavosSchema,
  description: DescricaoSchema,
  notes: NotaSchema,
  day: DiaSchema,
  source: z.enum(ORIGENS_DE_LANCAMENTO),
  recurring_id: Uuidv7Schema.nullable(),
  recurring_period: z.string().max(10).nullable(),
  reimbursable_by: DevedorSchema.nullable(),
  reimbursed_on: DiaSchema.nullable(),
  card_statement: MesSchema.nullable(),
} as const;

export const LancamentoSchema = z.strictObject({ id: Uuidv7Schema, ...CamposLancamento, ...TimestampsSchema });
export type Lancamento = z.infer<typeof LancamentoSchema>;

export const LancamentoCriacaoSchema = z.strictObject({
  id: Uuidv7Schema,
  account_id: CamposLancamento.account_id,
  category_id: CamposLancamento.category_id.default(null),
  kind: CamposLancamento.kind,
  amount_cents: CamposLancamento.amount_cents,
  description: CamposLancamento.description,
  notes: CamposLancamento.notes.default(""),
  day: CamposLancamento.day,
  reimbursable_by: CamposLancamento.reimbursable_by.default(null),
  reimbursed_on: CamposLancamento.reimbursed_on.default(null),
  card_statement: CamposLancamento.card_statement.default(null),
});

export const LancamentoPatchSchema = z
  .strictObject({
    account_id: CamposLancamento.account_id.optional(),
    category_id: CamposLancamento.category_id.optional(),
    kind: CamposLancamento.kind.optional(),
    amount_cents: CamposLancamento.amount_cents.optional(),
    description: CamposLancamento.description.optional(),
    notes: CamposLancamento.notes.optional(),
    day: CamposLancamento.day.optional(),
    reimbursable_by: CamposLancamento.reimbursable_by.optional(),
    reimbursed_on: CamposLancamento.reimbursed_on.optional(),
    card_statement: CamposLancamento.card_statement.optional(),
  })
  .refine((l) => Object.keys(l).length > 0, AoMenosUmCampo);

const DiaDoMesSchema = z.number().int().min(1).max(31);
const DiaDaSemanaSchema = z.number().int().min(0).max(6);
const MesDoAnoSchema = z.number().int().min(1).max(12);

const CamposRecorrente = {
  description: DescricaoSchema,
  amount_cents: CentavosSchema,
  kind: TipoSchema,
  account_id: Uuidv7Schema,
  category_id: Uuidv7Schema.nullable(),
  frequency: FrequenciaSchema,
  day_of_month: DiaDoMesSchema.nullable(),
  day_of_week: DiaDaSemanaSchema.nullable(),
  month: MesDoAnoSchema.nullable(),
  start_day: DiaSchema,
  end_day: DiaSchema.nullable(),
  active: z.boolean(),
  as_task: z.boolean(),
  variable: z.boolean(),
} as const;

interface RegraParcial {
  frequency?: (typeof FREQUENCIAS_RECORRENTES)[number] | undefined;
  day_of_month?: number | null | undefined;
  day_of_week?: number | null | undefined;
  month?: number | null | undefined;
}

function regraCompleta(r: RegraParcial): boolean {
  if (r.frequency === "weekly") return r.day_of_week !== null && r.day_of_week !== undefined;
  if (r.frequency === "yearly") return r.day_of_month !== null && r.day_of_month !== undefined && r.month !== null && r.month !== undefined;
  if (r.frequency === "monthly") return r.day_of_month !== null && r.day_of_month !== undefined;
  return true;
}

const RegraIncompleta = { message: "semanal pede day_of_week; mensal, day_of_month; anual, day_of_month e month", path: ["frequency"] };

export const RecorrenteSchema = z.strictObject({ id: Uuidv7Schema, ...CamposRecorrente, ...TimestampsSchema }).refine(regraCompleta, RegraIncompleta);
export type Recorrente = z.infer<typeof RecorrenteSchema>;

export const VALOR_ESTIMADO = "valor estimado";

export const RecorrenteCriacaoSchema = z
  .strictObject({
    id: Uuidv7Schema,
    description: CamposRecorrente.description,
    amount_cents: CamposRecorrente.amount_cents,
    kind: CamposRecorrente.kind,
    account_id: CamposRecorrente.account_id,
    category_id: CamposRecorrente.category_id.default(null),
    frequency: CamposRecorrente.frequency.default("monthly"),
    day_of_month: CamposRecorrente.day_of_month.default(null),
    day_of_week: CamposRecorrente.day_of_week.default(null),
    month: CamposRecorrente.month.default(null),
    start_day: CamposRecorrente.start_day,
    end_day: CamposRecorrente.end_day.default(null),
    active: CamposRecorrente.active.default(true),
    as_task: CamposRecorrente.as_task.default(false),
    variable: CamposRecorrente.variable.default(false),
  })
  .refine(regraCompleta, RegraIncompleta);

export const RecorrentePatchSchema = z
  .strictObject({
    description: CamposRecorrente.description.optional(),
    amount_cents: CamposRecorrente.amount_cents.optional(),
    kind: CamposRecorrente.kind.optional(),
    account_id: CamposRecorrente.account_id.optional(),
    category_id: CamposRecorrente.category_id.optional(),
    frequency: CamposRecorrente.frequency.optional(),
    day_of_month: CamposRecorrente.day_of_month.optional(),
    day_of_week: CamposRecorrente.day_of_week.optional(),
    month: CamposRecorrente.month.optional(),
    start_day: CamposRecorrente.start_day.optional(),
    end_day: CamposRecorrente.end_day.optional(),
    active: CamposRecorrente.active.optional(),
    as_task: CamposRecorrente.as_task.optional(),
    variable: CamposRecorrente.variable.optional(),
  })
  .refine((r) => Object.keys(r).length > 0, AoMenosUmCampo);

export const OrcamentoSchema = z.strictObject({
  id: Uuidv7Schema,
  category_id: Uuidv7Schema,
  monthly_limit_cents: CentavosSchema,
  ...TimestampsSchema,
});
export type Orcamento = z.infer<typeof OrcamentoSchema>;

export const OrcamentoPutSchema = z.strictObject({ monthly_limit_cents: CentavosSchema });

export const AjusteSchema = z.strictObject({
  id: Uuidv7Schema,
  account_id: Uuidv7Schema,
  day: DiaSchema,
  amount_cents: CentavosComSinalSchema,
  note: NotaSchema,
  ...TimestampsSchema,
});
export type Ajuste = z.infer<typeof AjusteSchema>;

export const AjusteCriacaoSchema = z.strictObject({
  id: Uuidv7Schema,
  account_id: Uuidv7Schema,
  day: DiaSchema,
  amount_cents: CentavosComSinalSchema,
  note: NotaSchema.default(""),
});

export const AjustePatchSchema = z
  .strictObject({ day: DiaSchema.optional(), amount_cents: CentavosComSinalSchema.optional(), note: NotaSchema.optional() })
  .refine((a) => Object.keys(a).length > 0, AoMenosUmCampo);

export const ConciliacaoSchema = z.strictObject({
  id: Uuidv7Schema,
  account_id: Uuidv7Schema,
  day: DiaSchema,
  real_balance_cents: CentavosComSinalSchema,
  note: NotaSchema.default(""),
});

export interface RegraRecorrente {
  frequency: (typeof FREQUENCIAS_RECORRENTES)[number];
  day_of_month: number | null;
  day_of_week: number | null;
  month: number | null;
}

export interface PeriodoRecorrente {
  periodo: string;
  vencimento: string;
}

function doisDigitos(n: number): string {
  return String(n).padStart(2, "0");
}

export function periodoDoDia(regra: Pick<RegraRecorrente, "frequency">, dia: string): string {
  if (regra.frequency === "yearly") return dia.slice(0, 4);
  if (regra.frequency === "weekly") return somarDias(dia, -((diaSemana(dia) + 6) % 7));
  return dia.slice(0, 7);
}

export function periodoRecorrente(regra: RegraRecorrente, hoje: string): PeriodoRecorrente | null {
  const ano = Number(hoje.slice(0, 4));
  const mes = Number(hoje.slice(5, 7));
  if (regra.frequency === "weekly") {
    if (regra.day_of_week === null) return null;
    const segunda = periodoDoDia(regra, hoje);
    return { periodo: segunda, vencimento: somarDias(segunda, (regra.day_of_week + 6) % 7) };
  }
  if (regra.day_of_month === null) return null;
  if (regra.frequency === "yearly") {
    if (regra.month === null || regra.month !== mes) return null;
    const dia = Math.min(regra.day_of_month, diasNoMes(ano, mes));
    return { periodo: String(ano), vencimento: `${ano}-${doisDigitos(mes)}-${doisDigitos(dia)}` };
  }
  const dia = Math.min(regra.day_of_month, diasNoMes(ano, mes));
  return { periodo: hoje.slice(0, 7), vencimento: `${ano}-${doisDigitos(mes)}-${doisDigitos(dia)}` };
}

export function vencida(regra: RegraRecorrente & { start_day: string; end_day: string | null; active: boolean }, hoje: string): PeriodoRecorrente | null {
  if (!regra.active || regra.start_day > hoje || (regra.end_day !== null && regra.end_day < hoje)) return null;
  const p = periodoRecorrente(regra, hoje);
  if (p === null || p.vencimento > hoje) return null;
  return p;
}
