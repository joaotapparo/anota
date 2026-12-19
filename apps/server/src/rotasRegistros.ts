import {
  KINDS_DE_REGISTRO,
  DiaSchema,
  RegistroCriacaoSchema,
  RegistroMetaPatchSchema,
  RegistroPatchSchema,
  doIso,
  paraIso,
  uuidv7,
  type Registro,
  type RegistroMeta,
} from "@anota/shared";
import { Hono } from "hono";
import { z } from "zod";
import { atualizado, falha, lerConsulta, lerCorpo, uuidDoParametro, type Env } from "./http";
import { COLUNAS_REGISTRO, COLUNAS_REGISTRO_META, linhaDeRegistro, linhaDeRegistroMeta, registroDeLinha, registroMetaDeLinha, type LinhaGenerica } from "./registros";

const KindSchema = z.enum(KINDS_DE_REGISTRO);
const ConsultaListaSchema = z.strictObject({
  kind: KindSchema,
  de: DiaSchema.optional(),
  ate: DiaSchema.optional(),
});

const COLUNAS_REGISTRO_LISTA = COLUNAS_REGISTRO.split(", ");
const MARCADORES_REGISTRO = COLUNAS_REGISTRO_LISTA.map(() => "?").join(", ");
const ATUALIZAR_REGISTRO = COLUNAS_REGISTRO_LISTA.filter((coluna) => coluna !== "id")
  .map((coluna) => `${coluna} = ?`)
  .join(", ");

export const rotasRegistros: Hono<Env> = new Hono<Env>();

function manter<T>(valor: T | undefined, atual: T): T {
  return valor === undefined ? atual : valor;
}

function carimbo(anterior: unknown): string {
  return paraIso(atualizado(Date.now(), doIso(String(anterior)) ?? Date.now()));
}

async function buscarRegistro(db: D1Database, id: string): Promise<LinhaGenerica | null> {
  return db.prepare(`SELECT ${COLUNAS_REGISTRO} FROM registros WHERE deleted_at IS NULL AND id = ?`).bind(id).first<LinhaGenerica>();
}

rotasRegistros.post("/", async (c) => {
  const corpo = await lerCorpo(c, RegistroCriacaoSchema);
  if (corpo instanceof Response) return corpo;
  const db = c.env.DB;
  if ((await db.prepare("SELECT id FROM registros WHERE id = ?").bind(corpo.id).first()) !== null) return falha(c, 409, "conflito");
  const agora = paraIso(Date.now());
  const registro: Registro = {
    ...corpo,
    created_at: agora,
    updated_at: agora,
    deleted_at: null,
  };
  await db
    .prepare(`INSERT INTO registros (${COLUNAS_REGISTRO}) VALUES (${MARCADORES_REGISTRO})`)
    .bind(...Object.values(linhaDeRegistro(registro)))
    .run();
  return c.json(registro, 201);
});

rotasRegistros.get("/", async (c) => {
  const consulta = await lerConsulta(c, ConsultaListaSchema);
  if (consulta instanceof Response) return consulta;
  const de = consulta.de;
  const ate = consulta.ate;
  if (de !== undefined && ate !== undefined && de > ate) return falha(c, 400, "consulta_invalida", { campo: "ate" });
  const condicoes = ["kind = ?", "deleted_at IS NULL"];
  const vinculos: string[] = [consulta.kind];
  if (de !== undefined) {
    condicoes.push("day >= ?");
    vinculos.push(de);
  }
  if (ate !== undefined) {
    condicoes.push("day <= ?");
    vinculos.push(ate);
  }
  const { results } = await c.env.DB.prepare(
    `SELECT ${COLUNAS_REGISTRO} FROM registros WHERE ${condicoes.join(" AND ")} ORDER BY day, recorded_at IS NULL, recorded_at, created_at, id`
  )
    .bind(...vinculos)
    .all<LinhaGenerica>();
  return c.json({ registros: results.map((linha) => registroDeLinha(linha)) });
});

rotasRegistros.patch("/:id", async (c) => {
  const id = uuidDoParametro(c, "id");
  if (id instanceof Response) return id;
  const corpo = await lerCorpo(c, RegistroPatchSchema);
  if (corpo instanceof Response) return corpo;
  const anterior = await buscarRegistro(c.env.DB, id);
  if (anterior === null) return falha(c, 404, "nao_encontrado");
  const registro: Registro = {
    ...registroDeLinha(anterior),
    value: manter(corpo.value, (anterior.value ?? null) as number | null),
    unit: manter(corpo.unit, (anterior.unit ?? null) as string | null),
    notes: manter(corpo.notes, String(anterior.notes)),
    recorded_at: manter(corpo.recorded_at, (anterior.recorded_at ?? null) as string | null),
    updated_at: carimbo(anterior.updated_at),
  };
  await c.env.DB.prepare(`UPDATE registros SET ${ATUALIZAR_REGISTRO} WHERE id = ?`)
    .bind(...Object.values(linhaDeRegistro(registro)).slice(1), id)
    .run();
  return c.json(registro);
});

rotasRegistros.delete("/:id", async (c) => {
  const id = uuidDoParametro(c, "id");
  if (id instanceof Response) return id;
  const anterior = await buscarRegistro(c.env.DB, id);
  if (anterior === null) return falha(c, 404, "nao_encontrado");
  const data = carimbo(anterior.updated_at);
  await c.env.DB.prepare("UPDATE registros SET deleted_at = ?, updated_at = ? WHERE id = ?").bind(data, data, id).run();
  return c.body(null, 204);
});

export const rotasRegistroMetas: Hono<Env> = new Hono<Env>();

rotasRegistroMetas.get("/", async (c) => {
  const { results } = await c.env.DB.prepare(`SELECT ${COLUNAS_REGISTRO_META} FROM registro_metas WHERE deleted_at IS NULL ORDER BY kind`).all<LinhaGenerica>();
  return c.json({ metas: results.map((linha) => registroMetaDeLinha(linha)) });
});

rotasRegistroMetas.put("/:kind", async (c) => {
  const kind = KindSchema.safeParse(c.req.param("kind"));
  if (!kind.success) return falha(c, 400, "parametro_invalido");
  const corpo = await lerCorpo(c, RegistroMetaPatchSchema);
  if (corpo instanceof Response) return corpo;
  const db = c.env.DB;
  const existente = await db.prepare(`SELECT ${COLUNAS_REGISTRO_META} FROM registro_metas WHERE kind = ?`).bind(kind.data).first<LinhaGenerica>();
  if (existente === null) {
    const agora = paraIso(Date.now());
    const meta: RegistroMeta = {
      id: uuidv7(),
      kind: kind.data,
      goal: corpo.goal,
      created_at: agora,
      updated_at: agora,
      deleted_at: null,
    };
    await db
      .prepare(
        `INSERT INTO registro_metas (${COLUNAS_REGISTRO_META}) VALUES (${COLUNAS_REGISTRO_META.split(", ")
          .map(() => "?")
          .join(", ")})`
      )
      .bind(...Object.values(linhaDeRegistroMeta(meta)))
      .run();
    return c.json(meta);
  }
  const meta: RegistroMeta = {
    ...registroMetaDeLinha(existente),
    goal: corpo.goal,
    deleted_at: null,
    updated_at: carimbo(existente.updated_at),
  };
  await db
    .prepare(
      `UPDATE registro_metas SET ${COLUNAS_REGISTRO_META.split(", ")
        .filter((coluna) => coluna !== "id")
        .map((coluna) => `${coluna} = ?`)
        .join(", ")} WHERE id = ?`
    )
    .bind(...Object.values(linhaDeRegistroMeta(meta)).slice(1), meta.id)
    .run();
  return c.json(meta);
});

rotasRegistroMetas.delete("/:kind", async (c) => {
  const kind = KindSchema.safeParse(c.req.param("kind"));
  if (!kind.success) return falha(c, 400, "parametro_invalido");
  const db = c.env.DB;
  const existente = await db.prepare(`SELECT ${COLUNAS_REGISTRO_META} FROM registro_metas WHERE kind = ? AND deleted_at IS NULL`).bind(kind.data).first<LinhaGenerica>();
  if (existente === null) return falha(c, 404, "nao_encontrado");
  const data = carimbo(existente.updated_at);
  await db.prepare("UPDATE registro_metas SET deleted_at = ?, updated_at = ? WHERE id = ?").bind(data, data, existente.id).run();
  return c.body(null, 204);
});
