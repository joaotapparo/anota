import { partesLocais, somaDias, somaMeses } from "./tempo";

export type RegraRecorrencia =
  | { tipo: "daily" }
  | { tipo: "weekly"; dia: number }
  | { tipo: "monthly"; dia: number };

const DIAS_SEMANA: readonly string[] = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

export function lerRecorrencia(valor: string): RegraRecorrencia {
  if (valor === "daily") return { tipo: "daily" };
  if (valor.startsWith("weekly:")) {
    const dia = DIAS_SEMANA.indexOf(valor.slice(7));
    if (dia >= 0) return { tipo: "weekly", dia };
  }
  if (valor.startsWith("monthly:")) {
    const resto = valor.slice(8);
    if (/^\d+$/.test(resto)) {
      const dia = parseInt(resto, 10);
      if (dia >= 1 && dia <= 31) return { tipo: "monthly", dia };
    }
  }
  throw new Error(`recorrência inválida: ${valor}`);
}

export function proximoVencimento(regra: RegraRecorrencia, baseMs: number, offsetMin: number): number {
  switch (regra.tipo) {
    case "daily":
      return somaDias(baseMs, 1, offsetMin);
    case "weekly": {
      const hoje = partesLocais(baseMs, offsetMin).diaSemana;
      const avanco = (regra.dia - hoje + 7) % 7;
      return somaDias(baseMs, avanco === 0 ? 7 : avanco, offsetMin);
    }
    case "monthly":
      return somaMeses(baseMs, 1, regra.dia, offsetMin);
  }
}
