import { useEffect, useRef, useState } from "react";
import { REDUZ } from "./efeitos";
import { matrizDeEstrela } from "./estrela";

interface AberturaProps {
  linhas: string[] | null;
  erro?: string;
  aoTentar: () => void;
  aoSair: () => void;
  aoTerminar: () => void;
}

function estatica(canvas: HTMLCanvasElement): () => void {
  const g = canvas.getContext("2d");
  if (g === null) return () => undefined;
  let vivo = true;
  const desenhar = () => {
    if (!vivo) return;
    const w = Math.max(1, Math.ceil(canvas.clientWidth / 3));
    const h = Math.max(1, Math.ceil(canvas.clientHeight / 3));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const img = g.createImageData(w, h);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.random() * 255;
      img.data[i] = v;
      img.data[i + 1] = v;
      img.data[i + 2] = v;
      img.data[i + 3] = 140;
    }
    g.putImageData(img, 0, 0);
    if (!REDUZ) requestAnimationFrame(desenhar);
  };
  desenhar();
  return () => {
    vivo = false;
  };
}

export function Abertura({ linhas, erro, aoTentar, aoSair, aoTerminar }: AberturaProps) {
  const ruido = useRef<HTMLCanvasElement>(null);
  const estrela = useRef<HTMLCanvasElement>(null);
  const [mostradas, setMostradas] = useState(0);
  const [saindo, setSaindo] = useState(false);
  const terminar = useRef(aoTerminar);
  terminar.current = aoTerminar;

  useEffect(() => {
    const paradas: (() => void)[] = [];
    if (ruido.current !== null) paradas.push(estatica(ruido.current));
    if (estrela.current !== null) paradas.push(matrizDeEstrela(estrela.current));
    return () => paradas.forEach((p) => p());
  }, []);

  useEffect(() => {
    if (linhas === null) return;
    if (mostradas < linhas.length) {
      const t = window.setTimeout(() => setMostradas((n) => n + 1), REDUZ ? 0 : 120 + Math.random() * 90);
      return () => window.clearTimeout(t);
    }
    const t = window.setTimeout(() => setSaindo(true), REDUZ ? 0 : 260);
    return () => window.clearTimeout(t);
  }, [linhas, mostradas]);

  useEffect(() => {
    if (!saindo) return;
    const t = window.setTimeout(() => terminar.current(), REDUZ ? 0 : 650);
    return () => window.clearTimeout(t);
  }, [saindo]);

  const total = linhas?.length ?? 1;
  const pct = linhas === null ? Math.min(40, mostradas) : Math.round((mostradas / total) * 100);

  return (
    <div className={`boot${saindo ? " desliga" : ""}`} role="progressbar" aria-valuenow={pct} aria-label="Abrindo o Anota">
      <div className="tela-boot">
        <canvas className="boot-ruido" ref={ruido} />
        <div className="boot-marca">
          <canvas className="boot-estrela" ref={estrela} />
          <strong>ANOTA</strong>
          <em>sintonizando o canal do dia</em>
        </div>
        <pre className="boot-log">
          {(linhas ?? []).slice(0, mostradas).map((l, i) => (
            <span key={i}>{`${l}\n`}</span>
          ))}
        </pre>
        <span className="boot-pct">{`${String(pct).padStart(3, "0")}%`}</span>
        <div className="boot-barra">
          <i style={{ width: `${pct}%` }} />
        </div>
        {erro !== undefined && (
          <div className="boot-erro" role="alert">
            <p>{erro}</p>
            <button type="button" className="btn-r claro" onClick={aoTentar}>
              tentar de novo
            </button>
            <button type="button" className="btn-r" onClick={aoSair}>
              trocar token
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
