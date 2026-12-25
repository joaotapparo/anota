import { DetalhePutSchema, DiaSchema, PlanoDoDiaPutSchema, paraIso, uuidv7 } from "@anota/shared";
import { Hono } from "hono";
import { z } from "zod";
import { DETALHES, PLANOS_DO_DIA, carimbo, gravar, inserir, objetoFinanceiro } from "./financas";
import { falha, lerConsulta, lerCorpo, uuidDoParametro, type Env } from "./http";
import type { LinhaGenerica } from "./registros";

const ConsultaSchema = z.strictObject({ dia: DiaSchema });

export const rotasPlano: Hono<Env> = new Hono<Env>();

rotasPlano.get("/", async (c) => {
  const consulta = await lerConsulta(c, ConsultaSchema);
  if (consulta instanceof Response) return consulta;
  const [detalhes, dia] = await c.env.DB.batch<LinhaGenerica>([
    c.env.DB.prepare("SELECT * FROM task_details WHERE deleted_at IS NULL"),
    c.env.DB.prepare("SELECT * FROM day_plans WHERE deleted_at IS NULL AND day = ?").bind(consulta.dia),
  ]);
  const plano = dia?.results[0];
  return c.json({ task_details: (detalhes?.results ?? []).map((l) => objetoFinanceiro(DETALHES, l)), day_plan: plano === undefined ? null : objetoFinanceiro(PLANOS_DO_DIA, plano) });
});

rotasPlano.put("/detalhes/:id", async (c) => {
  const id = uuidDoParametro(c, "id");
  if (id instanceof Response) return id;
  const corpo = await lerCorpo(c, DetalhePutSchema);
  if (corpo instanceof Response) return corpo;
  const db = c.env.DB;
  if ((await db.prepare("SELECT id FROM tasks WHERE deleted_at IS NULL AND (id = ?1 OR series_id = ?1)").bind(id).first()) === null) return falha(c, 404, "nao_encontrado");
  const anterior = await db.prepare("SELECT created_at, updated_at FROM task_details WHERE id = ?").bind(id).first<{ created_at: string; updated_at: string }>();
  const agora = paraIso(Date.now());
  const detalhe = { id, ...corpo, created_at: anterior?.created_at ?? agora, updated_at: anterior === null ? agora : carimbo(anterior.updated_at), deleted_at: null };
  await (anterior === null ? inserir : gravar)(db, DETALHES, detalhe);
  return c.json(detalhe);
});

rotasPlano.put("/dias/:dia", async (c) => {
  const dia = DiaSchema.safeParse(c.req.param("dia"));
  if (!dia.success) return falha(c, 400, "parametro_invalido");
  const corpo = await lerCorpo(c, PlanoDoDiaPutSchema);
  if (corpo instanceof Response) return corpo;
  const db = c.env.DB;
  const anterior = await db.prepare("SELECT id, created_at, updated_at FROM day_plans WHERE day = ?").bind(dia.data).first<{ id: string; created_at: string; updated_at: string }>();
  const agora = paraIso(Date.now());
  const plano = { id: anterior?.id ?? uuidv7(), day: dia.data, ...corpo, created_at: anterior?.created_at ?? agora, updated_at: anterior === null ? agora : carimbo(anterior.updated_at), deleted_at: null };
  await (anterior === null ? inserir : gravar)(db, PLANOS_DO_DIA, plano);
  return c.json(plano);
});
