'use strict';

/* Anota · Rodada 9 · início e navegação em dois níveis · módulos: água e dinheiro.
    O Console com módulos da rodada 7 ganha dois módulos na barra superior. Água: a semana mostra o total
    bebido por dia, uma faixa de copos enche com os lançamentos e a meta é editável. Dinheiro: resumo da
    conta no mês, lançamentos agrupados por dia, metas por categoria e recorrentes, tudo na ficha de foco.
    O que é comum aos mockups vive em ../comum/nucleo.js. */

const A = window.Anota;
const { REDUZ, CURVA, SAIDA, $, $$, esc, dois, hhmmss, hhmm, AREAS, NOMES, PROJETO, embaralhar, digitar, conjunto, abertos, grupos, infoVista, analisar, rotuloData } = A;
const raiz = document.documentElement;

/* ---------- modelo: a data é a fonte da verdade, os rótulos da lista derivam dela ---------- */
const AREA_DO_PROJETO = 'aprendizado';
const REPETICOES = [['', 'não'], ['diária', 'diária'], ['semanal', 'semanal'], ['mensal', 'mensal']];
const CRIADAS = { t1: '02/12', t2: '05/12', t3: '09/12', t4: '01/12', t5: '11/12', t6: '08/12', t9: '10/12' };
const SEMANA = new Intl.DateTimeFormat('pt-BR', { weekday: 'short' });
const DIAS = { dom: 0, seg: 1, ter: 2, qua: 3, qui: 4, sex: 5, sáb: 6, domingo: 0, segunda: 1, 'terça': 2, quarta: 3, quinta: 4, sexta: 5, 'sábado': 6 };
const dia = d => d.getFullYear() * 400 + d.getMonth() * 32 + d.getDate();
const meiaNoite = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
const noDia = (n, hora) => { const d = meiaNoite(); if (hora) d.setHours(hora[0], hora[1], 0, 0); return new Date(d.getTime() + n * 864e5); };
const temHora = d => !!d && (d.getHours() > 0 || d.getMinutes() > 0);
const diasAte = rotulo => (DIAS[rotulo] - meiaNoite().getDay() + 7) % 7 || 7;
const diasDesde = rotulo => (meiaNoite().getDay() - DIAS[rotulo] + 7) % 7 || 7;
const diaSemana = rotulo => SEMANA.format(rotulo).replace('.', '');

const tarefas = A.dados();
const estado = { vista: 'hoje', sel: null, editando: null, modulo: 'inicio', dia: 0, sub: 'mes', mes: 0, conta: 'normal' };
const emInicio = () => estado.modulo === 'inicio';
const emHabitos = () => estado.modulo === 'habitos';
const emAgua = () => estado.modulo === 'agua';
const emDinheiro = () => estado.modulo === 'dinheiro';
const emRegistro = () => emAgua() || emDinheiro();
const porId = id => (emHabitos() ? vistasHabitos : emAgua() ? aguas : emDinheiro() ? [...vistasDin, ...vistasMetas, ...vistasRec] : tarefas).find(t => t.id === id);
const visiveis = () => (emHabitos() ? vistasHabitos : emAgua() ? aguas : emDinheiro() ? (estado.sub === 'metas' ? vistasMetas : estado.sub === 'recorrentes' ? vistasRec : vistasDin) : conjunto(tarefas, estado.vista));
const abertosDe = v => abertos(tarefas, v);
let tudoFeito = false, ultimaSync = Date.now(), focoId = null, chaveFoco = '', previaTimer = 0, salvoTimer = 0, novoId = 100;

function dataInicial(t) {
  if (t.hora) return noDia(0, t.hora.split(':').map(Number));
  if (t.atraso) return noDia(t.atraso === 'ontem' ? -1 : -diasDesde(t.atraso));
  if (t.quando === 'amanhã') return noDia(1);
  if (t.quando) return noDia(diasAte(t.quando));
  return null;
}

// Deriva da data e do pino os rótulos que a lista e os grupos da rodada 5 já entendem.
function sincronizar(t) {
  delete t.hora; delete t.atraso; delete t.quando; delete t.hoje;
  if (!t.data) { t.pin = t.fixada; return; }
  const diff = dia(t.data) - dia(meiaNoite());
  if (diff < 0) t.atraso = diff === -1 ? 'ontem' : diaSemana(t.data);
  else if (diff === 0) { if (temHora(t.data)) t.hora = hhmm(t.data); else t.hoje = true; }
  else t.quando = (diff === 1 ? 'amanhã' : diff < 7 ? diaSemana(t.data) : `${dois(t.data.getDate())}/${dois(t.data.getMonth() + 1)}`) + (temHora(t.data) ? ` · ${hhmm(t.data)}` : '');
  t.pin = t.fixada || !!t.hoje;
}

function adotar(t) {
  t.fixada = !!t.pin && !t.hora;
  t.repete = t.repete ? 'semanal' : null;
  t.data = dataInicial(t);
  sincronizar(t);
}

for (const t of tarefas) adotar(t);

const rotuloVencimento = t => !t.data ? (t.fixada ? 'hoje · sem hora' : 'sem data')
  : t.atraso ? `${t.atraso} · atrasada`
  : t.hora ? `hoje · ${t.hora}` : t.hoje ? 'hoje · sem hora' : t.quando;

const pixel = A.criarPixels($('#pixels'));

/* ---------- render da lista ---------- */
function linhaHTML(t, i, entrada) {
  const v = estado.vista, f = [];
  if (t.atraso) f.push(`<span class="ficha atraso">${esc(t.atraso)}</span>`);
  if (t.hora) f.push(`<span class="dim">${t.hora}</span>`);
  if (t.repete) f.push(`<span class="ficha" title="Repete ${t.repete}"><svg><use href="#i-repete"/></svg></span>`);
  if ((t.fixada || t.hoje) && v !== 'hoje') f.push(`<span class="ficha">hoje</span>`);
  if (t.quando) f.push(`<span class="ficha">${esc(t.quando)}</span>`);
  if (t.projeto && v !== 'projeto:metas') f.push(`<span class="ficha">metas</span>`);
  if (v === 'inbox') {
    f.push(`<span class="triar">${Object.keys(AREAS).map(a => `<button class="ficha tri-ar" data-mover="${t.id}" data-destino="${a}" title="Mover para ${NOMES[a]}">${AREAS[a]}</button>`).join('')}</span>`);
  } else if (t.area) f.push(`<span class="ficha">${AREAS[t.area]}</span>`);
  if (t.nota) f.push(`<span class="ficha" title="Tem nota"><svg><use href="#i-nota"/></svg></span>`);
  return `<li class="tarefa${t.feita ? ' is-feita' : ''}${t.id === estado.sel ? ' is-sel' : ''}" data-id="${t.id}"${entrada ? ' data-anim' : ''} style="--i:${i};--dy:8px">
    <b class="num">${dois(i + 1)}</b>
    <button class="caixa" data-alternar="${t.id}" aria-label="${t.feita ? 'Reabrir' : 'Concluir'}"><svg viewBox="0 0 12 12"><path d="M2.5 6.5l2.5 2.5L9.5 3.5"/></svg></button>
    <span class="titulo-tarefa">${esc(t.titulo)}</span>
    <span class="fichas">${f.join('')}</span>
  </li>`;
}

function renderizar(op = {}) {
  $('#grupos').hidden = emInicio();
  $('#inicio').hidden = !emInicio();
  if (emInicio()) {
    $('#grupos').innerHTML = '';
    $('#inicio').innerHTML = gradeInicioHTML();
    atualizar();
    return;
  }
  if ($('#inicio').firstChild) $('#inicio').innerHTML = '';
  const antes = op.flip ? A.fotografar('.tarefa') : null;
  if (emHabitos() || emRegistro()) {
    $('#grupos').innerHTML = emHabitos() ? listaHabitosHTML(op) : emAgua() ? listaAguaHTML(op) : listaDinheiroHTML(op);
    if (antes) A.flip(antes, '.tarefa');
    atualizar();
    return;
  }
  let i = 0;
  const gs = grupos(tarefas, estado.vista);
  $('#grupos').innerHTML = gs.length ? gs.map(([nome, ts, tipo]) => `
    <section class="grupo ${tipo}" data-grupo="${tipo || 'abertas'}">
      <h2 class="grupo-topo"${op.entrada ? ' data-anim' : ''} style="--i:${i};--dy:4px"><span class="cerq">##</span>${nome}<i class="pontos-linha"></i><span class="n">${dois(ts.length)}</span></h2>
      <ul class="lista">${ts.map(t => linhaHTML(t, i++, op.entrada)).join('')}</ul>
    </section>`).join('')
    : `<p class="lista-vazia"><span class="cursor-bloco"></span>nada por aqui · tudo em ordem</p>`;
  if (op.entrada && !REDUZ) $$('#grupos .pontos-linha').forEach(p => {
    const a = p.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 900, easing: CURVA, fill: 'both', delay: 260 + (+p.closest('.grupo-topo').style.getPropertyValue('--i')) * 90 });
    a.onfinish = () => a.cancel();
  });
  if (antes) A.flip(antes, '.tarefa');
  atualizar();
}

function gradeInicioHTML() {
  const abertasHoje = conjunto(tarefas, 'hoje').filter(t => !t.feita);
  const atrasadas = abertasHoje.filter(t => t.atraso).length;
  const hsDia = deHoje(), feitos = hsDia.filter(v => v.feita).length, pendentes = hsDia.filter(v => !v.feita).slice(0, 5);
  const tot = totalAgua(estado.dia), copos = Math.max(1, Math.ceil(aguaMeta / COPO)), cheios = Math.min(copos, Math.floor(tot / COPO));
  const ls = lancamentos.filter(l => l.conta === 'normal' && mesChave(l.off) === mesChave(0));
  const totD = totais(ls);
  const itemHoje = t => `<li class="painel-item" data-id="${t.id}">${t.hora ? `<span class="dim">${t.hora}</span>` : ''}<span class="titulo-tarefa">${esc(t.titulo)}</span></li>`;
  const itemHabito = v => `<li class="painel-item habito tarefa" data-id="${v.id}"><button class="caixa" data-alternar="${v.id}" aria-label="Marcar"><svg viewBox="0 0 12 12"><path d="M2.5 6.5l2.5 2.5L9.5 3.5"/></svg></button><span class="titulo-tarefa">${esc(v.titulo)}</span></li>`;
  const itemDin = l => `<li class="painel-item"><span class="titulo-tarefa">${esc(l.titulo)}</span><span class="valor${l.tipo === 'receita' ? ' receita' : ''}">${brlSinal(l.centavos, l.tipo)}</span></li>`;
  return `<div class="painels">
    <section class="painel-mod" data-abrir="tarefas">
      <h2 class="painel-topo"><span class="cerq">##</span>hoje<span class="n">abertas ${dois(abertasHoje.length)}</span></h2>
      <ul class="painel-lista">${abertasHoje.slice(0, 3).map(itemHoje).join('')}</ul>
      ${atrasadas ? `<p class="painel-pe">${atrasadas} atrasada${atrasadas > 1 ? 's' : ''}</p>` : ''}
    </section>
    <section class="painel-mod" data-abrir="habitos">
      <h2 class="painel-topo"><span class="cerq">##</span>hábitos<span class="n">${dois(feitos)}/${dois(hsDia.length)}</span></h2>
      <ul class="painel-lista">${pendentes.length ? pendentes.map(itemHabito).join('') : `<li class="painel-item"><span class="titulo-tarefa">tudo feito</span></li>`}</ul>
    </section>
    <section class="painel-mod" data-abrir="agua">
      <h2 class="painel-topo"><span class="cerq">##</span>água<span class="n">${litros(tot)} de ${litros(aguaMeta)}</span></h2>
      <div class="painel-copos">${Array.from({ length: copos }, (_, i) => `<i class="copo${i < cheios ? ' cheio' : ''}" style="--nivel:${i === cheios ? Math.min(100, Math.round((tot - cheios * COPO) / COPO * 100)) : 0}%"></i>`).join('')}</div>
      <p class="painel-pe"><button type="button" class="chip" data-ml="250">+ 250 ml</button><button type="button" class="chip" data-ml="500">+ 500 ml</button></p>
    </section>
    <section class="painel-mod" data-abrir="dinheiro">
      <h2 class="painel-topo"><span class="cerq">##</span>dinheiro<span class="n">metas ${totD.pct}%</span></h2>
      <dl class="painel-valores"><div><dt>saldo</dt><dd>${totD.saldo < 0 ? `−${brl(totD.saldo)}` : brl(totD.saldo)}</dd></div><div><dt>entradas</dt><dd>${brl(totD.entradas)}</dd></div><div><dt>saídas</dt><dd class="perigo">${brl(totD.saidas)}</dd></div></dl>
      <ul class="painel-lista">${[...ls].sort((a, b) => b.seq - a.seq).slice(0, 3).map(itemDin).join('')}</ul>
    </section>
  </div>`;
}

function atualizar() {
  atualizarContagens();
  atualizarCabeca();
  atualizarTrilho();
  atualizarFoco();
  atualizarTicker();
  atualizarStatus();
}

/* ---------- cabeça ---------- */
function atualizarCabeca() {
  if (emInicio()) { atualizarCabecaInicio(); return; }
  if (emHabitos()) { atualizarCabecaHabitos(); return; }
  if (emAgua()) { atualizarCabecaAgua(); return; }
  if (emDinheiro()) { atualizarCabecaDin(); return; }
  const [nome, linha] = infoVista(tarefas, estado.vista);
  const alvo = tudoFeito && estado.vista === 'hoje' ? 'tudo feito.' : nome;
  const el = $('#tituloTexto');
  if (el.textContent !== alvo || el.dataset.txt !== alvo) embaralhar(el, alvo, 420);
  const so = $('#sobrelinha');
  if (so.dataset.txt !== linha) digitar(so, linha, 8);
}

function contagemInicio() {
  const tsDia = conjunto(tarefas, 'hoje'), hsDia = deHoje();
  return {
    total: tsDia.length + hsDia.length,
    feitas: tsDia.filter(t => t.feita).length + hsDia.filter(v => v.feita).length,
    abertasTarefas: tsDia.filter(t => !t.feita).length,
    abertosHabitos: hsDia.filter(v => !v.feita).length,
  };
}

function atualizarCabecaInicio() {
  const c = contagemInicio();
  const linha = `${A.saudacao()} · ${A.dataCurta()} · ${dois(c.abertasTarefas)} tarefas · ${dois(c.abertosHabitos)} hábitos`;
  const el = $('#tituloTexto');
  if (el.textContent !== 'início' || el.dataset.txt !== 'início') embaralhar(el, 'início', 420);
  const so = $('#sobrelinha');
  if (so.dataset.txt !== linha) digitar(so, linha, 8);
}

/* ---------- barra superior ---------- */
function atualizarContagens() {
  $$('[data-conta]').forEach(b => {
    const txt = dois(abertosDe(b.dataset.conta));
    if (b.textContent === txt) return;
    const mudou = b.dataset.pronto === '1';
    b.textContent = txt;
    b.dataset.pronto = '1';
    if (mudou) bump(b);
  });
}
function bump(el) {
  if (!el || REDUZ) return;
  el.classList.remove('bump');
  void el.offsetWidth;
  el.classList.add('bump');
}
function posicionarBarra() {
  posicionarBarraEm('#abas', '#abaBarra');
  posicionarBarraEm('#modulos', '#moduloBarra');
  posicionarBarraEm('#subAbas', '#subBarra');
}
function posicionarBarraEm(navSeletor, barraSeletor) {
  const ativa = $(`${navSeletor} .aba.is-ativa`), barra = $(barraSeletor), navEl = $(navSeletor);
  if (!ativa || !navEl || navEl.offsetParent === null) return;
  const nav = navEl.getBoundingClientRect(), r = ativa.getBoundingClientRect();
  barra.style.left = r.left - nav.left + 'px';
  barra.style.width = r.width + 'px';
}

/* ---------- relógio de dígitos que rolam ---------- */
function montarRelogio() {
  const pilha = `<span class="pilha">${'01234567890'.split('').map(d => `<span>${d}</span>`).join('')}</span>`;
  const par = n => Array.from({ length: n }, () => `<span class="digito">${pilha}</span>`).join('');
  $('#relogio').innerHTML = `<span class="par">${par(2)}</span><span class="dois">:</span><span class="par">${par(2)}</span><span class="dois pequeno">:</span><span class="par p">${par(2)}</span>`;
}
function rolar(el, n) {
  const atual = el._n ?? 0;
  if (n === atual) return;
  el._n = n;
  const pilha = el.firstElementChild;
  if (REDUZ) { pilha.style.transform = `translateY(-${n}em)`; return; }
  const volta = n < atual;
  if (volta) pilha.addEventListener('transitionend', function fim(e) {
    if (e.propertyName !== 'transform') return;
    pilha.removeEventListener('transitionend', fim);
    pilha.style.transition = 'none';
    pilha.style.transform = `translateY(-${n}em)`;
    void pilha.offsetWidth;
    pilha.style.transition = '';
  });
  pilha.style.transform = `translateY(-${volta ? 10 + n : n}em)`;
}

/* ---------- trilho do dia ---------- */
function montarMarcas() {
  $('#marcas').innerHTML = [6, 9, 12, 15, 18, 21, 24].map(h => `<i class="marca" style="left:${(h * 60 - 360) / 1080 * 100}%"><span>${dois(h % 24)}</span></i>`).join('');
}
function atualizarTrilho() {
  if (emInicio()) { atualizarSemana(); return; }
  if (emHabitos()) { atualizarSemana(); return; }
  if (emAgua()) { atualizarSemanaAgua(); return; }
  $('#pontos').innerHTML = visiveis().filter(t => t.hora && !t.atraso).map((t, i) => {
    const [h, m] = t.hora.split(':').map(Number);
    const esquerda = ((h * 60 + m - 360) / 1080 * 100).toFixed(3);
    return `<i class="ponto${t.feita ? ' feita' : ''}${t.id === estado.sel ? ' on' : ''}" data-id="${t.id}" title="${t.hora} · ${esc(t.titulo)}" style="left:${esquerda}%;animation-delay:${REDUZ ? 0 : i * 70}ms"></i>`;
  }).join('');
}
function tique() {
  const d = new Date(), h = d.getHours(), m = d.getMinutes(), s = d.getSeconds();
  $$('#relogio .digito').forEach((el, i) => rolar(el, [h / 10 | 0, h % 10, m / 10 | 0, m % 10, s / 10 | 0, s % 10][i]));
  $('#relogio').dataset.hora = hhmmss(d);
  $('#syncTexto').textContent = `sync ok · há ${dois(Math.min(99, Math.floor((Date.now() - ultimaSync) / 1000)))}s`;
  const pct = Math.max(0, Math.min(100, (h * 60 + m + s / 60 - 360) / 1080 * 100));
  $('#agulha').style.left = pct + '%';
  $('#trilhoPassado').style.width = pct + '%';
  $('#agulhaHora').textContent = hhmm(d);
}

/* ---------- bloco de foco: prévia ao passar o mouse, ficha na tarefa selecionada ---------- */
const VAZIO = `<p class="foco-olho">foco</p><h2 class="foco-titulo">Nada em foco.</h2><p class="foco-nota">Clique numa tarefa da lista ou use ↑ ↓. Só de passar o mouse, a tarefa já aparece aqui.</p>`;
const notaRica = texto => esc(texto).replace(/(https?:\/\/[^\s<]+|#[\p{L}\d_-]+)/gu, trecho => trecho[0] === '#' ? `<span class="tag">${trecho}</span>` : `<a href="${trecho}" target="_blank" rel="noopener">${trecho}</a>`);

function cabecaHTML(t, olho) {
  const i = visiveis().findIndex(x => x.id === t.id) + 1;
  return `<b class="marcao">${i ? dois(i) : '--'}</b>
    <p class="foco-olho">${esc(olho.filter(Boolean).join(' · '))}</p>
    <i class="foco-linha"></i>`;
}

function acoesHTML(t) {
  return t.feita
    ? `<button class="btn" data-reabrir="${t.id}"><svg><use href="#i-voltar"/></svg>reabrir</button>`
    : `<button class="btn principal" data-concluir="${t.id}"><svg><use href="#i-check"/></svg>concluir</button>${t.inbox ? '' : `<button class="btn" data-adiar="${t.id}">adiar → amanhã</button>`}`;
}

function previaHTML(t) {
  return `${cabecaHTML(t, [t.area && !t.inbox && NOMES[t.area], t.inbox && 'inbox', rotuloVencimento(t), t.repete && `repete ${t.repete}`, t.projeto && PROJETO])}
    <h2 class="foco-titulo">${esc(t.titulo)}</h2>
    ${t.nota ? `<p class="foco-nota">${esc(t.nota)}</p>` : ''}
    <div class="foco-acoes">${acoesHTML(t)}</div>
    <p class="foco-dica">clique na tarefa para editar</p>`;
}

const chip = (atributos, texto, ativa) => `<button class="chip${ativa ? ' is-on' : ''}" ${atributos}>${texto}</button>`;

function chipsData(t) {
  const d = t.data;
  const em = n => !!d && dia(d) === dia(noDia(n));
  return chip(`data-quando="${t.id}" data-dias="0"`, 'hoje', em(0))
    + chip(`data-quando="${t.id}" data-dias="1"`, 'amanhã', em(1))
    + chip(`data-quando="${t.id}" data-dias="7"`, '+7 dias', em(7))
    + chip(`data-quando="${t.id}" data-dias=""`, 'sem data', !d)
    + (temHora(d) ? chip(`data-quando="${t.id}" data-dias="semhora"`, 'sem hora', false) : '');
}

function chipsOnde(t) {
  return Object.keys(AREAS).map(a => chip(`data-onde="${t.id}" data-destino="${a}"`, AREAS[a], !t.inbox && !t.projeto && t.area === a)).join('')
    + chip(`data-onde="${t.id}" data-destino="projeto"`, PROJETO, !!t.projeto)
    + chip(`data-onde="${t.id}" data-destino="inbox"`, 'inbox', !!t.inbox);
}

const chipsRepete = t => REPETICOES.map(([valor, rotulo]) => chip(`data-repete="${t.id}" data-valor="${valor}"`, rotulo, (t.repete ?? '') === valor)).join('');

function fichaHTML(t) {
  return `${cabecaHTML(t, [t.feita && 'concluída', t.area && !t.inbox && NOMES[t.area], t.inbox && 'inbox', rotuloVencimento(t), t.repete && `repete ${t.repete}`, t.projeto && PROJETO])}
    <h2 class="foco-titulo" data-renomear="${t.id}" title="Clique para renomear">${esc(t.titulo)}</h2>
    <div class="ficha-foco">
      <h3 class="secao-painel"><span class="cerq">##</span>nota<i class="pontos-linha"></i><kbd class="dica">e</kbd></h3>
      <div class="nota-caixa${t.nota ? '' : ' vazia'}" data-nota="${t.id}">${t.nota ? notaRica(t.nota) : '+ adicionar nota'}</div>
      <div class="campo-linha">
        <span class="campo-nome">quando<kbd class="dica">d</kbd></span>
        <div class="chips">${chipsData(t)}</div>
        <label class="quando-campo"><span class="prefixo">&gt;</span><input id="quandoEntrada" type="text" spellcheck="false" autocomplete="off" placeholder="${t.data ? "" : "ex.: sexta 15h"}" aria-label="Quando"><span class="leitura" id="quandoLeitura">${esc(rotuloVencimento(t))}</span></label>
      </div>
      <div class="campo-linha"><span class="campo-nome">onde</span><div class="chips">${chipsOnde(t)}</div></div>
      <div class="campo-linha"><span class="campo-nome">repete</span><div class="chips">${chipsRepete(t)}</div></div>
      <div class="campo-linha"><span class="campo-nome">hoje</span><div class="chips">${chip(`data-fixar="${t.id}"`, 'fixar no hoje', !!t.fixada)}</div></div>
    </div>
    <div class="foco-acoes">${acoesHTML(t)}</div>
    <div class="ficha-pe"><span>${CRIADAS[t.id] ? `criada ${CRIADAS[t.id]}` : ''}</span><span><button data-duplicar="${t.id}">duplicar</button><button class="excluir" data-excluir="${t.id}">excluir</button></span></div>`;
}

function pintar(t, ficha, animar) {
  const corpo = $('#focoCorpo');
  estado.editando = null;
  const tela = t === null ? '' : emRegistro() ? (ficha ? fichaRegistroHTML(t) : previaRegistroHTML(t)) : ficha ? fichaHTML(t) : previaHTML(t);
  corpo.innerHTML = t === null ? VAZIO : emHabitos() ? (ficha ? fichaHabitoHTML(t) : previaHabitoHTML(t)) : tela;
  corpo.inert = false;
  if (!animar || REDUZ) return;
  $('.marcao', corpo)?.animate([{ transform: 'translateY(70px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 700, easing: CURVA });
  $('.foco-linha', corpo)?.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 520, easing: CURVA });
  $('.foco-titulo', corpo)?.animate([{ transform: 'translateY(22px)', opacity: 0, filter: 'blur(8px)' }, { transform: 'none', opacity: 1, filter: 'blur(0px)' }], { duration: 460, easing: CURVA });
  $$('.foco-nota, .ficha-foco, .foco-acoes, .ficha-pe, .foco-dica', corpo).forEach((el, j) => el.animate([{ transform: 'translateY(12px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: CURVA, delay: 100 + j * 60 }));
  const olho = $('.foco-olho', corpo);
  if (olho) embaralhar(olho, olho.textContent, 380, true);
}

// Quem está com o cursor num campo do painel manda no painel: nada de trocar de foco no meio da digitação.
const editandoAgora = () => estado.editando !== null && $('#focoCorpo').contains(document.activeElement);

function atualizarFoco(forcar = false) {
  if (emInicio()) {
    const c = contagemInicio();
    const titulo = c.total > 0 && c.feitas === c.total ? 'tudo feito.' : `${c.total - c.feitas} para hoje`;
    const nota = `${dois(c.abertasTarefas)} tarefas abertas · ${dois(c.abertosHabitos)} hábitos abertos`;
    const chave = `inicio|${titulo}|${nota}`;
    $('#focoId').textContent = '--';
    if (!forcar && chave === chaveFoco) return;
    chaveFoco = chave;
    $('#focoCorpo').innerHTML = `<p class="foco-olho">resumo do dia</p><i class="foco-linha"></i><h2 class="foco-titulo">${esc(titulo)}</h2><p class="foco-nota">${esc(nota)}</p>`;
    return;
  }
  if (editandoAgora()) return;
  const t = porId(focoId), visivel = !!t && visiveis().includes(t);
  const ficha = visivel && t.id === estado.sel;
  const extra = [...(visivel && emRegistro() ? [estado.dia, estado.sub, estado.mes, estado.conta, JSON.stringify(t)] : []), ...(emHabitos() && visivel ? [estado.dia, t.habito.freq.tipo, (t.habito.freq.dias ?? []).join(','), t.habito.freq.n, t.habito.area, t.habito.checks.join(','), t.habito.arquivado] : [])];
  const chave = visivel ? [t.id, t.feita, estado.vista, ficha, t.titulo, t.nota, +t.data, t.fixada, t.repete, t.area, t.projeto, t.inbox, ...extra].join('|') : '';
  if (!forcar && chave === chaveFoco) return;
  const partes = chaveFoco.split('|');
  const mesma = visivel && partes[0] === t.id && (partes[3] === 'true') === ficha;
  chaveFoco = chave;
  $('#focoId').textContent = visivel ? t.id : '--';
  if (mesma || REDUZ || !$('#focoCorpo').children.length) { pintar(visivel ? t : null, ficha, mesma ? false : true); return; }
  // A troca depende de um temporizador, não do fim da animação: numa aba em segundo plano ela não avança.
  // Enquanto o conteúdo antigo sai, ele não recebe cliques: só o que está na tela pode ser clicado.
  const corpo = $('#focoCorpo');
  corpo.inert = true;
  const saida = corpo.animate([{ opacity: 1, transform: 'none', filter: 'blur(0px)' }, { opacity: 0, transform: 'translateY(-14px)', filter: 'blur(6px)' }], { duration: 160, easing: 'ease-in', fill: 'forwards' });
  // Só o temporizador da troca mais recente pinta; um mais antigo pintaria com valores velhos.
  setTimeout(() => {
    saida.cancel();
    if (chaveFoco !== chave || editandoAgora()) return;
    pintar(visivel ? t : null, ficha, true);
  }, 160);
}

function focar(id) {
  if (focoId === id) return;
  focoId = id;
  atualizarFoco(true);
}

function selecionar(id) {
  if (estado.sel !== id) {
    estado.sel = id;
    $$('.tarefa.is-sel').forEach(r => r.classList.remove('is-sel'));
    $(`.tarefa[data-id="${id}"]`)?.classList.add('is-sel');
    atualizarTrilho();
  }
  // Sempre redesenha: a prévia do mouse pode já ter posto esta tarefa no foco, e agora ela vira ficha.
  focoId = id;
  atualizarFoco(true);
}

function flashSalvo() {
  const el = $('#focoSalvo');
  clearTimeout(salvoTimer);
  el.hidden = true;
  void el.offsetWidth;
  el.hidden = false;
  salvoTimer = setTimeout(() => { el.hidden = true; }, 1400);
}

function guardar(t, pulso) {
  ultimaSync = Date.now();
  flashSalvo();
  renderizar({ flip: true });
  if (pulso && !REDUZ) $(pulso)?.animate([{ transform: 'scale(.94)', opacity: .6 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: CURVA });
}

const crescer = (campo, minimo) => { campo.style.height = 'auto'; campo.style.height = Math.max(minimo, campo.scrollHeight) + 'px'; };

function abrirEditor(campo, texto, aoFechar, multiline) {
  campo.value = texto;
  estado.editando = focoId;
  campo.focus();
  campo.setSelectionRange(campo.value.length, campo.value.length);
  let fechado = false;
  // Por tecla o campo fecha na hora, para o próximo atalho não cair num editor moribundo;
  // por blur o redesenho espera um instante, para não trocar o campo no meio do próprio blur.
  const fechar = (aplicar, porBlur) => {
    if (fechado) return;
    fechado = true;
    estado.editando = null;
    if (aplicar) aoFechar(campo.value.trim());
    if (porBlur) setTimeout(() => atualizarFoco(true), 0);
    else { campo.blur(); atualizarFoco(true); }
  };
  campo.addEventListener('input', () => crescer(campo, 0));
  campo.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.key === 'Escape') { e.preventDefault(); fechar(false, false); }
    else if (e.key === 'Enter' && (!multiline || e.metaKey || e.ctrlKey)) { e.preventDefault(); fechar(true, false); }
  });
  campo.addEventListener('blur', () => fechar(true, true));
  crescer(campo, 0);
}

function renomear(t) {
  const alvo = $('.foco-titulo[data-renomear]');
  if (!alvo) return;
  const campo = document.createElement('textarea');
  campo.className = 'foco-titulo-input';
  campo.rows = 1;
  campo.setAttribute('aria-label', 'Título da tarefa');
  alvo.replaceWith(campo);
  abrirEditor(campo, t.titulo, valor => {
    if (valor === '' || valor === t.titulo) return;
    t.titulo = valor;
    guardar(t);
  }, false);
}

function editarNota(t) {
  const caixa = $('.nota-caixa');
  if (!caixa) return;
  caixa.classList.remove('vazia');
  caixa.classList.add('editando');
  const campo = document.createElement('textarea');
  campo.placeholder = 'escreva a nota';
  campo.setAttribute('aria-label', 'Nota da tarefa');
  caixa.replaceChildren(campo);
  abrirEditor(campo, t.nota ?? '', valor => {
    if (valor === (t.nota ?? '').trim()) return;
    if (valor) t.nota = valor; else delete t.nota;
    guardar(t, '.nota-caixa');
  }, true);
}

/* ---------- quando: chips e um campo que entende o parser ---------- */
function lerQuando(texto) {
  const limpo = texto.trim();
  if (!limpo) return null;
  const m = limpo.match(/^(?:às\s+)?(\d{1,2})(?::(\d{2})|h(\d{2})?)?$/i);
  if (m) {
    const h = +m[1], min = +(m[2] ?? m[3] ?? 0);
    return h > 23 || min > 59 ? false : { data: noDia(0, [h, min]), comHora: true };
  }
  const r = analisar(limpo);
  return r.data && r.inicio === 0 ? r : false;
}

function mudarData(t, data) {
  const antes = { data: t.data, fixada: t.fixada };
  t.data = data;
  if (data) t.fixada = false;
  sincronizar(t);
  aplicarMudanca(t, antes, data ? rotuloVencimento(t) : 'sem data');
}

function mudarOnde(t, destino) {
  const antes = { area: t.area, projeto: t.projeto, inbox: t.inbox };
  if (destino === 'inbox') { t.inbox = true; delete t.area; delete t.projeto; }
  else if (destino === 'projeto') { t.projeto = true; t.area = AREA_DO_PROJETO; t.inbox = false; }
  else { t.area = destino; delete t.projeto; t.inbox = false; }
  bump($(`[data-conta="${destino === 'projeto' ? 'projeto:metas' : destino === 'inbox' ? 'inbox' : 'area:' + destino}"]`));
  aplicarMudanca(t, antes, `movida para ${destino === 'projeto' ? PROJETO : destino === 'inbox' ? 'inbox' : NOMES[destino]}`, true);
}

function mudarRepete(t, valor) {
  t.repete = valor || null;
  guardar(t, `.chip[data-repete][data-valor="${valor}"]`);
}

function alternarFixar(t) {
  const antes = { data: t.data, fixada: t.fixada };
  t.fixada = !t.fixada;
  sincronizar(t);
  aplicarMudanca(t, antes, t.fixada ? 'fixada no hoje' : 'saiu do hoje');
}

// Depois de uma mudança na ficha: se a tarefa continua na vista, é um "salvo" quieto;
// se saiu da vista, a seleção passa adiante e o aviso oferece desfazer.
function aplicarMudanca(t, antes, rotulo, comAviso = false) {
  const ficou = visiveis().includes(t);
  if (!ficou && estado.sel === t.id) { estado.sel = proximoAberto(t.id); focoId = estado.sel; }
  ultimaSync = Date.now();
  renderizar({ flip: true });
  if (ficou && !comAviso) { flashSalvo(); return; }
  captura.aviso('→', rotulo, () => {
    Object.assign(t, antes);
    sincronizar(t);
    estado.sel = t.id;
    focoId = t.id;
    ultimaSync = Date.now();
    renderizar({ flip: true });
  });
}

function duplicar(id) {
  const t = porId(id);
  if (!t) return;
  const copia = structuredClone(t);
  copia.id = `d${++novoId}`;
  copia.feita = false;
  tarefas.splice(tarefas.indexOf(t) + 1, 0, copia);
  ultimaSync = Date.now();
  renderizar({ flip: true });
  $(`.tarefa[data-id="${copia.id}"]`)?.classList.add('nova');
  captura.aviso('+', 'tarefa duplicada', () => {
    tarefas.splice(tarefas.indexOf(copia), 1);
    ultimaSync = Date.now();
    renderizar({ flip: true });
  });
}

function excluir(id) {
  const t = porId(id);
  if (!t) return;
  const posicao = tarefas.indexOf(t);
  tarefas.splice(posicao, 1);
  if (estado.sel === id) { estado.sel = proximoAberto(id); focoId = estado.sel; }
  ultimaSync = Date.now();
  renderizar({ flip: true });
  captura.aviso('×', 'tarefa excluída', () => {
    tarefas.splice(Math.min(posicao, tarefas.length), 0, t);
    estado.sel = id;
    focoId = id;
    ultimaSync = Date.now();
    renderizar({ flip: true });
  });
}

/* ---------- módulo de hábitos ---------- */
/* O dia é guardado como deslocamento de hoje (0 = hoje, -1 = ontem), então a amostra nunca envelhece. */
const DIAS_SEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const DIAS_LONGOS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const habitos = [
  { id: 'h1', titulo: 'lavar louça', nota: 'Depois do jantar, antes de dormir.', area: 'pessoal', freq: { tipo: 'diaria' }, checks: [-1, -2, -3, -4, -5, -6, -8, -9, -10, -11, -12], criada: '28/11' },
  { id: 'h2', titulo: 'lavar roupa', nota: '', area: 'pessoal', freq: { tipo: 'semanal', dias: [3, 6] }, checks: [-2, -4], criada: '05/12' },
  { id: 'h3', titulo: 'treino de força', nota: 'Academia fecha às 22h.', area: null, freq: { tipo: 'semanal', dias: [1, 3, 5] }, checks: [-1, -3], criada: '01/12' },
  { id: 'h4', titulo: 'estudar swift', nota: '', area: 'aprendizado', freq: { tipo: 'intervalo', n: 2 }, checks: [-1], criada: '09/12' },
  { id: 'h5', titulo: 'regar plantas', nota: '', area: null, freq: { tipo: 'intervalo', n: 3 }, checks: [-5], criada: '11/12' },
  { id: 'h6', titulo: 'medicar o gato', nota: '', area: null, freq: { tipo: 'diaria' }, checks: [-30, -31], criada: '08/12', arquivado: true },
];
let vistasHabitos = [];

const diaSemanaEm = off => (meiaNoite().getDay() + off + 700) % 7;
const feito = (h, off) => h.checks.includes(off);
const rotuloFreq = f => f.tipo === 'diaria' ? 'diária' : f.tipo === 'semanal' ? f.dias.slice().sort((a, b) => a - b).map(d => DIAS_SEM[d]).join(' ') : `a cada ${f.n} dias`;

function cabe(h, off) {
  if (h.arquivado) return false;
  const f = h.freq;
  if (f.tipo === 'diaria') return true;
  if (f.tipo === 'semanal') return f.dias.includes(diaSemanaEm(off));
  if (feito(h, off)) return true;
  const ultimos = h.checks.filter(c => c < off);
  return ultimos.length === 0 ? true : off - Math.max(...ultimos) >= f.n;
}

function serie(h, off) {
  const f = h.freq, passo = f.tipo === 'semanal' ? 7 : f.tipo === 'intervalo' ? f.n : 1;
  let o = feito(h, off) ? off : off - passo, n = 0;
  while (feito(h, o)) { n++; o -= passo; }
  return n;
}

function vistaDe(h) {
  return { id: h.id, habito: h, titulo: h.titulo, nota: h.nota, feita: feito(h, estado.dia), area: h.area, data: null, fixada: false, repete: null, projeto: null, inbox: false };
}

function derivHabitos() {
  const vivos = habitos.filter(h => !h.arquivado), dia = estado.dia;
  vistasHabitos = [...vivos.filter(h => cabe(h, dia)), ...vivos.filter(h => !cabe(h, dia)), ...habitos.filter(h => h.arquivado)].map(vistaDe);
}

const deHoje = () => vistasHabitos.filter(v => cabe(v.habito, estado.dia));

function linhaHabitoHTML(v, i, entrada, fora) {
  const h = v.habito, f = [];
  const s = serie(h, estado.dia);
  if (s) f.push(`<span class="ficha serie" title="Série de ${s}">↑ ${dois(s)}</span>`);
  f.push(`<span class="ficha">${esc(rotuloFreq(h.freq))}</span>`);
  if (h.area) f.push(`<span class="ficha">${AREAS[h.area]}</span>`);
  if (h.nota) f.push(`<span class="ficha" title="Tem nota"><svg><use href="#i-nota"/></svg></span>`);
  f.push(`<span class="semana-mini" title="Últimos 7 dias">${Array.from({ length: 7 }, (_, k) => { const o = estado.dia - 6 + k; return `<i class="${feito(h, o) ? 'on' : cabe(h, o) ? '' : 'fora'}"></i>`; }).join('')}</span>`);
  return `<li class="tarefa habito${v.feita ? ' is-feita' : ''}${h.id === estado.sel ? ' is-sel' : ''}${fora ? ' fora-do-dia' : ''}" data-id="${h.id}" data-habito="${h.id}"${entrada ? ' data-anim' : ''} style="--i:${i};--dy:8px">
    <b class="num">${dois(i + 1)}</b>
    <button class="caixa" data-alternar="${h.id}" aria-label="${v.feita ? 'Desmarcar' : 'Marcar'}"><svg viewBox="0 0 12 12"><path d="M2.5 6.5l2.5 2.5L9.5 3.5"/></svg></button>
    <span class="titulo-tarefa">${esc(h.titulo)}</span>
    <span class="fichas">${f.join('')}</span>
  </li>`;
}

function listaHabitosHTML(op) {
  const dia = estado.dia, vivos = habitos.filter(h => !h.arquivado);
  const gruposH = [
    [dia === 0 ? 'de hoje' : DIAS_LONGOS[diaSemanaEm(dia)], vivos.filter(h => cabe(h, dia)), 'hoje', false],
    ['fora do dia', vivos.filter(h => !cabe(h, dia)), 'fora', true],
    ['arquivados', habitos.filter(h => h.arquivado), 'arquivados', true],
  ].filter(g => g[1].length);
  if (!gruposH.length) return `<p class="lista-vazia"><span class="cursor-bloco"></span>nenhum hábito · escreva um na linha de comando</p>`;
  let i = 0;
  return gruposH.map(([nome, hs, tipo, fora]) => `
    <section class="grupo ${tipo}" data-grupo="${tipo}">
      <h2 class="grupo-topo"${op.entrada ? ' data-anim' : ''} style="--i:${i};--dy:4px"><span class="cerq">##</span>${nome}<i class="pontos-linha"></i><span class="n">${dois(hs.length)}</span></h2>
      <ul class="lista">${hs.map(v => { const li = linhaHabitoHTML(vistasHabitos.find(x => x.id === v.id), i++, op.entrada, fora); return li; }).join('')}</ul>
    </section>`).join('');
}

function atualizarCabecaHabitos() {
  const d = new Date(meiaNoite().getTime() + estado.dia * 864e5), dia = estado.dia;
  const nome = dia === 0 ? 'hábitos' : `${DIAS_LONGOS[diaSemanaEm(dia)]} ${dois(d.getDate())}.${dois(d.getMonth() + 1)}`;
  const hoje = deHoje(), feitos = hoje.filter(v => v.feita).length;
  const linha = `${A.saudacao()} · ${A.dataCurta()} · ${dois(hoje.length)} no dia${hoje.length ? ` · ${dois(feitos)} feitos` : ''}`;
  const el = $('#tituloTexto');
  if (el.textContent !== nome || el.dataset.txt !== nome) embaralhar(el, tudoFeito && dia === 0 && hoje.length ? 'tudo feito.' : nome, 420);
  const so = $('#sobrelinha');
  if (so.dataset.txt !== linha) digitar(so, linha, 8);
}

function atualizarSemana() {
  const hoje = meiaNoite(), segunda = -((hoje.getDay() + 6) % 7);
  $('#semana').innerHTML = Array.from({ length: 7 }, (_, k) => {
    const off = segunda + k, d = new Date(hoje.getTime() + off * 864e5), futuro = off > 0;
    const devido = habitos.filter(h => cabe(h, off)), feitos = devido.filter(h => feito(h, off)).length;
    const cls = `semana-celula${off === 0 ? ' is-hoje' : ''}${off === estado.dia ? ' is-sel' : ''}${futuro ? ' futuro' : ''}`;
    return `<button type="button" class="${cls}" data-dia="${off}"${futuro ? ' disabled' : ''} aria-label="${DIAS_LONGOS[diaSemanaEm(off)]} ${dois(d.getDate())}/${dois(d.getMonth() + 1)}"><span class="d">${DIAS_SEM[diaSemanaEm(off)]}</span><span class="n">${dois(d.getDate())}</span><span class="q">${dois(feitos)}/${dois(devido.length)}</span></button>`;
  }).join('');
}

function escolherDia(off) {
  if (estado.dia === off) return;
  estado.dia = off;
  tudoFeito = false;
  derivHabitos();
  estado.sel = vistasHabitos.find(v => !v.feita)?.id ?? vistasHabitos[0]?.id ?? null;
  focoId = estado.sel;
  chaveFoco = '';
  renderizar({ entrada: true });
}

function alternarHabito(id) {
  const v = porId(id) ?? vistasHabitos.find(x => x.id === id), h = v?.habito, li = $(`.tarefa[data-id="${id}"]`);
  if (!h || !li || li.dataset.ocupado || !cabe(h, estado.dia)) return;
  const dia = estado.dia;
  li.dataset.ocupado = '1';
  const desfazer = () => { marcar(h, dia, !feito(h, dia)); estado.sel = id; focoId = id; renderizar({ flip: true }); };
  if (v.feita) { marcar(h, dia, false); estado.sel = id; focoId = id; renderizar({ flip: true }); captura.aviso('←', 'dia desmarcado', desfazer); return; }
  li.classList.add('fazendo');
  const r = $('.caixa', li).getBoundingClientRect();
  pixel.estourar(r.left + 8, r.top + 8);
  setTimeout(() => {
    li.classList.remove('fazendo');
    li.classList.add('is-feita', 'glitch');
    embaralhar($('.titulo-tarefa', li), h.titulo, 260, true);
    setTimeout(() => li.classList.remove('glitch'), 320);
  }, REDUZ ? 0 : 140);
  setTimeout(() => {
    delete li.dataset.ocupado;
    marcar(h, dia, true);
    if (estado.sel === id) estado.sel = proximoAberto(id);
    if (focoId === id) focoId = estado.sel;
    renderizar({ flip: true });
    captura.aviso('✓', `feito · série de ${serie(h, dia)}`, desfazer);
    if (dia === 0 && deHoje().length && deHoje().every(x => x.feita)) zerarDia();
  }, REDUZ ? 0 : 540);
}

function marcar(h, dia, sim) {
  h.checks = h.checks.filter(c => c !== dia);
  if (sim) h.checks.push(dia);
  ultimaSync = Date.now();
  derivHabitos();
}

const chipH = (atributos, texto, ativa) => `<button type="button" class="chip${ativa ? ' is-on' : ''}" ${atributos}>${texto}</button>`;

function olhoHabito(v) {
  const h = v.habito, s = serie(h, estado.dia);
  return [h.area && NOMES[h.area], rotuloFreq(h.freq), s && `série ${s}`, h.arquivado && 'arquivado'].filter(Boolean);
}

function acoesHabitoHTML(v) {
  return v.feita
    ? `<button class="btn" data-reabrir="${v.id}"><svg><use href="#i-voltar"/></svg>desmarcar</button>`
    : `<button class="btn principal" data-concluir="${v.id}"><svg><use href="#i-check"/></svg>feito</button>`;
}

function previaHabitoHTML(v) {
  const h = v.habito;
  return `${cabecaHTML(v, olhoHabito(v))}
    <h2 class="foco-titulo">${esc(h.titulo)}</h2>
    ${h.nota ? `<p class="foco-nota">${esc(h.nota)}</p>` : ''}
    <div class="foco-acoes">${acoesHabitoHTML(v)}</div>
    <p class="foco-dica">clique no hábito para editar</p>`;
}

function fichaHabitoHTML(v) {
  const h = v.habito, f = h.freq;
  const dias = [1, 2, 3, 4, 5, 6, 0].map(d => chipH(`data-hfreq="${h.id}" data-tipo="semanal" data-dia="${d}"`, DIAS_SEM[d], f.tipo === 'semanal' && f.dias.includes(d))).join('');
  const onde = Object.keys(AREAS).map(a => chipH(`data-harea="${h.id}" data-destino="${a}"`, AREAS[a], h.area === a)).join('')
    + chipH(`data-harea="${h.id}" data-destino=""`, 'sem área', !h.area);
  return `${cabecaHTML(v, olhoHabito(v))}
    <h2 class="foco-titulo" data-renomear="${h.id}" title="Clique para renomear">${esc(h.titulo)}</h2>
    <div class="ficha-foco">
      <h3 class="secao-painel"><span class="cerq">##</span>nota<i class="pontos-linha"></i><kbd class="dica">e</kbd></h3>
      <div class="nota-caixa${h.nota ? '' : ' vazia'}" data-nota="${h.id}">${h.nota ? esc(h.nota) : '+ adicionar nota'}</div>
      <div class="campo-linha">
        <span class="campo-nome">repete<kbd class="dica">d</kbd></span>
        <div class="chips">${chipH(`data-hfreq="${h.id}" data-tipo="diaria"`, 'diária', f.tipo === 'diaria')}</div>
        <div class="chips dias">${dias}</div>
        <label class="chip intervalo${f.tipo === 'intervalo' ? ' is-on' : ''}" title="A cada quantos dias">a cada <input type="number" min="2" max="999" inputmode="numeric" value="${f.tipo === 'intervalo' ? f.n : ''}" placeholder="N" data-hintervalo="${h.id}" aria-label="A cada quantos dias"> dias</label>
      </div>
      <div class="campo-linha"><span class="campo-nome">onde</span><div class="chips">${onde}</div></div>
    </div>
    <div class="foco-acoes">${acoesHabitoHTML(v)}</div>
    <div class="ficha-pe"><span>criada ${h.criada}${h.arquivado ? ' · arquivado' : ''}</span><span><button data-harquivar="${h.id}">${h.arquivado ? 'reabrir hábito' : 'arquivar'}</button><button class="excluir" data-excluir="${h.id}">excluir</button></span></div>`;
}

function guardarHabito(pulso) { derivHabitos(); guardar(null, pulso); }

// Depois de uma edição na ficha: se o hábito era do dia e deixou de ser, a seleção passa adiante;
// se já estava fora do dia, ela fica onde está, para dar para editar vários campos em sequência.
function aplicarHabito(h, antes, rotulo, estavaNoDia, comAviso = false) {
  const ficou = !h.arquivado && cabe(h, estado.dia);
  ultimaSync = Date.now();
  derivHabitos();
  if (estavaNoDia && !ficou && estado.sel === h.id) { estado.sel = proximoAberto(h.id); focoId = estado.sel; }
  renderizar({ flip: true });
  if (ficou && !comAviso) { flashSalvo(); return; }
  captura.aviso('→', rotulo, () => { Object.assign(h, antes); derivHabitos(); estado.sel = h.id; focoId = h.id; ultimaSync = Date.now(); renderizar({ flip: true }); });
}

const copiaFreq = f => JSON.parse(JSON.stringify(f));

function mudarFrequencia(h, freq) {
  const antes = { freq: copiaFreq(h.freq) }, estavaNoDia = cabe(h, estado.dia);
  h.freq = freq;
  aplicarHabito(h, antes, `repete ${rotuloFreq(freq)}`, estavaNoDia, true);
}
function mudarDiaSemana(h, d) {
  const f = copiaFreq(h.freq), dias = f.tipo === 'semanal' ? f.dias : [];
  const novo = dias.includes(d) ? dias.filter(x => x !== d) : [...dias, d];
  mudarFrequencia(h, novo.length ? { tipo: 'semanal', dias: novo } : { tipo: 'diaria' });
}
function mudarAreaHabito(h, a) { const antes = h.area; h.area = a; aplicarHabito(h, { area: antes }, a ? `movido para ${NOMES[a]}` : 'sem área', true, true); }

function excluirHabito(id) {
  const h = habitos.find(x => x.id === id);
  if (!h) return;
  const posicao = habitos.indexOf(h);
  habitos.splice(posicao, 1);
  derivHabitos();
  if (estado.sel === id) { estado.sel = proximoAberto(id); focoId = estado.sel; }
  ultimaSync = Date.now();
  renderizar({ flip: true });
  captura.aviso('×', 'hábito excluído', () => { habitos.splice(Math.min(posicao, habitos.length), 0, h); derivHabitos(); estado.sel = id; focoId = id; ultimaSync = Date.now(); renderizar({ flip: true }); });
}

function arquivarHabito(h) {
  const estavaNoDia = cabe(h, estado.dia);
  h.arquivado = !h.arquivado;
  aplicarHabito(h, { arquivado: !h.arquivado }, h.arquivado ? 'hábito arquivado' : 'hábito reaberto', estavaNoDia, true);
}

function renomearHabito(v) {
  const alvo = $('.foco-titulo[data-renomear]');
  if (!alvo) return;
  const campo = document.createElement('textarea');
  campo.className = 'foco-titulo-input';
  campo.rows = 1;
  campo.setAttribute('aria-label', 'Título do hábito');
  alvo.replaceWith(campo);
  abrirEditor(campo, v.habito.titulo, valor => { if (valor === '' || valor === v.habito.titulo) return; v.habito.titulo = valor; guardarHabito(); }, false);
}

function editarNotaHabito(v) {
  const caixa = $('.nota-caixa');
  if (!caixa) return;
  caixa.classList.remove('vazia');
  caixa.classList.add('editando');
  const campo = document.createElement('textarea');
  campo.placeholder = 'escreva a nota';
  campo.setAttribute('aria-label', 'Nota do hábito');
  caixa.replaceChildren(campo);
  abrirEditor(campo, v.habito.nota, valor => { if (valor === v.habito.nota) return; v.habito.nota = valor; guardarHabito(); }, true);
}

function cliqueFocoHabito(e) {
  const b = e.target.closest('[data-concluir], [data-reabrir], [data-hfreq], [data-harea], [data-harquivar], [data-excluir]');
  if (b) {
    const id = b.dataset.concluir ?? b.dataset.reabrir ?? b.dataset.hfreq ?? b.dataset.harea ?? b.dataset.harquivar ?? b.dataset.excluir;
    const h = habitos.find(x => x.id === id);
    if (!h) return;
    if (b.dataset.concluir || b.dataset.reabrir) alternarHabito(id);
    else if (b.dataset.hfreq) { if (b.dataset.tipo === 'diaria') mudarFrequencia(h, { tipo: 'diaria' }); else mudarDiaSemana(h, +b.dataset.dia); }
    else if (b.dataset.harea) mudarAreaHabito(h, b.dataset.destino || null);
    else if (b.dataset.harquivar) arquivarHabito(h);
    else excluirHabito(id);
    return;
  }
  const v = porId(focoId);
  if (!v || e.target.closest('a')) return;
  if (e.target.closest('.foco-titulo[data-renomear]')) renomearHabito(v);
  else if (e.target.closest('.nota-caixa')) editarNotaHabito(v);
}

derivHabitos();

const diaDe = off => new Date(meiaNoite().getTime() + off * 864e5);

/* ---------- módulo de água ---------- */
/* Os lançamentos guardam o deslocamento de hoje (0 = hoje, -1 = ontem), como os checks dos hábitos. */
const aguas = [];
let aguaMeta = 2000, seqAgua = 0, chaveFaixa = '';
const AGUA_BASE = [
  [0, '07:30', 250, ''], [0, '09:40', 500, ''], [0, '12:15', 500, 'almoço'],
  [-1, '08:10', 500, ''], [-1, '13:00', 750, ''], [-1, '20:05', 250, ''],
  [-2, '07:45', 500, ''], [-2, '12:30', 500, ''], [-2, '18:00', 1000, 'treino'],
  [-3, '09:00', 750, ''], [-3, '16:20', 1000, ''],
  [-4, '08:00', 500, ''], [-4, '19:00', 500, ''],
  [-5, '07:30', 250, ''], [-5, '12:00', 1000, ''], [-5, '21:00', 1000, ''],
  [-6, '08:15', 1000, ''], [-6, '20:30', 750, ''],
];
for (const [off, hora, ml, nota] of AGUA_BASE) aguas.push({ id: `a${++seqAgua}`, off, hora, ml, nota, seq: seqAgua });

const COPO = 250;
const litros = ml => (ml / 1000).toFixed(2).replace('.', ',');
const totalAgua = off => aguas.filter(a => a.off === off).reduce((s, a) => s + a.ml, 0);
const doDia = off => aguas.filter(a => a.off === off).sort((x, y) => y.seq - x.seq);
const rotuloMl = ml => ml >= 1000 && ml % 50 === 0 ? `${litros(ml)} L` : `${ml} ml`;
const limparCmd = bruto => bruto.replace(/^\s*(?:anota|>)\s+/i, '').replace(/^["“”']+|["“”']+$/g, '').trim();
const diaVisto = () => new Date(meiaNoite().getTime() + estado.dia * 864e5);

// Quantidade no início: número com ml ou L, ou nada (um copo). O resto é a nota.
function lerMl(bruto) {
  const t = bruto.trim();
  if (!t) return null;
  const m = t.toLowerCase().match(/^(\d+(?:[.,]\d{1,3})?)\s*(ml|mℓ|l|litros?)?\b\s*(.*)$/);
  if (!m) return { ml: COPO, nota: t };
  let n = parseFloat(m[1].replace(',', '.'));
  if (m[2] && m[2] !== 'ml' && m[2] !== 'mℓ') n *= 1000;
  else if (m[1].includes(',') || m[1].includes('.')) n *= 1000;
  return { ml: Math.max(1, Math.round(n)), nota: m[3].trim() };
}

function capturarAgua(bruto) {
  const r = lerMl(limparCmd(bruto));
  if (!r) return;
  lancarAgua(r.ml, r.nota, `+ registrado · ${r.ml} ml`);
}

function lancarAgua(ml, nota, rotulo = `+ ${ml} ml`) {
  const r = { id: `a${++novoId}`, off: estado.dia, hora: hhmm(), ml, nota, seq: ++seqAgua };
  aguas.push(r);
  ultimaSync = Date.now();
  estado.sel = r.id;
  focoId = r.id;
  chaveFoco = '';
  renderizar({ flip: true });
  $(`.tarefa[data-id="${r.id}"]`)?.classList.add('nova');
  const an = $('#analise');
  an.textContent = `✓ ${r.ml} ml`;
  an.hidden = false;
  an.classList.add('ok');
  setTimeout(() => { an.hidden = true; an.classList.remove('ok'); }, 2200);
  captura.aviso('+', rotulo, () => {
    aguas.splice(aguas.indexOf(r), 1);
    if (estado.sel === r.id) { estado.sel = doDia(r.off)[0]?.id ?? null; focoId = estado.sel; }
    ultimaSync = Date.now();
    renderizar({ flip: true });
  });
}

function linhaAguaHTML(a, i, entrada) {
  const f = [`<span class="dim">${a.hora}</span>`];
  if (a.nota) f.push(`<span class="ficha" title="Tem nota"><svg><use href="#i-nota"/></svg></span>`);
  return `<li class="tarefa registro${a.id === estado.sel ? ' is-sel' : ''}" data-id="${a.id}"${entrada ? ' data-anim' : ''} style="--i:${i};--dy:8px">
    <b class="num">${dois(i + 1)}</b>
    <button class="caixa" tabindex="-1" aria-hidden="true"></button>
    <span class="titulo-tarefa">${esc(rotuloMl(a.ml))}</span>
    <span class="fichas">${f.join('')}</span>
  </li>`;
}

function listaAguaHTML(op) {
  const dia = estado.dia, itens = doDia(dia), nome = dia === 0 ? 'de hoje' : DIAS_LONGOS[diaSemanaEm(dia)];
  if (!itens.length) return `<p class="lista-vazia"><span class="cursor-bloco"></span>nada registrado · use os atalhos ou a linha de comando</p>`;
  return `<section class="grupo agua" data-grupo="agua">
      <h2 class="grupo-topo"${op.entrada ? ' data-anim' : ''} style="--i:0;--dy:4px"><span class="cerq">##</span>${nome}<i class="pontos-linha"></i><span class="n">${dois(itens.length)}</span></h2>
      <ul class="lista">${itens.map((a, i) => linhaAguaHTML(a, i, op.entrada)).join('')}</ul>
    </section>`;
}

const pctAgua = () => Math.round(totalAgua(estado.dia) / aguaMeta * 100);

function atualizarCabecaAgua() {
  const dia = estado.dia, d = diaVisto(), tot = totalAgua(dia), hj = meiaNoite();
  const nome = dia === 0 ? 'água' : `${DIAS_LONGOS[diaSemanaEm(dia)]} ${dois(d.getDate())}.${dois(d.getMonth() + 1)}`;
  const linha = `${A.saudacao()} · ${DIAS_SEM[hj.getDay()]} · ${dois(hj.getDate())}.${dois(hj.getMonth() + 1)} · ${litros(tot)} L de ${litros(aguaMeta)} L · ${pctAgua()}%`;
  const el = $('#tituloTexto');
  if (el.textContent !== nome || el.dataset.txt !== nome) embaralhar(el, nome, 420);
  const so = $('#sobrelinha');
  if (so.dataset.txt !== linha) digitar(so, linha, 8);
}

function atualizarSemanaAgua() {
  const hoje = meiaNoite(), segunda = -((hoje.getDay() + 6) % 7);
  $('#semana').innerHTML = Array.from({ length: 7 }, (_, k) => {
    const off = segunda + k, d = new Date(hoje.getTime() + off * 864e5), futuro = off > 0;
    const cls = `semana-celula${off === 0 ? ' is-hoje' : ''}${off === estado.dia ? ' is-sel' : ''}${futuro ? ' futuro' : ''}`;
    return `<button type="button" class="${cls}" data-dia="${off}"${futuro ? ' disabled' : ''} aria-label="${DIAS_LONGOS[diaSemanaEm(off)]} ${dois(d.getDate())}/${dois(d.getMonth() + 1)}"><span class="d">${DIAS_SEM[diaSemanaEm(off)]}</span><span class="n">${dois(d.getDate())}</span><span class="q">${litros(totalAgua(off))}/${litros(aguaMeta)}</span></button>`;
  }).join('');
  pintarFaixaAgua();
}

function pintarFaixaAgua() {
  const tot = totalAgua(estado.dia), n = Math.max(1, Math.ceil(aguaMeta / COPO)), cheios = Math.min(n, Math.floor(tot / COPO)), falta = aguaMeta - tot;
  const chave = `${estado.dia}|${tot}|${aguaMeta}`;
  if (chave === chaveFaixa) return;
  chaveFaixa = chave;
  $('#faixaAgua').innerHTML = Array.from({ length: n }, (_, i) => `<i class="copo${i < cheios ? ' cheio' : ''}" style="--nivel:${i === cheios ? Math.min(100, Math.round((tot - cheios * COPO) / COPO * 100)) : 0}%"></i>`).join('')
    + `<span class="copo-texto${falta <= 0 ? ' batida' : ''}"><span>${litros(tot)} L · ${falta <= 0 ? 'meta batida' : `faltam ${falta.toLocaleString('pt-BR')} ml`}</span><span>·</span><button type="button" class="meta-btn" data-meta-agua title="Editar a meta">meta ${litros(aguaMeta)} L</button></span>`;
}

function montarAtalhosAgua() {
  $('#atalhosAgua').innerHTML = [250, 500, 750].map(ml => `<button type="button" class="chip" data-ml="${ml}">+ ${ml} ml</button>`).join('');
}

function escolherDiaAgua(off) {
  if (estado.dia === off) return;
  estado.dia = off;
  estado.sel = doDia(off)[0]?.id ?? null;
  focoId = estado.sel;
  chaveFoco = '';
  renderizar({ entrada: true });
}

function editarMetaAgua() {
  const alvo = $('[data-meta-agua]');
  if (!alvo) return;
  const campo = document.createElement('label');
  campo.className = 'meta-campo';
  campo.innerHTML = `<span class="prefixo">&gt;</span><input id="metaEntrada" inputmode="decimal" value="${litros(aguaMeta)}" aria-label="Meta em litros"><span>L</span>`;
  alvo.replaceWith(campo);
  const entrada = $('input', campo);
  entrada.focus();
  entrada.select();
}

function aplicarMetaAgua(campo) {
  if (!campo.isConnected) return;
  const n = parseFloat(campo.value.replace(',', '.'));
  const ml = Number.isFinite(n) && n > 0 ? Math.round(n * 1000) : aguaMeta;
  if (ml === aguaMeta) { renderizar({ flip: true }); return; }
  const antes = aguaMeta;
  aguaMeta = ml;
  ultimaSync = Date.now();
  renderizar({ flip: true });
  captura.aviso('→', `meta: ${litros(ml)} L`, () => { aguaMeta = antes; ultimaSync = Date.now(); renderizar({ flip: true }); });
}

/* ---------- módulo de dinheiro ---------- */
const CONTAS = { normal: 'conta normal', vale: 'vale alimentação' };
const CATEGORIAS = { moradia: '#FF5B1C', transporte: '#4D9FFF', mercado: '#62D987', lazer: '#FFB020', saude: '#FF4D6D', educacao: '#B98CFF' };
const ROTULO_CAT = { moradia: 'moradia', transporte: 'transporte', mercado: 'mercado', lazer: 'lazer', saude: 'saúde', educacao: 'educação' };
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const FREQUENCIAS = [['mensal', 'mensal'], ['semanal', 'semanal'], ['anual', 'anual']];
const lancamentos = [], recorrentes = [];
const metas = { moradia: 250000, transporte: 60000, mercado: 140000, lazer: 50000 };
let seqLanc = 0, vistasDin = [], vistasMetas = [], vistasRec = [];

// O mês corrente guarda o dia do mês; o anterior, a distância até o fim dele. Assim a amostra não envelhece.
const LANC_MES = [
  [1, 'aluguel', 180000, 'moradia'], [2, 'salário', 750000, null, 'normal', 'receita'], [3, 'combustível', 15000, 'transporte'],
  [5, 'compras da semana', 32040, 'mercado'], [6, 'cinema', 6000, 'lazer'], [8, 'feira', 25010, 'mercado'], [8, 'farmácia', 8000, 'saude'],
  [10, 'estacionamento', 3000, 'transporte'], [10, 'bar com amigos', 9550, 'lazer'], [12, 'curso online', 12000, 'educacao'], [12, 'supermercado', 41000, 'mercado'],
  [14, 'padaria', 18075, 'mercado'], [14, 'jogo', 25000, 'lazer'], [16, 'aplicativo de corrida', 9000, 'transporte'], [16, 'consulta', 30000, 'saude'],
  [16, 'condomínio', 45000, 'moradia'], [18, 'feira da manhã', 9535, 'mercado'],
];
const LANC_VALE = [[2, 'recarga do vale', 60000, null, 'vale', 'receita'], [4, 'almoço', 4500, 'mercado', 'vale'], [11, 'almoço', 6200, 'mercado', 'vale'], [17, 'lanche', 3850, 'mercado', 'vale']];
const LANC_ANTERIOR = [[0, 'aluguel', 180000, 'moradia'], [1, 'supermercado', 41000, 'mercado'], [2, 'salário', 750000, null, 'normal', 'receita'], [3, 'pedágio', 17500, 'transporte'], [4, 'show', 18000, 'lazer'], [5, 'livros', 7000, 'educacao']];

function novoLancamento(off, desc, centavos, cat, conta = 'normal', tipo = 'despesa') {
  const l = { id: `d${++seqLanc}`, off, seq: ++seqLanc, desc, centavos, cat, conta, tipo };
  l.titulo = desc;
  lancamentos.push(l);
}
{
  const hj = meiaNoite().getDate();
  for (const [dia, desc, c, cat, conta, tipo] of [...LANC_MES, ...LANC_VALE]) novoLancamento(-Math.max(0, hj - dia), desc, c, cat, conta, tipo);
  for (const [k, desc, c, cat, conta, tipo] of LANC_ANTERIOR) novoLancamento(-hj - k, desc, c, cat, conta, tipo);
  for (const [id, desc, centavos, freq, diaFreq, cat, conta, tipo] of [['r1', 'streaming de música', 2990, 'mensal', 10, 'lazer', 'normal'], ['r2', 'academia', 12000, 'mensal', 5, 'saude', 'normal'], ['r3', 'recarga do vale', 60000, 'mensal', 2, null, 'vale', 'receita']]) {
    recorrentes.push({ id, titulo: desc, centavos, freq, dia: diaFreq, cat, conta, tipo, ativa: true });
  }
}

const NUM = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const brl = c => `R$ ${NUM.format(Math.abs(c) / 100)}`;
const brlSinal = (c, tipo) => `${tipo === 'receita' ? '+' : '−'}${brl(c)}`;
const centavosDe = t => Math.round(parseFloat(String(t).replace(/\./g, '').replace(',', '.')) * 100);
const isoDe = off => { const d = diaDe(off); return `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`; };
const mesChave = off => { const d = new Date(meiaNoite().getTime() + off * 864e5); return d.getFullYear() * 12 + d.getMonth(); };
const chaveVista = () => mesChave(0) + estado.mes;
const doMes = () => lancamentos.filter(l => mesChave(l.off) === chaveVista());
const daConta = ls => ls.filter(l => l.conta === estado.conta);
const emMeta = t => t.id.startsWith('m:');
const emRec = t => emDinheiro() && t.id.startsWith('r') && !emMeta(t);

function derivDin() {
  vistasDin = daConta(doMes());
  vistasMetas = Object.keys(CATEGORIAS).map(c => ({ id: `m:${c}`, cat: c, titulo: ROTULO_CAT[c], limite: metas[c] ?? 0 }));
  vistasRec = [...recorrentes];
}

function totais(ls) {
  const entradas = ls.filter(l => l.tipo === 'receita').reduce((s, l) => s + l.centavos, 0);
  const saidas = ls.filter(l => l.tipo !== 'receita').reduce((s, l) => s + l.centavos, 0);
  const gasto = {};
  for (const l of ls) if (l.tipo !== 'receita' && l.cat) gasto[l.cat] = (gasto[l.cat] ?? 0) + l.centavos;
  const comMeta = Object.keys(metas);
  const pct = comMeta.length ? Math.round(comMeta.reduce((s, c) => s + (gasto[c] ?? 0), 0) / comMeta.reduce((s, c) => s + metas[c], 0) * 100) : 0;
  return { entradas, saidas, saldo: entradas - saidas, gasto, pct };
}

function montarDinheiro() { derivDin(); }

function atualizarCabecaDin() {
  const hj = meiaNoite(), m = hj.getMonth() + estado.mes, d = new Date(hj.getFullYear(), m, 1), tot = totais(daConta(doMes()));
  const linha = `${A.saudacao()} · ${DIAS_SEM[hj.getDay()]} · ${dois(hj.getDate())}.${dois(hj.getMonth() + 1)} · ${MESES[d.getMonth()]} · ${CONTAS[estado.conta]}`;
  const el = $('#tituloTexto');
  if (el.textContent !== 'dinheiro' || el.dataset.txt !== 'dinheiro') embaralhar(el, 'dinheiro', 420);
  const so = $('#sobrelinha');
  if (so.dataset.txt !== linha) digitar(so, linha, 8);
  $('#mesRotulo').textContent = `${MESES[d.getMonth()]} ${d.getFullYear()}`;
  $('[data-mes="1"]').disabled = estado.mes >= 0;
  $('#chipsConta').innerHTML = Object.entries(CONTAS).map(([c, nome]) => `<button type="button" class="chip${estado.conta === c ? ' is-on' : ''}" data-conta-banco="${c}">${nome}</button>`).join('');
  $$('#subAbas .aba').forEach(b => b.classList.toggle('is-ativa', b.dataset.sub === estado.sub));
  posicionarBarraEm('#subAbas', '#subBarra');
  const celula = (cls, rotulo, v, q) => `<div class="resumo-celula ${cls}"><span class="d">${rotulo}</span><span class="v">${v}</span><span class="q">${q}</span></div>`;
  $('#resumo').innerHTML = celula('saldo', 'saldo', tot.saldo < 0 ? `−${brl(tot.saldo)}` : brl(tot.saldo), 'entradas − saídas')
    + celula('', 'entradas', brl(tot.entradas), 'no mês')
    + celula('perigo', 'saídas', brl(tot.saidas), 'no mês')
    + celula(tot.pct > 100 ? 'perigo' : '', 'metas', `${tot.pct}%`, tot.pct > 100 ? 'acima do limite' : 'gasto das metas');
}

const fichaCat = l => l.cat ? `<span class="ficha cat" style="--cor:${CATEGORIAS[l.cat]}"><i class="ponto-cat"></i>${ROTULO_CAT[l.cat]}</span>` : '';

function linhaLancHTML(l, i, entrada) {
  const rec = l.tipo === 'receita';
  return `<li class="tarefa lancamento${l.id === estado.sel ? ' is-sel' : ''}" data-id="${l.id}"${entrada ? ' data-anim' : ''} style="--i:${i};--dy:8px">
    <b class="num">${dois(i + 1)}</b>
    <span class="sinal-valor${rec ? ' receita' : ''}">${rec ? '+' : '−'}</span>
    <span class="titulo-tarefa">${esc(l.titulo)}</span>
    <span class="fichas">${fichaCat(l)}${l.conta === 'vale' ? '<span class="ficha">vale</span>' : ''}<span class="valor${rec ? ' receita' : ''}">${brlSinal(l.centavos, l.tipo)}</span></span>
  </li>`;
}

function linhaMetaHTML(t, i, entrada) {
  const g = totais(daConta(doMes())).gasto[t.cat] ?? 0, lim = t.limite, pct = lim ? g / lim * 100 : 0;
  const texto = !lim ? 'sem meta' : g > lim ? `${brl(g)} de ${brl(lim)} · passou ${brl(g - lim)}` : `${brl(g)} de ${brl(lim)} · restam ${brl(lim - g)}`;
  return `<li class="tarefa meta-linha${lim ? '' : ' sem-meta'}${lim && g > lim ? ' estourou' : ''}${t.id === estado.sel ? ' is-sel' : ''}" data-id="${t.id}"${entrada ? ' data-anim' : ''} style="--i:${i};--dy:8px">
    <b class="num">${dois(i + 1)}</b><span class="sinal-valor"></span>
    <span class="titulo-tarefa">${esc(t.titulo)}</span>
    <span class="fichas">${lim ? `<i class="meta-barra"><b style="width:${Math.min(100, Math.round(pct))}%"></b></i>` : ''}<span class="meta-texto">${texto}</span></span>
  </li>`;
}

function linhaRecHTML(r, i, entrada) {
  const rec = r.tipo === 'receita';
  return `<li class="tarefa recorrente${r.id === estado.sel ? ' is-sel' : ''}" data-id="${r.id}"${entrada ? ' data-anim' : ''} style="--i:${i};--dy:8px">
    <b class="num">${dois(i + 1)}</b>
    <span class="sinal-valor${rec ? ' receita' : ''}">${rec ? '+' : '−'}</span>
    <span class="titulo-tarefa">${esc(r.titulo)}</span>
    <span class="fichas"><span class="ficha">${brl(r.centavos)}</span><span class="ficha">${r.freq} ${r.freq === 'semanal' ? DIAS_SEM[r.dia] : `dia ${dois(r.dia)}`}</span><span class="ficha${r.ativa ? '' : ' inativa'}">${r.ativa ? 'ativa' : 'desativada'}</span>${r.conta === 'vale' ? '<span class="ficha">vale</span>' : ''}${fichaCat(r)}</span>
  </li>`;
}

function listaDinheiroHTML(op) {
  if (estado.sub === 'metas') {
    const t = vistasMetas;
    return `<section class="grupo metas" data-grupo="metas"><h2 class="grupo-topo"${op.entrada ? ' data-anim' : ''} style="--i:0;--dy:4px"><span class="cerq">##</span>metas do mês<i class="pontos-linha"></i><span class="n">${dois(t.filter(x => x.limite).length)}</span></h2><ul class="lista">${t.map((x, i) => linhaMetaHTML(x, i, op.entrada)).join('')}</ul></section>`;
  }
  if (estado.sub === 'recorrentes') {
    const r = vistasRec;
    if (!r.length) return `<p class="lista-vazia"><span class="cursor-bloco"></span>nenhuma recorrente nesta conta</p>`;
    return `<section class="grupo recorrentes" data-grupo="recorrentes"><h2 class="grupo-topo"${op.entrada ? ' data-anim' : ''} style="--i:0;--dy:4px"><span class="cerq">##</span>recorrentes<i class="pontos-linha"></i><span class="n">${dois(r.length)}</span></h2><ul class="lista">${r.map((x, i) => linhaRecHTML(x, i, op.entrada)).join('')}</ul></section>`;
  }
  const porDia = new Map();
  for (const l of vistasDin) { if (!porDia.has(l.off)) porDia.set(l.off, []); porDia.get(l.off).push(l); }
  const dias = [...porDia.keys()].sort((a, b) => b - a);
  if (!dias.length) return `<p class="lista-vazia"><span class="cursor-bloco"></span>nenhum lançamento neste mês · use a linha de comando</p>`;
  let i = 0;
  return dias.map(off => {
    const d = new Date(meiaNoite().getTime() + off * 864e5), ls = porDia.get(off).sort((a, b) => b.seq - a.seq);
    return `<section class="grupo dia" data-grupo="dia-${off}">
      <h2 class="grupo-topo"${op.entrada ? ' data-anim' : ''} style="--i:${i};--dy:4px"><span class="cerq">##</span>${dois(d.getDate())} · ${DIAS_SEM[d.getDay()]}<i class="pontos-linha"></i><span class="n">${dois(ls.length)}</span></h2>
      <ul class="lista">${ls.map(l => linhaLancHTML(l, i++, op.entrada)).join('')}</ul>
    </section>`;
  }).join('');
}

function trocarSub(sub) {
  if (estado.sub === sub) return;
  estado.sub = sub;
  estado.sel = visiveis()[0]?.id ?? null;
  focoId = estado.sel;
  chaveFoco = '';
  ultimaSync = Date.now();
  posicionarBarra();
  renderizar({ entrada: true });
}

function trocarMes(delta) {
  const mes = Math.min(0, estado.mes + delta);
  if (mes === estado.mes) return;
  estado.mes = mes;
  derivDin();
  refreshDin();
}

function trocarConta(c) {
  if (estado.conta === c) return;
  estado.conta = c;
  derivDin();
  refreshDin();
}

function refreshDin() {
  estado.sel = visiveis()[0]?.id ?? null;
  focoId = estado.sel;
  chaveFoco = '';
  ultimaSync = Date.now();
  renderizar({ entrada: true });
}

function capturarDinheiro(bruto) {
  const limpo = limparCmd(bruto);
  const m = limpo.match(/^(.*?)\s*([+-])?\s*(\d+(?:[.,]\d{1,2})?)\s*$/);
  if (!m) {
    const an = $('#analise');
    an.textContent = 'informe um valor';
    an.hidden = false;
    an.classList.remove('ok');
    setTimeout(() => { an.hidden = true; }, 2200);
    return;
  }
  const tipo = m[2] === '+' ? 'receita' : 'despesa', desc = m[1].trim() || 'sem descrição', centavos = centavosDe(m[3]);
  novoLancamento(0, desc, centavos, null, estado.conta, tipo);
  const l = lancamentos[lancamentos.length - 1];
  derivDin();
  ultimaSync = Date.now();
  if (vistasDin.includes(l)) { estado.sel = l.id; focoId = l.id; chaveFoco = ''; }
  renderizar({ flip: true });
  $(`.tarefa[data-id="${l.id}"]`)?.classList.add('nova');
  const an = $('#analise');
  an.textContent = `✓ ${tipo} · ${brlSinal(centavos, tipo)}`;
  an.hidden = false;
  an.classList.add('ok');
  setTimeout(() => { an.hidden = true; an.classList.remove('ok'); }, 2200);
  captura.aviso(tipo === 'receita' ? '+' : '−', `lançado · ${brlSinal(centavos, tipo)}`, () => {
    lancamentos.splice(lancamentos.indexOf(l), 1);
    derivDin();
    if (estado.sel === l.id) { estado.sel = visiveis()[0]?.id ?? null; focoId = estado.sel; }
    ultimaSync = Date.now();
    renderizar({ flip: true });
  });
}

/* ---------- ficha dos registros (água e dinheiro) ---------- */
const chipR = (atributos, texto, ativa) => `<button type="button" class="chip${ativa ? ' is-on' : ''}" ${atributos}>${texto}</button>`;
const campoAtalho = (t, id, rotulo, tecla, entrada, leitura, extra = '') => `<div class="campo-linha"><span class="campo-nome">${rotulo}<kbd class="dica">${tecla}</kbd></span><label class="quando-campo campo-solo"><span class="prefixo">&gt;</span><input ${extra} id="${id}" data-atalho="${t?.id}" value="${esc(entrada)}" aria-label="${rotulo}">${leitura ? `<span class="leitura">${esc(leitura)}</span>` : ''}</label></div>`;

function olhoRegistro(t) {
  if (emAgua()) return [t.hora, DIAS_LONGOS[diaSemanaEm(t.off)], t.ml >= 1000 ? `${litros(t.ml)} L` : ''];
  if (emMeta(t)) return ['meta', t.limite ? brl(t.limite) : 'sem limite'];
  if (emRec(t)) return ['recorrente', t.freq, t.ativa ? 'ativa' : 'desativada'];
  return [t.tipo, t.cat && ROTULO_CAT[t.cat], CONTAS[t.conta], `${dois(diaDe(t.off).getDate())} · ${DIAS_SEM[diaDe(t.off).getDay()]}`];
}

function previaRegistroHTML(t) {
  if (emAgua()) return `${cabecaHTML(t, olhoRegistro(t))}
    <h2 class="foco-titulo">${esc(rotuloMl(t.ml))}</h2>
    ${t.nota ? `<p class="foco-nota">${esc(t.nota)}</p>` : ''}
    <p class="foco-dica">clique no registro para editar</p>`;
  if (emMeta(t)) {
    const g = totais(daConta(doMes())).gasto[t.cat] ?? 0;
    return `${cabecaHTML(t, olhoRegistro(t))}
    <h2 class="foco-titulo">${esc(t.titulo)}</h2>
    ${t.limite ? `<p class="foco-nota">${brl(g)} de ${brl(t.limite)}${g > t.limite ? ` · passou ${brl(g - t.limite)}` : ` · restam ${brl(t.limite - g)}`}</p>` : '<p class="foco-nota">categoria sem meta</p>'}
    <p class="foco-dica">clique na meta para editar</p>`;
  }
  if (emRec(t)) return `${cabecaHTML(t, olhoRegistro(t))}
    <h2 class="foco-titulo">${esc(t.titulo)}</h2>
    <p class="foco-nota">${brlSinal(t.centavos, t.tipo)} · ${t.freq} ${t.freq === 'semanal' ? DIAS_SEM[t.dia] : `dia ${dois(t.dia)}`} · ${t.ativa ? 'ativa' : 'desativada'}</p>
    <p class="foco-dica">clique na recorrente para editar</p>`;
  return `${cabecaHTML(t, olhoRegistro(t))}
    <h2 class="foco-titulo">${esc(t.titulo)}</h2>
    <p class="foco-nota">${brlSinal(t.centavos, t.tipo)}${t.cat ? ` · ${ROTULO_CAT[t.cat]}` : ''}</p>
    <p class="foco-dica">clique no lançamento para editar</p>`;
}

function fichaRegistroHTML(t) {
  const pe = (rotulo, acoes) => `<div class="ficha-pe"><span>${rotulo}</span><span>${acoes}</span></div>`;
  if (emAgua()) return `${cabecaHTML(t, olhoRegistro(t))}
    <h2 class="foco-titulo" data-renomear="${t.id}" title="Clique para editar a quantidade">${esc(rotuloMl(t.ml))}</h2>
    <div class="ficha-foco">
      <h3 class="secao-painel"><span class="cerq">##</span>nota<i class="pontos-linha"></i><kbd class="dica">e</kbd></h3>
      <div class="nota-caixa${t.nota ? '' : ' vazia'}" data-nota="${t.id}">${t.nota ? esc(t.nota) : '+ adicionar nota'}</div>
      ${campoAtalho(t, 'horaEntrada', 'hora', 'd', t.hora, DIAS_LONGOS[diaSemanaEm(t.off)], 'maxlength="5"')}
    </div>
    ${pe(`registro · ${DIAS_LONGOS[diaSemanaEm(t.off)]}`, `<button class="excluir" data-excluir-r="${t.id}">excluir</button>`)}`;
  if (emMeta(t)) {
    const g = totais(daConta(doMes())).gasto[t.cat] ?? 0;
    return `${cabecaHTML(t, olhoRegistro(t))}
    <h2 class="foco-titulo">${esc(t.titulo)}</h2>
    <div class="ficha-foco">
      <h3 class="secao-painel"><span class="cerq">##</span>limite mensal<i class="pontos-linha"></i><kbd class="dica">d</kbd></h3>
      ${campoAtalho(t, 'limiteEntrada', 'valor', 'd', t.limite ? NUM.format(t.limite / 100) : '', t.limite ? `${brl(g)} gasto` : 'sem meta', 'inputmode="decimal"')}
    </div>
    <div class="foco-acoes">${t.limite ? `<button class="btn" data-meta-limite="${t.id}" data-valor="0">remover meta</button>` : `<button class="btn principal" data-meta-limite="${t.id}" data-valor="novo">criar meta</button>`}</div>
    ${pe('meta · ' + MESES[diaDe(0).getMonth()], '')}`;
  }
  if (emRec(t)) return `${cabecaHTML(t, olhoRegistro(t))}
    <h2 class="foco-titulo" data-renomear="${t.id}" title="Clique para renomear">${esc(t.titulo)}</h2>
    <div class="ficha-foco">
      ${campoAtalho(t, 'valorEntrada', 'valor', 'd', NUM.format(t.centavos / 100), brlSinal(t.centavos, t.tipo), 'inputmode="decimal"')}
      <div class="campo-linha"><span class="campo-nome">frequência</span><div class="chips">${FREQUENCIAS.map(([v, r]) => chipR(`data-freq="${t.id}" data-valor="${v}"`, r, t.freq === v)).join('')}</div></div>
      <div class="campo-linha"><span class="campo-nome">dia</span><label class="quando-campo campo-solo"><span class="prefixo">&gt;</span><input id="diaEntrada" data-atalho="${t.id}" type="number" min="1" max="${t.freq === 'semanal' ? 7 : t.freq === 'anual' ? 366 : 31}" value="${t.dia}" aria-label="Dia"><span class="leitura">${t.freq === 'semanal' ? DIAS_SEM[t.dia - 1] : `todo dia ${dois(t.dia)}`}</span></label></div>
      <div class="campo-linha"><span class="campo-nome">ativa</span><div class="chips">${chipR(`data-ativa="${t.id}" data-valor="1"`, 'ativa', t.ativa)}${chipR(`data-ativa="${t.id}" data-valor="0"`, 'desativada', !t.ativa)}</div></div>
    </div>
    ${pe(`recorrente · ${CONTAS[t.conta]}`, `<button class="excluir" data-excluir-r="${t.id}">excluir</button>`)}`;
  return `${cabecaHTML(t, olhoRegistro(t))}
    <h2 class="foco-titulo" data-renomear="${t.id}" title="Clique para renomear">${esc(t.titulo)}</h2>
    <div class="ficha-foco">
      ${campoAtalho(t, 'valorEntrada', 'valor', 'd', `${t.tipo === 'receita' ? '+' : ''}${NUM.format(t.centavos / 100)}`, brlSinal(t.centavos, t.tipo), 'inputmode="decimal"')}
      <div class="campo-linha"><span class="campo-nome">tipo</span><div class="chips">${chipR(`data-tipo="${t.id}" data-valor="despesa"`, 'despesa', t.tipo !== 'receita')}${chipR(`data-tipo="${t.id}" data-valor="receita"`, 'receita', t.tipo === 'receita')}</div></div>
      <div class="campo-linha"><span class="campo-nome">categoria</span><div class="chips">${Object.keys(CATEGORIAS).map(c => chipR(`data-cat="${t.id}" data-valor="${c}"`, ROTULO_CAT[c], t.cat === c)).join('')}${chipR(`data-cat="${t.id}" data-valor=""`, 'sem categoria', !t.cat)}</div></div>
      <div class="campo-linha"><span class="campo-nome">conta</span><div class="chips">${Object.entries(CONTAS).map(([c, nome]) => chipR(`data-banco="${t.id}" data-valor="${c}"`, nome, t.conta === c)).join('')}</div></div>
      ${campoAtalho(t, 'dataEntrada', 'data', '', isoDe(t.off), `${DIAS_LONGOS[diaDe(t.off).getDay()]} · ${MESES[diaDe(t.off).getMonth()]}`, 'placeholder="AAAA-MM-DD"')}
    </div>
    ${pe(`lançamento · ${CONTAS[t.conta]}`, `<button class="excluir" data-excluir-r="${t.id}">excluir</button>`)}`;
}

function renomearRegistro(t) {
  const alvo = $('.foco-titulo[data-renomear]');
  if (!alvo) return;
  const campo = document.createElement('textarea');
  campo.className = 'foco-titulo-input';
  campo.rows = 1;
  campo.setAttribute('aria-label', emAgua() ? 'Quantidade' : emRec(t) ? 'Nome da recorrente' : 'Descrição do lançamento');
  alvo.replaceWith(campo);
  if (emAgua()) {
    abrirEditor(campo, rotuloMl(t.ml), valor => {
      const r = lerMl(valor);
      if (!r || r.ml === t.ml) return;
      const antes = t.ml;
      t.ml = r.ml;
      aplicarRegistro(t, { ml: antes }, rotuloMl(t.ml));
    }, false);
    return;
  }
  abrirEditor(campo, t.titulo, valor => {
    if (valor === t.titulo) return;
    const antes = t.titulo;
    if (emRec(t)) t.titulo = valor || 'sem descrição';
    else { t.titulo = valor || 'sem descrição'; t.desc = valor; }
    aplicarRegistro(t, { titulo: antes }, 'descrição alterada', true);
  }, false);
}

function editarNotaRegistro(t) {
  const caixa = $('.nota-caixa');
  if (!caixa || !emAgua()) return;
  caixa.classList.remove('vazia');
  caixa.classList.add('editando');
  const campo = document.createElement('textarea');
  campo.placeholder = 'escreva a nota';
  campo.setAttribute('aria-label', 'Nota do registro');
  caixa.replaceChildren(campo);
  abrirEditor(campo, t.nota, valor => {
    if (valor === (t.nota ?? '')) return;
    const antes = t.nota;
    t.nota = valor;
    aplicarRegistro(t, { nota: antes }, 'nota', true);
  }, true);
}

// Depois de uma edição: se o registro continua na vista, é um "salvo" quieto ou um aviso com desfazer;
// se saiu (trocou de mês ou de conta), a seleção passa adiante.
function aplicarRegistro(t, antes, rotulo, quieto = false) {
  if (emDinheiro()) derivDin();
  t = porId(t.id) ?? t;
  const ficou = visiveis().includes(t);
  ultimaSync = Date.now();
  if (!ficou && estado.sel === t.id) { estado.sel = proximoAberto(t.id); focoId = estado.sel; }
  renderizar({ flip: true });
  if (quieto && ficou) { flashSalvo(); return; }
  captura.aviso('→', rotulo, () => {
    if (emMeta(t)) { if (antes.limite) metas[t.cat] = antes.limite; else delete metas[t.cat]; }
    else Object.assign(t, antes);
    if (emDinheiro()) derivDin();
    estado.sel = t.id;
    focoId = t.id;
    ultimaSync = Date.now();
    renderizar({ flip: true });
  });
}

function excluirRegistro(t) {
  const lista = emAgua() ? aguas : emRec(t) ? recorrentes : lancamentos;
  if (emMeta(t) || !lista.includes(t)) return;
  const posicao = lista.indexOf(t);
  lista.splice(posicao, 1);
  if (emDinheiro()) derivDin();
  if (estado.sel === t.id) { estado.sel = proximoAberto(t.id); focoId = estado.sel; }
  ultimaSync = Date.now();
  renderizar({ flip: true });
  captura.aviso('×', emAgua() ? 'registro excluído' : emRec(t) ? 'recorrente excluída' : 'lançamento excluído', () => {
    lista.splice(Math.min(posicao, lista.length), 0, t);
    if (emDinheiro()) derivDin();
    estado.sel = t.id;
    focoId = t.id;
    ultimaSync = Date.now();
    renderizar({ flip: true });
  });
}

function aplicarAtalhoRegistro(t, campo) {
  if (!t || !campo.isConnected) return;
  const v = campo.value.trim();
  if (campo.id === 'horaEntrada') {
    const m = v.match(/^(\d{1,2}):(\d{2})$/);
    if (!m || +m[1] > 23 || +m[2] > 59) { renderizar({ flip: true }); return; }
    const hora = `${dois(+m[1])}:${dois(+m[2])}`;
    if (hora === t.hora) { if (v !== hora) renderizar({ flip: true }); return; }
    const antes = t.hora;
    t.hora = hora;
    aplicarRegistro(t, { hora: antes }, 'hora', true);
    return;
  }
  if (campo.id === 'dataEntrada') {
    const m = v.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) { renderizar({ flip: true }); return; }
    const alvo = new Date(+m[1], +m[2] - 1, +m[3]), off = Math.round((alvo - meiaNoite()) / 864e5);
    if (isNaN(alvo) || off === t.off) { renderizar({ flip: true }); return; }
    const antes = t.off;
    t.off = off;
    aplicarRegistro(t, { off: antes }, `movido para ${v}`);
    return;
  }
  if (campo.id === 'diaEntrada') {
    const n = Math.max(1, Math.min(t.freq === 'semanal' ? 7 : t.freq === 'anual' ? 366 : 31, +v || 1));
    if (n === t.dia) { if (String(n) !== v) renderizar({ flip: true }); return; }
    const antes = t.dia;
    t.dia = n;
    aplicarRegistro(t, { dia: antes }, `${t.freq} ${t.freq === 'semanal' ? DIAS_SEM[n - 1] : 'dia ' + dois(n)}`);
    return;
  }
  if (campo.id === 'limiteEntrada') {
    const c = v ? centavosDe(v) : 0;
    if (isNaN(c) || c < 0 || c === t.limite) { if (c !== t.limite || v !== (t.limite ? NUM.format(t.limite / 100) : '')) renderizar({ flip: true }); return; }
    const antes = t.limite;
    if (c) metas[t.cat] = c; else delete metas[t.cat];
    aplicarRegistro(t, { limite: antes }, `${c ? 'meta' : 'sem meta'} · ${t.titulo}${c ? ' ' + brl(c) : ''}`);
    return;
  }
  if (campo.id === 'valorEntrada') {
    const c = centavosDe(v.replace(/^[+-]/, ''));
    const tipo = v.startsWith('+') ? 'receita' : v.startsWith('-') ? 'despesa' : t.tipo;
    if (isNaN(c) || c <= 0 || (c === t.centavos && tipo === t.tipo)) { renderizar({ flip: true }); return; }
    const antes = { centavos: t.centavos, tipo: t.tipo };
    t.centavos = c;
    t.tipo = tipo;
    aplicarRegistro(t, antes, `valor · ${brlSinal(c, t.tipo)}`);
  }
}

function cliqueFocoRegistro(e) {
  const b = e.target.closest('[data-excluir-r], [data-tipo], [data-cat], [data-banco], [data-freq], [data-ativa], [data-meta-limite]');
  if (b) {
    const t = porId(b.dataset.excluirR ?? b.dataset.tipo ?? b.dataset.cat ?? b.dataset.banco ?? b.dataset.freq ?? b.dataset.ativa ?? b.dataset.metaLimite);
    if (!t) return;
    if (b.dataset.excluirR !== undefined) excluirRegistro(t);
    else if (b.dataset.metaLimite !== undefined) {
      const antes = t.limite;
      if (b.dataset.valor === '0') { delete metas[t.cat]; aplicarRegistro(t, { limite: antes }, `meta removida · ${t.titulo}`); }
      else {
        const campo = $('#limiteEntrada'), c = campo && centavosDe(campo.value.trim());
        metas[t.cat] = c > 0 ? c : 50000;
        aplicarRegistro(t, { limite: antes }, `meta criada · ${t.titulo} ${brl(metas[t.cat])}`);
      }
    }
    else if (b.dataset.freq !== undefined) { const a = t.freq; t.freq = b.dataset.valor; aplicarRegistro(t, { freq: a }, `repete ${t.freq}`); }
    else if (b.dataset.ativa !== undefined) { const a = t.ativa; t.ativa = b.dataset.valor === '1'; aplicarRegistro(t, { ativa: a }, t.ativa ? 'recorrente ativada' : 'recorrente desativada'); }
    else if (b.dataset.tipo !== undefined) { const a = t.tipo; t.tipo = b.dataset.valor; aplicarRegistro(t, { tipo: a }, `tipo · ${t.tipo}`); }
    else if (b.dataset.cat !== undefined) { const a = t.cat; t.cat = b.dataset.valor || null; aplicarRegistro(t, { cat: a }, t.cat ? `categoria · ${ROTULO_CAT[t.cat]}` : 'sem categoria'); }
    else if (b.dataset.banco !== undefined) { const a = t.conta; t.conta = b.dataset.valor; aplicarRegistro(t, { conta: a }, `conta · ${CONTAS[t.conta]}`); }
    return;
  }
  const t = porId(focoId);
  if (!t || emMeta(t) || e.target.closest('a')) return;
  if (e.target.closest('.foco-titulo[data-renomear]')) renomearRegistro(t);
  else if (e.target.closest('.nota-caixa')) editarNotaRegistro(t);
}

function tickerRegistro() {
  if (emAgua()) {
    const dia = estado.dia;
    return { rotulo: dia === 0 ? 'de hoje' : DIAS_SEM[diaSemanaEm(dia)], itens: doDia(dia).slice(0, 6).map(a => `${a.hora} ${rotuloMl(a.ml)}`) };
  }
  const d = diaDe(0), mes = MESES[new Date(d.getFullYear(), d.getMonth() + estado.mes, 1).getMonth()];
  if (estado.sub === 'metas') return { rotulo: 'metas', itens: vistasMetas.filter(t => t.limite).map(t => `${t.titulo} ${brl(t.limite)}`) };
  if (estado.sub === 'recorrentes') return { rotulo: 'recorrentes', itens: vistasRec.map(r => `${r.titulo} ${brl(r.centavos)}`) };
  return { rotulo: mes, itens: vistasDin.slice(0, 6).map(l => `${l.titulo} ${brlSinal(l.centavos, l.tipo)}`) };
}

function percentualRegistro() {
  return emAgua() ? Math.max(0, pctAgua()) : totais(daConta(doMes())).pct;
}

/* ---------- letreiro e status ---------- */
function atualizarTicker() {
  if (emRegistro()) {
    const itens = tickerRegistro();
    const lote = `<div class="lote"><b>▸</b><span class="rotulo-ticker">${itens.rotulo}</span>${itens.itens.length ? itens.itens.map(x => `<b>▸</b><span>${esc(x)}</span>`).join('') : '<span>nada lançado</span>'}</div>`;
    $('#fita').innerHTML = lote + lote;
    return;
  }
  if (emInicio()) {
    const ts = conjunto(tarefas, 'hoje').filter(t => !t.feita).slice(0, 6);
    const hs = deHoje().filter(v => !v.feita);
    const itens = [...ts.map(t => `${t.hora ? t.hora + ' ' : ''}${t.titulo}`), ...hs.map(v => v.titulo)];
    const lote = `<div class="lote"><b>▸</b><span class="rotulo-ticker">${itens.length ? 'próximas' : 'tudo feito'}</span>${itens.length ? itens.map(x => `<b>▸</b><span>${esc(x)}</span>`).join('') : '<span>nada pendente · dia livre</span>'}</div>`;
    $('#fita').innerHTML = lote + lote;
    return;
  }
  const ts = (emHabitos() ? deHoje() : visiveis()).filter(t => !t.feita).slice(0, 6);
  const rotulo = emHabitos() || estado.vista === 'hoje' ? (ts.length ? 'próximas' : 'tudo feito') : 'abertas';
  const itens = ts.length ? ts.map(t => `${t.hora ? t.hora + ' ' : ''}${t.titulo}`) : ['nada pendente · dia livre'];
  const lote = `<div class="lote"><b>▸</b><span class="rotulo-ticker">${rotulo}</span>${itens.map(x => `<b>▸</b><span>${esc(x)}</span>`).join('')}</div>`;
  $('#fita').innerHTML = lote + lote;
}
function atualizarStatus() {
  if (emRegistro()) {
    const pct = percentualRegistro(), n = 12;
    $('#segmentos').innerHTML = Array.from({ length: n }, (_, i) => `<i class="${i < Math.round(pct / 100 * n) ? 'on' : ''}"></i>`).join('');
    $('#andamento').textContent = `${pct}%`;
    return;
  }
  if (emInicio()) {
    const c = contagemInicio(), n = Math.min(Math.max(c.total, 1), 12);
    $('#segmentos').innerHTML = Array.from({ length: n }, (_, i) => `<i class="${c.total && i < Math.round(c.feitas / c.total * n) ? 'on' : ''}"></i>`).join('');
    $('#andamento').textContent = `${c.feitas}/${c.total}`;
    return;
  }
  const ts = emHabitos() ? deHoje() : visiveis(), total = ts.length, feitas = ts.filter(t => t.feita).length;
  const n = Math.min(Math.max(total, 1), 12);
  $('#segmentos').innerHTML = Array.from({ length: n }, (_, i) => `<i class="${total && i < Math.round(feitas / total * n) ? 'on' : ''}"></i>`).join('');
  $('#andamento').textContent = `${feitas}/${total}`;
}

/* ---------- ações da lista ---------- */
function proximoAberto(id) {
  const ts = visiveis(), i = ts.findIndex(t => t.id === id);
  return ts.slice(i + 1).find(t => !t.feita)?.id ?? ts.find(t => !t.feita && t.id !== id)?.id ?? null;
}

function alternar(id) {
  if (emRegistro()) return;
  if (emHabitos()) { alternarHabito(id); return; }
  const t = porId(id), li = $(`.tarefa[data-id="${id}"]`);
  if (!t || !li || li.dataset.ocupado) return;
  if (t.feita) { reabrir(id); return; }
  li.dataset.ocupado = '1';
  li.classList.add('fazendo');
  const r = $('.caixa', li).getBoundingClientRect();
  pixel.estourar(r.left + 8, r.top + 8);
  const desfazer = () => { t.feita = false; estado.sel = id; focoId = id; tudoFeito = false; ultimaSync = Date.now(); renderizar({ flip: true }); };
  setTimeout(() => {
    li.classList.remove('fazendo');
    li.classList.add('is-feita', 'glitch');
    embaralhar($('.titulo-tarefa', li), t.titulo, 260, true);
    setTimeout(() => li.classList.remove('glitch'), 320);
  }, REDUZ ? 0 : 140);
  setTimeout(() => {
    delete li.dataset.ocupado;
    t.feita = true;
    ultimaSync = Date.now();
    if (estado.sel === id) estado.sel = proximoAberto(id);
    if (focoId === id) focoId = estado.sel;
    renderizar({ flip: true });
    captura.aviso('✓', 'tarefa concluída', desfazer);
    const ts = visiveis();
    if (estado.vista === 'hoje' && ts.length && ts.every(x => x.feita)) zerarDia();
  }, REDUZ ? 0 : 540);
}

function reabrir(id) {
  if (emHabitos()) { alternarHabito(id); return; }
  const t = porId(id);
  if (!t) return;
  t.feita = false;
  estado.sel = id;
  focoId = id;
  tudoFeito = false;
  ultimaSync = Date.now();
  renderizar({ flip: true });
}

function zerarDia() {
  tudoFeito = true;
  atualizarCabeca();
  pixel.chuva();
}

function sairDe(el, aoSair) {
  if (!el || REDUZ) { aoSair(); return; }
  el.animate([{ transform: 'translateX(0)', opacity: 1 }, { transform: 'translateX(48px)', opacity: 0 }], { duration: 280, easing: SAIDA, fill: 'forwards' });
  setTimeout(aoSair, 280);
}

function adiar(id) {
  const t = porId(id), li = $(`.tarefa[data-id="${id}"]`);
  if (!t || !li || li.dataset.ocupado) return;
  li.dataset.ocupado = '1';
  const antes = { data: t.data, fixada: t.fixada };
  sairDe(li, () => {
    t.data = noDia(1);
    t.fixada = false;
    sincronizar(t);
    if (estado.sel === id) estado.sel = proximoAberto(id);
    if (focoId === id) focoId = estado.sel;
    ultimaSync = Date.now();
    renderizar({ flip: true });
    captura.aviso('→', 'adiada para amanhã', () => {
      Object.assign(t, antes);
      sincronizar(t);
      estado.sel = id;
      focoId = id;
      tudoFeito = false;
      ultimaSync = Date.now();
      renderizar({ flip: true });
    });
  });
}

function mover(id, destino) {
  const t = porId(id), li = $(`.tarefa[data-id="${id}"]`);
  if (!t || !li || li.dataset.ocupado) return;
  li.dataset.ocupado = '1';
  sairDe(li, () => {
    t.inbox = false;
    t.area = destino;
    if (estado.sel === id) estado.sel = proximoAberto(id);
    if (focoId === id) focoId = estado.sel;
    ultimaSync = Date.now();
    renderizar({ flip: true });
    captura.aviso('→', `movida para ${NOMES[destino]}`, () => { t.inbox = true; delete t.area; estado.sel = id; focoId = id; ultimaSync = Date.now(); renderizar({ flip: true }); });
    bump($(`[data-conta="area:${destino}"]`));
  });
}

function trocarModulo(m) {
  if (estado.modulo === m) return;
  estado.modulo = m;
  estado.dia = 0;
  if (m === 'habitos') derivHabitos();
  if (m === 'dinheiro') { estado.mes = 0; estado.conta = 'normal'; }
  const exemplos = EXEMPLOS[m] ?? EXEMPLOS.tarefas;
  listaExemplos.splice(0, listaExemplos.length, ...exemplos);
  tudoFeito = false;
  $$('#modulos .aba').forEach(b => b.classList.toggle('is-ativa', b.dataset.modulo === m));
  const app = document.querySelector('.app');
  app.classList.toggle('m-habitos', m === 'habitos');
  app.classList.toggle('m-agua', m === 'agua');
  app.classList.toggle('m-dinheiro', m === 'dinheiro');
  $('#trilho').hidden = m !== 'tarefas' || estado.vista !== 'hoje';
  $('#semana').hidden = m !== 'habitos' && m !== 'agua' && m !== 'inicio';
  $('#faixaAgua').hidden = m !== 'agua';
  $('#atalhosAgua').hidden = m !== 'agua';
  $('#barraDinheiro').hidden = m !== 'dinheiro';
  $('#resumo').hidden = m !== 'dinheiro';
  $('#subAbas').hidden = m !== 'dinheiro';
  $('#abas').hidden = m !== 'tarefas';
  $('#subabas').hidden = m !== 'tarefas' && m !== 'dinheiro';
  if (m === 'agua') montarAtalhosAgua();
  if (m === 'dinheiro') montarDinheiro();
  if (m === 'inicio') { estado.sel = null; focoId = null; }
  else {
    estado.sel = visiveis().find(t => !t.feita)?.id ?? null;
    focoId = estado.sel;
  }
  chaveFoco = '';
  ultimaSync = Date.now();
  posicionarBarra();
  renderizar({ entrada: true });
}

function irPara(v) {
  if (estado.modulo !== 'tarefas') trocarModulo('tarefas');
  if (estado.vista === v) return;
  estado.vista = v;
  tudoFeito = false;
  $$('.aba[data-vista]').forEach(b => b.classList.toggle('is-ativa', b.dataset.vista === v));
  posicionarBarra();
  estado.sel = conjunto(tarefas, v).find(t => !t.feita)?.id ?? null;
  focoId = estado.sel;
  chaveFoco = '';
  $('#trilho').hidden = v !== 'hoje';
  ultimaSync = Date.now();
  renderizar({ entrada: true });
}

/* ---------- captura rápida ---------- */
const listaExemplos = [];
const EXEMPLOS = {
  tarefas: ['anota "comprar café amanhã 9h"', 'anota "treino segunda 18h"', 'anota "ligar para o banco"'],
  habitos: ['anota "meditar 10 min"', 'anota "ler 20 páginas"', 'anota "esticar antes de dormir"'],
  agua: ['anota "500 ml depois do treino"', '500ml', 'anota "um copo"'],
  dinheiro: ['anota "mercado 120,50"', 'anota "salário +5000"', 'anota "800,00"'],
};
listaExemplos.splice(0, listaExemplos.length, ...EXEMPLOS.tarefas);
const captura = A.criarCaptura({
  exemplos: listaExemplos,
  aoSubmeter: Object.assign(bruto => {
    if (emAgua()) { capturarAgua(bruto); return; }
    if (emDinheiro()) { capturarDinheiro(bruto); return; }
    const titulo = bruto.replace(/^(?:anota|>)\s+/i, '').replace(/^["“”']+|["“”']+$/g, '').trim();
    if (!titulo) return;
    const h = { id: `h${++novoId}`, titulo, nota: '', area: null, freq: { tipo: 'diaria' }, checks: [] };
    habitos.push(h);
    ultimaSync = Date.now();
    derivHabitos();
    estado.sel = h.id;
    focoId = h.id;
    renderizar({ flip: true });
    const an = $('#analise');
    an.textContent = '✓ hábito diário';
    an.hidden = false;
    an.classList.add('ok');
    setTimeout(() => { an.hidden = true; an.classList.remove('ok'); }, 2200);
    $(`.tarefa[data-id="${h.id}"]`)?.classList.add('nova');
    captura.aviso('+', 'hábito criado · diária', () => { habitos.splice(habitos.indexOf(h), 1); derivHabitos(); if (estado.sel === h.id) estado.sel = null; renderizar({ flip: true }); });
  }, { ativo: () => emHabitos() || emRegistro() }),
  aoCapturar: t => {
    adotar(t);
    tarefas.unshift(t);
    ultimaSync = Date.now();
    const p = $('.prefixo').getBoundingClientRect();
    pixel.estourar(p.right, p.top + 23, 8, .7);
    renderizar({ flip: true });
    $(`.tarefa[data-id="${t.id}"]`)?.classList.add('nova');
    captura.aviso('+', `capturada · ${t.destino}${t.hora ? ' · ' + t.hora : ''}`, () => {
      tarefas.splice(tarefas.indexOf(t), 1);
      if (estado.sel === t.id) estado.sel = null;
      renderizar({ flip: true });
    });
    bump($(`[data-conta="${t.destino === 'hoje' ? 'hoje' : 'inbox'}"]`));
  },
});

/* ---------- paletas ---------- */
const ACENTOS = { carbono: '#FF5B1C', sinal: '#E4002B', navy: '#4D9FFF', mare: '#E4002B', terminal: '#B6FF6E', papel: '#FF5A1F' };
const PELES = ['carbono', 'sinal', 'navy', 'mare', 'terminal', 'papel'];
function trocarPele(p) {
  if (raiz.dataset.pele === p) return;
  const cortina = $('#cortina');
  cortina.style.setProperty('--c', ACENTOS[p]);
  cortina.classList.remove('fechar');
  cortina.classList.add('abrir');
  setTimeout(() => {
    raiz.dataset.pele = p;
    $$('.pele').forEach(b => b.classList.toggle('is-ativa', b.dataset.pele === p));
    cortina.classList.remove('abrir');
    void cortina.offsetWidth;
    cortina.classList.add('fechar');
  }, REDUZ ? 0 : 320);
}

/* ---------- eventos ---------- */
$('#grupos').addEventListener('click', e => {
  const botao = e.target.closest('[data-alternar], [data-mover]');
  if (botao) {
    if (botao.dataset.alternar) alternar(botao.dataset.alternar);
    else mover(botao.dataset.mover, botao.dataset.destino);
    return;
  }
  const li = e.target.closest('.tarefa');
  if (li) selecionar(li.dataset.id);
});

// Prévia: passar o mouse numa tarefa já a leva ao bloco de foco, sem trocar a seleção.
$('#grupos').addEventListener('mouseover', e => {
  if (estado.editando !== null) return;
  const li = e.target.closest('.tarefa');
  if (!li || li.dataset.id === focoId) return;
  clearTimeout(previaTimer);
  previaTimer = setTimeout(() => focar(li.dataset.id), 70);
});
$('#grupos').addEventListener('mouseleave', () => { clearTimeout(previaTimer); focar(estado.sel); });

$('#inicio').addEventListener('click', e => {
  const botao = e.target.closest('[data-alternar], [data-ml]');
  if (botao) {
    e.stopPropagation();
    if (botao.dataset.alternar) alternarHabito(botao.dataset.alternar);
    else lancarAgua(+botao.dataset.ml, '');
    return;
  }
  const painel = e.target.closest('.painel-mod');
  if (!painel) return;
  const item = e.target.closest('.painel-item[data-id]');
  if (item && painel.dataset.abrir === 'tarefas') {
    trocarModulo('tarefas');
    estado.sel = item.dataset.id;
    focoId = item.dataset.id;
    chaveFoco = '';
    renderizar();
    return;
  }
  trocarModulo(painel.dataset.abrir);
});

$('#focoCorpo').addEventListener('click', e => {
  if (emHabitos()) { cliqueFocoHabito(e); return; }
  if (emRegistro()) { cliqueFocoRegistro(e); return; }
  const b = e.target.closest('[data-concluir], [data-reabrir], [data-adiar], [data-quando], [data-onde], [data-repete], [data-fixar], [data-duplicar], [data-excluir]');
  if (b) {
    const id = b.dataset.concluir ?? b.dataset.reabrir ?? b.dataset.adiar ?? b.dataset.quando ?? b.dataset.onde ?? b.dataset.repete ?? b.dataset.fixar ?? b.dataset.duplicar ?? b.dataset.excluir;
    if (b.dataset.concluir) alternar(id);
    else if (b.dataset.reabrir) reabrir(id);
    else if (b.dataset.adiar) adiar(id);
    else if (b.dataset.quando !== undefined) {
      const t = porId(id);
      if (b.dataset.dias === '') mudarData(t, null);
      else if (b.dataset.dias === 'semhora') mudarData(t, noDia(0));
      else mudarData(t, noDia(+b.dataset.dias, temHora(t.data) ? [t.data.getHours(), t.data.getMinutes()] : null));
    }
    else if (b.dataset.onde !== undefined) mudarOnde(porId(id), b.dataset.destino);
    else if (b.dataset.repete !== undefined) mudarRepete(porId(id), b.dataset.valor);
    else if (b.dataset.fixar !== undefined) alternarFixar(porId(id));
    else if (b.dataset.duplicar !== undefined) duplicar(id);
    else if (b.dataset.excluir !== undefined) excluir(id);
    return;
  }
  const t = porId(focoId);
  if (!t || e.target.closest('a')) return;
  if (e.target.closest('.foco-titulo[data-renomear]')) renomear(t);
  else if (e.target.closest('.nota-caixa')) editarNota(t);
});

$('#focoCorpo').addEventListener('input', e => {
  if (e.target.id !== 'quandoEntrada') return;
  const leitura = $('#quandoLeitura'), t = porId(focoId);
  if (!e.target.value.trim()) { leitura.className = 'leitura'; leitura.textContent = rotuloVencimento(t); return; }
  const r = lerQuando(e.target.value);
  leitura.className = `leitura ${r ? 'ok' : 'erro'}`;
  leitura.textContent = r ? rotuloData(r) : 'não entendi';
});

$('#focoCorpo').addEventListener('keydown', e => {
  if (e.target.id !== 'quandoEntrada') return;
  e.stopPropagation();
  if (e.key === 'Escape') { e.target.value = ''; e.target.dispatchEvent(new Event('input', { bubbles: true })); e.target.blur(); }
  else if (e.key === 'Enter') {
    e.preventDefault();
    const r = lerQuando(e.target.value);
    if (r && porId(focoId)) mudarData(porId(focoId), r.data);
  }
});

$('#abas').addEventListener('click', e => { const b = e.target.closest('.aba'); if (b) irPara(b.dataset.vista); });
$('#modulos').addEventListener('click', e => { const b = e.target.closest('.aba'); if (b) trocarModulo(b.dataset.modulo); });
$('#subAbas').addEventListener('click', e => { const b = e.target.closest('.aba'); if (b) trocarSub(b.dataset.sub); });
$('#subAbas').addEventListener('mouseover', e => { const b = e.target.closest('.aba:not(.is-ativa)'); if (b) embaralhar($('.aba-t', b), $('.aba-t', b).dataset.txt ?? $('.aba-t', b).textContent, 220, true); });
$('#barraDinheiro').addEventListener('click', e => {
  const mes = e.target.closest('[data-mes]'), conta = e.target.closest('[data-conta-banco]');
  if (mes) trocarMes(+mes.dataset.mes);
  else if (conta) trocarConta(conta.dataset.contaBanco);
});
$('#atalhosAgua').addEventListener('click', e => { const b = e.target.closest('[data-ml]'); if (b) lancarAgua(+b.dataset.ml, ''); });
$('#faixaAgua').addEventListener('click', e => { if (e.target.closest('[data-meta-agua]')) editarMetaAgua(); });
$('#faixaAgua').addEventListener('keydown', e => { if (e.target.id === 'metaEntrada' && e.key === 'Enter') { e.preventDefault(); aplicarMetaAgua(e.target); } });
$('#faixaAgua').addEventListener('focusout', e => { if (e.target.id === 'metaEntrada') aplicarMetaAgua(e.target); });
$('#focoCorpo').addEventListener('keydown', e => {
  const id = e.target.dataset?.atalho;
  if (!id || e.key !== 'Enter') return;
  e.preventDefault();
  aplicarAtalhoRegistro(porId(id), e.target);
});
$('#focoCorpo').addEventListener('focusout', e => {
  const id = e.target.dataset?.atalho;
  if (id && !$('#focoCorpo').contains(e.relatedTarget)) aplicarAtalhoRegistro(porId(id), e.target);
});
$('#modulos').addEventListener('mouseover', e => { const b = e.target.closest('.aba:not(.is-ativa)'); if (b) embaralhar($('.aba-t', b), $('.aba-t', b).dataset.txt ?? $('.aba-t', b).textContent, 220, true); });
$('#semana').addEventListener('click', e => { if (emInicio()) return; const c = e.target.closest('[data-dia]'); if (c) (emAgua() ? escolherDiaAgua : escolherDia)(+c.dataset.dia); });
$('#focoCorpo').addEventListener('change', e => {
  const campo = e.target.closest('[data-hintervalo]');
  if (!campo) return;
  const n = Math.max(2, Math.min(999, +campo.value || 2));
  campo.value = n;
  mudarFrequencia(porId(campo.dataset.hintervalo).habito, { tipo: 'intervalo', n });
});
$('#abas').addEventListener('mouseover', e => { const b = e.target.closest('.aba:not(.is-ativa)'); if (b) embaralhar($('.aba-t', b), $('.aba-t', b).dataset.txt ?? $('.aba-t', b).textContent, 220, true); });
$$('.pele').forEach(b => b.addEventListener('click', () => trocarPele(b.dataset.pele)));
$('#btnRepetir').addEventListener('click', () => location.reload());

$('#pontos').addEventListener('click', e => {
  const p = e.target.closest('.ponto');
  if (!p) return;
  selecionar(p.dataset.id);
  $(`.tarefa[data-id="${p.dataset.id}"]`)?.scrollIntoView({ block: 'center', behavior: REDUZ ? 'auto' : 'smooth' });
});
$('#pontos').addEventListener('mouseover', e => {
  const p = e.target.closest('.ponto');
  $$('.tarefa.eco').forEach(x => x.classList.remove('eco'));
  if (p) $(`.tarefa[data-id="${p.dataset.id}"]`)?.classList.add('eco');
});
$('#pontos').addEventListener('mouseleave', () => $$('.tarefa.eco').forEach(x => x.classList.remove('eco')));

/* ---------- atalho g: espera por uma letra de módulo ---------- */
const MODULO_DA_TECLA = { i: 'inicio', t: 'tarefas', h: 'habitos', a: 'agua', d: 'dinheiro' };
let esperando = false, esperaTimer = 0;
function cancelarEspera() {
  esperando = false;
  clearTimeout(esperaTimer);
  $('#aguardando').hidden = true;
}
function iniciarEspera() {
  esperando = true;
  clearTimeout(esperaTimer);
  esperaTimer = setTimeout(cancelarEspera, 1500);
  $('#aguardando').hidden = false;
}

addEventListener('keydown', e => {
  if (e.target instanceof Element && e.target.closest('input, textarea')) return;
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (esperando) {
    const destino = MODULO_DA_TECLA[e.key.toLowerCase()];
    cancelarEspera();
    if (destino) trocarModulo(destino);
    return;
  }
  if (e.key === 'g' || e.key === 'G') { iniciarEspera(); return; }
  const t = porId(estado.sel), naFicha = !!t && focoId === estado.sel && visiveis().includes(t);
  if (naFicha && emRegistro()) {
    const k = e.key.toLowerCase();
    if (k === 'e') { e.preventDefault(); editarNotaRegistro(t); return; }
    if (k === 't' && !emMeta(t)) { e.preventDefault(); renomearRegistro(t); return; }
    if (k === 'd') { e.preventDefault(); $(`#focoCorpo [data-atalho="${t.id}"]`)?.focus(); return; }
    if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); excluirRegistro(t); return; }
  }
  if (emHabitos() && naFicha) {
    const h = t.habito, k = e.key.toLowerCase();
    if (k === 'e') { e.preventDefault(); editarNotaHabito(t); return; }
    if (k === 't') { e.preventDefault(); renomearHabito(t); return; }
    if (k === 'd') { e.preventDefault(); $(`#focoCorpo [data-hfreq="${h.id}"]`)?.focus(); return; }
    if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); excluirHabito(h.id); return; }
  }
  if (e.key === 'n' || e.key === 'N') { e.preventDefault(); captura.entrada.focus(); }
  else if (!emInicio() && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
    e.preventDefault();
    const lis = $$('.tarefa'), i = lis.findIndex(l => l.dataset.id === estado.sel);
    const prox = lis[Math.max(0, Math.min(lis.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))];
    if (prox) { selecionar(prox.dataset.id); prox.scrollIntoView({ block: 'nearest', behavior: REDUZ ? 'auto' : 'smooth' }); }
  } else if (e.key === 'Enter' && estado.sel && !emRegistro()) alternar(estado.sel);
  else if (naFicha && !emHabitos() && (e.key === 'e' || e.key === 'E')) { e.preventDefault(); editarNota(t); }
  else if (naFicha && !emHabitos() && (e.key === 'd' || e.key === 'D')) { e.preventDefault(); $('#quandoEntrada')?.focus(); }
  else if (naFicha && !emHabitos() && (e.key === 't' || e.key === 'T')) { e.preventDefault(); renomear(t); }
  else if (naFicha && !emHabitos() && (e.key === 'p' || e.key === 'P')) alternarFixar(t);
  else if (naFicha && !emHabitos() && (e.key === 'Backspace' || e.key === 'Delete')) { e.preventDefault(); excluir(t.id); }
  else if (/^[1-6]$/.test(e.key)) trocarPele(PELES[+e.key - 1]);
});

document.addEventListener('animationend', e => {
  if (e.pseudoElement || (e.animationName !== 'entrar' && e.animationName !== 'cortina')) return;
  e.target.removeAttribute?.('data-anim');
});

addEventListener('resize', () => posicionarBarra());

/* ---------- abertura ---------- */
function abrirTela() {
  montarRelogio();
  montarMarcas();
  setInterval(tique, 1000);
  renderizar({ entrada: true });
  document.fonts?.ready.then(posicionarBarra);
  posicionarBarra();

  const conta = $('#bootConta'), barra = $('#bootBarra'), t0 = performance.now(), dur = REDUZ ? 0 : 720;
  const passo = agora => {
    const p = dur ? Math.min(1, (agora - t0) / dur) : 1, e = 1 - Math.pow(1 - p, 3);
    conta.textContent = dois(Math.round(e * 100));
    barra.style.transform = `scaleX(${e})`;
    if (p < 1) requestAnimationFrame(passo); else revelar();
  };
  requestAnimationFrame(passo);
}

function revelar() {
  raiz.classList.add('pronto');
  raiz.dataset.pronto = '1';
  $('#boot').classList.add('saindo');
  setTimeout(() => { $('#boot').hidden = true; }, REDUZ ? 0 : 650);
  captura.iniciarExemplos(REDUZ ? 0 : 1500);
  // Os dígitos começam em zero e rolam até a hora atual, como um odômetro.
  tique();
}

abrirTela();
