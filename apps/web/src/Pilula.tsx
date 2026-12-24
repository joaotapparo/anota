import { useEffect, useRef, type ReactNode } from "react";
import { criarEstrela, type Estrela } from "./estrela";

export type Rota = "inicio" | "tarefas" | "corpo" | "dinheiro";

export const ROTAS: { rota: Rota; rotulo: string }[] = [
  { rota: "inicio", rotulo: "início" },
  { rota: "tarefas", rotulo: "tarefas" },
  { rota: "corpo", rotulo: "corpo" },
  { rota: "dinheiro", rotulo: "dinheiro" },
];

interface PilulaProps {
  rota: Rota;
  aoIr: (rota: Rota) => void;
  letreiro: ReactNode[];
  marcas: Partial<Record<Rota, boolean>>;
  entrar: boolean;
  aoBuscar: () => void;
}

export function Pilula({ rota, aoIr, letreiro, marcas, entrar, aoBuscar }: PilulaProps) {
  const raiz = useRef<HTMLSpanElement>(null);
  const estrela = useRef<Estrela | null>(null);
  const espera = useRef(0);

  useEffect(() => {
    if (raiz.current === null) return;
    const e = criarEstrela(raiz.current, { entrada: false, ganho: 1.35 });
    estrela.current = e;
    return () => e.destruir();
  }, []);

  useEffect(() => {
    if (entrar) estrela.current?.entrar();
  }, [entrar]);

  const girar = () => {
    if (performance.now() < espera.current) return;
    espera.current = performance.now() + 1200;
    estrela.current?.girar();
  };

  return (
    <nav className="pilula-nav" aria-label="Módulos">
      <div className="pilula-linha">
        <button type="button" className="logo" aria-label="Início" onClick={() => aoIr("inicio")} onPointerEnter={girar}>
          <span className="estrela" ref={raiz} />
        </button>
        <div className="nav">
          {ROTAS.map(({ rota: r, rotulo }) => (
            <button key={r} type="button" className={`aba-rota${rota === r ? " is-ativa" : ""}`} data-rota={r} aria-current={rota === r ? "page" : undefined} onClick={() => aoIr(r)}>
              {rotulo}
              {marcas[r] === true && <i className="marca-rota" />}
            </button>
          ))}
        </div>
        <button type="button" className="aba-rota lupa14" aria-label="Buscar" title="buscar · /" onClick={aoBuscar}>
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <circle cx="9" cy="9" r="5" />
            <path d="M13 13l4 4" />
          </svg>
        </button>
      </div>
      <div className="letreiro" aria-hidden="true">
        <div className="letreiro-trilho">
          {[0, 1].map((k) => (
            <span key={k} className="letreiro-bloco">
              {letreiro.map((item, i) => (
                <span key={i}>
                  <span>{item}</span>
                  <span className="sep">✦</span>
                </span>
              ))}
            </span>
          ))}
        </div>
      </div>
    </nav>
  );
}
