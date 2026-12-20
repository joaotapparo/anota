import { describe, expect, it } from "vitest";
import type { Registro } from "@anota/shared";
import { goles, litros, metaMl, META_PADRAO_ML, porHora, registrosDoDia, serieDeAgua, totalMl } from "./aguaVista";

let n = 0;
function registro(day: string, value: number, recorded_at: string | null, extra: Partial<Registro> = {}): Registro {
  n += 1;
  return {
    id: `0190a000-0000-7000-8000-${String(n).padStart(12, "0")}`,
    kind: "agua",
    value,
    unit: "ml",
    notes: "",
    day,
    recorded_at,
    created_at: "2026-12-20T12:00:00.000Z",
    updated_at: "2026-12-20T12:00:00.000Z",
    deleted_at: null,
    ...extra,
  };
}

describe("água", () => {
  it("filtra o dia, ignora apagados e ordena pela hora", () => {
    const tarde = registro("2026-12-20", 250, "2026-12-20T18:00:00.000Z");
    const manha = registro("2026-12-20", 250, "2026-12-20T11:00:00.000Z");
    const ontem = registro("2026-12-19", 500, "2026-12-19T11:00:00.000Z");
    const apagado = registro("2026-12-20", 250, "2026-12-20T12:00:00.000Z", { deleted_at: "2026-12-20T12:01:00.000Z" });
    const dia = registrosDoDia([tarde, manha, ontem, apagado], "2026-12-20");
    expect(dia.map((r) => r.id)).toEqual([manha.id, tarde.id]);
    expect(totalMl(dia)).toBe(500);
  });

  it("usa a meta salva ou a padrão", () => {
    expect(metaMl([])).toBe(META_PADRAO_ML);
    expect(metaMl([{ id: "x", kind: "agua", goal: 3000, created_at: "", updated_at: "", deleted_at: null }])).toBe(3000);
  });

  it("converte a hora para o fuso local e soma por hora", () => {
    const r = [registro("2026-12-20", 250, "2026-12-20T12:30:00.000Z"), registro("2026-12-20", 300, "2026-12-20T12:50:00.000Z")];
    expect(goles(r, -180).map((g) => g.hora)).toEqual(["09:30", "09:50"]);
    expect(porHora(r, -180)[9]).toBe(550);
  });

  it("conta a série de dias com a meta batida", () => {
    const r = [registro("2026-12-17", 2000, null), registro("2026-12-18", 2000, null), registro("2026-12-19", 1500, null), registro("2026-12-19", 600, null), registro("2026-12-20", 500, null)];
    expect(serieDeAgua(r, "2026-12-20", 2000)).toBe(3);
    expect(serieDeAgua([...r, registro("2026-12-20", 1500, null)], "2026-12-20", 2000)).toBe(4);
    expect(serieDeAgua(r, "2026-12-22", 2000)).toBe(0);
  });

  it("escreve litros com vírgula", () => {
    expect(litros(1250)).toBe("1,25");
  });
});
