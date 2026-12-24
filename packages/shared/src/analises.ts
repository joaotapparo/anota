import { periodoRecorrente, type Categoria, type Conta, type Lancamento, type Recorrente } from "./financas";
import { diaLocal, diaSemana, somarDias } from "./habitos";
import type { Tarefa } from "./schemas";
import { doIso } from "./tempo";

export interface Previsto {
  recorrente: Recorrente;
  periodo: string;
  vencimento: string;
}

export function vencimentosEntre(regra: Recorrente, de: string, ate: string): Previsto[] {
  if (!regra.active || regra.deleted_at !== null) return [];
  const achados = new Map<string, Previsto>();
  for (let dia = de; dia <= ate; dia = somarDias(dia, 1)) {
    const p = periodoRecorrente(regra, dia);
    if (p === null || achados.has(p.periodo)) continue;
    if (p.vencimento < de || p.vencimento > ate || p.vencimento < regra.start_day) continue;
    if (regra.end_day !== null && p.vencimento > regra.end_day) continue;
    achados.set(p.periodo, { recorrente: regra, ...p });
  }
  return [...achados.values()];
}

export function fimDoMes(dia: string): string {
  const proximo = somarDias(`${dia.slice(0, 7)}-28`, 4);
  return somarDias(`${proximo.slice(0, 7)}-01`, -1);
}

export interface Previsao {
  ate: string;
  itens: Previsto[];
  entradas: number;
  saidas: number;
  saldo: number;
}

export function preverMes(saldo: number, recorrentes: readonly Recorrente[], lancamentos: readonly Lancamento[], hoje: string): Previsao {
  const ate = fimDoMes(hoje);
  const feitos = new Set(lancamentos.filter((l) => l.recurring_id !== null).map((l) => `${l.recurring_id ?? ""}|${l.recurring_period ?? ""}`));
  const itens = recorrentes
    .flatMap((r) => vencimentosEntre(r, r.as_task ? `${hoje.slice(0, 7)}-01` : hoje, ate))
    .filter((p) => !feitos.has(`${p.recorrente.id}|${p.periodo}`))
    .toSorted((a, b) => a.vencimento.localeCompare(b.vencimento) || a.recorrente.id.localeCompare(b.recorrente.id));
  const somar = (tipo: "income" | "expense"): number => itens.reduce((s, p) => s + (p.recorrente.kind === tipo ? p.recorrente.amount_cents : 0), 0);
  const entradas = somar("income");
  const saidas = somar("expense");
  return { ate, itens, entradas, saidas, saldo: saldo + entradas - saidas };
}

export interface ComparacaoCategoria {
  category_id: string | null;
  atual: number;
  anterior: number;
}

export interface Comparacao {
  atual: number;
  anterior: number;
  ateODia: number | null;
  categorias: ComparacaoCategoria[];
}

function mesAnterior(mes: string): string {
  return somarDias(`${mes}-01`, -1).slice(0, 7);
}

export function compararMeses(mes: string, lancamentos: readonly Lancamento[], hoje: string): Comparacao {
  const corrente = hoje.slice(0, 7) === mes;
  const limite = corrente && hoje !== fimDoMes(hoje) ? hoje.slice(8, 10) : "31";
  const antes = mesAnterior(mes);
  const somas = new Map<string | null, ComparacaoCategoria>();
  for (const l of lancamentos) {
    if (l.deleted_at !== null || l.kind !== "expense" || l.reimbursable_by !== null || l.day.slice(8, 10) > limite) continue;
    const m = l.day.slice(0, 7);
    if (m !== mes && m !== antes) continue;
    const c = somas.get(l.category_id) ?? { category_id: l.category_id, atual: 0, anterior: 0 };
    if (m === mes) c.atual += l.amount_cents;
    else c.anterior += l.amount_cents;
    somas.set(l.category_id, c);
  }
  const categorias = [...somas.values()].toSorted((a, b) => Math.abs(b.atual - b.anterior) - Math.abs(a.atual - a.anterior) || String(a.category_id).localeCompare(String(b.category_id)));
  return {
    atual: categorias.reduce((s, c) => s + c.atual, 0),
    anterior: categorias.reduce((s, c) => s + c.anterior, 0),
    ateODia: limite === "31" ? null : Number(limite),
    categorias,
  };
}

export const semAcento = (texto: string): string => texto.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export interface GastoFalado {
  kind: "income" | "expense";
  amount_cents: number;
  description: string;
  category_id: string | null;
  account_id: string | null;
  day: string;
}

const VALOR = /(?:r\$\s*)?(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?(?:\s*(?:reais|real|conto|contos|pila))?(?:\s+e\s+(\d{1,2})(?:\s+centavos)?)?/i;
const SOBRA = /^(?:(?:gastei|paguei|comprei|lancar|lançar|lanca|lança|recebi|ganhei|entrou|foi|foram|de|do|da|no|na|nos|nas|com|em|por|pelo|pela|um|uma|o|a)\s+)+/i;
const PONTA = /\s+(?:de|do|da|no|na|com|em|por)$/i;

function semPalavra(texto: string, palavra: string): string {
  const i = semAcento(texto).indexOf(semAcento(palavra));
  return i < 0 || semAcento(texto).length !== texto.length ? texto : `${texto.slice(0, i)} ${texto.slice(i + palavra.length)}`;
}

function contem(texto: string, nome: string): boolean {
  return ` ${semAcento(texto).replace(/[^\p{L}\p{N}]+/gu, " ")} `.includes(` ${semAcento(nome).replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `);
}

export function lerGasto(frase: string, categorias: readonly Pick<Categoria, "id" | "name">[], contas: readonly Pick<Conta, "id" | "name">[], hoje: string): GastoFalado | null {
  let texto = frase.normalize("NFC").trim();
  const v = VALOR.exec(texto);
  if (v === null) return null;
  const centavos = v[2] !== undefined ? v[2].padEnd(2, "0") : (v[3] ?? "0").padStart(2, "0");
  const amount_cents = Number((v[1] ?? "0").replaceAll(".", "")) * 100 + Number(centavos);
  if (amount_cents <= 0 || amount_cents > 100_000_000_00) return null;
  const kind = /\b(recebi|ganhei|entrou)\b/i.test(texto) ? "income" : "expense";
  texto = `${texto.slice(0, v.index)} ${texto.slice(v.index + v[0].length)}`;
  let day = hoje;
  for (const [palavra, dias] of [["anteontem", -2], ["ontem", -1], ["hoje", 0]] as const) {
    if (!contem(texto, palavra)) continue;
    day = somarDias(hoje, dias);
    texto = semPalavra(texto, palavra);
    break;
  }
  const maior = <T extends { name: string }>(lista: readonly T[]): T | null => lista.filter((x) => contem(texto, x.name)).toSorted((a, b) => b.name.length - a.name.length)[0] ?? null;
  const conta = contas.length > 1 ? maior(contas) : null;
  if (conta !== null) texto = semPalavra(texto, conta.name);
  const categoria = maior(categorias);
  const limpar = (t: string): string => `${t.replace(/\s+/g, " ").trim()} `.replace(SOBRA, "").trim().replace(PONTA, "").trim();
  let description = limpar(texto);
  if (categoria !== null) {
    const semCategoria = limpar(semPalavra(texto, categoria.name));
    description = semCategoria === "" ? categoria.name.toLowerCase() : semCategoria;
  }
  if (description === "") description = kind === "expense" ? "gasto" : "entrada";
  return { kind, amount_cents, description: description.slice(0, 500), category_id: categoria?.id ?? null, account_id: conta?.id ?? null, day };
}

export function combina(texto: string, busca: string): boolean {
  const alvo = semAcento(texto);
  const termos = semAcento(busca).split(/\s+/).filter((t) => t !== "");
  return termos.length > 0 && termos.every((t) => alvo.includes(t));
}

export interface Par {
  atual: number;
  anterior: number;
}

export interface DadosDaSemana {
  tarefas: readonly Pick<Tarefa, "status" | "completed_at" | "deleted_at">[];
  checks: readonly { day: string; deleted_at: string | null }[];
  agua: readonly { day: string; value: number | null }[];
  lancamentos: readonly Lancamento[];
}

export interface ResumoDaSemana {
  de: string;
  ate: string;
  tarefas: Par;
  habitos: Par;
  agua: Par;
  gastos: Par;
  maiorCategoria: { category_id: string; total: number } | null;
}

export function resumirSemana(d: DadosDaSemana, hoje: string, tz: number): ResumoDaSemana {
  const passados = (diaSemana(hoje) + 6) % 7;
  const de = somarDias(hoje, -passados);
  const par = (itens: readonly { day: string; valor: number }[]): Par => {
    const soma = (inicio: string, fim: string): number => itens.reduce((s, i) => s + (i.day >= inicio && i.day <= fim ? i.valor : 0), 0);
    return { atual: soma(de, hoje), anterior: soma(somarDias(de, -7), somarDias(hoje, -7)) };
  };
  const gastos = d.lancamentos.filter((l) => l.deleted_at === null && l.kind === "expense" && l.reimbursable_by === null);
  const porCategoria = new Map<string, number>();
  for (const l of gastos) if (l.category_id !== null && l.day >= de && l.day <= hoje) porCategoria.set(l.category_id, (porCategoria.get(l.category_id) ?? 0) + l.amount_cents);
  const maior = [...porCategoria.entries()].toSorted((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
  const agua = par(d.agua.map((r) => ({ day: r.day, valor: r.value ?? 0 })));
  const media = (total: number): number => Math.round(total / (passados + 1));
  return {
    de,
    ate: hoje,
    tarefas: par(
      d.tarefas.flatMap((t) => {
        const ms = t.status === "done" && t.deleted_at === null && t.completed_at !== null ? doIso(t.completed_at) : null;
        return ms === null ? [] : [{ day: diaLocal(ms, tz), valor: 1 }];
      }),
    ),
    habitos: par(d.checks.filter((c) => c.deleted_at === null).map((c) => ({ day: c.day, valor: 1 }))),
    agua: { atual: media(agua.atual), anterior: media(agua.anterior) },
    gastos: par(gastos.map((l) => ({ day: l.day, valor: l.amount_cents }))),
    maiorCategoria: maior === undefined ? null : { category_id: maior[0], total: maior[1] },
  };
}

export function contaHabitual(lancamentos: readonly Lancamento[], categoria: string | null, contas: readonly Pick<Conta, "id">[]): string | null {
  const vivas = new Set(contas.map((c) => c.id));
  const recentes = lancamentos.filter((l) => l.deleted_at === null && l.kind === "expense" && vivas.has(l.account_id)).toSorted((a, b) => b.day.localeCompare(a.day) || b.created_at.localeCompare(a.created_at));
  return (recentes.find((l) => l.category_id === categoria) ?? recentes[0])?.account_id ?? contas[0]?.id ?? null;
}
