import { analisarCaptura, doIso, lerGasto, semAcento, type Captura, type Categoria, type Conta, type GastoFalado } from "@anota/shared";

export type Leitura = { tipo: "tarefa"; captura: Captura } | { tipo: "gasto"; gasto: GastoFalado };

const DINHEIRO = /r\$|\breais?\b|\bcontos?\b|\bpila\b|\d,\d{2}(?!\d)/i;
const A_FAZER = /^(?:[a-z]{2,}[aei]r)\b/;

export function lerCaptura(texto: string, agora: number, offset: number, hoje: string, categorias: readonly Pick<Categoria, "id" | "name">[], contas: readonly Pick<Conta, "id" | "name">[]): Leitura | null {
  const frase = texto.trim();
  if (frase === "") return null;
  const captura = analisarCaptura(frase, agora, offset);
  const futura = captura.due_at !== null && (doIso(captura.due_at) ?? 0) > agora;
  if (contas.length > 0 && !futura && DINHEIRO.test(frase) && !A_FAZER.test(semAcento(frase))) {
    const gasto = lerGasto(frase, categorias, contas, hoje);
    if (gasto !== null) return { tipo: "gasto", gasto };
  }
  return { tipo: "tarefa", captura };
}
