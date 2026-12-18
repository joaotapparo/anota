import { DiaSchema, HabitoCriacaoSchema, HabitoPatchSchema, Uuidv7Schema, doIso, paraIso, type Habito, type HabitoCheck, uuidv7 } from "@anota/shared";
import { Hono } from "hono";
import { z } from "zod";
import { atualizado, falha, lerCorpo, uuidDoParametro, type Env } from "./http";
import { erroDeReferencia } from "./tarefas";
import { COLUNAS_HABITO, COLUNAS_HABITO_CHECK, habitoDeLinha, linhaDeHabito, linhaDeHabitoCheck, type LinhaGenerica } from "./registros";

const MARCADORES_HABITO = COLUNAS_HABITO.split(", ").map(() => "?").join(", ");

export const rotasHabitos: Hono<Env> = new Hono<Env>();

function manter<T>(valor: T | undefined, atual: T): T {
  return valor === undefined ? atual : valor;
}

async function buscarHabito(db: D1Database, id: string): Promise<LinhaGenerica | null> {
  return db.prepare(`SELECT ${COLUNAS_HABITO} FROM habits WHERE deleted_at IS NULL AND id = ?`).bind(id).first<LinhaGenerica>();
}

rotasHabitos.post("/", async (c) => {
  const corpo = await lerCorpo(c, HabitoCriacaoSchema);
  if (corpo instanceof Response) return corpo;
  const db = c.env.DB;
  if ((await db.prepare("SELECT id FROM habits WHERE id = ?").bind(corpo.id).first()) !== null) return falha(c, 409, "conflito");
  const referencia = await erroDeReferencia(db, corpo.area_id, null);
  if (referencia !== null) return falha(c, 400, "referencia_invalida", { campo: referencia });
  const agora = paraIso(Date.now());
  const habito: Habito = { ...corpo, created_at: agora, updated_at: agora, deleted_at: null };
  await db.prepare(`INSERT INTO habits (${COLUNAS_HABITO}) VALUES (${MARCADORES_HABITO})`).bind(...Object.values(linhaDeHabito(habito))).run();
  return c.json(habito, 201);
});

rotasHabitos.patch("/:id", async (c) => {
  const id = uuidDoParametro(c, "id");
  if (id instanceof Response) return id;
  const corpo = await lerCorpo(c, HabitoPatchSchema);
  if (corpo instanceof Response) return corpo;
  const db = c.env.DB;
  const anterior = await buscarHabito(db, id);
  if (anterior === null) return falha(c, 404, "nao_encontrado");
  const area_id = manter(corpo.area_id, anterior.area_id as string | null);
  const referencia = await erroDeReferencia(db, area_id, null);
  if (referencia !== null) return falha(c, 400, "referencia_invalida", { campo: referencia });
  const habito: Habito = {
    ...habitoDeLinha(anterior),
    title: manter(corpo.title, String(anterior.title)),
    notes: manter(corpo.notes, String(anterior.notes)),
    area_id,
    frequency: manter(corpo.frequency, String(anterior.frequency) as Habito["frequency"]),
    archived: manter(corpo.archived, anterior.archived === 1),
    updated_at: paraIso(atualizado(Date.now(), doIso(String(anterior.updated_at)) ?? Date.now())),
  };
  const valores = Object.values(linhaDeHabito(habito));
  await db.prepare(`UPDATE habits SET ${COLUNAS_HABITO.split(", ").filter((coluna) => coluna !== "id").map((coluna) => `${coluna} = ?`).join(", ")} WHERE id = ?`).bind(...valores.slice(1), id).run();
  return c.json(habito);
});

rotasHabitos.delete("/:id", async (c) => {
  const id = uuidDoParametro(c, "id");
  if (id instanceof Response) return id;
  const db = c.env.DB;
  const anterior = await buscarHabito(db, id);
  if (anterior === null) return falha(c, 404, "nao_encontrado");
  const carimbo = paraIso(atualizado(Date.now(), doIso(String(anterior.updated_at)) ?? Date.now()));
  await db.batch([
    db.prepare("UPDATE habits SET deleted_at = ?, updated_at = ? WHERE id = ?").bind(carimbo, carimbo, id),
    db.prepare("UPDATE habit_checks SET deleted_at = ?, updated_at = ? WHERE habit_id = ? AND deleted_at IS NULL").bind(carimbo, carimbo, id),
  ]);
  return c.body(null, 204);
});

rotasHabitos.post("/:id/check", async (c) => {
  const id = uuidDoParametro(c, "id");
  if (id instanceof Response) return id;
  const corpo = await lerCorpo(c, z.strictObject({ day: DiaSchema, id: Uuidv7Schema.optional() }));
  if (corpo instanceof Response) return corpo;
  const db = c.env.DB;
  const habito = await buscarHabito(db, id);
  if (habito === null) return falha(c, 404, "nao_encontrado");
  const existente = await db.prepare(`SELECT ${COLUNAS_HABITO_CHECK} FROM habit_checks WHERE habit_id = ? AND day = ?`).bind(id, corpo.day).first<LinhaGenerica>();
  const agora = Date.now();
  const check: HabitoCheck = {
    id: corpo.id ?? (existente === null ? uuidv7() : String(existente.id)),
    habit_id: id,
    day: corpo.day,
    created_at: existente === null ? paraIso(agora) : String(existente.created_at),
    updated_at: paraIso(atualizado(agora, existente === null ? agora : (doIso(String(existente.updated_at)) ?? agora))),
    deleted_at: null,
  };
  if (existente === null) {
    await db.prepare(`INSERT INTO habit_checks (${COLUNAS_HABITO_CHECK}) VALUES (${COLUNAS_HABITO_CHECK.split(", ").map(() => "?").join(", ")})`).bind(...Object.values(linhaDeHabitoCheck(check))).run();
  } else if (corpo.id === undefined || corpo.id === existente.id) {
    await db.prepare("UPDATE habit_checks SET deleted_at = NULL, updated_at = ? WHERE id = ?").bind(check.updated_at, check.id).run();
  } else {
    return falha(c, 409, "conflito");
  }
  return c.json(check, existente === null ? 201 : 200);
});

rotasHabitos.delete("/:id/check/:day", async (c) => {
  const id = uuidDoParametro(c, "id");
  if (id instanceof Response) return id;
  const dia = DiaSchema.safeParse(c.req.param("day"));
  if (!dia.success) return falha(c, 400, "parametro_invalido");
  const db = c.env.DB;
  const habito = await buscarHabito(db, id);
  if (habito === null) return falha(c, 404, "nao_encontrado");
  const carimbo = paraIso(Date.now());
  await db.prepare("UPDATE habit_checks SET deleted_at = ?, updated_at = ? WHERE habit_id = ? AND day = ? AND deleted_at IS NULL").bind(carimbo, carimbo, id, dia.data).run();
  return c.body(null, 204);
});
