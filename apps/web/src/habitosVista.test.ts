import { describe, expect, it } from "vitest";
import type { Habito } from "@anota/shared";
import { frequenciaDoDia, gruposDeHabitos, numeroDoIntervalo, semanaDeHabitos, tituloDeCaptura, vistasDeHabitos } from "./habitosVista";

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

describe("gruposDeHabitos", () => {
  it("divide em de hoje, fora do dia e arquivados, sem grupos vazios", () => {
    const vistas = vistasDeHabitos(BASE, HOJE, checksDe);
    expect(gruposDeHabitos(vistas, HOJE, HOJE).map(([nome, vs, tipo]) => [nome, tipo, vs.map((v) => v.habito.id)])).toEqual([
      ["de hoje", "hoje", ["a", "d"]],
      ["fora do dia", "fora", ["b", "c"]],
      ["arquivados", "arquivados", ["z"]],
    ]);
  });

  it("nomeia outro dia pela data e esconde o que não existe", () => {
    const vistas = vistasDeHabitos([habito("a", "daily")], "2026-12-22");
    expect(gruposDeHabitos(vistas, "2026-12-22", HOJE)).toEqual([["terça 22.12", [vistas[0]], "hoje"]]);
  });
});

describe("semanaDeHabitos", () => {
  it("vai de segunda a domingo da semana de hoje e marca o futuro", () => {
    const celulas = semanaDeHabitos(BASE, HOJE, checksDe);
    expect(celulas.map((c) => [c.nome, c.numero, c.desloc, c.futuro])).toEqual([
      ["seg", 14, -5, false],
      ["ter", 15, -4, false],
      ["qua", 16, -3, false],
      ["qui", 17, -2, false],
      ["sex", 18, -1, false],
      ["sáb", 19, 0, false],
      ["dom", 20, 1, true],
    ]);
  });

  it("conta feitos e devidos por dia, sem os arquivados", () => {
    const celulas = semanaDeHabitos(BASE, HOJE, checksDe);
    expect(celulas.map((c) => `${c.feitos}/${c.devidos}`)).toEqual(["0/3", "0/2", "0/3", "2/2", "1/2", "0/2", "0/3"]);
  });

  it("atravessa a virada do ano", () => {
    expect(semanaDeHabitos(BASE, "2027-01-01", checksDe).map((c) => c.dia)).toEqual(["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03"]);
  });
});

describe("ajudes da ficha e da captura", () => {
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

  it("tira aspas e prefixo do título capturado", () => {
    expect(tituloDeCaptura('anota "beber água"')).toBe("beber água");
    expect(tituloDeCaptura("> correr 5k")).toBe("correr 5k");
    expect(tituloDeCaptura("lavar louça")).toBe("lavar louça");
  });
});
