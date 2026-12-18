import type { Area, Projeto } from "@anota/shared";
import type { ReactNode } from "react";
import { anim, type Estagio } from "./comum";
import { codigoArea, dois, idVista, type Grupo, type TarefaVista, type Vista } from "./vista";

interface GruposProps {
  vista: Vista;
  grupos: Grupo[];
  areas: Area[];
  projetos: Projeto[];
  sel: string | null;
  eco: string | null;
  novas: readonly string[];
  saindo: readonly string[];
  estagios: Record<string, Estagio>;
  aoSelecionar: (id: string) => void;
  aoAlternar: (id: string) => void;
  aoMover: (id: string, area: string) => void;
  aoPassar: (id: string) => void;
  aoSair: () => void;
}

interface Contexto {
  vista: Vista;
  sel: string | null;
  eco: string | null;
  ordenadas: Area[];
  nomeDaArea: (id: string) => string;
  nomeDoProjeto: (id: string) => string;
  aoSelecionar: (id: string) => void;
  aoAlternar: (id: string) => void;
  aoMover: (id: string, area: string) => void;
  aoPassar: (id: string) => void;
}

function Ficha({ icone, titulo, children }: { icone?: string; titulo?: string; children?: ReactNode }) {
  return (
    <span className="ficha" title={titulo}>
      {icone !== undefined && (
        <svg>
          <use href={`#${icone}`} />
        </svg>
      )}
      {children}
    </span>
  );
}

function Linha({ t, numero, p, ctx }: { t: TarefaVista; numero: number; p: GruposProps; ctx: Contexto }) {
  const { vista } = ctx;
  const id = t.tarefa.id;
  const estagio = p.estagios[id];
  const classes = [
    "tarefa",
    t.feita || estagio !== undefined ? "is-feita" : "",
    ctx.sel === id ? "is-sel" : "",
    ctx.eco === id ? "eco" : "",
    p.novas.includes(id) ? "nova" : "",
    p.saindo.includes(id) ? "saindo" : "",
    estagio === "fazendo" ? "fazendo" : "",
    estagio === "glitch" ? "glitch" : "",
  ]
    .filter(Boolean)
    .join(" ");
  const noProjeto = typeof vista !== "string" && vista.tipo === "project" && vista.id === t.projeto;
  const fichas: ReactNode[] = [];

  if (t.atraso !== null)
    fichas.push(
      <span key="atraso" className="ficha atraso">
        {t.atraso}
      </span>,
    );
  if (t.hora !== null)
    fichas.push(
      <span key="hora" className="dim">
        {t.hora}
      </span>,
    );
  if (t.tarefa.recurrence !== null) fichas.push(<Ficha key="repete" icone="i-repete" titulo={`Repete ${t.tarefa.recurrence === "daily" ? "diária" : t.tarefa.recurrence?.startsWith("weekly:") ? "semanal" : "mensal"}`} />);
  if (t.tarefa.pinned && vista !== "hoje") fichas.push(<Ficha key="pin">hoje</Ficha>);
  if (t.quando !== null) fichas.push(<Ficha key="quando">{t.quando}</Ficha>);
  if (t.projeto !== null && !noProjeto) fichas.push(<Ficha key="projeto">{ctx.nomeDoProjeto(t.projeto)}</Ficha>);
  if (t.area === null || vista === "inbox") {
    fichas.push(
      <span key="triar" className="triar">
        {ctx.ordenadas.map((a) => (
          <button
            key={a.id}
            type="button"
            className="ficha tri-ar"
            title={`Mover para ${a.name}`}
            data-mover={id}
            data-destino={a.id}
            onClick={(e) => {
              e.stopPropagation();
              ctx.aoMover(id, a.id);
            }}
          >
            {codigoArea(a.name)}
          </button>
        ))}
      </span>,
    );
  } else if (t.inbox) fichas.push(<Ficha key="inbox">inbox</Ficha>);
  else if (t.area !== null) fichas.push(<Ficha key="area">{codigoArea(ctx.nomeDaArea(t.area))}</Ficha>);
  if (t.tarefa.notes !== "") fichas.push(<Ficha key="nota" icone="i-nota" titulo="Tem nota" />);

  return (
    <li className={classes} data-id={id} onClick={() => ctx.aoSelecionar(id)} onMouseEnter={() => ctx.aoPassar(id)}>
      <b className="num">{dois(numero)}</b>
      <button
        type="button"
        className="caixa"
        aria-label={t.feita ? "Reabrir" : "Concluir"}
        data-alternar={id}
        onClick={(e) => {
          e.stopPropagation();
          ctx.aoAlternar(id);
        }}
      >
        <svg viewBox="0 0 12 12">
          <path d="M2.5 6.5l2.5 2.5L9.5 3.5" />
        </svg>
      </button>
      <span className="titulo-tarefa" title={t.titulo}>
        {t.titulo}
      </span>
      <span className="fichas">{fichas}</span>
    </li>
  );
}

export function Grupos(props: GruposProps) {
  const { vista, grupos, areas, projetos, aoSair } = props;
  if (grupos.length === 0) {
    return (
      <div className="grupos">
        <p className="lista-vazia">
          <span className="cursor-bloco" />
          nada por aqui · tudo em ordem
        </p>
      </div>
    );
  }
  const ctx: Contexto = {
    vista,
    sel: props.sel,
    eco: props.eco,
    ordenadas: areas.toSorted((a, b) => a.sort - b.sort || a.name.localeCompare(b.name)),
    nomeDaArea: (id) => areas.find((a) => a.id === id)?.name ?? "",
    nomeDoProjeto: (id) => projetos.find((p) => p.id === id)?.name ?? "",
    aoSelecionar: props.aoSelecionar,
    aoAlternar: props.aoAlternar,
    aoMover: props.aoMover,
    aoPassar: props.aoPassar,
  };
  let numero = 0;

  return (
    <div className="grupos" onMouseLeave={aoSair}>
      {grupos.map(([nome, ts, tipo]) => {
        const primeiro = numero;
        return (
          <section key={`${idVista(vista)}-${nome}`} className={`grupo ${tipo}`} data-grupo={tipo || "abertas"}>
            <h2 className="grupo-topo" data-anim style={anim(primeiro, { "--dy": "4px" })}>
              <span className="cerq">##</span>
              {nome}
              <i className="pontos-linha" />
              <span className="n">{dois(ts.length)}</span>
            </h2>
            <ul className="lista">
              {ts.map((t) => {
                numero += 1;
                return <Linha key={t.tarefa.id} t={t} numero={numero} p={props} ctx={ctx} />;
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
