export const MS_MINUTO = 60_000;
export const MS_DIA = 86_400_000;

export const PADRAO_ISO_MS = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

export interface PartesLocais {
  ano: number;
  mes: number;
  dia: number;
  hora: number;
  minuto: number;
  segundo: number;
  milis: number;
  diaSemana: number;
}

export interface CamposLocais {
  ano: number;
  mes: number;
  dia: number;
  hora?: number;
  minuto?: number;
  segundo?: number;
  milis?: number;
}

export function partesLocais(ms: number, offsetMin: number): PartesLocais {
  const d = new Date(ms + offsetMin * MS_MINUTO);
  return {
    ano: d.getUTCFullYear(),
    mes: d.getUTCMonth() + 1,
    dia: d.getUTCDate(),
    hora: d.getUTCHours(),
    minuto: d.getUTCMinutes(),
    segundo: d.getUTCSeconds(),
    milis: d.getUTCMilliseconds(),
    diaSemana: d.getUTCDay(),
  };
}

export function diasNoMes(ano: number, mes: number): number {
  return new Date(Date.UTC(ano, mes, 0)).getUTCDate();
}

export function dataValida(ano: number, mes: number, dia: number): boolean {
  return Number.isInteger(ano) && mes >= 1 && mes <= 12 && dia >= 1 && dia <= diasNoMes(ano, mes);
}

export function localParaMs(campos: CamposLocais, offsetMin: number): number {
  const { ano, mes, dia } = campos;
  return Date.UTC(ano, mes - 1, dia, campos.hora ?? 0, campos.minuto ?? 0, campos.segundo ?? 0, campos.milis ?? 0) - offsetMin * MS_MINUTO;
}

export function inicioDoDiaLocal(ms: number, offsetMin: number): number {
  const { ano, mes, dia } = partesLocais(ms, offsetMin);
  return localParaMs({ ano, mes, dia }, offsetMin);
}

export function fimDoDiaLocal(ms: number, offsetMin: number): number {
  return inicioDoDiaLocal(ms, offsetMin) + MS_DIA;
}

export function somaDias(ms: number, dias: number, offsetMin: number): number {
  const p = partesLocais(ms, offsetMin);
  return localParaMs({ ano: p.ano, mes: p.mes, dia: p.dia + dias, hora: p.hora, minuto: p.minuto, segundo: p.segundo, milis: p.milis }, offsetMin);
}

export function somaMeses(ms: number, meses: number, diaAlvo: number | undefined, offsetMin: number): number {
  const p = partesLocais(ms, offsetMin);
  const total = p.ano * 12 + (p.mes - 1) + meses;
  const ano = Math.floor(total / 12);
  const mes = (total % 12) + 1;
  return localParaMs({ ano, mes, dia: Math.min(diaAlvo ?? p.dia, diasNoMes(ano, mes)), hora: p.hora, minuto: p.minuto, segundo: p.segundo, milis: p.milis }, offsetMin);
}

export function paraIso(ms: number): string {
  return new Date(ms).toISOString();
}

export function doIso(iso: string): number | null {
  if (!PADRAO_ISO_MS.test(iso)) return null;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) && paraIso(ms) === iso ? ms : null;
}
