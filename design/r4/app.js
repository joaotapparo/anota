'use strict';

/* Anota · Painel — quadro de partidas: cada letra é uma palheta que vira. */

const A = window.Anota;
const { REDUZ, CURVA, SAIDA, $, $$, esc, dois, hhmmss, saudacao, dataCurta, AREAS, NOMES, digitar, conjunto, abertos, grupos, infoVista, vencimento } = A;
const raiz = document.documentElement;
const porId = id => tarefas.find(t => t.id === id);

const tarefas = A.dados();
const estado = { vista: 'hoje', sel: 't3' };
const visiveis = () => conjunto(tarefas, estado.vista);
let tudoFeito = false, chaveDetalhe = '', ultimaSync = Date.now();

const LARG = { hora: 5, titulo: 50, area: 5 };
const AREA_PAINEL = { trabalho: 'TRAB.', pessoal: 'PESS.', compras: 'COMPR.', aprendizado: 'APREN.' };
const QUANDO = { amanhã: 'AMANH', seg: 'SEG', sáb: 'SÁB', dom: 'DOM', ter: 'TER', qua: 'QUA', qui: 'QUI', sex: 'SEX' };
const ESTADO = { aberta: '● ABERTA', atrasada: '▲ ATRASADA', feita: '■ CONCLUIDA' };
const TIPOGRAFIA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const PELES = ['ambar', 'branca'];

const pixel = A.criarPixels($('#pixels'));

/* ---------- palhetas ---------- */
// Uma virada: a palheta achata até a linha do meio, troca a letra e abre de novo.
function virar(celula, ch, dur = 120, forcar = false) {
  if (celula.textContent === ch && !forcar) return;
  if (REDUZ) { celula.textContent = ch; return; }
  A.somar(1);
  celula.animate([
    { transform: 'scaleY(1)', filter: 'brightness(1)', offset: 0 },
    { transform: 'scaleY(.06)', filter: 'brightness(1.9)', offset: .46 },
    { transform: 'scaleY(.06)', filter: 'brightness(1.9)', offset: .54 },
    { transform: 'scaleY(1)', filter: 'brightness(1)', offset: 1 },
  ], { duration: dur, easing: 'ease-in-out' });
  setTimeout(() => { celula.textContent = ch; A.somar(-1); }, dur * .5);
}

// Várias viradas com letras ao acaso antes de parar na letra certa, como num letreiro de estação.
function ciclo(celula, ch, atraso = 0, voltas = 3) {
  if (REDUZ) { celula.textContent = ch; return; }
  let n = voltas;
  A.somar(1);
  const passo = () => {
    if (n-- > 0) { virar(celula, TIPOGRAFIA[Math.random() * TIPOGRAFIA.length | 0], 90); setTimeout(passo, 60 + Math.random() * 30); }
    else { virar(celula, ch); A.somar(-1); }
  };
  setTimeout(passo, atraso);
}

// Escreve um texto num contêiner de palhetas, virando só as letras que mudaram.
function celulas(alvo, texto, op = {}) {
  while (alvo.children.length < texto.length) {
    const c = document.createElement('i');
    c._novo = !op.ciclar;
    alvo.appendChild(c);
  }
  while (alvo.children.length > texto.length) alvo.lastChild.remove();
  [...alvo.children].forEach((c, j) => {
    const ch = texto[j];
    if (c.textContent === ch) { c._novo = false; return; }
    if (c._novo) {
      c._novo = false;
      c.textContent = TIPOGRAFIA[Math.random() * TIPOGRAFIA.length | 0];
      virar(c, ch);
    } else if (op.ciclar) ciclo(c, ch, (op.atraso ?? 0) + j * (op.passo ?? 22), op.voltas ?? 3);
    else virar(c, ch);
  });
}

const ajustar = (s, n) => s.length > n ? s.slice(0, n - 1) + '…' : s.padEnd(n, ' ');
const horaDe = t => t.hora ?? (t.atraso ? 'ATRAS' : t.pin ? 'HOJE' : t.quando ? (QUANDO[t.quando] ?? t.quando.toUpperCase()) : '-----');
const estadoDe = t => t.feita ? ESTADO.feita : t.atraso ? ESTADO.atrasada : ESTADO.aberta;

/* ---------- quadro ---------- */
const itens = new Map();

function criarItem(d) {
  const el = document.createElement('div');
  if (d.tipo === 'sep') {
    el.className = 'separador';
    el.dataset.grupo = d.tipoGrupo || 'abertas';
    el.innerHTML = `<span>${esc(d.nome)}</span><b></b>`;
    return { el, sep: true };
  }
  el.className = 'linha';
  el.dataset.id = d.t.id;
  el.innerHTML = `<b class="marcador"></b><span class="vole hora fraca"></span><span class="vole titulo"></span><span class="vole area"></span><button class="vole estado" data-alternar="${d.t.id}" aria-label="Concluir ou reabrir"></button>`;
  return { el, novo: true, estado: '' };
}

function atualizarItem(item, d, op) {
  if (d.tipo === 'sep') { item.el.querySelector('b').textContent = dois(d.n); return; }
  const t = d.t, primeiro = item.novo;
  item.novo = false;
  item.el.classList.toggle('is-feita', !!t.feita);
  item.el.classList.toggle('is-sel', t.id === estado.sel);
  const atrasada = !!t.atraso && !t.feita;
  item.el.classList.toggle('atrasada', atrasada);
  item.el.querySelector('.hora').classList.toggle('vermelha', atrasada);
  item.el.querySelector('.estado').classList.toggle('vermelha', atrasada);
  const onda = primeiro && op.entrada ? { ciclar: true, passo: 13, voltas: 3, atraso: op.atraso ?? 0 } : {};
  celulas(item.el.querySelector('.hora'), ajustar(horaDe(t), LARG.hora), onda);
  celulas(item.el.querySelector('.titulo'), ajustar(t.titulo, LARG.titulo), onda);
  const area = item.el.querySelector('.area');
  if (t.inbox && !t.feita) {
    if (!area.querySelector('.triagem')) {
      area.innerHTML = `<span class="triagem">${Object.keys(AREAS).map(a => `<button class="celula-botao" data-mover="${t.id}" data-destino="${a}" title="Mover para ${NOMES[a]}">${AREAS[a][0]}</button>`).join('')}</span>`;
    }
  } else {
    if (area.querySelector('.triagem')) area.innerHTML = '';
    celulas(area, ajustar(t.area ? AREA_PAINEL[t.area] : '-----', LARG.area), onda);
  }
  const proximo = estadoDe(t);
  const mudou = item.estado !== proximo;
  item.estado = proximo;
  celulas(item.el.querySelector('.estado'), proximo, primeiro && op.entrada ? onda : mudou ? { ciclar: true, passo: 40, voltas: 4 } : {});
}

function montarQuadro(op = {}) {
  const antes = op.flip ? A.fotografar('.linha') : null;
  const gs = grupos(tarefas, estado.vista);
  const vivos = new Set();
  gs.forEach(([nome, ts, tipo], r) => {
    const chaveSep = 'g:' + nome;
    vivos.add(chaveSep);
    let sep = itens.get(chaveSep);
    if (!sep) { sep = criarItem({ tipo: 'sep', nome, tipoGrupo: tipo }); itens.set(chaveSep, sep); }
    atualizarItem(sep, { tipo: 'sep', nome, n: ts.length }, op);
    $('#linhas').appendChild(sep.el);
    ts.forEach((t, k) => {
      vivos.add(t.id);
      let item = itens.get(t.id);
      if (!item) { item = criarItem({ tipo: 'tarefa', t }); itens.set(t.id, item); }
      atualizarItem(item, { tipo: 'tarefa', t }, { ...op, atraso: REDUZ ? 0 : r * 110 + k * 60 });
      $('#linhas').appendChild(item.el);
    });
  });
  for (const [chave, item] of itens) if (!vivos.has(chave)) { item.el.remove(); itens.delete(chave); }
  $('#vazio').hidden = gs.length > 0;
  if (antes) A.flip(antes, '.linha');
  atualizar();
}

function atualizar() {
  atualizarContagens();
  atualizarCabeca();
  atualizarDetalhe();
  atualizarLetreiro();
  const ts = visiveis(), fe = ts.filter(t => t.feita).length;
  $('#andamento').textContent = `${fe}/${ts.length}`;
}

/* ---------- cabeças ---------- */
function atualizarCabeca() {
  const [nome, linha] = infoVista(tarefas, estado.vista);
  const alvo = tudoFeito && estado.vista === 'hoje' ? 'tudo feito' : nome;
  const el = $('#titulo');
  if (el.textContent !== alvo) {
    el.textContent = alvo;
    if (!REDUZ) el.animate([{ opacity: 0, transform: 'translateY(8px)', filter: 'brightness(2)' }, { opacity: 1, transform: 'none', filter: 'brightness(1)' }], { duration: 380, easing: CURVA });
  }
  const so = $('#subtitulo');
  if (so.dataset.txt !== linha) digitar(so, linha, 8);
}

function atualizarContagens() {
  $$('[data-conta]').forEach(b => {
    const txt = dois(abertos(tarefas, b.dataset.conta));
    if (b.textContent === txt) return;
    const mudou = b.dataset.pronto === '1';
    b.textContent = txt;
    b.dataset.pronto = '1';
    if (mudou && !REDUZ) b.animate([{ opacity: 0, transform: 'translateY(-5px)', filter: 'brightness(2)' }, { opacity: 1, transform: 'translateY(-5px)', filter: 'brightness(1)' }], { duration: 360, easing: CURVA });
  });
}

function posicionarBarra() {
  const ativa = $('.aba.is-ativa'), barra = $('#abaBarra');
  if (!ativa) return;
  const nav = $('#abas').getBoundingClientRect(), r = ativa.getBoundingClientRect();
  barra.style.left = r.left - nav.left + 'px';
  barra.style.width = r.width + 'px';
}

function atualizarLetreiro() {
  const ts = visiveis().filter(t => !t.feita).slice(0, 6);
  const rotulo = estado.vista !== 'hoje' ? 'abertas' : ts.length ? 'próximas' : 'tudo feito';
  const itensFita = ts.length ? ts.map(t => `${t.hora ? t.hora + ' ' : ''}${t.titulo}`) : ['nada pendente · dia livre'];
  const lote = `<div class="lote"><b>▸</b><span class="rotulo-fita">${rotulo}</span>${itensFita.map(x => `<b>▸</b><span>${esc(x)}</span>`).join('')}</div>`;
  $('#fita').innerHTML = lote + lote;
}

/* ---------- relógio ---------- */
function tique() {
  const agora = hhmmss();
  celulas($('#relogio'), agora);
  $('#relogio').dataset.hora = agora;
  $('#syncTexto').textContent = `quadro sincronizado · há ${dois(Math.min(99, Math.floor((Date.now() - ultimaSync) / 1000)))}s`;
}

/* ---------- detalhe ---------- */
function atualizarDetalhe() {
  const t = porId(estado.sel), alvo = $('#detalhe');
  const visivel = !!t && visiveis().includes(t);
  const chave = visivel ? `${t.id}|${t.feita}|${estado.vista}` : '';
  if (chave === chaveDetalhe) return;
  chaveDetalhe = chave;
  if (!visivel) {
    alvo.innerHTML = `<p class="detalhe-rotulo"><span>detalhe</span><b>--</b></p><p class="vazio">clique numa linha do quadro<br>ou use ↑ ↓</p>`;
    return;
  }
  alvo.innerHTML = `
    <p class="detalhe-rotulo"><span>detalhe</span><b>${t.id}</b></p>
    <dl>
      <div class="campo-detalhe titulo-detalhe"><dt>tarefa</dt><dd class="vole"></dd></div>
      <div class="campo-detalhe"><dt>área</dt><dd class="vole"></dd></div>
      <div class="campo-detalhe"><dt>vencimento</dt><dd class="vole"></dd></div>
      <div class="campo-detalhe"><dt>projeto</dt><dd class="vole"></dd></div>
      <div class="campo-detalhe"><dt>repete</dt><dd class="vole"></dd></div>
    </dl>
    ${t.nota ? `<div class="campo-detalhe"><dt>notas</dt><dd class="notas">${esc(t.nota)}</dd></div>` : ''}
    <div class="acoes">
      ${t.feita
      ? `<button class="btn" data-reabrir="${t.id}">reabrir</button>`
      : `<button class="btn principal" data-concluir="${t.id}">concluir</button>${t.inbox ? '' : `<button class="btn" data-adiar="${t.id}">adiar → amanhã</button>`}`}
    </div>`;
  const por = (alvoCel, txt) => celulas(typeof alvoCel === 'string' ? alvo.querySelector(alvoCel) : alvoCel, txt, { ciclar: true, passo: 24, voltas: 3 });
  // O título do detalhe quebra nas palavras, em linhas de 24 palhetas.
  const L = 24, linhas = [];
  let atual = '';
  for (const palavra of t.titulo.split(' ')) {
    if (atual && (atual + ' ' + palavra).length > L) { linhas.push(atual.padEnd(L, ' ')); atual = palavra; }
    else atual = atual ? atual + ' ' + palavra : palavra;
  }
  if (atual) linhas.push(atual.padEnd(L, ' '));
  por('.titulo-detalhe .vole', linhas.slice(0, 3).join(''));
  const campos = alvo.querySelectorAll('.campo-detalhe:not(.titulo-detalhe) .vole');
  por(campos[0], t.area ? NOMES[t.area].toUpperCase() : '-----');
  por(campos[1], vencimento(t).toUpperCase());
  por(campos[2], t.projeto ? 'METAS 2026' : '-----');
  por(campos[3], t.repete ? 'SEMANAL' : 'NAO');
}

function selecionar(id) {
  if (estado.sel === id) return;
  estado.sel = id;
  $$('.linha.is-sel').forEach(r => r.classList.remove('is-sel'));
  $(`.linha[data-id="${id}"]`)?.classList.add('is-sel');
  atualizarDetalhe();
}

/* ---------- ações ---------- */
function proximoAberto(id) {
  const ts = visiveis(), i = ts.findIndex(t => t.id === id);
  return ts.slice(i + 1).find(t => !t.feita)?.id ?? ts.find(t => !t.feita && t.id !== id)?.id ?? null;
}

function alternar(id) {
  const t = porId(id), item = itens.get(id);
  if (!t || !item || item.el.dataset.ocupado) return;
  if (t.feita) { reabrir(id); return; }
  item.el.dataset.ocupado = '1';
  item.estado = ESTADO.feita;
  celulas(item.el.querySelector('.estado'), ESTADO.feita, { ciclar: true, passo: 45, voltas: 5, atraso: 100 });
  item.el.classList.add('is-feita');
  const r = item.el.querySelector('.estado').getBoundingClientRect();
  pixel.estourar(r.left + 10, r.top + r.height / 2, 10, .8);
  const desfazer = () => { t.feita = false; estado.sel = id; tudoFeito = false; montarQuadro({ flip: true }); };
  setTimeout(() => {
    delete item.el.dataset.ocupado;
    t.feita = true;
    ultimaSync = Date.now();
    if (estado.sel === id) estado.sel = proximoAberto(id);
    tudoFeito = estado.vista === 'hoje' && visiveis().length && visiveis().every(x => x.feita);
    montarQuadro({ flip: true });
    captura.aviso('✓', 'tarefa concluída', desfazer);
    if (tudoFeito) pixel.chuva();
  }, REDUZ ? 0 : 820);
}

function reabrir(id) {
  const t = porId(id);
  if (!t) return;
  t.feita = false;
  estado.sel = id;
  tudoFeito = false;
  ultimaSync = Date.now();
  montarQuadro({ flip: true });
}

function sairDe(el, aoSair) {
  if (!el || REDUZ) { aoSair(); return; }
  el.animate([{ transform: 'translateX(0)', opacity: 1 }, { transform: 'translateX(48px)', opacity: 0 }], { duration: 280, easing: SAIDA, fill: 'forwards' });
  setTimeout(aoSair, 280);
}

function adiar(id) {
  const t = porId(id), item = itens.get(id);
  if (!t || !item || item.el.dataset.ocupado) return;
  item.el.dataset.ocupado = '1';
  const antes = { hora: t.hora, pin: t.pin, atraso: t.atraso, quando: t.quando };
  const desfazer = () => { Object.assign(t, antes); estado.sel = id; tudoFeito = false; ultimaSync = Date.now(); montarQuadro({ flip: true }); };
  sairDe(item.el, () => {
    Object.assign(t, { hora: null, pin: false, atraso: null, quando: 'amanhã' });
    if (estado.sel === id) estado.sel = proximoAberto(id);
    ultimaSync = Date.now();
    montarQuadro({ flip: true });
    captura.aviso('→', 'adiada para amanhã', desfazer);
  });
}

function mover(id, destino) {
  const t = porId(id), item = itens.get(id);
  if (!t || !item || item.el.dataset.ocupado) return;
  item.el.dataset.ocupado = '1';
  const desfazer = () => { t.inbox = true; delete t.area; estado.sel = id; ultimaSync = Date.now(); montarQuadro({ flip: true }); };
  sairDe(item.el, () => {
    t.inbox = false;
    t.area = destino;
    if (estado.sel === id) estado.sel = proximoAberto(id);
    ultimaSync = Date.now();
    montarQuadro({ flip: true });
    captura.aviso('→', `movida para ${NOMES[destino]}`, desfazer);
  });
}

function irPara(v) {
  if (estado.vista === v) return;
  estado.vista = v;
  tudoFeito = false;
  $$('.aba').forEach(b => b.classList.toggle('is-ativa', b.dataset.vista === v));
  posicionarBarra();
  estado.sel = conjunto(tarefas, v).find(t => !t.feita)?.id ?? null;
  chaveDetalhe = '';
  ultimaSync = Date.now();
  montarQuadro({ entrada: true });
}

/* ---------- captura rápida ---------- */
// O campo de captura também é feito de palhetas: cada letra digitada vira para entrar.
function desenharEspelho(bruto, r) {
  const esp = $('#espelho');
  const antes = esp.children.length;
  let html = '';
  for (let i = 0; i < bruto.length; i++) html += `<i class="${r.data && i >= r.inicio && i < r.fim ? 'realce' : ''}">${esc(bruto[i])}</i>`;
  esp.innerHTML = html;
  if (!REDUZ) [...esp.children].slice(antes).forEach((c, j) => c.animate([{ transform: 'scaleY(.1)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 180, easing: CURVA, delay: j * 18 }));
}

const captura = A.criarCaptura({
  desenharEspelho,
  aoCapturar: t => {
    tarefas.unshift(t);
    ultimaSync = Date.now();
    const p = $('.prefixo').getBoundingClientRect();
    pixel.estourar(p.right, p.top + 26, 8, .7);
    montarQuadro({ flip: true, entrada: true });
  },
});

/* ---------- tema: o quadro inteiro vira ---------- */
function trocarPele(p) {
  if (raiz.dataset.pele === p) return;
  raiz.dataset.pele = p;
  $('#pele').textContent = p;
  if (REDUZ) return;
  $$('.vole i').forEach((c, i) => setTimeout(() => virar(c, c.textContent, 110, true), (i % 48) * 10));
}

/* ---------- eventos ---------- */
$('#linhas').addEventListener('click', e => {
  const botao = e.target.closest('[data-alternar], [data-mover]');
  if (botao) {
    if (botao.dataset.alternar) alternar(botao.dataset.alternar);
    else mover(botao.dataset.mover, botao.dataset.destino);
    return;
  }
  const li = e.target.closest('.linha');
  if (li) selecionar(li.dataset.id);
});

$('#detalhe').addEventListener('click', e => {
  const b = e.target.closest('[data-concluir], [data-reabrir], [data-adiar]');
  if (!b) return;
  if (b.dataset.concluir) alternar(b.dataset.concluir);
  else if (b.dataset.reabrir) reabrir(b.dataset.reabrir);
  else adiar(b.dataset.adiar);
});

$('#abas').addEventListener('click', e => { const b = e.target.closest('.aba'); if (b) irPara(b.dataset.vista); });
$('#pele').addEventListener('click', () => trocarPele(raiz.dataset.pele === 'ambar' ? 'branca' : 'ambar'));
$('#btnRepetir').addEventListener('click', () => location.reload());

addEventListener('keydown', e => {
  if (e.target === captura.entrada) return;
  if (e.key === 'n' || e.key === 'N') { e.preventDefault(); captura.entrada.focus(); }
  else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    const lis = $$('.linha'), i = lis.findIndex(l => l.dataset.id === estado.sel);
    const prox = lis[Math.max(0, Math.min(lis.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))];
    if (prox) { selecionar(prox.dataset.id); prox.scrollIntoView({ block: 'nearest', behavior: REDUZ ? 'auto' : 'smooth' }); }
  } else if (e.key === 'Enter' && estado.sel) alternar(estado.sel);
  else if (e.key === '1' || e.key === '2') trocarPele(PELES[+e.key - 1]);
});

addEventListener('resize', posicionarBarra);

/* ---------- abertura ---------- */
function abrirTela() {
  document.fonts?.ready.then(posicionarBarra);
  posicionarBarra();
  setInterval(tique, 250);
  tique();
  setTimeout(() => {
    $('#boot').classList.add('saindo');
    raiz.dataset.pronto = '1';
    setTimeout(() => { $('#boot').hidden = true; }, REDUZ ? 0 : 300);
    montarQuadro({ entrada: true });
    captura.iniciarExemplos(REDUZ ? 0 : 2600);
  }, REDUZ ? 0 : 650);
}

abrirTela();
