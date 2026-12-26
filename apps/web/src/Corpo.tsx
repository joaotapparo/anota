import type { QueryClient } from "@tanstack/react-query";
import { cabeNoDia, DIAS_CURTOS, lerFrequencia, somarDias, uuidv7, type Area, type Habito, type HabitoPatch } from "@anota/shared";
import { useState } from "react";
import { COPO_ML, litros, META_PADRAO_ML, type Gole } from "./aguaVista";
import { api, type Estado } from "./api";
import { Chips, Dialogo } from "./DinheiroForm";
import { rotuloDoDia } from "./dinheiroVista";
import { aplicarHabito, refrescar } from "./estado";
import { emRisco, frequenciaDoDia, numeroDoIntervalo, vistasDeHabitos, type HabitoVista } from "./habitosVista";
import { fracaoDoDia, tempoCurto } from "./inicioVista";
import { garrafa, type Marca as Faixa } from "./instrumentos/garrafa";
import { Azulejo, Conta, ICONES, Peca, Rola, Segs, Tela, useAtual, usePeca, usePor } from "./pecas";

interface CorpoProps {
  pronta: boolean;
  token: string;
  client: QueryClient;
  estado: Estado;
  hoje: string;
  agoraMin: number;
  agua: { total: number; meta: number; goles: Gole[]; serie: number };
  checksDe: (id: string) => readonly string[];
  executar: (operacao: () => Promise<void>, refazer?: boolean) => Promise<boolean>;
  avisar: (sinal: string, texto: string, desfazer?: () => void) => void;
  aoBeber: (ml: number) => void;
  aoApagar: (id: string) => void;
  aoMeta: (ml: number) => void;
  aoAlternar: (id: string, dia: string, origem?: Element | null) => void;
}

const METAS = [1500, 2000, 2500, 3000];
const FIM_DA_AGUA = 1320;
const CORES = [0, 2, 2, 0] as const;

export function Corpo(p: CorpoProps) {
  const { estado, hoje, agoraMin, checksDe } = p;
  const { total, meta, goles, serie } = p.agua;
  const [janela, setJanela] = useState<{ habito: Habito | null } | null>(null);
  const [metaAberta, setMetaAberta] = useState(false);

  const ritmo = Math.max(0, Math.min(1, fracaoDoDia(agoraMin)));
  const falta = meta - total;
  const copos = Math.ceil(falta / COPO_ML);
  const resta = Math.max(0, FIM_DA_AGUA - agoraMin);
  const frente = total - ritmo * meta;
  const ultimo = goles[goles.length - 1];

  const beber = useAtual((ml: number) => {
    p.aoBeber(ml);
    peca.current?.respingo();
  });
  const { caixa, peca } = usePeca((el, sinal) => garrafa(el, sinal, { aoBeber: () => beber.current(COPO_ML) }));
  let soma = 0;
  const faixas: Faixa[] = goles.map((g) => {
    const de = soma / meta;
    soma += g.ml;
    return { de, ate: soma / meta, rot: g.hora, txt: `${g.ml} ml`, cls: "copo21" };
  });
  faixas.push({ de: ritmo, ate: ritmo, ritmo: true, rot: "era pra ter", txt: `${litros(ritmo * meta)} l`, cls: "agora" }, { de: 1, ate: 1, meta: true, rot: "meta", txt: `${litros(meta)} l` });
  usePor(JSON.stringify([total / meta, faixas, ritmo]), (entrada) => peca.current?.nivel(total / meta, faixas, ritmo, entrada));

  const vistas = vistasDeHabitos(estado.habits, hoje, checksDe);
  const ativos = vistas.filter((v) => !v.habito.archived);
  const arquivados = vistas.filter((v) => v.habito.archived);
  const doDia = ativos.filter((v) => v.cabe);
  const risco = emRisco(doDia, agoraMin);
  const sete = Array.from({ length: 7 }, (_, i) => somarDias(hoje, i - 6));
  const semana = ativos.map((v) => {
    const checks = checksDe(v.habito.id);
    return { v, dias: sete.map((dia) => ({ dia, feito: checks.includes(dia), cabe: cabeNoDia(v.frequencia, dia, checks) })) };
  });
  const devidos = semana.flatMap((s) => s.dias.filter((d) => d.feito || d.cabe));
  const recorde = ativos.toSorted((a, b) => b.serie - a.serie)[0];

  return (
    <Tela rota="corpo" pronta={p.pronta} classe="g20">
      <div className="col corpo-agua">
        <p className="mono kicker" data-entra>
          {`água · hoje · ${serie > 0 ? `${serie} ${serie === 1 ? "dia" : "dias"} na meta` : "comece a série hoje"}`}
        </p>
        <div className="gigante-linha">
          <Conta id="aguaNum" className="gigante" valor={total} fmt={litros} largura={3.4} dados={{ "agua-total": total }} />
          <span className="mono gigante-lado" data-entra>
            <span>litros</span>
            <button type="button" className="link29" aria-label={`mudar a meta de ${litros(meta)} litros`} onClick={() => setMetaAberta(true)}>{`de ${litros(meta)}`}</button>
          </span>
        </div>
        <p className="mono sub20" id="aguaSub" data-entra>
          {falta <= 0 ? (
            <>
              <b>meta batida</b> · o resto é lucro
            </>
          ) : (
            <>
              {copos === 1 ? "falta " : "faltam "}
              <b>{`${copos} ${copos === 1 ? "copo" : "copos"}`}</b>
              {resta > 30 && (
                <>
                  {" · um a cada "}
                  <b>{tempoCurto(Math.max(10, Math.round(resta / copos / 5) * 5))}</b>
                  {" até 22h"}
                </>
              )}
            </>
          )}
        </p>
        <div className="listas20" data-entra>
          <section>
            <header>
              <span className="mono">o que entrou</span>
              <b>{`${total.toLocaleString("pt-BR")} ml`}</b>
            </header>
            <div className="copos21" id="coposLista">
              {goles.length === 0 && <p className="mono filtro13">nenhum copo ainda</p>}
              {goles.toReversed().map((g) => (
                <div key={g.id} className="g18 gole">
                  <span className="g18-n">{g.hora}</span>
                  <Segs f={g.ml / 1000} n={12} cor="entra" />
                  <b>{`${g.ml} ml`}</b>
                  <span className="mono">{`${Math.round((g.ml / meta) * 100)}%`}</span>
                  <button type="button" className="g18-t" aria-label={`Apagar ${g.ml} ml das ${g.hora}`} title="remover" onClick={() => p.aoApagar(g.id)}>
                    ×
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
        <div className="ritmo21" data-entra>
          <p className="mono">
            <span>ritmo do dia</span>
            <span id="ritmoTxt">
              <b className={frente < 0 ? "sinal-t" : ""}>{`${litros(Math.abs(frente))} l`}</b>
              {frente < 0 ? " atrás" : " à frente"}
            </span>
          </p>
          <Ritmo goles={goles} meta={meta} agoraMin={agoraMin} />
          <div className="mono grafico-eixo">
            {["06h", "10h", "14h", "18h", "22h"].map((h) => (
              <span key={h}>{h}</span>
            ))}
          </div>
        </div>
        <div className="agua-acoes" data-entra>
          <button type="button" className="pilula" onClick={() => beber.current(COPO_ML)}>
            <span className="pilula-ic">+</span>
            <Rola>{`${COPO_ML} ml`}</Rola>
            <span className="mono pilula-hora">{ultimo === undefined ? "primeiro copo" : `último ${ultimo.hora}`}</span>
          </button>
          {[500, 150].map((ml) => (
            <button key={ml} type="button" className="circulo" aria-label={`beber ${ml} ml`} onClick={() => beber.current(ml)}>
              <span>{`+${ml}`}</span>
            </button>
          ))}
        </div>
      </div>

      <Peca caixa={caixa} id="aguaPeca" rotulo="a água de hoje" />

      <div className="col corpo-habitos">
        <p className="mono kicker cab20" data-entra>
          <span>
            {"hábitos · "}
            <span id="habConta">{`${doDia.filter((v) => v.feita).length}/${doDia.length}`}</span>
          </span>
          <button type="button" className="link29" onClick={() => setJanela({ habito: null })}>
            novo hábito
          </button>
        </p>
        {ativos.length === 0 && <p className="com29-vazio">nenhum hábito ainda</p>}
        {ativos.length > 0 && doDia.length === 0 && <p className="com29-vazio">nada para hoje</p>}
        <div className={`tiles${doDia.length > 4 ? " baixos" : ""}`} id="tiles" data-entra>
          {doDia.map((v, i) => (
            <Azulejo
              key={v.habito.id}
              t={v === risco ? 1 : (CORES[i % 4] ?? 0)}
              num={
                <>
                  <Conta valor={v.serie} className="serie" />
                  <small>d</small>
                </>
              }
              nome={v.habito.title}
              freq={v === risco ? "perde a série hoje" : v.rotulo}
              ok="✓"
              on={v.feita}
              icone={ICONES.habitos[i % 3]}
              rotulo={`${v.feita ? "desmarcar" : "marcar"} ${v.habito.title}`}
              dados={{ hab: v.habito.id }}
              aoClicar={() => p.aoAlternar(v.habito.id, hoje, document.querySelector(`[data-hab="${v.habito.id}"]`))}
            />
          ))}
        </div>
        {vistas.length > 0 && (
          <div className="listas20 hab21 rolo" data-entra>
            <section>
              <header>
                <span className="mono">últimos 7 dias</span>
                <b id="habPct">{devidos.length === 0 ? "—" : `${Math.round((devidos.filter((d) => d.feito).length / devidos.length) * 100)}%`}</b>
              </header>
              <div id="semanaHab">
                {semana.map(({ v, dias }) => (
                  <div key={v.habito.id} className="g18" data-habito={v.habito.title}>
                    <button type="button" className="g18-n" title={`editar ${v.habito.title}`} onClick={() => setJanela({ habito: v.habito })}>
                      {v.habito.title}
                    </button>
                    <span className="segs dias29">
                      {dias.map((d) => (
                        <button
                          key={d.dia}
                          type="button"
                          className={d.feito ? "on" : d.dia === hoje && d.cabe ? "agora21" : d.cabe ? "" : "fora"}
                          data-dia={d.dia}
                          aria-pressed={d.feito}
                          aria-label={`${v.habito.title}, ${rotuloDoDia(d.dia, hoje)}${d.feito ? ", feito" : ""}`}
                          title={rotuloDoDia(d.dia, hoje)}
                          onClick={(e) => p.aoAlternar(v.habito.id, d.dia, e.currentTarget)}
                        >
                          <i />
                        </button>
                      ))}
                    </span>
                    <b>{`${dias.filter((d) => d.feito).length} de ${dias.filter((d) => d.feito || d.cabe).length}`}</b>
                    <button type="button" className="g18-t" aria-label={`editar ${v.habito.title}`} title="editar" onClick={() => setJanela({ habito: v.habito })}>
                      ↗
                    </button>
                  </div>
                ))}
                {arquivados.map((v) => (
                  <div key={v.habito.id} className="g18 parado29" data-habito={v.habito.title}>
                    <button type="button" className="g18-n" onClick={() => setJanela({ habito: v.habito })}>
                      {v.habito.title}
                    </button>
                    <span className="mono">arquivado</span>
                    <span />
                    <button type="button" className="g18-t" aria-label={`editar ${v.habito.title}`} onClick={() => setJanela({ habito: v.habito })}>
                      ↗
                    </button>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}
        {recorde !== undefined && (
          <div className="recorde" data-entra>
            <Conta id="recordeNum" valor={recorde.serie} />
            <div>
              <em>{recorde.serie === 1 ? "dia seguido" : "dias seguidos"}</em>
              <span className="mono">{`${recorde.habito.title} · maior série`}</span>
            </div>
          </div>
        )}
      </div>

      {metaAberta && (
        <Dialogo titulo="meta de água" aoFechar={() => setMetaAberta(false)} aoEnviar={() => setMetaAberta(false)}>
          <div className="metas-agua">
            <Chips
              rotulo="Meta por dia"
              opcoes={[...new Set([...METAS, meta])].sort((a, b) => a - b).map((m): [number, string] => [m, `${litros(m).replace(/,?0+$/, "")} l${m === META_PADRAO_ML ? " · padrão" : ""}`])}
              valor={meta}
              aoEscolher={(m) => {
                p.aoMeta(m);
                setMetaAberta(false);
              }}
            />
          </div>
        </Dialogo>
      )}
      {janela !== null && <JanelaHabito {...p} areas={estado.areas} vista={vistas.find((v) => v.habito.id === janela.habito?.id) ?? null} aoFechar={() => setJanela(null)} />}
    </Tela>
  );
}

function Ritmo({ goles, meta, agoraMin }: { goles: readonly Gole[]; meta: number; agoraMin: number }) {
  const L = 560;
  const A = 140;
  const xAgora = Math.max(0, Math.min(L, fracaoDoDia(agoraMin) * L));
  return (
    <svg id="aguaGrafico" viewBox="0 0 560 150" preserveAspectRatio="none" aria-hidden="true">
      <line x1="0" y1={A + 6} x2={L} y2="6" stroke="var(--tinta)" strokeWidth="1" strokeDasharray="3 4" opacity=".5" />
      {Array.from({ length: L / 4 + 1 }, (_, i) => {
        const x = i * 4;
        const min = 360 + (x / L) * 960;
        const futuro = min > agoraMin;
        const bebido = goles.reduce((s, g) => s + (g.minuto <= min ? g.ml : 0), 0);
        const h = futuro ? 6 : Math.max(4, Math.min(1.1, bebido / meta) * A);
        return <line key={x} x1={x} x2={x} y1={A + 6} y2={A + 6 - h} strokeWidth="1.4" stroke={futuro ? "var(--futuro)" : bebido >= (x / L) * meta ? "var(--eletrico)" : "var(--tinta)"} {...(futuro ? { strokeDasharray: "1 3" } : {})} />;
      })}
      <line x1={xAgora} x2={xAgora} y1="-4" y2={A + 8} stroke="var(--sinal)" strokeWidth="1.2" />
    </svg>
  );
}

type Repete = "diaria" | "semanal" | "intervalo";
const SEMANA = [1, 2, 3, 4, 5, 6, 0];

function JanelaHabito({ vista, areas, token, client, executar, avisar, aoFechar }: CorpoProps & { vista: HabitoVista | null; areas: Area[]; aoFechar: () => void }) {
  const h = vista?.habito ?? null;
  const inicial = lerFrequencia(h?.frequency ?? "daily");
  const [titulo, setTitulo] = useState(h?.title ?? "");
  const [nota, setNota] = useState(h?.notes ?? "");
  const [area, setArea] = useState<string | null>(h?.area_id ?? null);
  const [repete, setRepete] = useState<Repete>(inicial.tipo);
  const [dias, setDias] = useState<number[]>(inicial.tipo === "semanal" ? [...inicial.dias] : [1, 3, 5]);
  const [cada, setCada] = useState(String(inicial.tipo === "intervalo" ? inicial.n : 3));
  const [ocupado, setOcupado] = useState(false);
  const [falta, setFalta] = useState(false);

  const guardar = (x: Habito) => {
    aplicarHabito(client, token, x);
    refrescar(client, token);
  };
  const intervalo = Math.max(2, numeroDoIntervalo(cada) ?? 2);
  const frequency = repete === "diaria" || (repete === "semanal" && dias.length === 7) ? "daily" : repete === "intervalo" ? `interval:${intervalo}` : dias.reduce((f, d) => frequenciaDoDia(lerFrequencia(f), d).frequency, "daily");

  const concluir = async (operacao: () => Promise<void>) => {
    if (ocupado) return;
    setOcupado(true);
    if (await executar(operacao)) aoFechar();
    else setOcupado(false);
  };
  const remover = async (x: Habito) => {
    await api.excluirHabito(token, x.id);
    guardar({ ...x, deleted_at: new Date().toISOString() });
  };
  const editar = (patch: HabitoPatch, texto: string) =>
    concluir(async () => {
      if (h === null) return;
      const antes = Object.fromEntries(Object.keys(patch).map((k) => [k, h[k as keyof Habito]])) as HabitoPatch;
      guardar(await api.editarHabito(token, h.id, patch));
      avisar("✓", texto, () => void executar(async () => guardar(await api.editarHabito(token, h.id, antes)), true));
    });
  const [id] = useState(uuidv7);
  const enviar = () => {
    const title = titulo.trim();
    if (title === "") {
      setFalta(true);
      return;
    }
    const campos = { title, notes: nota.trim(), area_id: area, frequency };
    if (h !== null) void editar(campos, "hábito salvo");
    else
      void concluir(async () => {
        const novo = await api.criarHabito(token, { id, ...campos, archived: false });
        guardar(novo);
        avisar("+", `hábito criado · ${title}`, () => void executar(() => remover(novo), true));
      });
  };
  const excluir = () =>
    concluir(async () => {
      if (h === null) return;
      await remover(h);
      const copia = { id: uuidv7(), title: h.title, notes: h.notes, area_id: h.area_id, frequency: h.frequency, archived: h.archived };
      avisar("×", `excluído · ${h.title}`, () => void executar(async () => guardar(await api.criarHabito(token, copia)), true));
    });

  return (
    <Dialogo titulo={h === null ? "novo hábito" : "editar hábito"} aoFechar={aoFechar} aoEnviar={enviar}>
      <input className="hab29-t" autoFocus={h === null} aria-label="nome do hábito" aria-invalid={falta} placeholder="que hábito?" maxLength={500} value={titulo} onChange={(e) => setTitulo(e.target.value)} />
      {falta && titulo.trim() === "" && <p className="mono lancar-falta">dê um nome ao hábito</p>}
      <div className="f18 hab29">
        <span className="mono">repete</span>
        <Chips rotulo="Repete" opcoes={[["diaria", "todo dia"], ["semanal", "dias da semana"], ["intervalo", "de tempo em tempo"]]} valor={repete} aoEscolher={setRepete} />
        {repete === "semanal" && (
          <>
            <span className="mono">dias</span>
            <div className="chips13" role="group" aria-label="Dias da semana">
              {SEMANA.map((d) => (
                <button key={d} type="button" className={dias.includes(d) ? "on" : ""} aria-pressed={dias.includes(d)} onClick={() => setDias(dias.includes(d) ? (dias.length > 1 ? dias.filter((x) => x !== d) : dias) : [...dias, d])}>
                  {DIAS_CURTOS[d]}
                </button>
              ))}
            </div>
          </>
        )}
        {repete === "intervalo" && (
          <>
            <span className="mono">a cada</span>
            <div className="passo29">
              <button type="button" aria-label="menos um dia" onClick={() => setCada(String(Math.max(2, intervalo - 1)))}>
                −
              </button>
              <input inputMode="numeric" aria-label="A cada quantos dias" value={cada} onChange={(e) => setCada(e.target.value.replace(/\D/g, "").slice(0, 3))} onBlur={() => setCada(String(intervalo))} />
              <button type="button" aria-label="mais um dia" onClick={() => setCada(String(Math.min(999, intervalo + 1)))}>
                +
              </button>
              <span className="mono">dias</span>
            </div>
          </>
        )}
        <span className="mono">onde</span>
        <Chips rotulo="Onde" opcoes={[...areas.toSorted((a, b) => a.sort - b.sort || a.name.localeCompare(b.name)).map((a): [string | null, string] => [a.id, a.name]), [null, "nenhuma"]]} valor={area} aoEscolher={setArea} />
        <span className="mono">nota</span>
        <input className="lancar-desc" aria-label="Nota do hábito" placeholder="se quiser" value={nota} onChange={(e) => setNota(e.target.value)} />
      </div>
      {vista !== null && <p className="mono pl29-nota">{`${vista.serie} ${vista.serie === 1 ? "dia seguido" : "dias seguidos"} · o que você já marcou não se perde`}</p>}
      <div className="lancar-acoes">
        {h !== null && (
          <>
            <button type="button" className="btn claro perigo29" disabled={ocupado} onClick={() => void excluir()}>
              excluir
            </button>
            <button type="button" className="btn claro" disabled={ocupado} onClick={() => void editar({ archived: !h.archived }, h.archived ? "hábito reaberto" : "hábito arquivado")}>
              {h.archived ? "reabrir" : "arquivar"}
            </button>
          </>
        )}
        <button type="submit" className="btn" disabled={ocupado}>
          <Rola>{h === null ? "Criar hábito" : "Salvar"}</Rola>
        </button>
      </div>
    </Dialogo>
  );
}

