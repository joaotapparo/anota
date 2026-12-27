import { useLayoutEffect, useRef, type RefObject } from "react";
import { BotaoTema } from "./BotaoTema";
import { barra, type Barra as Marca } from "./instrumentos/barra";
import { Rola } from "./pecas";

export type Rota = "inicio" | "tarefas" | "corpo" | "dinheiro" | "carreira";

export const ROTAS: { rota: Rota; rotulo: string }[] = [
  { rota: "inicio", rotulo: "Início" },
  { rota: "tarefas", rotulo: "Tarefas" },
  { rota: "corpo", rotulo: "Corpo" },
  { rota: "dinheiro", rotulo: "Dinheiro" },
  { rota: "carreira", rotulo: "Carreira" },
];

interface BarraProps {
  rota: Rota;
  semRede: boolean;
  aoIr: (rota: Rota) => void;
  marca: RefObject<Marca | null>;
}

export function Barra({ rota, semRede, aoIr, marca }: BarraProps) {
  const raiz = useRef<HTMLElement>(null);
  const espera = useRef(0);

  useLayoutEffect(() => {
    if (raiz.current === null) return;
    const fim = new AbortController();
    marca.current = barra(raiz.current, fim.signal);
    return () => fim.abort();
  }, [marca]);

  const girar = () => {
    if (performance.now() < espera.current) return;
    espera.current = performance.now() + 1200;
    marca.current?.girar();
  };

  return (
    <header className="barra25" ref={raiz}>
      <canvas aria-hidden="true" />
      <button type="button" className="marca25" aria-label="Anota, ir para o início" onClick={() => aoIr("inicio")} onPointerEnter={girar} />
      <nav className="nav25" aria-label="Módulos">
        {ROTAS.map(({ rota: r, rotulo }) => (
          <button key={r} type="button" className={`aba-rota${rota === r ? " ativa" : ""}`} data-rota={r} aria-current={rota === r ? "page" : undefined} onClick={() => aoIr(r)}>
            <Rola>{rotulo}</Rola>
          </button>
        ))}
      </nav>
      <p className="mono rede29" aria-live="polite">
        {semRede && (
          <>
            <b>sem rede</b>
            <span>
              tentando
              <br />
              de novo
            </span>
          </>
        )}
      </p>
      <BotaoTema />
    </header>
  );
}
