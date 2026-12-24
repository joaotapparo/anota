(() => {
  'use strict';
  const A = window.Anota, D = window.Anota10, R = window.R11;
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
  const METAS13 = { moradia: 60000, transporte: 12000, mercado: 10000, lazer: 15000 };

  const est = {
    ts: A.dados(),
    vista: 'hoje',
    sel: null,
    ficha: null,
    habitos: D.habitos.map(h => ({ ...h })),
    copos: D.agua.copos.map(c => ({ ...c })),
    meta: D.agua.meta,
    metas: D.dinheiro.metas.map(m => ({ cat: m.cat, meta: METAS13[m.cat] ?? m.meta })),
    contas: [{ id: 'c', nome: 'conta' }, { id: 'v', nome: 'vale' }],
    ajustes: { c: 182345, v: 0 },
    filtro: null,
    aba: 'lanc',
    selL: null,
    recorrentes: [
      { id: 'r1', desc: 'condomínio', valor: -38000, dia: diaMes(-1), ativa: true },
      { id: 'r2', desc: 'assinatura de música', valor: -2190, dia: diaMes(-2), ativa: true },
      { id: 'r3', desc: 'salário', valor: 750000, dia: diaMes(-5), ativa: true },
      { id: 'r4', desc: 'academia', valor: -11990, dia: 15, ativa: false },
    ],
    lanc: [
      { id: 'l1', dia: 0, desc: 'feira da manhã', cat: 'mercado', valor: -9535, conta: 'v' },
      { id: 'l2', dia: 0, desc: 'padaria', cat: 'mercado', valor: -1890, conta: 'c' },
      { id: 'l3', dia: -1, desc: 'condomínio', cat: 'moradia', valor: -38000, conta: 'c', rec: 'r1' },
      { id: 'l4', dia: -1, desc: 'corrida de app', cat: 'transporte', valor: -2340, conta: 'c' },
      { id: 'l5', dia: -2, desc: 'consulta', cat: 'saúde', valor: -30000, conta: 'c' },
      { id: 'l6', dia: -2, desc: 'assinatura de música', cat: 'lazer', valor: -2190, conta: 'c', rec: 'r2' },
      { id: 'l7', dia: -3, desc: 'farmácia', cat: 'saúde', valor: -4610, conta: 'c' },
      { id: 'l8', dia: -5, desc: 'salário', cat: 'renda', valor: 750000, conta: 'c', rec: 'r3' },
      { id: 'l9', dia: -5, desc: 'vale do mês', cat: 'renda', valor: 80000, conta: 'v' },
      { id: 'l10', dia: -6, desc: 'cinema', cat: 'lazer', valor: -6400, conta: 'c' },
    ],
  };
  let rota = 'inicio';
  let novo = 0;

  /* ---------- derivados ---------- */
  const doDia = () => A.conjunto(est.ts, 'hoje');
  const abertasHoje = () => doDia().filter(t => !t.feita);
  const atrasadas = () => doDia().filter(t => !t.feita && t.atraso).length;
  const totalAgua = () => est.copos.reduce((s, c) => s + c.ml, 0);
  const habFeitos = () => est.habitos.filter(h => h.feita).length;
  const saldoConta = c => est.lanc.filter(l => l.conta === c).reduce((s, l) => s + l.valor, 0) + est.ajustes[c];
  const saldo = () => est.contas.reduce((s, c) => s + saldoConta(c.id), 0);
  const saidasMes = () => est.lanc.filter(l => l.valor < 0).reduce((s, l) => s - l.valor, 0);
  const gastoCat = cat => est.lanc.filter(l => l.cat === cat && l.valor < 0).reduce((s, l) => s - l.valor, 0);
  const metasPct = () => Math.round(est.metas.reduce((s, m) => s + Math.min(gastoCat(m.cat), m.meta), 0) / est.metas.reduce((s, m) => s + m.meta, 0) * 100);
  const proxima = () => abertasHoje().filter(t => t.hora && t.hora >= hhmm()).sort((a, b) => a.hora.localeCompare(b.hora))[0] ?? abertasHoje().find(t => t.hora);
  const rotVista = v => v === 'hoje' ? 'hoje' : v === 'inbox' ? 'inbox' : v.startsWith('area:') ? A.NOMES[v.slice(5)] : A.PROJETO;

  /* ---------- logo ---------- */
  function logo() {
    const e = Estrela.criar($('#logo'), { entrada: false, ganho: 1.35 });
    const botao = $('#logo').parentElement;
    let pronto = 0;
    botao.addEventListener('pointerenter', () => { if (performance.now() > pronto) { pronto = performance.now() + 1200; e.girar(); } });
    return e;
  }

  /* ---------- navegação ---------- */
  function marcarNav() {
    const nav = $('#nav');
    $$('button', nav).forEach(b => b.classList.toggle('ativa', b.dataset.ir === rota));
    const ativa = $('button.ativa', nav), luz = $('#navLuz');
    if (ativa) { luz.style.left = ativa.offsetLeft + 'px'; luz.style.width = ativa.offsetWidth + 'px'; }
  }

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
      history.replaceState(null, '', '#' + nova);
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
    if (nome === 'tarefas') { renderLista(true); desenharOnda(); }
    if (nome === 'dinheiro') { desenharMedidor(true); renderCategorias(true); }
    if (nome === 'corpo') { renderAgua(true); }
    if (nome === 'inicio') renderInicio(true);
  }

  /* ---------- letreiro ---------- */
  function renderLetreiro() {
    const p = proxima();
    const atr = doDia().find(t => !t.feita && t.atraso);
    const itens = [
      atr ? `<b>${atrasadas()} atrasadas</b> — ${esc(atr.titulo)}` : '<b>nada atrasado</b>',
      p ? `próxima <b>${p.hora}</b> ${esc(p.titulo)}` : 'agenda livre',
      `água <b>${litros(totalAgua())}</b> / ${litros(est.meta)} l`,
      `hábitos <b>${habFeitos()}/${est.habitos.length}</b>`,
      `saldo <b>${brl(saldo())}</b>`,
      `metas em <b>${metasPct()}%</b>`,
      `inbox <b>${A.abertos(est.ts, 'inbox')}</b> notas`,
    ];
    const bloco = itens.map(i => `<span>${i}</span><span>✦</span>`).join('');
    $('#letreiro').innerHTML = bloco + bloco;
  }

  /* ---------- INÍCIO ---------- */
  const MESES_C = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const HIST = [391000, 425000, 348000, 492000, 410000];
  const SEMANA_N = { dom: 0, seg: 1, ter: 2, qua: 3, qui: 4, sex: 5, 'sáb': 6 };
  const minDe = h => { const [a, b] = h.split(':').map(Number); return a * 60 + b; };
  const agoraMin = () => { const d = agora(); return d.getHours() * 60 + d.getMinutes(); };
  const faltaTxt = t => { const f = minDe(t.hora) - agoraMin(); return f > 0 ? `em ${Math.floor(f / 60)}h${dois(f % 60)}` : 'agora'; };
  const IC_AREA = '<svg viewBox="0 0 20 20"><rect x="4" y="4" width="12" height="12" rx="2"/></svg>';
  const IC_REP = '<svg viewBox="0 0 20 20"><path d="M5 8a5 5 0 0 1 9-2l1 1M15 12a5 5 0 0 1-9 2l-1-1M15 4v3h-3M5 16v-3h3"/></svg>';
  const IC_REL = '<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="6.5"/><path d="M10 6.5V10l2.5 1.5"/></svg>';
  const IC_NOTA = '<svg viewBox="0 0 20 20"><path d="M5 4h10v12H5zM8 8h4M8 11h4"/></svg>';
  const IC_GOTA = '<svg viewBox="0 0 20 20"><path d="M10 3c3 4 5 6.5 5 9a5 5 0 0 1-10 0c0-2.5 2-5 5-9z"/></svg>';

  function renderInicio(entrada = false) {
    const d = agora();
    const tarefas = abertasHoje().length, habPend = est.habitos.length - habFeitos();
    const s = A.saudacao();
    $('#bSaud').textContent = s[0].toUpperCase() + s.slice(1) + '.';
    $('#bData').dataset.final = `${DIAS_L[d.getDay()]} ${dois(d.getDate())}.${dois(d.getMonth() + 1)}`;
    if (!$('#t-inicio').classList.contains('entrou')) $('#bData').textContent = $('#bData').dataset.final;
    const num = $('#bNum'), coisas = String(tarefas + habPend);
    if (num.textContent !== coisas) R.decifra(num, coisas, 420);
    heroi(); bilhete(); gastos(entrada); calendario(); cartaoHabitos(); pilha(); plano();
    R.rola($('#t-inicio'));
  }

  function heroi() {
    const p = proxima(), el = $('#bHeroi');
    const arte = '<div class="h-arte" aria-hidden="true"><i></i><i></i><i></i></div>';
    if (!p) { el.innerHTML = `${arte}<div class="h-base"><p class="mono h-local">agenda livre</p><b class="h-hora">--:--</b><h2 class="h-tit">Nada com hora até o fim do dia.</h2></div>`; return; }
    el.innerHTML = `${arte}
      <div class="h-topo"><span class="faixa"><span><i class="pulso"></i> próxima · <b>${faltaTxt(p)}</b></span></span><button class="quad" data-abrir="${p.id}" aria-label="abrir a ficha">↗</button></div>
      <div class="h-base">
        <p class="mono h-local">${esc(p.area ? A.NOMES[p.area] : 'inbox')} · hoje</p>
        <div class="h-linha"><b class="h-hora">${p.hora}</b><button class="pilula" data-concluir="${p.id}"><span class="pilula-ic">✓</span><span data-rola>Concluir</span></button></div>
        <h2 class="h-tit">${esc(p.titulo)}</h2>
        <div class="h-chips console">
          <div>${IC_AREA}<span class="mono">área</span><b>${esc(p.area ? A.NOMES[p.area] : 'inbox')}</b></div>
          <div>${IC_REP}<span class="mono">repete</span><b>${p.repete ? 'semanal' : 'não'}</b></div>
          <div>${IC_REL}<span class="mono">falta</span><b>${faltaTxt(p).replace('em ', '')}</b></div>
          <div>${IC_NOTA}<span class="mono">nota</span><b>${p.nota ? 'sim' : '—'}</b></div>
        </div>
      </div>`;
  }

  function bilhete() {
    const total = totalAgua(), ult = est.copos[est.copos.length - 1];
    $('#bAgua').innerHTML = `
      <div class="card-cab"><b>Água</b><span class="mono">${Math.round(total / est.meta * 100)}% da meta</span></div>
      <div class="t-rota"><div><b>${litros(total)}</b><span class="mono">agora</span></div><i class="t-traco"></i><button class="t-gota" data-ml="250" title="+250 ml">${IC_GOTA}</button><i class="t-traco"></i><div class="dir"><b>${litros(est.meta)}</b><span class="mono">meta</span></div></div>
      <div class="t-picote"></div>
      <div class="t-base"><div><span class="mono">copos</span><b>${est.copos.length}</b></div><div><span class="mono">último</span><b>${ult ? ult.hora : '—'}</b></div><div><span class="mono">série</span><b>6 dias</b></div></div>`;
  }

  function gastos(entrada) {
    const d = agora();
    const vals = [...HIST, saidasMes()];
    const max = Math.max(...vals);
    const k = v => (v / 100000).toFixed(1).replace('.', ',') + 'k';
    $('#bGastoTotal').textContent = `R$ ${INT.format(Math.round(saidasMes() / 100))}`;
    $('#bBarras').innerHTML = vals.map((v, i) => {
      const m = MESES_C[(d.getMonth() - 5 + i + 12) % 12];
      return `<div class="g-col ${i === 5 ? 'atual' : ''}" style="--k:${i}"><span class="mono">${k(v)}</span><i style="height:${entrada ? 4 : v / max * 100}%" data-h="${v / max * 100}"></i><span class="mono">${m}</span></div>`;
    }).join('');
    if (entrada) requestAnimationFrame(() => setTimeout(() => $$('#bBarras i').forEach(i => { i.style.height = i.dataset.h + '%'; }), 250));
  }

  function proximaData(t) {
    const d = agora();
    if (t.quando === 'amanhã') return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
    if (t.quando in SEMANA_N) { const diff = (SEMANA_N[t.quando] - d.getDay() + 7) % 7 || 7; return new Date(d.getFullYear(), d.getMonth(), d.getDate() + diff); }
    return null;
  }
  function calendario() {
    const d = agora(), ano = d.getFullYear(), mes = d.getMonth();
    $('#bMes').textContent = `${D.MESES[mes][0].toUpperCase() + D.MESES[mes].slice(1)} ${ano}`;
    const primeiro = new Date(ano, mes, 1), vazio = (primeiro.getDay() + 6) % 7, dias = new Date(ano, mes + 1, 0).getDate();
    const seg = d.getDate() - (d.getDay() + 6) % 7, dom = seg + 6;
    $('#bSemana').textContent = `semana ${Math.max(1, seg)}–${Math.min(dias, dom)}`;
    const marcas = new Map();
    marcas.set(d.getDate(), abertasHoje().length);
    est.ts.filter(t => !t.feita && t.quando).forEach(t => { const x = proximaData(t); if (x && x.getMonth() === mes) marcas.set(x.getDate(), (marcas.get(x.getDate()) || 0) + 1); });
    let h = '';
    for (let i = 0; i < vazio; i++) h += '<span class="cal-d fora"></span>';
    for (let n = 1; n <= dias; n++) {
      const c = ['cal-d'];
      if (n < d.getDate()) c.push('passado');
      if (n >= seg && n <= dom) { c.push('semana'); if (n === Math.max(1, seg)) c.push('ini'); if (n === Math.min(dias, dom)) c.push('fim'); }
      if (n === d.getDate()) c.push('hoje');
      const m = marcas.get(n);
      h += `<span class="${c.join(' ')}" title="${m ? m + ' tarefas' : ''}"><span>${n}</span>${m ? `<i>${'•'.repeat(Math.min(3, m))}</i>` : ''}</span>`;
    }
    $('#bCal').innerHTML = h;
  }

  function cartaoHabitos() {
    $('#bHabN').textContent = `${habFeitos()}/${est.habitos.length}`;
    $('#bHabitos').innerHTML = est.habitos.map(h => `<div class="hb ${h.feita ? 'feito' : ''}"><span>${esc(h.titulo)}</span><span class="mono">${h.serie} dias</span><button data-habito="${h.id}" aria-label="marcar">✓</button></div>`).join('');
  }

  function pilha() {
    const inbox = est.ts.filter(t => t.inbox && !t.feita);
    $('#bInboxN').textContent = dois(inbox.length);
    $('#bNotas').innerHTML = inbox.slice(0, 3).map((t, i) => `<span style="--i:${i}">${esc(t.titulo)}</span>`).join('');
    const atr = doDia().filter(t => !t.feita && t.atraso);
    $('#bAtrasoN').textContent = dois(atr.length);
    $('#bAtrasos').innerHTML = atr.length ? atr.map(t => `<button class="at" data-abrir="${t.id}"><span>${esc(t.titulo)}</span><span class="mono">${esc(t.atraso)}</span></button>`).join('') : '<p class="mono vazio">nada atrasado</p>';
  }

  function plano() {
    const ts = doDia().slice().sort((a, b) => (a.hora || '99').localeCompare(b.hora || '99'));
    $('#bPlanoN').textContent = `${ts.filter(t => t.feita).length} de ${ts.length} feitas`;
    $('#bPlano').innerHTML = ts.map(t => `<div class="p-linha ${t.feita ? 'feita' : ''}"><span class="p-ic">${t.hora ?? '··:··'}</span><div class="p-tt"><b>${esc(t.titulo)}</b><span class="mono">${esc(t.area ? A.NOMES[t.area] : 'inbox')}${t.atraso ? ' · atrasada' : ''}</span></div><button class="p-bt" data-concluir="${t.id}">${t.feita ? 'feito' : 'fazer'}</button></div>`).join('');
  }

  function relogio() {
    const d = agora();
    $('#bHora').textContent = `${hhmm(d)}:${dois(d.getSeconds())}`;
    if (d.getSeconds() === 0) { heroi(); R.rola($('#bHeroi')); }
  }

  function anotarBento() {
    const v = $('#bEntrada').value;
    const r = A.analisar(v);
    $('#bQuando').textContent = v.trim() && r.data ? A.rotuloData(r) : '—';
    $('#bDestino').textContent = v.trim() ? A.montarCaptura(v).destino : 'inbox';
  }

  /* ---------- TAREFAS ---------- */
  function renderVistas() {
    $('#vistas').innerHTML = A.VISTAS.map(v => `<li><button class="${v === est.vista ? 'ativa' : ''}" data-vista="${v}"><i class="q"></i><span data-rola>${esc(rotVista(v))}</span><span class="n">${dois(A.abertos(est.ts, v))}</span></button></li>`).join('');
    R.rola($('#vistas'));
    const sem = D.semana;
    $('#barrinhas').innerHTML = sem.map((d, i) => {
      const [f, t] = d.hoje ? [doDia().filter(x => x.feita).length, doDia().length] : d.tarefas.split('/').map(Number);
      const h = t ? Math.max(6, f / t * 100) : 6;
      return `<div><i class="${d.hoje ? 'hoje' : ''}" style="height:${h}%"></i><span>${d.nome[0]}</span></div>`;
    }).join('');
  }

  const CHECK = '<svg viewBox="0 0 16 16"><path d="M3 8.5l3.2 3.2L13 4.5"/></svg>';
  function linhaTarefa(t) {
    const meta = [t.area ? A.NOMES[t.area] : 'inbox', t.atraso ? `desde ${t.atraso}` : t.quando ? t.quando : t.pin ? 'fixada no hoje' : '', t.repete ? 'repete' : '', t.nota ? 'nota' : ''].filter(Boolean).join(' · ');
    const hora = t.atraso ? 'atrasada' : t.hora ?? (t.quando ? t.quando : '—');
    return `<div class="tarefa ${t.feita ? 'feita' : ''} ${t.atraso && !t.feita ? 'atrasada' : ''} ${est.sel === t.id ? 'sel' : ''}" data-id="${t.id}">
      <button class="check" data-check aria-label="concluir">${CHECK}</button>
      <div class="tt"><span class="titulo">${esc(t.titulo)}</span><span class="mono meta">${esc(meta)}</span></div>
      <span class="mono hora">${esc(hora)}</span></div>`;
  }

  function renderLista(entrada = false) {
    const g = A.grupos(est.ts, est.vista);
    $('#lista').innerHTML = g.length ? g.map(([nome, ts]) => `<div class="mono grupo-rot"><span>${esc(nome)}</span><span>${dois(ts.length)}</span></div>${ts.map(linhaTarefa).join('')}`).join('') : '<p class="mono grupo-rot">nada por aqui</p>';
    if (entrada && !R.REDUZ) $$('#lista .tarefa, #lista .grupo-rot').forEach((el, i) => el.animate([{ opacity: 0, transform: 'translateY(16px)', filter: 'blur(6px)' }, { opacity: 1, transform: 'none', filter: 'none' }], { duration: 700, delay: 140 + i * 40, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'backwards' }));
    renderContador();
  }

  function renderContador() {
    const itens = A.conjunto(est.ts, est.vista);
    const ab = itens.filter(t => !t.feita).length;
    R.conta($('#tarNum'), ab, { fmt: v => dois(Math.round(v)) });
    $('#tarRot').textContent = 'abertas';
    $('#tarDe').textContent = `de ${dois(itens.length)} · ${rotVista(est.vista)}`;
    const atr = itens.filter(t => !t.feita && t.atraso).length;
    $('#tarAtraso').textContent = atr ? `${atr} atrasadas` : 'em dia';
    desenharOnda();
  }

  function desenharOnda() {
    const itens = A.conjunto(est.ts, est.vista);
    const feitas = itens.filter(t => t.feita).length, total = itens.length || 1;
    const frac = feitas / total;
    const svg = $('#onda');
    if (!svg.dataset.pronta) {
      let d = '';
      for (let x = 0; x <= 440; x += 2) d += `${x ? 'L' : 'M'}${x} ${40 + Math.sin(x / 440 * Math.PI * 2 * 22) * 24}`;
      svg.innerHTML = `<path class="base" d="${d}"/><path class="feito" d="${d}"/><circle class="marca" r="6" cx="0" cy="0"/>`;
      svg.dataset.pronta = '1';
    }
    $('.feito', svg).style.clipPath = `inset(0 ${(1 - frac) * 100}% 0 0)`;
    const x = frac * 440, y = 40 + Math.sin(x / 440 * Math.PI * 2 * 22) * 24;
    $('.marca', svg).style.transform = `translate(${x}px, ${y}px)`;
    $('#ondaFeitas').textContent = `${feitas} feitas`;
    $('#ondaTotal').textContent = total;
  }

  function faiscas(el, cor = 'var(--sinal)') {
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

  const QUANDO = [{ rot: 'hoje · sem hora', f: { pin: true, hora: null, quando: null } }, { rot: 'hoje · 14:00', f: { pin: false, hora: '14:00', quando: null } }, { rot: 'amanhã', f: { pin: false, hora: null, quando: 'amanhã' } }, { rot: 'sem data', f: { pin: false, hora: null, quando: null } }];
  const AREAS = Object.keys(A.NOMES);

  function abrirFicha(id, animar = true) {
    const t = est.ts.find(x => x.id === id);
    if (!t) return;
    est.ficha = id; est.sel = id;
    $$('#lista .tarefa').forEach(l => l.classList.toggle('sel', l.dataset.id === id));
    const f = $('#ficha');
    f.innerHTML = `
      <div class="faixa"><span>tarefa / ${esc(t.id)} · <b data-decifra>${t.feita ? 'concluída' : 'aberta'}</b></span><button class="fechar" data-fechar aria-label="fechar">×</button></div>
      <span class="ficha-area mono" data-entra><i></i>${esc(t.area ? A.NOMES[t.area] : 'inbox')}${t.projeto ? ' · ' + esc(A.PROJETO) : ''}</span>
      <h3 class="ficha-titulo" contenteditable="plaintext-only" spellcheck="false" data-entra>${esc(t.titulo)}</h3>
      <p class="ficha-nota" contenteditable="plaintext-only" data-entra>${esc(t.nota ?? '')}</p>
      <div class="campos" data-entra>
        <button class="campo" data-campo="quando"><span class="mono">quando</span><b>${esc(A.vencimento(t))}</b></button>
        <button class="campo" data-campo="onde"><span class="mono">onde</span><b>${esc(t.area ? A.NOMES[t.area] : 'inbox')}</b></button>
        <button class="campo" data-campo="repete"><span class="mono">repete</span><b>${t.repete ? 'toda semana' : 'não'}</b></button>
        <button class="campo" data-campo="fixar"><span class="mono">fixar no hoje</span><b>${t.pin ? 'sim' : 'não'}</b></button>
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
    if (!est.ficha && silencioso) return;
    est.ficha = null;
    const f = $('#ficha');
    f.classList.remove('aberta');
    f.setAttribute('aria-hidden', 'true');
    $('#t-tarefas').classList.remove('com-ficha');
  }

  function mudarCampo(campo) {
    const t = est.ts.find(x => x.id === est.ficha);
    if (!t) return;
    const antes = { ...t };
    if (campo === 'quando') {
      const atual = QUANDO.findIndex(q => q.rot === A.vencimento(t));
      Object.assign(t, QUANDO[(atual + 1) % QUANDO.length].f, { atraso: null });
    }
    if (campo === 'onde') t.area = AREAS[(AREAS.indexOf(t.area) + 1) % AREAS.length];
    if (campo === 'repete') t.repete = !t.repete;
    if (campo === 'fixar') t.pin = !t.pin;
    const saiu = !A.conjunto(est.ts, est.vista).some(x => x.id === t.id);
    abrirFicha(t.id, false);
    const b = $(`[data-campo="${campo}"] b`);
    if (b) R.decifra(b, b.textContent, 380);
    renderLista();
    renderTudoMenosLista();
    if (saiu || campo === 'onde') R.aviso(saiu ? `saiu de ${rotVista(est.vista)}` : `movida para ${A.NOMES[t.area]}`, { acao: 'desfazer', aoAgir: () => { Object.assign(t, antes); renderLista(); renderTudoMenosLista(); if (est.ficha) abrirFicha(t.id, false); } });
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
  function renderAgua(entrada = false) {
    const total = totalAgua();
    R.conta($('#aguaNum'), total, { fmt: litros, de: entrada ? 0 : undefined, dur: entrada ? 1400 : 900 });
    $('#aguaMeta').textContent = `de ${litros(est.meta)}`;
    const tr = $('#aguaTracos'), n = 48, on = Math.round(Math.min(1, total / est.meta) * n);
    if (tr.children.length !== n) tr.innerHTML = Array.from({ length: n }, (_, k) => `<i style="--k:${k}"></i>`).join('');
    [...tr.children].forEach((i, k) => i.classList.toggle('on', k < on));
    $('#aguaCopos').textContent = `${est.copos.length} copos · ${INT.format(total)} ml`;
    $('#ultimaHora').textContent = est.copos.length ? `última ${est.copos[est.copos.length - 1].hora}` : 'nenhum copo';
    grafico(entrada);
    agua.nivel(total / est.meta);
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
      const cor = futuro ? '#cdc9c1' : acum >= ideal ? 'var(--eletrico)' : '#2a2a2a';
      linhas += `<line x1="${x}" x2="${x}" y1="${H + 6}" y2="${H + 6 - h}" stroke="${cor}" stroke-width="1.4" ${futuro ? 'stroke-dasharray="1 3"' : ''} style="--k:${x / 4}"/>`;
    }
    const xa = Math.max(0, Math.min(W, (minAgora - ini) / (fim - ini) * W));
    svg.innerHTML = `<line x1="0" y1="${H + 6}" x2="${W}" y2="${H + 6 - H * 1}" stroke="var(--tinta)" stroke-width="1" stroke-dasharray="3 4" opacity=".5"/>${linhas}<line x1="${xa}" x2="${xa}" y1="-4" y2="${H + 8}" stroke="var(--sinal)" stroke-width="1.2"/><circle cx="${xa}" cy="-4" r="4" fill="var(--sinal)"/><text x="${xa + 8}" y="0" font-family="Geist Mono" font-size="10" fill="var(--sinal)">AGORA</text><text x="${W}" y="${6 - 8}" text-anchor="end" font-family="Geist Mono" font-size="10" fill="var(--tinta-3)">RITMO IDEAL</text>`;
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

  function criarAgua() {
    const cv = $('#aguaCanvas'), cap = $('#capsula'), ctx = cv.getContext('2d');
    let W = 0, H = 0, dpr = 1, alvo = .6, nivel = 0, vn = 0, amp = 6, inclina = 0, inclinaAlvo = 0;
    const bolhas = Array.from({ length: 26 }, () => ({ x: Math.random(), y: Math.random(), r: 1 + Math.random() * 3, v: .03 + Math.random() * .08 }));
    const ajustar = () => { W = cap.clientWidth; H = cap.clientHeight; dpr = Math.min(2, devicePixelRatio || 1); cv.width = W * dpr; cv.height = H * dpr; };
    new ResizeObserver(ajustar).observe(cap);
    cap.addEventListener('pointermove', e => { const b = cap.getBoundingClientRect(); inclinaAlvo = ((e.clientX - b.left) / b.width - .5) * 40; });
    cap.addEventListener('pointerleave', () => { inclinaAlvo = 0; });
    cap.addEventListener('click', () => beber(250, cap));
    let t0 = performance.now();
    const passo = t => {
      requestAnimationFrame(passo);
      if (rota !== 'corpo' || !W) return;
      const dt = Math.min(.05, (t - t0) / 1000); t0 = t;
      vn += ((alvo - nivel) * 40 - vn * 7) * dt; nivel += vn * dt;
      amp += (6 - amp) * dt * 1.5;
      inclina += (inclinaAlvo - inclina) * dt * 4;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const base = H * (1 - Math.min(1.04, nivel) * .92) - 6;
      const s = t / 1000;
      const onda = (fase, a, f, cor1, cor2) => {
        ctx.beginPath();
        ctx.moveTo(0, H);
        for (let x = 0; x <= W; x += 3) {
          const y = base + Math.sin(x * f + s * 2.2 + fase) * a + Math.sin(x * f * 2.3 - s * 1.4) * a * .35 + (x / W - .5) * inclina;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(W, H);
        ctx.closePath();
        const g = ctx.createLinearGradient(0, base - 20, 0, H);
        g.addColorStop(0, cor1); g.addColorStop(1, cor2);
        ctx.fillStyle = g;
        ctx.fill();
      };
      onda(1.7, amp * .8, .028, 'rgba(120,150,255,.55)', 'rgba(40,70,230,.55)');
      onda(0, amp, .022, 'rgba(70,110,255,.92)', 'rgba(20,40,170,.96)');
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      for (const b of bolhas) {
        b.y -= b.v * dt;
        if (b.y < 0) { b.y = 1; b.x = Math.random(); }
        const y = base + (H - base) * b.y, x = b.x * W + Math.sin(s * 2 + b.y * 10) * 4;
        if (y > base + 6) { ctx.beginPath(); ctx.arc(x, y, b.r, 0, 6.29); ctx.fill(); }
      }
      ctx.strokeStyle = 'rgba(255,255,255,.7)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let x = 0; x <= W; x += 3) {
        const y = base + Math.sin(x * .022 + s * 2.2) * amp + Math.sin(x * .022 * 2.3 - s * 1.4) * amp * .35 + (x / W - .5) * inclina;
        x ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.stroke();
    };
    requestAnimationFrame(passo);
    return { nivel: v => { alvo = v; }, respingo: ml => { amp = 14 + ml / 25; vn += .9; } };
  }
  let agua, marca;

  const ICONES = [
    '<svg viewBox="0 0 24 24"><path d="M4 14h16M6 14l1.5 6h9L18 14M9 10c0-2 1-3 3-3s3 1 3 3M12 4v3"/></svg>',
    '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/></svg>',
    '<svg viewBox="0 0 24 24"><path d="M12 21c-4-3-7-6-7-10a7 7 0 0 1 14 0c0 4-3 7-7 10z"/><path d="M12 8v6M9 11h6"/></svg>',
  ];
  function renderHabitos() {
    const tiles = $('#tiles');
    if (tiles.children.length !== est.habitos.length) {
      tiles.innerHTML = est.habitos.map((h, i) => `<button class="tile t${i % 3}" data-hab="${h.id}" data-entra><i class="tinta"></i><span class="ok">✓</span>${ICONES[i % 3]}<div><b><span class="serie">${h.serie}</span><small>d</small></b><span class="nome">${esc(h.titulo)}</span><span class="mono freq">${esc(h.freq)}</span></div></button>`).join('');
    }
    est.habitos.forEach(h => $(`[data-hab="${h.id}"]`)?.classList.toggle('feito', !!h.feita));
    $('#habConta').textContent = `${habFeitos()}/${est.habitos.length}`;
    const sem = D.semana;
    $('#semanaCab').innerHTML = '<span></span>' + sem.map(d => `<span class="${d.hoje ? 'hoje' : ''}">${d.nome}</span>`).join('');
    const hash = s => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
    $('#semanaHab').innerHTML = est.habitos.map(h => `<div class="hab-linha"><span>${esc(h.titulo)}</span>${sem.map(d => {
      if (d.off > 0) return '<i class="fora"></i>';
      if (d.hoje) return `<i class="hoje ${h.feita ? 'on' : ''}"></i>`;
      return `<i class="${hash(h.id + d.off) % 4 ? 'on' : ''}"></i>`;
    }).join('')}</div>`).join('');
    const rec = est.habitos.reduce((a, b) => b.serie > a.serie ? b : a);
    R.conta($('#recordeNum'), rec.serie);
    $('#recordeNome').textContent = `${rec.titulo} · maior série`;
  }

  function marcarHabito(id, ev) {
    const h = est.habitos.find(x => x.id === id);
    const tile = $(`[data-hab="${id}"]`);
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
  function desenharMedidor(entrada = false) {
    const svg = $('#medidor');
    const N = 48, cx = 150, cy = 160, r1 = 112, r2 = 142;
    if (!svg.dataset.pronto) {
      svg.setAttribute('viewBox', '0 0 300 170');
      let s = '';
      for (let i = 0; i < N; i++) {
        const a = Math.PI + i / (N - 1) * Math.PI;
        const rr = i % 6 === 0 ? r1 - 8 : r1;
        s += `<line x1="${cx + rr * Math.cos(a)}" y1="${cy + rr * Math.sin(a)}" x2="${cx + r2 * Math.cos(a)}" y2="${cy + r2 * Math.sin(a)}"/>`;
      }
      svg.innerHTML = s;
      svg.dataset.pronto = '1';
    }
    const pct = metasPct(), on = Math.round(Math.min(1, pct / 100) * N);
    const linhas = $$('line', svg);
    linhas.forEach((l, i) => {
      const atraso = entrada ? i * 22 : 0;
      setTimeout(() => { l.classList.toggle('on', i < on); l.classList.toggle('alto', i < on && i >= N * .8); }, atraso);
      if (entrada) l.classList.remove('on', 'alto');
    });
    R.conta($('#metasNum'), pct, { fmt: v => Math.round(v) + '%', de: entrada ? 0 : undefined, dur: entrada ? 1200 : 800 });
  }

  function renderCategorias(entrada = false) {
    $('#categorias').innerHTML = est.metas.map(m => {
      const p = gastoCat(m.cat) / m.meta, on = Math.round(Math.min(1, p) * 20);
      return `<li><span class="mono">${esc(m.cat)}</span><span class="segs">${Array.from({ length: 20 }, (_, k) => `<i style="--k:${k}" class="${entrada ? '' : k < on ? (p >= .9 ? 'on alto' : 'on') : ''}" data-on="${k < on ? (p >= .9 ? 'on alto' : 'on') : ''}"></i>`).join('')}</span><span class="mono">${Math.round(p * 100)}%</span></li>`;
    }).join('');
    if (entrada) requestAnimationFrame(() => setTimeout(() => $$('#categorias i').forEach(i => { i.className = i.dataset.on; }), 300));
  }

  const CATS = ['mercado', 'moradia', 'transporte', 'lazer', 'saúde'];
  const nomeConta = id => est.contas.find(c => c.id === id).nome;
  const rotDia = off => { const d = agora(); if (off === 0) return 'hoje'; if (off === -1) return 'ontem'; const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() + off); return `${dois(x.getDate())} ${D.MESES[x.getMonth()].slice(0, 3)}`; };

  function renderDinheiro(entrada = false) {
    const s = saldo();
    R.conta($('#saldoNum'), Math.floor(Math.abs(s) / 100), { fmt: v => (s < 0 ? '−' : '') + INT.format(Math.round(v)), de: entrada ? 0 : undefined, dur: entrada ? 1500 : 900 });
    $('#saldoCent').textContent = ',' + dois(Math.abs(s) % 100);
    $('#dinEntrou').textContent = '+' + brl(est.lanc.filter(l => l.valor > 0).reduce((t, l) => t + l.valor, 0));
    $('#dinSaiu').textContent = '−' + brl(est.lanc.filter(l => l.valor < 0).reduce((t, l) => t - l.valor, 0));
    const d = agora();
    $('#dinMes').textContent = `${dois(d.getMonth() + 1)}.${d.getFullYear()}`;
    $('#contas13').innerHTML = est.contas.map(c => `<button class="${est.filtro === c.id ? 'on' : ''}" data-filtro="${c.id}"><span class="mono">${esc(c.nome)}</span><b>${saldoConta(c.id) < 0 ? '−' : ''}${brl(saldoConta(c.id))}</b></button>`).join('') + `<span class="mono contas13-dica">${est.filtro ? 'clique de novo para ver todas' : 'clique para filtrar o extrato'}</span>`;
    $$('#abas13 button').forEach(b => b.classList.toggle('on', b.dataset.aba === est.aba));
    const ficha = est.selL && est.lanc.find(l => l.id === est.selL);
    $('#ficha13').hidden = !ficha;
    $('#extrato').hidden = !!ficha;
    if (ficha) return renderFicha13(ficha);
    if (est.aba === 'metas') return renderMetas13();
    if (est.aba === 'rec') return renderRec13();
    const lista = est.lanc.filter(l => !est.filtro || l.conta === est.filtro);
    const grupos = new Map();
    lista.forEach(l => { if (!grupos.has(l.dia)) grupos.set(l.dia, []); grupos.get(l.dia).push(l); });
    $('#extrato').innerHTML = (est.filtro ? `<p class="mono filtro13">só ${esc(nomeConta(est.filtro))} <button data-filtro="${est.filtro}">×</button></p>` : '') + [...grupos.keys()].sort((a, b) => b - a).map(off => `<p class="dia-rot">${rotDia(off)}</p>${grupos.get(off).map(l => `<div class="lanc lanc13 ${l.novo ? 'novo' : ''}" data-lanc="${l.id}" tabindex="0"><span class="lanc-ic">${esc(semAcento(l.cat[0]).toUpperCase())}</span><span class="lanc-desc"><b>${esc(l.desc)}</b><span>${esc(l.cat)} · ${esc(nomeConta(l.conta))}${l.rec ? ' · ↻' : ''}</span></span><span class="lanc-valor ${l.valor > 0 ? 'mais' : ''}">${l.valor > 0 ? '+' : '−'}${brl(l.valor)}</span></div>`).join('')}`).join('');
    est.lanc.forEach(l => { delete l.novo; });
  }

  function renderFicha13(l) {
    const cats = [...CATS, 'renda'];
    const rec = l.rec && est.recorrentes.find(r => r.id === l.rec);
    $('#ficha13').innerHTML = `
      <div class="ficha13-topo"><button class="mono" data-fechar>← extrato</button><span class="mono">lançamento · ${rotDia(l.dia)}</span></div>
      <div class="ficha13-valor ${l.valor > 0 ? 'mais' : ''}"><span>${l.valor > 0 ? '+' : '−'}R$</span><input data-campo="valor" value="${NUM.format(Math.abs(l.valor) / 100)}" inputmode="decimal"></div>
      <input class="ficha13-desc" data-campo="desc" value="${esc(l.desc)}" spellcheck="false">
      <div class="ficha13-linha"><span class="mono">categoria</span><div class="ficha13-chips">${cats.map(c => `<button class="${l.cat === c ? 'on' : ''}" data-fcat="${c}">${esc(c)}</button>`).join('')}</div></div>
      <div class="ficha13-linha"><span class="mono">conta</span><div class="ficha13-chips">${est.contas.map(c => `<button class="${l.conta === c.id ? 'on' : ''}" data-fconta="${c.id}">${esc(c.nome)}</button>`).join('')}</div></div>
      <div class="ficha13-linha"><span class="mono">tipo</span><div class="ficha13-chips"><button class="${l.valor < 0 ? 'on' : ''}" data-ftipo="-1">saída</button><button class="${l.valor > 0 ? 'on' : ''}" data-ftipo="1">entrada</button></div></div>
      <div class="ficha13-linha"><span class="mono">dia</span><div class="ficha13-chips">${[0, -1, -2, -3].map(o => `<button class="${l.dia === o ? 'on' : ''}" data-fdia="${o}">${rotDia(o)}</button>`).join('')}</div></div>
      ${rec ? `<p class="mono ficha13-rec">↻ gerado por <b>${esc(rec.desc)}</b> · todo dia ${rec.dia}</p>` : ''}
      <div class="ficha13-pe mono"><span>e edita · d duplica · ⌫ exclui · esc volta</span><span><button data-fdup>duplicar</button><button class="perigo" data-fexc>excluir</button></span></div>`;
  }

  function renderMetas13() {
    $('#extrato').innerHTML = `<p class="mono dica13">limite por mês em cada categoria · reembolsáveis não contam</p>` + est.metas.map(m => {
      const g = gastoCat(m.cat), p = Math.min(1, g / m.meta);
      return `<div class="meta13 ${g > m.meta ? 'estourou' : ''}"><div><b>${esc(m.cat)}</b><span class="mono">${brl(g)} de ${brl(m.meta)}</span></div><span class="meta13-barra"><i style="width:${p * 100}%"></i></span><span class="meta13-passo"><button class="mono" data-meta="${esc(m.cat)}" data-passo="-5000">−50</button><button class="mono" data-meta="${esc(m.cat)}" data-passo="5000">+50</button></span></div>`;
    }).join('');
  }

  function renderRec13() {
    $('#extrato').innerHTML = `<p class="mono dica13">entram sozinhas no dia · excluir o lançamento gerado não faz voltar</p>` + est.recorrentes.map(r => `<div class="rec13 ${r.ativa ? '' : 'parada'}"><b class="rec13-dia">${dois(r.dia)}</b><span><b>${esc(r.desc)}</b><span class="mono">${r.ativa ? `todo mês · dia ${r.dia}` : 'pausada'}</span></span><span class="lanc-valor ${r.valor > 0 ? 'mais' : ''}">${r.valor > 0 ? '+' : '−'}${brl(r.valor)}</span><button class="rec13-chave ${r.ativa ? 'on' : ''}" data-rec="${r.id}" aria-label="ativa"><i></i></button></div>`).join('') + `<button class="mono rec13-nova">+ nova recorrente</button>`;
  }

  function atualizarDinheiro() { renderDinheiro(); desenharMedidor(); renderCategorias(); renderTudoMenosLista(); }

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
    for (const id of ['#lancar', '#ajuste']) { $(id).classList.remove('aberta'); $(id).setAttribute('aria-hidden', 'true'); }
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
    $('#abrirAjuste').addEventListener('click', abrirAjuste);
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
    $('#abas13').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { est.aba = b.dataset.aba; est.selL = null; renderDinheiro(); } });
    document.addEventListener('click', e => {
      const filtro = e.target.closest('[data-filtro]');
      if (filtro) { est.filtro = est.filtro === filtro.dataset.filtro ? null : filtro.dataset.filtro; est.aba = 'lanc'; est.selL = null; renderDinheiro(); return; }
      const linha = e.target.closest('[data-lanc]');
      if (linha) { est.selL = linha.dataset.lanc; renderDinheiro(); return; }
      if (e.target.closest('[data-fechar]')) { est.selL = null; renderDinheiro(); return; }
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
      const meta = e.target.closest('[data-meta]');
      if (meta) { const m = est.metas.find(x => x.cat === meta.dataset.meta); m.meta = Math.max(5000, m.meta + Number(meta.dataset.passo)); atualizarDinheiro(); return; }
      const rec = e.target.closest('[data-rec]');
      if (rec) { const r = est.recorrentes.find(x => x.id === rec.dataset.rec); r.ativa = !r.ativa; renderDinheiro(); R.aviso(`${r.desc} · ${r.ativa ? 'ativa' : 'pausada'}`); }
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
      if (rota !== 'dinheiro' || !est.selL || e.target.closest('input, [contenteditable]')) return;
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
    $('#capturaAnalise').innerHTML = !v.trim() ? '<span>diga quando: <b>hoje</b> · <b>amanhã 9h</b> · <b>sexta</b></span>'
      : r.data ? `<span>título <b>${esc(r.titulo)}</b></span><span class="chip">${esc(A.rotuloData(r))}</span><span>vai para <b>${A.montarCaptura(v).destino}</b></span>` : `<span>título <b>${esc(r.titulo)}</b></span><span>sem data · vai para a <b>inbox</b></span>`;
  }
  function capturar(campo = $('#capturaEntrada')) {
    const v = campo.value.trim();
    if (!v) return;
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
    renderLetreiro();
    renderInicio();
    renderVistas();
    if (rota === 'tarefas') renderContador();
    renderHabitos();
    if (rota === 'dinheiro') renderDinheiro();
    if (rota === 'corpo') agua?.nivel(totalAgua() / est.meta);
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
    if (vistaIr) { est.vista = vistaIr.dataset.vistaIr; ir('tarefas'); return; }
    if (e.target.closest('#bMais')) { capturar($('#bEntrada')); return; }
    const irPara = e.target.closest('[data-ir]');
    if (irPara) { ir(irPara.dataset.ir, { origem: irPara.closest('.mod') }); return; }
    if (e.target.closest('[data-capturar]')) { abrirCaptura(); return; }
    const vista = e.target.closest('[data-vista]');
    if (vista) { est.vista = vista.dataset.vista; est.sel = null; fecharFicha(); renderVistas(); renderLista(true); return; }
    const check = e.target.closest('[data-check]');
    if (check) { alternar(check.closest('.tarefa').dataset.id); return; }
    const linha = e.target.closest('#lista .tarefa');
    if (linha) { abrirFicha(linha.dataset.id); return; }
    if (e.target.closest('[data-fechar]')) { fecharFicha(); return; }
    const campo = e.target.closest('[data-campo]');
    if (campo) { mudarCampo(campo.dataset.campo); return; }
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
  $('#abrirLancar').addEventListener('click', abrirLancar);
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
    const digitando = e.target.closest?.('input, [contenteditable]');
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
    if (rota === 'corpo' && (e.key === 'a' || e.key === '+')) beber(250, $('#capsula'));
    if (rota === 'dinheiro' && e.key === 'l') { e.preventDefault(); abrirLancar(); }
  });

  /* ---------- abertura ---------- */
  function linhasBoot() {
    const hex = Math.random().toString(16).slice(2, 10);
    return [
      'anota/os r13 · <b>sprawl</b>',
      'montando banco local ............ ok',
      'fila de sync · 0 pendentes',
      `cursor do servidor · 0x${hex}`,
      `tarefas · ${doDia().length} no dia · ${atrasadas()} atrasadas`,
      `hábitos · ${est.habitos.length} para hoje`,
      `água · ${litros(totalAgua())} de ${litros(est.meta)} l`,
      `dinheiro · metas em ${metasPct()}%`,
      'sintonizando canal ........... <b>ok</b>',
    ];
  }
  function abrir(rapida = false) {
    $$('.tela').forEach(t => t.classList.remove('entrou'));
    R.abertura({ linhas: linhasBoot(), rapida, aoTerminar: () => { marca?.entrar(); entrar(rota); } });
  }

  /* ---------- início ---------- */
  R.rola(document);
  R.ponteiroVidro();
  R.magnetico(document);
  marca = logo();
  agua = criarAgua();
  const inicial = location.hash.slice(1);
  if (ROTAS.includes(inicial)) {
    rota = inicial;
    document.body.dataset.rota = rota;
    $$('.tela').forEach(t => { t.hidden = t.dataset.tela !== rota; });
  }
  renderTudo();
  if (rota === 'dinheiro') desenharMedidor();
  requestAnimationFrame(marcarNav);
  document.fonts.ready.then(marcarNav);
  addEventListener('resize', marcarNav);
  relogio();
  setInterval(relogio, 1000);
  $('#repetir').addEventListener('click', () => abrir());
  const params = new URLSearchParams(location.search);
  if (params.has('sem-abertura')) entrar(rota); else abrir();
})();
