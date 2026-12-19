import { Fragment, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import { PELES, type Pele } from "./comum";
import { embaralhar } from "./efeitos";
import { dois, idVista, type Vista } from "./vista";
import type { Modulo } from "./habitosVista";

const MODULOS: [Modulo, string][] = [["tarefas", "tarefas"], ["habitos", "hábitos"]];

export interface Aba {
  vista: Vista;
  rotulo: string;
  sep: boolean;
}

function Conta({ n }: { n: number }) {
  const [bump, setBump] = useState(false);
  const anterior = useRef(n);

  useEffect(() => {
    if (anterior.current === n) return;
    anterior.current = n;
    setBump(true);
  }, [n]);

  return (
    <b className={`aba-n${bump ? " bump" : ""}`} onAnimationEnd={() => setBump(false)}>
      {dois(n)}
    </b>
  );
}

function medirBarra(nav: RefObject<HTMLElement | null>): { left: number; width: number } | null {
  const ativa = nav.current?.querySelector<HTMLElement>(".aba.is-ativa") ?? null;
  if (nav.current === null || ativa === null) return null;
  const caixa = nav.current.getBoundingClientRect();
  const r = ativa.getBoundingClientRect();
  return { left: r.left - caixa.left, width: r.width };
}

interface TopoProps {
  abas: Aba[];
  contagens: Map<string, number>;
  vista: Vista;
  aoIr: (vista: Vista) => void;
  pele: Pele;
  aoTrocarPele: (pele: Pele) => void;
  sair: () => void;
  fuso: string;
  modulo: Modulo;
  aoTrocarModulo: (modulo: Modulo) => void;
}

export function Topo({ abas, contagens, vista, aoIr, pele, aoTrocarPele, sair, fuso, modulo, aoTrocarModulo }: TopoProps) {
  const nav = useRef<HTMLElement>(null);
  const [barra, setBarra] = useState({ left: 0, width: 0 });
  const quantidade = abas.length;

  useLayoutEffect(() => {
    const medida = medirBarra(nav);
    if (medida !== null) setBarra(medida);
  }, [nav, vista, quantidade, modulo]);

  useEffect(() => {
    const aoRedimensionar = () => {
      const medida = medirBarra(nav);
      if (medida !== null) setBarra(medida);
    };
    window.addEventListener("resize", aoRedimensionar);
    void document.fonts?.ready.then(aoRedimensionar);
    return () => window.removeEventListener("resize", aoRedimensionar);
  }, [nav]);

  const atual = idVista(vista);

  return (
    <header className="topo">
      <span className="brand">
        <i className="brand-quadrado" />
        ANOTA
      </span>
      <nav className="abas modulos" aria-label="Módulos">
        {MODULOS.map(([m, rotulo]) => (
          <button
            key={m}
            type="button"
            className={`aba${modulo === m ? " is-ativa" : ""}`}
            data-modulo={m}
            aria-current={modulo === m ? "true" : undefined}
            onClick={() => aoTrocarModulo(m)}
            onMouseEnter={(e) => embaralhar(e.currentTarget.querySelector<HTMLElement>(".aba-t"), rotulo, 220, true)}
          >
            <span className="aba-t">{rotulo}</span>
          </button>
        ))}
      </nav>
      <nav className="abas" id="abas" ref={nav} aria-label="Vistas" hidden={modulo !== "tarefas"}>
        <span className="aba-barra" style={{ left: barra.left, width: barra.width }} />
        {abas.map((aba) => {
          const id = idVista(aba.vista);
          return (
            <Fragment key={id}>
              {aba.sep && <i className="aba-sep" />}
              <button
                type="button"
                className={`aba${atual === id ? " is-ativa" : ""}`}
                data-vista={id}
                aria-current={atual === id ? "true" : undefined}
                onClick={() => aoIr(aba.vista)}
                onMouseEnter={(e) => embaralhar(e.currentTarget.querySelector<HTMLElement>(".aba-t"), aba.rotulo, 220, true)}
              >
                <span className="aba-t">{aba.rotulo}</span>
                {id !== "hoje" && <Conta n={contagens.get(id) ?? 0} />}
              </button>
            </Fragment>
          );
        })}
      </nav>
      <div className="topo-direita">
        <div className="peles" title="Paleta (teclas 1 a 6)">
          {PELES.map((p) => (
            <button
              key={p.nome}
              type="button"
              className={`pele${pele === p.nome ? " is-ativa" : ""}`}
              style={{ "--p": p.p, "--q": p.q } as CSSProperties}
              aria-label={`Paleta ${p.nome}`}
              onClick={() => aoTrocarPele(p.nome)}
            />
          ))}
        </div>
        <span className="fuso">{fuso}</span>
        <button type="button" className="fuso fuso-botao" onClick={sair}>
          sair
        </button>
      </div>
    </header>
  );
}

export function rotuloFuso(): string {
  const zona = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
  const cidade = zona === "America/Sao_Paulo" ? "são paulo" : (zona.split("/").pop() ?? "").replace(/_/g, " ").toLowerCase();
  const minutos = new Date().getTimezoneOffset();
  const horas = Math.floor(Math.abs(minutos) / 60);
  const resto = Math.abs(minutos) % 60;
  return `${cidade} · utc${minutos > 0 ? "−" : "+"}${horas}${resto > 0 ? `:${dois(resto)}` : ""}`;
}
