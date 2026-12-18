'use strict';

/* Anota · Rodada 6 · Console com ficha de foco.
   O Console da rodada 5 sem o console.log: o painel direito inteiro é o foco.
   Passar o mouse numa tarefa continua sendo só prévia. Clique ou ↑ ↓ fixam a tarefa e abrem a ficha:
   título e nota editáveis, quando, onde, repete e fixar no hoje.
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
const estado = { vista: 'hoje', sel: 't3', editando: null };
const porId = id => tarefas.find(t => t.id === id);
const visiveis = () => conjunto(tarefas, estado.vista);
const abertosDe = v => abertos(tarefas, v);
let tudoFeito = false, ultimaSync = Date.now(), focoId = 't3', chaveFoco = '', previaTimer = 0, salvoTimer = 0, novoId = 100;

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
  const antes = op.flip ? A.fotografar('.tarefa') : null;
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
  const [nome, linha] = infoVista(tarefas, estado.vista);
  const alvo = tudoFeito && estado.vista === 'hoje' ? 'tudo feito.' : nome;
  const el = $('#tituloTexto');
  if (el.textContent !== alvo || el.dataset.txt !== alvo) embaralhar(el, alvo, 420);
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
  const ativa = $('.aba.is-ativa'), barra = $('#abaBarra');
  if (!ativa) return;
  const nav = $('#abas').getBoundingClientRect(), r = ativa.getBoundingClientRect();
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
  corpo.innerHTML = t === null ? VAZIO : ficha ? fichaHTML(t) : previaHTML(t);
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
  if (editandoAgora()) return;
  const t = porId(focoId), visivel = !!t && visiveis().includes(t);
  const ficha = visivel && t.id === estado.sel;
  const chave = visivel ? [t.id, t.feita, estado.vista, ficha, t.titulo, t.nota, +t.data, t.fixada, t.repete, t.area, t.projeto, t.inbox].join('|') : '';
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

/* ---------- letreiro e status ---------- */
function atualizarTicker() {
  const ts = visiveis().filter(t => !t.feita).slice(0, 6);
  const rotulo = estado.vista !== 'hoje' ? 'abertas' : ts.length ? 'próximas' : 'tudo feito';
  const itens = ts.length ? ts.map(t => `${t.hora ? t.hora + ' ' : ''}${t.titulo}`) : ['nada pendente · dia livre'];
  const lote = `<div class="lote"><b>▸</b><span class="rotulo-ticker">${rotulo}</span>${itens.map(x => `<b>▸</b><span>${esc(x)}</span>`).join('')}</div>`;
  $('#fita').innerHTML = lote + lote;
}
function atualizarStatus() {
  const ts = visiveis(), total = ts.length, feitas = ts.filter(t => t.feita).length;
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

function irPara(v) {
  if (estado.vista === v) return;
  estado.vista = v;
  tudoFeito = false;
  $$('.aba').forEach(b => b.classList.toggle('is-ativa', b.dataset.vista === v));
  posicionarBarra();
  estado.sel = conjunto(tarefas, v).find(t => !t.feita)?.id ?? null;
  focoId = estado.sel;
  chaveFoco = '';
  $('#trilho').hidden = v !== 'hoje';
  ultimaSync = Date.now();
  renderizar({ entrada: true });
}

/* ---------- captura rápida ---------- */
const captura = A.criarCaptura({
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

$('#focoCorpo').addEventListener('click', e => {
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

addEventListener('keydown', e => {
  if (e.target instanceof Element && e.target.closest('input, textarea')) return;
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const t = porId(estado.sel), naFicha = !!t && focoId === estado.sel && visiveis().includes(t);
  if (e.key === 'n' || e.key === 'N') { e.preventDefault(); captura.entrada.focus(); }
  else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    const lis = $$('.tarefa'), i = lis.findIndex(l => l.dataset.id === estado.sel);
    const prox = lis[Math.max(0, Math.min(lis.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))];
    if (prox) { selecionar(prox.dataset.id); prox.scrollIntoView({ block: 'nearest', behavior: REDUZ ? 'auto' : 'smooth' }); }
  } else if (e.key === 'Enter' && estado.sel) alternar(estado.sel);
  else if (naFicha && (e.key === 'e' || e.key === 'E')) { e.preventDefault(); editarNota(t); }
  else if (naFicha && (e.key === 'd' || e.key === 'D')) { e.preventDefault(); $('#quandoEntrada')?.focus(); }
  else if (naFicha && (e.key === 't' || e.key === 'T')) { e.preventDefault(); renomear(t); }
  else if (naFicha && (e.key === 'p' || e.key === 'P')) alternarFixar(t);
  else if (naFicha && (e.key === 'Backspace' || e.key === 'Delete')) { e.preventDefault(); excluir(t.id); }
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
