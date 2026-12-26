import { doIso, MS_DIA, partesLocais, type Tarefa } from "@anota/shared";

export type Vista = "hoje" | "abertas" | { tipo: "project"; id: string };

export interface Dia {
  inicio: number;
  fim: number;
  offset: number;
}

export type Classe = "atrasada" | "hoje" | "agendada" | "semdata";

export interface TarefaVista {
  tarefa: Tarefa;
  titulo: string;
  feita: boolean;
  temAba: boolean;
  area: string | null;
  areaPropria: boolean;
  projeto: string | null;
  hora: string | null;
  semHora: boolean;
  atraso: string | null;
  quando: string | null;
  classe: Classe;
}

export type Grupo = [nome: string, ts: TarefaVista[], tipo: "atrasadas" | "hoje" | "proximas" | "semdata" | "feitas"];

const DIAS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
export const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const DIAS_LONGOS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

export const dois = (n: number): string => String(n).padStart(2, "0");

export function idVista(vista: Vista): string {
  return typeof vista === "string" ? vista : `${vista.tipo}:${vista.id}`;
}

export function codigoArea(nome: string): string {
  return nome
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .slice(0, 2)
    .toUpperCase();
}

export function saudacao(hora: number): string {
  if (hora < 6) return "boa madrugada";
  if (hora < 12) return "bom dia";
  if (hora < 18) return "boa tarde";
  return "boa noite";
}

export function dataCurta(agora: number, offset: number): string {
  const p = partesLocais(agora, offset);
  return `${DIAS_LONGOS[p.diaSemana] ?? ""} · ${dois(p.dia)}.${dois(p.mes)}`;
}

export function hhmm(ms: number, offset: number): string {
  const p = partesLocais(ms, offset);
  return `${dois(p.hora)}:${dois(p.minuto)}`;
}

export function temHora(ms: number, offset: number): boolean {
  const p = partesLocais(ms, offset);
  return p.hora !== 0 || p.minuto !== 0 || p.segundo !== 0 || p.milis !== 0;
}

function diaMes(ms: number, offset: number): string {
  const p = partesLocais(ms, offset);
  return `${dois(p.dia)}/${dois(p.mes)}`;
}

export function rotuloAtraso(due: number, dia: Dia): string {
  if (due >= dia.inicio - MS_DIA) return "ontem";
  if (due >= dia.inicio - 7 * MS_DIA) return DIAS[partesLocais(due, dia.offset).diaSemana] ?? "";
  return diaMes(due, dia.offset);
}

export function rotuloFuturo(due: number, dia: Dia): string {
  if (due < dia.fim + MS_DIA) return "amanhã";
  if (due < dia.fim + 7 * MS_DIA) return DIAS[partesLocais(due, dia.offset).diaSemana] ?? "";
  return diaMes(due, dia.offset);
}

export function rotuloData(due: number, dia: Dia): string {
  const p = partesLocais(due, dia.offset);
  const hora = temHora(due, dia.offset) ? ` · ${hhmm(due, dia.offset)}` : "";
  if (due < dia.fim) return `hoje${hora}`;
  if (due < dia.fim + MS_DIA) return `amanhã${hora}`;
  if (due < dia.fim + 2 * MS_DIA) return `depois${hora}`;
  return `${DIAS[p.diaSemana] ?? ""} ${dois(p.dia)}${hora}`;
}

export function vencimento(t: TarefaVista): string {
  if (t.atraso !== null) return `${t.atraso} · atrasada`;
  if (t.hora !== null) return `hoje · ${t.hora}`;
  if (t.semHora) return "hoje · sem hora";
  return t.quando ?? "sem data";
}

export function paraVista(tarefa: Tarefa, dia: Dia, areaDoProjeto: (idProjeto: string) => string | null, temAba: (idProjeto: string) => boolean = () => true): TarefaVista {
  const due = tarefa.due_at === null ? null : doIso(tarefa.due_at);
  let classe: Classe = tarefa.pinned ? "hoje" : "semdata";
  let hora: string | null = null;
  let semHora = false;
  let atraso: string | null = null;
  let quando: string | null = null;
  if (due !== null) {
    if (due < dia.inicio) {
      classe = "atrasada";
      atraso = rotuloAtraso(due, dia);
    } else if (due < dia.fim) {
      classe = "hoje";
      if (temHora(due, dia.offset)) hora = hhmm(due, dia.offset);
      else semHora = true;
    } else {
      classe = "agendada";
      quando = temHora(due, dia.offset) ? `${rotuloFuturo(due, dia)} · ${hhmm(due, dia.offset)}` : rotuloFuturo(due, dia);
    }
  }
  const areaPropria = tarefa.area_id !== null;
  const area = areaPropria ? tarefa.area_id : tarefa.project_id === null ? null : areaDoProjeto(tarefa.project_id);
  return {
    tarefa,
    titulo: tarefa.title,
    feita: tarefa.status === "done",
    temAba: tarefa.project_id !== null && temAba(tarefa.project_id),
    area,
    areaPropria,
    projeto: tarefa.project_id,
    hora,
    semHora,
    atraso,
    quando,
    classe,
  };
}

export function concluidaHoje(t: TarefaVista, dia: Dia): boolean {
  if (!t.feita) return true;
  return t.tarefa.completed_at !== null && (doIso(t.tarefa.completed_at) ?? 0) >= dia.inicio;
}

const ORDEM: Record<Classe, number> = { atrasada: 0, hoje: 1, agendada: 2, semdata: 3 };

const posicao = (t: TarefaVista): number => (t.classe === "agendada" && t.tarefa.pinned ? ORDEM.hoje : ORDEM[t.classe]);

export const semArea = (t: TarefaVista): boolean => t.area === null && t.projeto === null;

export const SEM_AREA = "sem";

export const naArea = (t: TarefaVista, area: string | null): boolean => area === null || (area === SEM_AREA ? semArea(t) : t.area === area);

export function conjunto(vista: Vista, ts: TarefaVista[]): TarefaVista[] {
  if (vista === "hoje") return ts.filter((t) => posicao(t) <= ORDEM.hoje);
  if (vista === "abertas") return porData(ts.filter((t) => !t.temAba || posicao(t) <= ORDEM.hoje));
  return porData(ts.filter((t) => t.projeto === vista.id));
}

function porData(ts: TarefaVista[]): TarefaVista[] {
  return ts.toSorted((a, b) => posicao(a) - posicao(b) || (a.tarefa.due_at ?? "").localeCompare(b.tarefa.due_at ?? ""));
}

export function grupos(ts: TarefaVista[]): Grupo[] {
  const abertas = ts.filter((t) => !t.feita);
  const de = (n: number): TarefaVista[] => abertas.filter((t) => posicao(t) === n);
  const todos: Grupo[] = [
    ["atrasadas", de(ORDEM.atrasada), "atrasadas"],
    ["hoje", de(ORDEM.hoje), "hoje"],
    ["próximas", de(ORDEM.agendada), "proximas"],
    ["sem data", de(ORDEM.semdata), "semdata"],
    ["concluídas", ts.filter((t) => t.feita), "feitas"],
  ];
  return todos.filter(([, lista]) => lista.length > 0);
}

export interface DestinoCaptura {
  area_id: string | null;
  project_id: string | null;
  inbox: boolean;
}

export function destinoDaCaptura(vista: Vista, captura: { inbox: boolean }): DestinoCaptura {
  if (typeof vista === "object") return { area_id: null, project_id: vista.id, inbox: false };
  return { area_id: null, project_id: null, inbox: captura.inbox };
}
