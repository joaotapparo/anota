import { z } from "zod";
import { AlvoSchema, BuscaSchema, FaseSchema, MetaFixaSchema, MundoSchema, RequisitoSchema, VagaSchema } from "./carreira";
import { ItemCompraSchema } from "./compras";
import { AjusteSchema, CategoriaSchema, ContaSchema, LancamentoSchema, OrcamentoSchema, RecorrenteSchema } from "./financas";
import { DetalheSchema, PlanoDoDiaSchema } from "./plano";
import { AreaSchema, HabitoCheckSchema, HabitoSchema, ProjetoSchema, RegistroMetaSchema, RegistroSchema, TarefaSchema } from "./schemas";

export const SyncPushSchema = z.strictObject({
  areas: z.array(AreaSchema).max(2_000).default([]),
  projects: z.array(ProjetoSchema).max(2_000).default([]),
  tasks: z.array(TarefaSchema).max(2_000).default([]),
  habits: z.array(HabitoSchema).max(2_000).default([]),
  habit_checks: z.array(HabitoCheckSchema).max(10_000).default([]),
  registros: z.array(RegistroSchema).max(20_000).default([]),
  registro_metas: z.array(RegistroMetaSchema).max(100).default([]),
  accounts: z.array(ContaSchema).max(100).default([]),
  categories: z.array(CategoriaSchema).max(500).default([]),
  transactions: z.array(LancamentoSchema).max(20_000).default([]),
  budgets: z.array(OrcamentoSchema).max(500).default([]),
  recurring_transactions: z.array(RecorrenteSchema).max(500).default([]),
  balance_adjustments: z.array(AjusteSchema).max(2_000).default([]),
  shopping_items: z.array(ItemCompraSchema).max(5_000).default([]),
  task_details: z.array(DetalheSchema).max(2_000).default([]),
  day_plans: z.array(PlanoDoDiaSchema).max(2_000).default([]),
  career_worlds: z.array(MundoSchema).max(100).default([]),
  career_phases: z.array(FaseSchema).max(500).default([]),
  career_jobs: z.array(VagaSchema).max(20_000).default([]),
  career_requirements: z.array(RequisitoSchema).max(500).default([]),
  career_goals: z.array(AlvoSchema).max(100).default([]),
  career_targets: z.array(MetaFixaSchema).max(100).default([]),
  career_search: z.array(BuscaSchema).max(1).default([]),
});
export type SyncPush = z.infer<typeof SyncPushSchema>;
