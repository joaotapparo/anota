import { describe, expect, it } from "vitest";
import { contem, digital, eDeSeguranca, localDoAnuncio, nivelDoAnuncio, triar, type Anuncio } from "./triagem";

const anuncio = (mais: Partial<Anuncio>): Anuncio => ({ titulo: "Analista de Pentest Pleno", empresa: "Aurora Pay", texto: "", modo: "remote", cidades: [], senioridade: "", anos: 0, ...mais });

describe("triagem", () => {
  it("separa segurança digital de segurança física", () => {
    const digitais = ["Analista de Segurança da Informação Pl", "Cybersecurity Engineer", "Analista de SOC N1", "Especialista IAM", "DevSecOps Engineer", "Red Team Specialist"];
    const fisicas = ["Vigia noturno 12x36", "Operador de Portaria Remota", "Técnico de Segurança do Trabalho", "Security Guard", "Operador de CFTV", "Consultor Comercial - Cybersecurity", "Executivo de Contas - Cibersegurança"];
    expect(digitais.map((t) => eDeSeguranca(t, "", false))).toEqual(digitais.map(() => true));
    expect(fisicas.map((t) => eDeSeguranca(t, "segurança da informação", false))).toEqual(fisicas.map(() => false));
    expect(eDeSeguranca("Analista de Segurança PL", "experiência com SIEM", false)).toBe(true);
    expect(eDeSeguranca("Analista de Segurança", "atuar no prédio", false)).toBe(false);
  });

  it("vaga de infra só entra quando pede segurança no dia a dia", () => {
    expect(eDeSeguranca("Analista DevOps Pleno", "pipelines e deploy", true)).toBe(false);
    expect(eDeSeguranca("Analista DevOps Pleno", "hardening, gestão de vulnerabilidades e firewall", true)).toBe(true);
  });

  it("lê o nível no título antes de acreditar na fonte", () => {
    const de = (titulo: string, senioridade = "", anos = 0) => nivelDoAnuncio({ titulo, senioridade, anos });
    expect([de("Analista Sr."), de("Analista Jr"), de("AppSec Júnior/Pleno"), de("Analista PL/SR"), de("Engenheiro III"), de("SOC N2"), de("Estagiário"), de("Tech Lead"), de("Arquiteto"), de("Arquitecto")]).toEqual(["senior", "junior", "junior", "mid", "senior", "mid", "intern", "lead", "specialist", "specialist"]);
    expect([de("Analista Pleno", "senior"), de("Analista", "middle"), de("Analista", "", 6), de("Analista")]).toEqual(["mid", "mid", "senior", ""]);
  });

  it("sabe o que é remoto, perto e longe", () => {
    const de = (modo: string, cidades: string[]) => localDoAnuncio({ modo, cidades }, ["Vila Clara"]);
    expect([de("remote", ["Porto Belo"]), de("hybrid", ["vila clara"]), de("onsite", ["Porto Belo"]), de("", ["Porto Belo"]), de("hybrid", [])]).toEqual(["remote", "near", "far", "", ""]);
  });

  it("acha área, certificados, requisitos e meta fixa sem casar pedaço de palavra", () => {
    const contexto = { requisitos: [{ id: "a", terms: ["Android", "Frida"] }, { id: "b", terms: ["sca"] }, { id: "c", terms: ["ci/cd"] }], metas: [{ id: "m", names: ["aurora"] }], cidades: [] };
    expect(triar(anuncio({ texto: "Escalar com Frida e CI/CD. Desejável OSCP, Security+ ou ISO 27001." }), contexto)).toEqual({ area: "offensive", level: "mid", place: "remote", certs: "OSCP · Security+ · ISO 27001", requirement_ids: ["a", "c"], target_id: "m" });
    expect(triar(anuncio({ empresa: "Auroras", titulo: "Analista de Segurança" }), contexto)).toMatchObject({ area: "infra", target_id: null, requirement_ids: [] });
  });

  it("a mesma vaga escrita de outro jeito tem a mesma marca", () => {
    expect(digital("Banco Ipê", "Analista de Segurança – Pleno")).toBe(digital("BANCO IPE", "analista de seguranca pleno"));
  });
});

describe("contem", () => {
  it("acha o termo inteiro, nunca no meio de outra palavra", () => {
    const de = (texto: string, termo: string) => contem(texto, termo);
    expect([de("ceh", "CEH"), de("a ceh.", "CEH"), de("cehx ceh2 xceh", "CEH"), de("cehx, ceh", "CEH"), de("security+ e", "Security+"), de("c++", "c"), de("iso 27001", "ISO 27001"), de("qualquer", "")]).toEqual([true, true, false, true, true, true, true, false]);
  });
});
