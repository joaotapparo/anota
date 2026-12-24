import type { QueryClient } from "@tanstack/react-query";
import { somarDias, uuidv7, type Lancamento, type Orcamento, type Recorrente } from "@anota/shared";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { api, type Estado, type LancamentoNovo, type LancamentoPatch, type RecorrenteNova } from "./api";
import type { Aviso } from "./comum";
import { AjustarSaldo, Devedor, Lancar, type Rascunho } from "./DinheiroForm";
import { aReceber, comSinal, diaDaRegra, extrato, inicioDaRegra, mudarMes, nomeDoMes, numero, ordenadas, pct, quemDeve, reais, resumoDoMes, rotuloDaRegra, rotuloDoDia, saldoDaConta, valorAssinado, type GastoDaCategoria } from "./dinheiroVista";
import { REDUZ } from "./efeitos";
import { Analise } from "./Analise";
import { aplicarLinha, refrescar } from "./estado";
import { CampoMoeda } from "./Moeda";

type Aba = "lancamentos" | "metas" | "recorrentes" | "receber" | "analise";
type Modal = { tipo: "lancar" } | { tipo: "recorrente"; recorrente: Recorrente | null } | { tipo: "ajuste" };

const ABAS: [Aba, string][] = [["lancamentos", "extrato"], ["metas", "metas"], ["recorrentes", "recorrentes"], ["receber", "a receber"], ["analise", "análise"]];
const TRACOS = 48;
const SEGMENTOS = 20;
const PASSO_META = 5000;

interface DinheiroProps {
  token: string;
  client: QueryClient;
  estado: Estado;
  hoje: string;
  offset: number;
  aviso: Aviso | null;
  executar: (operacao: () => Promise<void>) => Promise<boolean>;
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

function useNumero(alvo: number): number {
  const [valor, setValor] = useState(REDUZ ? alvo : 0);
  const atual = useRef(valor);
  useEffect(() => {
    if (REDUZ) {
      setValor(alvo);
      return;
    }
    const de = atual.current;
    const t0 = performance.now();
    let quadro = 0;
    const passo = (agora: number) => {
      const p = Math.min(1, Math.max(0, (agora - t0) / 900));
      atual.current = Math.round(de + (alvo - de) * (1 - Math.pow(1 - p, 3)));
      setValor(atual.current);
      if (p < 1) quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(quadro);
  }, [alvo]);
  return valor;
}

function AvisoDoDinheiro({ aviso }: { aviso: Aviso | null }) {
  const [visivel, setVisivel] = useState(false);
  useEffect(() => {
    setVisivel(aviso !== null);
    if (aviso === null) return;
    const prazo = window.setTimeout(() => setVisivel(false), 5000);
    return () => window.clearTimeout(prazo);
  }, [aviso]);
  if (!visivel || aviso === null) return null;
  return (
    <div className="aviso entrar din-aviso" role="status">
      <b className="sinal">{aviso.sinal}</b>
      <span>{aviso.texto}</span>
      {aviso.desfazer !== undefined && (
        <button
          type="button"
          onClick={() => {
            aviso.desfazer?.();
            setVisivel(false);
          }}
        >
          desfazer
        </button>
      )}
    </div>
  );
}

function Medidor({ valor, mes, aoMes }: { valor: number | null; mes: string; aoMes: (passo: number) => void }) {
  const acesos = Math.round(Math.min(1, (valor ?? 0) / 100) * TRACOS);
  return (
    <div className="medidor">
      <svg viewBox="0 0 300 170" aria-hidden="true">
        {Array.from({ length: TRACOS }, (_, i) => {
          const a = Math.PI + (i / (TRACOS - 1)) * Math.PI;
          const r = i % 6 === 0 ? 104 : 112;
          const classe = i >= acesos ? "" : i >= TRACOS * 0.8 ? "on alto" : "on";
          return <line key={i} className={classe} x1={150 + r * Math.cos(a)} y1={160 + r * Math.sin(a)} x2={150 + 142 * Math.cos(a)} y2={160 + 142 * Math.sin(a)} />;
        })}
      </svg>
      <div className="medidor-centro">
        <span className="mono pilula-mini">
          <button type="button" aria-label="Mês anterior" onClick={() => aoMes(-1)}>
            ‹
          </button>
          <span data-mes>{nomeDoMes(mes)}</span>
          <button type="button" aria-label="Próximo mês" onClick={() => aoMes(1)}>
            ›
          </button>
        </span>
        <b data-metas>{valor === null ? "—" : `${valor}%`}</b>
        <span className="mono">{valor === null ? "sem metas" : "das metas usadas"}</span>
      </div>
    </div>
  );
}

function Barra({ g }: { g: GastoDaCategoria }) {
  const p = pct(g);
  const acesos = Math.round(Math.min(1, p) * SEGMENTOS);
  return (
    <li>
      <span className="mono cat-nome">{g.categoria.name}</span>
      <span className="segs" aria-hidden="true">
        {Array.from({ length: SEGMENTOS }, (_, k) => (
          <i key={k} style={{ "--k": k } as CSSProperties} className={k >= acesos ? "" : p >= 0.9 ? "on alto" : "on"} />
        ))}
      </span>
      <span className="mono">{`${Math.round(p * 100)}%`}</span>
    </li>
  );
}

export function Dinheiro({ token, client, estado, hoje, offset, aviso, executar, avisar, alvo, aoAbrirAlvo }: DinheiroProps) {
  const [mes, setMes] = useState(hoje.slice(0, 7));
  const [filtro, setFiltro] = useState<string | null>(null);
  const [aba, setAba] = useState<Aba>("lancamentos");
  const [sel, setSel] = useState<string | null>(null);
  const [modal, setModal] = useState<Modal | null>(null);
  const descricao = useRef<HTMLInputElement>(null);

  const contas = useMemo(() => ordenadas(estado.accounts.filter((c) => !c.archived)), [estado.accounts]);
  const categorias = useMemo(() => ordenadas(estado.categories), [estado.categories]);
  const saldos = useMemo(() => new Map(estado.accounts.map((c) => [c.id, saldoDaConta(c.id, estado.transactions, estado.balance_adjustments)])), [estado.accounts, estado.transactions, estado.balance_adjustments]);
  const resumo = useMemo(() => resumoDoMes(mes, estado.transactions, estado.categories, estado.budgets), [mes, estado.transactions, estado.categories, estado.budgets]);
  const dias = useMemo(() => extrato(estado.transactions, mes, filtro), [estado.transactions, mes, filtro]);
  const total = [...saldos.values()].reduce((s, v) => s + v, 0);
  const mostrado = useNumero(total);
  const ficha = estado.transactions.find((l) => l.id === sel) ?? null;
  const comMeta = resumo.categorias.filter((g) => g.meta !== null).toSorted((a, b) => pct(b) - pct(a));

  const abertos = useMemo(() => aReceber(estado.transactions), [estado.transactions]);
  const devedores = useMemo(() => quemDeve(estado.transactions), [estado.transactions]);

  const alvoAtual = useRef(aoAbrirAlvo);
  alvoAtual.current = aoAbrirAlvo;
  useEffect(() => {
    if (alvo === null) return;
    const l = estado.transactions.find((x) => x.id === alvo);
    if (l !== undefined) {
      setMes(l.day.slice(0, 7));
      setFiltro(null);
      setAba("lancamentos");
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

  const lancar = (r: Rascunho): Promise<boolean> =>
    executar(async () => {
      const l = await api.criarLancamento(token, { ...r, id: uuidv7(), notes: "", reimbursed_on: null, card_statement: null });
      guardar(l);
      setMes(l.day.slice(0, 7));
      setAba("lancamentos");
      setSel(null);
      avisar("+", `${comSinal(valorAssinado(l))} · ${nomeDaConta(l.account_id)}`, () => void executar(() => remover(l)));
    });

  const alterar = (l: Lancamento, patch: LancamentoPatch, rotulo = "salvo"): void => {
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
    void executar(async () => {
      const copia = await api.criarLancamento(token, { ...copiaDe(l), day: hoje, reimbursed_on: null, card_statement: null });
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

  const salvarRecorrente = (original: Recorrente | null, campos: Omit<RecorrenteNova, "id" | "start_day" | "end_day" | "active">): Promise<boolean> =>
    executar(async () => {
      const mudouRegra = original === null || (["frequency", "day_of_month", "day_of_week", "month"] as const).some((k) => original[k] !== campos[k]);
      const start_day = mudouRegra ? inicioDaRegra(campos, hoje) : original.start_day;
      const r = original === null ? await api.criarRecorrente(token, { ...campos, id: uuidv7(), start_day, end_day: null, active: true }) : await api.editarRecorrente(token, original.id, { ...campos, start_day });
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
          const campos = { description: r.description, amount_cents: r.amount_cents, kind: r.kind, account_id: r.account_id, category_id: r.category_id, frequency: r.frequency, day_of_month: r.day_of_month, day_of_week: r.day_of_week, month: r.month, as_task: r.as_task };
          guardarRecorrente(await api.criarRecorrente(token, { ...campos, id: uuidv7(), start_day: inicioDaRegra(r, somarDias(hoje, 1)), end_day: r.end_day, active: r.active }));
        });
      });
    });

  const conciliar = (conta: string, real: number): Promise<boolean> =>
    executar(async () => {
      if (real === (saldos.get(conta) ?? 0)) {
        avisar("✓", "o saldo já confere");
        return;
      }
      const a = await api.conciliar(token, { id: uuidv7(), account_id: conta, day: hoje, real_balance_cents: real });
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
    const alvo = e.target instanceof HTMLElement ? e.target : null;
    if (modal !== null || e.metaKey || e.ctrlKey || e.altKey) return;
    if (alvo !== null && (alvo.tagName === "INPUT" || alvo.isContentEditable)) {
      if (e.key === "Escape") alvo.blur();
      return;
    }
    if (e.key === "l" && contas.length > 0) {
      e.preventDefault();
      setModal({ tipo: "lancar" });
    } else if (ficha === null) return;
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
      <section className="tela t-dinheiro vazio" data-tela="dinheiro">
        <AvisoDoDinheiro aviso={aviso} />
        <div className="din-comeco">
          <p className="mono din-rot">dinheiro</p>
          <h1>Crie a primeira conta.</h1>
          <p>Os lançamentos, as metas e o saldo ficam ligados a uma conta. Depois de criar, use “ajustar saldo” para informar quanto há nela.</p>
          <NovoNome rotulo="Nome da conta" exemplo="conta corrente" acao="criar conta" aoCriar={criarConta} />
        </div>
      </section>
    );
  }

  return (
    <section className="tela t-dinheiro" data-tela="dinheiro">
      <AvisoDoDinheiro aviso={aviso} />
      <div className="din-esq">
        <div className="mono din-topo">
          <span>dinheiro anda devagar</span>
          <span className="etiqueta">{`${mes.slice(5, 7)}.${mes.slice(0, 4)}`}</span>
        </div>
        <h1 className="saldo-grande">
          <span>SALDO</span>
          <span className="saldo-linha" data-saldo={total}>
            <span className="caixa-ic" aria-hidden="true">
              {Array.from({ length: 9 }, (_, i) => (
                <i key={i} />
              ))}
            </span>
            <span>
              {mostrado < 0 ? "−" : ""}
              {numero(mostrado).slice(0, -3)}
              <span className="centavos">{numero(mostrado).slice(-3)}</span>
            </span>
          </span>
        </h1>
        <p className="mono saldo-mes">
          no mês · <span className="verde" data-entradas>{`+R$ ${numero(resumo.entradas)}`}</span> · <span className="vermelho" data-saidas>{`−R$ ${numero(resumo.saidas)}`}</span>
          {resumo.aReceber > 0 && (
            <>
              {" · "}
              <button
                type="button"
                className="mono din-receber"
                onClick={() => {
                  setAba("receber");
                  setSel(null);
                }}
              >
                {`a receber R$ ${numero(resumo.aReceber)}`}
              </button>
            </>
          )}
        </p>
        <div className="contas13" role="group" aria-label="Contas">
          {contas.map((c) => (
            <button
              key={c.id}
              type="button"
              className={filtro === c.id ? "on" : ""}
              aria-pressed={filtro === c.id}
              title={filtro === c.id ? "mostrar todas" : "filtrar o extrato"}
              onClick={() => {
                setFiltro(filtro === c.id ? null : c.id);
                setAba("lancamentos");
                setSel(null);
              }}
            >
              <span className="mono">{c.name}</span>
              <b>{reais(saldos.get(c.id) ?? 0)}</b>
            </button>
          ))}
        </div>
        <div className="din-meio">
          <Medidor
            valor={resumo.metasPct}
            mes={mes}
            aoMes={(passo) => {
              setMes(mudarMes(mes, passo));
              setSel(null);
            }}
          />
          {comMeta.length === 0 ? <p className="mono din-sem">defina limites na aba metas</p> : <ul className="categorias">{comMeta.slice(0, 5).map((g) => <Barra key={g.categoria.id} g={g} />)}</ul>}
        </div>
        <div className="din-acoes">
          <button type="button" className="cta" onClick={() => setModal({ tipo: "lancar" })}>
            <span>Lançar</span>
            <span className="cta-seta" aria-hidden="true">
              ↗
            </span>
          </button>
          <span className="divisor" />
          <button type="button" className="cta-escuro mono" onClick={() => setModal({ tipo: "ajuste" })}>
            <span>
              ajustar <b>saldo</b> da conta
            </span>
            <span className="cta-seta escura" aria-hidden="true">
              ↙
            </span>
          </button>
        </div>
      </div>

      <div className="din-dir">
        <div className="holo" aria-hidden="true">
          <i className="fita f1" />
          <i className="fita f2" />
          <i className="fita f3" />
          <i className="brilho" />
        </div>
        <div className="extrato console">
          <div className="faixa abas13" role="group" aria-label="Seções">
            {ABAS.map(([a, nome]) => (
              <button
                key={a}
                type="button"
                className={aba === a ? "on" : ""}
                aria-pressed={aba === a}
                onClick={() => {
                  setAba(a);
                  setSel(null);
                }}
              >
                {nome}
              </button>
            ))}
          </div>
          {ficha !== null ? (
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
          ) : aba === "lancamentos" ? (
            <div className="extrato-lista">
              {filtro !== null && (
                <p className="mono dica13">
                  só {nomeDaConta(filtro)}{" "}
                  <button type="button" aria-label="Mostrar todas as contas" onClick={() => setFiltro(null)}>
                    ×
                  </button>
                </p>
              )}
              {dias.length === 0 && <p className="mono dica13">nada lançado em {nomeDoMes(mes)}</p>}
              {dias.map((d) => (
                <div key={d.dia}>
                  <p className="dia-rot">{rotuloDoDia(d.dia, hoje)}</p>
                  {d.lancamentos.map((l) => (
                    <button key={l.id} type="button" className="lanc" data-lanc={l.id} onClick={() => setSel(l.id)}>
                      <span className="lanc-ic" aria-hidden="true">
                        {nomeDaCategoria(l.category_id).normalize("NFD").charAt(0).toUpperCase()}
                      </span>
                      <span className="lanc-desc">
                        <b>{l.description}</b>
                        <span>{`${nomeDaCategoria(l.category_id)} · ${nomeDaConta(l.account_id)}${l.recurring_id !== null ? " · ↻" : ""}${l.reimbursable_by !== null ? (l.reimbursed_on === null ? " · a receber" : " · devolvido") : ""}`}</span>
                      </span>
                      <span className={`lanc-valor${l.kind === "income" ? " mais" : ""}`}>{comSinal(valorAssinado(l))}</span>
                    </button>
                  ))}
                </div>
              ))}
            </div>
          ) : aba === "metas" ? (
            <div className="extrato-lista">
              <p className="mono dica13">limite por mês em cada categoria</p>
              {resumo.categorias.map((g) => {
                const limite = g.meta?.monthly_limit_cents ?? 0;
                return (
                  <div key={g.categoria.id} className={`meta13${g.meta !== null && g.gasto > limite ? " estourou" : ""}`} data-meta={g.categoria.name}>
                    <div>
                      <b>{g.categoria.name.toLowerCase()}</b>
                      <span className="mono">
                        {`${reais(g.gasto)} de R$ `}
                        <CampoMoeda rotulo={`Limite de ${g.categoria.name}`} valor={limite} aoConfirmar={(v) => definirLimite(g, v)} />
                      </span>
                    </div>
                    <span className="meta13-passo">
                      <button type="button" className="mono" aria-label={`Menos 50 reais em ${g.categoria.name}`} disabled={limite === 0} onClick={() => definirLimite(g, Math.max(0, limite - PASSO_META))}>
                        −50
                      </button>
                      <button type="button" className="mono" aria-label={`Mais 50 reais em ${g.categoria.name}`} onClick={() => definirLimite(g, limite + PASSO_META)}>
                        +50
                      </button>
                    </span>
                    <span className="meta13-barra">
                      <i style={{ width: `${Math.min(1, pct(g)) * 100}%` }} />
                    </span>
                  </div>
                );
              })}
              <NovoNome rotulo="Nova categoria" exemplo="nova categoria" acao="criar" aoCriar={criarCategoria} />
            </div>
          ) : aba === "receber" ? (
            <div className="extrato-lista">
              <p className="mono dica13">{abertos.length === 0 ? "ninguém te deve nada" : "gastos que alguém vai devolver"}</p>
              {abertos.map((l) => (
                <div key={l.id} className="receber14" data-receber={l.id}>
                  <button type="button" className="lanc-desc" onClick={() => setSel(l.id)}>
                    <b>{l.description}</b>
                    <span>{`${l.reimbursable_by ?? ""} · ${rotuloDoDia(l.day, hoje)}`}</span>
                  </button>
                  <span className="lanc-valor">{reais(l.amount_cents)}</span>
                  <button type="button" className="mono" aria-label={`Recebi ${l.description}`} onClick={() => alterar(l, { reimbursed_on: hoje }, `recebido de ${l.reimbursable_by ?? ""} · ${reais(l.amount_cents)}`)}>
                    recebi
                  </button>
                </div>
              ))}
            </div>
          ) : aba === "analise" ? (
            <Analise saldo={total} estado={estado} mes={mes} hoje={hoje} nomeDaCategoria={nomeDaCategoria} />
          ) : (
            <div className="extrato-lista">
              <p className="mono dica13">entram sozinhas no dia, ou viram tarefa no hoje</p>
              {estado.recurring_transactions
                .toSorted((a, b) => a.description.localeCompare(b.description))
                .map((r) => (
                  <div key={r.id} className={`rec13${r.active ? "" : " parada"}`} data-rec={r.id}>
                    <button type="button" className="rec13-abrir" onClick={() => setModal({ tipo: "recorrente", recorrente: r })}>
                      <b className="rec13-dia">{diaDaRegra(r)}</b>
                      <span>
                        <b>{r.description}</b>
                        <span className="mono">{r.active ? `${rotuloDaRegra(r)}${r.as_task ? " · tarefa" : ""}` : "pausada"}</span>
                      </span>
                      <span className={`lanc-valor${r.kind === "income" ? " mais" : ""}`}>{comSinal(valorAssinado(r))}</span>
                    </button>
                    <button type="button" role="switch" aria-checked={r.active} aria-label={`${r.description} ativa`} className={`rec13-chave${r.active ? " on" : ""}`} onClick={() => alternarRecorrente(r)}>
                      <i />
                    </button>
                  </div>
                ))}
              <button type="button" className="mono rec13-nova" onClick={() => setModal({ tipo: "recorrente", recorrente: null })}>
                + nova recorrente
              </button>
            </div>
          )}
        </div>
      </div>

      {modal?.tipo === "lancar" && <Lancar contas={contas} categorias={categorias} devedores={devedores} hoje={hoje} contaInicial={filtro} aoFechar={() => setModal(null)} aoLancar={lancar} />}
      {modal?.tipo === "recorrente" && (
        <Lancar
          contas={contas}
          categorias={categorias}
          hoje={hoje}
          contaInicial={filtro}
          recorrente={modal.recorrente}
          aoFechar={() => setModal(null)}
          aoSalvarRegra={(campos) => salvarRecorrente(modal.recorrente, campos)}
          {...(modal.recorrente === null ? {} : { aoExcluir: () => excluirRecorrente(modal.recorrente as Recorrente) })}
        />
      )}
      {modal?.tipo === "ajuste" && <AjustarSaldo contas={contas} saldos={saldos} contaInicial={filtro} aoFechar={() => setModal(null)} aoGravar={conciliar} />}
    </section>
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
  descricao: React.RefObject<HTMLInputElement | null>;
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
        <button type="button" className="mono" onClick={aoFechar}>
          ← extrato
        </button>
        <span className="mono">{`lançamento · ${rotuloDoDia(l.day, hoje)}`}</span>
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
