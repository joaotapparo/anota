import { AREAS_DA_VAGA, digital, diasEntre, doMeuNivel, mandadasPorSemana, META_SEMANAL, naFila, segundaDe, serve, simplificar, somarDias, type Alvo, type AreaDaVaga, type Busca, type EstagioDaVaga, type Fase, type MetaFixa, type NivelDaVaga, type Requisito, type Vaga } from "@anota/shared";
import { diaCurto, rotuloDoDia } from "./dinheiroVista";

export const NOMES_DO_ESTAGIO: Record<EstagioDaVaga, string> = { want: "na fila", sent: "mandei", interview: "entrevista", offer: "proposta", closed: "não deu" };
export const AREAS: Record<AreaDaVaga, string> = { offensive: "ofensiva", appsec: "appsec", soc: "soc", iam: "acessos", infra: "infra", grc: "grc" };
export const NOMES_DO_NIVEL: Record<NivelDaVaga, string> = { "": "sem nível", intern: "estágio", junior: "júnior", mid: "pleno", senior: "sênior", specialist: "especialista", lead: "liderança" };
export const REVISOES: Record<NonNullable<Fase["exchange"]>, readonly [string, string, string]> = {
  interviews: ["refazer o currículo-base", "rever o tipo de vaga", "2 entrevistas simuladas"],
  accepted: ["trocar de programa", "rever o tipo de falha", "refazer um relatório recusado"],
};
export const TROCAS: Record<NonNullable<Fase["exchange"]>, string> = { interviews: "30 vagas extras + 1 simulada", accepted: "2 duplicados ou 1 write-up extra" };
export const CONTA_DA_BANDEJA: readonly EstagioDaVaga[] = ["sent", "interview", "offer", "closed"];
const DIAS_PERTO = 5;
const PRONTAS_NA_MESA = 6;

const alvo = (alvos: readonly Alvo[], kind: Alvo["kind"]): number | null => alvos.find((a) => a.kind === kind)?.value ?? null;
export const metaSemanal = (alvos: readonly Alvo[]): number => alvo(alvos, "weekly") ?? META_SEMANAL;

export function situacao(v: Vaga, hoje: string): { texto: string; atencao: boolean } {
  const ha = (dia: string): string => {
    const n = diasEntre(dia, hoje);
    return n <= 0 ? "hoje" : n === 1 ? "ontem" : `há ${n} dias`;
  };
  if (v.skipped_on !== null) return { texto: "não serve", atencao: false };
  if (v.stage === "sent" && v.sent_on !== null) return { texto: `mandei ${ha(v.sent_on)}`, atencao: false };
  if (v.stage !== "want") return { texto: NOMES_DO_ESTAGIO[v.stage], atencao: false };
  if (v.closed_on !== null) return { texto: "fechou", atencao: true };
  if (v.deadline !== null) {
    if (v.deadline < hoje) return { texto: "venceu", atencao: true };
    const perto = diasEntre(hoje, v.deadline) <= DIAS_PERTO;
    return { texto: perto ? `fecha ${rotuloDoDia(v.deadline, hoje)}` : `até ${diaCurto(v.deadline)}`, atencao: perto };
  }
  if (!v.confirmed) return { texto: "não confirmada", atencao: false };
  return { texto: v.posted_on === null ? "aberta" : ha(v.posted_on), atencao: false };
}

export function quadroDeVagas(vagas: readonly Vaga[], hoje: string): { naSemana: number; total: number; entrevistas: number } {
  return { naSemana: mandadasPorSemana(vagas).get(segundaDe(hoje)) ?? 0, total: vagas.filter((v) => v.sent_on !== null).length, entrevistas: vagas.filter((v) => v.interviewed_on !== null).length };
}

export function porDia(vagas: readonly Vaga[], hoje: string): { dia: string; n: number }[] {
  const segunda = segundaDe(hoje);
  return Array.from({ length: 7 }, (_, i) => somarDias(segunda, i)).map((dia) => ({ dia, n: vagas.filter((v) => v.sent_on === dia).length }));
}

export type FiltroDeNivel = "meu" | "acima" | "todas";
export const FILTROS: [FiltroDeNivel, string][] = [["meu", "para mim"], ["acima", "acima"], ["todas", "todas"]];

export function filtrar(lista: readonly Vaga[], nivel: FiltroDeNivel, areas: ReadonlySet<AreaDaVaga>, texto: string): { vagas: Vaga[]; areas: { id: AreaDaVaga; n: number }[] } {
  const palavras = simplificar(texto).split(/\s+/).filter((p) => p !== "");
  const base = lista.filter((v) => {
    if (nivel === "meu" && !serve(v) && !v.resume_ready) return false;
    if (nivel === "acima" && doMeuNivel(v)) return false;
    const tudo = simplificar(`${v.company} ${v.role} ${v.certs}`);
    return palavras.every((p) => tudo.includes(p));
  });
  return { vagas: areas.size === 0 ? base : base.filter((v) => areas.has(v.area)), areas: AREAS_DA_VAGA.map((id) => ({ id, n: base.filter((v) => v.area === id).length })).filter((a) => a.n > 0 || areas.has(a.id)) };
}

export const bandeja = (vagas: readonly Vaga[], stage: EstagioDaVaga): Vaga[] =>
  vagas.filter((v) => (stage === "closed" ? v.stage === "closed" || v.skipped_on !== null : v.stage === stage && v.skipped_on === null)).toSorted((a, b) => (b.sent_on ?? b.skipped_on ?? "").localeCompare(a.sent_on ?? a.skipped_on ?? "") || a.id.localeCompare(b.id));

export const parecida = (v: Vaga, vagas: readonly Vaga[]): Vaga | null => (v.stage === "want" ? (vagas.find((x) => x.id !== v.id && x.sent_on !== null && digital(x.company, x.role) === digital(v.company, v.role)) ?? null) : null);

export function ritmo(vagas: readonly Vaga[], hoje: string): number {
  const desde = somarDias(hoje, -13);
  return Math.round(vagas.filter((v) => serve(v) && v.posted_on !== null && v.posted_on >= desde && v.posted_on <= hoje).length / 2);
}

export function resumoDaBusca(b: Busca | undefined, hoje: string): string {
  if (b === undefined) return "busca desligada";
  if (b.error !== null) return `a busca parou · ${b.error}`;
  if (b.finished_at === null) return b.day === null ? "ainda não buscou" : `buscando · ${b.added} ${b.added === 1 ? "nova" : "novas"}`;
  return `busca ${b.last_day === hoje ? "de hoje" : `de ${diaCurto(b.last_day ?? hoje)}`} · ${b.added} ${b.added === 1 ? "nova" : "novas"} · ${b.closed} ${b.closed === 1 ? "fechou" : "fecharam"}`;
}

export type Niveis = ReadonlyMap<string, number>;
export const passa = (pede: readonly string[], niveis: Niveis): boolean => pede.length > 0 && pede.every((id) => (niveis.get(id) ?? 0) > 0);

const lidas = (fila: readonly Vaga[]): Vaga[] => fila.filter((v) => serve(v) && v.requirement_ids.length >= 2);
export function abreCom(fila: readonly Vaga[], niveis: Niveis): { abre: number; de: number } {
  const base = lidas(fila);
  return { abre: base.filter((v) => passa(v.requirement_ids, niveis)).length, de: base.length };
}

export interface Estudo {
  requisito: Requisito;
  ganho: number;
  pedem: number;
}

export function estudos(fila: readonly Vaga[], requisitos: readonly Requisito[]): Estudo[] {
  const niveis = new Map(requisitos.map((r) => [r.id, r.level]));
  const agora = abreCom(fila, niveis).abre;
  return requisitos
    .filter((r) => r.level === 0)
    .map((requisito) => ({ requisito, ganho: abreCom(fila, new Map([...niveis, [requisito.id, 1]])).abre - agora, pedem: fila.filter((v) => serve(v) && v.requirement_ids.includes(requisito.id)).length }))
    .toSorted((a, b) => b.ganho - a.ganho || b.pedem - a.pedem)
    .slice(0, 3);
}

export interface NaMesa {
  id: string;
  nome: string;
  cargo: string;
  pede: string[];
  meta: boolean;
  aberta: Vaga | null;
}

export function medidores(metas: readonly MetaFixa[], vagas: readonly Vaga[], fila: readonly Vaga[], hoje: string): NaMesa[] {
  const ordem = metas.toSorted((a, b) => a.sort - b.sort);
  const fixas = ordem.map((m): NaMesa => {
    const primeira = ordem.find((x) => x.names.some((n) => m.names.includes(n)))?.id;
    const daMeta = vagas.filter((v) => v.target_id !== null && v.target_id === primeira && naFila(v, hoje));
    const aberta = daMeta.find(serve) ?? null;
    const lida = [aberta, ...daMeta].find((v) => (v?.requirement_ids.length ?? 0) > 0);
    return { id: m.id, nome: m.role !== "" && ordem.filter((x) => x.company === m.company).length > 1 ? `${m.company} ${m.role}` : m.company, cargo: m.role !== "" ? m.role : (lida?.role ?? "nenhum anúncio lido ainda"), pede: m.requirement_ids.length > 0 ? m.requirement_ids : (lida?.requirement_ids ?? []), meta: true, aberta };
  });
  const naMeta = new Set(fixas.flatMap((f, i) => (ordem[i]?.requirement_ids.length === 0 && f.aberta !== null ? [f.aberta.id] : [])));
  const prontas = fila.filter((v) => v.resume_ready && v.requirement_ids.length > 0 && !naMeta.has(v.id)).slice(0, PRONTAS_NA_MESA);
  return [...fixas, ...prontas.map((v): NaMesa => ({ id: v.id, nome: prontas.filter((x) => x.company === v.company).length > 1 ? `${v.company} ${NOMES_DO_NIVEL[v.level]}` : v.company, cargo: v.role, pede: v.requirement_ids, meta: false, aberta: v }))];
}
