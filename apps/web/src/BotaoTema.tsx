import { useLayoutEffect, useRef, useSyncExternalStore } from "react";
import { eclipse } from "./instrumentos/eclipse";
import { alternarTema, modoAtual, ouvirTema, temaAtual } from "./tema";

const NOMES = { auto: "Auto", claro: "Claro", escuro: "Escuro" } as const;
const FALAS = { auto: "automática, segue o sistema", claro: "sempre clara", escuro: "sempre escura" } as const;

export function BotaoTema() {
  const raiz = useRef<HTMLButtonElement>(null);
  const modo = useSyncExternalStore(ouvirTema, modoAtual);

  useLayoutEffect(() => {
    if (raiz.current === null) return;
    const fim = new AbortController();
    eclipse(raiz.current, fim.signal, () => temaAtual() === "escuro");
    return () => fim.abort();
  }, []);

  return (
    <button type="button" className="tema31" ref={raiz} aria-label={`Aparência: ${FALAS[modo]}. Trocar`} title={FALAS[modo]} onClick={(e) => alternarTema(e.currentTarget)}>
      <canvas aria-hidden="true" />
      <span>{NOMES[modo]}</span>
    </button>
  );
}
