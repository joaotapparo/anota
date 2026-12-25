import { describe, expect, it } from "vitest";
import type { Habito } from "@anota/shared";
import { emRisco, frequenciaDoDia, numeroDoIntervalo, vistasDeHabitos } from "./habitosVista";

const HOJE = "2026-12-19";

function habito(id: string, frequency: string, extra: Partial<Habito> = {}): Habito {
  return {
    id,
    title: id,
    notes: "",
    area_id: null,
    frequency,
    archived: false,
    created_at: `2026-12-01T00:00:00.${id.padStart(3, "0")}Z`,
    updated_at: "2026-12-01T00:00:00.000Z",
    deleted_at: null,
    ...extra,
  };
}

const BASE = [habito("a", "daily"), habito("b", "weekly:MON,WED,FRI"), habito("c", "interval:3"), habito("d", "weekly:SAT,SUN"), habito("z", "daily", { archived: true })];
const CHECKS: Record<string, string[]> = { a: ["2026-12-17", "2026-12-18"], c: ["2026-12-17"], z: ["2026-12-19"] };
const checksDe = (id: string) => CHECKS[id] ?? [];

describe("vistasDeHabitos", () => {
  it("põe primeiro os que cabem no dia, por data de criação, e deixe os arquivados fora do dia", () => {
    const vistas = vistasDeHabitos(BASE, HOJE, checksDe);
    expect(vistas.map((v) => v.habito.id)).toEqual(["a", "d", "b", "c", "z"]);
    expect(vistas.map((v) => v.cabe)).toEqual([true, true, false, false, false]);
  });

  it("mantém no dia o hábito por intervalo marcado no próprio dia", () => {
    const vistas = vistasDeHabitos([habito("c", "interval:3")], HOJE, () => ["2026-12-19"]);
    expect(vistas[0]).toMatchObject({ cabe: true, feita: true, serie: 1, rotulo: "a cada 3 dias" });
  });

  it("traz série, rótulo e marcação de cada um", () => {
    const vistas = vistasDeHabitos(BASE, HOJE, checksDe);
    expect(vistas[0]).toMatchObject({ rotulo: "diária", serie: 2, feita: false });
    expect(vistas[1]).toMatchObject({ rotulo: "dom sáb", serie: 0 });
    expect(vistas[3]).toMatchObject({ rotulo: "a cada 3 dias", serie: 0 });
  });
});

describe("emRisco", () => {
  const vistas = vistasDeHabitos(BASE, HOJE, (id) => (id === "d" ? ["2026-12-12", "2026-12-13"] : checksDe(id)));

  it("aponta só depois das 18h a maior série que ainda falta", () => {
    expect(emRisco(vistas, 1079)).toBeNull();
    expect(emRisco(vistas, 1080)?.habito.id).toBe("a");
  });

  it("não aponta o que já foi feito nem série zerada", () => {
    expect(emRisco(vistasDeHabitos([habito("a", "daily")], HOJE, () => [HOJE]), 1200)).toBeNull();
    expect(emRisco(vistasDeHabitos([habito("a", "daily")], HOJE), 1200)).toBeNull();
  });
});

describe("ajudas da janela de hábito", () => {
  it("acrescenta e tira um dia da semana, e volta a diária sem dias", () => {
    expect(frequenciaDoDia({ tipo: "diaria" }, 3)).toEqual({ frequency: "weekly:WED", rotulo: "qua" });
    expect(frequenciaDoDia({ tipo: "semanal", dias: [1, 3] }, 5)).toEqual({ frequency: "weekly:MON,WED,FRI", rotulo: "seg qua sex" });
    expect(frequenciaDoDia({ tipo: "semanal", dias: [1, 3] }, 3)).toEqual({ frequency: "weekly:MON", rotulo: "seg" });
    expect(frequenciaDoDia({ tipo: "semanal", dias: [3] }, 3)).toEqual({ frequency: "daily", rotulo: "diária" });
  });

  it("limita o intervalo entre 2 e 999", () => {
    expect(numeroDoIntervalo("1")).toBe(2);
    expect(numeroDoIntervalo("14")).toBe(14);
    expect(numeroDoIntervalo("5000")).toBeNull();
    expect(numeroDoIntervalo("")).toBeNull();
  });
});
