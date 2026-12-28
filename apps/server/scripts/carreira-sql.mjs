import { createHash } from "node:crypto";

const INICIO = Date.parse("2026-12-27T12:00:00.000Z");
const AGORA = "strftime('%Y-%m-%dT%H:%M:%fZ', 'now')";
const DIA = /^\d{4}-\d{2}-\d{2}$/;

export function idDe(tabela, chave) {
  const hash = createHash("sha256").update(`anota-carreira:${tabela}:${chave}`).digest();
  const bytes = Buffer.alloc(16);
  bytes.writeUIntBE(INICIO, 0, 6);
  hash.copy(bytes, 6, 0, 10);
  bytes[6] = 0x70 | (bytes[6] & 0x0f);
  bytes[8] = 0x80 | (bytes[8] & 0x3f);
  const hex = bytes.toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function lerCsv(texto) {
  const linhas = [[""]];
  let aspas = false;
  for (let i = 0; i < texto.length; i += 1) {
    const c = texto[i];
    const linha = linhas.at(-1);
    if (aspas && c === '"' && texto[i + 1] === '"') {
      linha[linha.length - 1] += '"';
      i += 1;
    } else if (c === '"') aspas = !aspas;
    else if (!aspas && c === ",") linha.push("");
    else if (!aspas && c === "\n") linhas.push([""]);
    else if (aspas || c !== "\r") linha[linha.length - 1] += c;
  }
  const [cabeca, ...corpo] = linhas;
  return corpo.filter((l) => l.length > 1 || l[0] !== "").map((l) => Object.fromEntries(cabeca.map((nome, i) => [nome, l[i] ?? ""])));
}

const simples = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "");
export const digitalDe = (empresa, cargo) => `${simples(empresa)}|${simples(cargo)}`;

export function chaveDaUrl(url) {
  const codigo = url.match(/gupy\.io\/job\/([A-Za-z0-9_-]+)/)?.[1];
  if (codigo) {
    const id = Buffer.from(codigo, "base64url").toString("utf8").match(/"jobId":(\d+)/)?.[1];
    if (id) return `gupy:${id}`;
  }
  const regras = [["gupy", /gupy\.io\/jobs\/(\d+)/], ["inhire", /inhire\.app\/vagas\/([0-9a-f-]{36})/], ["workable", /apply\.workable\.com\/(?:[^/]+\/)?j\/([A-Z0-9]+)/], ["greenhouse", /greenhouse\.io\/[^/]+\/jobs\/(\d+)/], ["lever", /lever\.co\/[^/]+\/([0-9a-f-]{36})/], ["ashby", /ashbyhq\.com\/[^/]+\/([0-9a-f-]{36})/], ["solides", /solides\.com\.br\/vaga\/(\d+)/]];
  for (const [fonte, r] of regras) {
    const id = url.match(r)?.[1];
    if (id) return `${fonte}:${id.toLowerCase()}`;
  }
  return null;
}

const AREAS = { ofensiva: "offensive", mobile: "offensive", "appsec/devsecops": "appsec", soc: "soc", iam: "iam", grc: "grc", "infra/geral": "infra" };
const NIVEIS = { estágio: "intern", júnior: "junior", "júnior/pleno": "junior", pleno: "mid", "pleno/sênior": "mid", sênior: "senior", especialista: "specialist", liderança: "lead", "não informado": "" };

const valor = (v) => (v === null || v === undefined ? "NULL" : typeof v === "number" ? String(v) : `'${(typeof v === "string" ? v : JSON.stringify(v)).replaceAll("'", "''")}'`);

function dia(v, onde) {
  if (v === null || v === undefined || v === "") return null;
  if (!DIA.test(v)) throw new Error(`dia inválido em ${onde}: ${v}`);
  return v;
}

function gravar(tabela, conteudo, inicial = {}, regras = {}, barreira = "1") {
  const linha = { ...conteudo, ...inicial };
  const colunas = [...Object.keys(linha), "created_at", "updated_at"];
  const mudaveis = Object.keys(conteudo).filter((c) => c !== "id" && !(c in regras));
  const novas = [...mudaveis.map((c) => [c, `excluded.${c}`]), ...Object.entries(regras), ["deleted_at", "NULL"]];
  return [
    `INSERT INTO ${tabela} (${colunas.join(", ")}) SELECT ${[...Object.values(linha).map(valor), AGORA, AGORA].join(", ")} WHERE ${barreira}`,
    `ON CONFLICT (id) DO UPDATE SET ${novas.map(([c, v]) => `${c} = ${v}`).join(", ")}, updated_at = excluded.updated_at`,
    `WHERE ${novas.map(([c, v]) => `${tabela}.${c} IS NOT ${v}`).join(" OR ")};`,
  ].join(" ");
}

const aposentar = (tabela, ids) => `UPDATE ${tabela} SET deleted_at = ${AGORA}, updated_at = ${AGORA} WHERE deleted_at IS NULL AND id NOT IN (${ids.map(valor).join(", ") || "''"});`;

const semIgual = (id, chave, digital) => `NOT EXISTS (SELECT 1 FROM career_jobs WHERE deleted_at IS NULL AND id != ${valor(id)} AND (fingerprint = ${valor(digital)}${chave === null ? "" : ` OR source_key = ${valor(chave)}`}))`;

export function montarSql(plano, candidaturas, pesquisadas = []) {
  const conhecidas = new Set(candidaturas.map((c) => c.slug));
  const requisitos = new Set(plano.requisitos.map((r) => r.chave));
  const exigir = (conjunto, chave, onde) => {
    if (!conjunto.has(chave)) throw new Error(`${onde} cita "${chave}", que não existe`);
    return chave;
  };
  for (const slug of Object.keys(plano.vagas)) exigir(conhecidas, slug, "plano.vagas");

  const mundos = [];
  const fases = [];
  plano.mundos.forEach((m, i) => {
    const mundo = idDe("mundo", m.chave);
    mundos.push({ id: mundo, sort: i, name: m.nome, title: m.titulo, start_day: dia(m.inicio, m.chave), end_day: dia(m.fim, m.chave), ready_when: m.pronto });
    m.fases.forEach((f, k) => {
      const chaves = new Set(f.tarefas.map((t) => t.chave));
      if (chaves.size !== f.tarefas.length) throw new Error(`tarefas repetidas em ${f.chave}`);
      const tasks = f.tarefas.map((t) => ({
        key: t.chave,
        title: t.nome,
        target: t.alvo ?? 1,
        source: t.vaga ? "job" : (t.conta ?? "manual"),
        job_id: t.vaga ? idDe("vaga", exigir(conhecidas, t.vaga, f.chave)) : null,
      }));
      fases.push([
        { id: idDe("fase", f.chave), world_id: mundo, sort: k, title: f.nome, due_day: dia(f.prazo, f.chave), tasks, exchange: f.troca ?? null, exchange_max: f.troca ? (f.maximo ?? 3) : 0 },
        f.feita ? { progress: Object.fromEntries(tasks.map((t) => [t.key, t.target])), done_on: dia(f.feita, f.chave) } : {},
      ]);
    });
  });
  const reqs = plano.requisitos.map((r) => [{ id: idDe("requisito", r.chave), title: r.nome, jobs: r.vagas, terms: r.termos ?? [], proof: r.prova ?? "" }, { level: r.nivel }]);
  const alvos = plano.alvos.map((a, i) => ({ id: idDe("alvo", a.chave), kind: a.tipo, title: a.nome, value: a.valor, sort: i }));
  const metas = (plano.metas ?? []).map((m, i) => ({ id: idDe("meta", m.chave), company: m.empresa, role: m.cargo ?? "", sort: i, names: m.nomes ?? [m.empresa], requirement_ids: (m.requisitos ?? []).map((r) => idDe("requisito", exigir(requisitos, r, m.chave))) }));
  const abertas = pesquisadas.filter((v) => v.status_27dez2026 === "aberta");
  const daPesquisa = (chave, digital) => abertas.find((v) => (chave !== null && chaveDaUrl(v.url) === chave) || digitalDe(v.empresa, v.titulo) === digital);
  const vagas = candidaturas.map((c) => {
    const chave = chaveDaUrl(c.url);
    const digital = digitalDe(c.empresa, c.vaga);
    const achada = daPesquisa(chave, digital);
    const nota = plano.vagas[c.slug] ?? {};
    const interviewed_on = dia(c.data_entrevista, c.slug);
    const sent_on = dia(c.data_envio, c.slug) ?? interviewed_on;
    return [
      {
        id: idDe("vaga", c.slug),
        company: nota.nome ?? c.empresa,
        role: nota.cargo ?? c.vaga,
        score: nota.nota ?? null,
        deadline: dia(nota.prazo, c.slug),
        mode: nota.modo ?? "",
        reason: nota.obs ?? "",
        url: c.url,
        requirement_ids: (nota.requisitos ?? []).map((r) => idDe("requisito", exigir(requisitos, r, c.slug))),
        area: AREAS[achada?.area] ?? "infra",
        level: NIVEIS[achada?.nivel] ?? "",
        place: nota.modo === "remoto" ? "remote" : nota.modo ? "near" : "",
      },
      { certs: (achada?.certificacoes_citadas ?? "").replaceAll("; ", " · "), posted_on: dia(achada?.data, c.slug), source: "pasta", source_key: chave, fingerprint: digital, resume_ready: 1, stage: interviewed_on ? "interview" : sent_on ? "sent" : "want", sent_on, interviewed_on },
    ];
  });
  const andamento = {
    stage: "CASE WHEN career_jobs.stage = 'want' OR (career_jobs.stage = 'sent' AND excluded.stage = 'interview') THEN excluded.stage ELSE career_jobs.stage END",
    sent_on: "COALESCE(career_jobs.sent_on, excluded.sent_on)",
    interviewed_on: "COALESCE(career_jobs.interviewed_on, excluded.interviewed_on)",
    requirement_ids: "CASE WHEN excluded.requirement_ids = '[]' THEN career_jobs.requirement_ids ELSE excluded.requirement_ids END",
    source: "CASE WHEN career_jobs.source = '' THEN excluded.source ELSE career_jobs.source END",
    ...Object.fromEntries(["source_key", "fingerprint", "posted_on"].map((c) => [c, `COALESCE(career_jobs.${c}, excluded.${c})`])),
    resume_ready: "MAX(career_jobs.resume_ready, excluded.resume_ready)",
  };
  const conhecidasPorVaga = new Set(vagas.flatMap(([, i]) => [i.source_key, i.fingerprint]));
  const novas = abertas.flatMap((v) => {
    const chave = chaveDaUrl(v.url);
    const digital = digitalDe(v.empresa, v.titulo);
    if ((chave !== null && conhecidasPorVaga.has(chave)) || conhecidasPorVaga.has(digital)) return [];
    conhecidasPorVaga.add(chave ?? digital).add(digital);
    const linha = { id: idDe("vaga", `pesquisa:${chave ?? digital}`), company: v.empresa, role: v.titulo, url: v.url, source: "pasta", area: AREAS[v.area] ?? "infra", level: NIVEIS[v.nivel] ?? "", certs: v.certificacoes_citadas.replaceAll("; ", " · "), posted_on: dia(v.data, v.titulo), source_key: chave, fingerprint: digital };
    return [`INSERT INTO career_jobs (${[...Object.keys(linha), "created_at", "updated_at"].join(", ")}) SELECT ${[...Object.values(linha).map(valor), AGORA, AGORA].join(", ")} WHERE ${semIgual(linha.id, chave, digital)} ON CONFLICT DO NOTHING;`];
  });
  return [
    ...mundos.map((m) => gravar("career_worlds", m)),
    ...fases.map(([c, i]) => gravar("career_phases", c, i)),
    ...vagas.map(([c, i]) => gravar("career_jobs", c, i, andamento, semIgual(c.id, i.source_key, i.fingerprint))),
    ...novas,
    ...reqs.map(([c, i]) => gravar("career_requirements", c, i)),
    ...alvos.map((a) => gravar("career_goals", a)),
    ...metas.map((m) => gravar("career_targets", m)),
    ...(plano.busca ? [gravar("career_search", { id: idDe("busca", "vagas"), cities: plano.busca.cidades })] : []),
    aposentar("career_worlds", mundos.map((m) => m.id)),
    aposentar("career_phases", fases.map(([f]) => f.id)),
    aposentar("career_requirements", reqs.map(([r]) => r.id)),
    aposentar("career_goals", alvos.map((a) => a.id)),
    aposentar("career_targets", metas.map((m) => m.id)),
  ];
}
