import { describe, expect, it } from "vitest";
import fixture from "../fixtures/habitos.json";
import { cabeNoDia, diaLocal, diaSemana, diasEntre, lerFrequencia, rotuloFrequencia, serieDe, somarDias, textoFrequencia } from "./habitos";

describe("fixtures compartilhadas", () => {
  it("converte cada frequência exatamente como está no arquivo", () => {
    for (const item of fixture.frequencias) {
      const f = lerFrequencia(item.texto);
      expect(rotuloFrequencia(f), `frequência "${item.texto}"`).toBe(item.rotulo);
      expect(textoFrequencia(f), `frequência "${item.texto}"`).toBe(item.texto);
    }
  });

  it("converte cada instante no dia local do arquivo", () => {
    for (const item of fixture.dias) {
      expect(diaLocal(item.ms, item.offsetMin), `ms ${item.ms}`).toBe(item.dia);
    }
  });

  it("decide cada caso exatamente como está no arquivo", () => {
    for (const caso of fixture.casos) {
      const f = lerFrequencia(caso.frequencia);
      expect(cabeNoDia(f, caso.dia, caso.checks), `cabe "${caso.frequencia}" em ${caso.dia}`).toBe(caso.cabe);
      expect(serieDe(f, caso.dia, caso.checks), `série "${caso.frequencia}" em ${caso.dia}`).toBe(caso.serie);
    }
  });
});

describe("lerFrequencia", () => {
  it("ordena os dias da semana de domingo a sábado", () => {
    expect(lerFrequencia("weekly:FRI,MON")).toEqual({ tipo: "semanal", dias: [1, 5] });
    expect(textoFrequencia(lerFrequencia("weekly:FRI,MON"))).toBe("weekly:MON,FRI");
  });

  it("recusa textos inválidos", () => {
    for (const texto of ["daily ", "weekly:XYZ", "interval:0", "interval:1000", "interval:", ""]) {
      expect(() => lerFrequencia(texto), `"${texto}"`).toThrow(RangeError);
    }
  });
});

describe("calendário", () => {
  it("atravessa ano bissexto, virada de ano e lê o dia da semana", () => {
    expect(somarDias("2028-02-28", 1)).toBe("2028-02-29");
    expect(diasEntre("2026-12-31", "2027-01-01")).toBe(1);
    expect(diaSemana("2026-12-19")).toBe(6);
    expect(diaLocal(1797561000000, -180)).toBe("2026-12-17");
    expect(somarDias("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("recusa datas inválidas", () => {
    for (const dia of ["2026-02-30", "18/12/2026", "2026-1-1"]) {
      expect(() => somarDias(dia, 1), `"${dia}"`).toThrow(RangeError);
      expect(() => diaSemana(dia), `"${dia}"`).toThrow(RangeError);
      expect(() => diasEntre(dia, dia), `"${dia}"`).toThrow(RangeError);
    }
  });
});
