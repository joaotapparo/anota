interface FonteAleatoria {
  getRandomValues(array: Uint8Array): Uint8Array;
}

const SEMENTE_A = 0x811c9dc5;
const SEMENTE_B = 0x9e3779b9;
const SEMENTE_C = 0x85ebca6b;

function aleatorios(): Uint8Array {
  const fonte = (globalThis as unknown as { crypto?: FonteAleatoria }).crypto;
  const bytes = new Uint8Array(10);
  if (fonte?.getRandomValues) return fonte.getRandomValues(bytes);
  for (let i = 0; i < 10; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  return bytes;
}

function escrever48(bytes: Uint8Array, inicio: number, valor: number): void {
  let resto = valor;
  for (let i = inicio + 5; i >= inicio; i -= 1) {
    bytes[i] = resto % 256;
    resto = Math.floor(resto / 256);
  }
}

function formatar(bytes: Uint8Array): string {
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function utf8Bytes(texto: string): number[] {
  const bytes: number[] = [];
  for (const ponto of texto) {
    const cp = ponto.codePointAt(0) ?? 0;
    if (cp < 0x80) {
      bytes.push(cp);
    } else if (cp < 0x800) {
      bytes.push(0xc0 | (cp >> 6), 0x80 | (cp & 0x3f));
    } else if (cp < 0x10000) {
      bytes.push(0xe0 | (cp >> 12), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
    } else {
      bytes.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 0x3f), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
    }
  }
  return bytes;
}

function fnv1a32(texto: string, semente: number): number {
  let h = semente >>> 0;
  for (const b of utf8Bytes(texto)) {
    h = (h ^ b) >>> 0;
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

export function uuidv7(ms?: number): string {
  const instante = ms ?? Date.now();
  const r = aleatorios();
  const [r0 = 0, r1 = 0, r2 = 0] = r;
  const bytes = new Uint8Array(16);
  escrever48(bytes, 0, instante);
  bytes[6] = 0x70 | (r0 & 0x0f);
  bytes[7] = r1;
  bytes[8] = 0x80 | (r2 & 0x3f);
  bytes.set(r.subarray(3, 10), 9);
  return formatar(bytes);
}

export function idOcorrencia(seriesId: string, idx: number): string {
  const tsMs = parseInt(seriesId.slice(0, 8) + seriesId.slice(9, 13), 16);
  const s = `${seriesId}:${idx}`;
  const hA = fnv1a32(s, SEMENTE_A);
  const hB = fnv1a32(s, SEMENTE_B);
  const hC = fnv1a32(s, SEMENTE_C);
  const bytes = new Uint8Array(16);
  escrever48(bytes, 0, tsMs + idx);
  bytes[6] = 0x70 | (hA >>> 28);
  bytes[7] = (hA >>> 20) & 0xff;
  bytes[8] = 0x80 | (hC >>> 26);
  bytes[9] = (hB >>> 24) & 0xff;
  bytes[10] = (hB >>> 16) & 0xff;
  bytes[11] = (hB >>> 8) & 0xff;
  bytes[12] = hB & 0xff;
  bytes[13] = ((hC & 0xffffff) >>> 16) & 0xff;
  bytes[14] = ((hC & 0xffffff) >>> 8) & 0xff;
  bytes[15] = hC & 0xff;
  return formatar(bytes);
}
