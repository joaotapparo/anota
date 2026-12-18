import { doIso, inicioDoDiaLocal, MS_DIA, partesLocais, type Tarefa } from "@anota/shared";

export type Vista = "hoje" | "inbox" | { tipo: "area" | "project"; id: string };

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
  inbox: boolean;
  area: string | null;
  areaPropria: boolean;
  projeto: string | null;
  hora: string | null;
  semHora: boolean;
  atraso: string | null;
  quando: string | null;
  classe: Classe;
}

export type Grupo = [nome: string, ts: TarefaVista[], tipo: "" | "atrasadas" | "feitas"];

const DIAS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const DIAS_LONGOS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

export const dois = (n: number): string => String(n).padStart(2, "0");

export function diaDe(agora: number, offset: number): Dia {
  const inicio = inicioDoDiaLocal(agora, offset);
  return { inicio, fim: inicio + MS_DIA, offset };
}

export function idVista(vista: Vista): string {
  return typeof vista === "string" ? vista : `${vista.tipo}:${vista.id}`;
}

export function vistaDe(valor: string): Vista | null {
  if (valor === "hoje" || valor === "inbox") return valor;
  const separador = valor.indexOf(":");
  if (separador === -1) return null;
  const tipo = valor.slice(0, separador);
  const id = valor.slice(separador + 1);
  return (tipo === "area" || tipo === "project") && id !== "" ? { tipo, id } : null;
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

export function paraVista(tarefa: Tarefa, dia: Dia, areaDoProjeto: (idProjeto: string) => string | null): TarefaVista {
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
    inbox: tarefa.inbox,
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

export function conjunto(vista: Vista, ts: TarefaVista[]): TarefaVista[] {
  if (vista === "inbox") return ts.filter((t) => t.inbox);
  if (vista === "hoje") return ts.filter((t) => t.classe === "atrasada" || t.classe === "hoje" || t.tarefa.pinned);
  if (vista.tipo === "area") return ts.filter((t) => t.area === vista.id);
  return ts.filter((t) => t.projeto === vista.id);
}

export function grupos(vista: Vista, ts: TarefaVista[]): Grupo[] {
  const abertas = ts.filter((t) => !t.feita);
  const feitas = ts.filter((t) => t.feita);
  if (vista === "inbox") {
    const saida: Grupo[] = [];
    if (abertas.length > 0) saida.push(["inbox", abertas, ""]);
    if (feitas.length > 0) saida.push(["concluídas", feitas, "feitas"]);
    return saida;
  }
  const saida: Grupo[] = [];
  const atrasadas = abertas.filter((t) => t.classe === "atrasada");
  if (atrasadas.length > 0) saida.push(["atrasadas", atrasadas, "atrasadas"]);
  const hoje = abertas.filter((t) => t.classe === "hoje" || t.tarefa.pinned);
  if (hoje.length > 0) saida.push([vista === "hoje" ? "hoje" : "com data hoje", hoje, ""]);
  if (vista !== "hoje") {
    const agendadas = abertas.filter((t) => t.classe === "agendada" && !t.tarefa.pinned);
    if (agendadas.length > 0) saida.push(["agendadas", agendadas, ""]);
    const semData = abertas.filter((t) => t.classe === "semdata");
    if (semData.length > 0) saida.push(["sem data", semData, ""]);
  }
  if (feitas.length > 0) saida.push(["concluídas", feitas, "feitas"]);
  return saida;
}

export function infoVista(vista: Vista, visiveis: TarefaVista[], contexto: { nome: string; tipo: string; saudacao: string; data: string }): [string, string] {
  const n = visiveis.filter((t) => !t.feita).length;
  if (vista === "hoje") {
    const atrasadas = visiveis.filter((t) => !t.feita && t.classe === "atrasada").length;
    return ["hoje", `${contexto.saudacao} · ${contexto.data} · ${dois(n)} abertas${atrasadas ? ` · ${dois(atrasadas)} atrasadas` : ""}`];
  }
  if (vista === "inbox") return ["inbox", `sem área · ${dois(n)} itens · clique num código para triar`];
  return [contexto.nome, `${contexto.tipo} · ${dois(n)} abertas`];
}

export interface DestinoCaptura {
  area_id: string | null;
  project_id: string | null;
  inbox: boolean;
}

export function destinoDaCaptura(vista: Vista, captura: { inbox: boolean }): DestinoCaptura {
  if (typeof vista === "object") {
    return vista.tipo === "area" ? { area_id: vista.id, project_id: null, inbox: false } : { area_id: null, project_id: vista.id, inbox: false };
  }
  return { area_id: null, project_id: null, inbox: captura.inbox };
}
