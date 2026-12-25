import { X509Certificate, verify } from "node:crypto";

export const RAIZ_AMAZON = `-----BEGIN CERTIFICATE-----
MIIDQTCCAimgAwIBAgITBmyfz5m/jAo54vB4ikPmljZbyjANBgkqhkiG9w0BAQsF
ADA5MQswCQYDVQQGEwJVUzEPMA0GA1UEChMGQW1hem9uMRkwFwYDVQQDExBBbWF6
b24gUm9vdCBDQSAxMB4XDTE1MDUyNjAwMDAwMFoXDTM4MDExNzAwMDAwMFowOTEL
MAkGA1UEBhMCVVMxDzANBgNVBAoTBkFtYXpvbjEZMBcGA1UEAxMQQW1hem9uIFJv
b3QgQ0EgMTCCASIwDQYJKoZIhvcNAQEBBQADggEPADCCAQoCggEBALJ4gHHKeNXj
ca9HgFB0fW7Y14h29Jlo91ghYPl0hAEvrAIthtOgQ3pOsqTQNroBvo3bSMgHFzZM
9O6II8c+6zf1tRn4SWiw3te5djgdYZ6k/oI2peVKVuRF4fn9tBb6dNqcmzU5L/qw
IFAGbHrQgLKm+a/sRxmPUDgH3KKHOVj4utWp+UhnMJbulHheb4mjUcAwhmahRWa6
VOujw5H5SNz/0egwLX0tdHA114gk957EWW67c4cX8jJGKLhD+rcdqsq08p8kDi1L
93FcXmn/6pUCyziKrlA4b9v7LWIbxcceVOF34GfID5yHI9Y/QCB/IIDEgEw+OyQm
jgSubJrIqg0CAwEAAaNCMEAwDwYDVR0TAQH/BAUwAwEB/zAOBgNVHQ8BAf8EBAMC
AYYwHQYDVR0OBBYEFIQYzIU07LwMlJQuCFmcx7IQTgoIMA0GCSqGSIb3DQEBCwUA
A4IBAQCY8jdaQZChGsV2USggNiMOruYou6r4lK5IpDB/G/wkjUu0yKGX9rbxenDI
U5PMCCjjmCXPI6T53iHTfIUJrU6adTrCC2qJeHZERxhlbI1Bjjt/msv0tadQ1wUs
N+gDS63pYaACbvXy8MWy7Vu33PqUXHeeE6V/Uq2V8viTO96LXFvKWlJbYK8U90vv
o/ufQJVtMVT8QtPHRh8jrdkPSHCa2XV4cdFyQzR1bldZwgJcJmApzyMZFo6IQ6XU
5MsI+yMRQ+hDKXJioaldXgjUkK642M4UwtBV8ob2xJNDd2ZhwLnoQdeXeGADbkpy
rqXRfboQnoZsG4q5WTP468SQvvG5
-----END CERTIFICATE-----`;

export const TOLERANCIA_MS = 150_000;
const DOMINIO = "echo-api.amazon.com";
const MAX_PEM = 40_000;
const MAX_CACHE = 20;

export interface OpcoesAssinatura {
  raiz: string;
  buscar: (url: string) => Promise<string | null>;
  agora: () => number;
}

export function urlDaCadeia(bruta: string): string | null {
  let url: URL;
  try {
    url = new URL(bruta);
  } catch {
    return null;
  }
  const caminho = url.pathname.replace(/\/{2,}/g, "/");
  const valida = url.protocol === "https:" && url.hostname === "s3.amazonaws.com" && url.port === "" && url.username === "" && url.password === "" && caminho.startsWith("/echo.api/");
  return valida ? `https://s3.amazonaws.com${caminho}` : null;
}

const vigente = (c: X509Certificate, agora: number): boolean => Date.parse(c.validFrom) <= agora && agora <= Date.parse(c.validTo);

export function certificadoConfiavel(pem: string, raizPem: string, agora: number): X509Certificate | null {
  try {
    const cadeia = (pem.match(/-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/g) ?? []).slice(0, 6).map((p) => new X509Certificate(p));
    const raiz = new X509Certificate(raizPem);
    const folha = cadeia[0];
    if (folha === undefined || !vigente(raiz, agora) || !(folha.subjectAltName ?? "").split(/,\s*/).includes(`DNS:${DOMINIO}`)) return null;
    for (const [i, atual] of cadeia.entries()) {
      if (!vigente(atual, agora) || (i > 0 && !atual.ca)) return null;
      if (atual.checkIssued(raiz) && atual.verify(raiz.publicKey)) return folha;
      const emissor = cadeia[i + 1];
      if (emissor === undefined || !atual.checkIssued(emissor) || !atual.verify(emissor.publicKey)) return null;
    }
    return null;
  } catch {
    return null;
  }
}

async function baixar(url: string): Promise<string | null> {
  const resposta = await fetch(url, { redirect: "manual" });
  if (resposta.status !== 200) return null;
  const texto = await resposta.text();
  return texto.length > MAX_PEM ? null : texto;
}

export function criarVerificador(opcoes: Partial<OpcoesAssinatura> = {}): (cabecalhos: Headers, corpo: string, timestamp: string) => Promise<boolean> {
  const { raiz = RAIZ_AMAZON, buscar = baixar, agora = Date.now } = opcoes;
  const cadeias = new Map<string, string>();
  return async (cabecalhos, corpo, timestamp) => {
    const instante = Date.parse(timestamp);
    if (!Number.isFinite(instante) || Math.abs(agora() - instante) > TOLERANCIA_MS) return false;
    const url = urlDaCadeia(cabecalhos.get("SignatureCertChainUrl") ?? "");
    const assinatura = cabecalhos.get("Signature-256") ?? "";
    if (url === null || assinatura === "") return false;
    const guardada = cadeias.get(url);
    const pem = guardada ?? (await buscar(url).catch(() => null));
    if (pem === null) return false;
    const certificado = certificadoConfiavel(pem, raiz, agora());
    if (certificado === null) {
      cadeias.delete(url);
      return false;
    }
    if (guardada === undefined) {
      if (cadeias.size >= MAX_CACHE) cadeias.clear();
      cadeias.set(url, pem);
    }
    try {
      return verify("RSA-SHA256", new TextEncoder().encode(corpo), certificado.publicKey, Uint8Array.from(atob(assinatura), (c) => c.charCodeAt(0)));
    } catch {
      return false;
    }
  };
}
