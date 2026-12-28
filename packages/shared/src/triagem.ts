import type { AreaDaVaga, LocalDaVaga, NivelDaVaga } from "./carreira";

export const simplificar = (t: string): string => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export const digital = (empresa: string, cargo: string): string => [empresa, cargo].map((t) => simplificar(t).replace(/[^a-z0-9]+/g, "")).join("|");

const SEGURANCA =
  /ciber|cyber|seguranca (da|de|em|na) (informac|aplicac|rede|cloud|nuvem|ti\b|dados|sistem|produto|infra)|infosec|security|secops|pentest|(red|blue|purple) ?team|\bsoc\b|appsec|\biam\b|\bpam\b|\bgrc\b|\bsiem\b|\bcsirt\b|vulnerab|threat|forens|hacker|identidade|identity|offensive|ofensiva|incident/;
const FISICA =
  /porteir|portaria|vigia|vigilan|ronda|patrimonia|do trabalho|\b(ehs|esh|sst|hse)\b|alarme|controlador de acesso|bombeir|cftv|escolta|seguranca corporativa|alimentar|inspetor|security (guard|officer)|vendas|comercial|executiv\w* de contas|\bsales\b|account executive/;
const SINAIS = [/seguranca da informacao|cyber ?security|ciberseguranca/, /hardening/, /vulnerabilidad|vulnerabilit/, /devsecops/, /\biam\b/, /\bsiem\b/, /pentest/, /\bowasp\b/, /firewall|\bwaf\b/, /iso ?27001/];

const AREAS: [AreaDaVaga, RegExp][] = [
  ["offensive", /pentest|red ?team|ofensiv|offensive|hacker|exploit|bug bounty/],
  ["appsec", /appsec|application security|product security|seguranca de (aplicac|produto|software)|devsecops|code review|seguranca em aplicac/],
  ["iam", /\biam\b|\bpam\b|identidade|identity|gestao de acesso|access management/],
  ["soc", /\bsoc\b|blue ?team|secops|security operations|incident|\bcsirt\b|\bsiem\b|threat|forens|monitoramento|detection/],
  ["grc", /\bgrc\b|governanca|compliance|\brisco|\brisk|privacidade|privacy|auditor/],
];

const NIVEIS: [NivelDaVaga, RegExp][] = [
  ["lead", /\b(lead|lider|head|gerente|manager|coordenador\w*|coordinator|diretor|director|supervisor\w*|ciso|chief)\b/],
  ["specialist", /especialista|specialist|\b(staff|principal|arquitec?t\w*|architect|expert)\b/],
  ["senior", /\b(senior|sr|iii|iv|n3|l3)\b/],
  ["intern", /\b(estagi\w*|intern|internship|trainee|aprendiz)\b/],
  ["junior", /\b(junior|jr|n1|l1)\b/],
  ["mid", /\b(pleno|pl|mid|mid-level|ii|n2|l2)\b/],
];
const DA_FONTE: Record<string, NivelDaVaga> = { intern: "intern", junior: "junior", middle: "mid", senior: "senior", lead: "lead", staff: "specialist", principal: "specialist", c_level: "lead" };

const CERTIFICADOS = ["OSCP", "OSWE", "OSEP", "OSED", "CRTO", "CRTP", "eJPT", "eWPT", "eCPPT", "BSCP", "GWAPT", "GPEN", "GMOB", "GCIH", "CEH", "CISSP", "CISM", "CISA", "CCSP", "CCNA", "Security+", "CySA+", "Pentest+", "SC-200", "SC-300", "AZ-500", "ISO 27001"];
const emenda = (codigo: number): boolean => (codigo >= 97 && codigo <= 122) || (codigo >= 48 && codigo <= 57);

interface Termo {
  alvo: string;
  primeira: string;
}

const termo = (t: string): Termo => {
  const alvo = simplificar(t);
  return { alvo, primeira: /[a-z0-9]+/.exec(alvo)?.[0] ?? "" };
};
const palavrasDe = (texto: string): ReadonlySet<string> => new Set(texto.split(/[^a-z0-9]+/));

export const contem = (texto: string, t: string): boolean => contemPronto(texto, palavrasDe(texto), termo(t));

function contemPronto(texto: string, palavras: ReadonlySet<string>, { alvo, primeira }: Termo): boolean {
  if (primeira === "" || !palavras.has(primeira)) return false;
  for (let i = texto.indexOf(alvo); i !== -1; i = texto.indexOf(alvo, i + 1)) {
    if (!emenda(texto.charCodeAt(i - 1)) && !emenda(texto.charCodeAt(i + alvo.length))) return true;
  }
  return false;
}

export interface Anuncio {
  titulo: string;
  empresa: string;
  texto: string;
  modo: string;
  cidades: readonly string[];
  senioridade: string;
  anos: number;
}

export interface ContextoDaTriagem {
  requisitos: readonly { id: string; terms: readonly string[] }[];
  metas: readonly { id: string; names: readonly string[] }[];
  cidades: readonly string[];
}

export interface Triada {
  area: AreaDaVaga;
  level: NivelDaVaga;
  place: LocalDaVaga;
  certs: string;
  requirement_ids: string[];
  target_id: string | null;
}

export function nivelDoAnuncio(a: Pick<Anuncio, "titulo" | "senioridade" | "anos">): NivelDaVaga {
  const titulo = simplificar(a.titulo);
  if (/\b(junior|jr)\s*[/|e]+\s*(pleno|pl)\b/.test(titulo)) return "junior";
  if (/\b(pleno|pl)\s*[/|e]+\s*(senior|sr)\b/.test(titulo)) return "mid";
  return NIVEIS.find(([, r]) => r.test(titulo))?.[0] ?? DA_FONTE[a.senioridade] ?? (a.anos >= 5 ? "senior" : "");
}

export function localDoAnuncio(a: Pick<Anuncio, "modo" | "cidades">, perto: readonly string[]): LocalDaVaga {
  if (a.modo === "remote") return "remote";
  const nomes = perto.map(simplificar);
  if (a.cidades.some((c) => nomes.includes(simplificar(c)))) return "near";
  return (a.modo === "onsite" || a.modo === "hybrid") && a.cidades.length > 0 ? "far" : "";
}

export function eDeSeguranca(titulo: string, texto: string, estrito: boolean): boolean {
  const t = simplificar(titulo);
  if (FISICA.test(t)) return false;
  if (SEGURANCA.test(t)) return true;
  const corpo = simplificar(texto);
  const sinais = SINAIS.filter((r) => r.test(corpo)).length;
  return estrito ? sinais >= 3 : /seguranca/.test(t) && sinais >= 1;
}

interface TermosProntos {
  certificados: readonly (readonly [string, Termo])[];
  requisitos: readonly { id: string; termos: Termo[] }[];
  metas: readonly { id: string; nomes: Termo[] }[];
}

const prontos = new WeakMap<ContextoDaTriagem, TermosProntos>();

function preparar(contexto: ContextoDaTriagem): TermosProntos {
  const feito = prontos.get(contexto) ?? {
    certificados: CERTIFICADOS.map((c) => [c, termo(c)] as const),
    requisitos: contexto.requisitos.map((r) => ({ id: r.id, termos: r.terms.map(termo) })),
    metas: contexto.metas.map((m) => ({ id: m.id, nomes: m.names.map(termo) })),
  };
  prontos.set(contexto, feito);
  return feito;
}

export function triar(a: Anuncio, contexto: ContextoDaTriagem): Triada {
  const termos = preparar(contexto);
  const titulo = simplificar(a.titulo);
  const corpo = `${titulo}\n${simplificar(a.texto)}`;
  const palavras = palavrasDe(corpo);
  const empresa = simplificar(a.empresa);
  const daEmpresa = palavrasDe(empresa);
  return {
    area: AREAS.find(([, r]) => r.test(titulo))?.[0] ?? "infra",
    level: nivelDoAnuncio(a),
    place: localDoAnuncio(a, contexto.cidades),
    certs: termos.certificados.filter(([, c]) => contemPronto(corpo, palavras, c)).map(([c]) => c).slice(0, 12).join(" · "),
    requirement_ids: termos.requisitos.filter((r) => r.termos.some((t) => contemPronto(corpo, palavras, t))).map((r) => r.id),
    target_id: termos.metas.find((m) => m.nomes.some((n) => contemPronto(empresa, daEmpresa, n)))?.id ?? null,
  };
}
