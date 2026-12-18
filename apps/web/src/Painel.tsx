import { analisarCaptura, doIso, inicioDoDiaLocal, localParaMs, MS_DIA, paraIso, partesLocais, somaDias, type Area, type Projeto, type Tarefa, type TarefaPatch } from "@anota/shared";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { anim, curto } from "./comum";
import { REDUZ, useEmbaralhar } from "./efeitos";
import { dois, rotuloData, temHora, vencimento, type Dia, type TarefaVista } from "./vista";

interface PainelProps {
  foco: TarefaVista | null;
  ficha: boolean;
  indice: number | null;
  areas: Area[];
  projetos: Projeto[];
  dia: Dia;
  offset: number;
  ocupado: boolean;
  salvo: number | null;
  nomeDaArea: (id: string) => string;
  nomeDoProjeto: (id: string) => string;
  aoConcluir: (id: string) => void;
  aoReabrir: (id: string) => void;
  aoAdiar: (id: string) => void;
  aoAlterar: (id: string, patch: TarefaPatch, rotulo: string) => void;
  aoDuplicar: (id: string) => void;
  aoExcluir: (id: string) => void;
}

const EVENTO_ATALHO = "anota-editar";
const DIAS_INGLES = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
const REPETICOES = [
  ["", "não"],
  ["daily", "diária"],
  ["semanal", "semanal"],
  ["mensal", "mensal"],
] as const;
const RE_HORA = /^(?:às\s+)?(\d{1,2})(?::(\d{2})|h(\d{2})?)?$/i;
const PADRAO_RICO = /(https?:\/\/[^\s<]+|#[\p{L}\d_-]+)/gu;

type Alteracao = { patch: TarefaPatch; rotulo: string };

const msDe = (iso: string | null): number | null => (iso === null ? null : doIso(iso));

const lerQuando = (texto: string, agora: number, offset: number): number | null | false => {
  const limpo = texto.trim();
  if (limpo === "") return null;
  const hora = RE_HORA.exec(limpo);
  if (hora !== null) {
    const h = Number(hora[1]);
    const min = Number(hora[2] ?? hora[3] ?? 0);
    if (h > 23 || min > 59) return false;
    const p = partesLocais(inicioDoDiaLocal(agora, offset), offset);
    return localParaMs({ ano: p.ano, mes: p.mes, dia: p.dia, hora: h, minuto: min }, offset);
  }
  const r = analisarCaptura(limpo, agora, offset);
  return r.due_at !== null && r.title === "" ? msDe(r.due_at) : false;
};

const chaveDe = (v: TarefaVista | null, ficha: boolean): string => (v === null ? "" : `${v.tarefa.id}|${v.feita}|${ficha}`);

const useAtalho = (nome: string, acao: () => void): void => {
  useEffect(() => {
    const ouvinte = (e: Event) => {
      if ((e as CustomEvent<string>).detail === nome) acao();
    };
    window.addEventListener(EVENTO_ATALHO, ouvinte);
    return () => window.removeEventListener(EVENTO_ATALHO, ouvinte);
  }, [nome, acao]);
};

const crescer = (el: HTMLTextAreaElement): void => {
  el.style.height = "auto";
  el.style.height = `${el.scrollHeight}px`;
};

function notaRica(texto: string): ReactNode[] {
  return texto.split(PADRAO_RICO).map((parte, i) =>
    i % 2 === 0 ? parte : parte.startsWith("#") ? (
      <span key={i} className="tag">
        {parte}
      </span>
    ) : (
      <a key={i} href={parte} target="_blank" rel="noopener noreferrer">
        {parte}
      </a>
    ),
  );
}

interface CampoTextoProps {
  className: string;
  rotulo: string;
  valor: string;
  multiline: boolean;
  placeholder?: string;
  aoFechar: (valor: string, aplicar: boolean) => void;
}

function CampoTexto({ className, rotulo, valor, multiline, placeholder, aoFechar }: CampoTextoProps) {
  const [texto, setTexto] = useState(valor);
  const ref = useRef<HTMLTextAreaElement>(null);
  const fechado = useRef(false);

  useLayoutEffect(() => {
    const el = ref.current;
    if (el === null) return;
    crescer(el);
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
  }, []);

  const fechar = (aplicar: boolean, porBlur: boolean) => {
    if (fechado.current) return;
    fechado.current = true;
    if (!porBlur) ref.current?.blur();
    aoFechar(texto.trim(), aplicar);
  };

  return (
    <textarea
      ref={ref}
      className={className}
      rows={1}
      aria-label={rotulo}
      placeholder={placeholder}
      value={texto}
      spellCheck={false}
      onChange={(e) => setTexto(e.target.value)}
      onBlur={() => fechar(true, true)}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Escape") {
          e.preventDefault();
          fechar(false, false);
        } else if (e.key === "Enter" && (!multiline || e.metaKey || e.ctrlKey)) {
          e.preventDefault();
          fechar(true, false);
        }
      }}
    />
  );
}

function Titulo({ t, aoSalvar }: { t: Tarefa; aoSalvar: (titulo: string) => void }) {
  const [editando, setEditando] = useState(false);
  useAtalho("titulo", () => setEditando(true));
  if (editando) {
    return (
      <CampoTexto
        className="foco-titulo-input"
        rotulo="Título da tarefa"
        valor={t.title}
        multiline={false}
        aoFechar={(valor, aplicar) => {
          setEditando(false);
          if (aplicar && valor !== "" && valor !== t.title) aoSalvar(valor);
        }}
      />
    );
  }
  return (
    <h2 className="foco-titulo" data-renomear title="Clique para renomear" onClick={() => setEditando(true)}>
      {t.title}
    </h2>
  );
}

function Nota({ t, aoSalvar }: { t: Tarefa; aoSalvar: (nota: string) => void }) {
  const [editando, setEditando] = useState(false);
  useAtalho("nota", () => setEditando(true));
  if (editando) {
    return (
      <div className="nota-caixa editando">
        <CampoTexto
          className="nota-campo"
          rotulo="Nota da tarefa"
          valor={t.notes}
          multiline
          placeholder="escreva a nota"
          aoFechar={(valor, aplicar) => {
            setEditando(false);
            if (aplicar && valor !== t.notes) aoSalvar(valor);
          }}
        />
      </div>
    );
  }
  return (
    <div
      className={`nota-caixa${t.notes === "" ? " vazia" : ""}`}
      data-nota
      onClick={(e) => {
        if ((e.target as HTMLElement).closest("a") === null) setEditando(true);
      }}
    >
      {t.notes === "" ? "+ adicionar nota" : notaRica(t.notes)}
    </div>
  );
}

function Quando({ t, v, dia, offset, aoMudar }: { t: Tarefa; v: TarefaVista; dia: Dia; offset: number; aoMudar: (a: Alteracao) => void }) {
  const [texto, setTexto] = useState("");
  const entrada = useRef<HTMLInputElement>(null);
  const due = msDe(t.due_at);
  const deslocamento = due === null ? null : Math.round((inicioDoDiaLocal(due, offset) - dia.inicio) / MS_DIA);
  const comHora = due !== null && temHora(due, offset);

  useAtalho("quando", () => entrada.current?.focus());

  const diaAlvo = (n: number): number => {
    const alvo = somaDias(dia.inicio, n, offset);
    if (!comHora || due === null) return alvo;
    const p = partesLocais(due, offset);
    const a = partesLocais(alvo, offset);
    return localParaMs({ ano: a.ano, mes: a.mes, dia: a.dia, hora: p.hora, minuto: p.minuto }, offset);
  };

  const aplicar = (ms: number | null): void => {
    aoMudar({ patch: { due_at: ms === null ? null : paraIso(ms), ...(ms === null ? {} : { pinned: false }) }, rotulo: ms === null ? "sem data" : rotuloData(ms, dia) });
  };

      const leitura = lerQuando(texto, Date.now(), offset);
  const lido = typeof leitura === "number" ? leitura : null;
  const classeLeitura = leitura === null ? "" : lido === null ? " erro" : " ok";
  const rotuloLeitura = leitura === null ? vencimento(v) : lido === null ? "não entendi" : rotuloData(lido, dia);

  const chip = (dias: number | "" | "semhora", rotulo: string, ativa: boolean) => (
    <button
      key={rotulo}
      type="button"
      className={`chip${ativa ? " is-on" : ""}`}
      data-quando={t.id}
      data-dias={dias}
      onClick={() => (dias === "" ? aplicar(null) : dias === "semhora" ? aplicar(inicioDoDiaLocal(due ?? dia.inicio, offset)) : aplicar(diaAlvo(dias)))}
    >
      {rotulo}
    </button>
  );

  return (
    <>
      <div className="chips">
        {chip(0, "hoje", deslocamento === 0)}
        {chip(1, "amanhã", deslocamento === 1)}
        {chip(7, "+7 dias", deslocamento === 7)}
        {chip("", "sem data", due === null)}
        {comHora && chip("semhora", "sem hora", false)}
      </div>
      <label className="quando-campo">
        <span className="prefixo">&gt;</span>
        <input
          ref={entrada}
          type="text"
          spellCheck={false}
          autoComplete="off"
          aria-label="Quando"
          placeholder={due === null ? "ex.: sexta 15h" : ""}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setTexto("");
              e.currentTarget.blur();
            } else if (e.key === "Enter" && lido !== null) {
              e.preventDefault();
              aplicar(lido);
              setTexto("");
            }
          }}
        />
        <span className={`leitura${classeLeitura}`}>{rotuloLeitura}</span>
      </label>
    </>
  );
}

export function Painel({ foco, ficha, indice, areas, projetos, dia, offset, ocupado, salvo, nomeDaArea, nomeDoProjeto, aoConcluir, aoReabrir, aoAdiar, aoAlterar, aoDuplicar, aoExcluir }: PainelProps) {
  const olho = useRef<HTMLParagraphElement>(null);
  const chave = chaveDe(foco, ficha);
  const [mostrado, setMostrado] = useState<{ chave: string; vista: TarefaVista | null; ficha: boolean; saindo: boolean }>({ chave, vista: foco, ficha, saindo: false });
  const [avisoSalvo, setAvisoSalvo] = useState(false);

  useLayoutEffect(() => {
    if (chave === mostrado.chave || mostrado.saindo) return;
    if (mostrado.chave === "" || REDUZ) {
      setMostrado({ chave, vista: foco, ficha, saindo: false });
      return;
    }
    setMostrado({ ...mostrado, saindo: true });
    window.setTimeout(() => setMostrado({ chave: chaveDe(foco, ficha), vista: foco, ficha, saindo: false }), 160);
  }, [chave, foco, ficha, mostrado]);

  useEffect(() => {
    if (salvo === null) return;
    setAvisoSalvo(true);
    const prazo = window.setTimeout(() => setAvisoSalvo(false), 1400);
    return () => window.clearTimeout(prazo);
  }, [salvo]);

  const saindo = mostrado.saindo;
  const v = saindo ? mostrado.vista : foco;
  const emFicha = saindo ? mostrado.ficha : ficha;
  const chaveMostrada = saindo ? mostrado.chave : chave;
  const textoDoOlho =
    v === null
      ? ""
      : [
          v.feita ? "concluída" : "",
          v.inbox ? "inbox" : "",
          v.area !== null && !v.inbox ? nomeDaArea(v.area) : "",
          vencimento(v),
          v.tarefa.recurrence !== null ? "repete" : "",
          v.projeto !== null ? nomeDoProjeto(v.projeto) : "",
        ]
          .filter(Boolean)
          .join(" · ");
  useEmbaralhar(olho, textoDoOlho, 380, true);

  const mudar = (a: Alteracao) => {
    if (v === null) return;
    aoAlterar(v.tarefa.id, a.patch, a.rotulo);
  };

  return (
    <aside className="painel">
      <section className="foco-painel" data-anim style={anim(3, { "--dx": "14px", "--dy": "0" })}>
        <p className="rotulo-painel">
          <span>foco</span>
          <span className="salvo" hidden={!avisoSalvo}>
            ✓ salvo
          </span>
          <span>{v === null ? "--" : curto(v.tarefa.id)}</span>
        </p>
        <div className={`foco-corpo${saindo ? " saindo" : ""}`} inert={saindo}>
          <div key={chaveMostrada} className="foco-conteudo">
            {v === null ? (
              <>
                <p className="foco-olho">foco</p>
                <h2 className="foco-titulo">Nada em foco.</h2>
                <p className="foco-nota">Clique numa tarefa da lista ou use ↑ ↓. Só de passar o mouse, a tarefa já aparece aqui.</p>
              </>
            ) : (
              <>
                <b className="marcao">{indice === null || saindo ? "--" : dois(indice)}</b>
                <p className="foco-olho" ref={olho} />
                <i className="foco-linha" />
                {emFicha ? <Titulo t={v.tarefa} aoSalvar={(titulo) => mudar({ patch: { title: titulo }, rotulo: "título" })} /> : <h2 className="foco-titulo">{v.titulo}</h2>}
                {!emFicha && v.tarefa.notes !== "" && <p className="foco-nota">{v.tarefa.notes}</p>}
                {emFicha && (
                  <div className="ficha-foco">
                    <h3 className="secao-painel">
                      <span className="cerq">##</span>nota<i className="pontos-linha" />
                      <kbd className="dica">e</kbd>
                    </h3>
                    <Nota t={v.tarefa} aoSalvar={(nota) => mudar({ patch: { notes: nota }, rotulo: "nota" })} />
                    <div className="campo-linha">
                      <span className="campo-nome">
                        quando
                        <kbd className="dica">d</kbd>
                      </span>
                      <Quando t={v.tarefa} v={v} dia={dia} offset={offset} aoMudar={mudar} />
                    </div>
                    <div className="campo-linha">
                      <span className="campo-nome">onde</span>
                      <div className="chips">
                        {areas
                          .toSorted((a, b) => a.sort - b.sort || a.name.localeCompare(b.name))
                          .map((a) => (
                            <button
                              key={a.id}
                              type="button"
                              className={`chip${v.areaPropria && v.tarefa.area_id === a.id ? " is-on" : ""}`}
                              data-onde={v.tarefa.id}
                              data-destino={a.id}
                              onClick={() => mudar({ patch: { area_id: a.id, project_id: null, inbox: false }, rotulo: `movida para ${a.name}` })}
                            >
                              {codigoAreaLocal(a.name)}
                            </button>
                          ))}
                        {projetos
                          .filter((p) => !p.archived)
                          .toSorted((a, b) => a.name.localeCompare(b.name))
                          .map((p) => (
                            <button
                              key={p.id}
                              type="button"
                              className={`chip${v.projeto === p.id ? " is-on" : ""}`}
                              data-onde={v.tarefa.id}
                              data-destino={p.id}
                              onClick={() => mudar({ patch: { area_id: null, project_id: p.id, inbox: false }, rotulo: `movida para ${p.name}` })}
                            >
                              {p.name}
                            </button>
                          ))}
                        <button
                          type="button"
                          className={`chip${v.inbox ? " is-on" : ""}`}
                          data-onde={v.tarefa.id}
                          data-destino="inbox"
                          onClick={() => mudar({ patch: { area_id: null, project_id: null, inbox: true }, rotulo: "movida para inbox" })}
                        >
                          inbox
                        </button>
                      </div>
                    </div>
                    <div className="campo-linha">
                      <span className="campo-nome">repete</span>
                      <div className="chips">
                        {REPETICOES.map(([valor, rotulo]) => {
                          const atual = lerRecorrenciaLocal(v.tarefa);
                          return (
                            <button
                              key={rotulo}
                              type="button"
                              className={`chip${atual === valor ? " is-on" : ""}`}
                              data-repete={v.tarefa.id}
                              data-valor={valor}
                              onClick={() => mudar({ patch: { recurrence: regraRecorrencia(valor, v.tarefa, dia, offset) }, rotulo: valor === "" ? "não repete" : `repete ${rotulo}` })}
                            >
                              {rotulo}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div className="campo-linha">
                      <span className="campo-nome">hoje</span>
                      <div className="chips">
                        <button
                          type="button"
                          className={`chip${v.tarefa.pinned ? " is-on" : ""}`}
                          data-fixar={v.tarefa.id}
                          onClick={() => mudar({ patch: { pinned: !v.tarefa.pinned }, rotulo: v.tarefa.pinned ? "saiu do hoje" : "fixada no hoje" })}
                        >
                          fixar no hoje
                        </button>
                      </div>
                    </div>
                  </div>
                )}
                <div className="foco-acoes">
                  {v.feita ? (
                    <button type="button" className="btn" disabled={ocupado} onClick={() => aoReabrir(v.tarefa.id)}>
                      <svg>
                        <use href="#i-voltar" />
                      </svg>
                      reabrir
                    </button>
                  ) : (
                    <>
                      <button type="button" className="btn principal" disabled={ocupado} onClick={() => aoConcluir(v.tarefa.id)}>
                        <svg>
                          <use href="#i-check" />
                        </svg>
                        concluir
                      </button>
                      {!v.inbox && (
                        <button type="button" className="btn" disabled={ocupado} onClick={() => aoAdiar(v.tarefa.id)}>
                          adiar → amanhã
                        </button>
                      )}
                    </>
                  )}
                </div>
                {emFicha ? (
                  <div className="ficha-pe">
                    <span>{`criada ${dataCriacao(v.tarefa, offset)}`}</span>
                    <span>
                      <button type="button" data-duplicar={v.tarefa.id} onClick={() => aoDuplicar(v.tarefa.id)}>
                        duplicar
                      </button>
                      <button type="button" className="excluir" data-excluir={v.tarefa.id} onClick={() => aoExcluir(v.tarefa.id)}>
                        excluir
                      </button>
                    </span>
                  </div>
                ) : (
                  <p className="foco-dica">clique na tarefa para editar</p>
                )}
              </>
            )}
          </div>
        </div>
      </section>
    </aside>
  );
}

const codigoAreaLocal = (nome: string): string =>
  nome
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .slice(0, 2)
    .toUpperCase();

const lerRecorrenciaLocal = (t: Tarefa): string => {
  if (t.recurrence === null) return "";
  if (t.recurrence === "daily") return "daily";
  return t.recurrence.startsWith("weekly:") ? "semanal" : "mensal";
};

const regraRecorrencia = (valor: string, t: Tarefa, dia: Dia, offset: number): Tarefa["recurrence"] => {
  if (valor === "") return null;
  if (valor === "daily") return "daily";
  const base = msDe(t.due_at) ?? dia.inicio;
  const p = partesLocais(base, offset);
  return valor === "semanal" ? `weekly:${DIAS_INGLES[p.diaSemana] ?? "MON"}` : `monthly:${p.dia}`;
};

const dataCriacao = (t: Tarefa, offset: number): string => {
  const p = partesLocais(msDe(t.created_at) ?? 0, offset);
  return `${dois(p.dia)}/${dois(p.mes)}`;
};
