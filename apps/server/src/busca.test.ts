import { BuscaSchema, VagaSchema, digital, uuidv7, type Busca, type SyncPush, type Tarefa } from "@anota/shared";
import { env } from "cloudflare:test";
import { beforeEach, describe, expect, test } from "vitest";
import { chaveDaUrl, digitalDe, idDe, montarSql, type PlanoDeCarreira } from "../scripts/carreira-sql.mjs";
import { GRUPOS, chaveDaFonte, passoDaBusca, type Buscador } from "./busca";
import { app } from "./index";
import { limparBanco } from "./testes/banco";

const DIA = 86_400_000;
const HOJE = Date.parse("2027-01-12T12:00:00.000Z");
const PLANO: PlanoDeCarreira = {
  mundos: [], vagas: {}, alvos: [],
  requisitos: [{ chave: "apps", nome: "aplicativos", vagas: 0, nivel: 1, termos: ["frida"] }],
  metas: [{ chave: "ipe", empresa: "Banco Ipê", nomes: ["banco ipê"] }],
  busca: { cidades: ["Vila Clara"] },
};
const vaga = (n: number, mais: Record<string, unknown> = {}) => ({
  public_slug: `vaga-${n}`, source: "gupy", external_id: `casa:${n}`, url: "", apply_url: `https://exemplo.com/${n}`, title: `Analista de Cibersegurança Pleno ${n}`, company: "Casa Lume", description: "trabalhar com Frida", work_mode: "remote", cities: [],
  posted_at: "2027-01-10T12:00:00Z", created_at: "2027-01-11T12:00:00Z", closed_at: null, enrichment: { seniority: "middle" }, ...mais,
});

let paginas: Record<string, unknown[]> = {};
let fechadas: Record<string, string> = {};
let pedidos: string[] = [];
let meta: Record<string, unknown> = {};
let cai = false;

const buscar: Buscador = async (url) => {
  pedidos.push(url);
  if (cai) throw new Error("sem rede");
  const u = new URL(url);
  if (u.pathname.endsWith("/search")) {
    const grupo = GRUPOS.findIndex((g) => url.includes(g.filtros));
    const de = Number(u.searchParams.get("offset"));
    return Response.json({ data: (paginas[grupo] ?? []).slice(de, de + Number(u.searchParams.get("limit"))), meta });
  }
  const slug = u.pathname.split("/").at(-1) ?? "";
  return slug === "sumiu" ? new Response("{}", { status: 404 }) : Response.json({ data: { closed_at: fechadas[slug] ?? null } });
};
const importar = async (plano = PLANO, candidaturas: Record<string, string>[] = [], pesquisadas: Record<string, string>[] = []) => env.DB.batch(montarSql(plano, candidaturas, pesquisadas).map((s) => env.DB.prepare(s)));
const puxar = async () => (await app.request("/v1/sync", { headers: { Authorization: "Bearer token-de-teste" } }, env)).json<SyncPush>();
async function rodar(ms: number): Promise<Busca> {
  for (let i = 0; i < 40; i += 1) {
    const b = await passoDaBusca(env.DB, buscar, ms);
    if (b === null) throw new Error("sem busca");
    if (b.finished_at !== null || b.error !== null) return b;
  }
  throw new Error("a busca não termina");
}

beforeEach(async () => {
  await limparBanco();
  [paginas, fechadas, pedidos, meta, cai] = [{}, {}, [], {}, false];
});

describe("busca de vagas", () => {
  test("sem plano importado não busca nada", async () => {
    expect(await passoDaBusca(env.DB, buscar, HOJE)).toBeNull();
    expect(pedidos).toEqual([]);
  });

  test("traz as boas de todas as páginas, uma vez só, e para até o dia seguinte", async () => {
    await importar();
    paginas = {
      0: [...Array.from({ length: 27 }, (_, i) => vaga(i)), vaga(90, { title: "Vigia noturno" }), vaga(91, { title: "Analista de Segurança da Informação Sr", work_mode: "onsite", cities: ["Porto Belo"] })],
      1: [vaga(3), vaga(80, { countries: ["mx"] })],
      2: [vaga(50, { title: "Analista DevOps Pleno" }), vaga(51, { title: "DevOps Pleno", description: "hardening, vulnerabilidades e firewall" })],
    };
    const b = await rodar(HOJE);
    BuscaSchema.parse(b);
    expect(b).toMatchObject({ added: 28, infra: 2, error: null, last_day: "2027-01-12" });
    const p = await puxar();
    for (const v of p.career_jobs) VagaSchema.parse(v);
    expect(p.career_jobs).toHaveLength(28);
    expect(p.career_jobs.find((v) => v.url.endsWith("/0"))).toMatchObject({ area: "infra", level: "mid", place: "remote", confirmed: true, seen_on: "2027-01-12", posted_on: "2027-01-10", requirement_ids: [idDe("requisito", "apps")] });
    const total = pedidos.length;
    await rodar(HOJE + 3_600_000);
    expect(pedidos).toHaveLength(total);
    expect(pedidos.join()).not.toMatch(/anota|token/i);
  });

  test("no dia seguinte tira a que fechou, não mexe na enviada e reabre a que voltou", async () => {
    await importar();
    paginas = { 0: [vaga(1), vaga(2), vaga(3, { source: "linkedin" })] };
    await rodar(HOJE);
    const id = async (n: number) => (await puxar()).career_jobs.find((v) => v.url.endsWith(`/${n}`))!;
    await env.DB.prepare("UPDATE career_jobs SET stage = 'sent', sent_on = '2027-01-12' WHERE id = ?").bind((await id(2)).id).run();
    fechadas = { "vaga-1": "2027-01-13T10:00:00Z", "vaga-2": "2027-01-13T10:00:00Z" };
    paginas = {};
    expect(await rodar(HOJE + DIA)).toMatchObject({ closed: 1 });
    expect(await id(1)).toMatchObject({ closed_on: "2027-01-13" });
    expect(await id(2)).toMatchObject({ closed_on: null, stage: "sent" });
    expect(await id(3)).toMatchObject({ closed_on: null, confirmed: false });
    fechadas = {};
    paginas = { 0: [vaga(1, { created_at: "2027-01-14T12:00:00Z" })] };
    await rodar(HOJE + 2 * DIA);
    expect(await id(1)).toMatchObject({ closed_on: null, confirmed: true });
    fechadas = { "vaga-1": "2027-01-15T10:00:00Z" };
    paginas = {};
    await rodar(HOJE + 3 * DIA);
    await rodar(HOJE + 40 * DIA);
    expect((await id(1)).deleted_at).toBeNull();
    await rodar(HOJE + 130 * DIA);
    expect((await id(1)).deleted_at).not.toBeNull();
    expect((await id(2)).deleted_at).toBeNull();
  });

  test("a que não dá para conferir fica não confirmada, nunca fechada", async () => {
    await importar();
    paginas = { 0: [vaga(1, { public_slug: "sumiu" }), vaga(2)] };
    await rodar(HOJE);
    paginas = {};
    await rodar(HOJE + DIA);
    expect((await puxar()).career_jobs.find((v) => v.url.endsWith("/1"))).toMatchObject({ closed_on: null, confirmed: false });
  });

  test("falha não perde o lugar: mostra o erro e continua depois", async () => {
    await importar();
    paginas = { 0: Array.from({ length: 30 }, (_, i) => vaga(i)) };
    await passoDaBusca(env.DB, buscar, HOJE);
    cai = true;
    expect(await rodar(HOJE)).toMatchObject({ error: "sem rede", step: 0, position: 25, finished_at: null });
    cai = false;
    expect(await rodar(HOJE + DIA)).toMatchObject({ error: null, added: 30, last_day: "2027-01-13" });
    meta = { ignored_params: [{ param: "category" }] };
    expect(await rodar(HOJE + 2 * DIA)).toMatchObject({ error: "a busca mudou os filtros" });
  });

  test("a vaga da pasta vira a mesma da busca e guarda o que foi marcado", async () => {
    const url = `https://casa.gupy.io/job/${btoa('{"jobId":7,"source":"gupy_portal"}')}`;
    const candidatura = { slug: "lume", empresa: "Casa Lume", vaga: "Cibersegurança", data_envio: "", data_entrevista: "", url: "https://casa.gupy.io/jobs/7" };
    const pesquisada = { empresa: "Casa Lume", titulo: "Cibersegurança Pleno", area: "soc", nivel: "pleno", status_27dez2026: "aberta", data: "2027-01-01", certificacoes_citadas: "OSCP", url };
    await importar(PLANO, [candidatura], [pesquisada, { ...pesquisada, titulo: "Outra", url: "https://exemplo.com/x" }, { ...pesquisada, titulo: "Velha", url: "", status_27dez2026: "fechada" }]);
    paginas = { 0: [vaga(7)] };
    expect(await rodar(HOJE)).toMatchObject({ added: 0 });
    await importar(PLANO, [candidatura], [pesquisada]);
    const jobs = (await puxar()).career_jobs;
    expect(jobs).toHaveLength(2);
    expect(jobs.find((v) => v.id === idDe("vaga", "lume"))).toMatchObject({ source: "gupy", area: "soc", level: "mid", resume_ready: true, confirmed: true, certs: "OSCP", requirement_ids: [idDe("requisito", "apps")] });
  });

  test("vaga nova de uma meta fixa, no nível certo, vira uma tarefa de hoje", async () => {
    await importar();
    paginas = { 0: [vaga(1, { company: "Banco Ipê" }), vaga(2, { company: "Banco Ipê", title: "Head de Cibersegurança" })] };
    await rodar(HOJE);
    await rodar(HOJE + DIA);
    const tarefas = (await puxar()).tasks as Tarefa[];
    expect(tarefas.map((t) => t.title)).toEqual(["Candidatar hoje: Banco Ipê · Analista de Cibersegurança Pleno 1"]);
  });

  test("a triagem da vaga se edita sozinha, sem mexer no andamento", async () => {
    await importar();
    paginas = { 0: [vaga(1)] };
    await rodar(HOJE);
    const [v] = (await puxar()).career_jobs;
    const editar = (corpo: unknown) => app.request(`/v1/carreira/vagas/${v?.id}`, { method: "PATCH", headers: { Authorization: "Bearer token-de-teste", "content-type": "application/json" }, body: JSON.stringify(corpo) }, env);
    expect(await (await editar({ skipped_on: "2027-01-12" })).json()).toMatchObject({ skipped_on: "2027-01-12", stage: "want" });
    expect(await (await editar({ resume_ready: true })).json()).toMatchObject({ skipped_on: "2027-01-12", resume_ready: true });
    expect((await editar({ closed_on: "2027-01-12" })).status).toBe(400);
  });

  test("o importador e a busca falam das mesmas chaves", () => {
    expect(digitalDe("Banco Ipê", "Segurança – Pleno")).toBe(digital("Banco Ipê", "Segurança – Pleno"));
    const id = uuidv7();
    expect(chaveDaUrl(`https://casa.inhire.app/vagas/${id}/nome`)).toBe(chaveDaFonte("inhire", `casa:${id}`));
    expect(chaveDaUrl("https://apply.workable.com/j/AB12CD")).toBe(chaveDaFonte("workable", "casa:AB12CD"));
    expect(chaveDaUrl("https://exemplo.com/1")).toBeNull();
  });
});
