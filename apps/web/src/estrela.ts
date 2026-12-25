type V3 = [number, number, number];
type V2 = [number, number];

interface Braco {
  dir: V2;
  L: number;
}

interface Face {
  braco: number;
  frente: number;
  C: V3;
  I: V3;
  Q: V3;
  T: V3;
}

const NS = "http://www.w3.org/2000/svg";
const BRACOS: Braco[] = [
  { dir: [0, -1], L: 0.8 },
  { dir: [1, 0], L: 0.7 },
  { dir: [0, 1], L: 1.0 },
  { dir: [-1, 0], L: 0.7 },
];
const INTERNO = 0.16;
const LARGURA = 0.19;
const ONDE = 0.26;
const ALTURA = 0.2;
const VIEWBOX = "-1.1 -1.0 2.2 2.2";

const FACES: Face[] = BRACOS.flatMap((b, braco) => {
  const [dx, dy] = b.dir;
  const T: V3 = [dx * b.L, dy * b.L, 0];
  return [-1, 1].flatMap((lado) => {
    const px = -dy * lado;
    const py = dx * lado;
    const r = INTERNO / Math.SQRT2;
    const I: V3 = [(dx + px) * r, (dy + py) * r, 0];
    const Q: V3 = [dx * b.L * ONDE + px * LARGURA, dy * b.L * ONDE + py * LARGURA, 0];
    return [1, -1].map((frente): Face => ({ braco, frente, C: [0, 0, ALTURA * frente], I, Q, T }));
  });
});

const f4 = (n: number): string => n.toFixed(4);

const caminhoFace = (C: V3, I: V3, Q: V3, T: V3): string => `M${f4(C[0])} ${f4(C[1])}L${f4(I[0])} ${f4(I[1])}Q${f4(Q[0])} ${f4(Q[1])} ${f4(T[0])} ${f4(T[1])}Z`;

function svgPlano(claro: string, escuro: string, fundo: string | null): string {
  const faces = FACES.filter((f) => f.frente === 1)
    .map((f, i) => {
      const luz = (f.braco + (i % 2)) % 2 === 0;
      const c = luz ? claro : escuro;
      return `<path d="${caminhoFace(f.C, f.I, f.Q, f.T)}" fill="${c}" stroke="${c}" stroke-width=".004"/>`;
    })
    .join("");
  const bg = fundo === null ? "" : `<rect x="-1.1" y="-1" width="2.2" height="2.2" rx=".42" fill="${fundo}"/>`;
  return `<svg xmlns="${NS}" viewBox="${VIEWBOX}">${bg}<g transform="translate(0 -.1) scale(.86)">${faces}</g></svg>`;
}

export function definirFavicon(): void {
  let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (link === null) {
    link = document.createElement("link");
    link.rel = "icon";
    document.head.append(link);
  }
  link.href = `data:image/svg+xml,${encodeURIComponent(svgPlano("#f2f1ec", "#6f6e69", "#0e0e0e"))}`;
}
