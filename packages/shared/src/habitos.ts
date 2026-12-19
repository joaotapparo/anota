import { MS_MINUTO, dataValida } from "./tempo";

export type FrequenciaHabito = { tipo: "diaria" } | { tipo: "semanal"; dias: number[] } | { tipo: "intervalo"; n: number };

export const DIAS_CURTOS: readonly string[] = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
export const DIAS_LONGOS: readonly string[] = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

const SIGLAS: readonly string[] = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
const PADRAO_DIA = /^\d{4}-\d{2}-\d{2}$/;

function invalido(mensagem: string): never {
  throw new RangeError(mensagem);
}

function partirDia(dia: string): { ano: number; mes: number; dia: number } {
  if (!PADRAO_DIA.test(dia)) invalido(`dia inválido: "${dia}"`);
  const ano = Number(dia.slice(0, 4));
  const mes = Number(dia.slice(5, 7));
  const diaDoMes = Number(dia.slice(8, 10));
  if (!dataValida(ano, mes, diaDoMes)) invalido(`data inválida: "${dia}"`);
  return { ano, mes, dia: diaDoMes };
}

function msDoDia(dia: string): number {
  const p = partirDia(dia);
  return Date.UTC(p.ano, p.mes - 1, p.dia);
}

function doMs(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

export function diaSemana(dia: string): number {
  return new Date(msDoDia(dia)).getUTCDay();
}

export function somarDias(dia: string, n: number): string {
  return doMs(msDoDia(dia) + n * 86_400_000);
}

export function diasEntre(de: string, ate: string): number {
  return Math.round((msDoDia(ate) - msDoDia(de)) / 86_400_000);
}

export function diaLocal(ms: number, offsetMin: number): string {
  return doMs(ms + offsetMin * MS_MINUTO);
}

export function lerFrequencia(texto: string): FrequenciaHabito {
  if (texto === "daily") return { tipo: "diaria" };
  if (texto.startsWith("weekly:")) {
    const dias = texto
      .slice(7)
      .split(",")
      .map((sigla) => {
        const i = SIGLAS.indexOf(sigla);
        if (i < 0) invalido(`frequência inválida: "${texto}"`);
        return i;
      });
    const ordenados = [...new Set(dias)].sort((a, b) => a - b);
    if (ordenados.length === 0 || ordenados.length !== dias.length) invalido(`frequência inválida: "${texto}"`);
    return { tipo: "semanal", dias: ordenados };
  }
  if (texto.startsWith("interval:")) {
    const parte = texto.slice(9);
    if (!/^\d{1,3}$/.test(parte)) invalido(`frequência inválida: "${texto}"`);
    const n = Number(parte);
    if (n < 1 || n > 999) invalido(`frequência inválida: "${texto}"`);
    return { tipo: "intervalo", n };
  }
  return invalido(`frequência inválida: "${texto}"`);
}

export function textoFrequencia(f: FrequenciaHabito): string {
  switch (f.tipo) {
    case "diaria":
      return "daily";
    case "semanal":
      return `weekly:${f.dias.map((d) => SIGLAS[d]).join(",")}`;
    case "intervalo":
      return `interval:${f.n}`;
  }
}

export function rotuloFrequencia(f: FrequenciaHabito): string {
  switch (f.tipo) {
    case "diaria":
      return "diária";
    case "semanal":
      return f.dias
        .slice()
        .sort((a, b) => a - b)
        .map((d) => DIAS_CURTOS[d])
        .join(" ");
    case "intervalo":
      return `a cada ${f.n} dias`;
  }
}

export function ultimoCheckAte(checks: readonly string[], dia: string): string | null {
  let ultimo: string | null = null;
  for (const check of checks) {
    if (check <= dia && (ultimo === null || check > ultimo)) ultimo = check;
  }
  return ultimo;
}

function passoDe(f: FrequenciaHabito): number {
  switch (f.tipo) {
    case "diaria":
      return 1;
    case "semanal":
      return 7;
    case "intervalo":
      return f.n;
  }
}

export function cabeNoDia(f: FrequenciaHabito, dia: string, checks: readonly string[]): boolean {
  switch (f.tipo) {
    case "diaria":
      return true;
    case "semanal":
      return f.dias.includes(diaSemana(dia));
    case "intervalo": {
      if (checks.includes(dia)) return true;
      const ultimo = ultimoCheckAte(checks, dia);
      if (ultimo === null) return true;
      return diasEntre(ultimo, dia) >= f.n;
    }
  }
}

export function serieDe(f: FrequenciaHabito, dia: string, checks: readonly string[]): number {
  const passo = passoDe(f);
  const conjunto = new Set(checks);
  let atual = conjunto.has(dia) ? dia : somarDias(dia, -passo);
  let serie = 0;
  while (conjunto.has(atual)) {
    serie++;
    atual = somarDias(atual, -passo);
  }
  return serie;
}
