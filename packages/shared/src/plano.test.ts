import { describe, expect, it } from "vitest";
import fixture from "../fixtures/plano.json";
import { eAgora, folga, lugarDe, minutosDe, planejar, type Contexto, type ItemDoPlano } from "./plano";

const PADRAO: Omit<ItemDoPlano, "id" | "minutes" | "place"> = { atraso: null, hora: null, fixada: false, repete: false, adiada: 0, idade: 0, escondida: false, pronta: false };
const base = fixture.itens as Record<string, Partial<ItemDoPlano>>;
const item = (id: string): ItemDoPlano => ({ ...PADRAO, minutes: 25, place: "any", ...base[id], id });

describe("plano do dia", () => {
  it.each(fixture.casos)("$nome", (caso) => {
    const c: Contexto = { agora: caso.agora, util: caso.util, eventos: caso.eventos as [number, number][] };
    const itens = caso.itens.map(item);
    expect(planejar(itens, c).map((x) => [x.id, x.em])).toEqual(caso.plano);
    expect(eAgora(itens, c)).toBe(caso.e_agora);
    expect(folga(c).minutos).toBe(caso.folga);
  });

  it("dá preferência ao que está no plano aceito", () => {
    const c: Contexto = { agora: 1100, util: true, eventos: [] };
    expect(eAgora([item("roupa"), item("tenis")], c, ["tenis"])).toBe("tenis");
  });

  it("deduz duração e lugar quando a tarefa não diz", () => {
    expect(minutosDe(null, null)).toBe(25);
    expect(minutosDe({ minutes: null, kind: "decide" }, null)).toBe(5);
    expect(minutosDe({ minutes: 60, kind: "do" }, { title: "ligar", minutes: 5, wait: false })).toBe(5);
    expect(lugarDe(null, "Trabalho")).toBe("work");
    expect(lugarDe({ place: "home" }, "Trabalho")).toBe("home");
    expect(lugarDe(null, "Casa")).toBe("any");
  });
});
