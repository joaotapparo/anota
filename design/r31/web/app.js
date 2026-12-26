(() => {
  'use strict';
  const A = window.Anota, D = window.Anota10, R = window.R11, I = window.R20;
  const { $, $$, esc } = R;
  const dois = n => String(n).padStart(2, '0');
  const agora = () => new Date();
  const hhmm = (d = agora()) => `${dois(d.getHours())}:${dois(d.getMinutes())}`;
  const NUM = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const INT = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
  const brl = c => `R$ ${NUM.format(Math.abs(c) / 100)}`;
  const litros = ml => (ml / 1000).toFixed(2).replace('.', ',');
  const ROTAS = ['inicio', 'tarefas', 'corpo', 'dinheiro'];
  const DIAS_C = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  const DIAS_L = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  const semAcento = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  const diaMes = off => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + off).getDate(); };
  const MESES_C = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const est = {
    ts: A.dados(),
    vista: 'hoje', areaF: null, cabe: null,
    sel: null,
    ficha: null,
    habitos: D.habitos.map(h => ({ ...h })),
    copos: D.agua.copos.map(c => ({ ...c })),
    meta: D.agua.meta,
    metas: [['mercado', 45000], ['moradia', 120000], ['transporte', 26000], ['restaurante', 22000], ['lazer', 15000], ['saúde', 40000], ['assinaturas', 7000]].map(([cat, meta]) => ({ cat, meta })),
    contas: [{ id: 'c', nome: 'conta' }, { id: 'v', nome: 'vale' }, { id: 'k', nome: 'cartão' }, { id: 'r', nome: 'reserva' }],
    ajustes: { c: 0, v: 0, r: 150000 },
    corta: ['restaurante', 'lazer', 'assinaturas'],
    filtro: null, catF: null, selL: null, pagos: [],
    dividas: [{ id: 'd1', desc: 'devolver à lia', valor: 60000, off: 8 }],
    parcelas: [{ desc: 'notebook', valor: 18990, atual: 3, de: 10 }, { desc: 'tênis', valor: 7450, atual: 2, de: 4 }, { desc: 'passagem', valor: 12000, atual: 1, de: 3 }],
    recorrentes: [
      { id: 'r5', desc: 'seguro do carro', valor: -19000, dia: diaMes(2), ativa: true, cat: 'transporte' },
      { id: 'r6', desc: 'aluguel', valor: -98000, dia: diaMes(4), ativa: true, cat: 'moradia' },
      { id: 'r3', desc: 'salário', valor: 210000, dia: diaMes(6), ativa: true },
      { id: 'r7', desc: 'salário', valor: 210000, dia: diaMes(-9), ativa: true },
      { id: 'r1', desc: 'condomínio', valor: -38000, dia: diaMes(-3), ativa: true, cat: 'moradia' },
      { id: 'r8', desc: 'internet', valor: -11000, dia: diaMes(-7), ativa: true, cat: 'moradia' },
      { id: 'r2', desc: 'streaming', valor: -3990, dia: diaMes(-1), ativa: true, cat: 'assinaturas' },
      { id: 'r4', desc: 'academia', valor: -11990, dia: 15, ativa: false, cat: 'saúde' },
    ],
    lanc: [
      [0, 'feira da manhã', 'mercado', -9535, 'v'], [0, 'padaria', 'mercado', -1890, 'c'], [-1, 'streaming', 'assinaturas', -3990, 'k', { rec: 'r2' }], [-1, 'corrida de app', 'transporte', -2340, 'k'],
      [-2, 'jantar com amigos', 'restaurante', -8400, 'k'], [-2, 'jantar, parte do rui', 'restaurante', -8400, 'k', { de: 'rui' }], [-3, 'condomínio', 'moradia', -38000, 'c', { rec: 'r1' }], [-3, 'loja 1234', null, -5780, 'k'],
      [-4, 'gasolina', 'transporte', -11840, 'k'], [-5, 'farmácia', 'saúde', -4610, 'c'], [-5, 'cinema', 'lazer', -6400, 'k'], [-6, 'táxi a trabalho', 'transporte', -13200, 'k', { de: 'trabalho' }],
      [-7, 'internet', 'moradia', -11000, 'c', { rec: 'r8' }], [-8, 'supermercado', 'mercado', -24670, 'v'], [-9, 'salário', 'renda', 210000, 'c', { rec: 'r7' }], [-9, 'vale do mês', 'renda', 80000, 'v'],
      [-10, 'almoço', 'restaurante', -4250, 'c'], [-11, 'presente', 'lazer', -11500, 'k'], [-12, 'luz', 'moradia', -13240, 'c'], [-13, 'aplicativo de música', 'assinaturas', -2190, 'k'], [-14, 'mp*pagamento', null, -6990, 'c'], [-15, 'pizza', 'restaurante', -7250, 'k'],
    ].map(([dia, desc, cat, valor, conta, x], i) => ({ id: `l${i}`, dia, desc, cat, valor, conta, ...x })),
  };
  let rota = 'inicio';
  let novo = 0;

  est.ajustes.c = 238460 - est.lanc.filter(l => l.conta === 'c').reduce((s, l) => s + l.valor, 0);
  est.ajustes.v = -4000;
  Object.assign(est.ts.find(t => t.id === 't2'), { adiada: 3 });
  est.ts.find(t => t.id === 't3').passos = [{ t: 'validar os valores', ok: true }, { t: 'anexar a planilha', ok: false }, { t: 'enviar', ok: false }];

  /* ---------- derivados ---------- */
  const VISTAS = ['hoje', 'proximos', 'inbox', 'todas', 'projeto:metas', 'compras'];
  const DUR = { t1: 30, t2: 20, t3: 60, t4: 60, t5: 15, t6: 45, t7: 15, t8: 5, t9: 60, t10: 5, t11: 30, t12: 15, t13: 45, t14: 60 };
  const durDe = t => t.dur ?? DUR[t.id] ?? 15;
  const cabeNo = t => (!est.areaF || (est.areaF === 'inbox' ? t.inbox : t.area === est.areaF)) && (!est.cabe || durDe(t) <= est.cabe);
  const porVista = v => { if (v.startsWith('area:')) { est.vista = 'todas'; est.areaF = v.slice(5); } else { est.vista = v; est.areaF = null; } est.cabe = null; };
  const futuras = ts => ts.filter(t => !t.feita && (offTarefa(t) ?? 0) > 0);
  const conj = (ts, v) => v === 'compras' ? [] : v === 'proximos' ? futuras(ts) : v === 'todas' ? ts.filter(t => !t.inbox) : A.conjunto(ts, v);
  const abertos = (ts, v) => v === 'compras' ? est.compras.filter(c => !c.pego).length : conj(ts, v).filter(t => !t.feita).length;
  function gruposDe(ts, v) {
    if (v === 'todas') { const g = Object.keys(A.NOMES).map(a => [A.NOMES[a].toLowerCase(), ts.filter(t => !t.inbox && !t.feita && t.area === a), '']), f = ts.filter(t => !t.inbox && t.feita); return [...g, ['concluídas', f, 'feitas']].filter(x => x[1].length); }
    if (v !== 'proximos') return A.grupos(ts, v);
    const m = new Map(); futuras(ts).sort((a, b) => offTarefa(a) - offTarefa(b)).forEach(t => { const r = rotDia(offTarefa(t)); if (!m.has(r)) m.set(r, []); m.get(r).push(t); });
    return [...m].map(([r, x]) => [r, x, '']);
  }
  const doDia = () => A.conjunto(est.ts, 'hoje');
  const abertasHoje = () => doDia().filter(t => !t.feita);
  const atrasadas = () => doDia().filter(t => !t.feita && t.atraso).length;
  const totalAgua = () => est.copos.reduce((s, c) => s + c.ml, 0);
  const habFeitos = () => est.habitos.filter(h => h.feita).length;
  const saldoConta = c => c === 'k' ? -fatura() : est.lanc.filter(l => l.conta === c).reduce((s, l) => s + l.valor, 0) + est.ajustes[c];
  const saldo = () => saldoConta('c') + saldoConta('v');
  const saidasMes = () => est.lanc.filter(ehGasto).reduce((s, l) => s - l.valor, 0);
  const gastoCat = cat => est.lanc.filter(l => l.cat === cat && ehGasto(l)).reduce((s, l) => s - l.valor, 0);
  const metasPct = () => Math.round(est.metas.reduce((s, m) => s + Math.min(gastoCat(m.cat), m.meta), 0) / est.metas.reduce((s, m) => s + m.meta, 0) * 100);
  const proxima = () => abertasHoje().filter(t => t.hora && t.hora >= hhmm()).sort((a, b) => a.hora.localeCompare(b.hora))[0] ?? abertasHoje().find(t => t.hora);
  const rotVista = v => v === 'hoje' ? 'hoje' : v === 'proximos' ? 'próximos' : v === 'inbox' ? 'inbox' : v === 'todas' ? 'todas' : v === 'compras' ? 'compras' : v.startsWith('area:') ? A.NOMES[v.slice(5)] : A.PROJETO;

  /* ---------- logo ---------- */
  function logo() {
    const e = I.barra($('#comando')), botao = $('.marca25');
    let pronto = 0;
    botao.addEventListener('pointerenter', () => { if (performance.now() > pronto) { pronto = performance.now() + 1200; e.girar(); } });
    return e;
  }

  /* ---------- navegação ---------- */
  function marcarNav() {
    $$('#nav button').forEach(b => { const on = b.dataset.ir === rota; b.classList.toggle('ativa', on); if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  }

  window.R20t = () => ({ dial: marca.estado(), canos: mesV.estado(), cesta: cestaV.dentro(), roda: rodaV.estado(), areas: areasV.estado(), agua: agua.valor(), dia: diaV.valor(), moedas: moedasV.soma(), cartao: cartaoV.soma(), chao: preV.chao() });
  const HEROIS = { modTarefas: '#tarNum', modAgua: '#aguaNum', modHabitos: '#habConta', modDinheiro: '#metasNum' };
  function ir(nova, { forcar = false, origem = null } = {}) {
    if (!ROTAS.includes(nova) || (nova === rota && !forcar)) return;
    const num = origem?.querySelector('.mod-num');
    const heroi = num && $(HEROIS[num.id]);
    if (num && heroi) num.style.viewTransitionName = 'heroi';
    const limpar = () => { if (num) num.style.viewTransitionName = ''; if (heroi) heroi.style.viewTransitionName = ''; };
    const trocar = () => {
      if (num) num.style.viewTransitionName = '';
      if (heroi) heroi.style.viewTransitionName = 'heroi';
      rota = nova;
      document.body.dataset.rota = nova;
      $$('.tela').forEach(t => { t.hidden = t.dataset.tela !== nova; });
      history.replaceState(null, '', '#' + nova + (nova === 'dinheiro' ? `/${dv}` : ''));
      fecharFicha(true);
      marcarNav();
      renderTudo();
      entrar(nova);
    };
    if (document.startViewTransition && !R.REDUZ && !forcar) document.startViewTransition(trocar).finished.finally(limpar);
    else { trocar(); limpar(); }
  }

  function entrar(nome) {
    const tela = $('#t-' + nome);
    R.revela(tela);
    if (nome === 'tarefas') { renderLista(true); }
    if (nome === 'dinheiro') renderDinheiro(true);
    if (nome === 'corpo') { renderAgua(true); }
    if (nome === 'inicio') renderInicio(true);
  }

  const CHECK = '<svg viewBox="0 0 16 16"><path d="M3 8.5l3.2 3.2L13 4.5"/></svg>';
  /* ---------- INÍCIO ---------- */
  const HIST = [391000, 425000, 348000, 492000, 410000];
  const SEMANA_N = { dom: 0, seg: 1, ter: 2, qua: 3, qui: 4, sex: 5, 'sáb': 6 };
  const minDe = h => { const [a, b] = h.split(':').map(Number); return a * 60 + b; };
  const agoraMin = () => { const d = agora(); return d.getHours() * 60 + d.getMinutes(); };
  const faltaTxt = t => { const f = minDe(t.hora) - agoraMin(); return f > 0 ? `em ${Math.floor(f / 60)}h${dois(f % 60)}` : 'agora'; };
  const IC_AREA = '<svg viewBox="0 0 20 20"><rect x="4" y="4" width="12" height="12" rx="2"/></svg>';
  const IC_REP = '<svg viewBox="0 0 20 20"><path d="M5 8a5 5 0 0 1 9-2l1 1M15 12a5 5 0 0 1-9 2l-1-1M15 4v3h-3M5 16v-3h3"/></svg>';
  const IC_REL = '<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="6.5"/><path d="M10 6.5V10l2.5 1.5"/></svg>';
  const ic = d => `<svg viewBox="0 0 24 24">${d}</svg>`;
  const IC24 = { gota: ic('<path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z"/>'), moeda: ic('<circle cx="12" cy="12" r="8.5"/><path d="M12 7v10M14.8 9.2c-.6-.8-1.6-1.2-2.8-1.2-1.6 0-2.8.8-2.8 2s1.2 1.7 2.8 2 2.8.8 2.8 2-1.2 2-2.8 2c-1.200 0-2.200-.4-2.800-1.200"/>'), pulso: ic('<path d="M3 12h4l3-7 4 14 3-7h4"/>'), caixa: ic('<path d="M4 13l2.500-8h11L20 13v6H4zM4 13h5l1 2.500h4L15 13h5"/>'), cartao: ic('<rect x="3" y="6" width="18" height="13" rx="2.500"/><path d="M3 10.500h18"/>'), escudo: ic('<path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z"/>'), garfo: ic('<path d="M7 3v7a2 2 0 0 0 4 0V3M9 12v9M17 3c-2 1-3 4-3 7h3m0-7v18"/>'), corte: ic('<circle cx="6.500" cy="6.500" r="2.500"/><circle cx="6.500" cy="17.500" r="2.500"/><path d="M8.500 8.200 20 17M8.500 15.800 20 7"/>'), mala: ic('<rect x="4" y="8" width="16" height="11" rx="2"/><path d="M9 8V5h6v3"/>'), casa: ic('<path d="M4 11l8-7 8 7v9H4zM10 20v-5h4v5"/>'), sacola: ic('<path d="M5 8h14l-1 12H6zM9 8a3 3 0 0 1 6 0"/>'), livro: ic('<path d="M12 6c-2-1.500-5-1.500-8-1v13c3-.5 6-.5 8 1 2-1.500 5-1.500 8-1V5c-3-.5-6-.5-8 1zM12 6v13"/>') };
  const IC_AREAS = { trabalho: 'mala', pessoal: 'casa', compras: 'sacola' };
  const IC_GOTA = '<svg viewBox="0 0 20 20"><path d="M10 3c3 4 5 6.5 5 9a5 5 0 0 1-10 0c0-2.5 2-5 5-9z"/></svg>';
  let diaSel = 0, mesVis = 0, pulo = 0, foco = null, arrastada = null;

  const offTarefa = t => {
    if (t.atraso || t.pin || t.hora) return 0;
    if (t.off != null) return t.off;
    if (!t.quando) return null;
    if (t.quando === 'amanhã') return 1;
    return t.quando in SEMANA_N ? (SEMANA_N[t.quando] - agora().getDay() + 7) % 7 || 7 : null;
  };
  const doDiaOff = off => est.ts.filter(t => offTarefa(t) === off);
  function porNoDia(t, off) {
    Object.assign(t, { atraso: null, pin: false, hora: null, quando: null, off: null, inbox: off === null && !t.area });
    if (off === 0) t.pin = true;
    else if (off !== null) Object.assign(t, { off, quando: off === 1 ? 'amanhã' : rotDia(off) });
  }
  function moverPara(id, off) {
    const t = est.ts.find(x => x.id === id);
    if (!t) return;
    const antes = { ...t };
    porNoDia(t, off);
    if (antes.atraso || offTarefa(antes) === 0) t.adiada = off === 0 ? t.adiada : (t.adiada ?? 0) + 1;
    renderTudo();
    R.aviso(`${t.titulo} · ${off === null ? 'sem data' : rotDia(off)}`, { acao: 'desfazer', aoAgir: () => { Object.keys(t).forEach(k => delete t[k]); Object.assign(t, antes); renderTudo(); } });
  }

  function marcarHora(id, h) {
    const x = est.ts.find(y => y.id === id);
    if (!x) return;
    const antes = { ...x };
    porNoDia(x, 0); x.hora = h; x.pin = false;
    renderTudo(); diaV.pulso();
    R.aviso(`${x.titulo} · ${h}`, { acao: 'desfazer', aoAgir: () => { Object.keys(x).forEach(k => delete x[k]); Object.assign(x, antes); renderTudo(); } });
  }

  function renderInicio(entrada = false) {
    const d = agora();
    const s = A.saudacao();
    $('#bData').dataset.final = `${DIAS_L[d.getDay()]} ${dois(d.getDate())}.${dois(d.getMonth() + 1)}`;
    if (!$('#t-inicio').classList.contains('entrou')) $('#bData').textContent = $('#bData').dataset.final;
    const itens = doDia(), feitas = itens.filter(t => t.feita).length + habFeitos(), total = itens.length + est.habitos.length;
    $('#medTotal').textContent = `${feitas} de ${total}`;
    heroi(); medidores(entrada); calendario(entrada); painelDia(); fitaDia(entrada);
    if (entrada) R.decifra($('#hHora'), $('#hHora').textContent, 520);
    R.rola($('#t-inicio'));
  }

  const candidatas = () => {
    const ab = abertasHoje(), min = agoraMin();
    const prox = ab.filter(t => t.hora && minDe(t.hora) >= min).sort((a, b) => a.hora.localeCompare(b.hora));
    return [...prox, ...ab.filter(t => !prox.includes(t))];
  };
  const mmss = s => `${dois(Math.floor(s / 60))}:${dois(s % 60)}`;

  function heroi() {
    const lista = candidatas(), el = $('#bHeroi');
    const p = foco ? est.ts.find(t => t.id === foco.id) : lista[pulo % (lista.length || 1)];
    el.classList.toggle('correndo', !!foco);
    const corpo = (num, a, b, tit) => `<div class="gigante-linha"><b class="gigante" id="hHora" style="--n:${num.length}">${num}</b><span class="mono gigante-lado"><span>${a}</span><span>${b}</span></span></div><h2 class="tit20">${tit}</h2>`;
    if (!p) { el.innerHTML = corpo(hhmm(), 'agora', 'dia livre', 'Nada mais para hoje'); $('#bAcoes').innerHTML = '<button class="pilula" data-dia="1"><span class="pilula-ic">→</span><span data-rola>Ver amanhã</span></button>'; R.rola($('#bAcoes')); return; }
    el.innerHTML = corpo(foco ? mmss(foco.resta) : p.hora ?? '05:00', foco ? 'contando' : p.hora ? 'próxima' : p.atraso ? `<b class="sinal-t">atrasada</b>` : 'quando quiser', foco ? plano.passo[foco.id] ? esc(plano.passo[foco.id]) : 'só começar já conta' : p.hora ? faltaTxt(p) : 'só 5 minutos', `<button data-abrir="${p.id}">${esc(p.titulo)}</button>`);
    $('#bAcoes').innerHTML = `<button class="pilula" data-concluir="${p.id}"><span class="pilula-ic">✓</span><span data-rola>Concluir</span><span class="mono pilula-hora">${esc(p.area ? A.NOMES[p.area] : 'inbox')}</span></button><button class="circulo" data-foco="${p.id}" title="começar por 5 minutos"><span>${foco ? 'parar' : '5 min'}</span></button>${lista.length > 1 && !foco ? '<button class="circulo" data-outra aria-label="mostrar outra tarefa" title="outra"><span>↻</span></button>' : ''}`;
    R.rola($('#bAcoes'));
  }
  function alternarFoco(id, min = 5) {
    foco = foco ? null : { id, resta: min * 60 };
    heroi();
    const h = $('#hHora');
    if (h) R.decifra(h, h.textContent, 420);
  }
  function tiqueFoco() {
    if (!foco) return;
    foco.resta -= 1;
    const h = $('#hHora');
    if (foco.resta <= 0) { const { id } = foco; foco = null; heroi(); planoAcabou(id); } else if (h) h.textContent = mmss(foco.resta);
  }

  function medidores(entrada) {
    const agua20 = totalAgua(), lv = livre(), conta = saldoConta('c'), ds = doDia(), ok = ds.filter(t => t.feita).length, inbox = abertos(est.ts, 'inbox'), hf = habFeitos(), hn = est.habitos.length;
    const linhas = [
      ['tarefas', ok / (ds.length || 1), 'tinta', `${ok} de ${ds.length}`, 'data-ir="tarefas"', '↗', 'abrir tarefas'],
      ['água', agua20 / est.meta, '', `${litros(agua20)} l`, 'data-ml="250"', '+', 'beber 250 ml'],
      ['hábitos', hf / (hn || 1), 'tinta', `${hf} de ${hn}`, 'data-ir="corpo"', '↗', 'abrir hábitos'],
      ['livre', lv.valor / (conta || 1), lv.valor < 0 ? 'alto' : '', `${lv.valor < 0 ? '−' : ''}${brl(lv.valor)}`, 'data-dv="previsao"', '↗', 'abrir previsão'],
      ['inbox', inbox / 12, inbox > 9 ? 'alto' : 'tinta', `${inbox} ${inbox === 1 ? 'nota' : 'notas'}`, 'data-vista-ir="inbox"', '↗', 'organizar inbox'],
    ];
    const el = $('#medidores');
    if (!el.children.length) el.innerHTML = linhas.map(([n, , , , a, i, r]) => `<div class="g18 med20"><button class="g18-n" ${a}>${n}</button><span class="segs"></span><b></b><button class="g18-t" ${a} aria-label="${r}" title="${r}">${i}</button></div>`).join('');
    linhas.forEach(([, f, cor, v], i) => { const l = el.children[i], pinta = () => I.traco($('.segs', l), f, cor, 24); $('b', l).textContent = v; if (entrada) { I.traco($('.segs', l), 0, cor, 24); setTimeout(pinta, 320 + i * 70); } else pinta(); });
  }
  const fracDia = min => (min - 360) / 960;
  function fitaDia(entrada = false) {
    const f = Math.max(0, Math.min(1, fracDia(agoraMin()))), ts = (diaSel === 0 ? doDia() : doDiaOff(diaSel)).filter(t => t.hora && (diaSel !== 0 || !t.feita));
    diaV.por(diaSel === 0 ? f : diaSel < 0 ? 1 : null, ts.map(t => ({ f: fracDia(minDe(t.hora)), fim: Math.min(1, fracDia(minDe(t.hora) + Math.max(40, durDe(t)))), rot: t.hora, txt: t.titulo, attr: `data-abrir="${t.id}"` })), entrada);
  }

  function gastos(entrada) {
    const m = agora().getMonth();
    $('#bBarras').innerHTML = I.linhas([...HIST, saidasMes()], [5, 4, 3, 2, 1, 0].map(k => MESES_C[(m - k + 12) % 12]), 5, v => `${(v / 100000).toFixed(1).replace('.', ',')}k`, entrada);
    if (entrada) I.subir($('#bBarras'));
  }

  function calendario(entrada = false) {
    const d = agora(), seg = -((d.getDay() + 6) % 7) + mesVis * 7, dia = off => new Date(d.getFullYear(), d.getMonth(), d.getDate() + off), a = dia(seg), b = dia(seg + 6), k = v => INT.format(Math.round(v / 100));
    $('#bMes').textContent = `${mesVis === 0 ? 'esta semana · ' : mesVis === 1 ? 'semana que vem · ' : ''}${a.getDate()}${a.getMonth() === b.getMonth() ? '' : ' ' + MESES_C[a.getMonth()]} a ${b.getDate()} ${MESES_C[b.getMonth()]}`;
    const ev = eventos();
    $('#bCal').innerHTML = Array.from({ length: 7 }, (_, i) => {
      const off = seg + i, x = dia(off), ts = off < 0 ? [] : doDiaOff(off), ab = ts.filter(t => !t.feita), sal = off > 0 ? ev.filter(e => e.off === off).reduce((s, e) => s + e.valor, 0) : off < 0 ? -gastoNoDia(off) : 0;
      const feitas = off < 0 && off > -7 ? Number(D.semana.find(z => z.off === off)?.tarefas.split('/')[0]) || 0 : ts.length - ab.length;
      const pilha = [...ab.map(t => t.atraso ? 'alto' : 'on'), ...Array(feitas).fill('ok')].slice(0, 7);
      return `<button class="sem-d ${off === diaSel ? 'vista' : ''} ${off < 0 ? 'passado' : ''} ${off === 0 ? 'hoje' : ''}" data-dia="${off}" aria-label="${DIAS_L[x.getDay()]} ${x.getDate()}, ${ab.length} abertas${sal ? `, ${sal > 0 ? 'entra' : 'sai'} ${brl(sal)}` : ''}"><span class="mono">${off === 0 ? 'hoje' : DIAS_L[x.getDay()].slice(0, 3)}</span><b>${x.getDate()}</b><span class="pilha21">${Array.from({ length: 7 }, (_, j) => `<i style="--k:${j}" class="${pilha[j] ?? ''}"></i>`).join('')}</span><span class="mono val ${sal > 0 ? 'entra' : ''}">${sal ? `${sal > 0 ? '+' : '−'}${k(Math.abs(sal))}` : ''}</span></button>`;
    }).join('');
    if (entrada && !R.REDUZ) $$('#bCal .sem-d').forEach((el, i) => el.animate([{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }], { duration: 620, delay: 240 + i * 50, easing: 'cubic-bezier(.34,1.56,.64,1)', fill: 'backwards' }));
  }

  function painelDia() {
    const d = agora(), x = new Date(d.getFullYear(), d.getMonth(), d.getDate() + diaSel);
    const ts = doDiaOff(diaSel).slice().sort((a, b) => !!a.feita - !!b.feita || !!b.atraso - !!a.atraso || (a.hora || '99').localeCompare(b.hora || '99'));
    const ev = eventos().filter(e => e.off === diaSel), gs = diaSel <= 0 ? est.lanc.filter(l => l.dia === diaSel) : [];
    const n = abertasHoje().length + est.habitos.length - habFeitos();
    $('#dNome').textContent = diaSel === 0 ? (n ? `hoje ${n === 1 ? 'falta uma coisa' : `são ${n} coisas`}` : 'tudo feito por hoje') : `${diaSel === 1 ? 'amanhã, ' : ''}${DIAS_L[x.getDay()]}, ${x.getDate()} de ${D.MESES[x.getMonth()]}`;
    const habito = h => `<div class="d-t ${h.feita ? 'feita' : ''}"><button class="check" data-habito="${h.id}" aria-label="marcar ${esc(h.titulo)}">${CHECK}</button><button class="d-tt" data-ir="corpo"><b>${esc(h.titulo)}</b><span class="mono">hábito · ${h.serie} dias</span></button></div>`;
    const linha = t => `<div class="d-t ${t.feita ? 'feita' : ''} ${t.atraso && !t.feita ? 'atrasada' : ''}" draggable="${!t.feita}" data-arrasta="${t.id}"><button class="check" data-concluir="${t.id}" aria-label="${t.feita ? 'reabrir' : 'concluir'} ${esc(t.titulo)}">${CHECK}</button><button class="d-tt" data-abrir="${t.id}"><b>${esc(t.titulo)}</b><span class="mono">${esc(t.atraso ? `atrasada · ${t.atraso}` : `${t.hora ? t.hora + ' · ' : ''}${t.area ? A.NOMES[t.area] : 'inbox'}`)}</span></button></div>`;
    $('#dLista').innerHTML = (diaSel === 0 ? [...ts.filter(t => !t.feita).map(linha), ...est.habitos.filter(h => !h.feita).map(habito), ...ts.filter(t => t.feita).map(linha), ...est.habitos.filter(h => h.feita).map(habito)] : ts.map(linha)).join('')
      + (ev.length ? `<p class="mono d-rot">contas</p>${ev.map(e => `<div class="d-c"><span><b>${esc(e.desc)}</b><span class="mono">${e.valor > 0 ? '+' : '−'}${brl(e.valor)}</span></span><button class="p-bt" data-pagar="${e.id}">${e.valor > 0 ? 'recebi' : 'paguei'}</button></div>`).join('')}` : '')
      + (gs.length ? `<p class="mono d-rot">gastou e recebeu</p>${gs.map(l => `<button class="d-g" data-verlanc="${l.id}"><span>${esc(l.desc)}</span><span class="mono ${l.valor > 0 ? 'verde' : ''}">${l.valor > 0 ? '+' : '−'}${brl(l.valor)}</span></button>`).join('')}` : '')
      + (ts.length + ev.length + gs.length ? '' : '<p class="d-vazio">Dia livre.</p>');
    $('#dForma').hidden = diaSel === 0;
    $('#dNovo').placeholder = diaSel < 0 ? 'anotar para hoje' : `anotar em ${rotDia(diaSel)}`;
    $('#dPe').innerHTML = diaSel === 0 ? '<button data-pl="dia">seu dia</button><button data-ab="fechar" aria-label="fechar o dia">fechar</button><button data-ab="semana" aria-label="sua semana">semana</button>' : '<button data-dia="0">voltar para hoje</button>';
  }





  function relogio() {
    const d = agora();
    $('#bHora').textContent = hhmm(d);
    tiqueFoco();
    if (d.getSeconds() === 0) { if (!foco) heroi(); fitaDia(); }
  }

  /* ---------- captura que entende tarefa e dinheiro ---------- */
  const PALPITE = [[/feira|mercado|padaria|a[çc]ougue/i, 'mercado'], [/gasolina|uber|corrida|[ôo]nibus|posto|metr[ôo]/i, 'transporte'], [/almo[çc]o|jantar|pizza|lanche|caf[ée]|restaurante/i, 'restaurante'], [/farm[áa]cia|drogaria|consulta|rem[ée]dio/i, 'saúde'], [/cinema|show|livr|presente/i, 'lazer'], [/streaming|m[úu]sica|aplicativo/i, 'assinaturas'], [/aluguel|luz|internet|condom/i, 'moradia']];
  const palpite = s => PALPITE.find(([re]) => re.test(s))?.[1] ?? null;
  function lerGasto(v) {
    const m = v.trim().match(/^(?:r\$\s*)?(\d+(?:[.,]\d{1,2})?)\s+(?:reais\s+)?(?:n[oa]s?\s+|de\s+|em\s+)?(.+)$/i) ?? (x => x && [x[0], x[2], x[1]])(v.trim().match(/^(.+?)\s+(?:r\$\s*)?(\d+[.,]\d{2})$/i));
    if (!m || /^\s*(h|:)/.test(m[2])) return null;
    const cat = palpite(m[2]);
    if (!/[.,]|r\$|reais/i.test(v) && !cat) return null;
    const cartao = /\s+(?:no\s+)?cart[ãa]o$/i.test(m[2]), desc = m[2].replace(/\s+(?:no\s+)?cart[ãa]o$/i, '');
    return { valor: -Math.round(Number(m[1].replace(',', '.')) * 100), desc, cat, conta: cartao ? 'k' : 'c' };
  }
  function anotarBento() {
    const v = $('#bEntrada').value, g = lerGasto(v), r = A.analisar(v);
    $('#bQuando').textContent = g ? `−${brl(g.valor)}` : v.trim() && r.data ? A.rotuloData(r) : '—';
    $('#bQuandoRot').textContent = g ? 'valor' : 'quando';
    $('#bDestino').textContent = g ? g.cat ?? 'dinheiro' : v.trim() ? A.montarCaptura(v).destino : 'inbox';
  }

  /* ---------- TAREFAS ---------- */
  function renderVistas() {
    const aba = v => `<li><button class="${v === est.vista ? 'ativa' : ''}" data-vista="${v}"><span data-rola>${esc(rotVista(v))}</span><span class="n">${dois(abertos(est.ts, v))}</span></button></li>`;
    $('#vistas').innerHTML = VISTAS.map(aba).join('');
    R.rola($('#vistas'));
    const amostra = { 3: 4, 4: 3, 5: 1, 6: 2 }, sete = [-6, -5, -4, -3, -2, -1, 0], hojeD = agora().getDay();
    const dias = sete.map(o => o === 0 ? doDia().filter(x => x.feita).length : D.semana.find(d => d.off === o) ? Number(D.semana.find(d => d.off === o).tarefas.split('/')[0]) || 0 : amostra[-o]);
    $('#barrinhas').innerHTML = I.linhas(dias, sete.map(o => D.DIAS[(hojeD + o + 7) % 7]), 6, v => v || '', false);
    R.conta($('#feitasNum'), dias.reduce((a, b) => a + b, 0));
  }

  const minTxt = m => m < 60 ? `${m} min` : `${Math.floor(m / 60)}h${m % 60 ? dois(m % 60) : ''}`;
  function linhaTarefa(t) {
    const quando = t.atraso ? t.atraso : t.hora ?? (t.quando || (t.pin ? 'hoje' : '—'));
    const fim = est.vista === 'inbox' && !t.feita
      ? `<span class="tri21">${Object.keys(A.NOMES).map(a => `<button data-tri="${a}" title="mandar para ${A.NOMES[a]}" aria-label="mandar para ${A.NOMES[a]}">${A.NOMES[a].slice(0, 2)}</button>`).join('')}</span>`
      : `<span class="mono meta">${esc(t.area ? A.NOMES[t.area] : 'inbox')}</span><span class="mono hora">${esc(quando)}</span><span class="mono dur">${minTxt(durDe(t))}</span>${t.feita ? '<span></span>' : `<button class="g18-t" data-amanha title="deixar para amanhã" aria-label="deixar para amanhã">→</button>`}`;
    return `<div class="tarefa ${est.vista === 'inbox' && !t.feita ? 'solta21' : ''} ${t.feita ? 'feita' : ''} ${t.atraso && !t.feita ? 'atrasada' : ''} ${est.sel === t.id ? 'sel' : ''}" data-id="${t.id}"><button class="check" data-check aria-label="concluir">${CHECK}</button><span class="titulo">${esc(t.titulo)}</span>${fim}</div>`;
  }

  function renderLista(entrada = false) {
    const cs = est.vista === 'compras'; $('#comTela').hidden = !cs; $('.tar21').hidden = cs; if (cs) { renderCompras(entrada); return; }
    const g = gruposDe(est.ts, est.vista).map(([n, ts]) => [n, ts.filter(cabeNo)]).filter(x => x[1].length), filtros = [est.areaF && (A.NOMES[est.areaF] ?? 'inbox'), est.cabe && `até ${minTxt(est.cabe)}`].filter(Boolean);
    const soma = ts => { const m = ts.filter(t => !t.feita).reduce((s, t) => s + durDe(t), 0); return m ? minTxt(m) : dois(ts.length); };
    $('#lista').innerHTML = (filtros.length ? `<p class="mono filtro13">só ${esc(filtros.join(' e '))} <button data-limpatar>× tirar filtro</button></p>` : '') + (g.length ? g.map(([nome, ts]) => `<header class="mono grupo-rot"><span>${esc(nome)}</span><b>${soma(ts)}</b></header>${ts.map(linhaTarefa).join('')}`).join('') : '<p class="mono grupo-rot vazio21">nada por aqui</p>');
    if (entrada && !R.REDUZ) $$('#lista .tarefa, #lista .grupo-rot').forEach((el, i) => el.animate([{ opacity: 0, transform: 'translateY(16px)', filter: 'blur(6px)' }, { opacity: 1, transform: 'none', filter: 'none' }], { duration: 700, delay: 140 + i * 40, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'backwards' }));
    renderContador(entrada);
  }

  function renderContador(entrada = false) {
    if (est.vista === 'compras') return;
    const todos = conj(est.ts, est.vista), itens = todos.filter(cabeNo), ab = itens.filter(t => !t.feita), feitas = itens.length - ab.length, atr = ab.filter(t => t.atraso).length;
    $('#tarNum').style.setProperty('--n', 2.6);
    R.conta($('#tarNum'), ab.length, { fmt: v => dois(Math.round(v)) });
    $('#tarDe').textContent = est.vista === 'hoje' ? 'para hoje' : est.vista === 'proximos' ? 'já marcadas' : est.vista === 'inbox' ? 'sem lugar' : est.vista === 'todas' ? 'ao todo' : 'nas metas';
    $('#tarAtraso').textContent = atr ? `${atr} ${atr === 1 ? 'atrasada' : 'atrasadas'}` : '';
    const soma = ab.reduce((x, t) => x + durDe(t), 0);
    $('#tarSub').innerHTML = !ab.length ? 'nada aberto aqui' : est.vista === 'inbox' ? 'escolha uma área e a nota sai daqui' : `levam <b>${minTxt(soma)}</b>${feitas ? ` · ${feitas} de ${itens.length} feitas` : ''}`;
    const areas = Object.keys(A.NOMES), base = est.vista === 'inbox' ? conj(est.ts, 'todas') : todos, cabe = t => !est.cabe || durDe(t) <= est.cabe;
    const peca = (id, ts) => { const v = ts.filter(cabe), a = v.filter(t => !t.feita); return { id, txt: A.NOMES[id] ?? 'Inbox', rot: `${v.length - a.length} de ${v.length}`, abertas: a.length, frac: v.length ? (v.length - a.length) / v.length : 0, total: ts.length, atraso: a.some(t => t.atraso), ativa: est.areaF === id, attr: `data-area="${id}"`, cls: 'area21' }; };
    const l = areas.map(a => peca(a, base.filter(t => t.area === a))).filter(x => x.total);
    if (est.vista === 'inbox') l.unshift({ ...peca('inbox', todos), rot: 'para organizar' });
    areasV.por(l.length ? l : areas.map(a => peca(a, [])), entrada);
    const abertas = todos.filter(t => !t.feita && (!est.areaF || t.area === est.areaF || est.areaF === 'inbox')), quais = m => abertas.filter(t => durDe(t) <= m);
    I.azulejos($('#cabeLista'), [...[15, 30, 60].map((m, i) => { const q = quais(m); return { id: `m${m}`, t: [0, 2, 2][i], attr: `data-cabe="${m}"`, num: `${m}<small>min</small>`, nome: q.length === 1 ? 'cabe uma' : q.length ? `cabem ${q.length}` : 'não cabe nada', freq: q[0]?.titulo ?? 'pegue mais tempo', ok: est.cabe === m ? '✓' : '', on: est.cabe === m, rotulo: `${m} minutos` }; }),
      { id: 'tudo', t: 0, attr: 'data-cabe="0"', num: minTxt(abertas.reduce((x, t) => x + durDe(t), 0)).replace(/ min/, '<small>min</small>'), nome: 'tudo que falta', freq: est.cabe ? 'tirar o limite' : 'sem limite', ok: est.cabe ? '' : '✓' }]);
  }
  function escolherArea(id) { est.areaF = est.areaF === id ? null : id; est.sel = null; fecharFicha(); renderLista(true); }

  function faiscas(el, cor = 'var(--tinta)') {
    if (R.REDUZ) return;
    const r = el.getBoundingClientRect();
    for (let i = 0; i < 12; i++) {
      const f = document.createElement('i');
      f.className = 'faisca';
      f.style.background = cor;
      f.style.left = r.left + r.width / 2 + 'px';
      f.style.top = r.top + r.height / 2 + 'px';
      document.body.append(f);
      const a = Math.random() * Math.PI * 2, d = 24 + Math.random() * 46, s = 2 + Math.random() * 6;
      f.style.width = f.style.height = s + 'px';
      f.animate([{ transform: 'translate(-50%,-50%)', opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(a) * d}px), calc(-50% + ${Math.sin(a) * d + 18}px)) rotate(${Math.random() * 180}deg)`, opacity: 0 }], { duration: 600 + Math.random() * 300, easing: 'cubic-bezier(.2,.8,.3,1)' }).finished.then(() => f.remove());
    }
  }

  function alternar(id) {
    const t = est.ts.find(x => x.id === id);
    if (!t) return;
    t.feita = !t.feita;
    if (foco?.id === id) foco = null;
    pulo = 0;
    if (t.feita) { areasV.pulso(); diaV.pulso(); }
    const linha = $(`.tarefa[data-id="${id}"]`);
    if (linha) {
      linha.classList.toggle('feita', t.feita);
      if (t.feita) faiscas($('.check', linha));
    }
    renderContador();
    renderTudoMenosLista();
    if (est.ficha === id) abrirFicha(id, false);
    setTimeout(() => {
      const antes = A.fotografar('#lista .tarefa');
      renderLista();
      A.flip(antes, '#lista .tarefa');
    }, 650);
    R.aviso(t.feita ? 'concluída' : 'reaberta', { acao: 'desfazer', aoAgir: () => alternar(id) });
  }

  const AREAS = Object.keys(A.NOMES);

  function abrirFicha(id, animar = true) {
    const t = est.ts.find(x => x.id === id);
    if (!t) return;
    est.ficha = id; est.sel = id;
    $$('#lista .tarefa').forEach(l => l.classList.toggle('sel', l.dataset.id === id));
    const f = $('#ficha');
    f.innerHTML = `
      <div class="faixa"><span>tarefa · <b data-decifra>${t.feita ? 'concluída' : 'aberta'}</b></span><button class="fechar" data-fechar aria-label="fechar">×</button></div>
      <span class="ficha-area mono" data-entra><i></i>${esc(t.area ? A.NOMES[t.area] : 'inbox')}${t.projeto ? ' · ' + esc(A.PROJETO) : ''}</span>
      <h3 class="ficha-titulo" contenteditable="plaintext-only" spellcheck="false" data-entra>${esc(t.titulo)}</h3>
      <p class="ficha-nota" contenteditable="plaintext-only" data-entra>${esc(t.nota ?? '')}</p>
      ${(t.adiada ?? 0) >= 3 && !t.feita ? `<p class="f-aviso" data-entra><b>adiada ${t.adiada} vezes.</b> quebre em passos, marque uma hora ou desista dela.</p>` : ''}
      <div class="f18" data-entra>
        <span class="mono">quando</span><div class="ficha13-chips">${[[0, 'hoje'], [1, 'amanhã'], [7, '+7 dias'], ['', 'sem data']].map(([v, r]) => `<button class="${(offTarefa(t) ?? '') === v ? 'on' : ''}" data-tq="${v}">${r}</button>`).join('')}${(o => `<button class="${o != null && ![0, 1, 7].includes(o) ? 'on' : ''}" data-calabre aria-expanded="${est.cal != null}">${o != null && ![0, 1, 7].includes(o) ? rotDia(o) : 'outro dia'}</button>`)(offTarefa(t))}<input type="time" id="tHora" aria-label="hora" value="${t.hora ?? ''}">${calendarioFicha(t)}</div>
        <span class="mono">onde</span><div class="ficha13-chips">${AREAS.map(a => `<button class="${t.area === a ? 'on' : ''}" data-ta="${a}">${esc(A.NOMES[a])}</button>`).join('')}</div>
        <span class="mono">repete</span><div class="ficha13-chips"><button class="${t.repete ? '' : 'on'}" data-tr="0">não</button><button class="${t.repete ? 'on' : ''}" data-tr="1">toda semana</button></div>
        <span class="mono">passos</span><div class="f-passos">${(t.passos ?? []).map((p, i) => `<button class="${p.ok ? 'feita' : ''}" data-passo="${i}"><span class="check">${CHECK}</span><span class="titulo">${esc(p.t)}</span></button>`).join('')}<form id="fPasso"><input name="p" placeholder="o primeiro passo, bem pequeno" aria-label="novo passo" autocomplete="off"></form></div>
      </div>
      <div class="ficha-pe" data-entra>
        <button class="pilula" data-acao="concluir"><span class="pilula-ic">${t.feita ? '↺' : '✓'}</span><span data-rola>${t.feita ? 'Reabrir' : 'Concluir'}</span><span class="mono pilula-hora">x</span></button>
        <button class="circulo" data-acao="duplicar" title="duplicar (d)">⧉</button>
        <button class="circulo" data-acao="excluir" title="excluir (⌫)">⌫</button>
      </div>`;
    R.rola(f);
    $('#t-tarefas').classList.add('com-ficha');
    f.classList.add('aberta');
    f.setAttribute('aria-hidden', 'false');
    if (animar) R.revela(f); else f.classList.add('entrou');
    $('.ficha-titulo', f).addEventListener('input', e => {
      t.titulo = e.target.textContent;
      const l = $(`.tarefa[data-id="${id}"] .titulo`);
      if (l) l.textContent = t.titulo;
    });
    $('.ficha-nota', f).addEventListener('input', e => { t.nota = e.target.textContent; });
  }

  function fecharFicha(silencioso = false) {
    est.cal = null;
    if (!est.ficha && silencioso) return;
    est.ficha = null;
    const f = $('#ficha');
    f.classList.remove('aberta');
    f.setAttribute('aria-hidden', 'true');
    $('#t-tarefas').classList.remove('com-ficha');
  }

  function acaoFicha(acao) {
    const t = est.ts.find(x => x.id === est.ficha);
    if (!t) return;
    if (acao === 'concluir') alternar(t.id);
    if (acao === 'duplicar') {
      const c = { ...t, id: `c${++novo}`, feita: false };
      est.ts.splice(est.ts.indexOf(t) + 1, 0, c);
      renderLista(); renderTudoMenosLista(); abrirFicha(c.id);
      R.aviso('duplicada');
    }
    if (acao === 'excluir') {
      const i = est.ts.indexOf(t);
      est.ts.splice(i, 1);
      fecharFicha();
      const antes = A.fotografar('#lista .tarefa');
      renderLista(); A.flip(antes, '#lista .tarefa'); renderTudoMenosLista();
      R.aviso('excluída', { acao: 'desfazer', aoAgir: () => { est.ts.splice(i, 0, t); renderLista(); renderTudoMenosLista(); } });
    }
  }

  function moverSel(passo) {
    const ids = $$('#lista .tarefa').map(l => l.dataset.id);
    if (!ids.length) return;
    let i = ids.indexOf(est.sel);
    i = i < 0 ? 0 : Math.max(0, Math.min(ids.length - 1, i + passo));
    est.sel = ids[i];
    $$('#lista .tarefa').forEach(l => l.classList.toggle('sel', l.dataset.id === est.sel));
    $(`.tarefa[data-id="${est.sel}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    if (est.ficha) abrirFicha(est.sel, false);
  }

  /* ---------- CORPO ---------- */
  const ritmoAgora = () => Math.max(0, Math.min(1, (agoraMin() - 360) / 960));
  function garrafaAgua(entrada) {
    let soma = 0;
    const copos = est.copos.map(c => { const de = soma / est.meta; soma += c.ml; return { de, ate: soma / est.meta, rot: c.hora, txt: `${c.ml} ml`, cls: 'copo21' }; }), r = ritmoAgora();
    agua.nivel(soma / est.meta, [...copos, { de: r, ate: r, ritmo: true, rot: 'era pra ter', txt: `${litros(r * est.meta)} l`, cls: 'agora' }, { de: 1, ate: 1, meta: true, rot: 'meta', txt: `${litros(est.meta)} l` }], r, entrada);
  }
  function renderAgua(entrada = false) {
    const total = totalAgua(), falta = est.meta - total, r = ritmoAgora() * est.meta, resta = Math.max(0, 1320 - agoraMin()), n = Math.ceil(falta / 250);
    R.conta($('#aguaNum'), total, { fmt: litros, de: entrada ? 0 : undefined, dur: entrada ? 1400 : 900 });
    $('#aguaMeta').textContent = `de ${litros(est.meta)}`;
    $('#aguaSub').innerHTML = falta <= 0 ? '<b>meta batida</b> · o resto é lucro' : `faltam <b>${n} ${n === 1 ? 'copo' : 'copos'}</b>${resta > 30 ? ` · um a cada <b>${minTxt(Math.max(10, Math.round(resta / n / 5) * 5))}</b> até 22h` : ''}`;
    $('#coposN').textContent = 'o que entrou'; $('#coposT').textContent = `${INT.format(total)} ml`;
    $('#coposLista').innerHTML = est.copos.map((c, i) => `<div class="g18"><span class="g18-n">${c.hora}</span>${segs(c.ml / 1000, 12, entrada, 'entra')}<b>${c.ml} ml</b><span class="mono">${Math.round(c.ml / est.meta * 100)}%</span><button class="g18-t" data-tiracopo="${i}" aria-label="remover o copo das ${c.hora}" title="remover">×</button></div>`).reverse().join('') || '<p class="mono filtro13">nenhum copo ainda</p>';
    if (entrada) acender($('#t-corpo'));
    $('#ritmoTxt').innerHTML = total >= r ? `<b>${litros(total - r)} l</b> à frente` : `<b class="sinal-t">${litros(r - total)} l</b> atrás`;
    $('#ultimaHora').textContent = est.copos.length ? `última ${est.copos[est.copos.length - 1].hora}` : 'nenhum copo';
    grafico(entrada);
    garrafaAgua(entrada);
  }

  function grafico(entrada) {
    const svg = $('#aguaGrafico');
    const ini = 6 * 60, fim = 22 * 60, W = 560, H = 140;
    const d = agora(), minAgora = d.getHours() * 60 + d.getMinutes();
    const pts = est.copos.map(c => { const [h, m] = c.hora.split(':').map(Number); return { min: h * 60 + m, ml: c.ml }; }).sort((a, b) => a.min - b.min);
    let linhas = '';
    for (let x = 0; x <= W; x += 4) {
      const min = ini + x / W * (fim - ini);
      const acum = pts.filter(p => p.min <= min).reduce((s, p) => s + p.ml, 0);
      const ideal = (min - ini) / (fim - ini) * est.meta;
      const futuro = min > minAgora;
      const h = futuro ? 6 : Math.max(4, Math.min(1.1, acum / est.meta) * H);
      const cor = futuro ? 'var(--futuro)' : acum >= ideal ? 'var(--eletrico)' : 'var(--tinta)';
      linhas += `<line x1="${x}" x2="${x}" y1="${H + 6}" y2="${H + 6 - h}" stroke="${cor}" stroke-width="1.4" ${futuro ? 'stroke-dasharray="1 3"' : ''} style="--k:${x / 4}"/>`;
    }
    const xa = Math.max(0, Math.min(W, (minAgora - ini) / (fim - ini) * W));
    svg.innerHTML = `<line x1="0" y1="${H + 6}" x2="${W}" y2="${H + 6 - H * 1}" stroke="var(--tinta)" stroke-width="1" stroke-dasharray="3 4" opacity=".5"/>${linhas}<line x1="${xa}" x2="${xa}" y1="-4" y2="${H + 8}" stroke="var(--sinal)" stroke-width="1.2"/><path d="M${xa} -4h.01" stroke="var(--sinal)" stroke-width="9" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`;
    if (entrada && !R.REDUZ) $$('line[style]', svg).forEach((l, i) => l.animate([{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }], { duration: 700, delay: i * 4, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'backwards' }));
    $$('line[style]', svg).forEach(l => { l.style.transformOrigin = `0 ${H + 6}px`; l.style.transformBox = 'view-box'; });
  }

  function beber(ml, origem) {
    const c = { hora: hhmm(), ml };
    est.copos.push(c);
    renderAgua();
    renderTudoMenosLista();
    agua.respingo(ml);
    if (origem) faiscas(origem, 'var(--eletrico)');
    R.aviso(`+${ml} ml · ${litros(totalAgua())} l`, { tom: 'agua', acao: 'desfazer', aoAgir: () => { est.copos.splice(est.copos.indexOf(c), 1); renderAgua(); renderTudoMenosLista(); } });
  }

  let agua, marca, cartaoV, preV, diaV, mesV, areasV, rodaV, moedasV, cestaV;

  const ICONES = [
    '<svg viewBox="0 0 24 24"><path d="M4 14h16M6 14l1.5 6h9L18 14M9 10c0-2 1-3 3-3s3 1 3 3M12 4v3"/></svg>',
    '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/></svg>',
    '<svg viewBox="0 0 24 24"><path d="M12 21c-4-3-7-6-7-10a7 7 0 0 1 14 0c0 4-3 7-7 10z"/><path d="M12 8v6M9 11h6"/></svg>',
  ];
  function renderHabitos() {
    const tiles = $('#tiles');
    if (tiles.children.length !== est.habitos.length) {
      tiles.innerHTML = est.habitos.map((h, i) => `<button class="tile t${[0, 2, 2, 0][i % 4]}" data-hab="${h.id}" data-entra><i class="tinta"></i><span class="ok">✓</span>${ICONES[i % 3]}<div><b><span class="serie">${h.serie}</span><small>d</small></b><span class="nome">${esc(h.titulo)}</span><span class="mono freq">${esc(h.freq)}</span></div></button>`).join('');
    }
    const risco = agoraMin() >= 1080 ? est.habitos.filter(h => !h.feita).sort((a, b) => b.serie - a.serie)[0] : null;
    est.habitos.forEach((h, i) => { const l = $(`#tiles [data-hab="${h.id}"]`); if (!l) return; l.classList.toggle('feito', !!h.feita); const base = [0, 2, 2, 0][i % 4]; l.classList.remove('t0', 't1', 't2'); l.classList.add(`t${h === risco ? 1 : base}`); $('.freq', l).textContent = h === risco ? 'perde a série hoje' : h.freq; });
    $('#habConta').textContent = `${habFeitos()}/${est.habitos.length}`;
    const hash = x => [...x].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7), dias = [-6, -5, -4, -3, -2, -1, 0], fez = (h, off) => off === 0 || h.nova ? off === 0 && !!h.feita : -off < h.serie + (h.feita ? 0 : 1) || hash(h.id + off) % 3 > 0;
    let feitos = 0;
    $('#semanaHab').innerHTML = est.habitos.map(h => { const ds = dias.map(o => fez(h, o)), n = ds.filter(Boolean).length; feitos += n; return `<div class="g18"><button class="g18-n" data-edhab="${h.id}" title="editar">${esc(h.titulo)}</button><span class="segs">${ds.map((x, i) => `<i class="${x ? 'on' : ''} ${i === 6 && !x ? 'agora21' : ''}" title="${rotDia(dias[i])}"></i>`).join('')}</span><b>${n} de 7</b><button class="g18-t" data-hab="${h.id}" aria-label="${h.feita ? 'desmarcar' : 'marcar'} ${esc(h.titulo)}">${h.feita ? '×' : '✓'}</button></div>`; }).join('');
    $('#habPct').textContent = `${Math.round(feitos / (est.habitos.length * 7) * 100)}%`;
    const rec = est.habitos.reduce((a, b) => b.serie > a.serie ? b : a);
    R.conta($('#recordeNum'), rec.serie);
    $('#recordeNome').textContent = `${rec.titulo} · maior série`;
  }

  function marcarHabito(id, ev) {
    const h = est.habitos.find(x => x.id === id);
    const tile = $(`#tiles [data-hab="${id}"]`);
    const b = tile.getBoundingClientRect();
    const tinta = $('.tinta', tile);
    tinta.style.left = (ev ? ev.clientX - b.left : b.width / 2) + 'px';
    tinta.style.top = (ev ? ev.clientY - b.top : b.height / 2) + 'px';
    h.feita = !h.feita;
    h.serie += h.feita ? 1 : -1;
    R.conta($('.serie', tile), h.serie, { de: h.serie + (h.feita ? -1 : 1), dur: 600 });
    if (h.feita) faiscas(tile);
    renderHabitos();
    renderTudoMenosLista();
  }

  /* ---------- DINHEIRO ---------- */
  const DVS = [['extrato', 'extrato'], ['gastos', 'para onde vai'], ['previsao', 'previsão'], ['cartao', 'cartão'], ['fixas', 'contas fixas']];
  let dv = 'extrato', busca13 = '', recorte = 'tudo', simula = 0, corte = { restaurante: 2 }, editaRec = null;
  const CATS = ['mercado', 'moradia', 'transporte', 'saúde', 'restaurante', 'lazer', 'assinaturas'];
  const nomeConta = id => est.contas.find(c => c.id === id)?.nome ?? id;
  const rotDia = off => { const d = agora(); if (off === 0) return 'hoje'; if (off === -1) return 'ontem'; if (off === 1) return 'amanhã'; const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() + off); return `${dois(x.getDate())} ${MESES_C[x.getMonth()]}`; };
  const classeDe = l => l.classe ?? (est.corta.includes(l.cat) ? 'corta' : 'precisa');
  const ehGasto = l => l.valor < 0 && !l.de;
  const gastoNoDia = off => est.lanc.filter(l => l.dia === off && ehGasto(l)).reduce((s, l) => s - l.valor, 0);
  const fatura = (k = 0) => est.parcelas.filter(p => p.atual + k <= p.de).reduce((s, p) => s + p.valor, 0) + (k ? 0 : est.lanc.filter(l => l.conta === 'k').reduce((s, l) => s - l.valor, 0));
  const VENCE = 16;
  function eventos() {
    const d = agora(), lista = [];
    for (let off = 0; off <= 35; off++) {
      const dia = new Date(d.getFullYear(), d.getMonth(), d.getDate() + off).getDate();
      est.recorrentes.forEach(r => { if (r.ativa && r.dia === dia) lista.push({ id: `${r.id}@${off}`, off, desc: r.desc, valor: r.valor, cat: r.cat }); });
      est.dividas.forEach(x => { if (x.off === off) lista.push({ id: `${x.id}@${off}`, off, desc: x.desc, valor: -x.valor }); });
      if (off === VENCE && fatura()) lista.push({ id: `fatura@${off}`, off, desc: 'fatura do cartão', valor: -fatura() });
    }
    return lista.filter(e => !est.pagos.includes(e.id));
  }
  function serie() {
    let s = saldoConta('c') - simula;
    const ev = eventos();
    return Array.from({ length: 36 }, (_, off) => { const hoje = ev.filter(e => e.off === off); s += hoje.reduce((t, e) => t + e.valor, 0); return { off, saldo: s, ev: hoje }; });
  }
  function livre() {
    const ps = serie(), sal = ps.findIndex(p => p.off > 0 && p.ev.some(e => e.valor > 0)), fim = sal < 0 ? 35 : sal;
    return { valor: Math.min(...ps.slice(0, Math.max(1, fim)).map(p => p.saldo)), off: fim };
  }
  function pagar(id) {
    const e = eventos().find(x => x.id === id);
    if (!e) return;
    const divida = est.dividas.find(x => id.startsWith(x.id + '@')), l = { id: `l${++novo}x`, dia: 0, desc: e.desc, cat: e.valor > 0 ? 'renda' : e.cat ?? null, valor: e.valor, conta: 'c', novo: true };
    est.pagos.push(id);
    if (divida || id.startsWith('fatura')) est.ajustes.c += e.valor; else est.lanc.unshift(l);
    if (divida) est.dividas.splice(est.dividas.indexOf(divida), 1);
    atualizarDinheiro();
    R.aviso(`${e.valor > 0 ? 'recebido' : 'pago'} · ${e.desc}`, { acao: 'desfazer', aoAgir: () => { est.pagos.splice(est.pagos.indexOf(id), 1); if (divida || id.startsWith('fatura')) est.ajustes.c -= e.valor; else est.lanc.splice(est.lanc.indexOf(l), 1); if (divida) est.dividas.push(divida); atualizarDinheiro(); } });
  }
  function receber(quem) {
    const ls = est.lanc.filter(l => l.de === quem && !l.voltou), soma = ls.reduce((s, l) => s - l.valor, 0);
    ls.forEach(l => { l.voltou = true; }); est.ajustes.c += soma;
    atualizarDinheiro();
    R.aviso(`${quem} devolveu ${brl(soma)}`, { acao: 'desfazer', aoAgir: () => { ls.forEach(l => { l.voltou = false; }); est.ajustes.c -= soma; atualizarDinheiro(); } });
  }

  function arco(svg, frac, { entrada = false, alto = .8 } = {}) {
    const N = 48, cx = 150, cy = 160;
    if (!svg.dataset.pronto) {
      svg.setAttribute('viewBox', '0 0 300 170');
      svg.innerHTML = Array.from({ length: N }, (_, i) => { const a = Math.PI + i / (N - 1) * Math.PI, r = i % 6 ? 112 : 104; return `<line x1="${cx + r * Math.cos(a)}" y1="${cy + r * Math.sin(a)}" x2="${cx + 142 * Math.cos(a)}" y2="${cy + 142 * Math.sin(a)}"/>`; }).join('');
      svg.dataset.pronto = '1';
    }
    const on = Math.round(Math.max(0, Math.min(1, frac)) * N);
    $$('line', svg).forEach((l, i) => {
      if (entrada) l.classList.remove('on', 'alto');
      setTimeout(() => { l.classList.toggle('on', i < on); l.classList.toggle('alto', i < on && i >= N * alto); }, entrada ? i * 22 : 0);
    });
  }
  const segs = (frac, n, entrada, alto) => { const on = Math.round(Math.max(0, Math.min(1, frac)) * n); return `<span class="segs">${Array.from({ length: n }, (_, k) => { const c = k < on ? `on ${alto === true ? 'alto' : alto || ''}` : ''; return `<i style="--k:${k}" class="${entrada ? '' : c}" data-on="${c}"></i>`; }).join('')}</span>`; };
  const acender = raiz => requestAnimationFrame(() => setTimeout(() => $$('.segs i[data-on]', raiz).forEach(i => { i.className = i.dataset.on; }), 260));
  const valorTxt = v => `${v > 0 ? '+' : '−'}${brl(v)}`;
  function grande(id, v, entrada) {
    const el = $(`#${id}`), txt = n => (v < 0 ? '−' : '') + INT.format(Math.round(n)), n = Math.floor(Math.abs(v) / 100);
    el.style.setProperty('--n', txt(n).length);
    R.conta(el, n, { fmt: txt, de: entrada ? 0 : undefined, dur: entrada ? 1400 : 900 });
    const c = $(`#${id}C`); if (c) c.textContent = `,${dois(Math.abs(v) % 100)} reais`;
  }

  function renderLateralD() {
    const l = livre(), n = { extrato: est.lanc.length, gastos: `${metasPct()}%`, previsao: rotDia(l.off), cartao: INT.format(Math.round(fatura() / 100)), fixas: est.recorrentes.filter(r => r.ativa).length };
    $('#dvs').innerHTML = DVS.map(([k, t]) => `<li><button class="${k === dv ? 'ativa' : ''}" data-dv="${k}"><span data-rola>${t}</span><span class="n">${n[k]}</span></button></li>`).join('');
    const det = { c: 'no banco', v: 'só mercado', k: `vence ${rotDia(VENCE)}`, r: 'guardado' };
    I.azulejos($('#dcontas'), est.contas.map((c, i) => ({ id: c.id, t: c.id === 'k' && (VENCE <= 3 || fatura() > saldoConta('c')) ? 1 : [0, 2, 2, 0][i], attr: `data-filtro="${c.id}"`, icone: IC24[{ c: 'moeda', v: 'sacola', k: 'cartao', r: 'escudo' }[c.id]], num: `${saldoConta(c.id) < 0 ? '−' : ''}${NUM.format(Math.abs(saldoConta(c.id)) / 100)}`, nome: c.nome, freq: det[c.id], on: est.filtro === c.id, ok: est.filtro === c.id ? '✓' : '' })));
    R.rola($('#dvs'));
  }

  function renderDinheiro(entrada = false) {
    renderLateralD();
    $$('.dv').forEach(s => { s.hidden = s.dataset.secao !== dv; });
    ({ extrato: vExtrato, gastos: vGastos, previsao: vPrevisao, cartao: vCartao, fixas: vFixas })[dv](entrada);
    if (entrada) acender($(`[data-secao="${dv}"]`));
    est.lanc.forEach(l => { delete l.novo; });
  }
  function irDv(nova) {
    if (nova === dv) return;
    est.selL = null; if (nova !== 'extrato') est.filtro = null;
    const desce = DVS.findIndex(x => x[0] === nova) > DVS.findIndex(x => x[0] === dv);
    const trocar = () => { dv = nova; history.replaceState(null, '', `#dinheiro/${dv}`); renderDinheiro(true); R.revela($(`[data-secao="${dv}"]`)); };
    document.body.dataset.sentido = desce ? 'desce' : 'sobe';
    if (document.startViewTransition && !R.REDUZ) { document.body.classList.add('troca-dv'); document.startViewTransition(trocar).finished.finally(() => document.body.classList.remove('troca-dv')); } else trocar();
  }

  function vExtrato(entrada) {
    grande('saldoNum', saldo(), entrada);
    const lv = livre(), conta = saldoConta('c'), solto = Math.max(0, lv.valor), pct = metasPct();
    $('#extSub').innerHTML = lv.valor < 0 ? `vai faltar <b>${brl(lv.valor)}</b> até ${rotDia(lv.off)}` : `dá <b>${brl(Math.floor(lv.valor / Math.max(1, lv.off)))} por dia</b> até ${rotDia(lv.off)}`;
    const lin = (nome, f, cor, v, p, a) => `<div class="g18"><button class="g18-n" ${a}>${esc(nome)}</button>${segs(f, 24, entrada, cor)}<b>${brl(v)}</b><span class="mono ${cor === 'alto' ? 'vermelho' : ''}">${p}%</span><button class="g18-t" ${a} aria-label="ver ${esc(nome)}">↗</button></div>`;
    const parte = v => Math.round(v / (conta || 1) * 100);
    $('#extListas').innerHTML = `<section><header><span class="mono">na conta</span><b>${conta < 0 ? '−' : ''}${brl(conta)}</b></header>${lin('livre', solto / (conta || 1), 'entra', solto, parte(solto), 'data-dv="previsao"')}${lin('já tem dono', (conta - solto) / (conta || 1), '', conta - solto, parte(conta - solto), 'data-dv="fixas"')}</section><section><header><span class="mono">metas do mês</span><b>${pct}%</b></header>${est.metas.slice().sort((a, b) => gastoCat(b.cat) / b.meta - gastoCat(a.cat) / a.meta).map(m => { const p = gastoCat(m.cat) / m.meta; return lin(m.cat, p, p >= .9 ? 'alto' : '', gastoCat(m.cat), Math.round(p * 100), `data-vercat="${esc(m.cat)}"`); }).join('')}</section>`;
    vRoda(entrada);
    const RC = { tudo: () => true, saídas: l => l.valor < 0, entradas: l => l.valor > 0, 'me devem': l => l.de && !l.voltou, 'sem categoria': l => l.valor < 0 && !l.cat };
    $('#recortes').innerHTML = Object.keys(RC).map(r => `<button class="${r === recorte ? 'on' : ''}" data-recorte="${r}">${r}${r === 'sem categoria' || r === 'me devem' ? ` · ${est.lanc.filter(RC[r]).length}` : ''}</button>`).join('');
    const q = semAcento(busca13.toLowerCase());
    const lista = est.lanc.filter(l => (!est.filtro || l.conta === est.filtro) && (!est.catF || l.cat === est.catF) && RC[recorte](l) && (!q || semAcento(`${l.desc} ${l.cat ?? ''} ${NUM.format(Math.abs(l.valor) / 100)}`.toLowerCase()).includes(q)));
    const grupos = new Map(); lista.forEach(l => { if (!grupos.has(l.dia)) grupos.set(l.dia, []); grupos.get(l.dia).push(l); });
    const vem = !est.filtro && !est.catF && recorte === 'tudo' && !q ? eventos().filter(e => e.off <= 7) : [];
    const topo = $('#extrato').scrollTop, filtros = [est.filtro && nomeConta(est.filtro), est.catF].filter(Boolean);
    $('#extrato').innerHTML = (filtros.length ? `<p class="mono filtro13">só ${esc(filtros.join(' e '))} <button data-limpa>× tirar filtro</button></p>` : '')
      + (vem.length ? `<p class="dia-rot" data-off="1">nos próximos 7 dias</p>${vem.map(e => `<div class="lin18 vem"><b>${esc(e.desc)}<small>${rotDia(e.off)}</small></b><button class="p-bt" data-pagar="${e.id}">${e.valor > 0 ? 'recebi' : 'paguei'}</button><span class="lanc-valor ${e.valor > 0 ? 'mais' : ''}">${valorTxt(e.valor)}</span></div>`).join('')}` : '')
      + ([...grupos.keys()].sort((a, b) => b - a).map(off => `<p class="dia-rot" data-off="${off}">${rotDia(off)}<span>${gastoNoDia(off) ? '−' + brl(gastoNoDia(off)) : ''}</span></p>${grupos.get(off).map(l => `<div class="lin18 ${l.novo ? 'novo' : ''} ${est.selL === l.id ? 'sel' : ''}" data-lanc="${l.id}" tabindex="0" role="button"><b>${esc(l.desc)}${l.de ? `<small class="${l.voltou ? '' : 'deve'}">${esc(l.de)} ${l.voltou ? 'devolveu' : 'deve'}</small>` : ''}${l.rec ? '<small>↻</small>' : ''}</b>${l.valor > 0 ? '<span class="mono cat">entrada</span>' : `<select class="mono cat ${l.cat ? '' : 'falta'}" data-catde="${l.id}" aria-label="categoria de ${esc(l.desc)}"><option value="">categoria?</option>${CATS.map(c => `<option${c === l.cat ? ' selected' : ''}>${c}</option>`).join('')}</select>`}<span class="lanc-valor ${l.valor > 0 ? 'mais' : ''}">${valorTxt(l.valor)}</span></div>`).join('')}`).join('') || '<p class="mono filtro13">nada com esse filtro</p>');
    $('#extrato').scrollTop = topo;
    const ficha = est.lanc.find(l => l.id === est.selL);
    $('#tab18').classList.toggle('com-ficha', !!ficha);
    $('#ficha13').hidden = !ficha;
    if (ficha) renderFicha13(ficha);
  }

  const rodaTexto = d => { $('#rodaPeca').setAttribute('aria-valuenow', d.dia); $('#rodaPeca').setAttribute('aria-valuetext', d.fala); $('#rodaDia').textContent = d.fala; };
  const marcaDia = off => $$('#extrato [data-off]').forEach(x => x.classList.toggle('foco', Number(x.dataset.off) === off));
  function vRoda(entrada) {
    const d = agora(), hoje = d.getDate(), dias = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(), ev = eventos(), k = v => INT.format(Math.round(Math.abs(v) / 100));
    const lista = Array.from({ length: dias }, (_, i) => {
      const off = i + 1 - hoje, gastou = off <= 0 ? gastoNoDia(off) : 0, veio = off <= 0 ? est.lanc.filter(l => l.dia === off && l.valor > 0).reduce((s, l) => s + l.valor, 0) : 0, vem = off > 0 ? ev.filter(e => e.off === off).reduce((s, e) => s + e.valor, 0) : 0;
      const tipo = off === 0 ? 'hoje' : off > 0 ? vem > 0 ? 'entra' : vem < 0 ? 'vem' : 'nada' : veio > gastou ? 'entra' : gastou ? 'saiu' : 'nada', v = off > 0 ? Math.abs(vem) : Math.max(gastou, veio), mais = tipo === 'entra';
      return { off, dia: i + 1, v, tipo, rot: v ? `${mais ? '+' : '−'}${k(v)}` : '', fala: `${rotDia(off)} · ${!v ? off > 0 ? 'nada marcado' : 'nada gasto' : off > 0 ? `${mais ? 'entra' : 'sai'} ${brl(v)}` : `${mais ? 'entrou' : 'saiu'} ${brl(v)}`}` };
    });
    rodaV.por(lista, hoje - 1, entrada);
    rodaTexto(lista[rodaV.estado().foco] && !entrada ? lista[rodaV.estado().foco] : lista[hoje - 1]);
    if (est.lanc.some(l => l.novo)) rodaV.ir(hoje - 1);
  }

  function renderFicha13(l) {
    const rec = l.rec && est.recorrentes.find(r => r.id === l.rec), cl = classeDe(l), quem = [...new Set(est.lanc.map(x => x.de).filter(Boolean))];
    const linha = (rot, html) => `<div class="ficha13-linha"><span class="mono">${rot}</span><div class="ficha13-chips">${html}</div></div>`;
    const ch = (attr, v, t, on) => `<button class="${on ? 'on' : ''}" data-${attr}="${esc(v)}">${esc(t)}</button>`;
    $('#ficha13').innerHTML = `
      <div class="ficha13-topo"><span class="mono">${rotDia(l.dia)}</span><button class="fechar" data-fechar aria-label="fechar">×</button></div>
      <div class="ficha13-valor ${l.valor > 0 ? 'mais' : ''}"><span>${l.valor > 0 ? '+' : '−'}R$</span><input data-campo="valor" aria-label="valor" value="${NUM.format(Math.abs(l.valor) / 100)}" inputmode="decimal"></div>
      <input class="ficha13-desc" data-campo="desc" aria-label="descrição" value="${esc(l.desc)}" spellcheck="false">
      ${l.valor < 0 ? linha('era', ch('fcl', 'precisa', 'necessário', cl === 'precisa') + ch('fcl', 'corta', 'dava pra cortar', cl === 'corta')) : ''}
      ${l.valor < 0 ? linha('categoria', CATS.map(c => ch('fcat', c, c, l.cat === c)).join('')) : ''}
      ${linha('conta', est.contas.filter(c => c.id !== 'r').map(c => ch('fconta', c.id, c.nome, l.conta === c.id)).join(''))}
      ${linha('dia', [0, -1, -2, -3].map(o => ch('fdia', o, rotDia(o), l.dia === o)).join(''))}
      ${l.valor < 0 ? linha('devolve', ch('fde', '', 'ninguém', !l.de) + quem.map(q => ch('fde', q, q, l.de === q)).join('')) : ''}
      ${rec ? `<p class="mono ficha13-rec">↻ gerado por <b>${esc(rec.desc)}</b> · todo dia ${rec.dia}</p>` : ''}
      <div class="ficha13-pe mono"><span></span><span><button data-fdup>duplicar</button><button class="perigo" data-fexc>excluir</button></span></div>`;
  }

  const MEDIA = { mercado: 38000, moradia: 110000, transporte: 18500, saúde: 9000, restaurante: 21000, lazer: 16500, assinaturas: 6900 };
  function vGastos(entrada) {
    const total = saidasMes(), ls = est.lanc.filter(ehGasto), de = c => ls.filter(l => classeDe(l) === c).reduce((s, l) => s - l.valor, 0);
    grande('gasNum', total, entrada);
    const linhas = CATS.map(c => ({ c, v: gastoCat(c) })).concat({ c: 'sem categoria', v: ls.filter(l => !l.cat).reduce((s, l) => s - l.valor, 0) }).filter(x => x.v).sort((a, b) => b.v - a.v), max = Math.max(...linhas.map(x => x.v), 1);
    const maior = linhas[0];
    $('#gasSub').innerHTML = `mais em <b>${esc(maior.c)}</b> · ${Math.round(maior.v / total * 100)}% de tudo que saiu`;
    const bloco = (cl, nome) => `<section><header><span class="mono">${nome}</span><b>${brl(de(cl))}</b></header>${linhas.filter(x => (est.corta.includes(x.c) ? 'corta' : 'precisa') === cl).map(x => { const m = MEDIA[x.c], dif = m ? Math.round((x.v / m - 1) * 100) : 0; return `<div class="g18"><button class="g18-n" data-vercat="${esc(x.c)}">${esc(x.c)}</button>${segs(x.v / max, 24, entrada, cl === 'corta')}<b>${brl(x.v)}</b><span class="mono ${dif > 10 ? 'vermelho' : ''}">${m ? `${dif > 0 ? '+' : '−'}${Math.abs(dif)}%` : ''}</span>${m ? `<button class="g18-t" data-troca="${esc(x.c)}" title="mudar de grupo" aria-label="mudar ${esc(x.c)} de grupo">⇅</button>` : '<span></span>'}</div>`; }).join('')}</section>`;
    $('#gasListas').innerHTML = bloco('precisa', 'necessário') + bloco('corta', 'dá pra cortar');
    $('#gasMes').textContent = D.MESES[agora().getMonth()];
    gastos(entrada);
    vCorte(entrada);
  }
  function vCorte(entrada = false) {
    const cs = est.corta.map(c => ({ c, v: gastoCat(c) })).filter(x => x.v), poupa = cs.reduce((s, x) => s + x.v * (corte[x.c] ?? 0) / 4, 0), fixo = est.recorrentes.filter(r => r.ativa && r.valor < 0).reduce((s, r) => s - r.valor, 0) + gastoCat('mercado');
    const res = saldoConta('r'), meses = res / fixo, falta = fixo * 6 - res;
    I.azulejos($('#corteLista'), [...cs.map((x, i) => { const k = corte[x.c] ?? 0; return { id: x.c, t: i % 2 ? 2 : 0, attr: `data-corte="${esc(x.c)}" data-v="${(k + 1) % 5}"`, icone: IC24[x.c === 'restaurante' ? 'garfo' : 'corte'], num: INT.format(Math.round(x.v * (1 - k / 4) / 100)), nome: x.c, freq: k ? `corta ${brl(x.v * k / 4)}` : 'sem corte', ok: k ? `${k * 25}` : '', on: k === 4, rotulo: `cortar ${(k + 1) % 5 * 25}%`, extra: [1, 2, 3, 4].map(n => `<button class="${k >= n ? 'on' : ''}" data-corte="${esc(x.c)}" data-v="${k === n ? 0 : n}" aria-label="cortar ${n * 25}% de ${esc(x.c)}"></button>`).join('') }; }),
      { id: 'reserva', t: 2, attr: 'data-filtro="r"', icone: IC24.escudo, num: `${meses.toFixed(1).replace('.', ',')}<small>mês</small>`, nome: 'na reserva', freq: 'das suas contas' }]);
    R.conta($('#anoNum'), Math.round(poupa * 12 / 100), { fmt: v => INT.format(Math.round(v)), dur: 700 });
    $('#resTxt').textContent = poupa ? `reserva de 6 meses em ${Math.ceil(falta / poupa)} meses` : 'escolha um corte acima';
    const total = saidasMes(), ls = est.lanc.filter(ehGasto), fatias = CATS.map(c => ({ c, v: gastoCat(c) })).concat({ c: 'sem categoria', v: ls.filter(l => !l.cat).reduce((s, l) => s - l.valor, 0) }).filter(x => x.v);
    const grupo = (corta, cor) => fatias.filter(x => est.corta.includes(x.c) === corta).sort((a, b) => b.v - a.v).map(x => { const v = x.v * (corta ? 1 - (corte[x.c] ?? 0) / 4 : 1); return { txt: x.c, rot: '', f: v / total, cor, attr: `data-vercat="${esc(x.c)}"`, cls: 'um' }; });
    moedasV.por([...grupo(false, '--peca'), ...grupo(true, '--sinal')], entrada);
  }

  function vPrevisao(entrada) {
    const ps = serie(), l = livre(), min = ps.reduce((a, b) => b.saldo < a.saldo ? b : a);
    grande('preNum', l.valor, entrada);
    $('#preRot').textContent = l.valor < 0 ? 'vai faltar' : 'livre';
    $('#preSub').innerHTML = `até ${rotDia(l.off)}`;
    $('#simVer').innerHTML = !simula ? 'digite um valor e veja o gráfico mudar' : l.valor < 0 ? `<b class="vermelho">não cabe.</b> faltam ${brl(l.valor)} até ${rotDia(l.off)}` : `<b class="verde">cabe.</b> sobram ${brl(l.valor)} até ${rotDia(l.off)}`;
    preV.por(ps.map(p => ({ v: p.saldo, min: p === min, ev: p.ev.length > 0, entra: p.ev.some(e => e.valor > 0) })), entrada);
    $('#preEixo').innerHTML = [0, 7, 14, 21, 28, 35].map(o => `<span>${rotDia(o)}</span>`).join('');
    let corre = saldoConta('c') - simula;
    $('#preCards').innerHTML = eventos().map(e => { corre += e.valor; return `<article class="tile ${e.valor > 0 ? 'azul' : corre < 0 ? 't2 falta' : 't2'}"><span class="mono">${e.off < 2 ? rotDia(e.off) : `em ${e.off} dias`}</span><div><b>${dois(new Date(agora().getFullYear(), agora().getMonth(), agora().getDate() + e.off).getDate())}</b><span class="nome">${esc(e.desc)}</span><span class="val">${valorTxt(e.valor)}</span><span class="mono freq">fica ${corre < 0 ? '−' : ''}${brl(corre)}</span></div></article>`;; }).join('');
  }
  function dicaPrevisao(e) {
    const g = $('#preCaixa'), b = g.getBoundingClientRect(), off = Math.max(0, Math.min(35, Math.floor((e.clientX - b.left) / (b.width - preV.folga) * 36))), p = serie()[off], d = $('#preDica'); preV.focar(off);
    d.innerHTML = `<span class="mono">${rotDia(off)}</span><b>${p.saldo < 0 ? '−' : ''}${brl(p.saldo)}</b>${p.ev.map(x => `<span>${esc(x.desc)} ${valorTxt(x.valor)}</span>`).join('')}`;
    d.style.left = Math.min(b.width - 210, Math.max(0, (off + .5) / 36 * b.width - 100)) + 'px'; d.classList.add('ve');
  }

  function vCartao(entrada) {
    grande('carNum', fatura(), entrada);
    $('#carVence').textContent = `vence ${rotDia(VENCE)}`;
    const vs = Array.from({ length: 6 }, (_, k) => fatura(k)), max = Math.max(...vs, 1), m = agora().getMonth();
    $('#carBarras').innerHTML = I.linhas(vs, vs.map((_, k) => MESES_C[(m + 1 + k) % 12]), 0, v => INT.format(Math.round(v / 100)), entrada);
    if (entrada) I.subir($('#carBarras'));
    cartaoV.por(vs.map((v, k) => ({ valor: v, rot: MESES_C[(m + 1 + k) % 12], txt: INT.format(Math.round(v / 100)) })).filter(x => x.valor > 0), entrada);
    $('#carParc').innerHTML = est.parcelas.map(p => `<div class="l20 par20"><span>${esc(p.desc)}</span><span class="segs" aria-label="${p.atual} de ${p.de} pagas">${Array.from({ length: p.de }, (_, k) => `<i class="${k < p.atual - 1 ? 'on' : k === p.atual - 1 ? 'on alto' : ''}"></i>`).join('')}</span><span class="lanc-valor">${brl(p.valor)}</span></div>`).join('');
    R.conta($('#parNum'), Math.max(0, ...est.parcelas.map(p => p.de - p.atual + 1)), { de: entrada ? 0 : undefined });
    $('#parFalta').textContent = `faltam ${brl(est.parcelas.reduce((t, p) => t + p.valor * (p.de - p.atual + 1), 0))}`;
    const ds = [...new Set(est.lanc.filter(l => l.de && !l.voltou).map(l => l.de))];
    $('#carDevem').innerHTML = ds.map(q => { const ls = est.lanc.filter(l => l.de === q && !l.voltou); return `<div class="d-c"><span><b>${esc(q)}</b><span class="mono">${esc(ls.map(l => l.desc).join(', '))}</span></span><span class="lanc-valor mais">${brl(ls.reduce((s, l) => s - l.valor, 0))}</span><button class="p-bt" data-receber="${esc(q)}">devolveu</button></div>`; }).join('') || '<p class="mono filtro13">ninguém te deve nada</p>';
  }

  function vFixas(entrada) {
    const at = est.recorrentes.filter(r => r.ativa), sai = at.filter(r => r.valor < 0).reduce((s, r) => s - r.valor, 0), entra = at.filter(r => r.valor > 0).reduce((s, r) => s + r.valor, 0), p = entra ? sai / entra : 1;
    grande('fixNum', sai, entrada);
    $('#fixSubT').innerHTML = `leva <b>${Math.round(p * 100)}%</b> do que entra`;
    $('#fixResumo').innerHTML = `<section><header><span class="mono">por mês</span><b>${brl(entra - sai)}</b></header>${[['entra', 1, 'entra', entra], ['já tem dono', p, '', sai]].map(([n, f, c, v]) => `<div class="g18"><span class="g18-n">${n}</span>${segs(f, 24, entrada, c)}<b>${brl(v)}</b><span class="mono">${Math.round(f * 100)}%</span><span></span></div>`).join('')}</section>`;
    R.conta($('#sobraNum'), Math.round((entra - sai) / 100), { fmt: v => INT.format(Math.round(v)), de: entrada ? 0 : undefined });
    $('#fixSub').textContent = 'reais, antes do resto';
    const dm = agora(), dias = new Date(dm.getFullYear(), dm.getMonth() + 1, 0).getDate();
    mesV.por(est.recorrentes.filter(r => r.valor < 0).sort((a, b) => a.dia - b.dia).map(r => ({ id: r.id, dia: Math.min(r.dia, dias), valor: -r.valor, ativa: r.ativa, txt: r.desc, rot: '', attr: `data-edrec="${r.id}"`, cls: r.ativa ? 'um' : 'um fechado29' })), { entra, livre: entra - sai, dia: dm.getDate() }, entrada);
    $('#fixLista').innerHTML = est.recorrentes.slice().sort((a, b) => a.dia - b.dia).map(r => `<div class="rec13 ${r.ativa ? '' : 'parada'}"><b class="rec13-dia">${dois(r.dia)}</b><button class="rec18-n" data-edrec="${r.id}"><b>${esc(r.desc)}</b></button>${segs(Math.abs(r.valor) / Math.max(...est.recorrentes.map(x => Math.abs(x.valor))), 16, entrada, r.valor > 0 ? 'entra' : '')}<span class="lanc-valor ${r.valor > 0 ? 'mais' : ''}">${valorTxt(r.valor)}</span><button class="rec13-chave ${r.ativa ? 'on' : ''}" role="switch" aria-checked="${r.ativa}" data-rec="${r.id}" aria-label="${esc(r.desc)} ativa"><i></i></button></div>`).join('');
    $('#devoN').textContent = brl(est.dividas.reduce((s, x) => s + x.valor, 0));
    $('#devoLista').innerHTML = est.dividas.map(x => `<div class="d-c"><span><b>${esc(x.desc)}</b><span class="mono">${rotDia(x.off)}</span></span><span class="lanc-valor">${brl(x.valor)}</span><button class="p-bt" data-pagar="${x.id}@${x.off}">paguei</button></div>`).join('') || '<p class="mono filtro13">você não deve nada a ninguém</p>';
  }

  function atualizarDinheiro() { if (rota === 'dinheiro') renderDinheiro(); renderTudoMenosLista(); }

  /* ---------- janelas ---------- */
  function janela(titulo, html, largura = 560) {
    const j = $('#janela'); j.style.width = largura + 'px';
    j.innerHTML = `<p class="faixa"><span>${titulo}</span><button data-jfecha>esc fecha</button></p><div class="j-corpo">${html}</div>`;
    j.classList.add('aberta'); j.setAttribute('aria-hidden', 'false'); $('#veu').classList.add('ativo');
  }
  function janelaRec(id) {
    const r = est.recorrentes.find(x => x.id === id);
    editaRec = id || null;
    janela(r ? 'editar conta fixa' : 'nova conta fixa', `<form id="fRec"><div class="lancar-tipo13"><button type="button" class="${r?.valor > 0 ? '' : 'on'}" data-rtipo="-1">sai</button><button type="button" class="${r?.valor > 0 ? 'on' : ''}" data-rtipo="1">entra</button></div><div class="lancar-valor"><span>R$</span><input name="valor" aria-label="valor" inputmode="numeric" value="${r ? NUM.format(Math.abs(r.valor) / 100) : '0,00'}"></div><input class="lancar-desc" name="desc" placeholder="o que é?" aria-label="nome" value="${esc(r?.desc ?? '')}"><label class="mono j-dia">todo dia <input name="dia" type="number" min="1" max="31" value="${r?.dia ?? agora().getDate()}"></label><div class="lancar-acoes">${r ? '<button type="button" class="btn claro" data-rexc>excluir</button>' : ''}<button class="btn"><span data-rola>Salvar</span> ↗</button></div></form>`, 460);
    R.rola($('#janela')); setTimeout(() => $('#fRec [name=valor]').focus(), 120);
  }
  function janelaFechar() {
    const sobra = abertasHoje(), feitas = doDia().filter(t => t.feita).length;
    janela('plano do dia', `${chipsPlano('fechar')}<div class="j-tot"><b>${dois(feitas)}</b><em>${feitas === 1 ? 'coisa feita' : 'coisas feitas'}</em><span class="mono">${gastoNoDia(0) ? brl(gastoNoDia(0)) + ' gastos' : 'sem gastos'}<br>${litros(totalAgua())} l de água</span></div>${sobra.length ? `<p class="mono d-rot">sobrou isto. para quando?</p>${sobra.map(t => `<div class="d-c"><span><b>${esc(t.titulo)}</b>${(t.adiada ?? 0) >= 3 ? `<span class="mono vermelho">adiada ${t.adiada} vezes</span>` : ''}</span><span class="j-op"><button class="p-bt" data-adia="${t.id}" data-n="1">amanhã</button><button class="p-bt" data-adia="${t.id}" data-n="7">+7 dias</button><button class="p-bt" data-adia="${t.id}" data-n="">sem data</button></span></div>`).join('')}` : '<p class="j-serifa">Nada pendente. Pode descansar.</p>'}<div class="lancar-acoes"><button class="btn" data-jfecha><span data-rola>Encerrar</span></button></div>`, 620);
    R.rola($('#janela'));
  }
  function janelaSemana() {
    const vs = Array.from({ length: 7 }, (_, i) => ({ off: i - 6, v: gastoNoDia(i - 6) })), tot = vs.reduce((s, x) => s + x.v, 0), ant = Array.from({ length: 7 }, (_, i) => gastoNoDia(i - 13)).reduce((a, b) => a + b, 0), max = Math.max(...vs.map(x => x.v), 1), f = eventos().filter(e => e.off <= 7 && e.valor < 0);
    janela('sua semana', `<div class="j-tot"><b>${INT.format(Math.round(tot / 100))}</b><em>reais gastos</em><span class="mono">${brl(tot - ant)} a ${tot > ant ? 'mais' : 'menos'}<br>que na outra semana</span></div><div class="g-barras j-barras">${vs.map((x, k) => `<div class="g-col ${x.off ? '' : 'atual'}" style="--k:${k}"><span class="mono">${INT.format(Math.round(x.v / 100))}</span><i style="height:${x.v / max * 100}%"></i><span class="mono">${DIAS_C[(agora().getDay() + x.off + 7) % 7]}</span></div>`).join('')}</div><p class="mono d-rot">até ${rotDia(7)}</p><p class="j-txt">${est.ts.filter(t => { const o = offTarefa(t); return !t.feita && o !== null && o <= 7; }).length} tarefas e ${brl(f.reduce((s, e) => s + e.valor, 0))} em contas${f.length ? `: ${f.map(e => esc(e.desc)).join(', ')}` : ''}.</p>`);
  }
  const FATURA = [[-1, 'streaming', 'você', 3990], [-2, 'posto da serra', 'rui', 9000], [-2, 'livraria central', 'você', 5490], [-4, 'jantar', 'você', 8400], [-5, 'pizzaria do largo', 'você', 7250], [-6, 'drogaria sol', 'você', 3165], [-6, 'loja 1234', 'você', 5780], [-8, 'mercado do bairro', 'rui', 14380]];
  let linhasF = [];
  function janelaFatura() {
    linhasF = FATURA.map(([dia, desc, quem, v]) => { const ja = est.lanc.some(l => l.desc === desc && l.valor === -v); return { dia, desc, quem, v, ja, vai: !ja, cat: palpite(desc) }; });
    janela('importar fatura', '<div class="solte18"><b>solte o arquivo da fatura aqui</b><span>você confere tudo antes de gravar</span><button class="btn" data-exemplo><span data-rola>Usar exemplo</span></button></div>', 760);
    R.rola($('#janela'));
  }
  function conferir() {
    const v = linhasF.filter(l => l.vai);
    $('#janela .j-corpo').innerHTML = `<p class="j-txt"><b>${v.length} compras novas</b>, ${brl(v.reduce((s, l) => s + l.v, 0))}. ${linhasF.filter(l => l.ja).length} já estavam aqui e ficam de fora.</p><div class="imp18">${linhasF.map((l, i) => `<label class="${l.vai ? '' : 'fora'}"><input type="checkbox" data-imp="${i}" ${l.vai ? 'checked' : ''} ${l.ja ? 'disabled' : ''}><span class="mono">${rotDia(l.dia)}</span><b>${esc(l.desc)}</b><span class="mono">${l.ja ? 'já está aqui' : esc(l.cat ?? 'sem categoria')}</span><span class="mono ${l.quem === 'você' ? '' : 'azul-t'}">${l.quem === 'você' ? 'você' : l.quem + ' devolve'}</span><span class="lanc-valor">${brl(l.v)}</span></label>`).join('')}</div><div class="lancar-acoes"><button class="btn" data-importa ${v.length ? '' : 'disabled'}><span data-rola>Importar ${v.length}</span> ↗</button></div>`;
    R.rola($('#janela'));
  }
  function importar() {
    const ls = linhasF.filter(l => l.vai).map(l => ({ id: `l${++novo}x`, dia: l.dia, desc: l.desc, cat: l.cat, valor: -l.v, conta: 'k', novo: true, ...(l.quem === 'você' ? {} : { de: l.quem }) }));
    est.lanc.unshift(...ls); fecharLancar(); atualizarDinheiro();
    R.aviso(`${ls.length} compras importadas`, { acao: 'desfazer', aoAgir: () => { est.lanc = est.lanc.filter(l => !ls.includes(l)); atualizarDinheiro(); } });
  }

  /* ---------- plano do dia ---------- */
  const plano = { ids: null, aceito: false, fora: [], passo: {} };
  const chipsPlano = m => `<div class="ficha13-chips pl29" role="group" aria-label="plano">${[['agora', 'e agora?'], ['dia', 'seu dia'], ['fechar', 'fechar o dia']].map(([v, r]) => `<button class="${m === v ? 'on' : ''}" data-pl="${v}">${r}</button>`).join('')}</div>`;
  const razoes = t => [t.atraso && `atrasada desde ${t.atraso}`, t.hora && `${minDe(t.hora) < agoraMin() ? 'era às' : 'marcada para'} ${t.hora}`, (t.adiada ?? 0) >= 3 && `adiada ${t.adiada} vezes`, `leva ${minTxt(durDe(t))}`, !t.atraso && !t.hora && 'cabe na folga de hoje'].filter(Boolean);
  const frase = t => { const x = razoes(t).slice(0, 2).join(', '); return x[0].toUpperCase() + x.slice(1) + '.'; };
  function escolhidas() {
    if (plano.ids) return plano.ids;
    const ab = abertasHoje().filter(t => !plano.fora.includes(t.id));
    return ab.sort((a, b) => !!b.atraso - !!a.atraso || (a.hora || '99').localeCompare(b.hora || '99') || durDe(a) - durDe(b)).slice(0, 3).map(t => t.id);
  }
  function encaixe(ids) {
    let m = Math.ceil((agoraMin() + 5) / 15) * 15; const q = {};
    const ts = ids.map(id => est.ts.find(t => t.id === id)).filter(t => t && !t.feita), fixas = ts.filter(t => t.hora && minDe(t.hora) >= agoraMin());
    fixas.forEach(t => { q[t.id] = t.hora; });
    ts.filter(t => !q[t.id]).forEach(t => { const d = durDe(t); let f; while ((f = fixas.find(x => m < minDe(x.hora) + durDe(x) && m + d > minDe(x.hora)))) m = minDe(f.hora) + durDe(f); q[t.id] = m + d <= 1380 ? `${dois(Math.floor(m / 60))}:${dois(m % 60)}` : ''; m += d + 5; });
    return q;
  }
  function abrirPlano(m) { ({ agora: planoAgora, dia: planoDia, fechar: janelaFechar })[m](); }
  const sugerida = () => { const ids = escolhidas(), ts = [...ids.map(id => est.ts.find(t => t.id === id)), ...candidatas()].filter(t => t && !t.feita && !plano.fora.includes(t.id)); return ts[0]; };
  function planoAgora() {
    const t = sugerida();
    if (!t) { janela('plano do dia', `${chipsPlano('agora')}<div class="pl29-vazio"><em>por agora chega</em><p class="j-txt">Aproveite a folga. O que você deixou para depois volta mais tarde.</p></div><div class="lancar-acoes"><button class="btn" data-plvolta><span data-rola>Ver de novo</span></button></div>`, 480); R.rola($('#janela')); return; }
    const d = durDe(t), min = d <= 10 ? 10 : d <= 25 ? 25 : 45, passo = plano.passo[t.id] ?? (t.passos ?? []).find(p => !p.ok)?.t;
    janela('plano do dia', `${chipsPlano('agora')}<h3 class="pl29-tit">${esc(t.titulo)}</h3>${passo ? `<p class="pl29-passo"><span class="mono">só este passo</span>${esc(passo)}</p>` : ''}<p class="j-txt">${frase(t)}</p><div class="pl29-tempo"><span class="mono">por quanto tempo</span><div class="ficha13-chips">${[10, 25, 45].map(m => `<button class="${m === min ? 'on' : ''}" data-plmin="${m}">${m} min</button>`).join('')}</div></div><div class="lancar-acoes"><button class="btn claro" data-pldepois="${t.id}">não agora</button><button class="btn claro" data-plquebra="${t.id}">quebrar</button><button class="btn" data-plvai="${t.id}"><span data-rola>Começar</span></button></div>`, 480);
    R.rola($('#janela'));
  }
  function planoDia() {
    const ids = escolhidas(), q = encaixe(ids), ts = ids.map(id => est.ts.find(t => t.id === id)).filter(Boolean), ab = ts.filter(t => !t.feita), soma = ab.reduce((s, t) => s + durDe(t), 0);
    janela('plano do dia', `${chipsPlano('dia')}<div class="j-tot"><b>${dois(ab.length)}</b><em>${!ts.length ? 'nada para encaixar' : !ab.length ? 'plano cumprido' : ab.length === 1 ? 'coisa, só ela' : 'coisas, só elas'}</em><span class="mono">${ab.length ? `${minTxt(soma)} ao todo` : ''}</span></div><ol class="pl29-lista">${ts.map(t => `<li class="${t.feita ? 'feita' : ''}"><span class="mono">${t.feita ? 'feita' : q[t.id] || 'livre'}</span><span><b>${esc(t.titulo)}</b><small>${t.feita ? '' : frase(t)}</small></span>${t.feita || plano.aceito ? '' : `<button class="p-bt" data-pltroca="${t.id}" aria-label="trocar ${esc(t.titulo)}">trocar</button>`}</li>`).join('')}</ol><p class="mono pl29-nota">a agenda do celular só entra na conta no iphone</p><div class="lancar-acoes">${plano.aceito ? '<button class="btn claro" data-pldesfaz>refazer o plano</button><button class="btn" data-pl="agora"><span data-rola>E agora?</span></button>' : `<button class="btn" data-placeita ${ab.length ? '' : 'disabled'}><span data-rola>Aceitar o plano</span></button>`}</div>`, 560);
    R.rola($('#janela'));
  }
  function planoSaida(id) {
    const t = est.ts.find(x => x.id === id), cedo = agoraMin() < 1050;
    janela('uma saída', `<h3 class="pl29-tit">${esc(t.titulo)}</h3><p class="j-txt">Adiada ${t.adiada} vezes. Adiar de novo não vai resolver. O que faz mais sentido?</p><div class="pl29-saidas">${[['plquebra', 'Fazer só um pedaço', 'um passo de 10 minutos'], ['plhora', 'Marcar um horário', `${cedo ? 'hoje' : 'amanhã'}, 18h`], ['pldecide', 'Transformar em decisão', 'sim, não ou rever outro dia'], ['pldesiste', 'Desistir dela', 'sai da lista, sem culpa']].map(([k, n, s]) => `<button data-${k}="${id}"><b>${n}</b><span class="mono">${s}</span><i>→</i></button>`).join('')}</div>`, 480);
  }
  function planoQuebra(id) {
    const t = est.ts.find(x => x.id === id);
    janela('quebrar', `<form id="fQuebra" data-id="${id}"><h3 class="pl29-tit">qual é o primeiro passo de 10 minutos?</h3><p class="j-txt">${esc(t.titulo)}</p><input class="lancar-desc" name="p" aria-label="primeiro passo" placeholder="abrir o arquivo e ler" autocomplete="off" value="${esc(plano.passo[id] ?? '')}"><div class="lancar-acoes"><button type="button" class="btn claro" data-pl="agora">voltar</button><button class="btn"><span data-rola>Usar este passo</span></button></div></form>`, 480);
    R.rola($('#janela')); setTimeout(() => $('#fQuebra [name=p]')?.focus(), 120);
  }
  function planoDecide(id) {
    const t = est.ts.find(x => x.id === id);
    janela('decidir', `<h3 class="pl29-tit">${esc(t.titulo)}</h3><p class="j-txt">Isto não é tarefa, é uma decisão. Escolha uma e tire da cabeça.</p><div class="lancar-acoes"><button class="btn claro" data-plrever="${id}">rever dia 5</button><button class="btn claro" data-pldesiste="${id}">não fazer</button><button class="btn" data-plsim="${id}"><span data-rola>Sim, vou fazer</span></button></div>`, 480);
    R.rola($('#janela'));
  }
  function planoAcabou(id) {
    const t = est.ts.find(x => x.id === id);
    if (!t) return;
    janela('o tempo acabou', `<h3 class="pl29-tit">${esc(t.titulo)}</h3><p class="j-txt">Terminou ou quer mais cinco minutos?</p><div class="lancar-acoes"><button class="btn claro" data-jfecha>parar</button><button class="btn claro" data-plmais="${id}">+5 min</button><button class="btn" data-plfim="${id}"><span data-rola>Terminei</span></button></div>`, 460);
    R.rola($('#janela'));
  }
  function mexer(id, f, texto) { const t = est.ts.find(x => x.id === id), antes = { ...t }; f(t); renderTudo(); R.aviso(texto, { acao: 'desfazer', aoAgir: () => { Object.keys(t).forEach(k => delete t[k]); Object.assign(t, antes); renderTudo(); } }); }
  function cliquePlano(e) {
    const a = k => e.target.closest(`[data-${k}]`), v = (b, k) => b.dataset[k]; let b;
    if ((b = a('pl'))) abrirPlano(v(b, 'pl'));
    else if ((b = a('plmin'))) $$('[data-plmin]').forEach(x => x.classList.toggle('on', x === b));
    else if ((b = a('plvai'))) { const min = Number($('[data-plmin].on').dataset.plmin); fecharLancar(); if (rota !== 'inicio') ir('inicio'); foco = null; alternarFoco(v(b, 'plvai'), min); }
    else if ((b = a('pldepois'))) { const t = est.ts.find(x => x.id === v(b, 'pldepois')); t.adiada = (t.adiada ?? 0) + 1; plano.fora.push(t.id); if (t.adiada >= 3) planoSaida(t.id); else planoAgora(); }
    else if (a('plvolta')) { plano.fora = []; planoAgora(); }
    else if ((b = a('plquebra'))) planoQuebra(v(b, 'plquebra'));
    else if ((b = a('pldecide'))) planoDecide(v(b, 'pldecide'));
    else if ((b = a('pltroca'))) { const id = v(b, 'pltroca'); plano.fora.push(id); if (abertasHoje().every(t => plano.fora.includes(t.id) || escolhidas().includes(t.id)) && escolhidas().length < 3) plano.fora = [id]; planoDia(); }
    else if (a('placeita')) { plano.ids = escolhidas(); plano.aceito = true; faiscas($('[data-placeita]'), 'var(--papel-claro)'); planoDia(); renderTudo(); }
    else if (a('pldesfaz')) { Object.assign(plano, { ids: null, aceito: false, fora: [] }); planoDia(); renderTudo(); }
    else if ((b = a('plhora'))) { fecharLancar(); const cedo = agoraMin() < 1050; mexer(v(b, 'plhora'), t => { porNoDia(t, cedo ? 0 : 1); if (cedo) { t.hora = '18:00'; t.pin = false; } t.adiada = 0; }, `${cedo ? 'hoje' : 'amanhã'}, 18h`); }
    else if ((b = a('plrever'))) { fecharLancar(); const d = agora(), x = new Date(d.getFullYear(), d.getMonth() + (d.getDate() < 5 ? 0 : 1), 5); mexer(v(b, 'plrever'), t => { porNoDia(t, Math.round((x - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5)); t.adiada = 0; }, 'volta no dia 5'); }
    else if ((b = a('plsim'))) { const id = v(b, 'plsim'); est.ts.find(t => t.id === id).adiada = 0; plano.fora = plano.fora.filter(x => x !== id); planoAgora(); }
    else if ((b = a('pldesiste'))) { fecharLancar(); const id = v(b, 'pldesiste'), i = est.ts.findIndex(t => t.id === id), [t] = est.ts.splice(i, 1); renderTudo(); R.aviso('saiu da lista', { acao: 'desfazer', aoAgir: () => { est.ts.splice(i, 0, t); renderTudo(); } }); }
    else if ((b = a('plmais'))) { fecharLancar(); foco = null; alternarFoco(v(b, 'plmais'), 5); }
    else if ((b = a('plfim'))) { fecharLancar(); alternar(v(b, 'plfim')); }
  }

  /* ---------- compras ---------- */
  est.compras = [['leite', '2'], ['arroz', '2 kg'], ['café', ''], ['pilha aa', '4'], ['sabão em pó', '1 kg'], ['banana', '']].map(([t, q], i) => ({ id: `c${i}`, t, q, pego: i === 2 }));
  const LEVADOS = [['pão de forma', 9], ['ovos', 9], ['azeite', 21], ['papel toalha', 16], ['queijo', 9]];
  const lerItens = s => s.split(/[,;\n]/).map(x => x.trim()).filter(Boolean).map(x => { const m = x.match(/^(\d+(?:[.,]\d+)?\s*(?:kg|g|l|ml|un|dz|caixas?|pacotes?)?)\s+(?:de\s+)?(.+)$/i); return m ? { t: m[2], q: m[1] } : { t: x, q: '' }; });
  const faltaPegar = () => est.compras.filter(c => !c.pego);
  function porCompras(ls) { ls.forEach(l => { if (!est.compras.some(c => c.t.toLowerCase() === l.t.toLowerCase())) est.compras.push({ id: `c${++novo}n`, pego: false, ...l }); }); renderVistas(); renderCompras(); }
  function renderCompras(entrada = false) {
    const f = faltaPegar(), p = est.compras.filter(c => c.pego), linha = c => `<div class="com29 ${c.pego ? 'feita' : ''}"><button class="check" data-pega="${c.id}" aria-label="${c.pego ? 'tirar da cesta' : 'pôr na cesta'}: ${esc(c.t)}">${CHECK}</button><button class="com29-n" data-pega="${c.id}">${esc(c.t)}</button><span class="mono">${esc(c.q)}</span><button class="g18-t" data-tiracompra="${c.id}" aria-label="tirar ${esc(c.t)} da lista">×</button></div>`;
    R.conta($('#comNum'), f.length, { fmt: x => dois(Math.round(x)), de: entrada ? 0 : undefined });
    $('#comLado').innerHTML = `<span>${f.length === 1 ? 'item' : 'itens'}</span><span>para pegar</span><span>${p.length ? `${p.length} na cesta` : 'cesta vazia'}</span>`;
    $('#comLista').innerHTML = [['falta pegar', f], ['na cesta', p]].filter(g => g[1].length).map(([n, g]) => `<header class="mono grupo-rot"><span>${n}</span><b>${dois(g.length)}</b></header>${g.map(linha).join('')}`).join('') || '<p class="com29-vazio">a lista está vazia</p>';
    $('#comAcoes').innerHTML = `<button class="pilula" data-fechacompra ${p.length ? '' : 'disabled'}><span class="pilula-ic">✓</span><span data-rola>Fechar compra</span><span class="mono pilula-hora">${p.length} ${p.length === 1 ? 'item' : 'itens'}</span></button>`; R.rola($('#comAcoes'));
    const tem = t => est.compras.some(c => c.t === t);
    $('#comSempre').innerHTML = LEVADOS.filter(([t]) => !tem(t)).slice(0, 4).map(([t, d]) => `<button class="com29 so" data-levar="${esc(t)}"><span class="com29-n">${esc(t)}</span><span class="mono">há ${d} dias</span><i class="g18-t">+</i></button>`).join('') || '<p class="mono filtro13">tudo que você costuma levar já está na lista</p>';
    const ul = est.ultimaCompra ?? { v: 18340, d: 'há 9 dias' }; R.conta($('#comUlt'), Math.round(ul.v / 100), { de: entrada ? 0 : undefined }); $('#comUltD').textContent = ul.d;
    cestaV.por(est.compras.map(c => ({ id: c.id, pego: c.pego, txt: c.t, rot: c.q || ' ', forma: (Number(c.id.match(/\d+/)[0]) + 1) % 3, attr: `data-pega="${c.id}"`, cls: 'item29' })), entrada);
  }
  function janelaCompra() {
    const p = est.compras.filter(c => c.pego), r = faltaPegar().length;
    janela('fechar compra', `<form id="fCompra"><div class="lancar-valor"><span>R$</span><input data-moeda name="v" inputmode="numeric" aria-label="total da compra" value="0,00"></div><p class="j-txt">${p.map(c => esc(c.t)).join(', ')}</p><div class="ficha13-chips">${[['c', 'conta'], ['v', 'vale'], ['k', 'cartão']].map(([v, n], i) => `<button type="button" class="${i === 1 ? 'on' : ''}" data-ccompra="${v}">${n}</button>`).join('')}</div>${r ? `<p class="mono pl29-nota">${r} ${r === 1 ? 'item continua' : 'itens continuam'} na lista</p>` : ''}<div class="lancar-acoes"><button type="button" class="btn claro" data-jfecha>cancelar</button><button class="btn"><span data-rola>Fechar compra</span></button></div></form>`, 460);
    R.rola($('#janela')); setTimeout(() => $('#fCompra [name=v]')?.focus(), 120);
  }
  function fecharCompra(v, conta) {
    const antes = est.compras.slice(), ult = est.ultimaCompra, l = v ? { id: `l${++novo}c`, dia: 0, desc: 'compras', cat: 'mercado', valor: -v, conta, novo: true } : null;
    est.compras = faltaPegar(); if (l) { est.lanc.unshift(l); est.ultimaCompra = { v, d: 'hoje' }; }
    fecharLancar(); renderVistas(); renderCompras(); renderTudoMenosLista();
    R.aviso(l ? `lista fechada · −${brl(v)}` : 'lista fechada', { acao: 'desfazer', aoAgir: () => { est.compras = antes; est.ultimaCompra = ult; est.lanc = est.lanc.filter(x => x !== l); renderVistas(); renderCompras(); renderTudoMenosLista(); } });
  }

  /* ---------- hábito ---------- */
  const SEM = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];
  let habE = null;
  const lerFreq = s => s === 'todo dia' ? { tipo: 'dia', dias: [], n: 3 } : /^a cada/.test(s) ? { tipo: 'n', dias: [], n: Number(s.match(/\d+/)[0]) } : { tipo: 'sem', dias: s.toLowerCase().split(' · '), n: 3 };
  const escFreq = h => h.tipo === 'dia' || (h.tipo === 'sem' && h.dias.length === 7) ? 'todo dia' : h.tipo === 'n' ? `a cada ${h.n} dias` : SEM.filter(d => h.dias.includes(d)).join(' · ');
  function janelaHabito(id) {
    const h = est.habitos.find(x => x.id === id);
    habE = { id: id || null, titulo: h?.titulo ?? '', area: h?.area ?? null, nota: h?.nota ?? '', ...lerFreq(h?.freq ?? 'todo dia') };
    pintarHabito(); setTimeout(() => { if (!id) $('#fHab [name=t]')?.focus(); }, 120);
  }
  function pintarHabito() {
    const h = habE, ed = est.habitos.find(x => x.id === h.id), ch = (on, at, t) => `<button type="button" class="${on ? 'on' : ''}" aria-pressed="${on}" ${at}>${t}</button>`;
    janela(ed ? 'editar hábito' : 'novo hábito', `<form id="fHab"><input class="hab29-t" name="t" aria-label="nome do hábito" placeholder="que hábito?" autocomplete="off" value="${esc(h.titulo)}"><div class="f18"><span class="mono">repete</span><div class="ficha13-chips">${ch(h.tipo === 'dia', 'data-hf="dia"', 'todo dia')}${ch(h.tipo === 'sem', 'data-hf="sem"', 'dias da semana')}${ch(h.tipo === 'n', 'data-hf="n"', 'de tempo em tempo')}</div>${h.tipo === 'sem' ? `<span class="mono">dias</span><div class="ficha13-chips sem29">${SEM.map(d => ch(h.dias.includes(d), `data-hd="${d}"`, d)).join('')}</div>` : h.tipo === 'n' ? `<span class="mono">a cada</span><div class="passo29"><button type="button" data-hn="-1" aria-label="menos um dia">−</button><b>${h.n}</b><button type="button" data-hn="1" aria-label="mais um dia">+</button><span class="mono">dias</span></div>` : ''}<span class="mono">onde</span><div class="ficha13-chips">${AREAS.map(a => ch(h.area === a, `data-ha="${a}"`, esc(A.NOMES[a]))).join('')}${ch(!h.area, 'data-ha=""', 'nenhuma')}</div><span class="mono">nota</span><input class="lancar-desc" name="nota" aria-label="nota" placeholder="se quiser" autocomplete="off" value="${esc(h.nota)}"></div>${ed ? `<p class="mono pl29-nota">${ed.serie} dias seguidos. mudar os dias não apaga a série</p>` : ''}<div class="lancar-acoes">${ed ? '<button type="button" class="btn claro perigo29" data-hexc>excluir</button>' : ''}<button type="button" class="btn claro" data-jfecha>cancelar</button><button class="btn"><span data-rola>${ed ? 'Salvar' : 'Criar hábito'}</span></button></div></form>`, 520);
    R.rola($('#janela'));
  }
  const redesenhaHab = () => { $('#tiles').innerHTML = ''; renderHabitos(); renderTudoMenosLista(); };
  function cliqueHabito(e) {
    const a = k => e.target.closest(`[data-${k}]`); let b;
    if ((b = a('edhab'))) { janelaHabito(b.dataset.edhab); return true; }
    if (!habE || !$('#fHab')) return false;
    const f = $('#fHab'), guarda = () => { habE.titulo = f.t.value; habE.nota = f.nota.value; };
    if ((b = a('hf'))) { guarda(); habE.tipo = b.dataset.hf; if (habE.tipo === 'sem' && !habE.dias.length) habE.dias = ['seg', 'qua', 'sex']; pintarHabito(); }
    else if ((b = a('hd'))) { guarda(); const d = b.dataset.hd; habE.dias = habE.dias.includes(d) ? habE.dias.length > 1 ? habE.dias.filter(x => x !== d) : habE.dias : [...habE.dias, d]; pintarHabito(); }
    else if ((b = a('hn'))) { guarda(); habE.n = Math.max(2, Math.min(60, habE.n + Number(b.dataset.hn))); pintarHabito(); }
    else if ((b = a('ha'))) { guarda(); habE.area = b.dataset.ha || null; pintarHabito(); }
    else if (a('hexc')) { const i = est.habitos.findIndex(x => x.id === habE.id), [h] = est.habitos.splice(i, 1); fecharLancar(); redesenhaHab(); R.aviso(`excluído · ${h.titulo}`, { acao: 'desfazer', aoAgir: () => { est.habitos.splice(i, 0, h); redesenhaHab(); } }); }
    else return false;
    return true;
  }
  function gravarHabito(f) {
    const t = f.t.value.trim(); if (!t) { f.t.focus(); return; }
    const dados = { titulo: t, nota: f.nota.value.trim(), area: habE.area, freq: escFreq(habE) }, h = est.habitos.find(x => x.id === habE.id);
    if (h) Object.assign(h, dados); else est.habitos.push({ id: `h${++novo}n`, serie: 0, feita: false, nova: true, ...dados });
    fecharLancar(); redesenhaHab(); R.aviso(h ? 'hábito salvo' : 'hábito criado');
  }

  /* ---------- calendário da ficha ---------- */
  function calendarioFicha(t) {
    if (est.cal == null) return '';
    const d = agora(), m = new Date(d.getFullYear(), d.getMonth() + est.cal, 1), n = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate(), z = new Date(d.getFullYear(), d.getMonth(), d.getDate()), of = offTarefa(t);
    return `<div class="cal29"><div class="cal29-t"><button data-calm="-1" aria-label="mês anterior" ${est.cal <= 0 ? 'disabled' : ''}>←</button><span class="mono">${D.MESES[m.getMonth()]} ${m.getFullYear()}</span><button data-calm="1" aria-label="próximo mês">→</button></div><div class="cal29-d">${SEM.map(s => `<span class="mono">${s[0]}</span>`).join('')}${'<i></i>'.repeat((m.getDay() + 6) % 7)}${Array.from({ length: n }, (_, i) => { const o = Math.round((new Date(m.getFullYear(), m.getMonth(), i + 1) - z) / 864e5); return `<button class="${o === of ? 'on' : ''} ${o === 0 ? 'hoje' : ''}" data-cald="${o}" ${o < 0 ? 'disabled' : ''} aria-label="${i + 1} de ${D.MESES[m.getMonth()]}">${i + 1}</button>`; }).join('')}</div></div>`;
  }
  const mostraCal = () => { const c = $('.cal29'), f = $('#ficha .f18'); if (c) f.scrollTop += c.getBoundingClientRect().top - f.getBoundingClientRect().top - 40; };
  function cliqueCal(e) {
    const a = k => e.target.closest(`[data-${k}]`); let b;
    if (a('calabre')) { est.cal = est.cal == null ? 0 : null; abrirFicha(est.ficha, false); mostraCal(); }
    else if ((b = a('calm'))) { est.cal = Math.max(0, est.cal + Number(b.dataset.calm)); abrirFicha(est.ficha, false); mostraCal(); }
    else if ((b = a('cald'))) { const o = Number(b.dataset.cald); mudarTarefa(t => { const h = t.hora; porNoDia(t, o); if (o === 0 && h) { t.hora = h; t.pin = false; } }); }
  }

  /* ---------- entrada e rede ---------- */
  function acesso() {
    let c = $('#acesso'); if (c) return;
    c = document.createElement('div'); c.id = 'acesso'; c.className = 'acesso29';
    c.innerHTML = `<canvas aria-hidden="true"></canvas><p class="mono dia27">primeiro acesso neste navegador</p><form id="fAcesso"><h1>anota</h1><p>Cole o seu token. Ele fica guardado só neste navegador.</p><label class="pilula campo20"><input name="t" type="password" autocomplete="off" spellcheck="false" aria-label="token" placeholder="token"><button class="pilula-ic" aria-label="entrar">→</button></label><p class="mono erro29" role="alert"></p></form>`;
    document.body.append(c); I.prancheta($('canvas', c)); setTimeout(() => $('[name=t]', c).focus(), 60);
  }
  function entrarToken(f) {
    const v = f.t.value.trim(), er = $('.erro29', f); if (!v) { f.t.focus(); return; }
    if (fora) { er.textContent = 'o servidor não respondeu. tente de novo'; return; }
    if (v.length < 6) { er.textContent = 'token recusado pelo servidor'; f.t.select(); if (!R.REDUZ) $('.campo20', f).animate([0, -8, 7, -4, 0].map(x => ({ transform: `translateX(${x}px)` })), { duration: 380 }); return; }
    abrir(); const c = $('#acesso'); c.animate([{ opacity: 1 }, { opacity: 0 }], { duration: R.REDUZ ? 0 : 260 }).finished.then(() => c.remove());
  }
  let fora = false, voltando = false; const avisoBase = R.aviso;
  R.aviso = (txt, o = {}) => {
    if (!fora || voltando) { if (!voltando) avisoBase(txt, o); return; }
    if (o.aoAgir) { voltando = true; o.aoAgir(); voltando = false; }
    avisoBase('não salvou · sem rede', { acao: 'tentar de novo', aoAgir: () => { avisoBase(fora ? 'ainda sem rede' : 'a rede voltou, pode refazer'); } });
  };
  function rede(v) { fora = v; $('#rede').innerHTML = v ? '<b>sem rede</b><span>tentando<br>de novo</span>' : ''; $('#labRede').textContent = v ? 'voltar a rede' : 'tirar a rede'; if (!v) avisoBase('a rede voltou'); }

  function ligar29() {
    document.addEventListener('click', e => {
      let b; const a = k => e.target.closest(`[data-${k}]`);
      if ((b = a('pega'))) { const c = est.compras.find(x => x.id === b.dataset.pega); c.pego = !c.pego; if (c.pego) faiscas(b); renderVistas(); renderCompras(); return; }
      if ((b = a('tiracompra'))) { const i = est.compras.findIndex(x => x.id === b.dataset.tiracompra), [c] = est.compras.splice(i, 1), ver = () => { renderVistas(); renderCompras(); }; ver(); R.aviso(`tirado · ${c.t}`, { acao: 'desfazer', aoAgir: () => { est.compras.splice(i, 0, c); ver(); } }); return; }
      if ((b = a('levar'))) { porCompras([{ t: b.dataset.levar, q: '' }]); return; }
      if (a('fechacompra')) { janelaCompra(); return; }
      if ((b = a('ccompra'))) { $$('[data-ccompra]').forEach(x => x.classList.toggle('on', x === b)); return; }
      if (!cliqueHabito(e)) { cliquePlano(e); cliqueCal(e); }
    });
    document.addEventListener('input', e => { if (e.target.matches('[data-moeda]')) { const c = Math.min(99999999, +(e.target.value.replace(/\D/g, '') || 0)); e.target.value = NUM.format(c / 100); } });
    document.addEventListener('submit', e => {
      const f = e.target; e.preventDefault();
      if (f.id === 'fCompra') fecharCompra(+(f.v.value.replace(/\D/g, '') || 0), $('[data-ccompra].on').dataset.ccompra);
      else if (f.id === 'fItens') { const ls = lerItens(f.i.value); if (ls.length) { porCompras(ls); f.i.value = ''; } }
      else if (f.id === 'fHab') gravarHabito(f);
      else if (f.id === 'fQuebra') { const p = f.p.value.trim(); if (p) { plano.passo[f.dataset.id] = p; const t = est.ts.find(x => x.id === f.dataset.id); t.dur = 10; t.adiada = 0; plano.fora = plano.fora.filter(x => x !== t.id); planoAgora(); } }
      else if (f.id === 'fAcesso') entrarToken(f);
    });
    $('#labRede').addEventListener('click', () => rede(!fora)); $('#labAcesso').addEventListener('click', acesso);
  }

  /* ---------- busca ---------- */
  let achados = [], achN = 0;
  function abrirBusca() { fecharCaptura(); $('#busca').classList.add('aberta'); $('#busca').setAttribute('aria-hidden', 'false'); $('#veu').classList.add('ativo'); $('#buscaQ').value = ''; pintarBusca(); setTimeout(() => $('#buscaQ').focus(), 80); }
  function fecharBusca() { $('#busca').classList.remove('aberta'); $('#busca').setAttribute('aria-hidden', 'true'); $('#buscaQ').blur(); $('#veu').classList.remove('ativo'); }
  function pintarBusca() {
    const q = semAcento($('#buscaQ').value.trim().toLowerCase()), tem = s => semAcento(String(s).toLowerCase()).includes(q);
    achados = !q ? [] : [
      ...est.ts.filter(t => tem(t.titulo)).slice(0, 4).map(t => ['tarefa', t.titulo, A.vencimento(t), () => { porVista(t.inbox ? 'inbox' : t.area ? `area:${t.area}` : 'hoje'); ir('tarefas', { forcar: rota === 'tarefas' }); setTimeout(() => abrirFicha(t.id), 700); }]),
      ...est.lanc.filter(l => tem(`${l.desc} ${l.cat ?? ''} ${NUM.format(Math.abs(l.valor) / 100)}`)).slice(0, 4).map(l => ['dinheiro', l.desc, `${rotDia(l.dia)} · ${valorTxt(l.valor)}`, () => verLanc(l.id)]),
      ...est.recorrentes.filter(r => tem(r.desc)).slice(0, 2).map(r => ['todo mês', r.desc, `dia ${r.dia} · ${valorTxt(r.valor)}`, () => { ir('dinheiro'); irDv('fixas'); }]),
      ...est.compras.filter(c => tem(c.t)).map(c => ['compra', c.t, c.pego ? 'na cesta' : c.q || 'na lista', () => { porVista('compras'); ir('tarefas', { forcar: rota === 'tarefas' }); }]),
      ...est.habitos.filter(h => tem(h.titulo)).map(h => ['hábito', h.titulo, `${h.serie} dias`, () => ir('corpo')])];
    achN = Math.max(0, Math.min(achN, achados.length - 1));
    $('#buscaLista').innerHTML = achados.map(([t, n, s], i) => `<button class="${i === achN ? 'on' : ''}" data-achado="${i}"><span class="mono">${t}</span><b>${esc(n)}</b><span class="mono">${esc(s)}</span></button>`).join('') || `<p class="mono filtro13">${q ? 'nada com esse nome' : 'tarefa, gasto, conta fixa ou hábito. também acha por valor'}</p>`;
  }
  function verLanc(id) { est.filtro = null; est.catF = null; recorte = 'tudo'; busca13 = ''; $('#q13').value = ''; dv = 'extrato'; est.selL = id; if (rota === 'dinheiro') renderDinheiro(); else ir('dinheiro'); setTimeout(() => $(`[data-lanc="${id}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 500); }

  function ligar18() {
    document.addEventListener('click', e => {
      const a = (s) => e.target.closest(s);
      let b;
      if ((b = a('[data-outra]'))) { pulo += 1; heroi(); R.decifra($('#hHora'), $('#hHora').textContent, 380); }
      else if ((b = a('[data-foco]'))) alternarFoco(b.dataset.foco);
      else if ((b = a('[data-mes]'))) { mesVis = Math.max(-3, Math.min(4, mesVis + Number(b.dataset.mes))); calendario(true); }
      else if ((b = a('[data-dia]'))) { diaSel = Number(b.dataset.dia); if (diaSel === 0) mesVis = 0; calendario(); painelDia(); fitaDia(); if (!R.REDUZ) $('#dLista').animate([{ opacity: 0, transform: 'translateX(18px)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.22,1,.36,1)' }); }
      else if ((b = a('[data-verlanc]'))) verLanc(b.dataset.verlanc);
      else if ((b = a('[data-pagar]'))) { faiscas(b); pagar(b.dataset.pagar); }
      else if ((b = a('[data-receber]'))) { faiscas(b, 'var(--eletrico)'); receber(b.dataset.receber); }
      else if ((b = a('[data-dv]'))) { if (rota !== 'dinheiro') { dv = b.dataset.dv; ir('dinheiro'); } else irDv(b.dataset.dv); }
      else if ((b = a('[data-recorte]'))) { recorte = b.dataset.recorte; renderDinheiro(); }
      else if (a('[data-limpa]')) { est.filtro = null; est.catF = null; renderDinheiro(); }
      else if ((b = a('[data-vercat]'))) { const c = b.dataset.vercat; est.catF = c === 'sem categoria' ? null : c; recorte = c === 'sem categoria' ? c : 'tudo'; irDv('extrato'); }
      else if ((b = a('[data-troca]'))) { const c = b.dataset.troca; est.corta = est.corta.includes(c) ? est.corta.filter(x => x !== c) : [...est.corta, c]; delete corte[c]; renderDinheiro(); R.aviso(`${c} agora ${est.corta.includes(c) ? 'dá pra cortar' : 'é necessário'}`); }
      else if ((b = a('[data-corte]'))) { corte[b.dataset.corte] = Number(b.dataset.v); if (corte[b.dataset.corte]) faiscas(b); vCorte(); }
      else if ((b = a('[data-edrec]'))) janelaRec(b.dataset.edrec);
      else if ((b = a('[data-rtipo]'))) $$('[data-rtipo]').forEach(x => x.classList.toggle('on', x === b));
      else if (a('[data-rexc]')) { const i = est.recorrentes.findIndex(r => r.id === editaRec), [r] = est.recorrentes.splice(i, 1); fecharLancar(); atualizarDinheiro(); R.aviso(`excluída · ${r.desc}`, { acao: 'desfazer', aoAgir: () => { est.recorrentes.splice(i, 0, r); atualizarDinheiro(); } }); }
      else if ((b = a('[data-adia]'))) { const t = est.ts.find(x => x.id === b.dataset.adia); porNoDia(t, b.dataset.n ? Number(b.dataset.n) : null); t.adiada = (t.adiada ?? 0) + 1; faiscas(b); renderTudo(); janelaFechar(); }
      else if (a('[data-jfecha]')) fecharLancar();
      else if (a('[data-exemplo]')) conferir();
      else if (a('[data-importa]')) importar();
      else if ((b = a('[data-achado]'))) { const f = achados[b.dataset.achado]; fecharBusca(); f[3](); }
      else if ((b = a('[data-ab]'))) ({ fechar: janelaFechar, semana: janelaSemana, busca: abrirBusca, fatura: janelaFatura, lancar: abrirLancar, ajuste: abrirAjuste })[b.dataset.ab]();
      else if (e.target.id === 'veu') { fecharBusca(); fecharLancar(); }
      else if ((b = a('[data-tq]'))) mudarTarefa(t => { const h = t.hora; porNoDia(t, b.dataset.tq === '' ? null : Number(b.dataset.tq)); if (b.dataset.tq === '0' && h) { t.hora = h; t.pin = false; } });
      else if ((b = a('[data-ta]'))) mudarTarefa(t => { t.area = b.dataset.ta; t.inbox = false; });
      else if ((b = a('[data-tr]'))) mudarTarefa(t => { t.repete = b.dataset.tr === '1'; });
      else if ((b = a('[data-passo]'))) { if (b.dataset.passo.includes('.')) return; const t = est.ts.find(x => x.id === est.ficha); const p = t.passos[Number(b.dataset.passo)]; p.ok = !p.ok; if (p.ok) faiscas(b); abrirFicha(t.id, false); }
      const q = a('[data-fcl]'); if (q) mudarLanc(l => { l.classe = q.dataset.fcl; });
      const dq = a('[data-fde]'); if (dq) mudarLanc(l => { l.de = dq.dataset.fde || undefined; l.voltou = false; });
    });
    document.addEventListener('change', e => {
      const t = e.target;
      if (t.dataset.catde) { const l = est.lanc.find(x => x.id === t.dataset.catde), antes = l.cat; l.cat = t.value || null; atualizarDinheiro(); R.aviso(`${l.desc} · ${l.cat ?? 'sem categoria'}`, { acao: 'desfazer', aoAgir: () => { l.cat = antes; atualizarDinheiro(); } }); }
      else if (t.dataset.imp) { linhasF[t.dataset.imp].vai = t.checked; conferir(); }
      else if (t.id === 'tHora') mudarTarefa(x => { if (offTarefa(x) !== 0) porNoDia(x, 0); x.hora = t.value || null; x.pin = !t.value; });
    });
    document.addEventListener('input', e => {
      if (e.target.id === 'q13') { busca13 = e.target.value; renderDinheiro(); }
      else if (e.target.id === 'buscaQ') { achN = 0; pintarBusca(); }
      else if (e.target.id === 'simQ' || e.target.closest('#fRec [name=valor]') || e.target.id === 'devoV') { const c = Math.min(99999999, +(e.target.value.replace(/\D/g, '') || 0)); e.target.value = c ? NUM.format(c / 100) : ''; if (e.target.id === 'simQ') { simula = c; vPrevisao(); renderLateralD(); } }
    });
    document.addEventListener('submit', e => {
      e.preventDefault();
      const f = e.target;
      if (f.id === 'dForma') {
        const v = $('#dNovo').value.trim(); if (!v) return;
        if (lerGasto(v)) { $('#dNovo').value = ''; lancarTexto(v, Math.min(0, diaSel)); return; }
        const t = A.montarCaptura(v); delete t.destino; t.id = `n${++novo}x`; if (!t.hora && !t.quando) porNoDia(t, Math.max(0, diaSel));
        est.ts.unshift(t); $('#dNovo').value = ''; renderTudo(); $('#dNovo').focus(); R.aviso(`anotado · ${t.titulo}`, { acao: 'desfazer', aoAgir: () => { est.ts.splice(est.ts.indexOf(t), 1); renderTudo(); } });
      } else if (f.id === 'fRec') {
        const v = +f.valor.value.replace(/\D/g, '') * Number($('[data-rtipo].on').dataset.rtipo), desc = f.desc.value.trim(), dia = Number(f.dia.value);
        if (!v || !desc || !(dia >= 1 && dia <= 31)) { f.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-8px)' }, { transform: 'translateX(8px)' }, { transform: 'translateX(0)' }], { duration: 300 }); return; }
        const r = est.recorrentes.find(x => x.id === editaRec); if (r) Object.assign(r, { valor: v, desc, dia }); else est.recorrentes.push({ id: `r${++novo}n`, desc, valor: v, dia, ativa: true });
        fecharLancar(); atualizarDinheiro(); R.aviso(`${desc} · todo dia ${dia}`);
      } else if (f.id === 'fDevo') {
        const v = +f.v.value.replace(/\D/g, ''), q = f.q.value.trim(); if (!v || !q) return;
        est.dividas.push({ id: `d${++novo}`, desc: `devolver a ${q}`, valor: v, off: 14 }); f.reset(); atualizarDinheiro(); R.aviso(`você deve ${brl(v)} a ${q}`);
      } else if (f.id === 'fPasso') {
        const v = f.p.value.trim(), t = est.ts.find(x => x.id === est.ficha); if (!v || !t) return; (t.passos ??= []).push({ t: v, ok: false }); abrirFicha(t.id, false); $('#fPasso input').focus();
      }
    });
    document.addEventListener('dragstart', e => { const t = e.target.closest?.('[data-arrasta]'); if (t) { arrastada = t.dataset.arrasta; e.dataTransfer.setData('text/plain', arrastada); document.body.classList.add('arrastando'); } });
    document.addEventListener('dragend', () => { arrastada = null; diaV.mira(null); document.body.classList.remove('arrastando'); $$('.solta').forEach(x => x.classList.remove('solta')); });
    document.addEventListener('dragover', e => { const fita = arrastada && e.target.closest?.('#diaPeca'); diaV.mira(fita ? e.clientY : null); if (fita) e.preventDefault(); const d = e.target.closest?.('[data-dia]'); $$('.solta').forEach(x => x.classList.remove('solta')); if (d && arrastada && Number(d.dataset.dia) >= 0) { e.preventDefault(); d.classList.add('solta'); } });
    document.addEventListener('drop', e => { if (arrastada && e.target.closest?.('#diaPeca')) { e.preventDefault(); document.body.classList.remove('arrastando'); marcarHora(arrastada, diaV.horaEm(e.clientY)); diaV.mira(null); return; } const d = e.target.closest?.('[data-dia]'); document.body.classList.remove('arrastando'); if (d && arrastada && Number(d.dataset.dia) >= 0) { e.preventDefault(); moverPara(arrastada, Number(d.dataset.dia)); } });
    document.addEventListener('keydown', e => {
      if ($('#busca').classList.contains('aberta')) {
        if (e.key === 'Escape') fecharBusca();
        else if (e.key === 'Enter' && achados[achN]) { const f = achados[achN]; fecharBusca(); f[3](); }
        else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); achN = Math.max(0, Math.min(achados.length - 1, achN + (e.key === 'ArrowDown' ? 1 : -1))); pintarBusca(); }
        return;
      }
      if (e.key === 'Escape' && $('#janela').classList.contains('aberta')) { fecharLancar(); return; }
      if (e.target.closest?.('input, select, textarea, [contenteditable]') || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === '/') { e.preventDefault(); abrirBusca(); }
      else if (rota === 'dinheiro' && (e.key === 'ArrowDown' || e.key === 'ArrowUp') && !est.selL) { e.preventDefault(); const i = DVS.findIndex(x => x[0] === dv) + (e.key === 'ArrowDown' ? 1 : -1); if (DVS[i]) irDv(DVS[i][0]); }
      else if (e.key === 'Enter' && e.target.dataset?.lanc) { est.selL = e.target.dataset.lanc; renderDinheiro(); }
    });
    const cx = $('#preCaixa'); cx.addEventListener('pointermove', dicaPrevisao); cx.addEventListener('pointerleave', () => $('#preDica').classList.remove('ve'));
  }
  function lancarTexto(v, dia = 0) {
    const g = lerGasto(v), l = { id: `l${++novo}x`, dia, ...g, novo: true };
    est.lanc.unshift(l); renderTudo();
    R.aviso(`lançado −${brl(l.valor)} · ${l.cat ?? 'sem categoria'} · ${nomeConta(l.conta)}`, { acao: 'desfazer', aoAgir: () => { est.lanc.splice(est.lanc.indexOf(l), 1); renderTudo(); } });
  }
  function mudarTarefa(f) {
    const t = est.ts.find(x => x.id === est.ficha); if (!t) return;
    const antes = { ...t }; f(t);
    abrirFicha(t.id, false); renderLista(); renderTudoMenosLista();
    const saiu = !conj(est.ts, est.vista).some(x => x.id === t.id);
    R.aviso(saiu ? `saiu de ${rotVista(est.vista)}` : '✓ salvo', { acao: 'desfazer', aoAgir: () => { Object.keys(t).forEach(k => delete t[k]); Object.assign(t, antes); renderLista(); renderTudoMenosLista(); if (est.ficha) abrirFicha(t.id, false); } });
  }

  function mudarLanc(f, texto = '✓ salvo') {
    const l = est.lanc.find(x => x.id === est.selL);
    if (!l) return;
    const antes = { ...l };
    f(l);
    atualizarDinheiro();
    R.aviso(texto, { acao: 'desfazer', aoAgir: () => { Object.assign(l, antes); atualizarDinheiro(); } });
  }

  function excluirLanc(id) {
    const i = est.lanc.findIndex(l => l.id === id);
    if (i < 0) return;
    const [l] = est.lanc.splice(i, 1);
    est.selL = null;
    atualizarDinheiro();
    R.aviso(`excluído · ${l.desc}`, { acao: 'desfazer', aoAgir: () => { est.lanc.splice(i, 0, l); est.selL = l.id; atualizarDinheiro(); } });
  }

  function duplicarLanc() {
    const l = est.lanc.find(x => x.id === est.selL);
    if (!l) return;
    const c = { ...l, id: `l${++novo}x`, dia: 0, novo: true, rec: undefined };
    est.lanc.unshift(c);
    est.selL = c.id;
    atualizarDinheiro();
    R.aviso(`duplicado para hoje · ${l.desc}`, { acao: 'desfazer', aoAgir: () => { est.lanc.splice(est.lanc.indexOf(c), 1); est.selL = l.id; atualizarDinheiro(); } });
  }

  let catSel = 'mercado', centavos = 0, tipoSel = 'saida', contaSel = 'c';
  function abrirLancar() {
    centavos = 0; catSel = 'mercado'; tipoSel = 'saida';
    $('#lancarValor').value = '0,00';
    $('#lancarDesc').value = '';
    $('#lancarCats').innerHTML = [...CATS, 'renda'].map(c => `<button data-cat="${c}" class="${c === catSel ? 'sel' : ''}">${c}</button>`).join('');
    $$('#lancarTipo button').forEach(b => b.classList.toggle('on', b.dataset.tipo ? b.dataset.tipo === tipoSel : b.dataset.conta === contaSel));
    $('#lancar').classList.add('aberta');
    $('#lancar').setAttribute('aria-hidden', 'false');
    $('#veu').classList.add('ativo');
    setTimeout(() => $('#lancarValor').focus(), 120);
  }
  function fecharLancar() {
    document.activeElement?.blur();
    for (const id of ['#lancar', '#ajuste', '#janela']) { $(id).classList.remove('aberta'); $(id).setAttribute('aria-hidden', 'true'); }
    if (!$('#captura').classList.contains('aberta')) $('#veu').classList.remove('ativo');
  }
  function confirmarLancar() {
    if (!centavos) { $('#lancarValor').animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-8px)' }, { transform: 'translateX(8px)' }, { transform: 'translateX(0)' }], { duration: 300 }); return; }
    const desc = $('#lancarDesc').value.trim() || catSel;
    const l = { id: `l${++novo}x`, dia: 0, desc, cat: catSel, valor: tipoSel === 'saida' ? -centavos : centavos, conta: contaSel, novo: true };
    est.lanc.unshift(l);
    fecharLancar();
    atualizarDinheiro();
    R.aviso(`lançado ${l.valor < 0 ? '−' : '+'}${brl(l.valor)} · ${nomeConta(contaSel)}`, { acao: 'desfazer', aoAgir: () => { est.lanc.splice(est.lanc.indexOf(l), 1); atualizarDinheiro(); } });
  }

  let contaAjuste = 'c', realAjuste = null;
  function renderAjuste() {
    $$('#ajusteConta button').forEach(b => b.classList.toggle('on', b.dataset.conta === contaAjuste));
    const atual = saldoConta(contaAjuste);
    $('#ajusteAgora').textContent = `no anota: ${atual < 0 ? '−' : ''}${brl(atual)}`;
    $('#ajusteDif').innerHTML = realAjuste === null ? 'o anota grava a diferença como ajuste' : `ajuste de <b>${realAjuste - atual < 0 ? '−' : '+'}${brl(realAjuste - atual)}</b>`;
  }
  function abrirAjuste() {
    realAjuste = null;
    $('#ajusteValor').value = '';
    renderAjuste();
    $('#ajuste').classList.add('aberta');
    $('#ajuste').setAttribute('aria-hidden', 'false');
    $('#veu').classList.add('ativo');
    setTimeout(() => $('#ajusteValor').focus(), 120);
  }
  function gravarAjuste() {
    if (realAjuste === null) return;
    const conta = contaAjuste, dif = realAjuste - saldoConta(conta);
    est.ajustes[conta] += dif;
    fecharLancar();
    atualizarDinheiro();
    R.aviso(`ajuste ${dif < 0 ? '−' : '+'}${brl(dif)} · ${nomeConta(conta)}`, { acao: 'desfazer', aoAgir: () => { est.ajustes[conta] -= dif; atualizarDinheiro(); } });
  }

  function ligarDinheiro13() {
    $('#ajusteCancelar').addEventListener('click', fecharLancar);
    $('#ajusteOk').addEventListener('click', gravarAjuste);
    $('#ajusteConta').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { contaAjuste = b.dataset.conta; renderAjuste(); } });
    $('#ajusteValor').addEventListener('input', e => {
      const digitos = e.target.value.replace(/[^\d-]/g, '');
      realAjuste = digitos && digitos !== '-' ? Number(digitos) : null;
      if (realAjuste !== null) e.target.value = (realAjuste < 0 ? '-' : '') + NUM.format(Math.abs(realAjuste) / 100);
      renderAjuste();
    });
    $('#ajuste').addEventListener('keydown', e => { if (e.key === 'Enter') gravarAjuste(); if (e.key === 'Escape') fecharLancar(); });
    $('#lancarTipo').addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.tipo) tipoSel = b.dataset.tipo; else contaSel = b.dataset.conta;
      if (b.dataset.tipo) catSel = tipoSel === 'entrada' ? 'renda' : catSel === 'renda' ? 'mercado' : catSel;
      $$('#lancarTipo button').forEach(x => x.classList.toggle('on', x.dataset.tipo ? x.dataset.tipo === tipoSel : x.dataset.conta === contaSel));
      $$('#lancarCats button').forEach(x => x.classList.toggle('sel', x.dataset.cat === catSel));
    });
    $('#veu').addEventListener('click', fecharLancar);
    document.addEventListener('click', e => {
      const filtro = e.target.closest('[data-filtro]');
      if (filtro) { est.filtro = est.filtro === filtro.dataset.filtro ? null : filtro.dataset.filtro; est.selL = null; if (dv === 'extrato') renderDinheiro(); else { const f = est.filtro; irDv('extrato'); est.filtro = f; } return; }
      const linha = e.target.closest('[data-lanc]');
      if (linha && !e.target.closest('select')) { est.selL = linha.dataset.lanc; renderDinheiro(); return; }
      if (rota === 'dinheiro' && e.target.closest('[data-fechar]')) { est.selL = null; renderDinheiro(); return; }
      const fcat = e.target.closest('[data-fcat]');
      if (fcat) return mudarLanc(l => { l.cat = fcat.dataset.fcat; });
      const fconta = e.target.closest('[data-fconta]');
      if (fconta) return mudarLanc(l => { l.conta = fconta.dataset.fconta; }, `movido para ${nomeConta(fconta.dataset.fconta)}`);
      const ftipo = e.target.closest('[data-ftipo]');
      if (ftipo) return mudarLanc(l => { l.valor = Math.abs(l.valor) * Number(ftipo.dataset.ftipo); });
      const fdia = e.target.closest('[data-fdia]');
      if (fdia) return mudarLanc(l => { l.dia = Number(fdia.dataset.fdia); });
      if (e.target.closest('[data-fdup]')) return duplicarLanc();
      if (e.target.closest('[data-fexc]')) return excluirLanc(est.selL);
      const rec = e.target.closest('[data-rec]');
      if (rec) { const r = est.recorrentes.find(x => x.id === rec.dataset.rec); r.ativa = !r.ativa; atualizarDinheiro(); R.aviso(`${r.desc} · ${r.ativa ? 'ativa' : 'pausada'}`); }
    });
    document.addEventListener('change', e => {
      const campo = e.target.closest('#ficha13 [data-campo]');
      if (!campo) return;
      if (campo.dataset.campo === 'desc') mudarLanc(l => { l.desc = campo.value.trim() || l.desc; });
      else {
        const c = Math.round(Number(campo.value.replace(/\./g, '').replace(',', '.')) * 100);
        if (Number.isFinite(c) && c > 0) mudarLanc(l => { l.valor = Math.sign(l.valor) * c; });
      }
    });
    document.addEventListener('keydown', e => {
      if (rota !== 'dinheiro' || !est.selL || e.target.closest('input, select, [contenteditable]')) return;
      if (e.key === 'Escape') { est.selL = null; renderDinheiro(); }
      else if (e.key === 'd') { e.preventDefault(); duplicarLanc(); }
      else if (e.key === 'e') { e.preventDefault(); $('#ficha13 .ficha13-desc')?.focus(); }
      else if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); excluirLanc(est.selL); }
    });
  }

  /* ---------- captura ---------- */
  function abrirCaptura() {
    $('#captura').classList.add('aberta');
    $('#captura').setAttribute('aria-hidden', 'false');
    $('#veu').classList.add('ativo');
    setTimeout(() => $('#capturaEntrada').focus(), 80);
    analisarCaptura();
  }
  function fecharCaptura() {
    $('#captura').classList.remove('aberta');
    $('#captura').setAttribute('aria-hidden', 'true');
    $('#capturaEntrada').blur();
    if (!$('#lancar').classList.contains('aberta')) $('#veu').classList.remove('ativo');
  }
  function analisarCaptura() {
    const v = $('#capturaEntrada').value;
    const r = A.analisar(v);
    const g = lerGasto(v);
    $('#capturaAnalise').innerHTML = g ? `<span>gasto <b>${esc(g.desc)}</b></span><span class="chip">−${brl(g.valor)}</span><span>${esc(g.cat ?? 'sem categoria')} · <b>${nomeConta(g.conta)}</b></span>` : !v.trim() ? '<span>diga quando: <b>hoje</b> · <b>amanhã 9h</b> · <b>sexta</b> · ou um gasto: <b>45,90 feira</b></span>'
      : r.data ? `<span>título <b>${esc(r.titulo)}</b></span><span class="chip">${esc(A.rotuloData(r))}</span><span>vai para <b>${A.montarCaptura(v).destino}</b></span>` : `<span>título <b>${esc(r.titulo)}</b></span><span>sem data · vai para a <b>inbox</b></span>`;
  }
  function capturar(campo = $('#capturaEntrada')) {
    const v = campo.value.trim();
    if (!v) return;
    if (lerGasto(v)) { campo.value = ''; fecharCaptura(); anotarBento(); lancarTexto(v); return; }
    const t = A.montarCaptura(v);
    t.id = `n${++novo}x`;
    delete t.destino;
    est.ts.unshift(t);
    campo.value = '';
    fecharCaptura();
    anotarBento();
    renderTudo();
    R.aviso(`anotado em ${t.inbox ? 'inbox' : 'hoje'}`, { acao: 'desfazer', aoAgir: () => { est.ts.splice(est.ts.indexOf(t), 1); renderTudo(); } });
  }

  /* ---------- tudo ---------- */
  function renderTudoMenosLista() {
    renderInicio();
    renderVistas();
    if (rota === 'tarefas') renderContador();
    renderHabitos();
    if (rota === 'dinheiro') renderDinheiro();
    if (rota === 'corpo') garrafaAgua();
  }
  function renderTudo() {
    renderTudoMenosLista();
    if (rota === 'tarefas') renderLista();
    if (rota === 'dinheiro') renderDinheiro(true);
  }

  /* ---------- eventos ---------- */
  document.addEventListener('click', e => {
    const concluir = e.target.closest('[data-concluir]');
    if (concluir) { faiscas(concluir); alternar(concluir.dataset.concluir); return; }
    const abrir = e.target.closest('[data-abrir]');
    if (abrir) { const id = abrir.dataset.abrir; ir('tarefas'); setTimeout(() => abrirFicha(id), 700); return; }
    const habito = e.target.closest('[data-habito]');
    if (habito) { const h = est.habitos.find(x => x.id === habito.dataset.habito); h.feita = !h.feita; h.serie += h.feita ? 1 : -1; if (h.feita) faiscas(habito); renderHabitos(); renderTudoMenosLista(); return; }
    const vistaIr = e.target.closest('[data-vista-ir]');
    if (vistaIr) { porVista(vistaIr.dataset.vistaIr); ir('tarefas'); return; }
    if (e.target.closest('#bMais')) { capturar($('#bEntrada')); return; }
    const irPara = e.target.closest('[data-ir]');
    if (irPara) { ir(irPara.dataset.ir, { origem: irPara.closest('.mod') }); return; }
    if (e.target.closest('[data-capturar]')) { abrirCaptura(); return; }
    const vista = e.target.closest('[data-vista]');
    if (vista) { porVista(vista.dataset.vista); est.sel = null; fecharFicha(); renderVistas(); renderLista(true); return; }
    const areaB = e.target.closest('[data-area]');
    if (areaB) { escolherArea(areaB.dataset.area); return; }
    const cabeB = e.target.closest('[data-cabe]');
    if (cabeB) { const m = Number(cabeB.dataset.cabe); est.cabe = est.cabe === m ? null : m || null; renderLista(); return; }
    if (e.target.closest('[data-limpatar]')) { est.cabe = null; est.areaF = null; renderLista(true); return; }
    const amanha = e.target.closest('[data-amanha]');
    if (amanha) { moverPara(amanha.closest('.tarefa').dataset.id, 1); return; }
    const tri = e.target.closest('[data-tri]');
    if (tri) { const x = est.ts.find(y => y.id === tri.closest('.tarefa').dataset.id), antes = { ...x }, fot = A.fotografar('#lista .tarefa'); x.area = tri.dataset.tri; x.inbox = false; areasV.pulso(); renderLista(); A.flip(fot, '#lista .tarefa'); renderTudoMenosLista(); R.aviso(`foi para ${A.NOMES[x.area]}`, { acao: 'desfazer', aoAgir: () => { Object.keys(x).forEach(k => delete x[k]); Object.assign(x, antes); renderLista(); renderTudoMenosLista(); } }); return; }
    const copoB = e.target.closest('[data-tiracopo]');
    if (copoB) { const i = Number(copoB.dataset.tiracopo), c = est.copos[i]; est.copos.splice(i, 1); renderAgua(); renderTudoMenosLista(); R.aviso(`copo das ${c.hora} removido`, { acao: 'desfazer', aoAgir: () => { est.copos.splice(i, 0, c); renderAgua(); renderTudoMenosLista(); } }); return; }
    const check = e.target.closest('[data-check]');
    if (check) { alternar(check.closest('.tarefa').dataset.id); return; }
    const linha = e.target.closest('#lista .tarefa');
    if (linha) { abrirFicha(linha.dataset.id); return; }
    if (e.target.closest('[data-fechar]')) { fecharFicha(); return; }
    const acao = e.target.closest('[data-acao]');
    if (acao) { acaoFicha(acao.dataset.acao); return; }
    const ml = e.target.closest('[data-ml]');
    if (ml) { beber(+ml.dataset.ml, ml); return; }
    const hab = e.target.closest('[data-hab]');
    if (hab) { marcarHabito(hab.dataset.hab, e); return; }
    const cat = e.target.closest('[data-cat]');
    if (cat) { catSel = cat.dataset.cat; $$('#lancarCats button').forEach(b => b.classList.toggle('sel', b === cat)); return; }
    if (e.target.id === 'veu') { fecharCaptura(); fecharLancar(); }
  });
  ligar18();
  ligarDinheiro13();
  $('#lancarCancelar').addEventListener('click', fecharLancar);
  $('#lancarOk').addEventListener('click', confirmarLancar);
  $('#lancarValor').addEventListener('input', e => {
    centavos = Math.min(99999999, +(e.target.value.replace(/\D/g, '') || 0));
    e.target.value = NUM.format(centavos / 100);
  });
  $('#lancar').addEventListener('keydown', e => { if (e.key === 'Enter') confirmarLancar(); });
  $('#capturaEntrada').addEventListener('input', analisarCaptura);
  $('#capturaEntrada').addEventListener('keydown', e => { if (e.key === 'Enter') capturar(); });
  $('#bEntrada').addEventListener('input', anotarBento);
  $('#bEntrada').addEventListener('keydown', e => { if (e.key === 'Enter') capturar($('#bEntrada')); });

  document.addEventListener('keydown', e => {
    const digitando = e.target.closest?.('input, select, [contenteditable]');
    if (e.key === 'Escape') {
      if ($('#captura').classList.contains('aberta')) return fecharCaptura();
      if ($('#lancar').classList.contains('aberta')) return fecharLancar();
      if (est.ficha) return fecharFicha();
      if (digitando) e.target.blur();
      return;
    }
    if (digitando || e.metaKey || e.ctrlKey || e.altKey) return;
    if (/^[1-4]$/.test(e.key)) { ir(ROTAS[+e.key - 1]); return; }
    if (e.key === 'n') { e.preventDefault(); abrirCaptura(); return; }
    if (rota === 'tarefas') {
      if (e.key === 'ArrowDown' || e.key === 'j') { e.preventDefault(); moverSel(1); }
      if (e.key === 'ArrowUp' || e.key === 'k') { e.preventDefault(); moverSel(-1); }
      if (e.key === 'Enter' && est.sel) abrirFicha(est.sel);
      if ((e.key === 'x' || e.key === 't') && est.sel) alternar(est.sel);
      if (e.key === 'd' && est.ficha) acaoFicha('duplicar');
      if ((e.key === 'Backspace' || e.key === 'Delete') && est.ficha) acaoFicha('excluir');
    }
    if (rota === 'corpo' && (e.key === 'a' || e.key === '+')) beber(250, $('#aguaPeca'));
    if (rota === 'dinheiro' && e.key === 'l') { e.preventDefault(); abrirLancar(); }
  });

  /* ---------- abertura ---------- */
  function abrir() {
    const d = agora(), h = d.getHours(), ab = abertasHoje().length, hab = est.habitos.length - habFeitos(), at = atrasadas(), l = livre(), n = ab + hab;
    I.abertura({
      saudacao: h < 5 ? 'boa madrugada' : h < 12 ? 'bom dia' : h < 18 ? 'boa tarde' : 'boa noite',
      dia: `${DIAS_L[d.getDay()]} ${dois(d.getDate())}.${dois(d.getMonth() + 1)} · ${dois(h)}:${dois(d.getMinutes())}`,
      total: n, resto: n === 1 ? 'coisa<br>hoje' : 'coisas<br>hoje', barra: marca,
      chamadas: [
        ['tarefas', `${ab} ${ab === 1 ? 'aberta' : 'abertas'}`, at ? `${at} ${at === 1 ? 'atrasada' : 'atrasadas'}` : 'nada atrasado', at > 0],
        ['corpo', `${litros(totalAgua())} de ${litros(est.meta)} l`, `${est.habitos.length - hab} de ${est.habitos.length} hábitos`],
        ['dinheiro', `${l.valor < 0 ? '−' : ''}${brl(l.valor)}`, `livre até ${rotDia(l.off)}`, l.valor < 0],
      ],
      aoChegar: () => entrar(rota),
    });
  }

  /* ---------- início ---------- */
  R.rola(document);
  R.ponteiroVidro();
  R.magnetico(document);
  marca = logo();
  agua = I.garrafa($('#aguaPeca'), { aoBeber: () => beber(250, $('#aguaPeca')) });
  cartaoV = I.placas($('#cartaoPeca')); preV = I.relevo($('#preGraf'));
  diaV = I.adn($('#diaPeca'), { soltando: () => !!arrastada, aoAnotar: h => { const c = $('#bEntrada'); const x = agora(), nd = new Date(x.getFullYear(), x.getMonth(), x.getDate() + diaSel).getDay(); c.value = ` ${diaSel === 1 ? 'amanhã' : diaSel > 1 && diaSel < 7 ? ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'][nd] : 'hoje'} ${h}`; c.focus(); c.setSelectionRange(0, 0); anotarBento(); } }); mesV = I.canos($('#mesPeca'), { aoFechar: id => $(`.rec13-chave[data-rec="${id}"]`).click() }); cestaV = I.cesta($('#cestaPeca')); areasV = I.engrenagens($('#areasPeca'), { aoEscolher: id => escolherArea(id) }); rodaV = I.roda($('#rodaPeca'), { aoParar: d => { rodaTexto(d); const g = $(`#extrato [data-off="${d.off}"]`), r = $('#extrato'); if (g) r.scrollTo({ top: g.offsetTop - r.offsetTop, behavior: R.REDUZ ? 'auto' : 'smooth' }); marcaDia(d.off); } }); moedasV = I.moedas($('#moedasPeca'));
  const [inicial, sub] = location.hash.slice(1).split('/');
  if (DVS.some(x => x[0] === sub)) dv = sub;
  if (ROTAS.includes(inicial)) {
    rota = inicial;
    document.body.dataset.rota = rota;
    $$('.tela').forEach(t => { t.hidden = t.dataset.tela !== rota; });
  }
  renderTudo();
  requestAnimationFrame(marcarNav);
  document.fonts.ready.then(marcarNav);
  $('#extrato').addEventListener('pointerover', e => { const l = e.target.closest('[data-lanc]'), x = l && est.lanc.find(y => y.id === l.dataset.lanc); if (x) { rodaV.ir(agora().getDate() - 1 + x.dia); } });
  addEventListener('resize', marcarNav);
  relogio();
  setInterval(relogio, 1000);
  $('#repetir').addEventListener('click', () => abrir());
  ligar29();
  const params = new URLSearchParams(location.search);
  if (params.has('acesso')) { entrar(rota); acesso(); } else if (params.has('sem-abertura')) entrar(rota); else abrir();
})();
