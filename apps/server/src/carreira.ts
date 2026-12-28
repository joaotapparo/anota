import { FasePatchSchema, RequisitoPatchSchema, TriagemPatchSchema, VagaPatchSchema } from "@anota/shared";
import { Hono } from "hono";
import { z, type ZodType } from "zod";
import { passoDaBusca } from "./busca";
import { FASES, REQUISITOS, VAGAS, buscar, carimbo, gravar, objetoFinanceiro, type TabelaFinanceira } from "./financas";
import { agoraMs, falha, lerCorpo, uuidDoParametro, type Env } from "./http";

export const rotasCarreira: Hono<Env> = new Hono<Env>();

function editavel(caminho: string, t: TabelaFinanceira, schema: ZodType<Record<string, unknown>, unknown>): void {
  rotasCarreira.patch(`/${caminho}/:id`, async (c) => {
    const id = uuidDoParametro(c, "id");
    if (id instanceof Response) return id;
    const corpo = await lerCorpo(c, schema);
    if (corpo instanceof Response) return corpo;
    const linha = await buscar(c.env.DB, t, id);
    if (linha === null) return falha(c, 404, "nao_encontrado");
    const objeto = { ...objetoFinanceiro(t, linha), ...corpo, updated_at: carimbo(linha.updated_at) };
    await gravar(c.env.DB, t, objeto);
    return c.json(objeto);
  });
}

editavel("fases", FASES, FasePatchSchema);
editavel("vagas", VAGAS, z.union([VagaPatchSchema, TriagemPatchSchema]));
editavel("requisitos", REQUISITOS, RequisitoPatchSchema);

rotasCarreira.post("/buscar", async (c) => {
  const busca = await passoDaBusca(c.env.DB, fetch, agoraMs());
  return busca === null ? falha(c, 404, "nao_encontrado") : c.json(busca);
});
