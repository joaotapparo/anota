'use strict';

/* Anota · Console com palco de foco.
   O Console inteiro (abas, linha de comando, trilho do dia, console.log) com duas peças do Palco:
   o painel de registro virou um bloco de foco em tipo grande, e o relógio tem dígitos que rolam.
   O que é comum aos mockups vive em ../comum/nucleo.js. */

const A = window.Anota;
const { REDUZ, CURVA, SAIDA, $, $$, esc, dois, hhmmss, hhmm, cor, saudacao, dataCurta, AREAS, NOMES, embaralhar, digitar, conjunto, abertos, grupos, infoVista, vencimento } = A;
const raiz = document.documentElement;

const tarefas = A.dados();
const estado = { vista: 'hoje', sel: 't3' };
const porId = id => tarefas.find(t => t.id === id);
const visiveis = () => conjunto(tarefas, estado.vista);
const abertosDe = v => abertos(tarefas, v);
let tudoFeito = false, ultimaSync = Date.now(), logN = 0, focoId = 't3', chaveFoco = '', previaTimer = 0;

const pixel = A.criarPixels($('#pixels'));

/* ---------- console.log ---------- */
const SINAIS = { nova: '+', ok: '✓', voltar: '←', mover: '→', adiar: '→', info: '·', perigo: '×' };
function registrar(tipo, texto, desfazer) {
  const li = document.createElement('li');
  li.className = `linha-log ${tipo}`;
  li.innerHTML = `<b class="num-log">${dois(++logN)}</b><time>${hhmmss()}</time><span class="sinal-log">${SINAIS[tipo] ?? '·'}</span><span class="texto-log"></span>${desfazer ? '<button class="desfazer">desfazer</button>' : ''}`;
  const saida = $('#log');
  saida.appendChild(li);
  saida.scrollTop = saida.scrollHeight;
  digitar($('.texto-log', li), texto, 9);
  if (desfazer) $('.desfazer', li).addEventListener('click', () => { desfazer(); $('.desfazer', li)?.remove(); });
}

/* ---------- render da lista ---------- */
function linhaHTML(t, i, entrada) {
  const v = estado.vista, f = [];
  if (t.atraso) f.push(`<span class="ficha atraso">${esc(t.atraso)}</span>`);
  if (t.hora) f.push(`<span class="dim">${t.hora}</span>`);
  if (t.repete) f.push(`<span class="ficha" title="Repete"><svg><use href="#i-repete"/></svg></span>`);
  if (t.pin && v !== 'hoje') f.push(`<span class="ficha">hoje</span>`);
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
  if (op.entrada && !REDUZ) $$('.pontos-linha').forEach(p => {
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

/* ---------- bloco de foco (a peça que vem do Palco) ---------- */
function focoHTML(t) {
  if (!t) return `<p class="foco-olho">foco</p><h2 class="foco-titulo">Nada em foco.</h2><p class="foco-nota">Clique numa tarefa da lista ou use ↑ ↓. Só de passar o mouse, a tarefa já aparece aqui.</p>`;
  const i = visiveis().findIndex(x => x.id === t.id) + 1;
  const olho = [t.area && NOMES[t.area], vencimento(t), t.repete && 'repete', t.projeto && 'Metas 2026'].filter(Boolean);
  const acoes = t.feita
    ? `<button class="btn" data-reabrir="${t.id}"><svg><use href="#i-voltar"/></svg>reabrir</button>`
    : `<button class="btn principal" data-concluir="${t.id}"><svg><use href="#i-check"/></svg>concluir</button>${t.inbox ? '' : `<button class="btn" data-adiar="${t.id}">adiar → amanhã</button>`}`;
  return `<b class="marcao">${i ? dois(i) : '--'}</b>
    <p class="foco-olho">${esc(olho.join(' · '))}</p>
    <i class="foco-linha"></i>
    <h2 class="foco-titulo">${esc(t.titulo)}</h2>
    ${t.nota ? `<p class="foco-nota">${esc(t.nota)}</p>` : ''}
    <div class="foco-acoes">${acoes}</div>`;
}

function atualizarFoco(forcar = false) {
  const t = porId(focoId), visivel = !!t && visiveis().includes(t);
  const chave = visivel ? `${t.id}|${t.feita}|${estado.vista}` : '';
  if (!forcar && chave === chaveFoco) return;
  chaveFoco = chave;
  const corpo = $('#focoCorpo');
  $('#focoId').textContent = visivel ? t.id : '--';
  const entrar = () => {
    corpo.innerHTML = focoHTML(visivel ? t : null);
    if (REDUZ) return;
    const olho = $('.foco-olho', corpo);
    $('.marcao', corpo)?.animate([{ transform: 'translateY(70px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 700, easing: CURVA });
    $('.foco-linha', corpo)?.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 520, easing: CURVA });
    $('.foco-titulo', corpo)?.animate([{ transform: 'translateY(22px)', opacity: 0, filter: 'blur(8px)' }, { transform: 'none', opacity: 1, filter: 'blur(0px)' }], { duration: 460, easing: CURVA });
    $$('.foco-nota, .foco-acoes', corpo).forEach((el, j) => el.animate([{ transform: 'translateY(12px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: CURVA, delay: 100 + j * 60 }));
    if (olho) embaralhar(olho, olho.textContent, 380, true);
  };
  if (REDUZ || !corpo.children.length) { entrar(); return; }
  // A troca depende de um temporizador, não do fim da animação: numa aba em segundo plano ela não avança.
  const saida = corpo.animate([{ opacity: 1, transform: 'none', filter: 'blur(0px)' }, { opacity: 0, transform: 'translateY(-14px)', filter: 'blur(6px)' }], { duration: 160, easing: 'ease-in', fill: 'forwards' });
  setTimeout(() => { saida.cancel(); entrar(); }, 160);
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
  focar(id);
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

/* ---------- ações ---------- */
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
  const desfazer = () => { t.feita = false; estado.sel = id; focoId = id; tudoFeito = false; ultimaSync = Date.now(); renderizar({ flip: true }); registrar('voltar', `tarefa/reabrir [${id}]`); };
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
    registrar('ok', `tarefa/concluir [${id}] ${t.titulo}`, desfazer);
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
  registrar('voltar', `tarefa/reabrir [${id}]`);
}

function zerarDia() {
  tudoFeito = true;
  atualizarCabeca();
  pixel.chuva();
  registrar('info', 'fim do dia · nada pendente');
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
  const antes = { hora: t.hora, pin: t.pin, atraso: t.atraso, quando: t.quando };
  const desfazer = () => { Object.assign(t, antes); estado.sel = id; focoId = id; tudoFeito = false; ultimaSync = Date.now(); renderizar({ flip: true }); registrar('voltar', `tarefa/restaurar [${id}]`); };
  sairDe(li, () => {
    Object.assign(t, { hora: null, pin: false, atraso: null, quando: 'amanhã' });
    if (estado.sel === id) estado.sel = proximoAberto(id);
    if (focoId === id) focoId = estado.sel;
    ultimaSync = Date.now();
    renderizar({ flip: true });
    registrar('adiar', `tarefa/adiar [${id}] → amanhã`, desfazer);
    captura.aviso('→', 'adiada para amanhã', desfazer);
  });
}

function mover(id, destino) {
  const t = porId(id), li = $(`.tarefa[data-id="${id}"]`);
  if (!t || !li || li.dataset.ocupado) return;
  li.dataset.ocupado = '1';
  const desfazer = () => { t.inbox = true; delete t.area; estado.sel = id; focoId = id; ultimaSync = Date.now(); renderizar({ flip: true }); registrar('voltar', `tarefa/devolver [${id}] → inbox`); };
  sairDe(li, () => {
    t.inbox = false;
    t.area = destino;
    if (estado.sel === id) estado.sel = proximoAberto(id);
    if (focoId === id) focoId = estado.sel;
    ultimaSync = Date.now();
    renderizar({ flip: true });
    registrar('mover', `tarefa/mover [${id}] → ${NOMES[destino]}`, desfazer);
    captura.aviso('→', `movida para ${NOMES[destino]}`, desfazer);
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
  registrar('info', `navegar/${v.replace(':', '/')}`);
}

/* ---------- captura rápida ---------- */
const captura = A.criarCaptura({
  aoCapturar: t => {
    tarefas.unshift(t);
    ultimaSync = Date.now();
    const p = $('.prefixo').getBoundingClientRect();
    pixel.estourar(p.right, p.top + 23, 8, .7);
    renderizar({ flip: true });
    $(`.tarefa[data-id="${t.id}"]`)?.classList.add('nova');
    registrar('nova', `tarefa/nova [${t.id}] "${t.titulo}" → ${t.destino}${t.hora ? ' · ' + t.hora : ''}`, () => {
      tarefas.splice(tarefas.indexOf(t), 1);
      if (estado.sel === t.id) estado.sel = null;
      renderizar({ flip: true });
      registrar('voltar', `tarefa/remover [${t.id}]`);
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
    registrar('info', `tema/${p}`);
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
  const li = e.target.closest('.tarefa');
  if (!li || li.dataset.id === focoId) return;
  clearTimeout(previaTimer);
  previaTimer = setTimeout(() => focar(li.dataset.id), 70);
});
$('#grupos').addEventListener('mouseleave', () => { clearTimeout(previaTimer); focar(estado.sel); });

$('#focoCorpo').addEventListener('click', e => {
  const b = e.target.closest('[data-concluir], [data-reabrir], [data-adiar]');
  if (!b) return;
  if (b.dataset.concluir) alternar(b.dataset.concluir);
  else if (b.dataset.reabrir) reabrir(b.dataset.reabrir);
  else adiar(b.dataset.adiar);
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
  if (e.target === captura.entrada) return;
  if (e.key === 'n' || e.key === 'N') { e.preventDefault(); captura.entrada.focus(); }
  else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    const lis = $$('.tarefa'), i = lis.findIndex(l => l.dataset.id === estado.sel);
    const prox = lis[Math.max(0, Math.min(lis.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))];
    if (prox) { selecionar(prox.dataset.id); prox.scrollIntoView({ block: 'nearest', behavior: REDUZ ? 'auto' : 'smooth' }); }
  } else if (e.key === 'Enter' && estado.sel) alternar(estado.sel);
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
  const passo = REDUZ ? 0 : 1;
  setTimeout(() => registrar('info', 'boot anota v0.2 · console'), 260 * passo);
  setTimeout(() => registrar('info', `sync ok · ${tarefas.length} registros`), 560 * passo);
  setTimeout(() => registrar('info', '↑ ↓ navegam · enter conclui · n captura'), 860 * passo);
  captura.iniciarExemplos(1500 * passo);
  // Os dígitos começam em zero e rolam até a hora atual, como um odômetro.
  tique();
}

abrirTela();
