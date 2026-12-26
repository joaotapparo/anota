import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { decifrar, REDUZ } from "./efeitos";

export const comVar = (v: Record<string, string | number>): CSSProperties => v as CSSProperties;

export function useAtual<T>(valor: T): RefObject<T> {
  const ref = useRef(valor);
  ref.current = valor;
  return ref;
}

export function Rola({ children }: { children: string }) {
  return (
    <>
      <span className="so-leitor">{children}</span>
      <span className="rola" aria-hidden="true">
        {[...children].map((c, i) => {
          const letra = c === " " ? "\u00a0" : c;
          return (
            <i key={i} data-t={letra} style={comVar({ "--d": i })}>
              {letra}
            </i>
          );
        })}
      </span>
    </>
  );
}

export function usePeca<T, E extends HTMLElement = HTMLDivElement>(criar: (el: HTMLElement, sinal: AbortSignal) => T): { caixa: RefObject<E | null>; peca: RefObject<T | null> } {
  const caixa = useRef<E>(null);
  const peca = useRef<T | null>(null);
  const fabrica = useRef(criar);
  useLayoutEffect(() => {
    if (caixa.current === null) return;
    const fim = new AbortController();
    peca.current = fabrica.current(caixa.current, fim.signal);
    return () => {
      fim.abort();
      peca.current = null;
    };
  }, []);
  return { caixa, peca };
}

export function usePor(chave: string, por: (entrada: boolean) => void): void {
  const atual = useAtual(por);
  const primeira = useRef(true);
  useLayoutEffect(() => {
    atual.current(primeira.current);
    primeira.current = false;
  }, [chave, atual]);
}

export function Peca({ caixa, id, rotulo, children }: { caixa: RefObject<HTMLDivElement | null>; id: string; rotulo: string; children?: ReactNode }) {
  return (
    <div className="peca20" data-entra>
      <div className="peca20-cv" id={id} ref={caixa}>
        <canvas role="img" aria-label={rotulo} />
        <div className="rots20" />
      </div>
      {children}
    </div>
  );
}

interface ContaProps {
  valor: number;
  fmt?: (v: number) => string;
  className?: string;
  largura?: number;
  id?: string;
  dados?: Record<string, string | number>;
}

export function Conta({ valor, fmt = (v) => String(Math.round(v)), className, largura, id, dados }: ContaProps) {
  const el = useRef<HTMLElement>(null);
  const atual = useRef(0);
  const formatar = useAtual(fmt);
  useLayoutEffect(() => {
    const no = el.current;
    if (no === null) return;
    const escrever = (v: number) => {
      atual.current = v;
      no.textContent = formatar.current(v);
    };
    if (REDUZ || atual.current === valor) {
      escrever(valor);
      return;
    }
    const de = atual.current;
    const inicio = performance.now();
    let quadro = 0;
    const passo = (agora: number) => {
      const p = Math.min(1, Math.max(0, (agora - inicio) / 900));
      escrever(p === 1 ? valor : de + (valor - de) * (1 - (1 - p) ** 4));
      if (p < 1) quadro = requestAnimationFrame(passo);
    };
    escrever(de);
    quadro = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(quadro);
  }, [valor, formatar]);
  return <b ref={el} id={id} className={className} style={largura === undefined ? undefined : comVar({ "--n": largura })} {...Object.fromEntries(Object.entries(dados ?? {}).map(([k, v]) => [`data-${k}`, v]))} />;
}

export function Decifra({ children, className, largura, id }: { children: string; className?: string; largura?: number; id?: string }) {
  const el = useRef<HTMLElement>(null);
  const primeiro = useRef(true);
  useLayoutEffect(() => {
    if (el.current === null) return;
    if (primeiro.current) decifrar(el.current, children, 520);
    else el.current.textContent = children;
    primeiro.current = false;
  }, [children]);
  return <b ref={el} id={id} className={className} style={largura === undefined ? undefined : comVar({ "--n": largura })} />;
}

function useDepois(): boolean {
  const [pronto, setPronto] = useState(REDUZ);
  useEffect(() => {
    if (REDUZ) return;
    const t = window.setTimeout(() => setPronto(true), 300);
    return () => window.clearTimeout(t);
  }, []);
  return pronto;
}

export function Segs({ f, n = 24, cor = "" }: { f: number; n?: number; cor?: string }) {
  const pronto = useDepois();
  const acesos = pronto ? Math.round(Math.max(0, Math.min(1, f)) * n) : 0;
  return (
    <span className="segs" aria-hidden="true">
      {Array.from({ length: n }, (_, k) => (
        <i key={k} style={comVar({ "--k": k })} className={k < acesos ? `on ${cor}`.trim() : ""} />
      ))}
    </span>
  );
}

export interface Barrinha {
  rot: string;
  v: number;
  txt: string;
  atual?: boolean;
}

export function Linhas({ lista, id, alto = false }: { lista: readonly Barrinha[]; id?: string; alto?: boolean }) {
  const pronto = useDepois();
  const maior = Math.max(1, ...lista.map((x) => x.v));
  return (
    <div className={`hist20${alto ? " alto" : ""}`} id={id} data-entra>
      {lista.map((x, k) => (
        <div key={x.rot + k} className={`hl${x.atual === true ? " atual" : ""}`}>
          <span className="mono">{x.txt}</span>
          <i style={comVar({ "--k": k, "--h": pronto ? x.v / maior : 0 })} />
          <span className="mono">{x.rot}</span>
        </div>
      ))}
    </div>
  );
}

interface AzulejoProps {
  t: 0 | 1 | 2;
  num: ReactNode;
  nome: string;
  freq?: string | undefined;
  ok?: string;
  on?: boolean;
  icone?: ReactNode;
  rotulo: string;
  classe?: string;
  dados?: Record<string, string>;
  aoClicar: () => void;
  children?: ReactNode;
}

export function Azulejo({ t, num, nome, freq = "", ok = "↗", on = false, icone, rotulo, classe = "", dados = {}, aoClicar, children }: AzulejoProps) {
  const tinta = useRef<HTMLElement>(null);
  return (
    <div
      className={`tile t${t}${on ? " feito" : ""}${classe === "" ? "" : ` ${classe}`}`}
      {...Object.fromEntries(Object.entries(dados).map(([k, v]) => [`data-${k}`, v]))}
      onPointerDownCapture={(e) => {
        const b = e.currentTarget.getBoundingClientRect();
        if (tinta.current === null) return;
        tinta.current.style.left = `${e.clientX - b.left}px`;
        tinta.current.style.top = `${e.clientY - b.top}px`;
      }}
    >
      <i className="tinta" ref={tinta} style={{ left: "50%", top: "50%" }} />
      <button type="button" className="alvo" aria-label={rotulo} aria-pressed={on} onClick={aoClicar} />
      <span className="ok" aria-hidden="true">
        {ok}
      </span>
      {icone ?? <svg />}
      <div>
        <b>{num}</b>
        <span className="nome">{nome}</span>
        <span className="mono freq">{freq}</span>
      </div>
      {children}
    </div>
  );
}

export function Marca() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path d="M3 8.5l3.2 3.2L13 4.5" />
    </svg>
  );
}

interface TelaProps {
  rota: string;
  pronta: boolean;
  classe?: string;
  children: ReactNode;
}

export function Tela({ rota, pronta, classe = "", children }: TelaProps) {
  const raiz = useRef<HTMLElement>(null);
  const [entrou, setEntrou] = useState(false);
  useLayoutEffect(() => {
    raiz.current?.querySelectorAll<HTMLElement>("[data-entra]").forEach((el, i) => el.style.setProperty("--d", String(i)));
  }, []);
  useEffect(() => {
    if (!pronta) return;
    const quadro = requestAnimationFrame(() => setEntrou(true));
    return () => cancelAnimationFrame(quadro);
  }, [pronta]);
  return (
    <section ref={raiz} id={`t-${rota}`} className={`tela t20 t-${rota}${classe === "" ? "" : ` ${classe}`}${entrou ? " entrou" : ""}`} data-tela={rota}>
      {children}
    </section>
  );
}

const traco = (d: ReactNode) => <svg viewBox="0 0 24 24">{d}</svg>;

export const ICONES = {
  moeda: traco(
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7v10M14.8 9.2c-.6-.8-1.6-1.2-2.8-1.2-1.6 0-2.8.8-2.8 2s1.2 1.7 2.8 2 2.8.8 2.8 2-1.2 2-2.8 2c-1.200 0-2.200-.4-2.800-1.200" />
    </>,
  ),
  cartao: traco(
    <>
      <rect x="3" y="6" width="18" height="13" rx="2.5" />
      <path d="M3 10.5h18" />
    </>,
  ),
  escudo: traco(<path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z" />),
  garfo: traco(<path d="M7 3v7a2 2 0 0 0 4 0V3M9 12v9M17 3c-2 1-3 4-3 7h3m0-7v18" />),
  corte: traco(
    <>
      <circle cx="6.5" cy="6.5" r="2.5" />
      <circle cx="6.5" cy="17.5" r="2.5" />
      <path d="M8.5 8.2 20 17M8.5 15.8 20 7" />
    </>,
  ),
  sacola: traco(<path d="M5 8h14l-1 12H6zM9 8a3 3 0 0 1 6 0" />),
  habitos: [
    traco(<path d="M4 14h16M6 14l1.5 6h9L18 14M9 10c0-2 1-3 3-3s3 1 3 3M12 4v3" />),
    traco(
      <>
        <circle cx="12" cy="12" r="8" />
        <path d="M12 7v5l3 2" />
      </>,
    ),
    traco(
      <>
        <path d="M12 21c-4-3-7-6-7-10a7 7 0 0 1 14 0c0 4-3 7-7 10z" />
        <path d="M12 8v6M9 11h6" />
      </>,
    ),
  ],
} as const;
