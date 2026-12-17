import { doIso, paraIso, ProjetoCriacaoSchema, ProjetoPatchSchema } from "@anota/shared";
import { Hono } from "hono";
import { agoraMs, atualizado, falha, lerCorpo, uuidDoParametro, type Env } from "./http";
import { COLUNAS_PROJETO, projetoDeLinha, type LinhaProjeto } from "./registros";

export const rotasProjetos: Hono<Env> = new Hono<Env>();

async function areaDisponivel(db: D1Database, areaId: string): Promise<boolean> {
  const linha = await db.prepare("SELECT deleted_at FROM areas WHERE id = ?").bind(areaId).first<{ deleted_at: string | null }>();
  return linha !== null && linha.deleted_at === null;
}

rotasProjetos.get("/", async (c) => {
  const { results } = await c.env.DB.prepare(`SELECT ${COLUNAS_PROJETO} FROM projects WHERE deleted_at IS NULL ORDER BY name, id`).all<LinhaProjeto>();
  return c.json({ projects: results.map(projetoDeLinha) });
});

rotasProjetos.post("/", async (c) => {
  const corpo = await lerCorpo(c, ProjetoCriacaoSchema);
  if (corpo instanceof Response) return corpo;
  const existente = await c.env.DB.prepare("SELECT id FROM projects WHERE id = ?").bind(corpo.id).first();
  if (existente !== null) return falha(c, 409, "conflito");
  if (corpo.area_id !== null && !(await areaDisponivel(c.env.DB, corpo.area_id))) {
    return falha(c, 400, "referencia_invalida", { campo: "area_id" });
  }
  const instante = paraIso(agoraMs());
  const projeto: LinhaProjeto = {
    id: corpo.id,
    name: corpo.name,
    area_id: corpo.area_id,
    notes: corpo.notes,
    archived: corpo.archived ? 1 : 0,
    created_at: instante,
    updated_at: instante,
    deleted_at: null,
  };
  await c.env.DB.prepare("INSERT INTO projects (id, name, area_id, notes, archived, created_at, updated_at, deleted_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
    .bind(projeto.id, projeto.name, projeto.area_id, projeto.notes, projeto.archived, projeto.created_at, projeto.updated_at, projeto.deleted_at)
    .run();
  return c.json(projetoDeLinha(projeto), 201);
});

rotasProjetos.patch("/:id", async (c) => {
  const id = uuidDoParametro(c, "id");
  if (id instanceof Response) return id;
  const corpo = await lerCorpo(c, ProjetoPatchSchema);
  if (corpo instanceof Response) return corpo;
  const linha = await c.env.DB.prepare(`SELECT ${COLUNAS_PROJETO} FROM projects WHERE id = ?`).bind(id).first<LinhaProjeto>();
  if (linha === null || linha.deleted_at !== null) return falha(c, 404, "nao_encontrado");
  if (corpo.area_id !== undefined && corpo.area_id !== null && !(await areaDisponivel(c.env.DB, corpo.area_id))) {
    return falha(c, 400, "referencia_invalida", { campo: "area_id" });
  }
  const projeto = projetoDeLinha(linha);
  const nova = { ...projeto, ...corpo, updated_at: paraIso(atualizado(agoraMs(), doIso(projeto.updated_at))) };
  await c.env.DB.prepare("UPDATE projects SET name = ?, area_id = ?, notes = ?, archived = ?, updated_at = ? WHERE id = ?")
    .bind(nova.name, nova.area_id, nova.notes, nova.archived ? 1 : 0, nova.updated_at, nova.id)
    .run();
  return c.json(nova);
});

rotasProjetos.delete("/:id", async (c) => {
  const id = uuidDoParametro(c, "id");
  if (id instanceof Response) return id;
  const linha = await c.env.DB.prepare(`SELECT ${COLUNAS_PROJETO} FROM projects WHERE id = ?`).bind(id).first<LinhaProjeto>();
  if (linha === null || linha.deleted_at !== null) return falha(c, 404, "nao_encontrado");
  const agora = agoraMs();
  const instante = paraIso(atualizado(agora, doIso(linha.updated_at)));
  const tarefas = await c.env.DB.prepare("SELECT id, updated_at FROM tasks WHERE project_id = ? AND deleted_at IS NULL").bind(id).all<{ id: string; updated_at: string }>();
  await c.env.DB.batch([
    c.env.DB.prepare("UPDATE projects SET deleted_at = ?, updated_at = ? WHERE id = ?").bind(instante, instante, id),
    ...tarefas.results.map((t) =>
      c.env.DB.prepare("UPDATE tasks SET project_id = NULL, updated_at = ? WHERE id = ?").bind(paraIso(atualizado(agora, doIso(t.updated_at))), t.id),
    ),
  ]);
  return c.body(null, 204);
});
