import { describe, expect, it } from "vitest";
import fixture from "../fixtures/ocorrencias.json";
import { lerRecorrencia, proximoVencimento } from "./recorrencia";
import { paraIso } from "./tempo";

describe("proximoVencimento", () => {
  it("bate com a fixture compartilhada com o iOS", () => {
    for (const caso of fixture.vencimentos) {
      const regra = lerRecorrencia(caso.regra);
      const base = Date.parse(caso.base);
      expect(paraIso(proximoVencimento(regra, base, caso.offset))).toBe(caso.proximo);
    }
  });
});

describe("lerRecorrencia", () => {
  it("lê as três formas", () => {
    expect(lerRecorrencia("daily")).toEqual({ tipo: "daily" });
    expect(lerRecorrencia("weekly:SUN")).toEqual({ tipo: "weekly", dia: 0 });
    expect(lerRecorrencia("weekly:WED")).toEqual({ tipo: "weekly", dia: 3 });
    expect(lerRecorrencia("weekly:SAT")).toEqual({ tipo: "weekly", dia: 6 });
    expect(lerRecorrencia("monthly:1")).toEqual({ tipo: "monthly", dia: 1 });
    expect(lerRecorrencia("monthly:15")).toEqual({ tipo: "monthly", dia: 15 });
    expect(lerRecorrencia("monthly:31")).toEqual({ tipo: "monthly", dia: 31 });
  });

  it("rejeita formato inválido", () => {
    for (const valor of ["weekly:XXX", "monthly:0", "monthly:32", "semanal", ""]) {
      expect(() => lerRecorrencia(valor)).toThrow();
    }
  });
});

describe("independência do fuso da máquina", () => {
  const regra = lerRecorrencia("weekly:SUN");

  it("base 02:00Z: com -600 o dia local ainda é sábado 19/12 e o próximo domingo é 20/12; com 0 e 330 o dia local já é domingo e o próximo é 27/12", () => {
    const base = Date.parse("2026-12-20T02:00:00.000Z");
    expect(paraIso(proximoVencimento(regra, base, -600))).toBe("2026-12-21T02:00:00.000Z");
    expect(paraIso(proximoVencimento(regra, base, 0))).toBe("2026-12-27T02:00:00.000Z");
    expect(paraIso(proximoVencimento(regra, base, 330))).toBe("2026-12-27T02:00:00.000Z");
  });

  it("base 19:00Z: com 330 o dia local já virou segunda 21/12 e o próximo domingo 27/12 00:30 local é 26/12 em UTC; com -600 e 0 o dia local ainda é domingo e o próximo é 27/12", () => {
    const base = Date.parse("2026-12-20T19:00:00.000Z");
    expect(paraIso(proximoVencimento(regra, base, -600))).toBe("2026-12-27T19:00:00.000Z");
    expect(paraIso(proximoVencimento(regra, base, 0))).toBe("2026-12-27T19:00:00.000Z");
    expect(paraIso(proximoVencimento(regra, base, 330))).toBe("2026-12-26T19:00:00.000Z");
  });
});
