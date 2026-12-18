import { inicioDoDiaLocal, localParaMs, partesLocais, paraIso, somaDias } from "./tempo";

export interface Captura {
  title: string;
  due_at: string | null;
  inbox: boolean;
  com_hora: boolean;
  expressao: { inicio: number; fim: number } | null;
}

const EXPRESSAO_DIAS = "(?:hoje|amanh[ãa]|depois de amanh[ãa]|domingo|(?:segunda|ter[çc]a|quarta|quinta|sexta)(?:-feira)?|s[áa]bado)";
const EXPRESSAO_HORA = `(?:[àa]s\\s+)?(\\d{1,2})(?::(\\d{2})|h(\\d{2})?)?`;
const RE_DATA = new RegExp(`(?:^|\\s)(${EXPRESSAO_DIAS})(?:\\s+${EXPRESSAO_HORA})?$`, "i");
const RE_HORA_SOZINHA = /(?:^|\s)(?:[àa]s\s+)?(\d{1,2})h(\d{2})?$/i;
const RE_ACENTO = /[\u0300-\u036f]/g;

const DIA_DA_SEMANA: Record<string, number> = {
  domingo: 0,
  segunda: 1,
  terca: 2,
  quarta: 3,
  quinta: 4,
  sexta: 5,
  sabado: 6,
};

function semAcento(texto: string): string {
  return texto.normalize("NFD").replace(RE_ACENTO, "");
}

export function normalizarCaptura(texto: string): string {
  return texto.trim().replace(/^(?:anota|>)\s+/i, "").replace(/^["“”']+|["“”']+$/g, "").trim();
}

function resolverDeslocamento(nome: string, diaSemanaHoje: number): number | null {
  const chave = semAcento(nome.toLowerCase());
  if (chave === "hoje") return 0;
  if (chave === "amanha") return 1;
  if (chave === "depois de amanha") return 2;
  const alvo = DIA_DA_SEMANA[chave] ?? DIA_DA_SEMANA[chave.replace("-feira", "")];
  if (alvo === undefined) return null;
  const diferenca = (alvo - diaSemanaHoje + 7) % 7;
  return diferenca === 0 ? 7 : diferenca;
}

function formatar(baseMs: number, hora: number | undefined, minuto: number, offsetMin: number): string {
  if (hora === undefined) return paraIso(baseMs);
  const p = partesLocais(baseMs, offsetMin);
  return paraIso(localParaMs({ ano: p.ano, mes: p.mes, dia: p.dia, hora, minuto }, offsetMin));
}

function inicioDoCasamento(casamento: RegExpExecArray): number {
  return casamento.index + casamento[0].length - casamento[0].trimStart().length;
}

export function analisarCaptura(texto: string, agoraMs: number, offsetMin: number): Captura {
  const normalizado = normalizarCaptura(texto);
  const semData: Captura = { title: normalizado, due_at: null, inbox: true, com_hora: false, expressao: null };
  const partes = partesLocais(agoraMs, offsetMin);
  const inicioHoje = inicioDoDiaLocal(agoraMs, offsetMin);

  const mData = RE_DATA.exec(normalizado);
  if (mData !== null) {
    const nome = mData[1];
    const title = normalizado.slice(0, mData.index).trim();
    if (nome === undefined || title === "") return semData;
    const horaTexto = mData[2];
    const minuto = Number(mData[3] ?? mData[4] ?? 0);
    const hora = horaTexto === undefined ? undefined : Number(horaTexto);
    if (hora !== undefined && (hora > 23 || minuto > 59)) return semData;
    const deslocamento = resolverDeslocamento(nome, partes.diaSemana);
    if (deslocamento === null) return semData;
    const base = somaDias(inicioHoje, deslocamento, offsetMin);
    return {
      title,
      due_at: formatar(base, hora, minuto, offsetMin),
      inbox: deslocamento !== 0,
      com_hora: hora !== undefined,
      expressao: { inicio: inicioDoCasamento(mData), fim: normalizado.length },
    };
  }

  const mHora = RE_HORA_SOZINHA.exec(normalizado);
  if (mHora !== null) {
    const horaTexto = mHora[1];
    const title = normalizado.slice(0, mHora.index).trim();
    if (horaTexto === undefined || title === "") return semData;
    const hora = Number(horaTexto);
    const minuto = Number(mHora[2] ?? 0);
    if (hora > 23 || minuto > 59) return semData;
    return {
      title,
      due_at: formatar(inicioHoje, hora, minuto, offsetMin),
      inbox: false,
      com_hora: true,
      expressao: { inicio: inicioDoCasamento(mHora), fim: normalizado.length },
    };
  }

  return semData;
}
