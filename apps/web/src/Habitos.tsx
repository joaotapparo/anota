import type { QueryClient } from "@tanstack/react-query";
import { cabeNoDia, partesLocais, somarDias, uuidv7, DIAS_CURTOS, type Area, type Habito, type HabitoCheck, type HabitoPatch } from "@anota/shared";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { api } from "./api";
import { pixels } from "./camadas";
import { Relogio } from "./Cabeca";
import { anim, type Estagio } from "./comum";
import { aplicarHabito, aplicarCheck, refrescar } from "./estado";
import { aplicarFlip, embaralhar, esperar, fotografar, REDUZ, useDigitar, useEmbaralhar } from "./efeitos";
import { CampoTexto, useAtalho } from "./Painel";
import { Status } from "./Status";
import { codigoArea, dataCurta, dois, saudacao } from "./vista";
import { frequenciaDoDia, gruposDeHabitos, numeroDoIntervalo, semanaDeHabitos, tituloDeCaptura, tituloDeHabitos, vistaDeHabito, vistasDeHabitos, type HabitoVista } from "./habitosVista";

export interface AcoesDoModulo {
  existe: (id: string) => boolean;
  alternar: (id: string) => void;
  excluir: (id: string) => void;
  capturar: (texto: string) => Promise<boolean>;
}

interface ModuloHabitosProps {
  token: string;
  client: QueryClient;
  areas: Area[];
  habitos: Habito[];
  checks: HabitoCheck[];
  hoje: string;
  agora: number;
  offset: number;
  sel: string | null;
  foco: string | null;
  acoes: RefObject<AcoesDoModulo | null>;
  executar: (operacao: () => Promise<void>) => Promise<boolean>;
  falhar: (erro: unknown) => void;
  avisar: (sinal: string, texto: string, desfazer?: () => void) => void;
  salvo: number | null;
  aoSalvar: () => void;
  aoSelecionar: (id: string | null) => void;
  aoPassar: (id: string) => void;
  aoSairDaLista: () => void;
  sincronizadoEm: number;
  semConexao: boolean;
  children: ReactNode;
}

const SEM_CHECKS: readonly string[] = [];
const DIAS_DA_SEMANA = [1, 2, 3, 4, 5, 6, 0];

const semEntrada = (estagios: Record<string, Estagio>, id: string): Record<string, Estagio> => Object.fromEntries(Object.entries(estagios).filter(([chave]) => chave !== id));

const reverso = (patch: HabitoPatch, anterior: Habito): HabitoPatch => Object.fromEntries(Object.keys(patch).map((chave) => [chave, anterior[chave as keyof Habito]]));

const chaveDe = (v: HabitoVista | null, ficha: boolean): string => (v === null ? "" : `${v.habito.id}|${v.habito.updated_at}|${v.feita}|${v.serie}|${ficha}`);

function TituloHabito({ v, aoSalvar }: { v: HabitoVista; aoSalvar: (titulo: string) => void }) {
  const [editando, setEditando] = useState(false);
  useAtalho("titulo", () => setEditando(true));
  if (editando) {
    return (
      <CampoTexto
        className="foco-titulo-input"
        rotulo="Título do hábito"
        valor={v.habito.title}
        multiline={false}
        aoFechar={(valor, aplicar) => {
          setEditando(false);
          if (aplicar && valor !== "" && valor !== v.habito.title) aoSalvar(valor);
        }}
      />
    );
  }
  return (
    <h2 className="foco-titulo" data-renomear title="Clique para renomear" onClick={() => setEditando(true)}>
      {v.habito.title}
    </h2>
  );
}

function NotaHabito({ v, aoSalvar }: { v: HabitoVista; aoSalvar: (nota: string) => void }) {
  const [editando, setEditando] = useState(false);
  useAtalho("nota", () => setEditando(true));
  if (editando) {
    return (
      <div className="nota-caixa editando">
        <CampoTexto
          className="nota-campo"
          rotulo="Nota do hábito"
          valor={v.habito.notes}
          multiline
          placeholder="escreva a nota"
          aoFechar={(valor, aplicar) => {
            setEditando(false);
            if (aplicar && valor !== v.habito.notes) aoSalvar(valor);
          }}
        />
      </div>
    );
  }
  return (
    <div className={`nota-caixa${v.habito.notes === "" ? " vazia" : ""}`} data-nota onClick={() => setEditando(true)}>
      {v.habito.notes === "" ? "+ adicionar nota" : v.habito.notes}
    </div>
  );
}

function Intervalo({ valor, ligado, aoMudar }: { valor: number | null; ligado: boolean; aoMudar: (frequency: string, rotulo: string) => void }) {
  const [texto, setTexto] = useState(valor === null ? "" : String(valor));
  return (
    <label className={`chip intervalo${ligado ? " is-on" : ""}`} title="A cada quantos dias">
      a cada
      <input
        type="number"
        min={2}
        max={999}
        inputMode="numeric"
        value={texto}
        placeholder="N"
        aria-label="A cada quantos dias"
        onChange={(e) => {
          setTexto(e.target.value);
          const n = numeroDoIntervalo(e.target.value);
          if (n !== null) aoMudar(`interval:${n}`, `repete a cada ${n} dias`);
        }}
      />
      dias
    </label>
  );
}

interface PainelHabitoProps {
  v: HabitoVista | null;
  indice: number | null;
  ficha: boolean;
  areas: Area[];
  offset: number;
  ocupado: boolean;
  salvo: number | null;
  aoAlternar: (id: string) => void;
  aoAlterar: (id: string, patch: HabitoPatch, rotulo: string, comAviso: boolean) => void;
  aoExcluir: (id: string) => void;
}

function PainelHabito({ v, indice, ficha, areas, offset, ocupado, salvo, aoAlternar, aoAlterar, aoExcluir }: PainelHabitoProps) {
  const olho = useRef<HTMLParagraphElement>(null);
  const primeiroChip = useRef<HTMLButtonElement>(null);
  const chave = chaveDe(v, ficha);
  const [mostrado, setMostrado] = useState<{ chave: string; vista: HabitoVista | null; ficha: boolean; saindo: boolean }>({ chave, vista: v, ficha, saindo: false });
  const [avisoSalvo, setAvisoSalvo] = useState(false);

  useLayoutEffect(() => {
    if (chave === mostrado.chave || mostrado.saindo) return;
    if (mostrado.chave === "" || REDUZ) {
      setMostrado({ chave, vista: v, ficha, saindo: false });
      return;
    }
    setMostrado({ ...mostrado, saindo: true });
    window.setTimeout(() => setMostrado({ chave: chaveDe(v, ficha), vista: v, ficha, saindo: false }), 160);
  }, [chave, v, ficha, mostrado]);

  useEffect(() => {
    if (salvo === null) return;
    setAvisoSalvo(true);
    const prazo = window.setTimeout(() => setAvisoSalvo(false), 1400);
    return () => window.clearTimeout(prazo);
  }, [salvo]);

  useAtalho("frequencia", () => primeiroChip.current?.focus());

  const saindo = mostrado.saindo;
  const m = saindo ? mostrado.vista : v;
  const emFicha = saindo ? mostrado.ficha : ficha;
  const id = m?.habito.id ?? "";
  const f = m?.frequencia;
  const textoDoOlho =
    m === null
      ? ""
      : [
          m.feita ? "feito" : "",
          m.habito.area_id !== null && !m.habito.archived ? codigoArea(areas.find((a) => a.id === m.habito.area_id)?.name ?? "") : "",
          m.rotulo,
          m.serie > 0 ? `série ${m.serie}` : "",
          m.habito.archived ? "arquivado" : "",
        ]
          .filter(Boolean)
          .join(" · ");
  useEmbaralhar(olho, textoDoOlho, 380, true);

  const mudar = (patch: HabitoPatch, rotulo: string, comAviso: boolean) => {
    if (m === null) return;
    aoAlterar(id, patch, rotulo, comAviso);
  };

  return (
    <aside className="painel">
      <section className="foco-painel" data-anim style={anim(3, { "--dx": "14px", "--dy": "0" })}>
        <p className="rotulo-painel">
          <span>foco</span>
          <span className="salvo" hidden={!avisoSalvo}>
            ✓ salvo
          </span>
          <span>{m === null ? "--" : `${id.slice(0, 8)}${m.habito.archived ? " · arq" : ""}`}</span>
        </p>
        <div className={`foco-corpo${saindo ? " saindo" : ""}`} inert={saindo}>
          <div key={saindo ? mostrado.chave : chave} className="foco-conteudo">
            {m === null ? (
              <>
                <p className="foco-olho">foco</p>
                <h2 className="foco-titulo">Nada em foco.</h2>
                <p className="foco-nota">Clique num hábito da lista ou use ↑ ↓. Só de passar o mouse, o hábito já aparece aqui.</p>
              </>
            ) : (
              <>
                <b className="marcao">{indice === null || saindo ? "--" : dois(indice)}</b>
                <p className="foco-olho" ref={olho} />
                <i className="foco-linha" />
                {emFicha && f !== undefined ? <TituloHabito v={m} aoSalvar={(titulo) => mudar({ title: titulo }, "título", false)} /> : <h2 className="foco-titulo">{m.habito.title}</h2>}
                {!emFicha && m.habito.notes !== "" && <p className="foco-nota">{m.habito.notes}</p>}
                {emFicha && f !== undefined && (
                  <div className="ficha-foco">
                    <h3 className="secao-painel">
                      <span className="cerq">##</span>nota<i className="pontos-linha" />
                      <kbd className="dica">e</kbd>
                    </h3>
                    <NotaHabito v={m} aoSalvar={(nota) => mudar({ notes: nota }, "nota", false)} />
                    <div className="campo-linha">
                      <span className="campo-nome">
                        repete
                        <kbd className="dica">d</kbd>
                      </span>
                      <div className="chips">
                        <button
                          ref={primeiroChip}
                          type="button"
                          className={`chip${f.tipo === "diaria" ? " is-on" : ""}`}
                          data-hfreq={id}
                          data-tipo="diaria"
                          aria-pressed={f.tipo === "diaria"}
                          onClick={() => mudar({ frequency: "daily" }, "repete diária", true)}
                        >
                          diária
                        </button>
                      </div>
                      <div className="chips dias">
                        {DIAS_DA_SEMANA.map((d) => {
                          const acesa = f.tipo === "semanal" && f.dias.includes(d);
                          return (
                            <button
                              key={d}
                              type="button"
                              className={`chip${acesa ? " is-on" : ""}`}
                              data-hfreq={id}
                              data-tipo="semanal"
                              data-dia={d}
                              aria-pressed={acesa}
                              onClick={() => {
                                const nova = frequenciaDoDia(f, d);
                                mudar({ frequency: nova.frequency }, `repete ${nova.rotulo}`, true);
                              }}
                            >
                              {DIAS_CURTOS[d]}
                            </button>
                          );
                        })}
                      </div>
                      <Intervalo
                        key={id}
                        valor={f.tipo === "intervalo" ? f.n : null}
                        ligado={f.tipo === "intervalo"}
                        aoMudar={(frequency, rotulo) => mudar({ frequency }, rotulo, true)}
                      />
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
                              className={`chip${m.habito.area_id === a.id ? " is-on" : ""}`}
                              data-harea={id}
                              data-destino={a.id}
                              onClick={() => mudar({ area_id: a.id }, `movido para ${a.name}`, true)}
                            >
                              {codigoArea(a.name)}
                            </button>
                          ))}
                        <button
                          type="button"
                          className={`chip${m.habito.area_id === null ? " is-on" : ""}`}
                          data-harea={id}
                          data-destino=""
                          onClick={() => mudar({ area_id: null }, "sem área", true)}
                        >
                          sem área
                        </button>
                      </div>
                    </div>
                  </div>
                )}
                <div className="foco-acoes">
                  {m.feita ? (
                    <button type="button" className="btn" disabled={ocupado} onClick={() => aoAlternar(id)}>
                      <svg>
                        <use href="#i-voltar" />
                      </svg>
                      desmarcar
                    </button>
                  ) : (
                    m.cabe && (
                      <button type="button" className="btn principal" disabled={ocupado} onClick={() => aoAlternar(id)}>
                        <svg>
                          <use href="#i-check" />
                        </svg>
                        feito
                      </button>
                    )
                  )}
                </div>
                {emFicha ? (
                  <div className="ficha-pe">
                    <span>{`criada ${dataCriacao(m.habito, offset)}`}</span>
                    <span>
                      <button type="button" data-harquivar={id} onClick={() => mudar({ archived: !m.habito.archived }, m.habito.archived ? "hábito reaberto" : "hábito arquivado", true)}>
                        {m.habito.archived ? "reabrir hábito" : "arquivar"}
                      </button>
                      <button type="button" className="excluir" data-excluir={id} onClick={() => aoExcluir(id)}>
                        excluir
                      </button>
                    </span>
                  </div>
                ) : (
                  <p className="foco-dica">clique no hábito para editar</p>
                )}
              </>
            )}
          </div>
        </div>
      </section>
    </aside>
  );
}

const dataCriacao = (h: Habito, offset: number): string => {
  const p = partesLocais(Date.parse(h.created_at), offset);
  return `${dois(p.dia)}/${dois(p.mes)}`;
};

export function ModuloHabitos(p: ModuloHabitosProps) {
  const { token, client, habitos, checks, hoje, agora, offset, sel, aoSelecionar, executar, falhar, avisar, salvo, aoSalvar } = p;
  const [desloc, setDesloc] = useState(0);
  const [estagios, setEstagios] = useState<Record<string, Estagio>>({});
  const [novas, setNovas] = useState<string[]>([]);
  const [tudoFeito, setTudoFeito] = useState(false);
  const antesFlip = useRef<Map<string, DOMRect> | null>(null);
  const previa = useRef<number | undefined>(undefined);
  const ultimo = useRef<{ marcar: (id: string) => Promise<boolean>; desmarcar: (id: string) => Promise<boolean>; alternar: (id: string) => Promise<void> } | null>(null);
  const tituloEl = useRef<HTMLSpanElement>(null);
  const linhaEl = useRef<HTMLParagraphElement>(null);

  const dia = useMemo(() => somarDias(hoje, desloc), [hoje, desloc]);
  const mapa = useMemo(() => {
    const m = new Map<string, { dias: string[]; conjunto: Set<string> }>();
    for (const c of checks) {
      if (c.deleted_at !== null) continue;
      let s = m.get(c.habit_id);
      if (s === undefined) m.set(c.habit_id, (s = { dias: [], conjunto: new Set<string>() }));
      if (!s.conjunto.has(c.day)) s.dias.push(c.day);
      s.conjunto.add(c.day);
    }
    return m;
  }, [checks]);
  const checksDe = useCallback((id: string) => mapa.get(id)?.dias ?? SEM_CHECKS, [mapa]);
  const marcado = useCallback((id: string, d: string) => mapa.get(id)?.conjunto.has(d) ?? false, [mapa]);
  const vistas = useMemo(() => vistasDeHabitos(habitos, dia, checksDe), [habitos, dia, checksDe]);
  const grupos = useMemo(() => gruposDeHabitos(vistas, dia, hoje), [vistas, dia, hoje]);
  const celulas = useMemo(() => semanaDeHabitos(habitos, hoje, checksDe), [habitos, hoje, checksDe]);
  const doDia = useMemo(() => vistas.filter((v) => v.cabe), [vistas]);
  const focoVista = p.foco === null ? null : (vistas.find((v) => v.habito.id === p.foco) ?? null);

  const titulo = tudoFeito && dia === hoje ? "tudo feito." : tituloDeHabitos(dia, hoje);
  const sobrelinha = `${saudacao(new Date(agora).getHours())} · ${dataCurta(agora, offset)} · ${dois(doDia.length)} no dia · ${dois(doDia.filter((v) => v.feita).length)} feitos`;
  useEmbaralhar(tituloEl, titulo, 420);
  useDigitar(linhaEl, sobrelinha, 8);

  const aplicar = (h: Habito) => {
    antesFlip.current = fotografar();
    aplicarHabito(client, token, h);
    refrescar(client, token);
  };
  const aplicarC = (c: HabitoCheck) => {
    antesFlip.current = fotografar();
    aplicarCheck(client, token, c);
    refrescar(client, token);
  };

  const proximoAberto = (id: string): string | null => {
    const i = vistas.findIndex((v) => v.habito.id === id);
    return vistas.slice(i + 1).find((v) => !v.feita)?.habito.id ?? vistas.find((v) => !v.feita && v.habito.id !== id)?.habito.id ?? null;
  };
  const passarAVez = (id: string) => {
    if (sel !== id) return;
    aoSelecionar(proximoAberto(id));
  };

  useEffect(() => {
    if (sel !== null && vistas.some((v) => v.habito.id === sel)) return;
    const v = vistas.find((x) => !x.habito.archived && !x.feita) ?? vistas.find((x) => !x.habito.archived) ?? vistas[0];
    aoSelecionar(v?.habito.id ?? null);
  }, [vistas, sel, aoSelecionar]);

  useLayoutEffect(() => {
    aplicarFlip(antesFlip.current);
    antesFlip.current = null;
  }, [vistas]);

  const marcarDireto = (id: string): Promise<boolean> => {
    const v = vistas.find((x) => x.habito.id === id);
    if (v === undefined) return Promise.resolve(false);
    return executar(async () => {
      aplicarC(await api.marcarHabito(token, id, dia));
      aoSelecionar(id);
      setTudoFeito(false);
      avisar("✓", `feito · série de ${v.serie + 1}`, () => void ultimo.current?.desmarcar(id));
    });
  };

  const desmarcarAvisando = (id: string): Promise<boolean> => {
    const v = vistas.find((x) => x.habito.id === id);
    if (v === undefined) return Promise.resolve(false);
    return executar(async () => {
      await api.desmarcarHabito(token, id, dia);
      const c = checks.find((x) => x.habit_id === id && x.day === dia && x.deleted_at === null);
      if (c !== undefined) aplicarC({ ...c, deleted_at: new Date().toISOString() });
      aoSelecionar(id);
      setTudoFeito(false);
      avisar("←", "dia desmarcado", () => void ultimo.current?.marcar(id));
    });
  };

  const alternar = async (id: string): Promise<void> => {
    const v = doDia.find((x) => x.habito.id === id);
    if (v === undefined || estagios[id] !== undefined) return;
    if (v.feita) {
      await desmarcarAvisando(id);
      return;
    }
    const caixa = document.querySelector(`.tarefa[data-id="${id}"] .caixa`)?.getBoundingClientRect();
    if (caixa !== undefined) pixels.estourar(caixa.left + 8, caixa.top + 8);
    setEstagios((e) => ({ ...e, [id]: "fazendo" }));
    const pedido = api.marcarHabito(token, id, dia);
    pedido.catch(() => undefined);
    await esperar(140);
    embaralhar(document.querySelector(`.tarefa[data-id="${id}"] .titulo-tarefa`), v.habito.title, 260, true);
    setEstagios((e) => ({ ...e, [id]: "glitch" }));
    window.setTimeout(() => setEstagios((e) => (e[id] === "glitch" ? { ...e, [id]: "feita" } : e)), 180);
    try {
      const [check] = await Promise.all([pedido, esperar(400)]);
      aplicarC(check);
      passarAVez(id);
      avisar("✓", `feito · série de ${v.serie + 1}`, () => void ultimo.current?.desmarcar(id));
      if (dia === hoje && doDia.length > 0 && doDia.every((x) => x.feita || x.habito.id === id)) {
        setTudoFeito(true);
        pixels.chuva();
      }
    } catch (erro) {
      falhar(erro);
    } finally {
      setEstagios((e) => semEntrada(e, id));
    }
  };

  const alterar = (id: string, patch: HabitoPatch, rotulo: string, comAviso: boolean): void => {
    const anterior = vistas.find((x) => x.habito.id === id);
    if (anterior === undefined) return;
    const otimista: Habito = { ...anterior.habito, ...patch };
    const ficou = vistaDeHabito(otimista, dia, checksDe(id)).cabe;
    antesFlip.current = fotografar();
    aplicarHabito(client, token, otimista);
    void executar(async () => {
      aplicar(await api.editarHabito(token, id, patch));
      if (anterior.cabe && !ficou) passarAVez(id);
    }).then((deuCerto) => {
      if (!deuCerto) {
        aplicar(anterior.habito);
        return;
      }
      if (ficou && !comAviso) {
        aoSalvar();
        return;
      }
      avisar("→", rotulo, () => {
        void executar(async () => {
          aplicar(await api.editarHabito(token, id, reverso(patch, anterior.habito)));
          aoSelecionar(id);
        });
      });
    });
  };

  const excluir = (id: string): void => {
    const anterior = vistas.find((x) => x.habito.id === id)?.habito;
    if (anterior === undefined || estagios[id] !== undefined) return;
    void executar(async () => {
      antesFlip.current = fotografar();
      await api.excluirHabito(token, id);
      aplicar({ ...anterior, deleted_at: new Date().toISOString() });
      passarAVez(id);
    }).then((deuCerto) => {
      if (!deuCerto) return;
      avisar("×", "hábito excluído", () => {
        void executar(async () => {
          const nova = await api.criarHabito(token, { id: uuidv7(), title: anterior.title, notes: anterior.notes, area_id: anterior.area_id, frequency: anterior.frequency, archived: anterior.archived });
          aplicar(nova);
          aoSelecionar(nova.id);
        });
      });
    });
  };

  const capturar = async (texto: string): Promise<boolean> => {
    const tituloCapturado = tituloDeCaptura(texto);
    if (tituloCapturado === "") return false;
    return executar(async () => {
      const h = await api.criarHabito(token, { id: uuidv7(), title: tituloCapturado, notes: "", area_id: null, frequency: "daily", archived: false });
      aplicar(h);
      aoSelecionar(h.id);
      setNovas((ids) => [...ids, h.id]);
      window.setTimeout(() => setNovas((ids) => ids.filter((x) => x !== h.id)), 1000);
      setTudoFeito(false);
      avisar("+", "hábito criado · diária", () => {
        void executar(async () => {
          antesFlip.current = fotografar();
          await api.excluirHabito(token, h.id);
          aplicar({ ...h, deleted_at: new Date().toISOString() });
        });
      });
    });
  };

  const escolherDia = (novo: number) => {
    if (novo === desloc) return;
    setDesloc(novo);
    setTudoFeito(false);
    setEstagios({});
    const lista = vistasDeHabitos(habitos, somarDias(hoje, novo), checksDe).filter((v) => !v.habito.archived);
    aoSelecionar((lista.find((v) => !v.feita) ?? lista[0])?.habito.id ?? null);
  };

  const aoPassar = (id: string) => {
    if (id === p.foco) return;
    window.clearTimeout(previa.current);
    previa.current = window.setTimeout(() => p.aoPassar(id), 70);
  };

  ultimo.current = { marcar: marcarDireto, desmarcar: desmarcarAvisando, alternar };
  p.acoes.current = { existe: (id) => vistas.some((v) => v.habito.id === id), alternar: (id) => void alternar(id), excluir, capturar };

  let numero = 0;
  return (
    <>
      <main className="principal">
        <div className="coluna">
          <p className="sobrelinha" data-anim style={anim(2)} ref={linhaEl} />
          <div className="cabeca">
            <h1 className="titulo" data-anim="cortina" style={anim(2)}>
              <span ref={tituloEl} />
              <span className="cursor-bloco" />
            </h1>
            <Relogio agora={agora} />
          </div>
          <div className="semana" data-anim style={anim(3)}>
            {celulas.map((c) => (
              <button
                key={c.desloc}
                type="button"
                className={`semana-celula${c.desloc === 0 ? " is-hoje" : ""}${c.desloc === desloc ? " is-sel" : ""}${c.futuro ? " futuro" : ""}`}
                data-dia={c.desloc}
                disabled={c.futuro}
                aria-label={`${c.nome} ${dois(c.numero)} · ${c.feitos} de ${c.devidos}`}
                onClick={() => escolherDia(c.desloc)}
              >
                <span className="d">{c.nome}</span>
                <span className="n">{dois(c.numero)}</span>
                <span className="q">{`${dois(c.feitos)}/${dois(c.devidos)}`}</span>
              </button>
            ))}
          </div>
          {p.children}
          {grupos.length === 0 ? (
            <div className="grupos">
              <p className="lista-vazia">
                <span className="cursor-bloco" />
                nenhum hábito · escreva um na linha de comando
              </p>
            </div>
          ) : (
            <div className="grupos" onMouseLeave={p.aoSairDaLista}>
              {grupos.map(([nome, vs, tipo]) => (
                <section key={tipo} className={`grupo ${tipo}`} data-grupo={tipo}>
                  <h2 className="grupo-topo" data-anim style={anim(numero, { "--dy": "4px" })}>
                    <span className="cerq">##</span>
                    {nome}
                    <i className="pontos-linha" />
                    <span className="n">{dois(vs.length)}</span>
                  </h2>
                  <ul className="lista">
                    {vs.map((v) => {
                      numero += 1;
                      const id = v.habito.id;
                      const estagio = estagios[id];
                      const classes = ["tarefa", "habito", v.feita || estagio !== undefined ? "is-feita" : "", sel === id ? "is-sel" : "", novas.includes(id) ? "nova" : "", estagio === "fazendo" ? "fazendo" : "", estagio === "glitch" ? "glitch" : "", v.cabe ? "" : "fora-do-dia"]
                        .filter(Boolean)
                        .join(" ");
                      return (
                        <li key={id} className={classes} data-id={id} data-habito={id} onClick={() => aoSelecionar(id)} onMouseEnter={() => aoPassar(id)}>
                          <b className="num">{dois(numero)}</b>
                          <button
                            type="button"
                            className="caixa"
                            aria-label={v.feita ? "Desmarcar" : "Marcar"}
                            data-alternar={id}
                            disabled={!v.cabe}
                            onClick={(e) => {
                              e.stopPropagation();
                              void alternar(id);
                            }}
                          >
                            <svg viewBox="0 0 12 12">
                              <path d="M2.5 6.5l2.5 2.5L9.5 3.5" />
                            </svg>
                          </button>
                          <span className="titulo-tarefa" title={v.habito.title}>
                            {v.habito.title}
                          </span>
                          <span className="fichas">
                            {v.serie > 0 && (
                              <span className="ficha serie" title={`Série de ${v.serie}`}>
                                {`↑ ${dois(v.serie)}`}
                              </span>
                            )}
                            <span className="ficha">{v.rotulo}</span>
                            {v.habito.area_id !== null && <span className="ficha">{codigoArea(p.areas.find((a) => a.id === v.habito.area_id)?.name ?? "")}</span>}
                            {v.habito.notes !== "" && (
                              <span className="ficha" title="Tem nota">
                                <svg>
                                  <use href="#i-nota" />
                                </svg>
                              </span>
                            )}
                            <span className="semana-mini" title="Últimos 7 dias">
                              {Array.from({ length: 7 }, (_, k) => {
                                const o = somarDias(dia, k - 6);
                                const acesa = marcado(id, o);
                                const cabe = !v.habito.archived && cabeNoDia(v.frequencia, o, checksDe(id));
                                return <i key={o} className={acesa ? "on" : cabe ? "" : "fora"} />;
                              })}
                            </span>
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </div>
      </main>
      <PainelHabito
        v={focoVista}
        indice={focoVista === null ? null : vistas.filter((x) => !x.habito.archived).indexOf(focoVista) + 1}
        ficha={p.foco === sel}
        areas={p.areas}
        offset={offset}
        ocupado={false}
        salvo={salvo}
        aoAlternar={(id) => void alternar(id)}
        aoAlterar={alterar}
        aoExcluir={excluir}
      />
      <Status sincronizadoEm={p.sincronizadoEm} semConexao={p.semConexao} itens={doDia.map((v) => ({ titulo: v.habito.title, feita: v.feita, hora: null }))} hoje acao="marca" />
    </>
  );
}

