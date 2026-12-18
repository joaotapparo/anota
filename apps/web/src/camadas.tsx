import { useEffect, useRef, type CSSProperties } from "react";
import { REDUZ } from "./efeitos";
import { dois } from "./vista";

interface Particula {
  x: number;
  y: number;
  vx: number;
  vy: number;
  g: number;
  t: number;
  vida: number;
  cor: string;
}

type Pixels = {
  estourar: (x: number, y: number, n?: number, forca?: number) => void;
  chuva: () => void;
};

const nada = (): void => {};

export const pixels: Pixels = { estourar: nada, chuva: nada };

function cor(variavel: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(variavel).trim();
}

export interface Cortina {
  fase: "abrir" | "fechar";
  cor: string;
}

export function Camadas({ cortina }: { cortina: Cortina | null }) {
  const tela = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = tela.current;
    if (canvas === null) return;
    const ctx = canvas.getContext("2d");
    if (ctx === null) return;
    let particulas: Particula[] = [];
    let quadro = 0;
    const ajustar = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    ajustar();
    window.addEventListener("resize", ajustar);
    const laco = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      particulas = particulas.filter((p) => p.vida > 0);
      for (const p of particulas) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += p.g;
        p.vx *= 0.96;
        p.vida -= 1;
        ctx.globalAlpha = Math.min(1, p.vida / 18);
        ctx.fillStyle = p.cor;
        ctx.fillRect(Math.round(p.x), Math.round(p.y), p.t, p.t);
      }
      ctx.globalAlpha = 1;
      quadro = particulas.length > 0 ? requestAnimationFrame(laco) : 0;
    };
    const soltar = (lista: Particula[]) => {
      if (REDUZ) return;
      particulas.push(...lista);
      if (quadro === 0) quadro = requestAnimationFrame(laco);
    };
    const paleta = (): string[] => [cor("--acento"), cor("--ok") || cor("--acento"), cor("--texto")];
    pixels.estourar = (x, y, n = 12, forca = 1) =>
      soltar(
        Array.from({ length: n }, (_, i) => {
          const angulo = Math.random() * Math.PI * 2;
          const velocidade = (1.5 + Math.random() * 3.5) * forca;
          return {
            x,
            y,
            vx: Math.cos(angulo) * velocidade,
            vy: Math.sin(angulo) * velocidade - 1.5,
            g: 0.16,
            t: 2 + Math.round(Math.random() * 3),
            vida: 26 + Math.random() * 16,
            cor: paleta()[i % 3] ?? cor("--acento"),
          };
        }),
      );
    pixels.chuva = () =>
      soltar(
        Array.from({ length: 110 }, (_, i) => ({
          x: Math.random() * canvas.width,
          y: -20 - Math.random() * 700,
          vx: (Math.random() - 0.5) * 0.8,
          vy: 1 + Math.random() * 2.2,
          g: 0.015,
          t: 2 + Math.round(Math.random() * 4),
          vida: 520,
          cor: paleta()[i % 3] ?? cor("--acento"),
        })),
      );
    return () => {
      cancelAnimationFrame(quadro);
      window.removeEventListener("resize", ajustar);
      pixels.estourar = nada;
      pixels.chuva = nada;
    };
  }, []);

  return (
    <>
      <div className="grade" aria-hidden="true" />
      <div className="scanlines" aria-hidden="true" />
      <div className="grao" aria-hidden="true" />
      <canvas className="pixels" ref={tela} aria-hidden="true" />
      {cortina !== null && <div className={`cortina ${cortina.fase}`} style={{ "--c": cortina.cor } as CSSProperties} aria-hidden="true" />}
    </>
  );
}

export function Boot({ conta, saindo, erro, aoTentar, aoSair }: { conta: number; saindo: boolean; erro?: string; aoTentar: () => void; aoSair: () => void }) {
  return (
    <div className={`boot${saindo ? " saindo" : ""}`} aria-hidden={erro === undefined}>
      <div className="boot-marca">
        ANOTA<span className="cursor-bloco" />
      </div>
      {erro === undefined ? (
        <>
          <div className="boot-conta">
            <span>{dois(conta)}</span>
            <small>%</small>
          </div>
          <div className="boot-barra">
            <i style={{ transform: `scaleX(${conta / 100})` }} />
          </div>
        </>
      ) : (
        <div className="boot-erro">
          <span>{erro}</span>
          <button type="button" className="btn principal" onClick={aoTentar}>
            tentar de novo
          </button>
          <button type="button" className="btn" onClick={aoSair}>
            sair
          </button>
        </div>
      )}
    </div>
  );
}
