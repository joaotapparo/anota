import type { QueryClient } from "@tanstack/react-query";
import { contaHabitual, lerItens, semAcento, uuidv7, type ItemCompra } from "@anota/shared";
import { useMemo, useState, type FormEvent } from "react";
import { api, type Estado } from "./api";
import { Contador } from "./Contador";
import { Chips, Dialogo } from "./DinheiroForm";
import { centavosDigitados, comSinal, ordenadas } from "./dinheiroVista";
import { aplicarLinha } from "./estado";
import { EntradaMoeda, formatar } from "./Moeda";
import type { Aviso } from "./comum";

interface ComprasProps {
  token: string;
  client: QueryClient;
  estado: Estado;
  hoje: string;
  aviso: Aviso | null;
  executar: (operacao: () => Promise<void>) => Promise<boolean>;
  avisar: (sinal: string, texto: string, desfazer?: () => void) => void;
}

const apagada = <L extends { deleted_at: string | null }>(linha: L): L => ({ ...linha, deleted_at: new Date().toISOString() });

export const abertasDeCompra = (itens: readonly ItemCompra[]): ItemCompra[] =>
  itens.filter((i) => i.closed_at === null).toSorted((a, b) => Number(a.checked_at !== null) - Number(b.checked_at !== null) || a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id));

export function Compras({ token, client, estado, hoje, aviso, executar, avisar }: ComprasProps) {
  const [texto, setTexto] = useState("");
  const [fechando, setFechando] = useState(false);
  const itens = useMemo(() => abertasDeCompra(estado.shopping_items), [estado.shopping_items]);
  const pegos = itens.filter((i) => i.checked_at !== null);
  const guardar = (i: ItemCompra) => aplicarLinha(client, token, "shopping_items", i);

  const anotar = (e: FormEvent) => {
    e.preventDefault();
    const novos = lerItens(texto);
    if (novos.length === 0) return;
    setTexto("");
    void executar(async () => {
      for (const n of novos) guardar(await api.criarCompra(token, { id: uuidv7(), ...n }));
    }).then((ok) => {
      if (!ok) setTexto(texto);
    });
  };

  const marcar = (i: ItemCompra) => {
    const checked = i.checked_at === null;
    guardar({ ...i, checked_at: checked ? new Date().toISOString() : null });
    void executar(async () => guardar(await api.editarCompra(token, i.id, { checked }))).then((ok) => {
      if (!ok) guardar(i);
    });
  };

  const excluir = (i: ItemCompra) => {
    void executar(async () => {
      await api.excluirCompra(token, i.id);
      guardar(apagada(i));
      avisar("×", `tirado da lista · ${i.title}`, () => {
        void executar(async () => {
          const novo = await api.criarCompra(token, { id: uuidv7(), title: i.title, quantity: i.quantity });
          guardar(i.checked_at === null ? novo : await api.editarCompra(token, novo.id, { checked: true }));
        });
      });
    });
  };

  const fechar = (centavos: number, conta: string | null, categoria: string | null): Promise<boolean> =>
    executar(async () => {
      const levados = pegos;
      const novo = centavos > 0 && conta !== null ? { id: uuidv7(), account_id: conta, category_id: categoria, kind: "expense" as const, amount_cents: centavos, description: "compras", notes: levados.map((i) => i.title).join(", ").slice(0, 1000), day: hoje, reimbursable_by: null, reimbursed_on: null, card_statement: null } : null;
      const { transaction } = await api.fecharCompra(token, novo);
      for (const i of levados) guardar({ ...i, closed_at: new Date().toISOString() });
      if (transaction !== null) aplicarLinha(client, token, "transactions", transaction);
      avisar("✓", transaction === null ? "lista fechada" : `lista fechada · ${comSinal(-transaction.amount_cents)}`, () => {
        void executar(async () => {
          if (transaction !== null) {
            await api.excluirLancamento(token, transaction.id);
            aplicarLinha(client, token, "transactions", apagada(transaction));
          }
          for (const i of levados) guardar(await api.editarCompra(token, i.id, { closed: false }));
        });
      });
    });

  return (
    <div className="coluna compras14">
      <Contador kicker="tarefas · lista de compras" titulo="na lista" abertas={itens.length - pegos.length} total={itens.length} atrasadas={0} />
      <form className="compras14-novo" autoComplete="off" onSubmit={anotar}>
        <input aria-label="Novo item da lista" placeholder="leite, 2 kg de arroz, café" value={texto} onChange={(e) => setTexto(e.target.value)} />
        <button type="submit" className="mono" disabled={texto.trim() === ""}>
          pôr na lista
        </button>
      </form>
      {aviso !== null && (
        <p className="mono compras14-aviso" role="status">
          <span>{`${aviso.sinal} ${aviso.texto}`}</span>
          {aviso.desfazer !== undefined && (
            <button type="button" onClick={aviso.desfazer}>
              desfazer
            </button>
          )}
        </p>
      )}
      {itens.length === 0 ? (
        <p className="mono compras14-vazio">a lista está vazia · separe os itens por vírgula</p>
      ) : (
        <ul className="compras14-lista">
          {itens.map((i) => (
            <li key={i.id} className={i.checked_at === null ? "" : "pego"} data-compra={i.id}>
              <button type="button" className="compras14-item" aria-pressed={i.checked_at !== null} onClick={() => marcar(i)}>
                <i aria-hidden="true">✓</i>
                <b>{i.title}</b>
                {i.quantity !== "" && <span className="mono">{i.quantity}</span>}
              </button>
              <button type="button" className="compras14-tirar" aria-label={`Tirar ${i.title}`} onClick={() => excluir(i)}>
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      {pegos.length > 0 && (
        <button type="button" className="pilula-acao compras14-fechar" onClick={() => setFechando(true)}>
          <span className="pilula-ic">✓</span>
          <span>{`Fechar compra · ${pegos.length} ${pegos.length === 1 ? "item" : "itens"}`}</span>
        </button>
      )}
      {fechando && <Fechar estado={estado} restantes={itens.length - pegos.length} aoFechar={() => setFechando(false)} aoGravar={fechar} />}
    </div>
  );
}

function Fechar({ estado, restantes, aoFechar, aoGravar }: { estado: Estado; restantes: number; aoFechar: () => void; aoGravar: (centavos: number, conta: string | null, categoria: string | null) => Promise<boolean> }) {
  const contas = ordenadas(estado.accounts.filter((c) => !c.archived));
  const categorias = ordenadas(estado.categories);
  const mercado = categorias.find((c) => semAcento(c.name).includes("mercado"))?.id ?? null;
  const [categoria, setCategoria] = useState<string | null>(mercado);
  const [conta, setConta] = useState(contaHabitual(estado.transactions, mercado, contas));
  const [centavos, setCentavos] = useState(0);
  const [ocupado, setOcupado] = useState(false);
  const gravar = async () => {
    if (ocupado) return;
    setOcupado(true);
    if (await aoGravar(centavos, conta, categoria)) aoFechar();
    else setOcupado(false);
  };
  return (
    <Dialogo titulo="fechar compra" aoFechar={aoFechar} aoEnviar={() => void gravar()}>
      {conta === null ? (
        <p className="mono ajuste-nota">crie uma conta no dinheiro para lançar o total</p>
      ) : (
        <>
          <div className="lancar-valor">
            <span>R$</span>
            <EntradaMoeda rotulo="Total da compra" value={formatar(centavos)} onChange={(e) => setCentavos(centavosDigitados(e.target.value) ?? 0)} />
          </div>
          <div className="lancar-tipo13">
            <Chips rotulo="Conta" opcoes={contas.map((c): [string, string] => [c.id, c.name])} valor={conta} aoEscolher={setConta} />
          </div>
          <div className="lancar-grupo">
            <Chips rotulo="Categoria" opcoes={[...categorias.map((c): [string | null, string] => [c.id, c.name]), [null, "nenhuma"]]} valor={categoria} aoEscolher={setCategoria} />
          </div>
        </>
      )}
      {restantes > 0 && <p className="mono ajuste-nota">{`${restantes} ${restantes === 1 ? "item continua" : "itens continuam"} na lista`}</p>}
      <div className="lancar-acoes">
        <button type="button" className="btn" onClick={aoFechar}>
          esc
        </button>
        <button type="submit" className="btn principal" disabled={ocupado}>
          {centavos > 0 ? "fechar e lançar ↗" : "só fechar"}
        </button>
      </div>
    </Dialogo>
  );
}
