import { useQueryClient } from "@tanstack/react-query";
import { contaHabitual, diaLocal, doIso, inicioDoDiaLocal, localParaMs, minutosDe, MS_DIA, paraIso, partesLocais, somaDias, uuidv7, type Area, type Captura, type DetalhePut, type HabitoCheck, type Projeto, type Registro, type Tarefa, type TarefaPatch } from "@anota/shared";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { Abertura, type TextosDaAbertura } from "./Abertura";
import { goles, litros, metaMl, registrosDoDia, serieDeAgua, totalMl } from "./aguaVista";
import { api, ErroApi, tzLocal } from "./api";
import { Barra, ROTAS, type Rota } from "./Barra";
import { Busca, type Achado } from "./Busca";
import { Camadas, faiscas, pixels } from "./camadas";
import { AvisoGeral, JanelaCaptura, type LeitorDeCaptura } from "./Captura";
import { lerCaptura, type Leitura } from "./capturaVista";
import { abertasDeCompra } from "./Compras";
import { Carreira, SECOES_DA_CARREIRA, type SecaoDaCarreira } from "./Carreira";
import type { Aviso, Estagio } from "./comum";
import { Corpo } from "./Corpo";
import { Dinheiro, SECOES, type Secao } from "./Dinheiro";
import { QuantoVeio } from "./DinheiroForm";
import { contaVariavel, futuro, livreAte, reais, rotuloDoDia, saldoDaConta, type ContaVariavel } from "./dinheiroVista";
import { aplicarFlip, esperar, fotografar, REDUZ, useAgora } from "./efeitos";
import { aplicarLinha, aplicarTarefa, refrescar, useEstado } from "./estado";
import { definirFavicon } from "./estrela";
import { vistasDeHabitos } from "./habitosVista";
import { Inicio } from "./Inicio";
import type { Barra as Marca } from "./instrumentos/barra";
import { Plano, sugestaoDe, type AcoesDoPlano, type Cronometro, type ModoDoPlano } from "./Plano";
import { adiada, detalheVivo, idDoDetalhe, montarTodas } from "./planoVista";
import { JanelaPomodoro, relogio, usePomodoro } from "./Pomodoro";
import { focosDoCiclo, inteiro, pausar, type Pomodoro as EstadoDoPomodoro } from "./pomodoroVista";
import { ResumoSemana } from "./ResumoSemana";
import { Tarefas, type AreaFiltrada } from "./Tarefas";
import { conjunto, concluidaHoje, dataCurta, destinoDaCaptura, grupos, hhmm, naArea, paraVista, saudacao, SEM_AREA, semArea, temHora, type Dia, type TarefaVista, type Vista } from "./vista";

const EVENTO_ATALHO = "anota-editar";
const SEM_TAREFAS: Tarefa[] = [];
const SEM_AREAS: Area[] = [];
const SEM_PROJETOS: Projeto[] = [];
const SEM_REGISTROS: Registro[] = [];
const SEM_CHECKS: HabitoCheck[] = [];
const SEM_DIAS: readonly string[] = [];

interface Atalhos {
  alternar: (id: string) => void;
  alterar: (id: string, patch: TarefaPatch, rotulo: string) => void;
  duplicar: (id: string) => void;
  excluir: (id: string) => void;
  selecionar: (id: string) => void;
  abrirFicha: (aberta: boolean) => void;
  irRota: (rota: Rota) => void;
  sel: string | null;
  ficha: boolean;
  visiveis: TarefaVista[];
  rota: Rota;
  lista: boolean;
  buscar: () => void;
  anotar: () => void;
  focar: () => void;
  beber: () => void;
}

function lerHash(): { rota: Rota; secao: Secao; aba: SecaoDaCarreira } {
  const [r, s] = window.location.hash.replace("#", "").split("/");
  return { rota: ROTAS.find((x) => x.rota === r)?.rota ?? "inicio", secao: SECOES.find(([x]) => x === s)?.[0] ?? "extrato", aba: SECOES_DA_CARREIRA.find(([x]) => x === s)?.[0] ?? "plano" };
}

function reverso(patch: TarefaPatch, anterior: Tarefa): TarefaPatch {
  return Object.fromEntries(Object.keys(patch).map((chave) => [chave, anterior[chave as keyof Tarefa]]));
}

function semEntrada(estagios: Record<string, Estagio>, id: string): Record<string, Estagio> {
  return Object.fromEntries(Object.entries(estagios).filter(([chave]) => chave !== id));
}

export function Sprawl({ token, sair }: { token: string; sair: () => void }) {
  const client = useQueryClient();
  const consulta = useEstado(token);
  const offset = tzLocal();
  const agora = useAgora(1000);
  const inicio = inicioDoDiaLocal(agora, offset);
  const dia: Dia = useMemo(() => ({ inicio, fim: inicio + MS_DIA, offset }), [inicio, offset]);
  const hojeISO = diaLocal(dia.inicio, offset);

  const [rota, setRota] = useState<Rota>(() => lerHash().rota);
  const [secao, setSecao] = useState<Secao>(() => lerHash().secao);
  const [aba, setAba] = useState<SecaoDaCarreira>(() => lerHash().aba);
  const [vista, setVista] = useState<Vista | "compras">("abertas");
  const [areaF, setAreaF] = useState<AreaFiltrada>(null);
  const [pergunta, setPergunta] = useState<{ conta: ContaVariavel; responder: (centavos: number | null | undefined) => void } | null>(null);
  const [janela, setJanela] = useState<"busca" | "semana" | "captura" | "pomodoro" | null>(null);
  const [alvo, setAlvo] = useState<string | null>(null);
  const [vagaAlvo, setVagaAlvo] = useState<string | null>(null);
  const [plano, setPlano] = useState<ModoDoPlano | null>(null);
  const [cronometro, setCronometro] = useState<Cronometro | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [ficha, setFicha] = useState(false);
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const [novas, setNovas] = useState<string[]>([]);
  const [saindo, setSaindo] = useState<string[]>([]);
  const [estagios, setEstagios] = useState<Record<string, Estagio>>({});
  const [pendentes, setPendentes] = useState(0);
  const [aberto, setAberto] = useState(false);

  const antesFlip = useRef<Map<string, DOMRect> | null>(null);
  const marca = useRef<Marca | null>(null);
  const edicoes = useRef(new Map<string, Promise<boolean>>());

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
  const temAba = useMemo(() => {
    const ativos = new Set(projetos.filter((p) => !p.archived).map((p) => p.id));
    return (id: string) => ativos.has(id);
  }, [projetos]);
  const vistas = useMemo(() => tarefas.map((t) => paraVista(t, dia, areaDoProjeto, temAba)), [tarefas, dia, areaDoProjeto, temAba]);
  const duracoes = useMemo(() => {
    const detalhes = new Map((estado?.task_details ?? []).map((d) => [d.id, d]));
    return new Map(tarefasBrutas.map((t) => [t.id, minutosDe(detalheVivo(detalhes.get(idDoDetalhe(t)), t), null)]));
  }, [estado?.task_details, tarefasBrutas]);
  const duracao = useCallback((id: string) => duracoes.get(id) ?? 25, [duracoes]);
  const vivas = useMemo(() => vistas.filter((v) => concluidaHoje(v, dia)), [vistas, dia]);
  const daVista = useMemo(() => (vista === "compras" ? [] : conjunto(vista, vivas)), [vista, vivas]);
  const visiveis = useMemo(() => daVista.filter((t) => naArea(t, areaF)), [daVista, areaF]);
  const doDia = useMemo(() => conjunto("hoje", vivas), [vivas]);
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
  const checksDe = useCallback((id: string) => mapaChecks.get(id) ?? SEM_DIAS, [mapaChecks]);
  const habitosDoDia = useMemo(() => vistasDeHabitos(estado?.habits ?? [], hojeISO, checksDe).filter((v) => v.cabe && !v.habito.archived), [estado?.habits, hojeISO, checksDe]);

  const aguaHoje = useMemo(() => registrosDoDia(registros, hojeISO), [registros, hojeISO]);
  const meta = metaMl(estado?.registro_metas ?? []);
  const total = totalMl(aguaHoje);
  const golesHoje = useMemo(() => goles(aguaHoje, offset), [aguaHoje, offset]);
  const serieAgua = useMemo(() => serieDeAgua(registros, hojeISO, meta), [registros, hojeISO, meta]);

  const saldo = useMemo(() => (estado?.accounts ?? []).reduce((s, c) => s + saldoDaConta(c.id, estado?.transactions ?? [], estado?.balance_adjustments ?? []), 0), [estado]);
  const serieDinheiro = useMemo(() => futuro(saldo, estado?.recurring_transactions ?? [], estado?.transactions ?? [], hojeISO), [saldo, estado?.recurring_transactions, estado?.transactions, hojeISO]);
  const livre = useMemo(() => livreAte(serieDinheiro), [serieDinheiro]);
  const naLista = useMemo(() => abertasDeCompra(estado?.shopping_items ?? []).filter((i) => i.checked_at === null).length, [estado?.shopping_items]);

  const nomeDaArea = useCallback((id: string) => areas.find((a) => a.id === id)?.name ?? "", [areas]);
  const nomeDoProjeto = useCallback((id: string) => projetos.find((p) => p.id === id)?.name ?? "", [projetos]);

  const avisar = useCallback((sinal: string, texto: string, desfazer?: () => void) => {
    setAviso({ sinal, texto, ...(desfazer === undefined ? {} : { desfazer }) });
  }, []);

  const [caiu, setCaiu] = useState(false);
  const falhar = useCallback(
    (erro: unknown, refazer?: () => void) => {
      if (erro instanceof ErroApi) {
        avisar("×", erro.status >= 500 ? "não salvou · erro no servidor" : `não salvou · ${erro.codigo.replaceAll("_", " ")}`, undefined);
        return;
      }
      setCaiu(true);
      setAviso({ sinal: "×", texto: "não salvou · sem rede", ...(refazer === undefined ? {} : { desfazer: refazer, acao: "tentar de novo" }) });
    },
    [avisar],
  );

  const executar = async (operacao: () => Promise<void>, refazer = false): Promise<boolean> => {
    setPendentes((n) => n + 1);
    try {
      await operacao();
      setCaiu(false);
      return true;
    } catch (erro) {
      falhar(erro, refazer ? () => void executar(operacao, true) : undefined);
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
    if (proximo === null) setFicha(false);
  };

  const guardarTarefaNova = async (id: string, captura: Captura, destino: { area_id: string | null; project_id: string | null; inbox: boolean }): Promise<Tarefa> => {
    const tarefa = await api.criar(token, { id, title: captura.title, due_at: captura.due_at, notes: "", ...destino, pinned: false, recurrence: null });
    aplicar(tarefa);
    setNovas((ids) => [...ids, tarefa.id]);
    window.setTimeout(() => setNovas((ids) => ids.filter((x) => x !== tarefa.id)), 1000);
    return tarefa;
  };

  const destinoDe = (l: Leitura): { nome: string; area_id: string | null; project_id: string | null; inbox: boolean } => {
    if (l.tipo === "gasto") return { nome: estado?.categories.find((c) => c.id === l.gasto.category_id)?.name.toLowerCase() ?? "dinheiro", area_id: null, project_id: null, inbox: false };
    if (rota === "tarefas" && areaF !== null && areaF !== SEM_AREA) return { nome: nomeDaArea(areaF).toLowerCase(), area_id: areaF, project_id: null, inbox: false };
    const d = destinoDaCaptura(rota === "tarefas" && vista !== "compras" ? vista : "hoje", l.captura);
    if (d.project_id !== null) return { ...d, nome: nomeDoProjeto(d.project_id).toLowerCase() };
    const due = l.captura.due_at === null ? null : (doIso(l.captura.due_at) ?? null);
    return { ...d, nome: due === null ? "sem data" : due >= dia.fim ? "próximas" : "hoje" };
  };

  const capturar = async (l: Leitura): Promise<boolean> => {
    const id = uuidv7();
    if (l.tipo === "gasto") {
      const conta = l.gasto.account_id ?? contaHabitual(estado?.transactions ?? [], l.gasto.category_id, estado?.accounts.filter((c) => !c.archived) ?? []);
      if (conta === null) return false;
      return executar(async () => {
        const novo = await api.criarLancamento(token, { ...l.gasto, account_id: conta, id, notes: "", reimbursable_by: null, reimbursed_on: null, card_statement: null });
        aplicarLinha(client, token, "transactions", novo);
        avisar("+", `lançado ${novo.kind === "income" ? "+" : "−"}${reais(novo.amount_cents)} · ${novo.description}`, () => {
          void executar(async () => {
            await api.excluirLancamento(token, novo.id);
            aplicarLinha(client, token, "transactions", { ...novo, deleted_at: new Date().toISOString() });
          }, true);
        });
      });
    }
    const { nome, ...destino } = destinoDe(l);
    return executar(async () => {
      const tarefa = await guardarTarefaNova(id, l.captura, destino);
      const vencimento = l.captura.due_at === null ? null : (doIso(l.captura.due_at) ?? null);
      const hora = vencimento !== null && temHora(vencimento, offset) ? ` · ${hhmm(vencimento, offset)}` : "";
      avisar("+", `anotado em ${nome}${hora}`, () => {
        void executar(async () => {
          antesFlip.current = fotografar();
          await api.excluir(token, tarefa.id);
          aplicar({ ...tarefa, deleted_at: new Date().toISOString() });
        }, true);
      });
    });
  };
  const leitor: LeitorDeCaptura = {
    dia,
    ler: (texto) => lerCaptura(texto, agora, offset, hojeISO, estado?.categories ?? [], estado?.accounts.filter((c) => !c.archived) ?? []),
    destino: (l) => destinoDe(l).nome,
    capturar,
  };

  const reabrir = async (id: string): Promise<boolean> =>
    executar(async () => {
      aplicar(await api.reabrir(token, id));
      if (rota === "tarefas") setSel(id);
    }, true);

  const pedirValor = (t: Tarefa): Promise<number | null | undefined> => {
    const conta = contaVariavel(detalheDe(t), estado?.recurring_transactions ?? [], estado?.transactions ?? []);
    if (conta === null) return Promise.resolve(null);
    return new Promise((resolver) =>
      setPergunta({
        conta,
        responder: (centavos) => {
          setPergunta(null);
          resolver(centavos);
        },
      }),
    );
  };

  const guardarValor = async (t: Tarefa, pago: number | null): Promise<void> => {
    const d = detalheDe(t);
    if (d.bill_id !== null && d.paid_cents !== pago) await gravarDetalhe(t, { ...d, paid_cents: pago });
  };

  const alternar = async (id: string, origem?: Element | null): Promise<void> => {
    if (estagios[id] !== undefined || saindo.includes(id)) return;
    const v = vivas.find((x) => x.tarefa.id === id);
    if (v === undefined) return;
    if (v.feita) {
      await reabrir(id);
      return;
    }
    const pago = await pedirValor(v.tarefa);
    if (pago === undefined) return;
    faiscas(origem ?? document.querySelector(`.tarefa[data-id="${id}"] .check`));
    setEstagios((e) => ({ ...e, [id]: "feita" }));
    if (cronometro?.id === id) setCronometro(null);
    const deuCerto = await executar(async () => {
      const [tarefa] = await Promise.all([guardarValor(v.tarefa, pago).then(() => api.concluir(token, id, offset)), esperar(520)]);
      aplicar(tarefa);
      if (proximoAberto(id) !== null) passarAVez(id);
      avisar("✓", "concluída", () => void reabrir(id));
      if (doDia.length > 0 && doDia.every((x) => x.feita || x.tarefa.id === id)) pixels.chuva();
    }, true);
    setEstagios((e) => semEntrada(e, id));
    if (deuCerto) refrescar(client, token);
  };

  const sairDaLista = async (id: string, operacao: () => Promise<Tarefa>, aoSair: () => void): Promise<boolean> => {
    setSaindo((ids) => [...ids, id]);
    const deuCerto = await executar(async () => {
      const [tarefa] = await Promise.all([operacao(), esperar(280)]);
      aplicar(tarefa);
      passarAVez(id);
      aoSair();
    }, true);
    setSaindo((ids) => ids.filter((x) => x !== id));
    return deuCerto;
  };

  const agendar = async (id: string, due: number, texto: string): Promise<void> => {
    if (estagios[id] !== undefined || saindo.includes(id)) return;
    const anterior = vivas.find((x) => x.tarefa.id === id);
    if (anterior === undefined || anterior.feita) return;
    const t = anterior.tarefa;
    const antes = detalheDe(t);
    const empurrou = due >= dia.fim && (anterior.classe === "atrasada" || anterior.classe === "hoje");
    await sairDaLista(
      id,
      async () => {
        if (empurrou) await gravarDetalhe(t, adiada(antes, hojeISO, agora));
        return api.editar(token, id, { due_at: paraIso(due), pinned: false, inbox: false });
      },
      () =>
        avisar("→", texto, () => {
          void executar(async () => {
            aplicar(await api.editar(token, id, { due_at: t.due_at, pinned: t.pinned, inbox: t.inbox }));
            if (empurrou) await gravarDetalhe(t, antes);
          }, true);
        }),
    );
  };

  const adiar = (id: string): Promise<void> => agendar(id, somaDias(dia.inicio, 1, offset), "adiada para amanhã");

  const marcarHora = (id: string, hora: string): void => {
    const p = partesLocais(dia.inicio, offset);
    const ms = localParaMs({ ano: p.ano, mes: p.mes, dia: p.dia, hora: Number(hora.slice(0, 2)), minuto: Number(hora.slice(3, 5)) }, offset);
    void agendar(id, ms, `${vivas.find((x) => x.tarefa.id === id)?.titulo ?? "tarefa"} · ${hora}`);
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
    concluir: async (t, texto, compra) => {
      const pago = await pedirValor(t.tarefa);
      if (pago === undefined) return false;
      return executar(async () => {
        await guardarValor(t.tarefa, pago);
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
      });
    },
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
    await alterar(id, { area_id: area, inbox: false }, `movida para ${nomeDaArea(area)}`);
  };

  const alterar = async (id: string, patch: TarefaPatch, rotulo: string): Promise<void> => {
    const anterior = vivas.find((x) => x.tarefa.id === id)?.tarefa;
    if (anterior === undefined) return;
    const otimista: Tarefa = { ...anterior, ...patch };
    antesFlip.current = fotografar();
    aplicarTarefa(client, token, otimista);
    const comFicha = ficha;
    const ver = (t: Tarefa): TarefaVista => paraVista(t, dia, areaDoProjeto, temAba);
    const ficou = rota !== "tarefas" || vista === "compras" || conjunto(vista, [ver(otimista)]).some((t) => naArea(t, areaF));
    const mudouDeGrupo = grupos([ver(anterior)])[0]?.[0] !== grupos([ver(otimista)])[0]?.[0];
    const edicao = executar(async () => {
      aplicar(await api.editar(token, id, patch));
      if (!ficou) passarAVez(id);
    }, true);
    edicoes.current.set(id, edicao);
    const deuCerto = await edicao;
    if (edicoes.current.get(id) === edicao) edicoes.current.delete(id);
    if (!deuCerto) {
      aplicar(anterior);
      return;
    }
    avisar("✓", ficou && !mudouDeGrupo && !rotulo.startsWith("movida") ? "✓ salvo" : rotulo, () => {
      void executar(async () => {
        aplicar(await api.editar(token, id, reverso(patch, anterior)));
        setSel(id);
        setFicha(comFicha);
      }, true);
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
    const comFicha = ficha;
    await edicoes.current.get(id);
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
        setFicha(comFicha);
      });
    });
  };

  const beber = (ml: number) => {
    const id = uuidv7();
    faiscas(document.querySelector("#aguaPeca") ?? document.querySelector('[data-med="água"] .g18-t'), "--eletrico");
    void executar(async () => {
      const r = await api.criarRegistro(token, { id, kind: "agua", value: ml, unit: "ml", notes: "", day: hojeISO, recorded_at: paraIso(Date.now()) });
      aplicarLinha(client, token, "registros", r);
      refrescar(client, token);
      setAviso({
        sinal: "+",
        texto: `+${ml} ml · ${litros(total + ml)} de ${litros(meta)} l`,
        tom: "agua",
        desfazer: () =>
          void executar(async () => {
            await api.excluirRegistro(token, r.id);
            aplicarLinha(client, token, "registros", { ...r, deleted_at: new Date().toISOString() });
          }, true),
      });
    }, true);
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

  const alternarHabito = (id: string, quando = hojeISO, origem?: Element | null) => {
    const h = estado?.habits.find((x) => x.id === id);
    if (h === undefined) return;
    const feito = checksDe(id).includes(quando);
    const nota = quando === hojeISO ? "" : ` · ${rotuloDoDia(quando, hojeISO)}`;
    if (!feito) faiscas(origem);
    void executar(async () => {
      if (feito) {
        await api.desmarcarHabito(token, id, quando);
        const c = checks.find((x) => x.habit_id === id && x.day === quando && x.deleted_at === null);
        if (c !== undefined) aplicarLinha(client, token, "habit_checks", { ...c, deleted_at: new Date().toISOString() });
        avisar("←", `${h.title} · desmarcado${nota}`, () => refazerHabito.current(id, quando));
      } else {
        const c = await api.marcarHabito(token, id, quando);
        aplicarLinha(client, token, "habit_checks", c);
        avisar("✓", `${h.title} · feito${nota}`, () => refazerHabito.current(id, quando));
        if (quando === hojeISO && habitosDoDia.length > 0 && habitosDoDia.every((x) => x.feita || x.habito.id === id)) pixels.chuva();
      }
      refrescar(client, token);
    }, true);
  };
  const refazerHabito = useRef<(id: string, quando: string) => void>(() => undefined);
  refazerHabito.current = (id, quando) => alternarHabito(id, quando);

  const selecionar = useCallback((id: string) => {
    setSel(id);
    window.requestAnimationFrame(() => document.querySelector(`.tarefa[data-id="${id}"]`)?.scrollIntoView({ block: "nearest", behavior: REDUZ ? "auto" : "smooth" }));
  }, []);

  const irRota = useCallback((nova: Rota, novaSecao: Secao, novaAba: SecaoDaCarreira) => {
    setRota(nova);
    setSecao(novaSecao);
    setAba(novaAba);
    setSel(null);
    setFicha(false);
    const hash = `#${nova}${nova === "dinheiro" ? `/${novaSecao}` : nova === "carreira" ? `/${novaAba}` : ""}`;
    if (window.location.hash !== hash) window.history.replaceState(null, "", hash);
  }, []);

  const animar = (mudar: () => void, classe?: string) => {
    const doc = document as Document & { startViewTransition?: (f: () => void) => { finished: Promise<void> } };
    if (REDUZ || doc.startViewTransition === undefined || document.hidden) {
      mudar();
      return;
    }
    if (classe !== undefined) document.body.classList.add(classe);
    doc
      .startViewTransition(() => flushSync(mudar))
      .finished.catch(() => undefined)
      .finally(() => classe !== undefined && document.body.classList.remove(classe));
  };

  const trocarRota = (nova: Rota, novaSecao: Secao = secao, novaAba: SecaoDaCarreira = aba) => {
    if (nova === rota && !(nova === "dinheiro" && novaSecao !== secao) && !(nova === "carreira" && novaAba !== aba)) return;
    animar(() => irRota(nova, novaSecao, novaAba), nova === rota ? "troca-dv" : undefined);
  };

  const irPara = (nova: Vista | "compras", area: string | null = null) => {
    setVista(nova);
    setAreaF(area);
    setSel(null);
    setFicha(false);
  };

  const abrirTarefa = (id: string) => {
    const t = vivas.find((x) => x.tarefa.id === id);
    if (t === undefined) return;
    irPara(t.projeto === null || conjunto("abertas", [t]).length === 1 ? "abertas" : { tipo: "project", id: t.projeto });
    if (rota !== "tarefas") trocarRota("tarefas");
    window.setTimeout(
      () => {
        selecionar(id);
        setFicha(true);
      },
      REDUZ ? 60 : 500,
    );
  };

  const rotuloDaTarefa = useCallback(
    (t: Tarefa): string => {
      if (t.status === "done") return "feita";
      const v = paraVista(t, dia, areaDoProjeto);
      return [v.area === null ? "tarefa" : nomeDaArea(v.area).toLowerCase(), v.atraso ?? v.quando ?? v.hora].filter((x) => x !== null && x !== "").join(" · ");
    },
    [dia, areaDoProjeto, nomeDaArea],
  );

  const abrirAchado = (a: Achado) => {
    setJanela(null);
    if (a.tipo === "lancamento") {
      setAlvo(a.id);
      trocarRota("dinheiro", "extrato");
    } else if (a.tipo === "compra") {
      irPara("compras");
      trocarRota("tarefas");
    } else if (a.tipo === "vaga") {
      setVagaAlvo(a.id);
      trocarRota("carreira", secao, "vagas");
    } else if (a.tipo === "habito") {
      trocarRota("corpo");
    } else if (vivas.some((v) => v.tarefa.id === a.id)) {
      abrirTarefa(a.id);
    } else {
      const t = tarefasBrutas.find((x) => x.id === a.id);
      if (t === undefined) return;
      const quando = t.completed_at === null ? null : (doIso(t.completed_at) ?? null);
      avisar("✓", `${t.title} · feita${quando === null ? "" : ` em ${rotuloDoDia(diaLocal(quando, offset), hojeISO)}`}`, () => void reabrir(t.id));
    }
  };

  useEffect(() => {
    if (sel === null || visiveis.some((t) => t.tarefa.id === sel)) return;
    setSel(null);
    setFicha(false);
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

  const semRede = !recusado && (caiu || consulta.isError || consulta.fetchStatus === "paused" || (consulta.failureCount > 0 && !(consulta.failureReason instanceof ErroApi)));
  const estava = useRef(false);
  useEffect(() => {
    if (estava.current && !semRede) avisar("✓", "a rede voltou");
    estava.current = semRede;
  }, [semRede, avisar]);
  useEffect(() => setCaiu(false), [estado?.cursor]);

  const atalhos = useRef<Atalhos | null>(null);
  atalhos.current = {
    alternar: (id) => void alternar(id),
    selecionar,
    abrirFicha: setFicha,
    irRota: (r) => trocarRota(r),
    alterar: (id, patch, rotulo) => void alterar(id, patch, rotulo),
    duplicar: (id) => void duplicar(id),
    excluir: (id) => void excluir(id),
    sel,
    ficha,
    visiveis,
    rota,
    lista: rota === "tarefas" && vista !== "compras",
    buscar: () => setJanela("busca"),
    anotar: () => setJanela("captura"),
    focar: () => setJanela("pomodoro"),
    beber: () => beber(250),
  };

  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => {
      const atual = atalhos.current;
      if (atual === null || document.querySelector("dialog[open]") !== null || document.querySelector(".boot") !== null) return;
      const alvoDaTecla = e.target instanceof HTMLElement ? e.target : null;
      const digitando = alvoDaTecla !== null && (["INPUT", "TEXTAREA", "SELECT"].includes(alvoDaTecla.tagName) || alvoDaTecla.isContentEditable);
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        atual.buscar();
        return;
      }
      if (digitando || e.metaKey || e.ctrlKey || e.altKey) return;
      const chave = e.key.toLowerCase();
      const editar = (campo: string) => {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent(EVENTO_ATALHO, { detail: campo }));
      };
      if (/^[1-5]$/.test(e.key)) {
        const r = ROTAS[Number(e.key) - 1];
        if (r !== undefined) atual.irRota(r.rota);
      } else if (chave === "n") {
        e.preventDefault();
        atual.anotar();
      } else if (e.key === "/") {
        e.preventDefault();
        atual.buscar();
      } else if (chave === "f") {
        e.preventDefault();
        atual.focar();
      } else if (atual.rota === "corpo") {
        if (chave === "a" || e.key === "+") atual.beber();
      } else if (!atual.lista) {
        return;
      } else if (e.key === "ArrowDown" || e.key === "ArrowUp" || chave === "j" || chave === "k") {
        e.preventDefault();
        const linhas = [...document.querySelectorAll<HTMLElement>("#lista .tarefa")].flatMap((l) => l.dataset.id ?? []);
        const i = linhas.indexOf(atual.sel ?? "");
        const proxima = linhas[i === -1 ? 0 : Math.max(0, Math.min(linhas.length - 1, i + (e.key === "ArrowDown" || chave === "j" ? 1 : -1)))];
        if (proxima !== undefined) atual.selecionar(proxima);
      } else if (atual.sel === null) {
        return;
      } else if (e.key === "Escape") {
        if (atual.ficha) atual.abrirFicha(false);
      } else if (e.key === "Enter") {
        const naLinha = alvoDaTecla?.closest(`.tarefa[data-id="${atual.sel}"] .titulo`) !== null;
        if (alvoDaTecla?.tagName === "BUTTON" && !naLinha) return;
        e.preventDefault();
        if (atual.ficha) atual.alternar(atual.sel);
        else atual.abrirFicha(true);
      } else if (chave === "x") atual.alternar(atual.sel);
      else if (!atual.ficha) return;
      else if (chave === "e") editar("nota");
      else if (chave === "d") editar("quando");
      else if (chave === "t") editar("titulo");
      else if (chave === "p") atual.alterar(atual.sel, { pinned: !atual.visiveis.find((t) => t.tarefa.id === atual.sel)?.tarefa.pinned }, "");
      else if (e.key === "Backspace" || e.key === "Delete") {
        e.preventDefault();
        atual.excluir(atual.sel);
      }
    };
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, []);

  useEffect(() => {
    const aoHash = () => {
      const { rota: r, secao: x, aba: a } = lerHash();
      irRota(r, x, a);
    };
    window.addEventListener("hashchange", aoHash);
    return () => window.removeEventListener("hashchange", aoHash);
  }, [irRota]);

  const partes = partesLocais(agora, offset);
  const agoraMin = partes.hora * 60 + partes.minuto;
  const contagens = useMemo(() => {
    const abertas = (v: Vista) => conjunto(v, vivas).filter((t) => !t.feita).length;
    return { abertas: abertas("abertas"), semArea: conjunto("abertas", vivas).filter((t) => !t.feita && semArea(t)).length, compras: naLista, projeto: (id: string) => abertas({ tipo: "project", id }) };
  }, [vivas, naLista]);

  const [textos, setTextos] = useState<TextosDaAbertura | null>(null);
  useEffect(() => {
    if (estado === undefined || textos !== null) return;
    const abertas = doDia.filter((t) => !t.feita);
    const atrasadas = abertas.filter((t) => t.classe === "atrasada").length;
    const prontos = habitosDoDia.filter((h) => h.feita).length;
    setTextos({
      dia: `${dataCurta(agora, offset)} · ${hhmm(agora, offset)}`,
      saudacao: saudacao(partesLocais(agora, offset).hora),
      total: abertas.length + habitosDoDia.length - prontos,
      chamadas: [
        { nome: "tarefas", valor: `${abertas.length} ${abertas.length === 1 ? "aberta" : "abertas"}`, nota: atrasadas > 0 ? `${atrasadas} ${atrasadas === 1 ? "atrasada" : "atrasadas"}` : "nada atrasado", atencao: atrasadas > 0 },
        { nome: "corpo", valor: `${litros(total)} de ${litros(meta)} l`, nota: habitosDoDia.length === 0 ? "sem hábitos hoje" : `${prontos} de ${habitosDoDia.length} hábitos` },
        ...(estado.accounts.length === 0 ? [] : [{ nome: "dinheiro", valor: reais(livre.valor), nota: livre.valor < 0 ? `vai faltar até ${rotuloDoDia(livre.dia, hojeISO)}` : `livre até ${rotuloDoDia(livre.dia, hojeISO)}`, atencao: livre.valor < 0 }]),
      ],
    });
  }, [estado, textos, doDia, habitosDoDia, agora, offset, total, meta, livre, hojeISO]);

  const pomo = usePomodoro(agora, hojeISO, (_, texto) => avisar("✓", texto));
  const mudarPomodoro = (novo: EstadoDoPomodoro) => {
    if (novo.fim !== null) setCronometro(null);
    pomo.mudar(novo);
  };

  const abrirPlano = (m: ModoDoPlano) => {
    setAviso(null);
    setPlano(m);
  };
  const acabou = cronometro !== null && agora >= cronometro.fim;
  useEffect(() => {
    if (acabou) setPlano("agora");
  }, [acabou]);

  const comecar = (c: Cronometro | null) => {
    setCronometro(c);
    if (c !== null) pomo.mudar(pausar(pomo.p, Date.now()));
    if (c === null || cronometro !== null) return;
    setPlano(null);
    trocarRota("inicio");
  };

  let tela: ReactNode = null;
  if (estado !== undefined && rota === "inicio") {
    tela = (
      <Inicio
        pronta={aberto}
        agora={agora}
        agoraMin={agoraMin}
        offset={offset}
        dia={dia}
        hoje={hojeISO}
        doDia={doDia}
        vivas={vivas}
        estado={estado}
        habitos={habitosDoDia}
        semArea={contagens.semArea}
        lugar={(t) => (t.area !== null ? nomeDaArea(t.area) : t.projeto !== null ? nomeDoProjeto(t.projeto) : "sem área").toLowerCase()}
        agua={{ total, meta }}
        dinheiro={{ saldo, serie: serieDinheiro, livre }}
        cronometro={cronometro}
        leitor={leitor}
        duracao={duracao}
        estagios={estagios}
        temSugestao={sugestaoDe(estado, agora, offset, hojeISO) !== null}
        aoConcluir={(id, origem) => void alternar(id, origem)}
        aoAbrir={abrirTarefa}
        aoComecar={(t) => comecar(cronometro !== null ? null : { id: t.tarefa.id, titulo: t.titulo, passo: montarTodas(estado, agora, offset).find((x) => x.tarefa.id === t.tarefa.id)?.chamada ?? "", total: 300, fim: agora + 300_000 })}
        aoAgendar={(id, diaISO) => {
          const [ano = 0, mes = 1, d = 1] = diaISO.split("-").map(Number);
          void agendar(id, localParaMs({ ano, mes, dia: d }, offset), `${vivas.find((x) => x.tarefa.id === id)?.titulo ?? "tarefa"} · ${rotuloDoDia(diaISO, hojeISO)}`);
        }}
        aoMarcarHora={marcarHora}
        aoAnotarNoDia={(texto, diaISO) => {
          const l = leitor.ler(texto);
          if (l === null) return Promise.resolve(false);
          if (l.tipo === "gasto") return capturar({ tipo: "gasto", gasto: { ...l.gasto, day: diaISO > hojeISO ? hojeISO : diaISO } });
          if (l.captura.due_at !== null) return capturar(l);
          const [ano = 0, mes = 1, d = 1] = (diaISO < hojeISO ? hojeISO : diaISO).split("-").map(Number);
          return capturar({ tipo: "tarefa", captura: { ...l.captura, due_at: paraIso(localParaMs({ ano, mes, dia: d }, offset)), inbox: false } });
        }}
        aoHabito={(id, origem) => alternarHabito(id, hojeISO, origem)}
        aoBeber={beber}
        aoIr={(r, s2) => trocarRota(r, s2)}
        aoSemArea={() => {
          irPara("abertas", SEM_AREA);
          trocarRota("tarefas");
        }}
        aoLancamento={(id) => {
          setAlvo(id);
          trocarRota("dinheiro", "extrato");
        }}
        aoSemana={() => setJanela("semana")}
        aoPlano={abrirPlano}
      />
    );
  } else if (estado !== undefined && rota === "tarefas") {
    tela = (
      <Tarefas
        pronta={aberto}
        token={token}
        client={client}
        estado={estado}
        hoje={hojeISO}
        dia={dia}
        offset={offset}
        vista={vista}
        areaF={areaF}
        pomodoro={{
          tempo: relogio(pomo.p, agora),
          nome: pomo.p.fase === "pausa" ? "pausa" : inteiro(pomo.p) ? "começar um foco" : (vivas.find((t) => t.tarefa.id === pomo.p.tarefa)?.titulo ?? "foco"),
          nota: `${pomo.p.fim === null && !inteiro(pomo.p) ? "parado · " : ""}${pomo.p.feitos} ${pomo.p.feitos === 1 ? "feito" : "feitos"} hoje`,
          correndo: pomo.p.fim !== null && pomo.p.fase === "foco",
          focos: focosDoCiclo(pomo.p),
        }}
        daVista={daVista}
        visiveis={visiveis}
        contagens={contagens}
        duracao={duracao}
        sel={sel}
        ficha={ficha}
        novas={novas}
        saindo={saindo}
        estagios={estagios}
        ocupado={pendentes > 0}
        nomeDaArea={nomeDaArea}
        nomeDoProjeto={nomeDoProjeto}
        detalhe={detalheDe}
        executar={executar}
        avisar={avisar}
        aoVista={irPara}
        aoArea={(a) => {
          setAreaF(areaF === a ? null : a);
          setSel(null);
          setFicha(false);
        }}
        aoPomodoro={() => setJanela("pomodoro")}
        aoAnotar={() => setJanela("captura")}
        aoSelecionar={(id) => {
          setSel(id);
          setFicha(true);
        }}
        aoFecharFicha={() => setFicha(false)}
        aoAlternar={(id) => void alternar(id)}
        aoAdiar={(id) => void adiar(id)}
        aoMover={(id, area) => void mover(id, area)}
        aoAlterar={(id, patch, rotulo) => void alterar(id, patch, rotulo)}
        aoDuplicar={(id) => void duplicar(id)}
        aoExcluir={(id) => void excluir(id)}
        aoDetalhar={(t, campos) => {
          const antes = detalheDe(t);
          void executar(async () => {
            await gravarDetalhe(t, { ...antes, ...campos });
            avisar("✓", "✓ salvo", () => void executar(() => gravarDetalhe(t, antes), true));
          }, true);
        }}
      />
    );
  } else if (estado !== undefined && rota === "corpo") {
    tela = (
      <Corpo
        pronta={aberto}
        token={token}
        client={client}
        estado={estado}
        hoje={hojeISO}
        agoraMin={agoraMin}
        agua={{ total, meta, goles: golesHoje, serie: serieAgua }}
        checksDe={checksDe}
        executar={executar}
        avisar={avisar}
        aoBeber={beber}
        aoApagar={apagarGole}
        aoMeta={definirMeta}
        aoAlternar={alternarHabito}
      />
    );
  } else if (estado !== undefined && rota === "carreira") {
    tela = (
      <Carreira
        pronta={aberto}
        token={token}
        client={client}
        estado={estado}
        hoje={hojeISO}
        secao={aba}
        aoSecao={(x) => trocarRota("carreira", secao, x)}
        executar={executar}
        avisar={avisar}
        alvo={vagaAlvo}
        aoAbrirAlvo={() => setVagaAlvo(null)}
        aoEstudar={async (title, notes) => {
          const id = uuidv7();
          const ok = await executar(async () => {
            aplicarTarefa(client, token, await api.criar(token, { id, title, notes, area_id: null, project_id: null, inbox: false, pinned: false, due_at: null, recurrence: null }));
            refrescar(client, token);
          }, true);
          if (!ok) throw new Error("não salvou");
          return () => void executar(async () => {
            await api.excluir(token, id);
            refrescar(client, token);
          });
        }}
      />
    );
  } else if (estado !== undefined) {
    tela = (
      <Dinheiro
        pronta={aberto}
        token={token}
        client={client}
        estado={estado}
        hoje={hojeISO}
        offset={offset}
        secao={secao}
        aoSecao={(x) => trocarRota("dinheiro", x)}
        executar={executar}
        avisar={avisar}
        alvo={alvo}
        aoAbrirAlvo={() => setAlvo(null)}
      />
    );
  }

  return (
    <>
      <Camadas />
      <Barra rota={rota} semRede={semRede && estado !== undefined} aoIr={(r) => trocarRota(r)} marca={marca} />
      <main id="palco" aria-busy={pendentes > 0}>
        {tela}
      </main>
      {janela === "pomodoro" && (
        <JanelaPomodoro
          p={pomo.p}
          agora={agora}
          tarefas={conjunto("abertas", vivas).filter((t) => !t.feita).map((t) => ({ id: t.tarefa.id, titulo: t.titulo }))}
          sugerida={sel}
          aoMudar={mudarPomodoro}
          aoFechar={() => setJanela(null)}
        />
      )}
      {janela === "captura" && <JanelaCaptura leitor={leitor} aoFechar={() => setJanela(null)} />}
      {janela === "busca" && estado !== undefined && <Busca estado={estado} hoje={hojeISO} rotuloDaTarefa={rotuloDaTarefa} aoFechar={() => setJanela(null)} aoAbrir={abrirAchado} />}
      {janela === "semana" && estado !== undefined && <ResumoSemana estado={estado} hoje={hojeISO} offset={offset} aoFechar={() => setJanela(null)} />}
      {plano !== null && estado !== undefined && (
        <Plano estado={estado} modo={plano} agora={agora} offset={offset} hoje={hojeISO} aviso={aviso} cronometro={cronometro} acoes={acoesDoPlano} aoModo={setPlano} aoCronometro={comecar} aoFechar={() => setPlano(null)} />
      )}
      {pergunta !== null && <QuantoVeio conta={pergunta.conta} aoResponder={pergunta.responder} />}
      {plano === null && <AvisoGeral aviso={aviso} aoFechar={() => setAviso(null)} />}
      {!aberto && <Abertura textos={textos} marca={marca} erro={consulta.isError && !recusado && estado === undefined ? "O servidor não respondeu." : undefined} aoTentar={() => void consulta.refetch()} aoSair={sair} aoTerminar={() => setAberto(true)} />}
    </>
  );
}
