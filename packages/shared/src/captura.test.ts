import { describe, expect, it } from "vitest";
import casos from "../fixtures/captura.json";
import { analisarCaptura, normalizarCaptura } from "./captura";

const AGORA = Date.parse("2026-12-17T15:00:00.000Z");
const OFFSET_SP = -180;

describe("fixtures compartilhadas", () => {
  it("converte cada caso exatamente como está no arquivo", () => {
    for (const caso of casos.casos) {
      expect(analisarCaptura(caso.texto, Date.parse(caso.agora), caso.offset), `caso "${caso.nome}"`).toMatchObject({
        title: caso.title,
        due_at: caso.due_at,
        inbox: caso.inbox,
      });
    }
  });
});

describe("pureza", () => {
  it("duas chamadas com a mesma entrada devolvem o mesmo resultado", () => {
    const primeira = analisarCaptura("comprar café amanhã 9h", AGORA, OFFSET_SP);
    const segunda = analisarCaptura("comprar café amanhã 9h", AGORA, OFFSET_SP);
    expect(segunda).toEqual(primeira);
  });
});

describe("casos isolados", () => {
  it("remove aspas abertas sem fechar", () => {
    expect(analisarCaptura("anota \"comprar café amanhã 9h", AGORA, OFFSET_SP)).toMatchObject({
      title: "comprar café",
      due_at: "2026-12-18T12:00:00.000Z",
      inbox: true,
    });
  });

  it("não cria vencimento quando o texto é só a data", () => {
    expect(analisarCaptura("hoje", AGORA, OFFSET_SP)).toMatchObject({ title: "hoje", due_at: null, inbox: true });
  });

  it("ignora espaços extras entre o título e a data", () => {
    expect(analisarCaptura("treino   segunda   18h", AGORA, OFFSET_SP)).toMatchObject({
      title: "treino",
      due_at: "2026-12-21T21:00:00.000Z",
      inbox: true,
    });
  });

  it("não lê texto sem marcador de data ou hora", () => {
    expect(analisarCaptura("Relatório Q3", AGORA, OFFSET_SP)).toMatchObject({
      title: "Relatório Q3",
      due_at: null,
      inbox: true,
    });
  });

  it("devolve sem data quando 'as' sem acento fecha a expressão e o título fica vazio", () => {
    expect(analisarCaptura("amanha as 9h", AGORA, OFFSET_SP)).toMatchObject({
      title: "amanha as 9h",
      due_at: null,
      inbox: true,
    });
  });
});

describe("independência do fuso da máquina", () => {
  it("converte 09:00 do dia local para 19:00Z em UTC-10, 09:00Z em UTC e 03:30Z em UTC+5:30", () => {
    expect(analisarCaptura("comprar café amanhã 9h", AGORA, -600)).toMatchObject({
      title: "comprar café",
      due_at: "2026-12-18T19:00:00.000Z",
      inbox: true,
    });
    expect(analisarCaptura("comprar café amanhã 9h", AGORA, 0)).toMatchObject({
      title: "comprar café",
      due_at: "2026-12-18T09:00:00.000Z",
      inbox: true,
    });
    expect(analisarCaptura("comprar café amanhã 9h", AGORA, 330)).toMatchObject({
      title: "comprar café",
      due_at: "2026-12-18T03:30:00.000Z",
      inbox: true,
    });
  });
});

describe("trecho reconhecido", () => {
  it("marca a data e a hora no texto normalizado", () => {
    expect(analisarCaptura("comprar café amanhã 9h", AGORA, OFFSET_SP)).toMatchObject({
      com_hora: true,
      expressao: { inicio: 13, fim: 22 },
    });
    expect(analisarCaptura("ligar 9h30", AGORA, OFFSET_SP)).toMatchObject({ com_hora: true, expressao: { inicio: 6, fim: 10 } });
    expect(analisarCaptura("reunião hoje", AGORA, OFFSET_SP)).toMatchObject({ com_hora: false, expressao: { inicio: 8, fim: 12 } });
  });

  it("devolve o texto sem prefixo nem aspas, que serve de base para os índices", () => {
    expect(normalizarCaptura('anota "comprar café amanhã 9h"')).toBe("comprar café amanhã 9h");
    expect(normalizarCaptura("> ligar para o banco")).toBe("ligar para o banco");
    expect(analisarCaptura("treino segunda 25h", AGORA, OFFSET_SP)).toMatchObject({ com_hora: false, expressao: null });
  });
});
