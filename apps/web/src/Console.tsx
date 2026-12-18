import { useQueryClient } from "@tanstack/react-query";
import { doIso, inicioDoDiaLocal, MS_DIA, paraIso, somaDias, uuidv7, type Area, type Captura, type Projeto, type Tarefa } from "@anota/shared";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { api, ErroApi, tzLocal } from "./api";
import { Boot, Camadas, pixels, type Cortina } from "./camadas";
import { Cabeca } from "./Cabeca";
import { Comando, type CapturaFeita } from "./Comando";
import { Icones, PELES, curto, hhmmss, type Aviso, type Estagio, type LinhaLog, type Pele, type TipoLog } from "./comum";
import { aplicarTarefa, refrescar, tirarTarefa, useEstado } from "./estado";
import { aplicarFlip, embaralhar, esperar, fotografar, REDUZ, useAgora, useContagem } from "./efeitos";

interface Atalhos {
  alternar: (id: string) => void;
  selecionar: (id: string) => void;
  trocarPele: (pele: Pele) => void;
  sel: string | null;
}
import { Grupos } from "./Grupos";
import { Painel } from "./Painel";
import { Status } from "./Status";
import { Topo, rotuloFuso, type Aba } from "./Topo";
import { conjunto, concluidaHoje, destinoDaCaptura, dataCurta, grupos, hhmm, idVista, infoVista, paraVista, saudacao, temHora, type Vista } from "./vista";

const CHAVE_PELE = "anota.pele";
const SEM_TAREFAS: Tarefa[] = [];
const SEM_AREAS: Area[] = [];
const SEM_PROJETOS: Projeto[] = [];
const SEM_OCUPACAO: readonly string[] = [];

type Fase = "conta" | "saindo" | "fora";

const areaVista = (id: string): Vista => ({ tipo: "area", id });
const projetoVista = (id: string): Vista => ({ tipo: "project", id });

function lerPele(): Pele {
  const salva = localStorage.getItem(CHAVE_PELE);
  return PELES.find((p) => p.nome === salva)?.nome ?? "carbono";
}

function semEntrada(estagios: Record<string, Estagio>, id: string): Record<string, Estagio> {
  return Object.fromEntries(Object.entries(estagios).filter(([chave]) => chave !== id));
}

export function Console({ token, sair }: { token: string; sair: () => void }) {
  const client = useQueryClient();
  const consulta = useEstado(token);
  const offset = tzLocal();
  const agora = useAgora(1000);
  const inicio = inicioDoDiaLocal(agora, offset);
  const dia = useMemo(() => ({ inicio, fim: inicio + MS_DIA, offset }), [inicio, offset]);
  const [fuso] = useState(rotuloFuso);

  const [vista, setVista] = useState<Vista>("hoje");
  const [sel, setSel] = useState<string | null>(null);
  const [foco, setFoco] = useState<string | null>(null);
  const [pele, setPele] = useState<Pele>(lerPele);
  const [cortina, setCortina] = useState<Cortina | null>(null);
  const [log, setLog] = useState<LinhaLog[]>([]);
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const [novas, setNovas] = useState<string[]>([]);
  const [saindo, setSaindo] = useState<string[]>([]);
  const [estagios, setEstagios] = useState<Record<string, Estagio>>({});
  const [eco, setEco] = useState<string | null>(null);
  const [tudoFeito, setTudoFeito] = useState(false);
  const [fase, setFase] = useState<Fase>("conta");
  const [pendentes, setPendentes] = useState(0);

  const antesFlip = useRef<Map<string, DOMRect> | null>(null);
  const previa = useRef<number | undefined>(undefined);
  const entrada = useRef<HTMLInputElement>(null);
  const numeroDoLog = useRef(0);
  const totalNaAbertura = useRef(0);
  const conta = useContagem(720);

  const estado = consulta.data;
  const tarefasBrutas = estado?.tasks ?? SEM_TAREFAS;
  const areas = estado?.areas ?? SEM_AREAS;
  const projetos = estado?.projects ?? SEM_PROJETOS;

  const tarefas = useMemo(() => tarefasBrutas.toSorted((a, b) => b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id)), [tarefasBrutas]);
  const areaDoProjeto = useMemo(() => {
    const mapa = new Map(projetos.map((p) => [p.id, p.area_id] as const));
    return (id: string) => mapa.get(id) ?? null;
  }, [projetos]);
  const vistas = useMemo(() => tarefas.map((t) => paraVista(t, dia, areaDoProjeto)), [tarefas, dia, areaDoProjeto]);
  const vivas = useMemo(() => vistas.filter((v) => concluidaHoje(v, dia)), [vistas, dia]);
  const visiveis = useMemo(() => conjunto(vista, vivas), [vista, vivas]);
  const gruposDaVista = useMemo(() => grupos(vista, visiveis), [vista, visiveis]);

  const abas = useMemo<Aba[]>(() => {
    const porOrdem = areas.toSorted((a, b) => a.sort - b.sort || a.name.localeCompare(b.name));
    const abertos = projetos.filter((p) => !p.archived).toSorted((a, b) => a.name.localeCompare(b.name));
    return [
      { vista: "hoje", rotulo: "hoje", sep: false },
      { vista: "inbox", rotulo: "inbox", sep: false },
      ...porOrdem.map((a, i): Aba => ({ vista: areaVista(a.id), rotulo: a.name.toLowerCase(), sep: i === 0 })),
      ...abertos.map((p, i): Aba => ({ vista: projetoVista(p.id), rotulo: p.name.toLowerCase(), sep: i === 0 })),
    ];
  }, [areas, projetos]);

  const contagens = useMemo(() => {
    const mapa = new Map<string, number>();
    for (const aba of abas) mapa.set(idVista(aba.vista), conjunto(aba.vista, vivas).filter((t) => !t.feita).length);
    return mapa;
  }, [abas, vivas]);

  const nomeDaArea = useCallback((id: string) => areas.find((a) => a.id === id)?.name ?? "", [areas]);
  const nomeDoProjeto = useCallback((id: string) => projetos.find((p) => p.id === id)?.name ?? "", [projetos]);

  const registrar = useCallback((tipo: TipoLog, texto: string, desfazer?: () => void) => {
    numeroDoLog.current += 1;
    const linha: LinhaLog = { n: numeroDoLog.current, hora: hhmmss(), tipo, texto, ...(desfazer === undefined ? {} : { desfazer }) };
    setLog((linhas) => [...linhas.slice(-200), linha]);
  }, []);

  const avisar = useCallback((sinal: string, texto: string, desfazer?: () => void) => {
    setAviso({ sinal, texto, ...(desfazer === undefined ? {} : { desfazer }) });
  }, []);

  const falhar = useCallback(
    (erro: unknown) => {
      const codigo = erro instanceof ErroApi ? erro.codigo : "sem_resposta";
      registrar("perigo", `erro/${codigo}`);
      avisar("×", `erro: ${codigo.replace("_", " ")}`);
    },
    [registrar, avisar],
  );

  const executar = async (operacao: () => Promise<void>): Promise<boolean> => {
    setPendentes((n) => n + 1);
    try {
      await operacao();
      return true;
    } catch (erro) {
      falhar(erro);
      return false;
    } finally {
      setPendentes((n) => n - 1);
    }
  };

  const aplicar = (tarefa: Tarefa) => {
    antesFlip.current = fotografar();
    aplicarTarefa(client, token, tarefa);
    refrescar(client, token);
  };

  const proximoAberto = (id: string): string | null => {
    const i = visiveis.findIndex((t) => t.tarefa.id === id);
    return visiveis.slice(i + 1).find((t) => !t.feita)?.tarefa.id ?? visiveis.find((t) => !t.feita && t.tarefa.id !== id)?.tarefa.id ?? null;
  };

  const passarAVez = (id: string) => {
    if (sel !== id) return;
    const proximo = proximoAberto(id);
    setSel(proximo);
    setFoco(proximo);
  };

  const zerarDia = () => {
    setTudoFeito(true);
    pixels.chuva();
    registrar("info", "fim do dia · nada pendente");
  };

  const trocarPele = (nova: Pele) => {
    if (nova === pele) return;
    const acento = PELES.find((p) => p.nome === nova)?.p ?? "#FF5B1C";
    setCortina({ fase: "abrir", cor: acento });
    window.setTimeout(() => {
      setPele(nova);
      document.documentElement.dataset.pele = nova;
      localStorage.setItem(CHAVE_PELE, nova);
      setCortina({ fase: "fechar", cor: acento });
      registrar("info", `tema/${nova}`);
      window.setTimeout(() => setCortina(null), 400);
    }, REDUZ ? 0 : 320);
  };

  const capturar = async (texto: string, captura: Captura): Promise<CapturaFeita | null> => {
    let feita: CapturaFeita | null = null;
    const alvo = destinoDaCaptura(vista, captura);
    const deuCerto = await executar(async () => {
      const tarefa = await api.criar(token, {
        id: uuidv7(),
        title: captura.title,
        due_at: captura.due_at,
        notes: "",
        ...alvo,
        pinned: false,
        recurrence: null,
      });
      aplicar(tarefa);
      setNovas((ids) => [...ids, tarefa.id]);
      window.setTimeout(() => setNovas((ids) => ids.filter((x) => x !== tarefa.id)), 1000);
      setTudoFeito(false);
      const vencimento = captura.due_at === null ? null : doIso(captura.due_at) ?? null;
      const hora = vencimento !== null && temHora(vencimento, offset) ? hhmm(vencimento, offset) : null;
      const destino = typeof vista === "object" ? (abas.find((a) => idVista(a.vista) === idVista(vista))?.rotulo ?? "área") : alvo.inbox ? "inbox" : "hoje";
      feita = { tarefa, destino, hora };
      registrar("nova", `tarefa/nova [${curto(tarefa.id)}] "${tarefa.title}" → ${destino}${hora !== null ? ` · ${hora}` : ""}`, () => {
        void executar(async () => {
          antesFlip.current = fotografar();
          tirarTarefa(client, token, tarefa.id);
          refrescar(client, token);
          registrar("voltar", `tarefa/remover [${curto(tarefa.id)}]`);
        });
      });
    });
    return deuCerto ? feita : null;
  };

  const reabrir = async (id: string): Promise<boolean> =>
    executar(async () => {
      aplicar(await api.reabrir(token, id));
      setTudoFeito(false);
      setSel(id);
      setFoco(id);
      registrar("voltar", `tarefa/reabrir [${curto(id)}]`);
    });

  const alternar = async (id: string): Promise<void> => {
    if (estagios[id] !== undefined || saindo.includes(id)) return;
    const v = vivas.find((x) => x.tarefa.id === id);
    if (v === undefined) return;
    if (v.feita) {
      await reabrir(id);
      return;
    }
    const caixa = document.querySelector(`.tarefa[data-id="${id}"] .caixa`)?.getBoundingClientRect();
    if (caixa !== undefined) pixels.estourar(caixa.left + 8, caixa.top + 8);
    setEstagios((e) => ({ ...e, [id]: "fazendo" }));
    setPendentes((n) => n + 1);
    const pedido = api.concluir(token, id, offset);
    pedido.catch(() => undefined);
    await esperar(140);
    embaralhar(document.querySelector(`.tarefa[data-id="${id}"] .titulo-tarefa`), v.titulo, 260, true);
    setEstagios((e) => ({ ...e, [id]: "glitch" }));
    window.setTimeout(() => setEstagios((e) => (e[id] === "glitch" ? { ...e, [id]: "feita" } : e)), 180);
    try {
      const [tarefa] = await Promise.all([pedido, esperar(400)]);
      aplicar(tarefa);
      passarAVez(id);
      const desfazer = () => {
        void reabrir(id);
      };
      registrar("ok", `tarefa/concluir [${curto(id)}] ${v.titulo}`, desfazer);
      avisar("✓", "tarefa concluída", desfazer);
      if (vista === "hoje" && visiveis.length > 0 && visiveis.every((x) => x.feita || x.tarefa.id === id)) zerarDia();
    } catch (erro) {
      falhar(erro);
    } finally {
      setEstagios((e) => semEntrada(e, id));
      setPendentes((n) => n - 1);
    }
  };

  const sairDaLista = async (id: string, operacao: () => Promise<Tarefa>, aoSair: () => void): Promise<boolean> => {
    setSaindo((ids) => [...ids, id]);
    const deuCerto = await executar(async () => {
      const [tarefa] = await Promise.all([operacao(), esperar(280)]);
      aplicar(tarefa);
      passarAVez(id);
      aoSair();
    });
    setSaindo((ids) => ids.filter((x) => x !== id));
    return deuCerto;
  };

  const adiar = async (id: string): Promise<void> => {
    if (estagios[id] !== undefined || saindo.includes(id)) return;
    const anterior = vivas.find((x) => x.tarefa.id === id)?.tarefa;
    if (anterior === undefined || anterior.status === "done") return;
    await sairDaLista(
      id,
      () => api.editar(token, id, { due_at: paraIso(somaDias(dia.inicio, 1, offset)), pinned: false }),
      () => {
        const desfazer = () => {
          void executar(async () => {
            aplicar(await api.editar(token, id, { due_at: anterior.due_at, pinned: anterior.pinned }));
            registrar("voltar", `tarefa/restaurar [${curto(id)}]`);
          });
        };
        registrar("adiar", `tarefa/adiar [${curto(id)}] → amanhã`, desfazer);
        avisar("→", "adiada para amanhã", desfazer);
      },
    );
  };

  const mover = async (id: string, area: string): Promise<void> => {
    if (estagios[id] !== undefined || saindo.includes(id)) return;
    const anterior = vivas.find((x) => x.tarefa.id === id)?.tarefa;
    if (anterior === undefined) return;
    await sairDaLista(
      id,
      () => api.editar(token, id, { area_id: area, inbox: false }),
      () => {
        const nome = nomeDaArea(area);
        const desfazer = () => {
          void executar(async () => {
            aplicar(await api.editar(token, id, { area_id: anterior.area_id, inbox: true }));
            registrar("voltar", `tarefa/devolver [${curto(id)}] → inbox`);
          });
        };
        registrar("mover", `tarefa/mover [${curto(id)}] → ${nome}`, desfazer);
        avisar("→", `movida para ${nome}`, desfazer);
      },
    );
  };

  const selecionar = useCallback((id: string, rolar: boolean) => {
    setSel(id);
    setFoco(id);
    if (rolar) document.querySelector(`.tarefa[data-id="${id}"]`)?.scrollIntoView({ block: "center", behavior: REDUZ ? "auto" : "smooth" });
  }, []);

  const irPara = (nova: Vista) => {
    if (idVista(nova) === idVista(vista)) return;
    setVista(nova);
    setTudoFeito(false);
    const lista = conjunto(nova, vivas);
    const id = (lista.find((t) => !t.feita) ?? lista[0])?.tarefa.id ?? null;
    setSel(id);
    setFoco(id);
    const aba = abas.find((a) => idVista(a.vista) === idVista(nova));
    registrar("info", `navegar/${(aba?.rotulo ?? "").replace(/[ :]/g, "/")}`);
  };

  useEffect(() => {
    if (sel !== null && visiveis.some((t) => t.tarefa.id === sel)) return;
    const id = (visiveis.find((t) => !t.feita) ?? visiveis[0])?.tarefa.id ?? null;
    setSel(id);
    setFoco(id);
  }, [visiveis, sel]);

  useLayoutEffect(() => {
    aplicarFlip(antesFlip.current);
    antesFlip.current = null;
  }, [vivas]);

  const erro = consulta.error;
  const recusado = erro instanceof ErroApi && erro.status === 401;

  useEffect(() => {
    if (recusado) sair();
  }, [recusado, sair]);

  useEffect(() => {
    if (fase !== "conta" || conta < 100 || estado === undefined) return;
    totalNaAbertura.current = vivas.length;
    document.documentElement.classList.add("pronto");
    setFase("saindo");
  }, [fase, conta, estado, vivas.length]);

  useEffect(() => {
    if (fase !== "saindo") return;
    const passo = REDUZ ? 0 : 1;
    const saida = window.setTimeout(() => setFase("fora"), 650 * passo);
    const avisos: [number, string][] = [
      [260, "boot anota v0.2 · console"],
      [560, `sync ok · ${totalNaAbertura.current} registros`],
      [860, "↑ ↓ navegam · enter conclui · n captura"],
    ];
    const linhas = avisos.map(([ms, texto]) => window.setTimeout(() => registrar("info", texto), ms * passo));
    return () => {
      window.clearTimeout(saida);
      for (const linha of linhas) window.clearTimeout(linha);
    };
  }, [fase, registrar]);

  const atalhos = useRef<Atalhos | null>(null);
  atalhos.current = {
    alternar: (id) => void alternar(id),
    selecionar: (id) => selecionar(id, true),
    trocarPele,
    sel,
  };

  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => {
      const atual = atalhos.current;
      const alvo = e.target instanceof HTMLElement ? e.target : null;
      const digitando = alvo !== null && (alvo.tagName === "INPUT" || alvo.tagName === "TEXTAREA" || alvo.isContentEditable);
      if (digitando || e.metaKey || e.ctrlKey || e.altKey) return;
      const noBotao = alvo !== null && alvo.tagName === "BUTTON";
      if (e.key === "n" || e.key === "N") {
        e.preventDefault();
        entrada.current?.focus();
      } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const linhas = [...document.querySelectorAll<HTMLElement>(".tarefa")];
        const i = linhas.findIndex((l) => l.dataset.id === atual?.sel);
        const proxima = linhas[Math.max(0, Math.min(linhas.length - 1, i + (e.key === "ArrowDown" ? 1 : -1)))];
        if (proxima?.dataset.id !== undefined) atual?.selecionar(proxima.dataset.id);
      } else if (e.key === "Enter") {
        if (!noBotao && atual !== null && atual.sel !== null) atual.alternar(atual.sel);
      } else if (/^[1-6]$/.test(e.key)) {
        const escolhida = PELES[Number(e.key) - 1];
        if (escolhida !== undefined) atual?.trocarPele(escolhida.nome);
      }
    };
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, []);

  const aoPassar = (id: string) => {
    if (id === foco) return;
    window.clearTimeout(previa.current);
    previa.current = window.setTimeout(() => setFoco(id), 70);
  };

  const aoSairDaLista = () => {
    window.clearTimeout(previa.current);
    setFoco(sel);
  };

  const hora = new Date(agora).getHours();
  const dono = typeof vista === "string" ? "" : vista.tipo === "area" ? nomeDaArea(vista.id) : nomeDoProjeto(vista.id);
  const tipo = typeof vista === "string" ? "" : vista.tipo === "area" ? "área" : "projeto";
  const [nomeDaVista, sobrelinha] = infoVista(vista, visiveis, { nome: dono, tipo, saudacao: saudacao(hora), data: dataCurta(agora, offset) });
  const titulo = tudoFeito && vista === "hoje" ? "tudo feito." : nomeDaVista;
  const focoVista = visiveis.find((t) => t.tarefa.id === foco) ?? null;

  return (
    <>
      <Icones />
      <Camadas cortina={cortina} />
      <div className="app">
        <Topo
          abas={abas}
          contagens={contagens}
          vista={vista}
          aoIr={irPara}
          pele={pele}
          aoTrocarPele={trocarPele}
          sair={sair}
          fuso={fuso}
        />
        <main className="principal">
          <div className="coluna">
            <Cabeca
              titulo={titulo}
              sobrelinha={sobrelinha}
              agora={agora}
              offset={offset}
              vista={vista}
              visiveis={visiveis}
              sel={sel}
              aoSelecionar={(id) => selecionar(id, true)}
              aoEco={setEco}
            />
            <Comando
              entrada={entrada}
              offset={offset}
              dia={dia}
              aviso={aviso}
              ocupado={pendentes > 0}
              aoCapturar={(texto, captura) => capturar(texto, captura)}
            />
            <Grupos
              vista={vista}
              grupos={gruposDaVista}
              areas={areas}
              projetos={projetos}
              sel={sel}
              eco={eco}
              novas={novas.length > 0 ? novas : SEM_OCUPACAO}
              saindo={saindo.length > 0 ? saindo : SEM_OCUPACAO}
              estagios={estagios}
              aoSelecionar={(id) => selecionar(id, false)}
              aoAlternar={(id) => void alternar(id)}
              aoMover={(id, area) => void mover(id, area)}
              aoPassar={aoPassar}
              aoSair={aoSairDaLista}
            />
          </div>
        </main>
        <Painel
          foco={focoVista}
          indice={focoVista === null ? null : visiveis.indexOf(focoVista) + 1}
          nomeDaArea={nomeDaArea}
          nomeDoProjeto={nomeDoProjeto}
          ocupado={pendentes > 0}
          log={log}
          aoConcluir={(id) => void alternar(id)}
          aoReabrir={(id) => void reabrir(id)}
          aoAdiar={(id) => void adiar(id)}
          aoDesfazer={() => setLog((linhas) => linhas.map((l) => ({ ...l, desfazer: undefined })))}
        />
        <Status sincronizadoEm={consulta.dataUpdatedAt} semConexao={consulta.isError && !recusado} visiveis={visiveis} vista={vista} />
      </div>
      {fase !== "fora" && (
        <Boot
          conta={conta}
          saindo={fase === "saindo"}
          erro={fase === "conta" && consulta.isError && !recusado ? "o servidor não respondeu" : undefined}
          aoTentar={() => void consulta.refetch()}
          aoSair={sair}
        />
      )}
    </>
  );
}
