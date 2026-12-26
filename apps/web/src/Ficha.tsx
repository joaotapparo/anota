import { doIso, inicioDoDiaLocal, localParaMs, MS_DIA, paraIso, partesLocais, somaDias, somaMeses, type Area, type DetalhePut, type Projeto, type Tarefa, type TarefaPatch } from "@anota/shared";
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { useEmbaralhar } from "./efeitos";
import { rotuloDoDia } from "./dinheiroVista";
import { Marca, Rola } from "./pecas";
import { dois, hhmm, MESES, rotuloData, temHora, vencimento, type Dia, type TarefaVista } from "./vista";

interface FichaProps {
  v: TarefaVista;
  areas: Area[];
  projetos: Projeto[];
  dia: Dia;
  hoje: string;
  offset: number;
  ocupado: boolean;
  nomeDaArea: (id: string) => string;
  nomeDoProjeto: (id: string) => string;
  detalhe: DetalhePut;
  aoFechar: () => void;
  aoAlternar: () => void;
  aoAdiar: () => void;
  aoDetalhar: (campos: Partial<DetalhePut>) => void;
  aoAlterar: (patch: TarefaPatch, rotulo: string) => void;
  aoDuplicar: () => void;
  aoExcluir: () => void;
}

const EVENTO_ATALHO = "anota-editar";
const DIAS_INGLES = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
const REPETICOES = [
  ["", "não"],
  ["daily", "diária"],
  ["semanal", "semanal"],
  ["mensal", "mensal"],
] as const;
const DIAS_CURTOS = ["seg", "ter", "qua", "qui", "sex", "sáb", "dom"];
const PADRAO_RICO = /(https?:\/\/[^\s<]+|#[\p{L}\d_-]+)/gu;

type Alteracao = { patch: TarefaPatch; rotulo: string };

const msDe = (iso: string | null): number | null => (iso === null ? null : doIso(iso));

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
        className="ficha-titulo campo29"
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
    <h3 className="ficha-titulo" data-renomear title="Clique para renomear" onClick={() => setEditando(true)}>
      {t.title}
    </h3>
  );
}

function Nota({ t, aoSalvar }: { t: Tarefa; aoSalvar: (nota: string) => void }) {
  const [editando, setEditando] = useState(false);
  useAtalho("nota", () => setEditando(true));
  if (editando) {
    return (
      <div className="nota-caixa editando">
        <CampoTexto
          className="ficha-nota campo29"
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
      className={`ficha-nota nota-caixa${t.notes === "" ? " vazia" : ""}`}
      data-nota
      onClick={(e) => {
        if ((e.target as HTMLElement).closest("a") === null) setEditando(true);
      }}
    >
      {t.notes === "" ? "escreva uma nota…" : notaRica(t.notes)}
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
}

function Calendario({ due, mes, dia, offset, aoMes, aoDia }: CalendarioProps) {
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
    <div className="cal29 calendario" ref={raiz}>
      <div className="cal29-t cal-topo">
        <button type="button" aria-label="Mês anterior" onClick={() => aoMes(somaMeses(mes, -1, 1, offset))}>
          ←
        </button>
        <b className="mono">
          {MESES[p.mes - 1]} {p.ano}
        </b>
        <button type="button" aria-label="Próximo mês" onClick={() => aoMes(somaMeses(mes, 1, 1, offset))}>
          →
        </button>
      </div>
      <div className="cal29-d cal-dias">
        {DIAS_CURTOS.map((d) => (
          <span key={d} className="mono">
            {d[0]}
          </span>
        ))}
        {Array.from({ length: (p.diaSemana + 6) % 7 }, (_, i) => (
          <i key={`vazio-${i}`} />
        ))}
        {dias.map((ms, i) => (
          <button key={ms} type="button" className={`${ms === dia.inicio ? "hoje" : ""} ${ms === escolhido ? "on" : ""}`.trim()} aria-label={dataCheia(ms, offset)} aria-pressed={ms === escolhido} onClick={() => aoDia(ms)}>
            {i + 1}
          </button>
        ))}
      </div>
    </div>
  );
}

function Quando({ t, dia, hoje, offset, aoMudar }: { t: Tarefa; dia: Dia; hoje: string; offset: number; aoMudar: (a: Alteracao) => void }) {
  const [aberto, setAberto] = useState(false);
  const [mes, setMes] = useState(0);
  const raiz = useRef<HTMLDivElement>(null);
  const botao = useRef<HTMLButtonElement>(null);
  const due = msDe(t.due_at);
  const deslocamento = due === null ? null : Math.round((inicioDoDiaLocal(due, offset) - dia.inicio) / MS_DIA);
  const comHora = due !== null && temHora(due, offset);

  const abrir = () => {
    flushSync(() => {
      setMes(inicioDoDiaLocal(due ?? dia.inicio, offset));
      setAberto(true);
    });
    botao.current?.focus();
  };

  useAtalho("quando", abrir);

  useLayoutEffect(() => {
    if (!aberto) return;
    const fora = (e: PointerEvent) => {
      if (!raiz.current?.contains(e.target as Node | null)) setAberto(false);
    };
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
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
      className={ativa ? "on" : ""}
      aria-pressed={ativa}
      data-quando={t.id}
      data-dias={dias}
      onClick={() => (dias === "" ? aplicar(null) : dias === "semhora" ? aplicar(inicioDoDiaLocal(due ?? dia.inicio, offset)) : aplicar(diaAlvo(dias)))}
    >
      {rotulo}
    </button>
  );

  const outro = deslocamento !== null && ![0, 1, 7].includes(deslocamento);
  const p = due === null ? null : partesLocais(due, offset);

  return (
    <div className="ficha13-chips" ref={raiz}>
      {chip(0, "hoje", deslocamento === 0)}
      {chip(1, "amanhã", deslocamento === 1)}
      {chip(7, "+7 dias", deslocamento === 7)}
      {chip("", "sem data", due === null)}
      <button ref={botao} type="button" className={`quando-campo${outro ? " on" : ""}`} aria-label="Quando" aria-expanded={aberto} onClick={() => (aberto ? setAberto(false) : abrir())}>
        <span className="quando-valor">{outro && p !== null ? rotuloDoDia(`${p.ano}-${dois(p.mes)}-${dois(p.dia)}`, hoje) : "outro dia"}</span>
      </button>
      <Hora valor={comHora && due !== null ? hhmm(due, offset) : ""} aoMudar={escolherHora} />
      {comHora && chip("semhora", "sem hora", false)}
      {aberto && <Calendario due={due} mes={mes} dia={dia} offset={offset} aoMes={setMes} aoDia={escolherDia} />}
    </div>
  );
}

function Hora({ valor, aoMudar }: { valor: string; aoMudar: (hora: string) => void }) {
  const [texto, setTexto] = useState(valor);
  useEffect(() => setTexto(valor), [valor]);
  const confirmar = () => {
    if (texto !== valor) aoMudar(texto);
  };
  return <input type="time" aria-label="Hora" value={texto} onChange={(e) => setTexto(e.target.value)} onBlur={confirmar} onKeyDown={(e) => e.key === "Enter" && confirmar()} />;
}

const porNome = <T extends { name: string }>(a: T, b: T): number => a.name.localeCompare(b.name);

export function Ficha({ v, areas, projetos, dia, hoje, offset, ocupado, nomeDaArea, nomeDoProjeto, detalhe, aoFechar, aoAlternar, aoAdiar, aoDetalhar, aoAlterar, aoDuplicar, aoExcluir }: FichaProps) {
  const estado = useRef<HTMLElement>(null);
  const [entrou, setEntrou] = useState(false);
  const t = v.tarefa;
  useEmbaralhar(estado, v.feita ? "concluída" : "aberta", 380, true);
  useEffect(() => {
    const quadro = requestAnimationFrame(() => setEntrou(true));
    return () => cancelAnimationFrame(quadro);
  }, []);
  const mudar = (a: Alteracao) => aoAlterar(a.patch, a.rotulo);
  const destino = (id: string, nome: string, ligado: boolean, patch: TarefaPatch) => (
    <button key={id} type="button" className={ligado ? "on" : ""} aria-pressed={ligado} data-onde={t.id} data-destino={id} onClick={() => mudar({ patch, rotulo: `movida para ${nome}` })}>
      {nome.toLowerCase()}
    </button>
  );
  const lugar = [v.area === null ? "sem área" : nomeDaArea(v.area).toLowerCase(), v.projeto === null ? "" : nomeDoProjeto(v.projeto).toLowerCase(), vencimento(v)].filter(Boolean).join(" · ");
  return (
    <aside className={`ficha console aberta${entrou ? " entrou" : ""}`} aria-label="tarefa">
      <div className="faixa">
        <span>
          tarefa · <b ref={estado} />
        </span>
        <button type="button" className="fechar" aria-label="fechar" onClick={aoFechar}>
          ×
        </button>
      </div>
      <span className="ficha-area mono">
        <i />
        <span className="foco-olho">{lugar}</span>
      </span>
      <Titulo t={t} aoSalvar={(titulo) => mudar({ patch: { title: titulo }, rotulo: "título" })} />
      <Nota t={t} aoSalvar={(nota) => mudar({ patch: { notes: nota }, rotulo: "nota" })} />
      {detalhe.postponed >= 3 && !v.feita && (
        <p className="f-aviso">
          <b>adiada {detalhe.postponed} vezes.</b> quebre em passos, marque uma hora ou desista dela.
        </p>
      )}
      <div className="f18 ficha-foco">
        <span className="mono">quando</span>
        <Quando t={t} dia={dia} hoje={hoje} offset={offset} aoMudar={mudar} />
        <span className="mono">onde</span>
        <div className="ficha13-chips">
          {areas.toSorted((a, b) => a.sort - b.sort || porNome(a, b)).map((a) => destino(a.id, a.name, v.areaPropria && t.area_id === a.id, { area_id: a.id, project_id: null, inbox: false }))}
          {projetos
            .filter((p) => !p.archived)
            .toSorted(porNome)
            .map((p) => destino(p.id, p.name, v.projeto === p.id, { area_id: null, project_id: p.id, inbox: false }))}
          {destino("inbox", "sem área", v.projeto === null && t.area_id === null, { area_id: null, project_id: null, inbox: true })}
        </div>
        <span className="mono">repete</span>
        <div className="ficha13-chips">
          {REPETICOES.map(([valor, rotulo]) => {
            const ligado = lerRecorrencia(t) === valor;
            return (
              <button key={rotulo} type="button" className={ligado ? "on" : ""} aria-pressed={ligado} data-repete={t.id} data-valor={valor} onClick={() => mudar({ patch: { recurrence: regraRecorrencia(valor, t, dia, offset) }, rotulo: valor === "" ? "não repete" : `repete ${rotulo}` })}>
                {rotulo}
              </button>
            );
          })}
        </div>
        <span className="mono">hoje</span>
        <div className="ficha13-chips">
          <button type="button" className={t.pinned ? "on" : ""} aria-pressed={t.pinned} data-fixar={t.id} onClick={() => mudar({ patch: { pinned: !t.pinned }, rotulo: t.pinned ? "saiu do hoje" : "fixada no hoje" })}>
            fixar no hoje
          </button>
          {!v.feita && (
            <button type="button" disabled={ocupado} onClick={aoAdiar}>
              adiar → amanhã
            </button>
          )}
        </div>
        <CamposDoPlano d={detalhe} aoMudar={aoDetalhar} />
      </div>
      <div className="ficha-pe">
        <button type="button" className="pilula" disabled={ocupado} onClick={aoAlternar}>
          <span className="pilula-ic">{v.feita ? "↺" : "✓"}</span>
          <Rola>{v.feita ? "Reabrir" : "Concluir"}</Rola>
          <span className="mono pilula-hora">x</span>
        </button>
        <button type="button" className="circulo" data-duplicar={t.id} aria-label="duplicar" title="duplicar" onClick={aoDuplicar}>
          <span>⧉</span>
        </button>
        <button type="button" className="circulo" data-excluir={t.id} aria-label="excluir" title="excluir (⌫)" onClick={aoExcluir}>
          <span>⌫</span>
        </button>
      </div>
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
        <Fragment key={nome}>
          <span className="mono">{nome}</span>
          <div className="ficha13-chips">
            {opcoes.map(([valor, rotulo]) => {
              const ligado = d[campo] === valor;
              return (
                <button key={rotulo} type="button" className={ligado ? "on" : ""} aria-pressed={ligado} data-plano-campo={campo} onClick={() => aoMudar({ [campo]: ligado && campo !== "kind" ? null : valor })}>
                  {rotulo}
                </button>
              );
            })}
          </div>
        </Fragment>
      ))}
      {(d.steps.length > 0 || d.next_step !== "") && (
        <>
          <span className="mono">passos</span>
          <div className="f-passos">
            {d.next_step !== "" && <p>{d.next_step}</p>}
            {d.steps.map((s, i) => (
              <p key={`${i}-${s.title}`} className={i < d.step ? "feita" : ""}>
                <span className="check">
                  <Marca />
                </span>
                <span className="titulo">{s.title}</span>
                <span className="mono">{`${s.minutes} min`}</span>
              </p>
            ))}
          </div>
        </>
      )}
    </>
  );
}

const lerRecorrencia = (t: Tarefa): string => {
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
