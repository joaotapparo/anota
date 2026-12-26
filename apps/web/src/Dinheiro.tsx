import type { QueryClient } from "@tanstack/react-query";
import { combina, compararMeses, fimDoMes, somarDias, uuidv7, VALOR_ESTIMADO, type Lancamento, type Orcamento, type Recorrente } from "@anota/shared";
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode, type RefObject } from "react";
import { api, type Estado, type LancamentoNovo, type LancamentoPatch, type RecorrenteNova } from "./api";
import { faiscas } from "./camadas";
import { AjustarSaldo, Devedor, Lancar, type Rascunho } from "./DinheiroForm";
import {
  aReceber,
  centavosDigitados,
  comSinal,
  custoMensal,
  diaCurto,
  diaDaRegra,
  diaNoMes,
  diasDoMes,
  ehGasto,
  emReais,
  extrato,
  futuro,
  gastoNoDia,
  gastosPorMes,
  haQuantosDias,
  inicioDaRegra,
  livreAte,
  mudarMes,
  nomeDoMes,
  numero,
  ordenadas,
  pct,
  quemDeve,
  reais,
  resumoDoMes,
  rotuloDaRegra,
  rotuloDoDia,
  saldoDaConta,
  valorAssinado,
  type GastoDaCategoria,
  valorDaRegra,
} from "./dinheiroVista";
import { aplicarLinha, refrescar } from "./estado";
import { canos } from "./instrumentos/canos";
import { moedas } from "./instrumentos/moedas";
import { placas } from "./instrumentos/placas";
import { FOLGA_DO_RELEVO, relevo } from "./instrumentos/relevo";
import { roda } from "./instrumentos/roda";
import { CampoMoeda, EntradaMoeda, formatar } from "./Moeda";
import { Azulejo, Conta, ICONES, Linhas, Peca, Rola, Segs, Tela, useAtual, usePeca, usePor } from "./pecas";

export type Secao = "extrato" | "gastos" | "previsao" | "receber" | "fixas";
export const SECOES: [Secao, string][] = [["extrato", "extrato"], ["gastos", "para onde vai"], ["previsao", "previsão"], ["receber", "a receber"], ["fixas", "contas fixas"]];

type Recorte = "tudo" | "saídas" | "entradas" | "me devem" | "sem categoria";
type Modal = { tipo: "lancar" } | { tipo: "recorrente"; recorrente: Recorrente | null } | { tipo: "ajuste" };

const PASSO_META = 5000;
const RECORTES: [Recorte, (l: Lancamento) => boolean][] = [
  ["tudo", () => true],
  ["saídas", (l) => l.kind === "expense"],
  ["entradas", (l) => l.kind === "income"],
  ["me devem", (l) => l.reimbursable_by !== null && l.reimbursed_on === null],
  ["sem categoria", (l) => l.kind === "expense" && l.category_id === null],
];

interface DinheiroProps {
  pronta: boolean;
  secao: Secao;
  aoSecao: (s: Secao) => void;
  token: string;
  client: QueryClient;
  estado: Estado;
  hoje: string;
  offset: number;
  executar: (operacao: () => Promise<void>, refazer?: boolean) => Promise<boolean>;
  avisar: (sinal: string, texto: string, desfazer?: () => void) => void;
  alvo: string | null;
  aoAbrirAlvo: () => void;
}

const apagada = <L extends { deleted_at: string | null }>(linha: L): L => ({ ...linha, deleted_at: new Date().toISOString() });

const copiaDe = (l: Lancamento): LancamentoNovo => ({
  id: uuidv7(),
  account_id: l.account_id,
  category_id: l.category_id,
  kind: l.kind,
  amount_cents: l.amount_cents,
  description: l.description,
  notes: l.notes,
  day: l.day,
  reimbursable_by: l.reimbursable_by,
  reimbursed_on: l.reimbursed_on,
  card_statement: l.card_statement,
});

export function Dinheiro({ pronta, token, client, estado, hoje, offset, secao, aoSecao, executar, avisar, alvo, aoAbrirAlvo }: DinheiroProps) {
  const [mes, setMes] = useState(hoje.slice(0, 7));
  const [conta, setConta] = useState<string | null>(null);
  const [categoria, setCategoria] = useState<string | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [novo, setNovo] = useState<string | null>(null);
  const [modal, setModal] = useState<Modal | null>(null);
  const descricao = useRef<HTMLInputElement>(null);

  const contas = useMemo(() => ordenadas(estado.accounts.filter((c) => !c.archived)), [estado.accounts]);
  const categorias = useMemo(() => ordenadas(estado.categories), [estado.categories]);
  const saldos = useMemo(() => new Map(estado.accounts.map((c) => [c.id, saldoDaConta(c.id, estado.transactions, estado.balance_adjustments)])), [estado.accounts, estado.transactions, estado.balance_adjustments]);
  const resumo = useMemo(() => resumoDoMes(mes, estado.transactions, estado.categories, estado.budgets), [mes, estado.transactions, estado.categories, estado.budgets]);
  const ficha = estado.transactions.find((l) => l.id === sel) ?? null;
  const total = [...saldos.values()].reduce((s, v) => s + v, 0);
  const serie = useMemo(() => futuro(total, estado.recurring_transactions, estado.transactions, hoje), [total, estado.recurring_transactions, estado.transactions, hoje]);
  const abertos = useMemo(() => aReceber(estado.transactions), [estado.transactions]);
  const devedores = useMemo(() => quemDeve(estado.transactions), [estado.transactions]);

  const alvoAtual = useRef(aoAbrirAlvo);
  alvoAtual.current = aoAbrirAlvo;
  useEffect(() => {
    if (alvo === null) return;
    const l = estado.transactions.find((x) => x.id === alvo);
    if (l !== undefined) {
      setMes(l.day.slice(0, 7));
      setConta(null);
      setCategoria(null);
      setSel(l.id);
    }
    alvoAtual.current();
  }, [alvo, estado.transactions]);

  const nomeDaConta = (id: string): string => estado.accounts.find((c) => c.id === id)?.name.toLowerCase() ?? "conta";
  const nomeDaCategoria = (id: string | null): string => (id === null ? "sem categoria" : (estado.categories.find((c) => c.id === id)?.name.toLowerCase() ?? "sem categoria"));

  const executarAtual = useRef(executar);
  executarAtual.current = executar;
  useEffect(() => {
    let vivo = true;
    void executarAtual.current(async () => {
      const { gerados, tarefas_criadas } = await api.gerarRecorrentes(token, offset);
      if (vivo && gerados + tarefas_criadas > 0) refrescar(client, token);
    });
    return () => {
      vivo = false;
    };
  }, [token, offset, client, hoje]);

  const guardar = (l: Lancamento) => aplicarLinha(client, token, "transactions", l);
  const guardarRecorrente = (r: Recorrente) => aplicarLinha(client, token, "recurring_transactions", r);

  const remover = async (l: Lancamento): Promise<void> => {
    await api.excluirLancamento(token, l.id);
    guardar(apagada(l));
  };

  const mostrar = (l: Lancamento) => {
    setMes(l.day.slice(0, 7));
    setNovo(l.id);
    window.setTimeout(() => setNovo((atual) => (atual === l.id ? null : atual)), 1000);
  };

  const receberDe = (quem: string, origem: Element): void => {
    const ls = abertos.filter((l) => l.reimbursable_by === quem);
    faiscas(origem, "--eletrico");
    const marcar = async (dia: string | null) => {
      for (const l of ls) guardar(await api.editarLancamento(token, l.id, { reimbursed_on: dia }));
    };
    void executar(async () => {
      await marcar(hoje);
      avisar("✓", `${quem} devolveu ${reais(ls.reduce((t, l) => t + l.amount_cents, 0))}`, () => void executar(() => marcar(null), true));
    }, true);
  };

  const lancar = (r: Rascunho, id: string): Promise<boolean> =>
    executar(async () => {
      const l = await api.criarLancamento(token, { ...r, id, notes: "", reimbursed_on: null, card_statement: null });
      guardar(l);
      mostrar(l);
      setSel(null);
      avisar("+", `${comSinal(valorAssinado(l))} · ${nomeDaConta(l.account_id)}`, () => void executar(() => remover(l)));
    });

  const alterar = (l: Lancamento, patch: LancamentoPatch, rotulo = "✓ salvo"): void => {
    const reverso = Object.fromEntries(Object.keys(patch).map((k) => [k, l[k as keyof Lancamento]])) as LancamentoPatch;
    guardar({ ...l, ...patch });
    void executar(async () => guardar(await api.editarLancamento(token, l.id, patch))).then((ok) => {
      if (!ok) {
        guardar(l);
        return;
      }
      avisar("✓", rotulo, () => void executar(async () => guardar(await api.editarLancamento(token, l.id, reverso))));
    });
  };

  const duplicar = (l: Lancamento): void => {
    const dados = copiaDe(l);
    void executar(async () => {
      const copia = await api.criarLancamento(token, { ...dados, day: hoje, reimbursed_on: null, card_statement: null });
      guardar(copia);
      setMes(hoje.slice(0, 7));
      setSel(copia.id);
      avisar("+", `duplicado para hoje · ${l.description}`, () => void executar(() => remover(copia)));
    });
  };

  const excluir = (l: Lancamento): void => {
    void executar(async () => {
      await remover(l);
      setSel(null);
      avisar("×", `excluído · ${l.description}`, () => {
        void executar(async () => {
          const novo = await api.criarLancamento(token, copiaDe(l));
          guardar(novo);
          setSel(novo.id);
        });
      });
    });
  };

  const definirLimite = (g: GastoDaCategoria, centavos: number): void => {
    const anterior = g.meta;
    if (centavos === (anterior?.monthly_limit_cents ?? 0)) return;
    const guardarMeta = (m: Orcamento) => aplicarLinha(client, token, "budgets", m);
    const enviar = async (limite: number, atual: Orcamento | null): Promise<void> => {
      if (limite > 0) guardarMeta(await api.definirLimite(token, g.categoria.id, limite));
      else if (atual !== null) {
        await api.excluirLimite(token, g.categoria.id);
        guardarMeta(apagada(atual));
      }
    };
    if (anterior !== null && centavos > 0) guardarMeta({ ...anterior, monthly_limit_cents: centavos });
    void executar(() => enviar(centavos, anterior)).then((ok) => {
      if (!ok) {
        if (anterior !== null) guardarMeta(anterior);
        return;
      }
      const nome = g.categoria.name.toLowerCase();
      avisar("→", centavos > 0 ? `meta de ${nome} · ${reais(centavos)}` : `${nome} sem meta`, () => {
        void executar(async () => {
          if (anterior !== null) await enviar(anterior.monthly_limit_cents, anterior);
          else {
            const criada = client.getQueryData<Estado>(["estado", token])?.budgets.find((m) => m.category_id === g.categoria.id) ?? null;
            await enviar(0, criada);
          }
        });
      });
    });
  };

  const criarCategoria = (nome: string): void => {
    void executar(async () => aplicarLinha(client, token, "categories", await api.criarCategoria(token, { id: uuidv7(), name: nome, sort: (categorias.at(-1)?.sort ?? -1) + 1 })));
  };

  const criarConta = (nome: string): void => {
    void executar(async () => aplicarLinha(client, token, "accounts", await api.criarConta(token, { id: uuidv7(), name: nome, sort: contas.length })));
  };

  const salvarRecorrente = (original: Recorrente | null, campos: Omit<RecorrenteNova, "id" | "start_day" | "end_day" | "active">, id: string): Promise<boolean> =>
    executar(async () => {
      const mudouRegra = original === null || (["frequency", "day_of_month", "day_of_week", "month"] as const).some((k) => original[k] !== campos[k]);
      const start_day = mudouRegra ? inicioDaRegra(campos, hoje) : original.start_day;
      const r = original === null ? await api.criarRecorrente(token, { ...campos, id, start_day, end_day: null, active: true }) : await api.editarRecorrente(token, original.id, { ...campos, start_day });
      guardarRecorrente(r);
      const { gerados, tarefas_criadas } = await api.gerarRecorrentes(token, offset);
      if (gerados + tarefas_criadas > 0) refrescar(client, token);
      avisar("↻", `${r.description} · ${rotuloDaRegra(r)}`);
    });

  const alternarRecorrente = (r: Recorrente): void => {
    void executar(async () => {
      const start_day = r.active ? r.start_day : inicioDaRegra(r, hoje);
      const nova = await api.editarRecorrente(token, r.id, { active: !r.active, start_day });
      guardarRecorrente(nova);
      if (nova.active) {
        const { gerados, tarefas_criadas } = await api.gerarRecorrentes(token, offset);
        if (gerados + tarefas_criadas > 0) refrescar(client, token);
      }
      avisar("↻", `${r.description} · ${nova.active ? "ativa" : "pausada"}`);
    });
  };

  const excluirRecorrente = (r: Recorrente): Promise<boolean> =>
    executar(async () => {
      await api.excluirRecorrente(token, r.id);
      guardarRecorrente(apagada(r));
      avisar("×", `recorrente excluída · ${r.description}`, () => {
        void executar(async () => {
          const campos = { description: r.description, amount_cents: r.amount_cents, kind: r.kind, account_id: r.account_id, category_id: r.category_id, frequency: r.frequency, day_of_month: r.day_of_month, day_of_week: r.day_of_week, month: r.month, as_task: r.as_task, variable: r.variable };
          guardarRecorrente(await api.criarRecorrente(token, { ...campos, id: uuidv7(), start_day: inicioDaRegra(r, somarDias(hoje, 1)), end_day: r.end_day, active: r.active }));
        });
      });
    });

  const conciliar = (conta: string, real: number, id: string): Promise<boolean> =>
    executar(async () => {
      if (real === (saldos.get(conta) ?? 0)) {
        avisar("✓", "o saldo já confere");
        return;
      }
      const a = await api.conciliar(token, { id, account_id: conta, day: hoje, real_balance_cents: real });
      aplicarLinha(client, token, "balance_adjustments", a);
      avisar("→", `ajuste ${comSinal(a.amount_cents)} · ${nomeDaConta(conta)}`, () => {
        void executar(async () => {
          await api.excluirAjuste(token, a.id);
          aplicarLinha(client, token, "balance_adjustments", apagada(a));
        });
      });
    });

  const teclas = useRef<(e: KeyboardEvent) => void>(() => undefined);
  teclas.current = (e) => {
    const foco = e.target instanceof HTMLElement ? e.target : null;
    if (document.querySelector("dialog[open]") !== null || e.metaKey || e.ctrlKey || e.altKey) return;
    if (foco !== null && (["INPUT", "SELECT", "TEXTAREA"].includes(foco.tagName) || foco.isContentEditable)) {
      if (e.key === "Escape") foco.blur();
      return;
    }
    if (e.key === "l" && contas.length > 0) {
      e.preventDefault();
      setModal({ tipo: "lancar" });
    } else if (secao !== "extrato" || ficha === null) return;
    else if (e.key === "Escape") setSel(null);
    else if (e.key === "d") duplicar(ficha);
    else if (e.key === "e") {
      e.preventDefault();
      descricao.current?.focus();
    } else if (e.key === "Backspace" || e.key === "Delete") {
      e.preventDefault();
      excluir(ficha);
    }
  };
  useEffect(() => {
    const ouvir = (e: KeyboardEvent) => teclas.current(e);
    window.addEventListener("keydown", ouvir);
    return () => window.removeEventListener("keydown", ouvir);
  }, []);

  if (contas.length === 0) {
    return (
      <Tela rota="dinheiro" pronta={pronta} classe="vazia29">
        <div className="din-comeco" data-entra>
          <p className="mono kicker">dinheiro</p>
          <h2 className="tit20">Crie a primeira conta.</h2>
          <p>Os lançamentos, as metas e o saldo ficam ligados a uma conta. Depois de criar, use “saldo” para informar quanto há nela.</p>
          <NovoNome rotulo="Nome da conta" exemplo="conta corrente" acao="criar conta" aoCriar={criarConta} />
        </div>
      </Tela>
    );
  }

  const livre = livreAte(serie);
  const ativas = estado.recurring_transactions.filter((r) => r.active);
  const contagem: Record<Secao, string | number> = {
    extrato: estado.transactions.filter((l) => l.day.startsWith(mes)).length,
    gastos: resumo.metasPct === null ? "—" : `${resumo.metasPct}%`,
    previsao: rotuloDoDia(livre.dia, hoje),
    receber: abertos.length,
    fixas: ativas.length,
  };
  const irPara = (s2: Secao) => {
    setSel(null);
    aoSecao(s2);
  };
  const filtrarCategoria = (id: string) => {
    setCategoria(id);
    irPara("extrato");
  };
  const comum = { estado, hoje, mes, resumo, serie, total, nomeDaCategoria };

  return (
    <Tela rota="dinheiro" pronta={pronta}>
      <div className="abas29" data-entra>
        <ul className="abas20" id="dvs" role="group" aria-label="Seções">
          {SECOES.map(([s2, nome]) => (
            <li key={s2}>
              <button type="button" className={s2 === secao ? "ativa" : ""} data-dv={s2} aria-pressed={s2 === secao} onClick={() => irPara(s2)}>
                <Rola>{nome}</Rola>
                <span className="n">{contagem[s2]}</span>
              </button>
            </li>
          ))}
        </ul>
        {(secao === "extrato" || secao === "gastos") && (
          <span className="mono mes29">
            <button
              type="button"
              aria-label="Mês anterior"
              onClick={() => {
                setMes(mudarMes(mes, -1));
                setSel(null);
              }}
            >
              ←
            </button>
            <span data-mes>{`${nomeDoMes(mes)}${mes.slice(0, 4) === hoje.slice(0, 4) ? "" : ` ${mes.slice(0, 4)}`}`}</span>
            <button
              type="button"
              aria-label="Próximo mês"
              onClick={() => {
                setMes(mudarMes(mes, 1));
                setSel(null);
              }}
            >
              →
            </button>
          </span>
        )}
      </div>
      <div className="palco20">
        {secao === "extrato" && (
          <Extrato
            {...comum}
            contas={contas}
            saldos={saldos}
            conta={conta}
            categoria={categoria}
            novo={novo}
            sel={sel}
            aoConta={(id) => {
              setConta(conta === id ? null : id);
              setSel(null);
            }}
            aoLimpar={() => {
              setConta(null);
              setCategoria(null);
            }}
            aoSelecionar={setSel}
            aoCategoria={(l, id) => alterar(l, { category_id: id }, `${l.description} · ${nomeDaCategoria(id)}`)}
            aoVerCategoria={setCategoria}
            aoSecao={irPara}
            aoLancar={() => setModal({ tipo: "lancar" })}
            aoAjustar={() => setModal({ tipo: "ajuste" })}
            aoNovaConta={criarConta}
          >
            {ficha !== null && (
              <Ficha
                key={ficha.id}
                l={ficha}
                hoje={hoje}
                contas={estado.accounts.filter((c) => !c.archived || c.id === ficha.account_id)}
                categorias={categorias}
                devedores={devedores}
                recorrente={estado.recurring_transactions.find((r) => r.id === ficha.recurring_id) ?? null}
                descricao={descricao}
                aoAlterar={(patch, rotulo) => alterar(ficha, patch, rotulo)}
                aoDuplicar={() => duplicar(ficha)}
                aoExcluir={() => excluir(ficha)}
                aoFechar={() => setSel(null)}
              />
            )}
          </Extrato>
        )}
        {secao === "gastos" && <Gastos {...comum} aoVer={filtrarCategoria} aoLimite={definirLimite} aoCriarCategoria={criarCategoria} />}
        {secao === "previsao" && <Previsao {...comum} />}
        {secao === "receber" && (
          <Receber
            abertos={abertos}
            hoje={hoje}
            aoAbrir={(l) => {
              setMes(l.day.slice(0, 7));
              setConta(null);
              setCategoria(null);
              aoSecao("extrato");
              setSel(l.id);
            }}
            aoReceber={(l, origem) => {
              faiscas(origem, "--eletrico");
              alterar(l, { reimbursed_on: hoje }, `recebido de ${l.reimbursable_by ?? ""} · ${reais(l.amount_cents)}`);
            }}
            aoReceberDe={receberDe}
          />
        )}
        {secao === "fixas" && <Fixas recorrentes={estado.recurring_transactions} hoje={hoje} aoAlternar={alternarRecorrente} aoEditar={(r) => setModal({ tipo: "recorrente", recorrente: r })} />}
      </div>

      {modal?.tipo === "lancar" && <Lancar contas={contas} categorias={categorias} devedores={devedores} hoje={hoje} contaInicial={conta} aoFechar={() => setModal(null)} aoLancar={lancar} />}
      {modal?.tipo === "recorrente" && (
        <Lancar
          contas={contas}
          categorias={categorias}
          hoje={hoje}
          contaInicial={conta}
          recorrente={modal.recorrente}
          aoFechar={() => setModal(null)}
          aoSalvarRegra={(campos, id) => salvarRecorrente(modal.recorrente, campos, id)}
          {...(modal.recorrente === null ? {} : { aoExcluir: () => excluirRecorrente(modal.recorrente as Recorrente) })}
        />
      )}
      {modal?.tipo === "ajuste" && <AjustarSaldo contas={contas} saldos={saldos} contaInicial={conta} aoFechar={() => setModal(null)} aoGravar={conciliar} />}
    </Tela>
  );
}

interface ComumProps {
  estado: Estado;
  hoje: string;
  mes: string;
  resumo: ReturnType<typeof resumoDoMes>;
  serie: ReturnType<typeof futuro>;
  total: number;
  nomeDaCategoria: (id: string | null) => string;
}

function Grande({ valor, dados, children }: { valor: number; dados?: Record<string, number>; children: ReactNode }) {
  const inteiro = Math.sign(valor) * Math.floor(Math.abs(valor) / 100);
  const fmt = (v: number) => `${valor < 0 ? "−" : ""}${numero(Math.round(v) * 100).slice(0, -3)}`;
  return (
    <div className="gigante-linha">
      <Conta className="gigante" valor={inteiro} fmt={fmt} largura={fmt(inteiro).length} {...(dados === undefined ? {} : { dados })} />
      <span className="mono gigante-lado" data-entra>
        <span>{`${numero(valor).slice(-3)} reais`}</span>
        {children}
      </span>
    </div>
  );
}

function LinhaG({ nome, f, cor, valor, nota, alerta = false, dica, aoClicar, dados = {} }: { nome: string; f: number; cor?: string; valor: string; nota: string; alerta?: boolean; dica?: string; aoClicar?: () => void; dados?: Record<string, string> }) {
  return (
    <div className="g18" {...Object.fromEntries(Object.entries(dados).map(([k, v]) => [`data-${k}`, v]))}>
      {aoClicar === undefined ? (
        <span className="g18-n">{nome}</span>
      ) : (
        <button type="button" className="g18-n" onClick={aoClicar}>
          {nome}
        </button>
      )}
      <Segs f={f} cor={cor ?? ""} />
      <b>{valor}</b>
      <span className={`mono${alerta ? " vermelho" : ""}`} title={dica}>
        {nota}
      </span>
      {aoClicar === undefined ? (
        <span />
      ) : (
        <button type="button" className="g18-t" aria-label={`ver ${nome}`} onClick={aoClicar}>
          ↗
        </button>
      )}
    </div>
  );
}

interface ExtratoProps extends ComumProps {
  contas: Estado["accounts"];
  saldos: Map<string, number>;
  conta: string | null;
  categoria: string | null;
  novo: string | null;
  sel: string | null;
  aoConta: (id: string) => void;
  aoLimpar: () => void;
  aoSelecionar: (id: string) => void;
  aoCategoria: (l: Lancamento, id: string | null) => void;
  aoVerCategoria: (id: string) => void;
  aoSecao: (s: Secao) => void;
  aoLancar: () => void;
  aoAjustar: () => void;
  aoNovaConta: (nome: string) => void;
  children: ReactNode;
}

const ICONES_DE_CONTA = [ICONES.moeda, ICONES.sacola, ICONES.cartao, ICONES.escudo];
const CORES = [0, 2, 2, 0] as const;

function Extrato(p: ExtratoProps) {
  const { estado, hoje, mes, resumo, serie, total, contas, conta, categoria, nomeDaCategoria } = p;
  const [busca, setBusca] = useState("");
  const [recorte, setRecorte] = useState<Recorte>("tudo");
  const [foco, setFoco] = useState<string | null>(null);
  const lista = useRef<HTMLDivElement>(null);
  const livre = livreAte(serie);
  const solto = Math.max(0, Math.min(total, livre.valor));
  const parte = (v: number): number => (total <= 0 ? 0 : v / total);
  const metas = resumo.categorias.filter((g) => g.meta !== null).toSorted((a, b) => pct(b) - pct(a));
  const categorias = ordenadas(estado.categories);

  const dias = useMemo(() => diasDoMes(mes, estado.transactions, serie, hoje), [mes, estado.transactions, serie, hoje]);
  const inicial = dias.findIndex((d) => d.data === hoje);
  const [parado, setParado] = useState(dias[Math.max(0, inicial)]);
  const parar = useAtual((data: string) => {
    setParado(dias.find((d) => d.data === data));
    setFoco(data);
    lista.current?.querySelector(`[data-dia="${data}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  });
  const { caixa, peca } = usePeca((el, sinal) => roda(el, sinal, { aoParar: (d) => parar.current(d.data) }));
  usePor(JSON.stringify(dias), (entrada) => {
    peca.current?.por(dias, Math.max(0, inicial), entrada);
    setParado((atual) => dias.find((d) => d.data === atual?.data) ?? dias[Math.max(0, inicial)]);
  });

  const passa = RECORTES.find(([r]) => r === recorte)?.[1] ?? (() => true);
  const grupos = extrato(
    estado.transactions.filter((l) => (categoria === null || l.category_id === categoria) && passa(l) && (busca.trim() === "" || combina(`${l.description} ${nomeDaCategoria(l.category_id)} ${numero(l.amount_cents)} ${l.reimbursable_by ?? ""}`, busca))),
    mes,
    conta,
  );
  const doMes = estado.transactions.filter((l) => l.day.startsWith(mes));
  const limpo = conta === null && categoria === null && recorte === "tudo" && busca.trim() === "";
  const vem = limpo && mes === hoje.slice(0, 7) ? serie.slice(0, 8).flatMap((d) => d.itens.map((i) => ({ dia: d.dia, i }))) : [];
  const filtros = [conta === null ? null : (contas.find((c) => c.id === conta)?.name.toLowerCase() ?? null), categoria === null ? null : nomeDaCategoria(categoria)].filter((x) => x !== null);

  return (
    <div className="dv g20" data-secao="extrato">
      <div className="col">
        <Grande valor={total} dados={{ saldo: total }}>
          <span>saldo em conta</span>
          <span>{contas.length === 1 ? "1 conta" : `${contas.length} contas`}</span>
        </Grande>
        <p className="mono sub20" id="extSub" data-entra>
          {livre.valor < 0 ? (
            <>
              {"vai faltar "}
              <b>{reais(-livre.valor)}</b>
              {` até ${rotuloDoDia(livre.dia, hoje)}`}
            </>
          ) : (
            <>
              {"dá "}
              <b>{`${reais(Math.floor(livre.valor / Math.max(1, livre.dias)))} por dia`}</b>
              {` até ${rotuloDoDia(livre.dia, hoje)}`}
            </>
          )}
        </p>
        <div className="rolo listas20" id="extListas" data-entra>
          <section>
            <header>
              <span className="mono">na conta</span>
              <b>{reais(total)}</b>
            </header>
            <LinhaG nome="livre" f={parte(solto)} cor="entra" valor={reais(solto)} nota={`${Math.round(parte(solto) * 100)}%`} aoClicar={() => p.aoSecao("previsao")} />
            <LinhaG nome="já tem dono" f={parte(total - solto)} valor={reais(Math.max(0, total - solto))} nota={`${Math.round(parte(total - solto) * 100)}%`} aoClicar={() => p.aoSecao("fixas")} />
          </section>
          <section>
            <header>
              <span className="mono">{`no mês · ${nomeDoMes(mes)}`}</span>
              <b>{comSinal(resumo.entradas - resumo.saidas)}</b>
            </header>
            <LinhaG nome="entrou" f={resumo.entradas / Math.max(1, resumo.entradas, resumo.saidas)} cor="entra" valor={reais(resumo.entradas)} nota="" dados={{ entradas: String(resumo.entradas) }} />
            <LinhaG nome="saiu" f={resumo.saidas / Math.max(1, resumo.entradas, resumo.saidas)} valor={reais(resumo.saidas)} nota="" dados={{ saidas: String(resumo.saidas) }} aoClicar={() => p.aoSecao("gastos")} />
            {resumo.aReceber > 0 && <LinhaG nome="a receber" f={resumo.aReceber / Math.max(1, resumo.saidas)} cor="entra" valor={reais(resumo.aReceber)} nota="" aoClicar={() => p.aoSecao("receber")} />}
          </section>
          <section className="categorias">
            <header>
              <span className="mono">metas do mês</span>
              <b data-metas>{resumo.metasPct === null ? "—" : `${resumo.metasPct}%`}</b>
            </header>
            {metas.length === 0 && (
              <button type="button" className="link29" onClick={() => p.aoSecao("gastos")}>
                definir a primeira meta
              </button>
            )}
            {metas.map((g) => (
              <LinhaG key={g.categoria.id} nome={g.categoria.name.toLowerCase()} f={pct(g)} cor={pct(g) >= 0.9 ? "alto" : ""} valor={reais(g.gasto)} nota={`${Math.round(pct(g) * 100)}%`} alerta={pct(g) >= 0.9} aoClicar={() => p.aoVerCategoria(g.categoria.id)} />
            ))}
          </section>
        </div>
        <div className="agua-acoes" data-entra>
          <button type="button" className="pilula" onClick={p.aoLancar}>
            <span className="pilula-ic">+</span>
            <Rola>Lançar</Rola>
            <span className="mono pilula-hora">l</span>
          </button>
          <button type="button" className="circulo" aria-label="ajustar saldo da conta" title="ajustar saldo" onClick={p.aoAjustar}>
            <span>saldo</span>
          </button>
        </div>
      </div>

      <div className="peca20" data-entra>
        <div
          className="peca20-cv"
          id="rodaPeca"
          ref={caixa}
          tabIndex={0}
          role="slider"
          aria-label="dia do mês"
          aria-valuemin={1}
          aria-valuemax={dias.length}
          aria-valuenow={parado?.dia ?? 1}
          aria-valuetext={parado?.fala ?? ""}
        >
          <canvas />
        </div>
        <p className="mono" id="rodaDia">
          {parado?.fala}
        </p>
      </div>

      <div className="col ext20">
        <div className="tiles baixos" id="dcontas" role="group" aria-label="Contas" data-entra>
          {contas.map((c, i) => {
            const s = p.saldos.get(c.id) ?? 0;
            return (
              <Azulejo
                key={c.id}
                t={s < 0 && !contas.slice(0, i).some((x) => (p.saldos.get(x.id) ?? 0) < 0) ? 1 : (CORES[i % 4] ?? 0)}
                num={`${s < 0 ? "−" : ""}${numero(s)}`}
                nome={c.name}
                freq={s < 0 ? "no vermelho" : conta === c.id ? "só esta" : "filtrar"}
                ok={conta === c.id ? "✓" : ""}
                on={conta === c.id}
                icone={ICONES_DE_CONTA[i % 4]}
                rotulo={`${c.name}, ${reais(s)}`}
                aoClicar={() => p.aoConta(c.id)}
              />
            );
          })}
        </div>
        <div className="filtros20" data-entra>
          <span id="recortes" role="group" aria-label="Recorte">
            {RECORTES.map(([r, f]) => (
              <button key={r} type="button" className={r === recorte ? "on" : ""} aria-pressed={r === recorte} onClick={() => setRecorte(r)}>
                {r === "me devem" || r === "sem categoria" ? `${r} · ${doMes.filter(f).length}` : r}
              </button>
            ))}
          </span>
          <input id="q13" placeholder="filtrar" aria-label="filtrar o extrato" autoComplete="off" value={busca} onChange={(e) => setBusca(e.target.value)} />
        </div>
        <div className="rolo" id="extrato" ref={lista} data-entra>
          {filtros.length > 0 && (
            <p className="mono filtro13 dica13">
              {`só ${filtros.join(" e ")} `}
              <button type="button" aria-label="Mostrar tudo" onClick={p.aoLimpar}>
                × tirar filtro
              </button>
            </p>
          )}
          {vem.length > 0 && <p className="dia-rot">nos próximos 7 dias</p>}
          {vem.map(({ dia, i }) => (
            <div key={`${i.recorrente.id}|${i.periodo}`} className="lin18 vem">
              <b>
                {i.recorrente.description}
                <small>{i.vencimento < hoje ? "atrasada" : rotuloDoDia(dia, hoje)}</small>
              </b>
              <span className="mono">{i.recorrente.as_task ? "vira tarefa" : "entra sozinha"}</span>
              <span className={`lanc-valor${i.recorrente.kind === "income" ? " mais" : ""}`}>{valorDaRegra(i.recorrente)}</span>
            </div>
          ))}
          {grupos.length === 0 && <p className="mono filtro13 dica13">{limpo ? `nada lançado em ${nomeDoMes(mes)}` : "nada com esse filtro"}</p>}
          {grupos.map((d) => {
            const gasto = gastoNoDia(d.lancamentos, d.dia);
            return (
              <section key={d.dia}>
                <p className={`dia-rot${foco === d.dia ? " foco" : ""}`} data-dia={d.dia}>
                  {rotuloDoDia(d.dia, hoje)}
                  <span>{gasto === 0 ? "" : `−${reais(gasto)}`}</span>
                </p>
                {d.lancamentos.map((l) => (
                  <div key={l.id} className={`lin18 lanc${p.sel === l.id ? " sel" : ""}${p.novo === l.id ? " nova" : ""}`} data-lanc={l.id} onClick={() => p.aoSelecionar(l.id)}>
                    <button type="button" className="lin29">
                      <b>{l.description}</b>
                      {l.reimbursable_by !== null && <small className={l.reimbursed_on === null ? "deve" : ""}>{l.reimbursed_on === null ? `${l.reimbursable_by} deve` : `${l.reimbursable_by} devolveu`}</small>}
                      {l.recurring_id !== null && <small>{l.notes === VALOR_ESTIMADO ? "↻ estimado" : "↻"}</small>}
                    </button>
                    {l.kind === "income" ? (
                      <span className="mono cat">entrada</span>
                    ) : (
                      <select
                        className={`mono cat${l.category_id === null ? " falta" : ""}`}
                        aria-label={`categoria de ${l.description}`}
                        value={l.category_id ?? ""}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => p.aoCategoria(l, e.target.value === "" ? null : e.target.value)}
                      >
                        <option value="">categoria?</option>
                        {categorias.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name.toLowerCase()}
                          </option>
                        ))}
                      </select>
                    )}
                    <span className={`lanc-valor${l.kind === "income" ? " mais" : ""}`}>{comSinal(valorAssinado(l))}</span>
                  </div>
                ))}
              </section>
            );
          })}
          {limpo && <NovoNome rotulo="Nova conta" exemplo="nova conta" acao="criar conta" aoCriar={p.aoNovaConta} />}
        </div>
        {p.children}
      </div>
    </div>
  );
}

function Gastos({ estado, hoje, mes, resumo, nomeDaCategoria, aoVer, aoLimite, aoCriarCategoria }: ComumProps & { aoVer: (id: string) => void; aoLimite: (g: GastoDaCategoria, centavos: number) => void; aoCriarCategoria: (nome: string) => void }) {
  const [corte, setCorte] = useState<Record<string, number>>({});
  const comparacao = useMemo(() => compararMeses(mes, estado.transactions, hoje), [mes, estado.transactions, hoje]);
  const semCategoria = estado.transactions.reduce((s, l) => s + (l.day.startsWith(mes) && ehGasto(l) && l.category_id === null ? l.amount_cents : 0), 0);
  const antes = (id: string | null): number => comparacao.categorias.find((c) => c.category_id === id)?.anterior ?? 0;
  const variacao = (id: string | null) => {
    const a = antes(id);
    const agora = comparacao.categorias.find((c) => c.category_id === id)?.atual ?? 0;
    const p = a === 0 ? null : Math.round((agora / a - 1) * 100);
    return { nota: p === null ? "" : `${p > 0 ? "+" : p < 0 ? "−" : ""}${Math.abs(p)}%`, alerta: p !== null && p > 10, dica: `antes ${reais(a)}` };
  };
  const linhas = [...resumo.categorias.map((g) => ({ id: g.categoria.id as string | null, nome: g.categoria.name.toLowerCase(), v: g.gasto })), { id: null, nome: "sem categoria", v: semCategoria }].filter((x) => x.v > 0).toSorted((a, b) => b.v - a.v);
  const maior = linhas[0];
  const max = Math.max(1, ...linhas.map((x) => x.v));
  const diferenca = comparacao.atual - comparacao.anterior;
  const anterior = nomeDoMes(mudarMes(mes, -1));
  const cortaveis = linhas.filter((x) => x.id !== null).slice(0, 4);
  const poupa = cortaveis.reduce((s, x) => s + (x.v * (corte[x.id ?? ""] ?? 0)) / 4, 0);
  const estourada = resumo.categorias.filter((g) => pct(g) > 1).toSorted((a, b) => pct(b) - pct(a))[0]?.categoria.id;

  const ver = useAtual(aoVer);
  const { caixa, peca } = usePeca((el, sinal) => moedas(el, sinal));
  const pilha = linhas.map((x) => ({ id: x.id, txt: x.nome, rot: "", f: (x.v * (1 - (corte[x.id ?? ""] ?? 0) / 4)) / Math.max(1, resumo.saidas), cor: x.id === estourada && x.id !== null ? "#f5103f" : "#161616", cls: "um" }));
  usePor(JSON.stringify(pilha), (entrada) => peca.current?.por(pilha.map(({ id, ...m }) => ({ ...m, nome: `ver ${m.txt}`, ...(id === null ? {} : { aoClicar: () => ver.current(id) }) })), entrada));

  return (
    <div className="dv g20" data-secao="gastos">
      <div className="col">
        <Grande valor={resumo.saidas}>
          <span>gastos em</span>
          <span>{nomeDoMes(mes)}</span>
        </Grande>
        <p className="mono sub20" id="gasSub" data-entra>
          {maior === undefined ? (
            "nada gasto neste mês"
          ) : (
            <>
              {"mais em "}
              <b>{maior.nome}</b>
              {` · ${Math.round((maior.v / Math.max(1, resumo.saidas)) * 100)}% de tudo que saiu`}
            </>
          )}
        </p>
        <div className="rolo listas20" id="gasListas" data-entra>
          <section aria-label="Comparação">
            <header>
              <span className="mono">{`contra ${anterior}${comparacao.ateODia === null ? "" : `, até o dia ${comparacao.ateODia}`}`}</span>
              <b data-diferenca={diferenca}>{diferenca === 0 ? "igual" : comSinal(diferenca)}</b>
            </header>
            {linhas.map((x) => (
              <LinhaG key={x.nome} nome={x.nome} f={x.v / max} cor={x.id !== null && x.id === estourada ? "alto" : ""} valor={reais(x.v)} {...variacao(x.id)} dados={{ compara: x.nome }} {...(x.id === null ? {} : { aoClicar: () => aoVer(x.id ?? "") })} />
            ))}
            {comparacao.categorias
              .filter((c) => c.atual === 0 && c.anterior > 0 && !linhas.some((x) => x.id === c.category_id))
              .map((c) => (
                <LinhaG key={c.category_id ?? "sem"} nome={nomeDaCategoria(c.category_id)} f={0} valor={reais(0)} {...variacao(c.category_id)} dados={{ compara: nomeDaCategoria(c.category_id) }} />
              ))}
          </section>
          <section aria-label="Metas">
            <header>
              <span className="mono">metas · limite por mês</span>
              <b>{resumo.metasPct === null ? "—" : `${resumo.metasPct}%`}</b>
            </header>
            {resumo.categorias.map((g) => {
              const limite = g.meta?.monthly_limit_cents ?? 0;
              const passou = g.meta !== null && g.gasto > limite;
              return (
                <div key={g.categoria.id} className={`meta29${passou ? " estourou" : ""}`} data-meta={g.categoria.name}>
                  <span className="g18-n">{g.categoria.name.toLowerCase()}</span>
                  <Segs f={pct(g)} cor={pct(g) >= 0.9 ? "alto" : ""} />
                  <span className="mono meta29-valor">
                    {"R$ "}
                    <CampoMoeda rotulo={`Limite de ${g.categoria.name}`} valor={limite} aoConfirmar={(v) => aoLimite(g, v)} />
                  </span>
                  <button type="button" className="g18-t" title="−R$ 50" aria-label={`Menos 50 reais em ${g.categoria.name}`} disabled={limite === 0} onClick={() => aoLimite(g, Math.max(0, limite - PASSO_META))}>
                    −
                  </button>
                  <button type="button" className="g18-t" title="+R$ 50" aria-label={`Mais 50 reais em ${g.categoria.name}`} onClick={() => aoLimite(g, limite + PASSO_META)}>
                    +
                  </button>
                </div>
              );
            })}
            <NovoNome rotulo="Nova categoria" exemplo="nova categoria" acao="criar" aoCriar={aoCriarCategoria} />
          </section>
        </div>
      </div>
      <Peca caixa={caixa} id="moedasPeca" rotulo="gastos por categoria" />
      <div className="col">
        <p className="mono kicker" data-entra>
          se eu cortar
        </p>
        {cortaveis.length === 0 && <p className="com29-vazio">nada para cortar</p>}
        <div className="tiles" id="corteLista" data-entra>
          {cortaveis.map((x, i) => {
            const id = x.id ?? "";
            const k = corte[id] ?? 0;
            const mudar = (n: number) => setCorte({ ...corte, [id]: n });
            return (
              <Azulejo
                key={id}
                t={CORES[i % 4] ?? 0}
                num={emReais(x.v * (1 - k / 4))}
                nome={x.nome}
                freq={k === 0 ? "sem corte" : `corta ${reais(Math.round((x.v * k) / 4))}`}
                ok={k === 0 ? "↗" : String(k * 25)}
                on={k === 4}
                icone={ICONES.corte}
                rotulo={`cortar ${((k + 1) % 5) * 25}% de ${x.nome}`}
                aoClicar={() => mudar((k + 1) % 5)}
              />
            );
          })}
        </div>
        <p className="mono kicker" data-entra>
          gastos por mês
        </p>
        <Linhas id="bBarras" lista={gastosPorMes(estado.transactions, mes).map((m, i) => ({ rot: nomeDoMes(m.mes).slice(0, 3), v: m.v, txt: emReais(m.v), atual: i === 5 }))} />
        <div className="recorde" data-entra>
          <Conta valor={Math.round((poupa * 12) / 100)} fmt={(v) => emReais(Math.round(v) * 100)} />
          <div>
            <em>reais a mais em um ano</em>
            <span className="mono">{poupa === 0 ? "escolha um corte acima" : `${reais(Math.round(poupa))} por mês`}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function Previsao({ estado, hoje, total }: ComumProps) {
  const [simula, setSimula] = useState(0);
  const [foco, setFoco] = useState<{ i: number; x: number } | null>(null);
  const quadro = useRef<HTMLDivElement>(null);
  const serie = useMemo(() => futuro(total - simula, estado.recurring_transactions, estado.transactions, hoje), [total, simula, estado.recurring_transactions, estado.transactions, hoje]);
  const livre = livreAte(serie);
  const fim = fimDoMes(hoje);
  const saldoNoFim = serie.find((d) => d.dia === fim)?.saldo ?? total;
  const minimo = serie.reduce((m, d, i) => (d.saldo < (serie[m]?.saldo ?? 0) ? i : m), 0);
  const { caixa, peca } = usePeca((el, sinal) => relevo(el, sinal));
  usePor(JSON.stringify(serie.map((d) => [d.saldo, d.itens.length])), (entrada) =>
    peca.current?.por(
      serie.map((d, i) => ({ v: d.saldo, min: i === minimo, ev: d.itens.length > 0, entra: d.itens.some((p) => p.recorrente.kind === "income") })),
      entrada,
    ),
  );
  const visto = foco === null ? undefined : serie[foco.i];
  let corre = total - simula;

  return (
    <div className="dv pre20" data-secao="previsao">
      <div className="g20">
        <div className="col">
          <Grande valor={livre.valor} dados={{ livre: livre.valor }}>
            <span>{livre.valor < 0 ? "vai faltar" : "livre"}</span>
            <span>{`até ${rotuloDoDia(livre.dia, hoje)}`}</span>
            <span className="fim29" data-previsao={saldoNoFim}>{`${diaCurto(fim)}: ${reais(saldoNoFim)}`}</span>
          </Grande>
        </div>
        <div className="col sim20" data-entra>
          <p className="mono kicker">e se eu gastar</p>
          <label className="pilula campo20">
            <span className="pilula-ic">R$</span>
            <EntradaMoeda rotulo="valor para simular" placeholder="0,00" value={simula === 0 ? "" : formatar(simula)} onChange={(e) => setSimula(centavosDigitados(e.target.value) ?? 0)} />
          </label>
          <p id="simVer" aria-live="polite">
            {simula === 0 ? (
              "digite um valor e veja o gráfico mudar"
            ) : (
              <>
                <b className={livre.valor < 0 ? "vermelho" : "verde"}>{livre.valor < 0 ? "não cabe." : "cabe."}</b>
                {` ${livre.valor < 0 ? "faltam" : "sobram"} ${reais(Math.abs(livre.valor))} até ${rotuloDoDia(livre.dia, hoje)}`}
              </>
            )}
          </p>
        </div>
      </div>
      <div
        className="pre-caixa"
        id="preCaixa"
        ref={quadro}
        data-entra
        onPointerMove={(e) => {
          const b = quadro.current?.getBoundingClientRect();
          if (b === undefined) return;
          const i = Math.max(0, Math.min(serie.length - 1, Math.floor(((e.clientX - b.left) / (b.width - FOLGA_DO_RELEVO)) * serie.length)));
          peca.current?.focar(i);
          setFoco({ i, x: Math.min(b.width - 210, Math.max(0, ((i + 0.5) / serie.length) * b.width - 100)) });
        }}
        onPointerLeave={() => setFoco(null)}
      >
        <div id="preGraf" ref={caixa}>
          <canvas role="img" aria-label={`saldo dos próximos ${serie.length} dias; o menor é ${reais(serie[minimo]?.saldo ?? 0)} em ${rotuloDoDia(serie[minimo]?.dia ?? hoje, hoje)}`} />
        </div>
        <div className="mono grafico-eixo">
          {[0, 7, 14, 21, 28, 35].map((o) => (
            <span key={o}>{rotuloDoDia(somarDias(hoje, o), hoje)}</span>
          ))}
        </div>
        <div className={`console dica18${visto === undefined ? "" : " ve"}`} style={{ left: foco?.x ?? 0 }}>
          {visto !== undefined && (
            <>
              <span className="mono">{rotuloDoDia(visto.dia, hoje)}</span>
              <b>{reais(visto.saldo)}</b>
              {visto.itens.map((i) => (
                <span key={`${i.recorrente.id}|${i.periodo}`}>{`${i.recorrente.description} ${valorDaRegra(i.recorrente)}`}</span>
              ))}
            </>
          )}
        </div>
      </div>
      <div className="pre-cards" data-entra>
        {serie.every((d) => d.itens.length === 0) && <p className="com29-vazio">nenhuma conta fixa por cair</p>}
        {serie.flatMap((d, off) =>
          d.itens.map((i) => {
            corre += valorAssinado(i.recorrente);
            return (
              <article key={`${i.recorrente.id}|${i.periodo}`} className={`tile previsto14 ${i.recorrente.kind === "income" ? "azul" : corre < 0 ? "t2 falta" : "t2"}`}>
                <span className="mono">{i.vencimento < hoje ? "atrasada" : off < 2 ? rotuloDoDia(d.dia, hoje) : `em ${off} dias`}</span>
                <div>
                  <b>{d.dia.slice(8)}</b>
                  <span className="nome">{i.recorrente.description}</span>
                  <span className="val">{valorDaRegra(i.recorrente)}</span>
                  <span className="mono freq">{`fica ${reais(corre)}`}</span>
                </div>
              </article>
            );
          }),
        )}
      </div>
    </div>
  );
}

function Receber({ abertos, hoje, aoAbrir, aoReceber, aoReceberDe }: { abertos: Lancamento[]; hoje: string; aoAbrir: (l: Lancamento) => void; aoReceber: (l: Lancamento, origem: Element) => void; aoReceberDe: (quem: string, origem: Element) => void }) {
  const pessoas = [...new Set(abertos.map((l) => l.reimbursable_by ?? ""))]
    .map((quem) => {
      const ls = abertos.filter((l) => l.reimbursable_by === quem);
      return { quem, n: ls.length, v: ls.reduce((s, l) => s + l.amount_cents, 0) };
    })
    .toSorted((a, b) => b.v - a.v);
  const total = pessoas.reduce((s, p) => s + p.v, 0);
  const antigo = abertos[abertos.length - 1];
  const espera = antigo === undefined ? 0 : Math.max(0, Math.round((Date.parse(hoje) - Date.parse(antigo.day)) / 86_400_000));
  const { caixa, peca } = usePeca((el, sinal) => placas(el, sinal));
  const lista = pessoas.map((p) => ({ valor: p.v, rot: p.quem.toLowerCase(), txt: emReais(p.v) }));
  usePor(JSON.stringify(lista), (entrada) => peca.current?.por(lista, entrada));
  return (
    <div className="dv g20" data-secao="receber">
      <div className="col">
        <Grande valor={total}>
          <span>para voltar</span>
          <span>{pessoas.length === 1 ? "de uma pessoa" : `de ${pessoas.length} pessoas`}</span>
        </Grande>
        <p className="mono sub20" data-entra>
          {abertos.length === 0 ? "ninguém te deve nada" : "gastos seus que alguém vai devolver"}
        </p>
        <div className="rolo listas20" data-entra>
          {pessoas.length > 0 && (
            <section>
              <header>
                <span className="mono">quem deve</span>
                <b>{reais(total)}</b>
              </header>
              {pessoas.map((p) => (
                <div key={p.quem} className="g18 receber29" data-pessoa={p.quem}>
                  <span className="g18-n">{p.quem}</span>
                  <Segs f={p.v / Math.max(1, total)} cor="entra" />
                  <b>{reais(p.v)}</b>
                  <button type="button" className="p-bt" aria-label={`${p.quem} devolveu tudo`} onClick={(e) => aoReceberDe(p.quem, e.currentTarget)}>
                    devolveu
                  </button>
                </div>
              ))}
            </section>
          )}
        </div>
      </div>
      <Peca caixa={caixa} id="cartaoPeca" rotulo="quanto cada pessoa deve" />
      <div className="col">
        <p className="mono kicker" data-entra>
          um por um
        </p>
        <div className="rolo linhas20" data-entra>
          {abertos.length === 0 && <p className="com29-vazio">tudo devolvido</p>}
          {abertos.map((l) => (
            <div key={l.id} className="d-c receber14" data-receber={l.id}>
              <button type="button" className="rec18-n" onClick={() => aoAbrir(l)}>
                <b>{l.description}</b>
                <span className="mono">{`${l.reimbursable_by ?? ""} · ${rotuloDoDia(l.day, hoje)}`}</span>
              </button>
              <span className="lanc-valor mais">{reais(l.amount_cents)}</span>
              <button type="button" className="p-bt" aria-label={`Recebi ${l.description}`} onClick={(e) => aoReceber(l, e.currentTarget)}>
                recebi
              </button>
            </div>
          ))}
        </div>
        {antigo !== undefined && (
          <div className="recorde" data-entra>
            <Conta valor={espera} />
            <div>
              <em>{espera === 1 ? "dia de espera" : "dias de espera"}</em>
              <span className="mono">{`${antigo.description} · ${haQuantosDias(antigo.day, hoje)}`}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Fixas({ recorrentes, hoje, aoAlternar, aoEditar }: { recorrentes: Recorrente[]; hoje: string; aoAlternar: (r: Recorrente) => void; aoEditar: (r: Recorrente | null) => void }) {
  const ativas = recorrentes.filter((r) => r.active);
  const somar = (kind: Recorrente["kind"]) => ativas.reduce((s, r) => s + (r.kind === kind ? custoMensal(r) : 0), 0);
  const sai = somar("expense");
  const entra = somar("income");
  const p = entra === 0 ? 0 : sai / entra;
  const ordem = recorrentes.toSorted((a, b) => diaNoMes(a, hoje) - diaNoMes(b, hoje) || a.description.localeCompare(b.description));
  const maior = Math.max(1, ...recorrentes.map((r) => r.amount_cents));
  const abrir = useAtual((id: string) => aoEditar(recorrentes.find((r) => r.id === id) ?? null));
  const alternar = useAtual((id: string) => {
    const r = recorrentes.find((x) => x.id === id);
    if (r !== undefined) aoAlternar(r);
  });
  const { caixa, peca } = usePeca((el, sinal) => canos(el, sinal, { aoFechar: (id) => alternar.current(id) }));
  const lista = ordem.filter((r) => r.kind === "expense").map((r) => ({ id: r.id, dia: diaNoMes(r, hoje), valor: custoMensal(r), ativa: r.active, txt: r.description, rot: "", cls: r.active ? "um" : "um fechado29" }));
  const mes = { entra, livre: entra - sai, dia: Number(hoje.slice(8)) };
  usePor(JSON.stringify([lista, mes]), (entrada) => peca.current?.por(lista.map((c) => ({ ...c, nome: `editar ${c.txt}`, aoClicar: () => abrir.current(c.id) })), mes, entrada));
  return (
    <div className="dv g20" data-secao="fixas">
      <div className="col">
        <Grande valor={sai}>
          <span>saem todo mês</span>
          <span>sem perguntar</span>
        </Grande>
        <p className="mono sub20" data-entra>
          {recorrentes.length === 0 ? (
            "nenhuma conta fixa ainda"
          ) : entra === 0 ? (
            "nada entra todo mês"
          ) : (
            <>
              {"leva "}
              <b>{`${Math.round(p * 100)}%`}</b>
              {" do que entra"}
            </>
          )}
        </p>
        <div className="listas20 fix-topo" data-entra>
          <section>
            <header>
              <span className="mono">por mês</span>
              <b>{reais(entra - sai)}</b>
            </header>
            <LinhaG nome="entra" f={entra === 0 ? 0 : 1} cor="entra" valor={reais(entra)} nota="" />
            <LinhaG nome="já tem dono" f={entra === 0 ? (sai === 0 ? 0 : 1) : p} valor={reais(sai)} nota={entra === 0 ? "" : `${Math.round(p * 100)}%`} />
          </section>
        </div>
        <p className="fix29">No dia, elas entram sozinhas no extrato ou viram tarefa no hoje. Você escolhe em cada uma.</p>
        <div className="agua-acoes" data-entra>
          <button type="button" className="pilula" onClick={() => aoEditar(null)}>
            <span className="pilula-ic">+</span>
            <Rola>Nova conta fixa</Rola>
          </button>
        </div>
      </div>
      <Peca caixa={caixa} id="mesPeca" rotulo="as contas do mês" />
      <div className="col">
        <p className="mono kicker" data-entra>
          todo mês
        </p>
        <div className="rolo" id="fixLista" data-entra>
          {ordem.length === 0 && <p className="com29-vazio">aluguel, internet, salário…</p>}
          {ordem.map((r) => (
            <div key={r.id} className={`rec13${r.active ? "" : " parada"}`} data-rec={r.id}>
              <b className="rec13-dia">{diaDaRegra(r)}</b>
              <button type="button" className="rec18-n rec13-abrir" title={r.active ? rotuloDaRegra(r) : "pausada"} onClick={() => aoEditar(r)}>
                <b>{r.description}</b>
                {(r.as_task || r.variable) && <span className="mono">{[r.as_task ? "tarefa" : "", r.variable ? "varia" : ""].filter(Boolean).join(" · ")}</span>}
              </button>
              <Segs f={r.amount_cents / maior} n={16} cor={r.kind === "income" ? "entra" : ""} />
              <span className={`lanc-valor${r.kind === "income" ? " mais" : ""}`}>{valorDaRegra(r)}</span>
              <button type="button" role="switch" aria-checked={r.active} aria-label={`${r.description} ativa`} className={`rec13-chave${r.active ? " on" : ""}`} onClick={() => aoAlternar(r)}>
                <i />
              </button>
            </div>
          ))}
        </div>
        <div className="recorde" data-entra>
          <Conta valor={Math.round((entra - sai) / 100)} fmt={(v) => emReais(Math.round(v) * 100)} />
          <div>
            <em>livres por mês</em>
            <span className="mono">reais, antes do resto</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function NovoNome({ rotulo, exemplo, acao, aoCriar }: { rotulo: string; exemplo: string; acao: string; aoCriar: (nome: string) => void }) {
  const [nome, setNome] = useState("");
  const enviar = (e: FormEvent) => {
    e.preventDefault();
    if (nome.trim() === "") return;
    aoCriar(nome.trim());
    setNome("");
  };
  return (
    <form className="novo-nome" autoComplete="off" onSubmit={enviar}>
      <input aria-label={rotulo} placeholder={exemplo} maxLength={200} value={nome} onChange={(e) => setNome(e.target.value)} />
      <button type="submit" className="mono">
        {acao}
      </button>
    </form>
  );
}

interface FichaProps {
  l: Lancamento;
  hoje: string;
  contas: Estado["accounts"];
  categorias: Estado["categories"];
  devedores: string[];
  recorrente: Recorrente | null;
  descricao: RefObject<HTMLInputElement | null>;
  aoAlterar: (patch: LancamentoPatch, rotulo?: string) => void;
  aoDuplicar: () => void;
  aoExcluir: () => void;
  aoFechar: () => void;
}

function Ficha({ l, hoje, contas, categorias, devedores, recorrente, descricao, aoAlterar, aoDuplicar, aoExcluir, aoFechar }: FichaProps) {
  const [texto, setTexto] = useState(l.description);
  useEffect(() => setTexto(l.description), [l.description]);
  const chip = (ativo: boolean, rotulo: string, patch: LancamentoPatch) => (
    <button key={rotulo} type="button" className={ativo ? "on" : ""} aria-pressed={ativo} onClick={() => !ativo && aoAlterar(patch)}>
      {rotulo}
    </button>
  );
  return (
    <div className="ficha13" data-ficha={l.id}>
      <div className="ficha13-topo">
        <span className="mono">{`lançamento · ${rotuloDoDia(l.day, hoje)}`}</span>
        <button type="button" className="fechar" aria-label="voltar ao extrato" onClick={aoFechar}>
          ×
        </button>
      </div>
      <div className={`ficha13-valor${l.kind === "income" ? " mais" : ""}`}>
        <span>{l.kind === "income" ? "+R$" : "−R$"}</span>
        <CampoMoeda rotulo="Valor" valor={l.amount_cents} aoConfirmar={(v) => v > 0 && v !== l.amount_cents && aoAlterar({ amount_cents: v })} />
      </div>
      <input
        ref={descricao}
        className="ficha13-desc"
        aria-label="Descrição"
        maxLength={500}
        spellCheck={false}
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        onBlur={() => {
          const novo = texto.trim();
          if (novo === "") setTexto(l.description);
          else if (novo !== l.description) aoAlterar({ description: novo });
        }}
      />
      <div className="ficha13-linha">
        <span className="mono">categoria</span>
        <div className="chips13">
          {categorias.map((c) => chip(l.category_id === c.id, c.name, { category_id: c.id }))}
          {chip(l.category_id === null, "nenhuma", { category_id: null })}
        </div>
      </div>
      <div className="ficha13-linha">
        <span className="mono">conta</span>
        <div className="chips13">{contas.map((c) => chip(l.account_id === c.id, c.name, { account_id: c.id }))}</div>
      </div>
      <div className="ficha13-linha">
        <span className="mono">tipo</span>
        <div className="chips13">
          {chip(l.kind === "expense", "saída", { kind: "expense" })}
          {chip(l.kind === "income", "entrada", { kind: "income", ...(l.reimbursable_by === null ? {} : { reimbursable_by: null, reimbursed_on: null }) })}
        </div>
      </div>
      <div className="ficha13-linha">
        <span className="mono">dia</span>
        <div className="chips13">
          {[hoje, somarDias(hoje, -1)].map((d) => chip(l.day === d, rotuloDoDia(d, hoje), { day: d }))}
          <input type="date" aria-label="Outro dia" value={l.day} onChange={(e) => /^2\d{3}-/.test(e.target.value) && e.target.value !== l.day && aoAlterar({ day: e.target.value })} />
        </div>
      </div>
      {l.recurring_id !== null && <p className="mono ficha13-rec">{recorrente === null ? "↻ gerado por uma recorrente excluída" : `↻ gerado por ${recorrente.description} · ${rotuloDaRegra(recorrente)}`}</p>}
      {l.kind === "expense" && (
        <div className="ficha13-linha">
          <span className="mono">devolvem?</span>
          <div className="chips13">
            {chip(l.reimbursable_by === null, "não", { reimbursable_by: null, reimbursed_on: null })}
            <Devedor key={l.reimbursable_by} devedores={devedores} valor={l.reimbursable_by} aoEscolher={(quem) => aoAlterar({ reimbursable_by: quem }, `a receber de ${quem}`)} />
          </div>
        </div>
      )}
      {l.reimbursable_by !== null && (
        <p className="mono ficha13-rec receber14-nota">
          <span>{l.reimbursed_on === null ? `a receber de ${l.reimbursable_by}` : `devolvido por ${l.reimbursable_by} · ${rotuloDoDia(l.reimbursed_on, hoje)}`}</span>
          {l.reimbursed_on === null ? (
            <button type="button" onClick={() => aoAlterar({ reimbursed_on: hoje }, `recebido de ${l.reimbursable_by ?? ""}`)}>
              recebi hoje
            </button>
          ) : (
            <button type="button" onClick={() => aoAlterar({ reimbursed_on: null }, "voltou a ficar em aberto")}>
              não recebi
            </button>
          )}
        </p>
      )}
      <div className="ficha13-pe mono">
        <span>e edita · d duplica · ⌫ exclui · esc volta</span>
        <span>
          <button type="button" onClick={aoDuplicar}>
            duplicar
          </button>
          <button type="button" className="perigo" onClick={aoExcluir}>
            excluir
          </button>
        </span>
      </div>
    </div>
  );
}
