import { mandadasPorSemana, META_SEMANAL, segundaDe, somarDias, type Alvo, type EstagioDaVaga, type Fase, type Requisito, type Vaga } from "@anota/shared";
import { diaCurto, rotuloDoDia } from "./dinheiroVista";

export const NOMES_DO_ESTAGIO: Record<EstagioDaVaga, string> = { want: "quero", sent: "mandei", interview: "entrevista", offer: "proposta", closed: "não deu" };
export const REVISOES: Record<NonNullable<Fase["exchange"]>, readonly [string, string, string]> = {
  interviews: ["refazer o currículo-base", "rever o tipo de vaga", "2 entrevistas simuladas"],
  accepted: ["trocar de programa", "rever o tipo de falha", "refazer um relatório recusado"],
};
export const TROCAS: Record<NonNullable<Fase["exchange"]>, string> = { interviews: "30 vagas extras + 1 simulada", accepted: "2 duplicados ou 1 write-up extra" };
export const PASTAS = 8;
const DIAS_PERTO = 5;

const diasEntre = (de: string, ate: string): number => Math.round((Date.parse(ate) - Date.parse(de)) / 86_400_000);
const alvo = (alvos: readonly Alvo[], kind: Alvo["kind"]): number | null => alvos.find((a) => a.kind === kind)?.value ?? null;
export const metaSemanal = (alvos: readonly Alvo[]): number => alvo(alvos, "weekly") ?? META_SEMANAL;
export const metaDeEntrevistas = (alvos: readonly Alvo[]): number | null => alvo(alvos, "interviews");
export const certificados = (alvos: readonly Alvo[]): Alvo[] => alvos.filter((a) => a.kind === "certificate").toSorted((a, b) => b.value - a.value);

export const prazoPerto = (v: Vaga, hoje: string): boolean => v.stage === "want" && v.deadline !== null && v.deadline >= hoje && diasEntre(hoje, v.deadline) <= DIAS_PERTO;

export function situacao(v: Vaga, hoje: string): string {
  if (v.stage === "sent" && v.sent_on !== null) {
    const n = diasEntre(v.sent_on, hoje);
    return n <= 0 ? "hoje" : n === 1 ? "ontem" : `há ${n} dias`;
  }
  if (v.stage !== "want") return NOMES_DO_ESTAGIO[v.stage];
  if (v.deadline === null) return "sem prazo";
  if (v.deadline < hoje) return "venceu";
  return prazoPerto(v, hoje) ? `fecha ${rotuloDoDia(v.deadline, hoje)}` : diaCurto(v.deadline);
}

export interface QuadroDeVagas {
  prontas: Vaga[];
  conversa: Vaga[];
  mandadas: Vaga[];
  fechadas: Vaga[];
  naSemana: number;
  faltam: number;
  total: number;
  entrevistas: number;
  semanas: { dia: string; n: number }[];
}

export function quadroDeVagas(vagas: readonly Vaga[], hoje: string, meta: number): QuadroDeVagas {
  const de = (...estagios: EstagioDaVaga[]) => vagas.filter((v) => estagios.includes(v.stage));
  const recentes = (a: Vaga, b: Vaga) => (b.sent_on ?? "").localeCompare(a.sent_on ?? "") || a.company.localeCompare(b.company);
  const prazo = (v: Vaga) => (v.deadline === null ? "9" : v.deadline < hoje ? `99${v.deadline}` : v.deadline);
  const semanas = mandadasPorSemana(vagas);
  const atual = segundaDe(hoje);
  const naSemana = semanas.get(atual) ?? 0;
  return {
    prontas: de("want").toSorted((a, b) => prazo(a).localeCompare(prazo(b)) || (b.score ?? 0) - (a.score ?? 0) || a.company.localeCompare(b.company)),
    conversa: de("offer", "interview").toSorted((a, b) => Number(b.stage === "offer") - Number(a.stage === "offer") || recentes(a, b)),
    mandadas: de("sent").toSorted(recentes),
    fechadas: de("closed").toSorted(recentes),
    naSemana,
    faltam: Math.max(0, meta - naSemana),
    total: vagas.filter((v) => v.sent_on !== null).length,
    entrevistas: vagas.filter((v) => v.interviewed_on !== null).length,
    semanas: [-3, -2, -1, 0].map((i) => somarDias(atual, i * 7)).map((dia) => ({ dia, n: semanas.get(dia) ?? 0 })),
  };
}

export function pastasDaGaveta(q: QuadroDeVagas, sel: Vaga | null): Vaga[] {
  const lista = [...q.prontas, ...q.conversa, ...q.mandadas].slice(0, PASTAS);
  return sel === null || lista.some((v) => v.id === sel.id) ? lista : [...lista.slice(0, PASTAS - 1), sel];
}

export const doMaisPedido = (rs: readonly Requisito[]): Requisito[] => rs.toSorted((a, b) => b.jobs - a.jobs || a.title.localeCompare(b.title));

export function quantoTenho(rs: readonly Requisito[]): number {
  const peso = rs.reduce((s, r) => s + r.jobs, 0);
  return peso === 0 ? 0 : Math.round((rs.reduce((s, r) => s + (r.jobs * r.level) / 2, 0) / peso) * 100);
}

export interface Encaixe {
  vaga: Vaga;
  pct: number;
  falta: string | null;
}

export function ondeEntro(vagas: readonly Vaga[], rs: readonly Requisito[]): Encaixe[] {
  const porId = new Map(rs.map((r) => [r.id, r]));
  return vagas
    .filter((v) => v.stage === "want")
    .flatMap((vaga): Encaixe[] => {
      const pedidos = vaga.requirement_ids.flatMap((id) => porId.get(id) ?? []);
      if (pedidos.length === 0) return [];
      return [{ vaga, pct: Math.round((pedidos.reduce((s, r) => s + r.level / 2, 0) / pedidos.length) * 100), falta: pedidos.toSorted((a, b) => a.level - b.level).find((r) => r.level < 2)?.title ?? null }];
    })
    .toSorted((a, b) => b.pct - a.pct || (b.vaga.score ?? 0) - (a.vaga.score ?? 0))
    .slice(0, 4);
}
