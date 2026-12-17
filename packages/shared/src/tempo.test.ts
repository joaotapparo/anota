import { describe, expect, it } from "vitest";
import { doIso, fimDoDiaLocal, inicioDoDiaLocal, localParaMs, partesLocais, paraIso, somaDias, somaMeses } from "./tempo";

const AGORA = Date.UTC(2026, 11, 17, 15, 30, 45, 678);

describe("partesLocais", () => {
  it("lê os campos no fuso do offset", () => {
    expect(partesLocais(AGORA, -180)).toEqual({ ano: 2026, mes: 12, dia: 17, hora: 12, minuto: 30, segundo: 45, milis: 678, diaSemana: 4 });
  });

  it("muda o dia civil quando o offset passa da meia-noite", () => {
    const meiaNoiteSp = Date.UTC(2026, 11, 18, 3);
    expect(partesLocais(meiaNoiteSp, -180).dia).toBe(18);
    expect(partesLocais(meiaNoiteSp, 0).dia).toBe(18);
    expect(partesLocais(meiaNoiteSp, -600).dia).toBe(17);
  });
});

describe("localParaMs", () => {
  it("monta o instante a partir dos campos locais", () => {
    expect(localParaMs({ ano: 2026, mes: 12, dia: 17, hora: 12, minuto: 30, segundo: 45, milis: 678 }, -180)).toBe(AGORA);
  });

  it("assume meia-noite quando a hora não vem", () => {
    expect(localParaMs({ ano: 2026, mes: 12, dia: 17 }, -180)).toBe(Date.UTC(2026, 11, 17, 3));
  });
});

describe("início e fim do dia local", () => {
  it("devolve a meia-noite local e a seguinte", () => {
    expect(inicioDoDiaLocal(AGORA, -180)).toBe(Date.UTC(2026, 11, 17, 3));
    expect(fimDoDiaLocal(AGORA, -180)).toBe(Date.UTC(2026, 11, 18, 3));
    expect(inicioDoDiaLocal(AGORA, 0)).toBe(Date.UTC(2026, 11, 17));
  });
});

describe("somaDias", () => {
  it("mantém a hora e atravessa mês e ano", () => {
    const vespera = Date.UTC(2026, 11, 31, 15, 30);
    expect(somaDias(vespera, 1, -180)).toBe(Date.UTC(2027, 0, 1, 15, 30));
    expect(somaDias(vespera, -1, -180)).toBe(Date.UTC(2026, 11, 30, 15, 30));
  });
});

describe("somaMeses", () => {
  it("corta o dia no último dia do mês", () => {
    expect(somaMeses(Date.UTC(2027, 0, 31, 15), 1, undefined, -180)).toBe(Date.UTC(2027, 1, 28, 15));
    expect(somaMeses(Date.UTC(2028, 0, 31, 15), 1, undefined, -180)).toBe(Date.UTC(2028, 1, 29, 15));
  });

  it("usa o dia alvo quando o mês seguinte o comporta", () => {
    expect(somaMeses(Date.UTC(2027, 1, 28, 15), 1, 31, -180)).toBe(Date.UTC(2027, 2, 31, 15));
  });

  it("anda mais de um mês e mantém a hora", () => {
    expect(somaMeses(Date.UTC(2026, 10, 15, 13, 5), 14, undefined, -180)).toBe(Date.UTC(2028, 0, 15, 13, 5));
  });
});

describe("ISO", () => {
  it("formata sempre com milissegundos e Z", () => {
    expect(paraIso(AGORA)).toBe("2026-12-17T15:30:45.678Z");
    expect(paraIso(0)).toBe("1970-01-01T00:00:00.000Z");
  });

  it("aceita só o formato canônico com data real", () => {
    expect(doIso("2026-12-17T15:30:45.678Z")).toBe(AGORA);
    expect(doIso("2026-12-17T15:30:45Z")).toBeNull();
    expect(doIso("2026-12-17T15:30:45.678-03:00")).toBeNull();
    expect(doIso("2026-02-30T00:00:00.000Z")).toBeNull();
    expect(doIso("2026-13-01T00:00:00.000Z")).toBeNull();
    expect(doIso("2026-12-17T25:00:00.000Z")).toBeNull();
    expect(doIso("amanhã 9h")).toBeNull();
  });
});
