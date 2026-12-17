import { AreaCriacaoSchema, AreaPatchSchema, doIso, paraIso } from "@anota/shared";
import { Hono } from "hono";
import { agoraMs, atualizado, falha, lerCorpo, uuidDoParametro, type Env } from "./http";
import { areaDeLinha, COLUNAS_AREA, type LinhaArea } from "./registros";

export const rotasAreas: Hono<Env> = new Hono<Env>();

rotasAreas.get("/", async (c) => {
  const { results } = await c.env.DB.prepare(`SELECT ${COLUNAS_AREA} FROM areas WHERE deleted_at IS NULL ORDER BY sort, name`).all<LinhaArea>();
  return c.json({ areas: results.map(areaDeLinha) });
});

rotasAreas.post("/", async (c) => {
  const corpo = await lerCorpo(c, AreaCriacaoSchema);
  if (corpo instanceof Response) return corpo;
  const existente = await c.env.DB.prepare("SELECT id FROM areas WHERE id = ?").bind(corpo.id).first();
  if (existente !== null) return falha(c, 409, "conflito");
  const agora = agoraMs();
  const instante = paraIso(agora);
  let sort = corpo.sort;
  if (sort === undefined) {
    const linha = await c.env.DB.prepare("SELECT COALESCE(MAX(sort), 0) + 1 AS proximo FROM areas WHERE deleted_at IS NULL").first<{ proximo: number }>();
    sort = linha?.proximo ?? 1;
  }
  const area: LinhaArea = { id: corpo.id, name: corpo.name, sort, created_at: instante, updated_at: instante, deleted_at: null };
  await c.env.DB.prepare("INSERT INTO areas (id, name, sort, created_at, updated_at, deleted_at) VALUES (?, ?, ?, ?, ?, ?)")
    .bind(area.id, area.name, area.sort, area.created_at, area.updated_at, area.deleted_at)
    .run();
  return c.json(areaDeLinha(area), 201);
});

rotasAreas.patch("/:id", async (c) => {
  const id = uuidDoParametro(c, "id");
  if (id instanceof Response) return id;
  const corpo = await lerCorpo(c, AreaPatchSchema);
  if (corpo instanceof Response) return corpo;
  const linha = await c.env.DB.prepare(`SELECT ${COLUNAS_AREA} FROM areas WHERE id = ?`).bind(id).first<LinhaArea>();
  if (linha === null || linha.deleted_at !== null) return falha(c, 404, "nao_encontrado");
  const area = areaDeLinha(linha);
  const nova = { ...area, ...corpo, updated_at: paraIso(atualizado(agoraMs(), doIso(area.updated_at))) };
  await c.env.DB.prepare("UPDATE areas SET name = ?, sort = ?, updated_at = ? WHERE id = ?")
    .bind(nova.name, nova.sort, nova.updated_at, nova.id)
    .run();
  return c.json(nova);
});

rotasAreas.delete("/:id", async (c) => {
  const id = uuidDoParametro(c, "id");
  if (id instanceof Response) return id;
  const linha = await c.env.DB.prepare(`SELECT ${COLUNAS_AREA} FROM areas WHERE id = ?`).bind(id).first<LinhaArea>();
  if (linha === null || linha.deleted_at !== null) return falha(c, 404, "nao_encontrado");
  const agora = agoraMs();
  const instante = paraIso(atualizado(agora, doIso(linha.updated_at)));
  const projetos = await c.env.DB.prepare("SELECT id, updated_at FROM projects WHERE area_id = ? AND deleted_at IS NULL").bind(id).all<{ id: string; updated_at: string }>();
  const tarefas = await c.env.DB.prepare("SELECT id, updated_at FROM tasks WHERE area_id = ? AND deleted_at IS NULL").bind(id).all<{ id: string; updated_at: string }>();
  await c.env.DB.batch([
    c.env.DB.prepare("UPDATE areas SET deleted_at = ?, updated_at = ? WHERE id = ?").bind(instante, instante, id),
    ...projetos.results.map((p) =>
      c.env.DB.prepare("UPDATE projects SET area_id = NULL, updated_at = ? WHERE id = ?").bind(paraIso(atualizado(agora, doIso(p.updated_at))), p.id),
    ),
    ...tarefas.results.map((t) =>
      c.env.DB.prepare("UPDATE tasks SET area_id = NULL, updated_at = ? WHERE id = ?").bind(paraIso(atualizado(agora, doIso(t.updated_at))), t.id),
    ),
  ]);
  return c.body(null, 204);
});
