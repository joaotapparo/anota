import { describe, expect, it, vi } from "vitest";
import fixture from "../fixtures/ocorrencias.json";
import { idOcorrencia, uuidv7 } from "./uuid";

const PADRAO_UUID_V7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const SERIE = "01a283df-9e00-7000-8000-000000000006";

describe("idOcorrencia", () => {
  it("devolve os valores de referência", () => {
    expect(idOcorrencia(SERIE, 1)).toBe("01a283df-9e01-73d6-81fc-23bb08f619ca");
    expect(idOcorrencia(SERIE, 2)).toBe("01a283df-9e02-7406-81ff-23bfc1f61837");
  });

  it("bate com a fixture compartilhada com o iOS", () => {
    for (const caso of fixture.ids) {
      expect(idOcorrencia(caso.seriesId, caso.idx)).toBe(caso.id);
    }
  });

  it("é determinística e muda quando idx muda", () => {
    expect(idOcorrencia(SERIE, 1)).toBe(idOcorrencia(SERIE, 1));
    expect(idOcorrencia(SERIE, 3)).toBe(idOcorrencia(SERIE, 3));
    expect(idOcorrencia(SERIE, 1)).not.toBe(idOcorrencia(SERIE, 2));
  });

  it("embute tsMs + idx nos primeiros 48 bits e ordena depois da série", () => {
    for (const caso of fixture.ids) {
      const tsMs = parseInt(caso.seriesId.slice(0, 8) + caso.seriesId.slice(9, 13), 16);
      const id = idOcorrencia(caso.seriesId, caso.idx);
      expect(id).toMatch(PADRAO_UUID_V7);
      expect(parseInt(id.slice(0, 8) + id.slice(9, 13), 16)).toBe(tsMs + caso.idx);
      expect(id > caso.seriesId).toBe(true);
    }
  });
});

describe("uuidv7", () => {
  const INSTANTE = Date.UTC(2026, 11, 17, 15, 30);

  it("segue o formato v7 e embute o instante nos primeiros 48 bits", () => {
    const id = uuidv7(INSTANTE);
    expect(id).toMatch(PADRAO_UUID_V7);
    expect(parseInt(id.slice(0, 8) + id.slice(9, 13), 16)).toBe(INSTANTE);
  });

  it("gera ids diferentes para o mesmo instante", () => {
    expect(uuidv7(INSTANTE)).not.toBe(uuidv7(INSTANTE));
  });

  it("cai no Math.random quando crypto não existe", () => {
    vi.stubGlobal("crypto", undefined);
    try {
      const id = uuidv7(INSTANTE);
      expect(id).toMatch(PADRAO_UUID_V7);
      expect(parseInt(id.slice(0, 8) + id.slice(9, 13), 16)).toBe(INSTANTE);
      expect(uuidv7(INSTANTE)).not.toBe(id);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
