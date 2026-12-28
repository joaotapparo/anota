import { diaLocal, digital, doMeuNivel, eDeSeguranca, localDoAnuncio, nivelDoAnuncio, paraIso, serve, somarDias, triar, uuidv7, type Anuncio, type Busca, type MetaFixa, type Requisito, type Tarefa, type Triada } from "@anota/shared";
import { z } from "zod";
import { BUSCA, METAS_FIXAS, REQUISITOS, carimbo, gravar, objetoFinanceiro, type TabelaFinanceira } from "./financas";
import { COLUNAS_TAREFA, linhaDeTarefa, type LinhaGenerica } from "./registros";

export const CRON_DA_BUSCA = "*/20 * * * *";
const BASE = "https://freehire.me/api/v1";
const PAGINA = 25;
const TETO = 3_000;
const CONFERIR = 20;
const DIAS_DE_FECHADA = 30;
const DIAS_DA_MINHA = 120;
const FUSO = -180;
const SEM_CONFERENCIA = new Set(["linkedin", "catho", "jobgether", "indeed", "empregos", "whatjobs-br"]);

interface Grupo {
  filtros: string;
  dias: number;
  estrito: boolean;
}

export const GRUPOS: Grupo[] = [
  { filtros: "category=security&countries=br", dias: 365, estrito: false },
  { filtros: "category=security&work_mode=remote&regions=latam&regions=global", dias: 30, estrito: false },
  { filtros: "category=devops&countries=br", dias: 14, estrito: true },
];

const ItemSchema = z.object({
  public_slug: z.string().min(1),
  source: z.string(),
  external_id: z.string(),
  apply_url: z.string().optional(),
  title: z.string().min(1),
  company: z.string().min(1),
  description: z.string().default(""),
  work_mode: z.string().default(""),
  cities: z.array(z.string()).nullish(),
  countries: z.array(z.string()).nullish(),
  posted_at: z.string().nullish(),
  created_at: z.string(),
  closed_at: z.string().nullish(),
  enrichment: z.object({ seniority: z.string().default(""), experience_years_min: z.number().default(0) }).nullish(),
});
type Item = z.infer<typeof ItemSchema>;
const PaginaSchema = z.object({ data: z.array(z.unknown()), meta: z.object({ ignored_params: z.unknown().optional(), ignored_values: z.unknown().optional() }) });
const DetalheSchema = z.object({ data: z.object({ closed_at: z.string().nullish() }) });

export type Buscador = (url: string, opcoes: RequestInit) => Promise<Response>;

const pedir = (buscar: Buscador, caminho: string): Promise<Response> => buscar(`${BASE}${caminho}`, { headers: { "User-Agent": "personal-job-sync/1.0", Accept: "application/json" }, signal: AbortSignal.timeout(20_000) });

export const chaveDaFonte = (fonte: string, externo: string): string => `${fonte}:${externo.slice(externo.lastIndexOf(":") + 1).toLowerCase()}`;

const diaDe = (iso: string): string => diaLocal(Date.parse(iso), FUSO);

async function vivos<T>(db: D1Database, t: TabelaFinanceira): Promise<T[]> {
  const { results } = await db.prepare(`SELECT ${t.colunas.join(", ")} FROM ${t.tabela} WHERE deleted_at IS NULL`).all<LinhaGenerica>();
  return results.map((l) => objetoFinanceiro(t, l) as T);
}

interface Conhecida {
  id: string;
  source_key: string | null;
  fingerprint: string | null;
  slug: string | null;
  closed_on: string | null;
  confirmed: number;
  target_id: string | null;
  stage: string;
}

const COLUNAS_NOVAS = "id, company, role, url, requirement_ids, source, area, level, place, certs, posted_on, seen_on, confirmed, target_id, source_key, slug, fingerprint, checked_at, created_at, updated_at".split(", ");
const INSERIR = `INSERT INTO career_jobs (${COLUNAS_NOVAS.join(", ")}) SELECT ${COLUNAS_NOVAS.map((c) => `json_extract(value, '$.${c}')`).join(", ")} FROM json_each(?)`;

function avisoDaMeta(db: D1Database, item: Item, agora: string): D1PreparedStatement {
  const tarefa: Tarefa = {
    id: uuidv7(), title: `Candidatar hoje: ${item.company} · ${item.title}`.slice(0, 500), notes: `Abriu vaga em uma das suas metas. ${item.apply_url ?? ""}`.trim(), area_id: null, project_id: null, inbox: false, pinned: false,
    due_at: agora, recurrence: null, series_id: null, series_idx: null, status: "open", completed_at: null, created_at: agora, updated_at: agora, deleted_at: null,
  };
  const linha: LinhaGenerica = { ...linhaDeTarefa(tarefa) };
  const colunas = COLUNAS_TAREFA.split(", ");
  return db.prepare(`INSERT INTO tasks (${COLUNAS_TAREFA}) VALUES (${colunas.map(() => "?").join(", ")})`).bind(...colunas.map((c) => linha[c] ?? null));
}

async function guardar(db: D1Database, itens: { item: Item; t: Triada }[], hoje: string, agora: string): Promise<number> {
  if (itens.length === 0) return 0;
  const chaves = itens.map(({ item }) => chaveDaFonte(item.source, item.external_id));
  const digitais = itens.map(({ item }) => digital(item.company, item.title));
  const { results } = await db
    .prepare(
      `SELECT id, source_key, fingerprint, slug, closed_on, confirmed, target_id, stage FROM career_jobs
       WHERE deleted_at IS NULL AND (source_key IN (SELECT value FROM json_each(?1)) OR fingerprint IN (SELECT value FROM json_each(?2)))`,
    )
    .bind(JSON.stringify(chaves), JSON.stringify(digitais))
    .all<Conhecida>();
  const porChave = new Map(results.map((r) => [r.source_key, r]));
  const porDigital = new Map(results.filter((r) => r.closed_on === null).map((r) => [r.fingerprint, r]));
  const novas: Record<string, unknown>[] = [];
  const operacoes: D1PreparedStatement[] = [];
  const vistas: string[] = [];
  itens.forEach(({ item, t }, i) => {
    const [chave = "", marca = ""] = [chaves[i], digitais[i]];
    const confirmada = SEM_CONFERENCIA.has(item.source) ? 0 : 1;
    const igual = porChave.get(chave);
    const velha = igual ?? porDigital.get(marca);
    if (velha === undefined) {
      const nova = {
        id: uuidv7(), company: item.company.slice(0, 300), role: item.title.slice(0, 300), url: (item.apply_url ?? `https://freehire.me/jobs/${item.public_slug}`).slice(0, 500), requirement_ids: JSON.stringify(t.requirement_ids), source: item.source.slice(0, 40),
        area: t.area, level: t.level, place: t.place, certs: t.certs, posted_on: diaDe(item.posted_at ?? item.created_at), seen_on: hoje, confirmed: confirmada, target_id: t.target_id, source_key: chave, slug: item.public_slug, fingerprint: marca, checked_at: agora, created_at: agora, updated_at: agora,
      };
      novas.push(nova);
      porDigital.set(marca, { id: nova.id, source_key: chave, fingerprint: marca, slug: nova.slug, closed_on: null, confirmed: confirmada, target_id: t.target_id, stage: "want" });
      if (t.target_id !== null && serve(t)) operacoes.push(avisoDaMeta(db, item, agora));
      return;
    }
    if (velha.slug === null) {
      operacoes.push(
        db
          .prepare(
            `UPDATE career_jobs SET slug = ?1, source = ?2, source_key = ?3, fingerprint = ?4, place = CASE WHEN place = '' THEN ?5 ELSE place END, requirement_ids = CASE WHEN requirement_ids = '[]' THEN ?6 ELSE requirement_ids END,
             certs = CASE WHEN certs = '' THEN ?7 ELSE certs END, target_id = ?8, confirmed = ?9, closed_on = NULL, checked_at = ?10, updated_at = MAX(?10, updated_at) WHERE id = ?11`,
          )
          .bind(item.public_slug, item.source.slice(0, 40), chave, marca, t.place, JSON.stringify(t.requirement_ids), t.certs, t.target_id, confirmada, agora, velha.id),
      );
      if (t.target_id !== null && velha.target_id === null && velha.stage === "want" && serve(t)) operacoes.push(avisoDaMeta(db, item, agora));
      velha.slug = item.public_slug;
      return;
    }
    if (velha.slug !== item.public_slug) return;
    if (velha.closed_on !== null || velha.confirmed !== confirmada) operacoes.push(db.prepare("UPDATE career_jobs SET closed_on = NULL, confirmed = ?1, checked_at = ?2, updated_at = MAX(?2, updated_at) WHERE id = ?3").bind(confirmada, agora, velha.id));
    else vistas.push(velha.id);
  });
  if (novas.length > 0) operacoes.push(db.prepare(INSERIR).bind(JSON.stringify(novas)));
  if (vistas.length > 0) operacoes.push(db.prepare("UPDATE career_jobs SET checked_at = ?1 WHERE id IN (SELECT value FROM json_each(?2))").bind(agora, JSON.stringify(vistas)));
  if (operacoes.length > 0) await db.batch(operacoes);
  return novas.length;
}

const aceitaBrasil = (item: Item): boolean => !item.countries?.length || item.countries.includes("br");

async function lerPagina(db: D1Database, buscar: Buscador, b: Busca, hoje: string, agora: string): Promise<void> {
  const grupo = GRUPOS[b.step];
  if (grupo === undefined) return;
  const r = await pedir(buscar, `/agent/jobs/search?${grupo.filtros}&sort=created_at&order=desc&description_format=text&limit=${PAGINA}&offset=${b.position}`);
  if (!r.ok) throw new Error(`a busca respondeu ${r.status}`);
  const pagina = PaginaSchema.parse(await r.json());
  if (pagina.meta.ignored_params !== undefined || pagina.meta.ignored_values !== undefined) throw new Error("a busca mudou os filtros");
  const itens = pagina.data.flatMap((x) => ItemSchema.safeParse(x).data ?? []);
  if (pagina.data.length > 0 && itens.length === 0) throw new Error("a busca mudou o formato");
  const recente = somarDias(hoje, -7);
  const desde = [somarDias(hoje, -grupo.dias), b.last_day === null ? "" : somarDias(b.last_day, -2)].toSorted().at(-1) ?? "";
  const contexto = { requisitos: await vivos<Requisito>(db, REQUISITOS), metas: await vivos<MetaFixa>(db, METAS_FIXAS), cidades: b.cities };
  const lidas = itens
    .filter((item) => diaDe(item.created_at) >= desde && !item.closed_at && aceitaBrasil(item))
    .map((item) => {
      const anuncio: Anuncio = { titulo: item.title, empresa: item.company, texto: item.description, modo: item.work_mode, cidades: item.cities ?? [], senioridade: item.enrichment?.seniority ?? "", anos: item.enrichment?.experience_years_min ?? 0 };
      return { item, anuncio, onde: { level: nivelDoAnuncio(anuncio), place: localDoAnuncio(anuncio, contexto.cidades) } };
    });
  if (grupo.estrito) b.infra += lidas.filter(({ item, onde }) => serve(onde) && diaDe(item.posted_at ?? item.created_at) >= recente).length;
  const boas = lidas
    .filter(({ item, onde }) => (doMeuNivel(onde) || onde.place !== "far") && eDeSeguranca(item.title, item.description, grupo.estrito))
    .map(({ item, anuncio }) => ({ item, t: triar(anuncio, contexto) }));
  b.found += boas.length;
  b.added += await guardar(db, boas, hoje, agora);
  const ultimo = itens.at(-1);
  const acabou = pagina.data.length < PAGINA || (ultimo !== undefined && diaDe(ultimo.created_at) < desde) || b.position + PAGINA >= TETO;
  b.step += acabou ? 1 : 0;
  b.position = acabou ? 0 : b.position + PAGINA;
}

async function conferir(db: D1Database, buscar: Buscador, b: Busca, hoje: string, agora: string): Promise<void> {
  const inicio = paraIso(Date.parse(`${hoje}T00:00:00Z`) - FUSO * 60_000);
  const { results } = await db
    .prepare(
      `SELECT id, slug, source, confirmed FROM career_jobs
       WHERE deleted_at IS NULL AND stage = 'want' AND closed_on IS NULL AND skipped_on IS NULL AND slug IS NOT NULL
         AND (checked_at IS NULL OR checked_at < CASE WHEN resume_ready = 1 OR (level IN ('', 'intern', 'junior', 'mid') AND place != 'far') THEN ?1 ELSE ?2 END)
       ORDER BY resume_ready DESC, checked_at LIMIT ${CONFERIR}`,
    )
    .bind(inicio, paraIso(Date.parse(inicio) - 6 * 86_400_000))
    .all<{ id: string; slug: string; source: string; confirmed: number }>();
  if (results.length === 0) {
    await db
      .prepare("UPDATE career_jobs SET deleted_at = ?1, updated_at = MAX(?1, updated_at) WHERE deleted_at IS NULL AND sent_on IS NULL AND closed_on < CASE WHEN level IN ('', 'intern', 'junior', 'mid') AND place != 'far' THEN ?3 ELSE ?2 END")
      .bind(agora, somarDias(hoje, -DIAS_DE_FECHADA), somarDias(hoje, -DIAS_DA_MINHA))
      .run();
    b.finished_at = agora;
    b.last_day = hoje;
    b.day = hoje;
    return;
  }
  const respostas = await Promise.all(
    results.map(async (v): Promise<"aberta" | string | null> => {
      try {
        const r = await pedir(buscar, `/jobs/${encodeURIComponent(v.slug)}`);
        if (!r.ok) return null;
        const fechou = DetalheSchema.parse(await r.json()).data.closed_at;
        return fechou ? diaDe(fechou) : "aberta";
      } catch {
        return null;
      }
    }),
  );
  if (respostas.every((r) => r === null)) throw new Error("não deu para conferir as vagas");
  const iguais: string[] = [];
  const operacoes: D1PreparedStatement[] = [];
  results.forEach((v, i) => {
    const r = respostas[i] ?? null;
    const fechou = r !== null && r !== "aberta" ? r : null;
    const confirmada = r === null || SEM_CONFERENCIA.has(v.source) ? 0 : 1;
    if (fechou === null && confirmada === v.confirmed) iguais.push(v.id);
    else operacoes.push(db.prepare("UPDATE career_jobs SET closed_on = ?1, confirmed = ?2, checked_at = ?3, updated_at = MAX(?3, updated_at) WHERE id = ?4").bind(fechou, confirmada, agora, v.id));
    if (fechou !== null) b.closed += 1;
  });
  if (iguais.length > 0) operacoes.push(db.prepare("UPDATE career_jobs SET checked_at = ?1 WHERE id IN (SELECT value FROM json_each(?2))").bind(agora, JSON.stringify(iguais)));
  await db.batch(operacoes);
}

export async function passoDaBusca(db: D1Database, buscar: Buscador, ms: number): Promise<Busca | null> {
  const [atual] = await vivos<Busca>(db, BUSCA);
  if (atual === undefined) return null;
  const hoje = diaLocal(ms, FUSO);
  const agora = paraIso(ms);
  if (atual.finished_at !== null && atual.day === hoje) return atual;
  const b: Busca = atual.day !== null && atual.finished_at === null ? { ...atual } : { ...atual, day: hoje, step: 0, position: 0, found: 0, added: 0, closed: 0, infra: 0, finished_at: null, error: null };
  try {
    if (b.step < GRUPOS.length) await lerPagina(db, buscar, b, hoje, agora);
    else await conferir(db, buscar, b, hoje, agora);
    b.error = null;
  } catch (erro) {
    b.error = (erro instanceof z.ZodError ? "a busca mudou o formato" : erro instanceof Error ? erro.message : "a busca falhou").slice(0, 200);
  }
  b.updated_at = carimbo(atual.updated_at);
  await gravar(db, BUSCA, b as unknown as Record<string, unknown>);
  return b;
}
