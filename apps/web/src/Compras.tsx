import type { QueryClient } from "@tanstack/react-query";
import { contaHabitual, diaLocal, doIso, lerItens, semAcento, uuidv7, type ItemCompra } from "@anota/shared";
import { useMemo, useState, type FormEvent } from "react";
import { cesta } from "./instrumentos/cesta";
import { api, type Estado } from "./api";
import { Chips, Dialogo } from "./DinheiroForm";
import { centavosDigitados, comSinal, costuma, haQuantosDias, ordenadas } from "./dinheiroVista";
import { aplicarLinha } from "./estado";
import { EntradaMoeda, formatar } from "./Moeda";
import { faiscas } from "./camadas";
import { Conta, Marca, Peca, Rola, useAtual, usePeca, usePor } from "./pecas";
import { dois } from "./vista";

interface ComprasProps {
  token: string;
  client: QueryClient;
  estado: Estado;
  hoje: string;
  offset: number;
  executar: (operacao: () => Promise<void>, refazer?: boolean) => Promise<boolean>;
  avisar: (sinal: string, texto: string, desfazer?: () => void) => void;
}

const apagada = <L extends { deleted_at: string | null }>(linha: L): L => ({ ...linha, deleted_at: new Date().toISOString() });

export const abertasDeCompra = (itens: readonly ItemCompra[]): ItemCompra[] =>
  itens.filter((i) => i.closed_at === null).toSorted((a, b) => Number(a.checked_at !== null) - Number(b.checked_at !== null) || a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id));

export function Compras({ token, client, estado, hoje, offset, executar, avisar }: ComprasProps) {
  const [texto, setTexto] = useState("");
  const [fechando, setFechando] = useState(false);
  const itens = useMemo(() => abertasDeCompra(estado.shopping_items), [estado.shopping_items]);
  const pegos = itens.filter((i) => i.checked_at !== null);
  const guardar = (i: ItemCompra) => aplicarLinha(client, token, "shopping_items", i);

  const por = async (novos: { title: string; quantity: string }[]): Promise<boolean> => {
    const prontos = novos.map((n) => ({ id: uuidv7(), ...n }));
    return executar(async () => {
      for (const n of prontos) guardar(await api.criarCompra(token, n));
    });
  };
  const anotar = (e: FormEvent) => {
    e.preventDefault();
    const novos = lerItens(texto);
    if (novos.length === 0) return;
    setTexto("");
    void por(novos).then((ok) => {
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

  const faltam = itens.filter((i) => i.checked_at === null);
  const habituais = useMemo(() => costuma(estado.shopping_items, itens), [estado.shopping_items, itens]);
  const ultima = estado.transactions.filter((l) => l.description === "compras" && l.kind === "expense").toSorted((a, b) => b.day.localeCompare(a.day))[0];
  const tocar = useAtual((id: string) => {
    const i = itens.find((x) => x.id === id);
    if (i !== undefined) marcar(i);
  });
  const { caixa, peca } = usePeca((el, sinal) => cesta(el, sinal));
  usePor(JSON.stringify(itens.map((i) => [i.id, i.title, i.quantity, i.checked_at !== null])), (entrada) =>
    peca.current?.por(
      itens.map((i) => ({ id: i.id, pego: i.checked_at !== null, txt: i.title, rot: i.quantity === "" ? " " : i.quantity, forma: parseInt(i.id.slice(-2), 16) % 3, cls: "item29", nome: `${i.checked_at === null ? "pôr na cesta" : "tirar da cesta"}: ${i.title}`, aoClicar: () => tocar.current(i.id) })),
      entrada,
    ),
  );

  const fechar = (id: string, centavos: number, conta: string | null, categoria: string | null): Promise<boolean> =>
    executar(async () => {
      const levados = pegos;
      const novo = centavos > 0 && conta !== null ? { id, account_id: conta, category_id: categoria, kind: "expense" as const, amount_cents: centavos, description: "compras", notes: levados.map((i) => i.title).join(", ").slice(0, 1000), day: hoje, reimbursable_by: null, reimbursed_on: null, card_statement: null } : null;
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

  const linha = (i: ItemCompra) => (
    <div key={i.id} className={`com29${i.checked_at === null ? "" : " feita"}`} data-compra={i.id}>
      <button
        type="button"
        className="check"
        aria-label={`${i.checked_at === null ? "pôr na cesta" : "tirar da cesta"}: ${i.title}`}
        aria-pressed={i.checked_at !== null}
        onClick={(e) => {
          if (i.checked_at === null) faiscas(e.currentTarget);
          marcar(i);
        }}
      >
        <Marca />
      </button>
      <button type="button" className="com29-n" onClick={() => marcar(i)}>
        {i.title}
      </button>
      <span className="mono">{i.quantity}</span>
      <button type="button" className="g18-t" aria-label={`Tirar ${i.title}`} title="tirar da lista" onClick={() => excluir(i)}>
        ×
      </button>
    </div>
  );

  return (
    <div className="g20 com29-tela">
      <div className="col">
        <div className="gigante-linha">
          <Conta id="comNum" className="gigante" valor={faltam.length} fmt={(v) => dois(Math.round(v))} largura={2.6} />
          <span className="mono gigante-lado" data-entra>
            <span>{faltam.length === 1 ? "item" : "itens"}</span>
            <span>para pegar</span>
            <span>{pegos.length === 0 ? "cesta vazia" : `${pegos.length} na cesta`}</span>
          </span>
        </div>
        <div className="rolo" id="comLista" data-entra>
          {itens.length === 0 && <p className="com29-vazio">a lista está vazia</p>}
          {([["falta pegar", faltam], ["na cesta", pegos]] as const)
            .filter(([, g]) => g.length > 0)
            .map(([nome, g]) => (
              <section key={nome}>
                <header className="mono grupo-rot">
                  <span>{nome}</span>
                  <b>{dois(g.length)}</b>
                </header>
                {g.map(linha)}
              </section>
            ))}
        </div>
        <div className="agua-acoes" data-entra>
          <button type="button" className="pilula" disabled={pegos.length === 0} onClick={() => setFechando(true)}>
            <span className="pilula-ic">✓</span>
            <Rola>Fechar compra</Rola>
            <span className="mono pilula-hora">{`${pegos.length} ${pegos.length === 1 ? "item" : "itens"}`}</span>
          </button>
        </div>
      </div>
      <Peca caixa={caixa} id="cestaPeca" rotulo="a cesta e o que falta pegar" />
      <div className="col">
        <p className="mono kicker" data-entra>
          você costuma levar
        </p>
        <div id="comSempre" data-entra>
          {habituais.length === 0 && <p className="mono filtro13">o que você já comprou aparece aqui</p>}
          {habituais.map((h) => (
            <button key={h.title} type="button" className="com29 so" onClick={() => void por([{ title: h.title, quantity: h.quantity }])}>
              <span className="com29-n">{h.title}</span>
              <span className="mono">{haQuantosDias(diaLocal(doIso(h.closed_at ?? "") ?? 0, offset), hoje)}</span>
              <i className="g18-t">+</i>
            </button>
          ))}
        </div>
        {ultima !== undefined && (
          <div className="recorde" data-entra>
            <Conta valor={Math.round(ultima.amount_cents / 100)} />
            <div>
              <em>reais na última</em>
              <span className="mono">{haQuantosDias(ultima.day, hoje)}</span>
            </div>
          </div>
        )}
        <form autoComplete="off" onSubmit={anotar} data-entra>
          <label className="pilula campo20">
            <input aria-label="Novo item da lista" placeholder="leite, 2 kg de arroz" value={texto} onChange={(e) => setTexto(e.target.value)} />
            <button type="submit" className="pilula-ic" aria-label="pôr na lista">
              +
            </button>
          </label>
        </form>
      </div>
      {fechando && <Fechar estado={estado} restantes={faltam.length} aoFechar={() => setFechando(false)} aoGravar={fechar} />}
    </div>
  );
}

function Fechar({ estado, restantes, aoFechar, aoGravar }: { estado: Estado; restantes: number; aoFechar: () => void; aoGravar: (id: string, centavos: number, conta: string | null, categoria: string | null) => Promise<boolean> }) {
  const contas = ordenadas(estado.accounts.filter((c) => !c.archived));
  const categorias = ordenadas(estado.categories);
  const mercado = categorias.find((c) => semAcento(c.name).includes("mercado"))?.id ?? null;
  const [categoria, setCategoria] = useState<string | null>(mercado);
  const [conta, setConta] = useState(contaHabitual(estado.transactions, mercado, contas));
  const [centavos, setCentavos] = useState(0);
  const [id] = useState(uuidv7);
  const [ocupado, setOcupado] = useState(false);
  const gravar = async () => {
    if (ocupado) return;
    setOcupado(true);
    if (await aoGravar(id, centavos, conta, categoria)) aoFechar();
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
        <button type="button" className="btn claro" onClick={aoFechar}>
          cancelar
        </button>
        <button type="submit" className="btn" disabled={ocupado}>
          {centavos > 0 ? "Fechar e lançar" : "Só fechar"}
        </button>
      </div>
    </Dialogo>
  );
}
