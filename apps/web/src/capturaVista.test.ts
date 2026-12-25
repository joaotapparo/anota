import { describe, expect, it } from "vitest";
import { lerCaptura } from "./capturaVista";

const AGORA = Date.parse("2026-12-23T15:00:00.000Z");
const CATEGORIAS = [{ id: "c1", name: "Mercado" }];
const CONTAS = [{ id: "a1", name: "Conta" }];
const ler = (texto: string, contas = CONTAS) => lerCaptura(texto, AGORA, -180, "2026-12-23", CATEGORIAS, contas);

describe("lerCaptura", () => {
  it.each(["45,90 mercado", "R$ 30 padaria", "gastei 12 reais no mercado", "recebi 500 reais"])("lê %s como dinheiro", (texto) => {
    expect(ler(texto)?.tipo).toBe("gasto");
  });

  it.each(["comprar café amanhã 9h", "ligar para o banco", "reunião 14h", "comprar 2 pães", "pagar 45,90 da luz", "devolver 20 reais", "luz 45,90 amanhã"])("lê %s como tarefa", (texto) => {
    expect(ler(texto)?.tipo).toBe("tarefa");
  });

  it("guarda valor e categoria do gasto", () => {
    const l = ler("45,90 mercado");
    expect(l).toMatchObject({ tipo: "gasto", gasto: { amount_cents: 4590, category_id: "c1", kind: "expense" } });
  });

  it("sem conta criada tudo vira tarefa, e texto vazio não vira nada", () => {
    expect(ler("45,90 mercado", [])?.tipo).toBe("tarefa");
    expect(ler("  ")).toBeNull();
  });
});
