import { z } from "zod";
import { dataValida, doIso } from "./tempo";

export const IsoSchema = z
  .string()
  .refine((valor) => doIso(valor) !== null, { message: "deve ser ISO-8601 UTC com milissegundos e data real (AAAA-MM-DDTHH:mm:ss.sssZ)" });

export const Uuidv7Schema = z.string().regex(
  /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
  { message: "deve ser UUIDv7 em minúsculas" },
);

export const RecorrenciaSchema = z.union([
  z.literal("daily"),
  z.string().regex(/^weekly:(SUN|MON|TUE|WED|THU|FRI|SAT)$/, { message: "deve ser weekly: seguido de SUN, MON, TUE, WED, THU, FRI ou SAT" }),
  z.string().regex(/^monthly:([1-9]|[12]\d|3[01])$/, { message: "deve ser monthly: seguido de um dia de 1 a 31" }),
]);

const NomeSchema = z.string().trim().min(1, { message: "é obrigatório" }).max(200, { message: "deve ter no máximo 200 caracteres" });
const TituloSchema = z.string().trim().min(1, { message: "é obrigatório" }).max(500, { message: "deve ter no máximo 500 caracteres" });
const NotasSchema = z.string().max(10_000, { message: "deve ter no máximo 10000 caracteres" });
const SortSchema = z
  .number()
  .int({ message: "deve ser um inteiro" })
  .min(0, { message: "não pode ser negativo" })
  .max(1_000_000, { message: "deve ser no máximo 1000000" });
const TimestampsSchema = { created_at: IsoSchema, updated_at: IsoSchema, deleted_at: IsoSchema.nullable() } as const;

export const AreaSchema = z.strictObject({
  id: Uuidv7Schema,
  name: NomeSchema,
  sort: SortSchema,
  ...TimestampsSchema,
});
export type Area = z.infer<typeof AreaSchema>;

export const ProjetoSchema = z.strictObject({
  id: Uuidv7Schema,
  name: NomeSchema,
  area_id: Uuidv7Schema.nullable(),
  notes: NotasSchema,
  archived: z.boolean(),
  ...TimestampsSchema,
});
export type Projeto = z.infer<typeof ProjetoSchema>;

export const TarefaSchema = z
  .strictObject({
    id: Uuidv7Schema,
    title: TituloSchema,
    notes: NotasSchema,
    area_id: Uuidv7Schema.nullable(),
    project_id: Uuidv7Schema.nullable(),
    inbox: z.boolean(),
    pinned: z.boolean(),
    due_at: IsoSchema.nullable(),
    recurrence: RecorrenciaSchema.nullable(),
    series_id: Uuidv7Schema.nullable(),
    series_idx: z.number().int().min(0, { message: "não pode ser negativo" }).nullable(),
    status: z.enum(["open", "done"]),
    completed_at: IsoSchema.nullable(),
    ...TimestampsSchema,
  })
  .superRefine((tarefa, ctx) => {
    const comRecorrencia = tarefa.recurrence !== null;
    const temSeriesId = tarefa.series_id !== null;
    const temSeriesIdx = tarefa.series_idx !== null;
    if (comRecorrencia && (!temSeriesId || !temSeriesIdx)) {
      ctx.addIssue({
        code: "custom",
        message: "recurrence exige series_id e series_idx preenchidos",
        path: temSeriesId ? ["series_idx"] : ["series_id"],
      });
    }
    if (!comRecorrencia && (temSeriesId || temSeriesIdx)) {
      ctx.addIssue({ code: "custom", message: "series_id e series_idx exigem recurrence", path: ["recurrence"] });
    }
    const concluida = tarefa.status === "done";
    if (concluida && tarefa.completed_at === null) {
      ctx.addIssue({ code: "custom", message: "completed_at é obrigatório quando status é done", path: ["completed_at"] });
    }
    if (!concluida && tarefa.completed_at !== null) {
      ctx.addIssue({ code: "custom", message: "completed_at só é permitido quando status é done", path: ["completed_at"] });
    }
  });
export type Tarefa = z.infer<typeof TarefaSchema>;

export const AreaCriacaoSchema = z.strictObject({
  id: Uuidv7Schema,
  name: NomeSchema,
  sort: SortSchema.optional(),
});
export type AreaCriacao = z.infer<typeof AreaCriacaoSchema>;

export const ProjetoCriacaoSchema = z.strictObject({
  id: Uuidv7Schema,
  name: NomeSchema,
  area_id: Uuidv7Schema.nullable().default(null),
  notes: NotasSchema.default(""),
  archived: z.boolean().default(false),
});
export type ProjetoCriacao = z.infer<typeof ProjetoCriacaoSchema>;

export const TarefaCriacaoSchema = z.strictObject({
  id: Uuidv7Schema,
  title: TituloSchema,
  notes: NotasSchema.default(""),
  area_id: Uuidv7Schema.nullable().default(null),
  project_id: Uuidv7Schema.nullable().default(null),
  inbox: z.boolean().default(true),
  pinned: z.boolean().default(false),
  due_at: IsoSchema.nullable().default(null),
  recurrence: RecorrenciaSchema.nullable().default(null),
});
export type TarefaCriacao = z.infer<typeof TarefaCriacaoSchema>;

const AoMenosUmCampo = { message: "deve ter pelo menos um campo" } as const;

export const AreaPatchSchema = z
  .strictObject({
    name: NomeSchema.optional(),
    sort: SortSchema.optional(),
  })
  .refine((area) => Object.keys(area).length > 0, AoMenosUmCampo);
export type AreaPatch = z.infer<typeof AreaPatchSchema>;

export const ProjetoPatchSchema = z
  .strictObject({
    name: NomeSchema.optional(),
    area_id: Uuidv7Schema.nullable().optional(),
    notes: NotasSchema.optional(),
    archived: z.boolean().optional(),
  })
  .refine((projeto) => Object.keys(projeto).length > 0, AoMenosUmCampo);
export type ProjetoPatch = z.infer<typeof ProjetoPatchSchema>;

export const TarefaPatchSchema = z
  .strictObject({
    title: TituloSchema.optional(),
    notes: NotasSchema.optional(),
    area_id: Uuidv7Schema.nullable().optional(),
    project_id: Uuidv7Schema.nullable().optional(),
    inbox: z.boolean().optional(),
    pinned: z.boolean().optional(),
    due_at: IsoSchema.nullable().optional(),
    recurrence: RecorrenciaSchema.nullable().optional(),
  })
  .refine((tarefa) => Object.keys(tarefa).length > 0, AoMenosUmCampo);
export type TarefaPatch = z.infer<typeof TarefaPatchSchema>;

export const DiaSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, { message: "deve ser uma data local AAAA-MM-DD" })
  .refine((valor) => dataValida(Number(valor.slice(0, 4)), Number(valor.slice(5, 7)), Number(valor.slice(8, 10))), { message: "não é uma data real" });

export const FrequenciaHabitoSchema = z.union([
  z.literal("daily"),
  z.string().regex(/^weekly:(?:MON|TUE|WED|THU|FRI|SAT|SUN)(?:,(?:MON|TUE|WED|THU|FRI|SAT|SUN))*$/, { message: "deve ser weekly: seguido de dias MON a SUN" }),
  z.string().regex(/^interval:[1-9]\d{0,2}$/, { message: "deve ser interval: seguido de 1 a 999" }),
]);

export const HabitoSchema = z
  .strictObject({
    id: Uuidv7Schema,
    title: NomeSchema,
    notes: NotasSchema,
    area_id: Uuidv7Schema.nullable(),
    frequency: FrequenciaHabitoSchema,
    archived: z.boolean(),
    ...TimestampsSchema,
  })
export type Habito = z.infer<typeof HabitoSchema>;

export const HabitoCriacaoSchema = z.strictObject({
  id: Uuidv7Schema,
  title: NomeSchema,
  notes: NotasSchema.default(""),
  area_id: Uuidv7Schema.nullable().default(null),
  frequency: FrequenciaHabitoSchema.default("daily"),
  archived: z.boolean().default(false),
});
export type HabitoCriacao = z.infer<typeof HabitoCriacaoSchema>;

export const HabitoPatchSchema = z
  .strictObject({
    title: NomeSchema.optional(),
    notes: NotasSchema.optional(),
    area_id: Uuidv7Schema.nullable().optional(),
    frequency: FrequenciaHabitoSchema.optional(),
    archived: z.boolean().optional(),
  })
  .refine((habito) => Object.keys(habito).length > 0, AoMenosUmCampo);
export type HabitoPatch = z.infer<typeof HabitoPatchSchema>;

export const HabitoCheckSchema = z.strictObject({
  id: Uuidv7Schema,
  habit_id: Uuidv7Schema,
  day: DiaSchema,
  ...TimestampsSchema,
});
export type HabitoCheck = z.infer<typeof HabitoCheckSchema>;

export const KINDS_DE_REGISTRO = ["agua"] as const;
export type KindDeRegistro = (typeof KINDS_DE_REGISTRO)[number];

const ValorDeRegistroSchema = z.number().finite().min(0, { message: "não pode ser negativo" }).max(1_000_000, { message: "deve ser no máximo 1000000" });
const KindDeRegistroSchema = z.enum(KINDS_DE_REGISTRO);
const UnidadeSchema = z.string().trim().min(1, { message: "é obrigatória" }).max(16, { message: "deve ter no máximo 16 caracteres" });
const NotasDeRegistroSchema = z.string().max(2000, { message: "deve ter no máximo 2000 caracteres" });

export const RegistroSchema = z.strictObject({
  id: Uuidv7Schema,
  kind: KindDeRegistroSchema,
  value: ValorDeRegistroSchema.nullable(),
  unit: UnidadeSchema.nullable(),
  notes: NotasDeRegistroSchema,
  day: DiaSchema,
  recorded_at: IsoSchema.nullable(),
  ...TimestampsSchema,
});
export type Registro = z.infer<typeof RegistroSchema>;

export const RegistroCriacaoSchema = z.strictObject({
  id: Uuidv7Schema,
  kind: KindDeRegistroSchema,
  value: ValorDeRegistroSchema.nullable(),
  unit: UnidadeSchema.nullable(),
  notes: NotasDeRegistroSchema.default(""),
  day: DiaSchema,
  recorded_at: IsoSchema.nullable().default(null),
});
export type RegistroCriacao = z.infer<typeof RegistroCriacaoSchema>;

export const RegistroPatchSchema = z
  .strictObject({
    value: ValorDeRegistroSchema.nullable().optional(),
    unit: UnidadeSchema.nullable().optional(),
    notes: NotasDeRegistroSchema.optional(),
    recorded_at: IsoSchema.nullable().optional(),
  })
  .refine((registro) => Object.keys(registro).length > 0, AoMenosUmCampo);
export type RegistroPatch = z.infer<typeof RegistroPatchSchema>;

export const RegistroMetaSchema = z.strictObject({
  id: Uuidv7Schema,
  kind: KindDeRegistroSchema,
  goal: ValorDeRegistroSchema,
  ...TimestampsSchema,
});
export type RegistroMeta = z.infer<typeof RegistroMetaSchema>;

export const RegistroMetaCriacaoSchema = z.strictObject({
  id: Uuidv7Schema,
  kind: KindDeRegistroSchema,
  goal: ValorDeRegistroSchema,
});
export type RegistroMetaCriacao = z.infer<typeof RegistroMetaCriacaoSchema>;

export const RegistroMetaPatchSchema = z.strictObject({ goal: ValorDeRegistroSchema }).refine((meta) => Object.keys(meta).length > 0, AoMenosUmCampo);
export type RegistroMetaPatch = z.infer<typeof RegistroMetaPatchSchema>;

export const SyncPushSchema = z.strictObject({
  areas: z.array(AreaSchema).max(2_000).default([]),
  projects: z.array(ProjetoSchema).max(2_000).default([]),
  tasks: z.array(TarefaSchema).max(2_000).default([]),
  habits: z.array(HabitoSchema).max(2_000).default([]),
  habit_checks: z.array(HabitoCheckSchema).max(10_000).default([]),
  registros: z.array(RegistroSchema).max(20_000).default([]),
  registro_metas: z.array(RegistroMetaSchema).max(100).default([]),
});
export type SyncPush = z.infer<typeof SyncPushSchema>;
