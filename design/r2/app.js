'use strict';

/* Anota · Rodada 2 · Console — interação e movimento. Sem dependências. */

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const raiz = document.documentElement;
const REDUZ = matchMedia('(prefers-reduced-motion: reduce)').matches;
const CURVA = 'cubic-bezier(.23, 1, .32, 1)';
const SAIDA = 'cubic-bezier(.4, 0, 1, 1)';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const dois = n => String(n).padStart(2, '0');
const hhmmss = (d = new Date()) => `${dois(d.getHours())}:${dois(d.getMinutes())}:${dois(d.getSeconds())}`;
const hhmm = (d = new Date()) => `${dois(d.getHours())}:${dois(d.getMinutes())}`;
const cor = v => getComputedStyle(raiz).getPropertyValue(v).trim();

const AREAS = { trabalho: 'TR', pessoal: 'PE', compras: 'CO', aprendizado: 'AP' };
const NOMES = { trabalho: 'Trabalho', pessoal: 'Pessoal', compras: 'Compras', aprendizado: 'Aprendizado' };
const PELES = ['carbono', 'terminal', 'papel'];
const ACENTOS = { carbono: '#FF5B1C', terminal: '#B6FF6E', papel: '#FF5A1F' };

/* ---------- dados fictícios ---------- */
const tarefas = [
  { id: 't1', titulo: 'Responder review do PR do pipeline', area: 'trabalho', atraso: 'ontem', nota: 'Comentários do Marco e da Ana pendentes.' },
  { id: 't2', titulo: 'Renovar plano de saúde', area: 'pessoal', atraso: 'terça' },
  { id: 't3', titulo: 'Fechar proposta da consultoria', area: 'trabalho', hora: '14:00', nota: 'Validar os valores com o Marco antes de enviar.\nAnexar a planilha de escopo (v3) e o cronograma em semanas.' },
  { id: 't4', titulo: 'Treino de força', area: 'pessoal', hora: '18:30', repete: true },
  { id: 't5', titulo: 'Comprar café e filtros', area: 'compras', pin: true },
  { id: 't6', titulo: 'Lição 4 do curso de SwiftUI', area: 'aprendizado', hora: '20:00', projeto: true, nota: 'Meta: publicar o Anota até março.' },
  { id: 't7', titulo: 'Daily do time', area: 'trabalho', hora: '09:15', repete: true, feita: true },
  { id: 't8', titulo: 'Pagar fatura do cartão', area: 'pessoal', hora: '10:00', feita: true },
  { id: 't9', titulo: 'Planejar sprint de janeiro', area: 'trabalho', quando: 'seg' },
  { id: 't10', titulo: 'Agendar café com a Ana', area: 'pessoal', quando: 'sáb' },
  { id: 't11', titulo: 'Presente de aniversário da minha mãe', area: 'pessoal' },
  { id: 't12', titulo: 'Comprar luvas de academia', area: 'compras' },
  { id: 't13', titulo: 'Estudar capítulo 5: concorrência', area: 'aprendizado', projeto: true, quando: 'sáb' },
  { id: 't14', titulo: 'Ler "The Design of Everyday Things"', area: 'aprendizado', projeto: true },
  { id: 'i1', titulo: 'Ideia: podcast sobre ferramentas de estudo', inbox: true },
  { id: 'i2', titulo: 'Ler artigo sobre migrações no GRDB', inbox: true },
  { id: 'i3', titulo: 'Verificar garantia do Kindle', inbox: true },
  { id: 'i4', titulo: 'Reservar mesa para sexta', inbox: true },
  { id: 'i5', titulo: 'Ligar para o síndico sobre o vazamento', inbox: true },
];

const estado = { vista: 'hoje', sel: 't3' };
const porId = id => tarefas.find(t => t.id === id);
let tudoFeito = false, ultimaSync = Date.now(), novoId = 0, logN = 0, chaveInspetor = '';

/* ---------- vistas ---------- */
function conjunto(v) {
  if (v === 'hoje') return tarefas.filter(t => !t.inbox && (t.pin || t.hora || t.atraso));
  if (v === 'inbox') return tarefas.filter(t => t.inbox);
  if (v.startsWith('area:')) { const a = v.slice(5); return tarefas.filter(t => !t.inbox && t.area === a); }
  return tarefas.filter(t => !!t.projeto);
}
const visiveis = () => conjunto(estado.vista);
const abertosDe = v => conjunto(v).filter(t => !t.feita).length;

function infoVista(v) {
  const n = abertosDe(v);
  if (v === 'hoje') {
    const atras = conjunto(v).filter(t => t.atraso && !t.feita).length;
    return ['hoje', `${saudacao()} · ${dataCurta()} · ${dois(n)} abertas${atras ? ` · ${dois(atras)} atrasadas` : ''}`];
  }
  if (v === 'inbox') return ['inbox', `sem área · ${dois(n)} itens · clique num código para triar`];
  if (v.startsWith('area:')) return [v.slice(5), `área · ${dois(n)} abertas`];
  return ['metas 2026', `projeto · ${dois(n)} abertas`];
}
const saudacao = () => { const h = new Date().getHours(); return h < 6 ? 'boa madrugada' : h < 12 ? 'bom dia' : h < 18 ? 'boa tarde' : 'boa noite'; };
const DIAS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const dataCurta = () => { const d = new Date(); return `${DIAS[d.getDay()]} · ${dois(d.getDate())}.${dois(d.getMonth() + 1)}`; };

function gruposDaVista() {
  const v = estado.vista, ts = visiveis();
  const abertas = ts.filter(t => !t.feita), feitas = ts.filter(t => t.feita);
  if (v === 'inbox') return [['inbox', abertas, ''], ['concluídas', feitas, 'feitas']].filter(g => g[1].length);
  const g = [];
  const atrasadas = abertas.filter(t => t.atraso);
  if (atrasadas.length) g.push(['atrasadas', atrasadas, 'atrasadas']);
  const hoje = abertas.filter(t => !t.atraso && (t.pin || t.hora));
  if (hoje.length) g.push([v === 'hoje' ? 'hoje' : 'com data hoje', hoje, '']);
  if (v !== 'hoje') {
    const ag = abertas.filter(t => !t.atraso && !t.pin && !t.hora && t.quando);
    if (ag.length) g.push(['agendadas', ag, '']);
    const sd = abertas.filter(t => !t.atraso && !t.pin && !t.hora && !t.quando);
    if (sd.length) g.push(['sem data', sd, '']);
  }
  if (feitas.length) g.push(['concluídas', feitas, 'feitas']);
  return g;
}

/* ---------- efeitos de texto ---------- */
const GLIFOS = '█▓▒░<>/\\|=+*#_';
const glifo = () => GLIFOS[Math.random() * GLIFOS.length | 0];

function embaralhar(el, final, dur = 380, forcar = false) {
  if (!el) return;
  let inicial = el.dataset.txt ?? el.textContent;
  cancelAnimationFrame(el._quadro);
  el.dataset.txt = final;
  if (forcar) inicial = final.replace(/./g, glifo).slice(0, final.length);
  if (REDUZ || inicial === final) { el.textContent = final; return; }
  const n = Math.max(inicial.length, final.length), inicio = performance.now();
  const passo = agora => {
    const p = Math.min(1, (agora - inicio) / dur);
    let s = '';
    for (let i = 0; i < n; i++) {
      const de = i / n * .55, ate = de + .4;
      s += p >= ate ? (final[i] ?? '') : p >= de ? glifo() : (inicial[i] ?? glifo());
    }
    el.textContent = s;
    if (p < 1) el._quadro = requestAnimationFrame(passo); else el.textContent = final;
  };
  el._quadro = requestAnimationFrame(passo);
}

function digitar(el, texto, ms = 10) {
  clearInterval(el._t);
  el.dataset.txt = texto;
  if (REDUZ) { el.textContent = texto; return; }
  let i = 0;
  el.textContent = '';
  el._t = setInterval(() => { el.textContent = texto.slice(0, ++i); if (i >= texto.length) clearInterval(el._t); }, ms);
}

/* ---------- pixels (celebração) ---------- */
const tela = $('#pixels'), ctx = tela.getContext('2d');
let particulas = [], quadro = 0;
const ajustarTela = () => { tela.width = innerWidth; tela.height = innerHeight; };
function laco() {
  ctx.clearRect(0, 0, tela.width, tela.height);
  particulas = particulas.filter(p => p.vida > 0);
  for (const p of particulas) {
    p.x += p.vx; p.y += p.vy; p.vy += p.g; p.vx *= .96; p.vida -= 1;
    ctx.globalAlpha = Math.min(1, p.vida / 18);
    ctx.fillStyle = p.cor;
    ctx.fillRect(Math.round(p.x), Math.round(p.y), p.t, p.t);
  }
  ctx.globalAlpha = 1;
  quadro = particulas.length ? requestAnimationFrame(laco) : 0;
}
function soltar(lista) {
  if (REDUZ) return;
  particulas.push(...lista);
  if (!quadro) quadro = requestAnimationFrame(laco);
}
const pixels = (x, y, n = 12, forca = 1) => soltar(Array.from({ length: n }, (_, i) => {
  const a = Math.random() * Math.PI * 2, v = (1.5 + Math.random() * 3.5) * forca;
  return { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1.5, g: .16, t: 2 + Math.round(Math.random() * 3), vida: 26 + Math.random() * 16, cor: [cor('--acento'), cor('--ok'), cor('--texto')][i % 3] };
}));
const chuvaPixels = () => soltar(Array.from({ length: 110 }, (_, i) => ({
  x: Math.random() * tela.width, y: -20 - Math.random() * 700, vx: (Math.random() - .5) * .8, vy: 1 + Math.random() * 2.2, g: .015,
  t: 2 + Math.round(Math.random() * 4), vida: 520, cor: [cor('--acento'), cor('--ok'), cor('--texto')][i % 3],
})));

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

/* ---------- aviso ---------- */
let avisoTimer = 0, fecharAviso = null;
function aviso(sinal, texto, desfazer) {
  if (entrada.value.trim()) return;
  const el = $('#aviso');
  clearTimeout(avisoTimer);
  const fechar = () => {
    if (el.hidden) return;
    el.classList.add('sair');
    avisoTimer = setTimeout(() => { el.hidden = true; el.classList.remove('entrar', 'sair'); }, REDUZ ? 0 : 320);
  };
  fecharAviso = fechar;
  el.innerHTML = `<b class="sinal">${sinal}</b><span>${esc(texto)}</span>${desfazer ? '<button type="button">desfazer</button>' : ''}`;
  el.hidden = false;
  el.classList.remove('entrar', 'sair');
  void el.offsetWidth;
  el.classList.add('entrar');
  $('button', el)?.addEventListener('click', e => { e.stopPropagation(); desfazer(); fechar(); });
  el.onclick = () => { fechar(); entrada.focus(); };
  avisoTimer = setTimeout(fechar, 4200);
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

const fotografar = () => new Map($$('.tarefa').map(el => [el.dataset.id, el.getBoundingClientRect()]));
function aplicarFLIP(antes) {
  if (REDUZ) return;
  $$('.tarefa').forEach(el => {
    const a = antes.get(el.dataset.id);
    if (!a) return;
    const b = el.getBoundingClientRect(), dx = a.left - b.left, dy = a.top - b.top;
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
    const an = el.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: 520, easing: CURVA });
    an.onfinish = () => an.cancel();
  });
}

function renderizar(op = {}) {
  const antes = op.flip ? fotografar() : null;
  let i = 0;
  const grupos = gruposDaVista();
  $('#grupos').innerHTML = grupos.length ? grupos.map(([nome, ts, tipo]) => `
    <section class="grupo ${tipo}">
      <h2 class="grupo-topo"${op.entrada ? ' data-anim' : ''} style="--i:${i};--dy:4px"><span class="cerq">##</span>${nome}<i class="pontos-linha"></i><span class="n">${dois(ts.length)}</span></h2>
      <ul class="lista">${ts.map(t => linhaHTML(t, i++, op.entrada)).join('')}</ul>
    </section>`).join('')
    : `<p class="lista-vazia"><span class="cursor-bloco"></span>nada por aqui · tudo em ordem</p>`;
  if (op.entrada && !REDUZ) $$('.pontos-linha').forEach(p => {
    const a = p.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 900, easing: CURVA, fill: 'both', delay: 260 + (+p.closest('.grupo-topo').style.getPropertyValue('--i')) * 90 });
    a.onfinish = () => a.cancel();
  });
  if (antes) aplicarFLIP(antes);
  atualizar();
}

function atualizar() {
  atualizarContagens();
  atualizarCabeca();
  atualizarTrilho();
  atualizarInspetor();
  atualizarTicker();
  atualizarStatus();
}

/* ---------- cabeça ---------- */
function atualizarCabeca() {
  const [nome, linha] = infoVista(estado.vista);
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
  const d = new Date();
  $('#relogio').innerHTML = `${dois(d.getHours())}<i>:</i>${dois(d.getMinutes())}<i>:</i>${dois(d.getSeconds())}`;
  $('#syncTexto').textContent = `sync ok · há ${dois(Math.min(99, Math.floor((Date.now() - ultimaSync) / 1000)))}s`;
  const pct = Math.max(0, Math.min(100, (d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60 - 360) / 1080 * 100));
  $('#agulha').style.left = pct + '%';
  $('#trilhoPassado').style.width = pct + '%';
  $('#agulhaHora').textContent = hhmm(d);
}

/* ---------- inspetor ---------- */
const vencimento = t => t.atraso ? `${t.atraso} · atrasada` : t.hora ? `hoje · ${t.hora}` : t.pin ? 'hoje · sem hora' : t.quando ? t.quando : 'sem data';

function atualizarInspetor() {
  const t = porId(estado.sel), alvo = $('#inspetor');
  const visivel = !!t && visiveis().includes(t);
  const chave = visivel ? `${t.id}|${t.feita}|${t.hora}|${t.area}|${t.quando}|${estado.vista}` : '';
  if (chave === chaveInspetor) return;
  const anterior = $('.insp-titulo', alvo);
  const antes = anterior ? (anterior.dataset.txt ?? anterior.textContent) : '';
  chaveInspetor = chave;
  if (!visivel) {
    alvo.innerHTML = `<p class="rotulo-painel"><span>registro</span><span>--</span></p><div class="vazio"><span class="cursor-bloco"></span>nenhum registro selecionado<br>clique em uma linha da lista<br>ou use ↑ ↓</div>`;
    return;
  }
  alvo.innerHTML = `
    <p class="rotulo-painel" data-anim style="--i:0"><span>registro</span><span>${t.id}</span></p>
    <h2 class="insp-titulo" data-anim style="--i:1">${esc(t.titulo)}</h2>
    <dl class="campos" data-anim style="--i:2">
      <div class="campo-reg"><dt>área</dt><dd>${t.area ? NOMES[t.area] : '—'}</dd></div>
      <div class="campo-reg"><dt>vencimento</dt><dd>${vencimento(t)}</dd></div>
      <div class="campo-reg"><dt>projeto</dt><dd>${t.projeto ? 'Metas 2026' : '—'}</dd></div>
      <div class="campo-reg"><dt>repete</dt><dd>${t.repete ? 'semanal' : 'não'}</dd></div>
      ${t.nota ? `<div class="campo-reg inteiro"><dt>notas</dt><dd class="nota">${esc(t.nota)}</dd></div>` : ''}
    </dl>
    <div class="acoes" data-anim style="--i:3">
      ${t.feita
      ? `<button class="btn" data-reabrir="${t.id}"><svg><use href="#i-voltar"/></svg>reabrir</button>`
      : `<button class="btn principal" data-concluir="${t.id}"><svg><use href="#i-check"/></svg>concluir</button>${t.inbox ? '' : `<button class="btn" data-adiar="${t.id}">adiar → amanhã</button>`}`}
    </div>`;
  const titulo = $('.insp-titulo', alvo);
  titulo.dataset.txt = antes || t.titulo;
  embaralhar(titulo, t.titulo, 320);
}

function selecionar(id) {
  if (estado.sel === id) return;
  estado.sel = id;
  $$('.tarefa.is-sel').forEach(r => r.classList.remove('is-sel'));
  $(`.tarefa[data-id="${id}"]`)?.classList.add('is-sel');
  atualizarInspetor();
  atualizarTrilho();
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
  pixels(r.left + 8, r.top + 8);
  const desfazer = () => { t.feita = false; estado.sel = id; tudoFeito = false; ultimaSync = Date.now(); renderizar({ flip: true }); registrar('voltar', `tarefa/reabrir [${id}]`); };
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
    renderizar({ flip: true });
    registrar('ok', `tarefa/concluir [${id}] ${t.titulo}`, desfazer);
    aviso('✓', 'tarefa concluída', desfazer);
    const ts = visiveis();
    if (estado.vista === 'hoje' && ts.length && ts.every(x => x.feita)) zerarDia();
  }, REDUZ ? 0 : 540);
}

function reabrir(id) {
  const t = porId(id);
  if (!t) return;
  t.feita = false;
  estado.sel = id;
  tudoFeito = false;
  ultimaSync = Date.now();
  renderizar({ flip: true });
  registrar('voltar', `tarefa/reabrir [${id}]`);
}

function zerarDia() {
  tudoFeito = true;
  atualizarCabeca();
  chuvaPixels();
  registrar('info', 'fim do dia · nada pendente');
}

function sairDe(el, aoSair) {
  if (!el || REDUZ) { aoSair(); return; }
  const a = el.animate([{ transform: 'translateX(0)', opacity: 1 }, { transform: 'translateX(48px)', opacity: 0 }], { duration: 280, easing: SAIDA, fill: 'forwards' });
  a.onfinish = aoSair;
}

function adiar(id) {
  const t = porId(id), li = $(`.tarefa[data-id="${id}"]`);
  if (!t || !li || li.dataset.ocupado) return;
  li.dataset.ocupado = '1';
  const antes = { hora: t.hora, pin: t.pin, atraso: t.atraso, quando: t.quando };
  const desfazer = () => { Object.assign(t, antes); estado.sel = id; tudoFeito = false; ultimaSync = Date.now(); renderizar({ flip: true }); registrar('voltar', `tarefa/restaurar [${id}]`); };
  sairDe(li, () => {
    Object.assign(t, { hora: null, pin: false, atraso: null, quando: 'amanhã' });
    if (estado.sel === id) estado.sel = proximoAberto(id);
    ultimaSync = Date.now();
    renderizar({ flip: true });
    registrar('adiar', `tarefa/adiar [${id}] → amanhã`, desfazer);
    aviso('→', 'adiada para amanhã', desfazer);
  });
}

function mover(id, destino) {
  const t = porId(id), li = $(`.tarefa[data-id="${id}"]`);
  if (!t || !li || li.dataset.ocupado) return;
  li.dataset.ocupado = '1';
  const desfazer = () => { t.inbox = true; delete t.area; estado.sel = id; ultimaSync = Date.now(); renderizar({ flip: true }); registrar('voltar', `tarefa/devolver [${id}] → inbox`); };
  sairDe(li, () => {
    t.inbox = false;
    t.area = destino;
    if (estado.sel === id) estado.sel = proximoAberto(id);
    ultimaSync = Date.now();
    renderizar({ flip: true });
    registrar('mover', `tarefa/mover [${id}] → ${NOMES[destino]}`, desfazer);
    aviso('→', `movida para ${NOMES[destino]}`, desfazer);
    bump($(`[data-conta="area:${destino}"]`));
  });
}

function irPara(v) {
  if (estado.vista === v) return;
  estado.vista = v;
  tudoFeito = false;
  $$('.aba').forEach(b => b.classList.toggle('is-ativa', b.dataset.vista === v));
  posicionarBarra();
  estado.sel = conjunto(v).find(t => !t.feita)?.id ?? null;
  $('#trilho').hidden = v !== 'hoje';
  ultimaSync = Date.now();
  renderizar({ entrada: true });
  registrar('info', `navegar/${v.replace(':', '/')}`);
}

/* ---------- captura rápida ---------- */
const entrada = $('#entrada'), espelho = $('#espelho'), analise = $('#analise');
const SEMANAS = { domingo: 0, segunda: 1, terca: 2, quarta: 3, quinta: 4, sexta: 5, sabado: 6 };
const semAcento = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const dia = d => d.getFullYear() * 400 + d.getMonth() * 32 + d.getDate();
const limpar = s => s.replace(/^\s*(?:anota|>)\s+/i, '').replace(/^["“”']+|["“”']+$/g, '').trim();

function analisar(bruto) {
  const re = /((?:hoje|amanh[ãa]|depois de amanh[ãa]|domingo|segunda|ter[çc]a|quarta|quinta|sexta|s[áa]bado)(?:\s+(?:às\s+)?\d{1,2}(?::\d{2})?h?)?)\s*["”]?\s*$/i;
  const m = bruto.match(re);
  if (!m) return { titulo: limpar(bruto) || bruto, data: null };
  const token = m[1], inicio = m.index, fim = inicio + token.length;
  const partes = semAcento(token.toLowerCase()).split(/\s+/);
  const base = new Date();
  let data;
  if (partes[0] === 'hoje') data = new Date(base);
  else if (partes[0] === 'amanha') data = new Date(base.getTime() + 864e5);
  else if (partes[0] === 'depois') data = new Date(base.getTime() + 2 * 864e5);
  else {
    let diff = (SEMANAS[partes[0]] - base.getDay() + 7) % 7;
    if (diff === 0) diff = 7;
    data = new Date(base);
    data.setDate(data.getDate() + diff);
  }
  const hora = token.match(/(\d{1,2})(?::(\d{2}))?h?\s*$/i);
  const comHora = !!hora && partes.length > 1;
  if (comHora) data.setHours(+hora[1], hora[2] ? +hora[2] : 0, 0, 0);
  return { titulo: limpar(bruto.slice(0, inicio)) || bruto, inicio, fim, data, comHora };
}

const rotuloData = r => {
  const diff = dia(r.data) - dia(new Date());
  const semana = new Intl.DateTimeFormat('pt-BR', { weekday: 'short' }).format(r.data).replace('.', '');
  const hora = r.comHora ? ` · ${hhmm(r.data)}` : '';
  return diff === 0 ? `hoje${hora}` : diff === 1 ? `amanhã${hora}` : diff === 2 ? `depois${hora}` : `${semana} ${dois(r.data.getDate())}${hora}`;
};

function refletir() {
  const bruto = entrada.value, r = analisar(bruto);
  analise.classList.remove('ok');
  if (r.data) {
    espelho.innerHTML = `${esc(bruto.slice(0, r.inicio))}<mark>${esc(bruto.slice(r.inicio, r.fim))}</mark>${esc(bruto.slice(r.fim))}`;
    analise.textContent = rotuloData(r);
    analise.hidden = false;
  } else {
    espelho.textContent = bruto;
    analise.hidden = true;
  }
}

function capturar() {
  const bruto = entrada.value.trim();
  if (!bruto) return;
  const r = analisar(bruto);
  const t = { id: `n${++novoId}`, titulo: r.titulo };
  let destino = 'inbox';
  if (r.data) {
    const diff = dia(r.data) - dia(new Date());
    if (diff === 0) {
      t.hora = r.comHora ? hhmm(r.data) : null;
      t.pin = !r.comHora;
      destino = 'hoje';
    } else t.quando = diff === 1 ? 'amanhã' : new Intl.DateTimeFormat('pt-BR', { weekday: 'short' }).format(r.data).replace('.', '');
  }
  t.inbox = destino === 'inbox';
  tarefas.unshift(t);
  ultimaSync = Date.now();
  const p = $('.prefixo').getBoundingClientRect();
  pixels(p.right, p.top + 23, 8, .7);
  entrada.value = '';
  refletir();
  $('#comando').classList.add('ok');
  setTimeout(() => $('#comando').classList.remove('ok'), 600);
  renderizar({ flip: true });
  $(`.tarefa[data-id="${t.id}"]`)?.classList.add('nova');
  registrar('nova', `tarefa/nova [${t.id}] "${t.titulo}" → ${destino}${t.hora ? ' · ' + t.hora : ''}`, () => {
    tarefas.splice(tarefas.indexOf(t), 1);
    if (estado.sel === t.id) estado.sel = null;
    renderizar({ flip: true });
    registrar('voltar', `tarefa/remover [${t.id}]`);
  });
  analise.textContent = destino === 'hoje' ? `✓ no seu hoje${t.hora ? ' · ' + t.hora : ''}` : '✓ capturada · inbox';
  analise.hidden = false;
  analise.classList.remove('ok');
  void analise.offsetWidth;
  analise.classList.add('ok');
  bump($(`[data-conta="${destino === 'hoje' ? 'hoje' : 'inbox'}"]`));
}

/* ---------- máquina de escrever do exemplo ---------- */
const EXEMPLOS = ['anota "comprar café amanhã 9h"', 'anota "treino segunda 18h"', 'anota "ligar para o banco"'];
let exemplo = 0, pos = 0, apagando = false, temporizador = 0;
function maquina() {
  clearTimeout(temporizador);
  if (document.activeElement === entrada) return;
  const alvo = EXEMPLOS[exemplo];
  pos += apagando ? -1 : 1;
  entrada.placeholder = alvo.slice(0, pos);
  let espera = apagando ? 22 : 48 + Math.random() * 40;
  if (!apagando && pos === alvo.length) { espera = 2200; apagando = true; }
  else if (apagando && pos === 0) { apagando = false; exemplo = (exemplo + 1) % EXEMPLOS.length; espera = 500; }
  temporizador = setTimeout(maquina, espera);
}

/* ---------- tema ---------- */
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

$('#inspetor').addEventListener('click', e => {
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

$('#comando').addEventListener('submit', e => { e.preventDefault(); capturar(); });
entrada.addEventListener('input', refletir);
entrada.addEventListener('focus', () => { clearTimeout(temporizador); entrada.placeholder = ''; fecharAviso?.(); });
entrada.addEventListener('blur', () => { if (!entrada.value) { pos = 0; apagando = false; temporizador = setTimeout(maquina, 1600); } });
entrada.addEventListener('keydown', e => { if (e.key === 'Escape') { entrada.value = ''; refletir(); entrada.blur(); } });

addEventListener('keydown', e => {
  if (e.target === entrada) return;
  if (e.key === 'n' || e.key === 'N') { e.preventDefault(); entrada.focus(); }
  else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    const lis = $$('.tarefa'), i = lis.findIndex(l => l.dataset.id === estado.sel);
    const prox = lis[Math.max(0, Math.min(lis.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))];
    if (prox) { selecionar(prox.dataset.id); prox.scrollIntoView({ block: 'nearest', behavior: REDUZ ? 'auto' : 'smooth' }); }
  } else if (e.key === 'Enter' && estado.sel) alternar(estado.sel);
  else if (['1', '2', '3'].includes(e.key)) trocarPele(PELES[+e.key - 1]);
});

document.addEventListener('animationend', e => {
  if (e.pseudoElement || (e.animationName !== 'entrar' && e.animationName !== 'cortina')) return;
  e.target.removeAttribute?.('data-anim');
});

addEventListener('resize', () => { ajustarTela(); posicionarBarra(); });

/* ---------- abertura ---------- */
function abrirTela() {
  ajustarTela();
  montarMarcas();
  tique();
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
  $('#boot').classList.add('saindo');
  setTimeout(() => { $('#boot').hidden = true; }, REDUZ ? 0 : 650);
  const passo = REDUZ ? 0 : 1;
  setTimeout(() => registrar('info', 'boot anota v0.2 · console'), 260 * passo);
  setTimeout(() => registrar('info', `sync ok · ${tarefas.length} registros`), 560 * passo);
  setTimeout(() => registrar('info', '↑ ↓ navegam · enter conclui · n captura'), 860 * passo);
  setTimeout(maquina, 1500 * passo);
}

abrirTela();
