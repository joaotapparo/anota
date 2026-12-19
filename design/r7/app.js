'use strict';

/* Anota · Rodada 7 · Console com módulos e hábitos.
   A rodada 6 com a primeira escolha da barra superior sendo o módulo: tarefas ou hábitos.
   No módulo de hábitos o trilho do dia vira a semana, a lista mostra o que cabe no dia escolhido
   e a ficha edita título, nota, a frequência e a área. Marcar é o mesmo gesto de concluir uma tarefa.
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
const estado = { vista: 'hoje', sel: 't3', editando: null, modulo: 'tarefas', dia: 0 };
const emHabitos = () => estado.modulo === 'habitos';
const porId = id => (emHabitos() ? vistasHabitos : tarefas).find(t => t.id === id);
const visiveis = () => (emHabitos() ? vistasHabitos : conjunto(tarefas, estado.vista));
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
  if (emHabitos()) {
    $('#grupos').innerHTML = listaHabitosHTML(op);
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
  if (emHabitos()) { atualizarCabecaHabitos(); return; }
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
  posicionarBarraEm('#abas', '#abaBarra');
  posicionarBarraEm('#modulos', '#moduloBarra');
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
  if (emHabitos()) { atualizarSemana(); return; }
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
  corpo.innerHTML = t === null ? VAZIO : emHabitos() ? (ficha ? fichaHabitoHTML(t) : previaHabitoHTML(t)) : ficha ? fichaHTML(t) : previaHTML(t);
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
  const extra = emHabitos() && visivel ? [estado.dia, t.habito.freq.tipo, (t.habito.freq.dias ?? []).join(','), t.habito.freq.n, t.habito.area, t.habito.checks.join(','), t.habito.arquivado] : [];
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
  const v = porId(id), h = v?.habito, li = $(`.tarefa[data-id="${id}"]`);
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

/* ---------- letreiro e status ---------- */
function atualizarTicker() {
  const ts = (emHabitos() ? deHoje() : visiveis()).filter(t => !t.feita).slice(0, 6);
  const rotulo = emHabitos() || estado.vista === 'hoje' ? (ts.length ? 'próximas' : 'tudo feito') : 'abertas';
  const itens = ts.length ? ts.map(t => `${t.hora ? t.hora + ' ' : ''}${t.titulo}`) : ['nada pendente · dia livre'];
  const lote = `<div class="lote"><b>▸</b><span class="rotulo-ticker">${rotulo}</span>${itens.map(x => `<b>▸</b><span>${esc(x)}</span>`).join('')}</div>`;
  $('#fita').innerHTML = lote + lote;
}
function atualizarStatus() {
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
  tudoFeito = false;
  $$('#modulos .aba').forEach(b => b.classList.toggle('is-ativa', b.dataset.modulo === m));
  document.querySelector('.app').classList.toggle('m-habitos', m === 'habitos');
  $('#trilho').hidden = m !== 'tarefas' || estado.vista !== 'hoje';
  $('#semana').hidden = m !== 'habitos';
  estado.sel = visiveis().find(t => !t.feita)?.id ?? null;
  focoId = estado.sel;
  chaveFoco = '';
  ultimaSync = Date.now();
  posicionarBarra();
  renderizar({ entrada: true });
}

function irPara(v) {
  if (emHabitos()) trocarModulo('tarefas');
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
  aoSubmeter: Object.assign(bruto => {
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
  }, { ativo: () => emHabitos() }),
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
  if (emHabitos()) { cliqueFocoHabito(e); return; }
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
$('#modulos').addEventListener('mouseover', e => { const b = e.target.closest('.aba:not(.is-ativa)'); if (b) embaralhar($('.aba-t', b), $('.aba-t', b).dataset.txt ?? $('.aba-t', b).textContent, 220, true); });
$('#semana').addEventListener('click', e => { const c = e.target.closest('[data-dia]'); if (c) escolherDia(+c.dataset.dia); });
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

addEventListener('keydown', e => {
  if (e.target instanceof Element && e.target.closest('input, textarea')) return;
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const t = porId(estado.sel), naFicha = !!t && focoId === estado.sel && visiveis().includes(t);
  if (emHabitos() && naFicha) {
    const h = t.habito, k = e.key.toLowerCase();
    if (k === 'e') { e.preventDefault(); editarNotaHabito(t); return; }
    if (k === 't') { e.preventDefault(); renomearHabito(t); return; }
    if (k === 'd') { e.preventDefault(); $(`#focoCorpo [data-hfreq="${h.id}"]`)?.focus(); return; }
    if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); excluirHabito(h.id); return; }
  }
  if (e.key === 'n' || e.key === 'N') { e.preventDefault(); captura.entrada.focus(); }
  else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    const lis = $$('.tarefa'), i = lis.findIndex(l => l.dataset.id === estado.sel);
    const prox = lis[Math.max(0, Math.min(lis.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))];
    if (prox) { selecionar(prox.dataset.id); prox.scrollIntoView({ block: 'nearest', behavior: REDUZ ? 'auto' : 'smooth' }); }
  } else if (e.key === 'Enter' && estado.sel) alternar(estado.sel);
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
