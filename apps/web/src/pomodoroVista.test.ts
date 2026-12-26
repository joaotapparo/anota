import { describe, expect, it } from "vitest";
import { areiaDe, avancar, comecar, focosDoCiclo, inteiro, lerPomodoro, novoPomodoro, parar, pausar, pausaDe, proximoFoco, restaDe } from "./pomodoroVista";

const HOJE = "2026-12-26";
const MIN = 60_000;
const T = 1_000_000;

describe("pomodoro", () => {
  it("conta o foco, pausa sem perder tempo e continua de onde parou", () => {
    const p = comecar(novoPomodoro(HOJE), T);
    expect(restaDe(p, T + 10 * MIN)).toBe(15 * MIN);
    const parado = pausar(p, T + 10 * MIN);
    expect(restaDe(parado, T + 90 * MIN)).toBe(15 * MIN);
    expect(comecar(parado, T + 90 * MIN).fim).toBe(T + 105 * MIN);
  });

  it("no fim do foco conta um feito e a pausa começa sozinha", () => {
    const p = avancar(comecar(novoPomodoro(HOJE), T), T + 26 * MIN, HOJE);
    expect(p).toMatchObject({ fase: "pausa", feitos: 1, rodada: 1, fim: T + 30 * MIN });
  });

  it("no fim da pausa espera você começar o próximo foco, mesmo depois de horas fora", () => {
    const p = avancar(comecar(novoPomodoro(HOJE), T), T + 600 * MIN, HOJE);
    expect(p).toMatchObject({ fase: "foco", feitos: 1, rodada: 2, fim: null, resta: 25 * MIN });
    expect(inteiro(p)).toBe(true);
  });

  it("a quarta pausa é longa, e depois dela volta à primeira rodada", () => {
    expect([1, 2, 3, 4].map((r) => pausaDe(25, r))).toEqual([5, 5, 5, 15]);
    expect(pausaDe(50, 1)).toBe(10);
    const quarta = comecar({ ...novoPomodoro(HOJE), rodada: 4 }, T);
    expect(avancar(quarta, T + 39 * MIN, HOJE)).toMatchObject({ fase: "pausa", fim: T + 40 * MIN });
    expect(avancar(quarta, T + 40 * MIN, HOJE)).toMatchObject({ fase: "foco", rodada: 1 });
  });

  it("parar no meio do foco recomeça a mesma rodada, sem contar", () => {
    expect(parar(comecar({ ...novoPomodoro(HOJE), rodada: 3, feitos: 2 }, T))).toMatchObject({ rodada: 3, feitos: 2, fim: null, resta: 25 * MIN });
  });

  it("os feitos são do dia", () => {
    expect(avancar({ ...novoPomodoro(HOJE), feitos: 6 }, T, "2026-12-27")).toMatchObject({ dia: "2026-12-27", feitos: 0 });
    const p = novoPomodoro(HOJE);
    expect(avancar(p, T, HOJE)).toBe(p);
  });

  it("a ampulheta só aparece com um foco começado, e fica parada na pausa do usuário", () => {
    const novo = novoPomodoro(HOJE);
    expect(areiaDe(novo, T)).toBeNull();
    const p = comecar(novo, T);
    expect(areiaDe(p, T + 10 * MIN)).toBeCloseTo(0.6);
    expect(areiaDe(pausar(p, T + 10 * MIN), T + 60 * MIN)).toBeCloseTo(0.6);
    expect(areiaDe(avancar(p, T + 26 * MIN, HOJE), T + 26 * MIN)).toBeNull();
  });

  it("o tomate enche um quarto por foco e esvazia quando o ciclo recomeça", () => {
    const quarto = (rodada: number, fase: "foco" | "pausa") => focosDoCiclo({ ...novoPomodoro(HOJE), rodada, fase });
    expect([quarto(1, "foco"), quarto(1, "pausa"), quarto(2, "foco"), quarto(4, "pausa")]).toEqual([0, 1, 1, 4]);
    expect(focosDoCiclo(proximoFoco({ ...novoPomodoro(HOJE), rodada: 4, fase: "pausa" }))).toBe(0);
  });

  it("o que está guardado e não faz sentido vira um novo", () => {
    const p = comecar(novoPomodoro(HOJE, 50), T);
    expect(lerPomodoro(JSON.stringify(p), HOJE)).toEqual(p);
    for (const ruim of [null, "{", "3", '{"ritmo":7}']) expect(lerPomodoro(ruim, HOJE)).toEqual(novoPomodoro(HOJE));
  });
});
