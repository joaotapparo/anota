import { useQueryClient } from "@tanstack/react-query";
import { diaLocal, doIso, inicioDoDiaLocal, MS_DIA, paraIso, partesLocais, somaDias, uuidv7, type Area, type Captura, type DetalhePut, type HabitoCheck, type Projeto, type Registro, type Tarefa, type TarefaPatch } from "@anota/shared";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { Abertura } from "./Abertura";
import { Agua } from "./Agua";
import { Busca, type Achado } from "./Busca";
import { abertasDeCompra, Compras } from "./Compras";
import { ResumoSemana } from "./ResumoSemana";
import { goles, litros, metaMl, porHora, registrosDoDia, serieDeAgua, totalMl } from "./aguaVista";
import { api, ErroApi, tzLocal } from "./api";
import { Camadas, pixels } from "./camadas";
import { Comando, type CapturaFeita } from "./Comando";
import { Icones, type Aviso, type Estagio } from "./comum";
import { Dinheiro } from "./Dinheiro";
import { metasPerto, pct, resumoDoMes, rotuloDoDia, vencemAmanha } from "./dinheiroVista";
import { Contador } from "./Contador";
import { aplicarLinha, aplicarTarefa, refrescar, useEstado } from "./estado";
import { definirFavicon } from "./estrela";
import { aplicarFlip, embaralhar, esperar, fotografar, REDUZ, useAgora } from "./efeitos";
import { Grupos } from "./Grupos";
import { ModuloHabitos, type AcoesDoModulo } from "./Habitos";
import { vistasDeHabitos, type Modulo } from "./habitosVista";
import { Inicio, proximaTarefa } from "./Inicio";
import { Painel } from "./Painel";
import { Plano, sugestaoDe, type AcoesDoPlano, type Cronometro, type ModoDoPlano } from "./Plano";
import { adiada, detalheVivo, idDoDetalhe, minutosESegundos } from "./planoVista";
import { Pilula, ROTAS, type Rota } from "./Pilula";
import { conjunto, concluidaHoje, destinoDaCaptura, dois, grupos, hhmm, idVista, paraVista, temHora, type TarefaVista, type Vista } from "./vista";

const EVENTO_ATALHO = "anota-editar";
const EXEMPLOS_HABITOS = ['anota "beber 2l de água"', 'anota "lavar louça"', 'anota "medicar o gato"'];
const SEM_TAREFAS: Tarefa[] = [];
const SEM_AREAS: Area[] = [];
const SEM_PROJETOS: Projeto[] = [];
const SEM_REGISTROS: Registro[] = [];
const SEM_CHECKS: HabitoCheck[] = [];
const SEM_OCUPACAO: readonly string[] = [];
const SEM_DIAS: readonly string[] = [];

interface Atalhos {
  alternar: (id: string) => void;
  alterar: (id: string, patch: TarefaPatch, rotulo: string) => void;
  excluir: (id: string) => void;
  selecionar: (id: string) => void;
  irRota: (rota: Rota) => void;
  sel: string | null;
  foco: string | null;
  visiveis: TarefaVista[];
  rota: Rota;
  acoes: RefObject<AcoesDoModulo | null>;
  compras: boolean;
  buscar: () => void;
}

const editandoNoPainel = (): boolean => document.querySelector(".painel")?.contains(document.activeElement) ?? false;
const areaVista = (id: string): Vista => ({ tipo: "area", id });
const projetoVista = (id: string): Vista => ({ tipo: "project", id });

function lerRota(): Rota {
  const h = window.location.hash.replace("#", "");
  return ROTAS.find((r) => r.rota === h)?.rota ?? "inicio";
}

function reverso(patch: TarefaPatch, anterior: Tarefa): TarefaPatch {
  return Object.fromEntries(Object.keys(patch).map((chave) => [chave, anterior[chave as keyof Tarefa]]));
}

function semEntrada(estagios: Record<string, Estagio>, id: string): Record<string, Estagio> {
  return Object.fromEntries(Object.entries(estagios).filter(([chave]) => chave !== id));
}

interface AbaVista {
  vista: Vista;
  rotulo: string;
  sep: boolean;
}

export function Sprawl({ token, sair }: { token: string; sair: () => void }) {
  const client = useQueryClient();
  const consulta = useEstado(token);
  const offset = tzLocal();
  const agora = useAgora(1000);
  const inicio = inicioDoDiaLocal(agora, offset);
  const dia = useMemo(() => ({ inicio, fim: inicio + MS_DIA, offset }), [inicio, offset]);
  const hojeISO = diaLocal(dia.inicio, offset);

  const [rota, setRota] = useState<Rota>(lerRota);
  const modulo: Modulo = rota === "corpo" ? "habitos" : "tarefas";
  const [vista, setVista] = useState<Vista>("hoje");
  const [compras, setCompras] = useState(false);
  const [janela, setJanela] = useState<"busca" | "semana" | null>(null);
  const [alvo, setAlvo] = useState<string | null>(null);
  const [plano, setPlano] = useState<ModoDoPlano | null>(null);
  const [cronometro, setCronometro] = useState<Cronometro | null>(null);
  const acoesDoModulo = useRef<AcoesDoModulo | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [foco, setFoco] = useState<string | null>(null);
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const [novas, setNovas] = useState<string[]>([]);
  const [saindo, setSaindo] = useState<string[]>([]);
  const [estagios, setEstagios] = useState<Record<string, Estagio>>({});
  const [pendentes, setPendentes] = useState(0);
  const [salvo, setSalvo] = useState<number | null>(null);
  const [aberto, setAberto] = useState(false);
  const [entrouMarca, setEntrouMarca] = useState(false);

  const antesFlip = useRef<Map<string, DOMRect> | null>(null);
  const previa = useRef<number | undefined>(undefined);
  const entrada = useRef<HTMLInputElement>(null);

  const estado = consulta.data;
  const tarefasBrutas = estado?.tasks ?? SEM_TAREFAS;
  const areas = estado?.areas ?? SEM_AREAS;
  const projetos = estado?.projects ?? SEM_PROJETOS;
  const registros = estado?.registros ?? SEM_REGISTROS;
  const checks = estado?.habit_checks ?? SEM_CHECKS;

  useEffect(() => definirFavicon(), []);

  const tarefas = useMemo(() => tarefasBrutas.toSorted((a, b) => b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id)), [tarefasBrutas]);
  const areaDoProjeto = useMemo(() => {
    const mapa = new Map(projetos.map((p) => [p.id, p.area_id] as const));
    return (id: string) => mapa.get(id) ?? null;
  }, [projetos]);
  const vistas = useMemo(() => tarefas.map((t) => paraVista(t, dia, areaDoProjeto)), [tarefas, dia, areaDoProjeto]);
  const vivas = useMemo(() => vistas.filter((v) => concluidaHoje(v, dia)), [vistas, dia]);
  const visiveis = useMemo(() => conjunto(vista, vivas), [vista, vivas]);
  const doDia = useMemo(() => conjunto("hoje", vivas), [vivas]);
  const caixaDeEntrada = useMemo(() => conjunto("inbox", vivas).filter((t) => !t.feita), [vivas]);
  const gruposDaVista = useMemo(() => grupos(vista, visiveis), [vista, visiveis]);

  const abas = useMemo<AbaVista[]>(() => {
    const porOrdem = areas.toSorted((a, b) => a.sort - b.sort || a.name.localeCompare(b.name));
    const abertos = projetos.filter((p) => !p.archived).toSorted((a, b) => a.name.localeCompare(b.name));
    return [
      { vista: "hoje", rotulo: "hoje", sep: false },
      { vista: "inbox", rotulo: "inbox", sep: false },
      ...porOrdem.map((a, i): AbaVista => ({ vista: areaVista(a.id), rotulo: a.name.toLowerCase(), sep: i === 0 })),
      ...abertos.map((p, i): AbaVista => ({ vista: projetoVista(p.id), rotulo: p.name.toLowerCase(), sep: i === 0 })),
    ];
  }, [areas, projetos]);

  const contagens = useMemo(() => {
    const mapa = new Map<string, number>();
    for (const aba of abas) mapa.set(idVista(aba.vista), conjunto(aba.vista, vivas).filter((t) => !t.feita).length);
    return mapa;
  }, [abas, vivas]);

  const mapaChecks = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const c of checks) {
      if (c.deleted_at !== null) continue;
      const dias = m.get(c.habit_id) ?? [];
      if (!dias.includes(c.day)) dias.push(c.day);
      m.set(c.habit_id, dias);
    }
    return m;
  }, [checks]);
  const habitosDoDia = useMemo(() => vistasDeHabitos(estado?.habits ?? [], hojeISO, (id) => mapaChecks.get(id) ?? SEM_DIAS).filter((v) => v.cabe && !v.habito.archived), [estado?.habits, hojeISO, mapaChecks]);

  const aguaHoje = useMemo(() => registrosDoDia(registros, hojeISO), [registros, hojeISO]);
  const meta = metaMl(estado?.registro_metas ?? []);
  const total = totalMl(aguaHoje);
  const golesHoje = useMemo(() => goles(aguaHoje, offset), [aguaHoje, offset]);
  const serieAgua = useMemo(() => serieDeAgua(registros, hojeISO, meta), [registros, hojeISO, meta]);

  const dinheiro = useMemo(() => (estado === undefined ? null : resumoDoMes(hojeISO.slice(0, 7), estado.transactions, estado.categories, estado.budgets)), [estado, hojeISO]);
  const metasPct = dinheiro?.metasPct ?? null;
  const amanha = useMemo(() => (estado === undefined ? [] : vencemAmanha(estado.recurring_transactions, estado.transactions, hojeISO)), [estado, hojeISO]);
  const naLista = useMemo(() => abertasDeCompra(estado?.shopping_items ?? []).filter((i) => i.checked_at === null).length, [estado?.shopping_items]);

  const nomeDaArea = useCallback((id: string) => areas.find((a) => a.id === id)?.name ?? "", [areas]);
  const nomeDoProjeto = useCallback((id: string) => projetos.find((p) => p.id === id)?.name ?? "", [projetos]);

  const avisar = useCallback((sinal: string, texto: string, desfazer?: () => void) => {
    setAviso({ sinal, texto, ...(desfazer === undefined ? {} : { desfazer }) });
  }, []);

  const falhar = useCallback(
    (erro: unknown) => {
      const codigo = erro instanceof ErroApi ? erro.codigo : "sem_resposta";
      avisar("×", `erro: ${codigo.replace("_", " ")}`);
    },
    [avisar],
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

  const capturar = async (captura: Captura): Promise<CapturaFeita | null> => {
    let feita: CapturaFeita | null = null;
    const alvo = rota === "tarefas" ? destinoDaCaptura(vista, captura) : destinoDaCaptura("hoje", captura);
    const deuCerto = await executar(async () => {
      const tarefa = await api.criar(token, { id: uuidv7(), title: captura.title, due_at: captura.due_at, notes: "", ...alvo, pinned: false, recurrence: null });
      aplicar(tarefa);
      setNovas((ids) => [...ids, tarefa.id]);
      window.setTimeout(() => setNovas((ids) => ids.filter((x) => x !== tarefa.id)), 1000);
      const vencimento = captura.due_at === null ? null : (doIso(captura.due_at) ?? null);
      const hora = vencimento !== null && temHora(vencimento, offset) ? hhmm(vencimento, offset) : null;
      const destino = rota === "tarefas" && typeof vista === "object" ? (abas.find((a) => idVista(a.vista) === idVista(vista))?.rotulo ?? "área") : alvo.inbox ? "inbox" : "hoje";
      feita = { tarefa, destino, hora };
      avisar("+", `capturada · ${destino}${hora !== null ? ` · ${hora}` : ""}`, () => {
        void executar(async () => {
          antesFlip.current = fotografar();
          await api.excluir(token, tarefa.id);
          aplicar({ ...tarefa, deleted_at: new Date().toISOString() });
        });
      });
    });
    return deuCerto ? feita : null;
  };

  const reabrir = async (id: string): Promise<boolean> =>
    executar(async () => {
      aplicar(await api.reabrir(token, id));
      setSel(id);
      setFoco(id);
    });

  const alternar = async (id: string, origem?: Element | null): Promise<void> => {
    if (estagios[id] !== undefined || saindo.includes(id)) return;
    const v = vivas.find((x) => x.tarefa.id === id);
    if (v === undefined) return;
    if (v.feita) {
      await reabrir(id);
      return;
    }
    const caixa = (origem ?? document.querySelector(`.tarefa[data-id="${id}"] .caixa`))?.getBoundingClientRect();
    if (caixa !== undefined) pixels.estourar(caixa.left + caixa.width / 2, caixa.top + caixa.height / 2);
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
      avisar("✓", "tarefa concluída", () => {
        void reabrir(id);
      });
      if (doDia.length > 0 && doDia.every((x) => x.feita || x.tarefa.id === id)) pixels.chuva();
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
    const antes = detalheDe(anterior);
    await sairDaLista(
      id,
      async () => {
        await gravarDetalhe(anterior, adiada(antes, hojeISO, agora));
        return api.editar(token, id, { due_at: paraIso(somaDias(dia.inicio, 1, offset)), pinned: false });
      },
      () =>
        avisar("→", "adiada para amanhã", () => {
          void executar(async () => {
            aplicar(await api.editar(token, id, { due_at: anterior.due_at, pinned: anterior.pinned }));
            await gravarDetalhe(anterior, antes);
          });
        }),
    );
  };

  const detalheDe = (t: Tarefa): DetalhePut => detalheVivo(estado?.task_details.find((d) => d.id === idDoDetalhe(t)), t);

  const gravarDetalhe = async (t: Tarefa, novo: DetalhePut): Promise<void> => {
    aplicarLinha(client, token, "task_details", await api.gravarDetalhe(token, idDoDetalhe(t), novo));
    refrescar(client, token);
  };

  const acoesDoPlano: AcoesDoPlano = {
    detalhar: (t, novo, sinal, texto) =>
      executar(async () => {
        await gravarDetalhe(t.tarefa, novo);
        if (sinal !== undefined && texto !== undefined) avisar(sinal, texto, () => void executar(() => gravarDetalhe(t.tarefa, t.detalhe)).then(() => setAviso(null)));
      }),
    mudar: (t, patch, texto) =>
      executar(async () => {
        aplicar(await api.editar(token, t.tarefa.id, patch));
        avisar("→", texto, () => {
          void executar(async () => {
            aplicar(await api.editar(token, t.tarefa.id, reverso(patch, t.tarefa)));
            await gravarDetalhe(t.tarefa, t.detalhe);
            setAviso(null);
          });
        });
      }),
    concluir: (t, texto, compra) =>
      executar(async () => {
        const item = compra === undefined ? null : await api.criarCompra(token, compra);
        if (item !== null) aplicarLinha(client, token, "shopping_items", item);
        aplicar(await api.concluir(token, t.tarefa.id, offset));
        avisar("✓", texto, () => {
          void executar(async () => {
            aplicar(await api.reabrir(token, t.tarefa.id));
            await gravarDetalhe(t.tarefa, t.detalhe);
            if (item !== null) {
              await api.excluirCompra(token, item.id);
              aplicarLinha(client, token, "shopping_items", { ...item, deleted_at: new Date().toISOString() });
            }
            setAviso(null);
          });
        });
      }),
    excluir: (t, texto) =>
      executar(async () => {
        await api.excluir(token, t.tarefa.id);
        aplicar({ ...t.tarefa, deleted_at: new Date().toISOString() });
        avisar("×", texto, () => {
          void executar(async () => {
            const nova = await criarCopia(t.tarefa);
            aplicar(nova);
            await gravarDetalhe(nova, { ...t.detalhe, occurrence: nova.series_id === null ? null : nova.id });
            setAviso(null);
          });
        });
      }),
    guardarDia: (campos, texto) =>
      executar(async () => {
        aplicarLinha(client, token, "day_plans", await api.gravarDia(token, hojeISO, campos));
        refrescar(client, token);
        avisar("✓", texto);
      }),
  };

  const mover = async (id: string, area: string): Promise<void> => {
    if (estagios[id] !== undefined || saindo.includes(id)) return;
    const anterior = vivas.find((x) => x.tarefa.id === id)?.tarefa;
    if (anterior === undefined) return;
    await sairDaLista(
      id,
      () => api.editar(token, id, { area_id: area, inbox: false }),
      () =>
        avisar("→", `movida para ${nomeDaArea(area)}`, () => {
          void executar(async () => {
            aplicar(await api.editar(token, id, { area_id: anterior.area_id, inbox: true }));
          });
        }),
    );
  };

  const alterar = async (id: string, patch: TarefaPatch, rotulo: string): Promise<void> => {
    const anterior = vivas.find((x) => x.tarefa.id === id)?.tarefa;
    if (anterior === undefined) return;
    const otimista: Tarefa = { ...anterior, ...patch };
    antesFlip.current = fotografar();
    aplicarTarefa(client, token, otimista);
    const ficou = conjunto(vista, [paraVista(otimista, dia, areaDoProjeto)]).length === 1;
    const deuCerto = await executar(async () => {
      aplicar(await api.editar(token, id, patch));
      if (!ficou || rotulo.startsWith("movida")) passarAVez(id);
    });
    if (!deuCerto) {
      aplicar(anterior);
      return;
    }
    if (ficou && !rotulo.startsWith("movida")) {
      setSalvo(Date.now());
      return;
    }
    avisar("→", rotulo, () => {
      void executar(async () => {
        aplicar(await api.editar(token, id, reverso(patch, anterior)));
        setSel(id);
        setFoco(id);
      });
    });
  };

  const criarCopia = (t: Tarefa) =>
    api.criar(token, { id: uuidv7(), title: t.title, notes: t.notes, area_id: t.area_id, project_id: t.project_id, inbox: t.inbox, pinned: t.pinned, due_at: t.due_at, recurrence: t.recurrence });

  const duplicar = async (id: string): Promise<void> => {
    const original = vivas.find((x) => x.tarefa.id === id)?.tarefa;
    if (original === undefined) return;
    await executar(async () => {
      const copia = await criarCopia(original);
      aplicar(copia);
      setNovas((ids) => [...ids, copia.id]);
      window.setTimeout(() => setNovas((ids) => ids.filter((x) => x !== copia.id)), 1000);
      avisar("+", "tarefa duplicada", () => {
        void executar(async () => {
          antesFlip.current = fotografar();
          await api.excluir(token, copia.id);
          aplicar({ ...copia, deleted_at: new Date().toISOString() });
        });
      });
    });
  };

  const excluir = async (id: string): Promise<void> => {
    const anterior = vivas.find((x) => x.tarefa.id === id)?.tarefa;
    if (anterior === undefined || estagios[id] !== undefined || saindo.includes(id)) return;
    const deuCerto = await executar(async () => {
      antesFlip.current = fotografar();
      await api.excluir(token, id);
      aplicar({ ...anterior, deleted_at: new Date().toISOString() });
      passarAVez(id);
    });
    if (!deuCerto) return;
    avisar("×", "tarefa excluída", () => {
      void executar(async () => {
        const nova = await criarCopia(anterior);
        aplicar(nova);
        setSel(nova.id);
        setFoco(nova.id);
      });
    });
  };

  const beber = (ml: number) => {
    void executar(async () => {
      const r = await api.criarRegistro(token, { id: uuidv7(), kind: "agua", value: ml, unit: "ml", notes: "", day: hojeISO, recorded_at: paraIso(Date.now()) });
      aplicarLinha(client, token, "registros", r);
      refrescar(client, token);
      avisar("+", `${ml} ml · ${litros(total + ml)} de ${litros(meta)} l`, () => {
        void executar(async () => {
          await api.excluirRegistro(token, r.id);
          aplicarLinha(client, token, "registros", { ...r, deleted_at: new Date().toISOString() });
        });
      });
    });
  };

  const apagarGole = (id: string) => {
    const r = aguaHoje.find((x) => x.id === id);
    if (r === undefined) return;
    void executar(async () => {
      await api.excluirRegistro(token, id);
      aplicarLinha(client, token, "registros", { ...r, deleted_at: new Date().toISOString() });
      avisar("×", `${r.value ?? 0} ml apagados`, () => {
        void executar(async () => {
          const novo = await api.criarRegistro(token, { id: uuidv7(), kind: "agua", value: r.value, unit: r.unit, notes: r.notes, day: r.day, recorded_at: r.recorded_at });
          aplicarLinha(client, token, "registros", novo);
        });
      });
    });
  };

  const definirMeta = (ml: number) => {
    if (ml === meta) return;
    void executar(async () => {
      const m = await api.definirMeta(token, "agua", ml);
      aplicarLinha(client, token, "registro_metas", m);
      avisar("→", `meta de água · ${litros(ml)} l`);
    });
  };

  const alternarHabito = (id: string) => {
    const v = habitosDoDia.find((h) => h.habito.id === id);
    if (v === undefined) return;
    void executar(async () => {
      if (v.feita) {
        await api.desmarcarHabito(token, id, hojeISO);
        const c = checks.find((x) => x.habit_id === id && x.day === hojeISO && x.deleted_at === null);
        if (c !== undefined) aplicarLinha(client, token, "habit_checks", { ...c, deleted_at: new Date().toISOString() });
        avisar("←", "dia desmarcado");
      } else {
        const c = await api.marcarHabito(token, id, hojeISO);
        aplicarLinha(client, token, "habit_checks", c);
        avisar("✓", `${v.habito.title} · série de ${v.serie + 1}`);
      }
      refrescar(client, token);
    });
  };

  const selecionar = useCallback((id: string, rolar: boolean) => {
    setSel(id);
    setFoco(id);
    if (rolar) document.querySelector(`.tarefa[data-id="${id}"]`)?.scrollIntoView({ block: "center", behavior: REDUZ ? "auto" : "smooth" });
  }, []);

  const irRota = useCallback((nova: Rota) => {
    acoesDoModulo.current = null;
    setRota(nova);
    setSel(null);
    setFoco(null);
    setAviso(null);
    if (window.location.hash !== `#${nova}`) window.history.replaceState(null, "", `#${nova}`);
  }, []);

  const trocarRota = (nova: Rota) => {
    if (nova === rota) return;
    const doc = document as Document & { startViewTransition?: (f: () => void) => unknown };
    if (!REDUZ && doc.startViewTransition !== undefined) doc.startViewTransition(() => irRota(nova));
    else irRota(nova);
  };

  const irPara = (nova: Vista) => {
    setCompras(false);
    if (compras) setAviso(null);
    if (idVista(nova) === idVista(vista)) return;
    setVista(nova);
    const lista = conjunto(nova, vivas);
    const id = (lista.find((t) => !t.feita) ?? lista[0])?.tarefa.id ?? null;
    setSel(id);
    setFoco(id);
  };

  const abrirTarefa = (id: string) => {
    const t = vivas.find((x) => x.tarefa.id === id);
    if (t === undefined) return;
    const destino: Vista = conjunto("hoje", [t]).length === 1 ? "hoje" : t.inbox ? "inbox" : t.area !== null ? areaVista(t.area) : "hoje";
    setVista(destino);
    setCompras(false);
    trocarRota("tarefas");
    window.setTimeout(() => selecionar(id, true), 60);
  };

  const rotuloDaTarefa = useCallback(
    (t: Tarefa): string => {
      if (t.status === "done") return "feita";
      const v = paraVista(t, dia, areaDoProjeto);
      return [v.inbox ? "inbox" : v.area === null ? "tarefa" : nomeDaArea(v.area).toLowerCase(), v.atraso ?? v.quando ?? v.hora].filter((x) => x !== null && x !== "").join(" · ");
    },
    [dia, areaDoProjeto, nomeDaArea],
  );

  const abrirAchado = (a: Achado) => {
    setJanela(null);
    if (a.tipo === "lancamento") {
      setAlvo(a.id);
      trocarRota("dinheiro");
    } else if (a.tipo === "compra") {
      trocarRota("tarefas");
      setCompras(true);
    } else if (a.tipo === "habito") {
      trocarRota("corpo");
      window.setTimeout(() => selecionar(a.id, true), 60);
    } else if (vivas.some((v) => v.tarefa.id === a.id)) {
      abrirTarefa(a.id);
    } else {
      const t = tarefasBrutas.find((x) => x.id === a.id);
      if (t === undefined) return;
      if (rota === "corpo") trocarRota("inicio");
      const quando = t.completed_at === null ? null : (doIso(t.completed_at) ?? null);
      avisar("✓", `${t.title} · feita${quando === null ? "" : ` em ${rotuloDoDia(diaLocal(quando, offset), hojeISO)}`}`, () => void reabrir(t.id));
    }
  };

  useEffect(() => {
    if (rota !== "tarefas") return;
    if (sel !== null && visiveis.some((t) => t.tarefa.id === sel)) return;
    const id = (visiveis.find((t) => !t.feita) ?? visiveis[0])?.tarefa.id ?? null;
    setSel(id);
    setFoco(id);
  }, [visiveis, sel, rota]);

  useLayoutEffect(() => {
    aplicarFlip(antesFlip.current);
    antesFlip.current = null;
  }, [vivas]);

  const erro = consulta.error;
  const recusado = erro instanceof ErroApi && erro.status === 401;
  useEffect(() => {
    if (recusado) sair();
  }, [recusado, sair]);

  const atalhos = useRef<Atalhos | null>(null);
  atalhos.current = {
    alternar: (id) => void alternar(id),
    selecionar: (id) => selecionar(id, true),
    irRota: trocarRota,
    alterar: (id, patch, rotulo) => void alterar(id, patch, rotulo),
    excluir: (id) => void excluir(id),
    sel,
    foco,
    visiveis,
    rota,
    acoes: acoesDoModulo,
    compras,
    buscar: () => setJanela("busca"),
  };

  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => {
      const atual = atalhos.current;
      if (atual === null) return;
      const alvo = e.target instanceof HTMLElement ? e.target : null;
      const digitando = alvo !== null && (alvo.tagName === "INPUT" || alvo.tagName === "TEXTAREA" || alvo.isContentEditable);
      if (document.querySelector("dialog[open]") !== null) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        atual.buscar();
        return;
      }
      if (digitando || e.metaKey || e.ctrlKey || e.altKey) return;
      const noBotao = alvo !== null && alvo.tagName === "BUTTON";
      const lista = (atual.rota === "tarefas" && !atual.compras) || atual.rota === "corpo";
      if (/^[1-4]$/.test(e.key)) {
        const r = ROTAS[Number(e.key) - 1];
        if (r !== undefined) atual.irRota(r.rota);
      } else if (e.key === "n" || e.key === "N") {
        if (entrada.current === null) return;
        e.preventDefault();
        entrada.current.focus();
      } else if (e.key === "/") {
        e.preventDefault();
        atual.buscar();
      } else if (!lista) {
        return;
      } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const linhas = [...document.querySelectorAll<HTMLElement>(".tarefa")];
        const i = linhas.findIndex((l) => l.dataset.id === atual.sel);
        const proxima = linhas[Math.max(0, Math.min(linhas.length - 1, i + (e.key === "ArrowDown" ? 1 : -1)))];
        if (proxima?.dataset.id !== undefined) atual.selecionar(proxima.dataset.id);
      } else if (e.key === "Enter") {
        if (!noBotao && atual.sel !== null) {
          if (atual.rota === "corpo") atual.acoes.current?.alternar(atual.sel);
          else atual.alternar(atual.sel);
        }
      } else if (atual.sel !== null && atual.foco === atual.sel && (atual.rota === "corpo" ? (atual.acoes.current?.existe(atual.sel) ?? false) : atual.visiveis.some((t) => t.tarefa.id === atual.sel))) {
        const chave = e.key.toLowerCase();
        if (chave === "e") {
          e.preventDefault();
          window.dispatchEvent(new CustomEvent(EVENTO_ATALHO, { detail: "nota" }));
        } else if (chave === "d") {
          e.preventDefault();
          window.dispatchEvent(new CustomEvent(EVENTO_ATALHO, { detail: atual.rota === "corpo" ? "frequencia" : "quando" }));
        } else if (chave === "t") {
          e.preventDefault();
          window.dispatchEvent(new CustomEvent(EVENTO_ATALHO, { detail: "titulo" }));
        } else if (chave === "p" && atual.rota === "tarefas") {
          e.preventDefault();
          atual.alterar(atual.sel, { pinned: !atual.visiveis.find((t) => t.tarefa.id === atual.sel)?.tarefa.pinned }, "");
        } else if (e.key === "Backspace" || e.key === "Delete") {
          e.preventDefault();
          if (atual.rota === "corpo") atual.acoes.current?.excluir(atual.sel);
          else atual.excluir(atual.sel);
        }
      }
    };
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, []);

  useEffect(() => {
    const aoHash = () => {
      const nova = lerRota();
      if (nova !== atalhos.current?.rota) irRota(nova);
    };
    window.addEventListener("hashchange", aoHash);
    return () => window.removeEventListener("hashchange", aoHash);
  }, [irRota]);

  const aoPassar = (id: string) => {
    if (id === foco || editandoNoPainel()) return;
    window.clearTimeout(previa.current);
    previa.current = window.setTimeout(() => setFoco(id), 70);
  };
  const aoSairDaLista = () => {
    window.clearTimeout(previa.current);
    setFoco(sel);
  };

  const capturarComando = async (texto: string, captura: Captura | null): Promise<CapturaFeita | null> => {
    if (modulo === "habitos") {
      const deuCerto = (await acoesDoModulo.current?.capturar(texto)) ?? false;
      return deuCerto ? { tarefa: null, destino: "hábitos", hora: null, confirmacao: "✓ hábito criado · diária" } : null;
    }
    return captura === null ? null : capturar(captura);
  };

  const partes = partesLocais(agora, offset);
  const agoraMin = partes.hora * 60 + partes.minuto;
  const proxima = proximaTarefa(doDia, agoraMin);
  const atrasadasHoje = doDia.filter((t) => !t.feita && t.classe === "atrasada");
  const letreiro: ReactNode[] = [
    atrasadasHoje.length > 0 ? (
      <>
        <b>{`${atrasadasHoje.length} ${atrasadasHoje.length === 1 ? "atrasada" : "atrasadas"}`}</b> — {atrasadasHoje[0]?.titulo}
      </>
    ) : (
      <b>nada atrasado</b>
    ),
    proxima !== null && proxima.hora !== null ? (
      <>
        próxima <b>{proxima.hora}</b> {proxima.titulo}
      </>
    ) : (
      "agenda livre"
    ),
    <>
      água <b>{litros(total)}</b> / {litros(meta)} l
    </>,
    <>
      hábitos <b>{`${habitosDoDia.filter((h) => h.feita).length}/${habitosDoDia.length}`}</b>
    </>,
    <>
      inbox <b>{caixaDeEntrada.length}</b> {caixaDeEntrada.length === 1 ? "nota" : "notas"}
    </>,
    ...(metasPct === null
      ? []
      : [
          <>
            metas <b>{`${metasPct}%`}</b>
          </>,
        ]),
    ...(dinheiro === null ? [] : metasPerto(dinheiro)).slice(0, 2).map((g) => (
      <>
        meta de {g.categoria.name.toLowerCase()} <b>{`${Math.round(pct(g) * 100)}%`}</b>
      </>
    )),
    ...amanha.map((r) => (
      <>
        amanhã vence <b>{r.description}</b>
      </>
    )),
  ];

  const comando = (simples: boolean) => (
    <Comando entrada={entrada} offset={offset} dia={dia} aviso={aviso} ocupado={pendentes > 0} simples={simples} {...(simples ? { exemplos: EXEMPLOS_HABITOS } : {})} aoCapturar={capturarComando} />
  );

  const [linhasBoot, setLinhasBoot] = useState<string[] | null>(null);
  useEffect(() => {
    if (estado === undefined || linhasBoot !== null) return;
    setLinhasBoot([
      "anota/os · sprawl",
      `sync · ${estado.tasks.length} tarefas · ${estado.habits.length} hábitos`,
      `cursor do servidor · ${estado.cursor.slice(0, 19)}`,
      `hoje · ${doDia.filter((t) => !t.feita).length} abertas · ${atrasadasHoje.length} atrasadas`,
      `água · ${litros(total)} de ${litros(meta)} l`,
      "sintonizando canal ........... ok",
    ]);
  }, [estado, linhasBoot, doDia, atrasadasHoje.length, total, meta]);

  const focoVista = visiveis.find((t) => t.tarefa.id === foco) ?? null;
  const nomeDaVista = typeof vista === "string" ? vista : vista.tipo === "area" ? nomeDaArea(vista.id).toLowerCase() : nomeDoProjeto(vista.id).toLowerCase();
  const abertasDaVista = visiveis.filter((t) => !t.feita).length;

  let tela: ReactNode = null;
  if (estado !== undefined && rota === "inicio") {
    tela = (
      <Inicio
        agora={agora}
        offset={offset}
        inicioDoDia={dia.inicio}
        doDia={doDia}
        tarefas={tarefasBrutas}
        inbox={caixaDeEntrada}
        habitos={habitosDoDia}
        agua={{ total, meta, copos: golesHoje.length, ultimo: golesHoje[golesHoje.length - 1]?.hora ?? null, serie: serieAgua }}
        nomeDaArea={nomeDaArea}
        sincronizadoEm={consulta.dataUpdatedAt}
        comando={comando(false)}
        aoConcluir={(id) => void alternar(id, document.querySelector(`[data-plano="${id}"] .p-bt`) ?? document.querySelector(".heroi .pilula-acao"))}
        aoAbrir={abrirTarefa}
        aoInbox={() => {
          setVista("inbox");
          trocarRota("tarefas");
        }}
        aoHabito={alternarHabito}
        aoBeber={beber}
        aoSemana={() => setJanela("semana")}
        sugestao={cronometro !== null ? `${minutosESegundos(Math.max(0, Math.ceil((cronometro.fim - agora) / 1000)))} · ${cronometro.titulo}` : (sugestaoDe(estado, agora, offset, hojeISO)?.tarefa.title ?? null)}
        aoPlano={(m) => {
          setAviso(null);
          setPlano(m);
        }}
      />
    );
  } else if (estado !== undefined && rota === "tarefas") {
    tela = (
      <section className={`tela t-tarefas${compras ? " com-compras" : ""}`} data-tela="tarefas">
        <aside className="lat">
          <p className="mono lat-rot">vistas</p>
          <nav className="abas" id="abas" aria-label="Vistas">
            {abas.map((aba) => {
              const id = idVista(aba.vista);
              const ativa = !compras && id === idVista(vista);
              return (
                <button key={id} type="button" className={`aba${ativa ? " is-ativa" : ""}${aba.sep ? " aba-sep" : ""}`} data-vista={id} aria-current={ativa ? "true" : undefined} onClick={() => irPara(aba.vista)}>
                  <span className="aba-t">{aba.rotulo}</span>
                  <span className="aba-n">{dois(contagens.get(id) ?? 0)}</span>
                </button>
              );
            })}
            <button type="button" className={`aba aba-sep${compras ? " is-ativa" : ""}`} data-vista="compras" aria-current={compras ? "true" : undefined} onClick={() => setCompras(true)}>
              <span className="aba-t">lista de compras</span>
              <span className="aba-n">{dois(naLista)}</span>
            </button>
          </nav>
          <p className="mono lat-dica">
            <kbd>↑</kbd>
            <kbd>↓</kbd> escolhe <kbd>enter</kbd> conclui <kbd>n</kbd> anota
          </p>
        </aside>
        {compras ? (
          <Compras token={token} client={client} estado={estado} hoje={hojeISO} aviso={aviso} executar={executar} avisar={avisar} />
        ) : (
          <>
        <div className="coluna">
          <Contador
            kicker={`tarefas · ${nomeDaVista}`}
            titulo={nomeDaVista}
            abertas={abertasDaVista}
            total={visiveis.length}
            atrasadas={visiveis.filter((t) => !t.feita && t.classe === "atrasada").length}
          />
          {comando(false)}
          <Grupos
            vista={vista}
            grupos={gruposDaVista}
            areas={areas}
            projetos={projetos}
            sel={sel}
            eco={null}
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
        <Painel
          foco={focoVista}
          ficha={foco === sel}
          indice={focoVista === null ? null : visiveis.indexOf(focoVista) + 1}
          nomeDaArea={nomeDaArea}
          nomeDoProjeto={nomeDoProjeto}
          ocupado={pendentes > 0}
          areas={areas}
          projetos={projetos}
          dia={dia}
          offset={offset}
          salvo={salvo}
          aoConcluir={(id) => void alternar(id)}
          aoReabrir={(id) => void reabrir(id)}
          aoAdiar={(id) => void adiar(id)}
          detalhe={detalheDe}
          aoDetalhar={(t, campos) =>
            void executar(async () => {
              await gravarDetalhe(t, { ...detalheDe(t), ...campos });
              setSalvo(Date.now());
            })
          }
          aoAlterar={(id, patch, rotulo) => void alterar(id, patch, rotulo)}
          aoDuplicar={(id) => void duplicar(id)}
          aoExcluir={(id) => void excluir(id)}
        />
          </>
        )}
      </section>
    );
  } else if (estado !== undefined && rota === "corpo") {
    tela = (
      <section className="tela t-corpo" data-tela="corpo">
        <Agua total={total} meta={meta} goles={golesHoje} porHora={porHora(aguaHoje, offset)} serie={serieAgua} agoraMin={agoraMin} aoBeber={beber} aoApagar={apagarGole} aoMeta={definirMeta} />
        <div className="corpo-habitos">
          <ModuloHabitos
            token={token}
            client={client}
            areas={areas}
            habitos={estado.habits}
            checks={estado.habit_checks}
            hoje={hojeISO}
            agora={agora}
            offset={offset}
            sel={sel}
            foco={foco}
            acoes={acoesDoModulo}
            executar={executar}
            falhar={falhar}
            avisar={avisar}
            salvo={salvo}
            aoSalvar={() => setSalvo(Date.now())}
            aoSelecionar={(id) => {
              setSel(id);
              setFoco(id);
            }}
            aoPassar={(id) => setFoco(id)}
            aoSairDaLista={aoSairDaLista}
            sincronizadoEm={consulta.dataUpdatedAt}
            semConexao={consulta.isError && !recusado}
          >
            {comando(true)}
          </ModuloHabitos>
        </div>
      </section>
    );
  } else if (estado !== undefined) {
    tela = <Dinheiro token={token} client={client} estado={estado} hoje={hojeISO} offset={offset} aviso={aviso} executar={executar} avisar={avisar} alvo={alvo} aoAbrirAlvo={() => setAlvo(null)} />;
  }

  return (
    <>
      <Icones />
      <Camadas cortina={null} />
      <div className={`sprawl rota-${rota}`}>
        <Pilula rota={rota} aoIr={trocarRota} letreiro={letreiro} marcas={{ tarefas: atrasadasHoje.length > 0, corpo: total < meta }} entrar={entrouMarca} aoBuscar={() => setJanela("busca")} />
        {tela}
        {janela === "busca" && estado !== undefined && <Busca estado={estado} hoje={hojeISO} rotuloDaTarefa={rotuloDaTarefa} aoFechar={() => setJanela(null)} aoAbrir={abrirAchado} />}
        {plano !== null && estado !== undefined && (
          <Plano estado={estado} modo={plano} agora={agora} offset={offset} hoje={hojeISO} aviso={aviso} cronometro={cronometro} acoes={acoesDoPlano} aoModo={setPlano} aoCronometro={setCronometro} aoFechar={() => setPlano(null)} />
        )}
        {janela === "semana" && estado !== undefined && <ResumoSemana estado={estado} hoje={hojeISO} offset={offset} aoFechar={() => setJanela(null)} />}
        <p className="sync-canto mono" aria-live="polite">
          {consulta.isError && !recusado ? "sem conexão" : pendentes > 0 ? "salvando…" : "sync ok"}
          <button type="button" className="sair" onClick={sair}>
            sair
          </button>
        </p>
      </div>
      {!aberto && (
        <Abertura
          linhas={linhasBoot}
          erro={consulta.isError && !recusado && estado === undefined ? "o servidor não respondeu" : undefined}
          aoTentar={() => void consulta.refetch()}
          aoSair={sair}
          aoTerminar={() => {
            setAberto(true);
            setEntrouMarca(true);
            document.documentElement.classList.add("pronto");
          }}
        />
      )}
    </>
  );
}
