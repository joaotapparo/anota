export type Ritmo = 25 | 50;

export interface Pomodoro {
  ritmo: Ritmo;
  fase: "foco" | "pausa";
  rodada: number;
  resta: number;
  fim: number | null;
  tarefa: string | null;
  dia: string;
  feitos: number;
}

const MINUTO = 60_000;
export const RODADAS = 4;

export const pausaDe = (ritmo: Ritmo, rodada: number): number => (ritmo / 5) * (rodada === RODADAS ? 3 : 1);

export const duracaoDaFase = (p: Pick<Pomodoro, "ritmo" | "fase" | "rodada">): number => (p.fase === "foco" ? p.ritmo : pausaDe(p.ritmo, p.rodada)) * MINUTO;

export function novoPomodoro(dia: string, ritmo: Ritmo = 25): Pomodoro {
  return { ritmo, fase: "foco", rodada: 1, resta: ritmo * MINUTO, fim: null, tarefa: null, dia, feitos: 0 };
}

export const restaDe = (p: Pomodoro, agora: number): number => (p.fim === null ? p.resta : Math.max(0, Math.min(duracaoDaFase(p), p.fim - agora)));

export const inteiro = (p: Pomodoro): boolean => p.fase === "foco" && p.fim === null && p.resta === duracaoDaFase(p);

export const comecar = (p: Pomodoro, agora: number): Pomodoro => (p.fim === null ? { ...p, fim: agora + p.resta } : p);

export const pausar = (p: Pomodoro, agora: number): Pomodoro => (p.fim === null ? p : { ...p, resta: restaDe(p, agora), fim: null });

export const parar = (p: Pomodoro): Pomodoro => (p.fase === "pausa" ? proximoFoco(p) : { ...p, resta: p.ritmo * MINUTO, fim: null });

export function proximoFoco(p: Pomodoro): Pomodoro {
  return { ...p, fase: "foco", rodada: (p.rodada % RODADAS) + 1, resta: p.ritmo * MINUTO, fim: null };
}

export function avancar(p: Pomodoro, agora: number, hoje: string): Pomodoro {
  let n = p.dia === hoje ? p : { ...p, dia: hoje, feitos: 0 };
  if (n.fase === "foco" && n.fim !== null && agora >= n.fim) {
    const pausa: Pomodoro = { ...n, fase: "pausa", feitos: n.feitos + 1 };
    const resta = duracaoDaFase(pausa);
    n = { ...pausa, resta, fim: n.fim + resta };
  }
  if (n.fase === "pausa" && n.fim !== null && agora >= n.fim) n = proximoFoco(n);
  return n;
}

export const areiaDe = (p: Pomodoro, agora: number): number | null => (p.fase === "pausa" || inteiro(p) ? null : restaDe(p, agora) / duracaoDaFase(p));

export const focosDoCiclo = (p: Pomodoro): number => (p.fase === "pausa" ? p.rodada : p.rodada - 1);

export function lerPomodoro(texto: string | null, hoje: string): Pomodoro {
  try {
    const v: unknown = JSON.parse(texto ?? "null");
    if (valido(v)) return v;
  } catch {
    return novoPomodoro(hoje);
  }
  return novoPomodoro(hoje);
}

function valido(v: unknown): v is Pomodoro {
  if (typeof v !== "object" || v === null) return false;
  const p = v as Partial<Record<keyof Pomodoro, unknown>>;
  return (
    (p.ritmo === 25 || p.ritmo === 50) &&
    (p.fase === "foco" || p.fase === "pausa") &&
    typeof p.rodada === "number" &&
    p.rodada >= 1 &&
    p.rodada <= RODADAS &&
    typeof p.resta === "number" &&
    (p.fim === null || typeof p.fim === "number") &&
    (p.tarefa === null || typeof p.tarefa === "string") &&
    typeof p.dia === "string" &&
    typeof p.feitos === "number"
  );
}
