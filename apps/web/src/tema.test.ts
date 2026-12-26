import { describe, expect, it } from "vitest";
import { lerModo, proximoModo, temaDe } from "./tema";

describe("tema", () => {
  it("segue o sistema quando nada foi escolhido", () => {
    expect(lerModo(null)).toBe("auto");
    expect(lerModo("roxo")).toBe("auto");
    expect(temaDe("auto", true)).toBe("escuro");
    expect(temaDe("auto", false)).toBe("claro");
  });

  it("a escolha fixa ganha do sistema", () => {
    expect(temaDe(lerModo("claro"), true)).toBe("claro");
    expect(temaDe(lerModo("escuro"), false)).toBe("escuro");
  });

  it.each([true, false])("o primeiro toque sempre muda a cor e três voltam ao automático (sistema escuro: %s)", (escuro) => {
    const um = proximoModo("auto", escuro);
    expect(temaDe(um, escuro)).not.toBe(temaDe("auto", escuro));
    const dois = proximoModo(um, escuro);
    expect(dois).toBe(temaDe("auto", escuro));
    expect(proximoModo(dois, escuro)).toBe("auto");
  });
});
