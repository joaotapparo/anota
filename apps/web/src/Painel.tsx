import { doIso, inicioDoDiaLocal, localParaMs, MS_DIA, paraIso, partesLocais, somaDias, somaMeses, type Area, type DetalhePut, type Projeto, type Tarefa, type TarefaPatch } from "@anota/shared";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { anim, curto } from "./comum";
import { REDUZ, useEmbaralhar } from "./efeitos";
import { dois, hhmm, rotuloData, temHora, vencimento, type Dia, type TarefaVista } from "./vista";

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
  detalhe: (t: Tarefa) => DetalhePut;
  aoDetalhar: (t: Tarefa, campos: Partial<DetalhePut>) => void;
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
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const DIAS_CURTOS = ["seg", "ter", "qua", "qui", "sex", "sáb", "dom"];
const PADRAO_RICO = /(https?:\/\/[^\s<]+|#[\p{L}\d_-]+)/gu;

type Alteracao = { patch: TarefaPatch; rotulo: string };

const msDe = (iso: string | null): number | null => (iso === null ? null : doIso(iso));

const chaveDe = (v: TarefaVista | null, ficha: boolean): string => (v === null ? "" : `${v.tarefa.id}|${v.feita}|${ficha}`);

export const useAtalho = (nome: string, acao: () => void): void => {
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

export function CampoTexto({ className, rotulo, valor, multiline, placeholder, aoFechar }: CampoTextoProps) {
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

function dataCheia(ms: number, offset: number): string {
  const p = partesLocais(ms, offset);
  return `${dois(p.dia)}/${dois(p.mes)}/${p.ano}`;
}

interface CalendarioProps {
  due: number | null;
  mes: number;
  dia: Dia;
  offset: number;
  aoMes: (ms: number) => void;
  aoDia: (ms: number) => void;
  aoHora: (hora: string) => void;
}

function Calendario({ due, mes, dia, offset, aoMes, aoDia, aoHora }: CalendarioProps) {
  const p = partesLocais(mes, offset);
  const inicio = localParaMs({ ano: p.ano, mes: p.mes, dia: 1 }, offset);
  const total = Math.round((somaMeses(inicio, 1, 1, offset) - inicio) / MS_DIA);
  const dias = Array.from({ length: total }, (_, i) => somaDias(inicio, i, offset));
  const escolhido = due === null ? null : inicioDoDiaLocal(due, offset);
  const raiz = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    raiz.current?.scrollIntoView({ block: "nearest" });
  }, []);
  return (
    <div className="calendario" ref={raiz}>
      <div className="cal-topo">
        <button type="button" aria-label="Mês anterior" onClick={() => aoMes(somaMeses(mes, -1, 1, offset))}>
          ‹
        </button>
        <b>
          {MESES[p.mes - 1]} {p.ano}
        </b>
        <button type="button" aria-label="Próximo mês" onClick={() => aoMes(somaMeses(mes, 1, 1, offset))}>
          ›
        </button>
      </div>
      <div className="cal-semana">
        {DIAS_CURTOS.map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>
      <div className="cal-dias">
        {Array.from({ length: (p.diaSemana + 6) % 7 }, (_, i) => (
          <i key={`vazio-${i}`} />
        ))}
        {dias.map((ms, i) => (
          <button
            key={ms}
            type="button"
            className={`${ms === dia.inicio ? "is-hoje" : ""} ${ms === escolhido ? "is-on" : ""}`}
            aria-label={dataCheia(ms, offset)}
            aria-pressed={ms === escolhido}
            onClick={() => aoDia(ms)}
          >
            {i + 1}
          </button>
        ))}
      </div>
      <label className="cal-hora">
        hora
        <input type="time" aria-label="Hora" value={due !== null && temHora(due, offset) ? hhmm(due, offset) : ""} onChange={(e) => aoHora(e.target.value)} />
      </label>
    </div>
  );
}

function Quando({ t, v, dia, offset, aoMudar }: { t: Tarefa; v: TarefaVista; dia: Dia; offset: number; aoMudar: (a: Alteracao) => void }) {
  const [aberto, setAberto] = useState(false);
  const [mes, setMes] = useState(0);
  const raiz = useRef<HTMLDivElement>(null);
  const botao = useRef<HTMLButtonElement>(null);
  const due = msDe(t.due_at);
  const deslocamento = due === null ? null : Math.round((inicioDoDiaLocal(due, offset) - dia.inicio) / MS_DIA);
  const comHora = due !== null && temHora(due, offset);

  const abrir = () => {
    setMes(inicioDoDiaLocal(due ?? dia.inicio, offset));
    setAberto(true);
    botao.current?.focus();
  };

  useAtalho("quando", abrir);

  useEffect(() => {
    if (!aberto) return;
    const fora = (e: PointerEvent) => {
      if (!raiz.current?.contains(e.target as Node | null)) setAberto(false);
    };
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setAberto(false);
      botao.current?.focus();
    };
    document.addEventListener("pointerdown", fora);
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("pointerdown", fora);
      document.removeEventListener("keydown", tecla);
    };
  }, [aberto]);

  const diaAlvo = (n: number): number => {
    const alvo = somaDias(dia.inicio, n, offset);
    if (!comHora || due === null) return alvo;
    const q = partesLocais(due, offset);
    const a = partesLocais(alvo, offset);
    return localParaMs({ ano: a.ano, mes: a.mes, dia: a.dia, hora: q.hora, minuto: q.minuto }, offset);
  };

  const aplicar = (ms: number | null): void => {
    aoMudar({ patch: { due_at: ms === null ? null : paraIso(ms), ...(ms === null ? {} : { pinned: false }) }, rotulo: ms === null ? "sem data" : rotuloData(ms, dia) });
  };

  const escolherDia = (ms: number): void => {
    const q = comHora && due !== null ? partesLocais(due, offset) : null;
    const local = partesLocais(ms, offset);
    aplicar(q === null ? ms : localParaMs({ ano: local.ano, mes: local.mes, dia: local.dia, hora: q.hora, minuto: q.minuto }, offset));
    setAberto(false);
    botao.current?.focus();
  };

  const escolherHora = (hora: string): void => {
    const base = inicioDoDiaLocal(due ?? dia.inicio, offset);
    const local = partesLocais(base, offset);
    if (hora === "") {
      aplicar(base);
      return;
    }
    const [h, m] = hora.split(":").map(Number);
    aplicar(localParaMs({ ano: local.ano, mes: local.mes, dia: local.dia, hora: h ?? 0, minuto: m ?? 0 }, offset));
  };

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
      <div className="quando-caixa" ref={raiz}>
        <button ref={botao} type="button" className={`quando-campo${aberto ? " aberto" : ""}`} aria-label="Quando" aria-expanded={aberto} onClick={() => (aberto ? setAberto(false) : abrir())}>
          <svg viewBox="0 0 12 12" aria-hidden>
            <path d="M1.5 2.5h9v8h-9zM1.5 5h9M4 1v3M8 1v3" />
          </svg>
          <span className={`quando-valor${due === null ? " vazio" : ""}`}>{due === null ? "escolher data" : dataCheia(due, offset)}</span>
          <span className="leitura">{vencimento(v)}</span>
        </button>
        {aberto && <Calendario due={due} mes={mes} dia={dia} offset={offset} aoMes={setMes} aoDia={escolherDia} aoHora={escolherHora} />}
      </div>
    </>
  );
}

export function Painel({ foco, ficha, indice, areas, projetos, dia, offset, ocupado, salvo, nomeDaArea, nomeDoProjeto, detalhe, aoDetalhar, aoConcluir, aoReabrir, aoAdiar, aoAlterar, aoDuplicar, aoExcluir }: PainelProps) {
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
                    <CamposDoPlano d={detalhe(v.tarefa)} aoMudar={(campos) => aoDetalhar(v.tarefa, campos)} />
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

const OPCOES_DO_PLANO = [
  { nome: "leva", campo: "minutes", opcoes: [[5, "5 min"], [10, "10 min"], [25, "25 min"], [45, "45 min"]] },
  { nome: "lugar", campo: "place", opcoes: [["work", "trabalho"], ["home", "casa"], ["any", "qualquer"]] },
  { nome: "tipo", campo: "kind", opcoes: [["do", "fazer"], ["session", "sessão"], ["decide", "decidir"]] },
] as const;

function CamposDoPlano({ d, aoMudar }: { d: DetalhePut; aoMudar: (campos: Partial<DetalhePut>) => void }) {
  return (
    <>
      {OPCOES_DO_PLANO.map(({ nome, campo, opcoes }) => (
        <div key={nome} className="campo-linha">
          <span className="campo-nome">{nome}</span>
          <div className="chips">
            {opcoes.map(([valor, rotulo]) => {
              const ligado = d[campo] === valor;
              return (
                <button key={rotulo} type="button" className={`chip${ligado ? " is-on" : ""}`} aria-pressed={ligado} data-plano-campo={campo} onClick={() => aoMudar({ [campo]: ligado && campo !== "kind" ? null : valor })}>
                  {rotulo}
                </button>
              );
            })}
          </div>
        </div>
      ))}
      {d.steps.length > 0 && (
        <div className="campo-linha">
          <span className="campo-nome">passos</span>
          <p className="mono plano15-passos">{d.steps.map((s) => `${s.title.toLowerCase()} ${s.minutes} min`).join(" → ")}</p>
        </div>
      )}
    </>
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
