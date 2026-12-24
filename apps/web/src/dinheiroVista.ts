import { periodoRecorrente, somarDias, vencimentosEntre, type Ajuste, type Categoria, type Conta, type Lancamento, type Orcamento, type Recorrente, type RegraRecorrente } from "@anota/shared";

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const SEMANA = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const NUMERO = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const MAX_CENTAVOS = 100_000_000_00;

export const numero = (centavos: number): string => NUMERO.format(Math.abs(centavos) / 100);
export const reais = (centavos: number): string => `${centavos < 0 ? "−" : ""}R$ ${numero(centavos)}`;
export const comSinal = (centavos: number): string => `${centavos < 0 ? "−" : "+"}R$ ${numero(centavos)}`;
export const valorAssinado = (l: Pick<Lancamento, "kind" | "amount_cents">): number => (l.kind === "income" ? l.amount_cents : -l.amount_cents);

export function centavosDigitados(texto: string, comNegativo = false): number | null {
  const digitos = texto.replace(/\D/g, "");
  if (digitos === "") return null;
  const valor = Math.min(MAX_CENTAVOS, Number(digitos));
  return comNegativo && /^\s*[-−]/.test(texto) ? -valor : valor;
}

export function saldoDaConta(contaId: string, lancamentos: readonly Lancamento[], ajustes: readonly Ajuste[]): number {
  let saldo = 0;
  for (const l of lancamentos) {
    if (l.account_id !== contaId) continue;
    saldo += valorAssinado(l);
    if (l.kind === "expense" && l.reimbursed_on !== null) saldo += l.amount_cents;
  }
  for (const a of ajustes) if (a.account_id === contaId) saldo += a.amount_cents;
  return saldo;
}

export interface GastoDaCategoria {
  categoria: Categoria;
  meta: Orcamento | null;
  gasto: number;
}

export interface ResumoDoMes {
  entradas: number;
  saidas: number;
  aReceber: number;
  categorias: GastoDaCategoria[];
  metasPct: number | null;
}

export const pct = (g: GastoDaCategoria): number => (g.meta === null ? 0 : g.gasto / g.meta.monthly_limit_cents);

export function resumoDoMes(mes: string, lancamentos: readonly Lancamento[], categorias: readonly Categoria[], metas: readonly Orcamento[]): ResumoDoMes {
  let entradas = 0;
  let saidas = 0;
  let aReceber = 0;
  const gastos = new Map<string, number>();
  for (const l of lancamentos) {
    if (l.kind === "expense" && l.reimbursable_by !== null) {
      if (l.reimbursed_on === null) aReceber += l.amount_cents;
      continue;
    }
    if (!l.day.startsWith(mes)) continue;
    if (l.kind === "income") {
      entradas += l.amount_cents;
      continue;
    }
    saidas += l.amount_cents;
    if (l.category_id !== null) gastos.set(l.category_id, (gastos.get(l.category_id) ?? 0) + l.amount_cents);
  }
  const lista = ordenadas(categorias).map((categoria): GastoDaCategoria => ({ categoria, meta: metas.find((m) => m.category_id === categoria.id) ?? null, gasto: gastos.get(categoria.id) ?? 0 }));
  let usado = 0;
  let limite = 0;
  for (const g of lista) {
    if (g.meta === null) continue;
    usado += Math.min(g.gasto, g.meta.monthly_limit_cents);
    limite += g.meta.monthly_limit_cents;
  }
  return { entradas, saidas, aReceber, categorias: lista, metasPct: limite === 0 ? null : Math.round((usado / limite) * 100) };
}

export function ordenadas<T extends Pick<Conta, "id" | "name" | "sort">>(linhas: readonly T[]): T[] {
  return linhas.toSorted((a, b) => a.sort - b.sort || a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
}

export interface DiaDoExtrato {
  dia: string;
  lancamentos: Lancamento[];
}

export function extrato(lancamentos: readonly Lancamento[], mes: string, contaId: string | null): DiaDoExtrato[] {
  const dias = new Map<string, Lancamento[]>();
  const doMes = lancamentos.filter((l) => l.day.startsWith(mes) && (contaId === null || l.account_id === contaId));
  for (const l of doMes.toSorted((a, b) => b.day.localeCompare(a.day) || b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id))) {
    const lista = dias.get(l.day);
    if (lista === undefined) dias.set(l.day, [l]);
    else lista.push(l);
  }
  return [...dias.entries()].map(([dia, lista]) => ({ dia, lancamentos: lista }));
}

export const nomeDoMes = (mes: string): string => MESES[Number(mes.slice(5, 7)) - 1] ?? "";

export function mudarMes(mes: string, passo: number): string {
  const total = Number(mes.slice(0, 4)) * 12 + Number(mes.slice(5, 7)) - 1 + passo;
  return `${String(Math.floor(total / 12)).padStart(4, "0")}-${String((total % 12) + 1).padStart(2, "0")}`;
}

export const diaCurto = (dia: string): string => `${dia.slice(8, 10)} ${nomeDoMes(dia).slice(0, 3)}`;

export function rotuloDoDia(dia: string, hoje: string): string {
  if (dia === hoje) return "hoje";
  if (dia === somarDias(hoje, -1)) return "ontem";
  if (dia === somarDias(hoje, 1)) return "amanhã";
  return diaCurto(dia);
}

export function rotuloDaRegra(r: RegraRecorrente): string {
  if (r.frequency === "weekly") return `toda semana · ${SEMANA[r.day_of_week ?? 0] ?? ""}`;
  if (r.frequency === "yearly") return `todo ano · ${r.day_of_month ?? 1} ${(MESES[(r.month ?? 1) - 1] ?? "").slice(0, 3)}`;
  return `todo mês · dia ${r.day_of_month ?? 1}`;
}

export const diaDaRegra = (r: Pick<Recorrente, "frequency" | "day_of_month" | "day_of_week">): string =>
  r.frequency === "weekly" ? (SEMANA[r.day_of_week ?? 0] ?? "").slice(0, 3) : String(r.day_of_month ?? 1).padStart(2, "0");

export function inicioDaRegra(regra: RegraRecorrente, hoje: string): string {
  const p = periodoRecorrente(regra, hoje);
  if (p === null || p.vencimento >= hoje) return hoje;
  return regra.frequency === "weekly" ? somarDias(p.periodo, 7) : `${mudarMes(hoje.slice(0, 7), 1)}-01`;
}

export const aReceber = (lancamentos: readonly Lancamento[]): Lancamento[] =>
  lancamentos.filter((l) => l.kind === "expense" && l.reimbursable_by !== null && l.reimbursed_on === null).toSorted((a, b) => b.day.localeCompare(a.day) || b.id.localeCompare(a.id));

export const quemDeve = (lancamentos: readonly Lancamento[]): string[] => [...new Set(lancamentos.toSorted((a, b) => b.day.localeCompare(a.day)).flatMap((l) => (l.reimbursable_by === null ? [] : [l.reimbursable_by])))];

export const META_PERTO = 0.8;

export function metasPerto(resumo: ResumoDoMes): GastoDaCategoria[] {
  return resumo.categorias.filter((g) => g.meta !== null && pct(g) >= META_PERTO).toSorted((a, b) => pct(b) - pct(a));
}

export function vencemAmanha(recorrentes: readonly Recorrente[], lancamentos: readonly Lancamento[], hoje: string): Recorrente[] {
  const amanha = somarDias(hoje, 1);
  return recorrentes.filter((r) => r.kind === "expense" && vencimentosEntre(r, amanha, amanha).some((p) => !lancamentos.some((l) => l.recurring_id === r.id && l.recurring_period === p.periodo)));
}
