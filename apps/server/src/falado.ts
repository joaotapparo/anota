const UNIDADES: Record<string, number> = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9 };
const DEZ_A_DEZENOVE: Record<string, number> = { dez: 10, onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19 };
const DEZENAS: Record<string, number> = { vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90 };
const CENTENAS: Record<string, number> = { cem: 100, cento: 100, duzentos: 200, trezentos: 300, quatrocentos: 400, quinhentos: 500, seiscentos: 600, setecentos: 700, oitocentos: 800, novecentos: 900 };

const chave = (palavra: string | undefined): string => (palavra ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

interface Lido {
  valor: number;
  fim: number;
}

function ordem(palavra: string): { valor: number; nivel: number } | null {
  for (const [tabela, nivel] of [[CENTENAS, 3], [DEZENAS, 2], [DEZ_A_DEZENOVE, 1], [UNIDADES, 0]] as const) {
    const valor = tabela[palavra];
    if (valor !== undefined) return { valor, nivel };
  }
  return null;
}

function lerCentena(p: readonly string[], inicio: number): Lido | null {
  const primeira = ordem(chave(p[inicio]));
  if (primeira === null) return null;
  let { valor, nivel } = primeira;
  let fim = inicio + 1;
  while (nivel >= 2 && chave(p[fim]) === "e") {
    const proxima = ordem(chave(p[fim + 1]));
    if (proxima === null || proxima.nivel >= nivel || (nivel === 2 && proxima.nivel === 1)) break;
    valor += proxima.valor;
    nivel = proxima.nivel;
    fim += 2;
  }
  return { valor, fim };
}

function lerNumero(p: readonly string[], inicio: number): Lido | null {
  const antes = chave(p[inicio]) === "mil" ? { valor: 1, fim: inicio } : lerCentena(p, inicio);
  if (antes === null || chave(p[antes.fim]) !== "mil") return antes;
  const depoisDoMil = antes.fim + 1;
  const resto = lerCentena(p, chave(p[depoisDoMil]) === "e" ? depoisDoMil + 1 : depoisDoMil);
  return resto === null ? { valor: antes.valor * 1000, fim: depoisDoMil } : { valor: antes.valor * 1000 + resto.valor, fim: resto.fim };
}

export function numerosFalados(texto: string, artigos = false): string {
  const p = texto.trim().split(/\s+/);
  const saida: string[] = [];
  for (let i = 0; i < p.length; ) {
    const lido = lerNumero(p, i);
    if (lido === null || (!artigos && lido.fim === i + 1 && (chave(p[i]) === "um" || chave(p[i]) === "uma"))) {
      saida.push(p[i] ?? "");
      i += 1;
    } else {
      saida.push(String(lido.valor));
      i = lido.fim;
    }
  }
  return saida.join(" ");
}

const HORA = /^(\d{1,2})(?::(\d{2})|h(\d{2})?)?(?:\s+horas?)?(?:\s+e\s+(meia|\d{1,2})(?:\s+minutos?)?)?(?:\s+da\s+(manh[ãa]|tarde|noite))?$/i;

function lerHora(texto: string): string | null {
  const m = HORA.exec(numerosFalados(texto, true));
  if (m === null) return null;
  const parte = chave(m[5]);
  const minuto = m[4] === undefined ? Number(m[2] ?? m[3] ?? 0) : chave(m[4]) === "meia" ? 30 : Number(m[4]);
  const lida = Number(m[1]);
  const hora = (parte === "tarde" || parte === "noite") && lida < 12 ? lida + 12 : lida;
  return hora > 23 || minuto > 59 ? null : `${hora}h${minuto === 0 ? "" : String(minuto).padStart(2, "0")}`;
}

export function horaFalada(texto: string): string {
  const p = texto.trim().replace(/meio[- ]dia$/i, "12 horas").split(/\s+/);
  for (let i = 1; i < p.length; i += 1) {
    const comArtigo = /^(?:[àa]s|à|ao)$/i.test(p[i] ?? "");
    const resto = p.slice(comArtigo ? i + 1 : i).join(" ");
    const hora = comArtigo || /\bhoras?\b/i.test(resto) ? lerHora(resto) : null;
    if (hora !== null) return `${p.slice(0, i).join(" ")} ${hora}`;
  }
  return texto.trim();
}

export function itensFalados(texto: string): string {
  return numerosFalados(texto)
    .replace(/\b(\d+)\s+(?:quilos?|quilogramas?)\b/gi, "$1 kg")
    .replace(/\b(\d+)\s+litros?\b/gi, "$1 l")
    .replace(/\b(\d+)\s+gramas?\b/gi, "$1 g")
    .replace(/\s+e\s+/gi, ", ");
}

export function dinheiroFalado(centavos: number): string {
  const valor = Math.abs(centavos), reais = Math.trunc(valor / 100), resto = valor % 100;
  const partes: string[] = [];
  if (reais > 0 || resto === 0) partes.push(`${reais} ${reais === 1 ? "real" : "reais"}`);
  if (resto > 0) partes.push(`${resto} ${resto === 1 ? "centavo" : "centavos"}`);
  return `${centavos < 0 ? "menos " : ""}${partes.join(" e ")}`;
}
