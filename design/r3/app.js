'use strict';

/* Anota · Palco — a tarefa em foco ocupa metade da tela; a lista fica ao lado. */

const A = window.Anota;
const { REDUZ, CURVA, SAIDA, $, $$, esc, dois, hhmmss, saudacao, dataCurta, AREAS, NOMES, embaralhar, digitar, conjunto, abertos, grupos, infoVista, vencimento, VISTAS } = A;
const raiz = document.documentElement;
const porId = id => tarefas.find(t => t.id === id);

const tarefas = A.dados();
const estado = { vista: 'hoje', sel: 't3' };
const visiveis = () => conjunto(tarefas, estado.vista);
let focoId = 't3', chaveFoco = '', previaTimer = 0, tudoFeito = false;

const pixel = A.criarPixels($('#pixels'));

/* ---------- render da lista ---------- */
function linhaHTML(t, i, entrada) {
  const v = estado.vista, f = [];
  if (t.atraso) f.push(`<span class="ficha atraso">${esc(t.atraso)}</span>`);
  if (t.hora) f.push(`<span class="dim">${t.hora}</span>`);
  if (t.repete) f.push(`<span class="ficha" title="Repete"><svg><use href="#i-repete"/></svg></span>`);
  if (t.pin && v !== 'hoje') f.push(`<span class="ficha">hoje</span>`);
  if (t.quando) f.push(`<span class="ficha">${esc(t.quando)}</span>`);
  if (t.projeto && v !== 'projeto:metas') f.push(`<span class="ficha">metas</span>`);
  if (t.area) f.push(`<span class="ficha">${AREAS[t.area]}</span>`);
  else f.push(`<span class="dim">sem área</span>`);
  if (t.nota) f.push(`<span class="ficha" title="Tem nota"><svg><use href="#i-nota"/></svg></span>`);
  return `<li class="tarefa${t.feita ? ' is-feita' : ''}${t.id === estado.sel ? ' is-sel' : ''}" data-id="${t.id}"${entrada ? ' data-anim' : ''} style="--i:${i + 4};--dy:8px">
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
      <h2 class="grupo-topo"${op.entrada ? ' data-anim' : ''} style="--i:${i + 4};--dy:4px">${nome}<b>${dois(ts.length)}</b></h2>
      <ul class="lista">${ts.map(t => linhaHTML(t, i++, op.entrada)).join('')}</ul>
    </section>`).join('')
    : `<p class="lista-vazia">nada por aqui · tudo em ordem</p>`;
  if (antes) A.flip(antes, '.tarefa');
  atualizar();
}

function atualizar() {
  atualizarContagens();
  atualizarCabeca();
  atualizarLeitura();
  atualizarFoco();
  atualizarLetreiro();
  posicionarAba();
}

/* ---------- cabeças ---------- */
function atualizarCabeca() {
  const [nome, linha] = infoVista(tarefas, estado.vista);
  const alvo = tudoFeito && estado.vista === 'hoje' ? 'tudo feito' : nome;
  const el = $('#titulo');
  if (el.textContent !== alvo || el.dataset.txt !== alvo) embaralhar(el, alvo, 380);
  const so = $('#subtitulo');
  if (so.dataset.txt !== linha) digitar(so, linha, 8);
}

function atualizarLeitura() {
  const ts = visiveis(), fe = ts.filter(t => t.feita).length, ab = ts.length - fe;
  const linha = estado.vista === 'hoje'
    ? `${saudacao()} · ${dataCurta()} · ${dois(ab)} abertas · concluídas`
    : `${nomeVista()} · ${dois(ab)} abertas · concluídas`;
  const el = $('#leitura');
  $('#andamento').textContent = `${fe}/${ts.length}`;
  if (el.dataset.txt !== linha) embaralhar(el, linha, 420, true);
}
const nomeVista = () => infoVista(tarefas, estado.vista)[0];

function atualizarContagens() {
  $$('[data-conta]').forEach(b => {
    const txt = dois(abertos(tarefas, b.dataset.conta));
    if (b.textContent === txt) return;
    const mudou = b.dataset.pronto === '1';
    b.textContent = txt;
    b.dataset.pronto = '1';
    if (mudou) {
      b.animate([{ transform: 'translateY(-4px) scale(1.6)', color: getComputedStyle(raiz).getPropertyValue('--acento') }, { transform: 'translateY(-4px) scale(1)' }], { duration: 450, easing: CURVA });
    }
  });
}

function posicionarBarra() {
  const ativa = $('.ligacao.is-ativa'), barra = $('#ligacaoBarra');
  if (!ativa) return;
  const nav = $('#abas').getBoundingClientRect(), r = ativa.getBoundingClientRect();
  barra.style.left = r.left - nav.left + 'px';
  barra.style.width = r.width + 'px';
  barra.style.top = r.top - nav.top + r.height + 3 + 'px';
}
function posicionarAba() {
  $('#fitaAba').textContent = dois(VISTAS.indexOf(estado.vista));
  $('#fitaAba').style.top = 150 + VISTAS.indexOf(estado.vista) * 54 + 'px';
}

function atualizarLetreiro() {
  const ts = visiveis().filter(t => !t.feita).slice(0, 6);
  const rotulo = estado.vista !== 'hoje' ? 'abertas' : ts.length ? 'próximas' : 'tudo feito';
  const itens = ts.length ? ts.map(t => `${t.hora ? t.hora + ' ' : ''}${t.titulo}`) : ['nada pendente · dia livre'];
  const lote = `<div class="lote"><b>■</b><span class="rotulo-fita">${rotulo}</span>${itens.map(x => `<b>■</b><span>${esc(x)}</span>`).join('')}</div>`;
  $('#fita').className = 'fita-rolante';
  $('#fita').innerHTML = lote + lote;
}

/* ---------- relógio de dígitos que rolam ---------- */
function montarRelogio() {
  const pilha = `<span class="pilha">${'01234567890'.split('').map(d => `<span>${d}</span>`).join('')}</span>`;
  const grupo = n => Array.from({ length: n }, () => `<span class="digito">${pilha}</span>`).join('');
  $('#relogio').innerHTML = `<span class="par">${grupo(2)}</span><span class="dois">:</span><span class="par">${grupo(2)}</span><span class="dois pequeno">:</span><span class="par p">${grupo(2)}</span>`;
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
function tique() {
  const d = new Date(), h = d.getHours(), m = d.getMinutes(), s = d.getSeconds();
  $$('#relogio .digito').forEach((el, i) => rolar(el, [h / 10 | 0, h % 10, m / 10 | 0, m % 10, s / 10 | 0, s % 10][i]));
  $('#relogio').dataset.hora = hhmmss(d);
  $('#diaBarra').style.width = ((h * 3600 + m * 60 + s) / 86400 * 100).toFixed(3) + '%';
}

/* ---------- foco ---------- */
function focoHTML(t) {
  if (!t) return `<p class="foco-olho">foco</p><h2 class="foco-titulo">Nada em foco.</h2><p class="foco-nota">Passe o mouse ou clique em uma tarefa da lista para ela subir ao palco.</p>`;
  const i = visiveis().findIndex(x => x.id === t.id) + 1;
  const fichas = [t.area && NOMES[t.area], vencimento(t), t.repete && 'repete', t.projeto && 'Metas 2026'].filter(Boolean);
  const acoes = t.feita
    ? `<div class="foco-acoes"><button class="btn" data-reabrir="${t.id}">reabrir</button></div>`
    : `<div class="foco-acoes"><button class="btn principal" data-concluir="${t.id}">concluir</button>${t.inbox ? '' : `<button class="btn" data-adiar="${t.id}">adiar → amanhã</button>`}</div>`;
  const triagem = t.inbox && !t.feita ? `<div class="triagem">${Object.keys(AREAS).map(a => `<button class="btn" data-mover="${t.id}" data-destino="${a}">→ ${NOMES[a]}</button>`).join('')}</div>` : '';
  return `<b class="marcao">${i ? dois(i) : '--'}</b>
    <p class="foco-olho">${esc(['foco', ...fichas].join(' · '))}</p>
    <h2 class="foco-titulo">${esc(t.titulo)}</h2>
    ${t.nota ? `<p class="foco-nota">${esc(t.nota)}</p>` : ''}
    ${acoes}${triagem}`;
}

function atualizarFoco(forcar = false) {
  const t = porId(focoId), visivel = !!t && visiveis().includes(t);
  const chave = visivel ? `${t.id}|${t.feita}|${estado.vista}` : '';
  if (!forcar && chave === chaveFoco) return;
  chaveFoco = chave;
  const corpo = $('#focoCorpo');
  const entrar = () => {
    corpo.innerHTML = focoHTML(visivel ? t : null);
    if (REDUZ) return;
    const olho = $('.foco-olho', corpo);
    $('.marcao', corpo)?.animate([{ transform: 'translateY(90px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 760, easing: CURVA });
    $('.foco-titulo', corpo)?.animate([{ transform: 'translateY(28px)', opacity: 0, filter: 'blur(8px)' }, { transform: 'none', opacity: 1, filter: 'blur(0px)' }], { duration: 480, easing: CURVA });
    $$('.foco-nota, .foco-acoes, .triagem', corpo).forEach((el, j) => el.animate([{ transform: 'translateY(14px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: CURVA, delay: 100 + j * 60 }));
    if (olho) embaralhar(olho, olho.textContent, 380, true);
    $('#conector').animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 620, easing: CURVA, fill: 'forwards' });
  };
  if (REDUZ || !corpo.children.length) { entrar(); return; }
  const saida = corpo.animate([{ opacity: 1, transform: 'none', filter: 'blur(0px)' }, { opacity: 0, transform: 'translateY(-16px)', filter: 'blur(6px)' }], { duration: 170, easing: 'ease-in', fill: 'forwards' });
  // A troca depende de um temporizador, não do fim da animação: numa aba em segundo plano ela não avança.
  setTimeout(() => { saida.cancel(); entrar(); }, 170);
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
    atualizarLeitura();
  }
  focar(id);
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
  const desfazer = () => { t.feita = false; estado.sel = id; focoId = id; tudoFeito = false; renderizar({ flip: true }); atualizarFoco(true); };
  setTimeout(() => {
    li.classList.remove('fazendo');
    li.classList.add('is-feita', 'glitch');
    $('.titulo-tarefa', li).animate([{ opacity: 1, filter: 'blur(0)' }, { opacity: .3, filter: 'blur(4px)' }, { opacity: 1, filter: 'blur(0)' }], { duration: 300 });
    setTimeout(() => li.classList.remove('glitch'), 320);
  }, REDUZ ? 0 : 140);
  setTimeout(() => {
    delete li.dataset.ocupado;
    t.feita = true;
    if (estado.sel === id) estado.sel = proximoAberto(id);
    focoId = estado.sel;
    renderizar({ flip: true });
    captura.aviso('✓', 'tarefa concluída', desfazer);
    const ts = visiveis();
    if (estado.vista === 'hoje' && ts.length && ts.every(x => x.feita)) { tudoFeito = true; pixel.chuva(); atualizarCabeca(); }
  }, REDUZ ? 0 : 540);
}

function reabrir(id) {
  const t = porId(id);
  if (!t) return;
  t.feita = false;
  estado.sel = id;
  focoId = id;
  tudoFeito = false;
  renderizar({ flip: true });
  atualizarFoco(true);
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
  const desfazer = () => { Object.assign(t, antes); estado.sel = id; focoId = id; tudoFeito = false; renderizar({ flip: true }); atualizarFoco(true); };
  sairDe(li, () => {
    Object.assign(t, { hora: null, pin: false, atraso: null, quando: 'amanhã' });
    if (estado.sel === id) estado.sel = proximoAberto(id);
    focoId = estado.sel;
    renderizar({ flip: true });
    captura.aviso('→', 'adiada para amanhã', desfazer);
  });
}

function mover(id, destino) {
  const t = porId(id), li = $(`.tarefa[data-id="${id}"]`);
  if (!t || !li || li.dataset.ocupado) return;
  li.dataset.ocupado = '1';
  const desfazer = () => { t.inbox = true; delete t.area; estado.sel = id; focoId = id; renderizar({ flip: true }); atualizarFoco(true); };
  sairDe(li, () => {
    t.inbox = false;
    t.area = destino;
    if (estado.sel === id) estado.sel = proximoAberto(id);
    focoId = estado.sel;
    renderizar({ flip: true });
    atualizarFoco(true);
    captura.aviso('→', `movida para ${NOMES[destino]}`, desfazer);
  });
}

function irPara(v) {
  if (estado.vista === v) return;
  estado.vista = v;
  tudoFeito = false;
  $$('.ligacao').forEach(b => b.classList.toggle('is-ativa', b.dataset.vista === v));
  posicionarBarra();
  estado.sel = conjunto(tarefas, v).find(t => !t.feita)?.id ?? null;
  focoId = estado.sel;
  chaveFoco = '';
  renderizar({ entrada: true });
}

/* ---------- captura rápida ---------- */
const captura = A.criarCaptura({
  aoCapturar: t => {
    tarefas.unshift(t);
    const p = $('.prefixo').getBoundingClientRect();
    pixel.estourar(p.right, p.top + 24, 8, .7);
    renderizar({ flip: true });
    $(`.tarefa[data-id="${t.id}"]`)?.classList.add('nova');
  },
});

/* ---------- inverter ---------- */
function inverter(origem) {
  const r = (origem ?? $('#inverter')).getBoundingClientRect();
  raiz.style.setProperty('--vx', r.left + r.width / 2 + 'px');
  raiz.style.setProperty('--vy', r.top + r.height / 2 + 'px');
  const aplicar = () => { raiz.dataset.modo = raiz.dataset.modo === 'escuro' ? 'claro' : 'escuro'; posicionarBarra(); };
  try {
    if (document.startViewTransition && !REDUZ) {
      // Com a aba em segundo plano o navegador aborta a revelação; a troca de cor acontece do mesmo jeito.
      const transicao = document.startViewTransition(aplicar);
      transicao.ready?.catch(() => {});
      transicao.finished?.catch(() => {});
    } else aplicar();
  } catch { aplicar(); }
}

/* ---------- cursor que segue ---------- */
function cursor() {
  if (matchMedia('(pointer: coarse)').matches || REDUZ) return;
  const el = $('#cursor');
  let ax = innerWidth / 2, ay = innerHeight / 2, cx = ax, cy = ay, ativo = false;
  const passo = () => {
    cx += (ax - cx) * .18;
    cy += (ay - cy) * .18;
    el.style.transform = `translate(${cx}px, ${cy}px) translate(-50%, -50%)`;
    if (Math.abs(ax - cx) + Math.abs(ay - cy) > .4) requestAnimationFrame(passo); else ativo = false;
  };
  addEventListener('pointermove', e => {
    ax = e.clientX;
    ay = e.clientY;
    el.classList.toggle('on', !!e.target.closest?.('a, button, input, .tarefa'));
    if (!ativo) { ativo = true; requestAnimationFrame(passo); }
  });
}

/* ---------- eventos ---------- */
$('#grupos').addEventListener('click', e => {
  const botao = e.target.closest('[data-alternar]');
  if (botao) { alternar(botao.dataset.alternar); return; }
  const li = e.target.closest('.tarefa');
  if (li) selecionar(li.dataset.id);
});
$('#grupos').addEventListener('mouseover', e => {
  const li = e.target.closest('.tarefa');
  if (!li || li.dataset.id === focoId) return;
  clearTimeout(previaTimer);
  previaTimer = setTimeout(() => focar(li.dataset.id), 70);
});
$('#grupos').addEventListener('mouseleave', () => { clearTimeout(previaTimer); focar(estado.sel); });

$('#focoCorpo').addEventListener('click', e => {
  const b = e.target.closest('[data-concluir], [data-reabrir], [data-adiar], [data-mover]');
  if (!b) return;
  if (b.dataset.concluir) alternar(b.dataset.concluir);
  else if (b.dataset.reabrir) reabrir(b.dataset.reabrir);
  else if (b.dataset.adiar) adiar(b.dataset.adiar);
  else mover(b.dataset.mover, b.dataset.destino);
});

$('#abas').addEventListener('click', e => { const b = e.target.closest('.ligacao'); if (b) { e.preventDefault(); irPara(b.dataset.vista); } });
$('#inverter').addEventListener('click', () => inverter());
$('#btnRepetir').addEventListener('click', () => location.reload());

addEventListener('keydown', e => {
  if (e.target === captura.entrada) return;
  if (e.key === 'n' || e.key === 'N') { e.preventDefault(); captura.entrada.focus(); }
  else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    const lis = $$('.tarefa'), i = lis.findIndex(l => l.dataset.id === estado.sel);
    const prox = lis[Math.max(0, Math.min(lis.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))];
    if (prox) { selecionar(prox.dataset.id); prox.scrollIntoView({ block: 'nearest', behavior: REDUZ ? 'auto' : 'smooth' }); }
  } else if (e.key === 'Enter' && estado.sel) alternar(estado.sel);
  else if (e.key === 'i' || e.key === 'I') inverter();
});

document.addEventListener('animationend', e => {
  if (e.pseudoElement || e.animationName !== 'entrar') return;
  e.target.removeAttribute?.('data-anim');
});
addEventListener('resize', posicionarBarra);

/* ---------- abertura ---------- */
function abrirTela() {
  montarRelogio();
  setInterval(tique, 1000);
  renderizar({ entrada: true });
  document.fonts?.ready.then(posicionarBarra);
  posicionarBarra();
  cursor();
  const conta = $('#bootConta'), t0 = performance.now(), dur = REDUZ ? 0 : 700;
  const passo = agora => {
    const p = dur ? Math.min(1, (agora - t0) / dur) : 1, e = 1 - Math.pow(1 - p, 3);
    conta.textContent = dois(Math.round(e * 100));
    if (p < 1) requestAnimationFrame(passo); else revelar();
  };
  requestAnimationFrame(passo);
}

function revelar() {
  raiz.classList.add('pronto');
  raiz.dataset.pronto = '1';
  $('#boot').classList.add('abrir');
  setTimeout(() => { $('#boot').hidden = true; }, REDUZ ? 0 : 820);
  tique();
  captura.iniciarExemplos(REDUZ ? 0 : 1700);
}

abrirTela();
