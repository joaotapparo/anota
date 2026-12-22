(() => {
  'use strict';
  const A = window.Anota, D = window.Anota10, R = window.R11;
  const { $, $$, esc } = R;
  const dois = n => String(n).padStart(2, '0');
  const hhmm = (d = new Date()) => `${dois(d.getHours())}:${dois(d.getMinutes())}`;
  const litros = ml => (ml / 1000).toFixed(2).replace('.', ',');
  const DIAS_L = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const AREAS = Object.keys(A.AREAS);

  const ts = A.dados();
  const estado = { vista: 'hoje', sel: 't3', habSel: 'h2', agua: D.totalAgua(), meta: D.agua.meta };

  const habitos = [
    { id: 'h1', titulo: 'lavar louça', freq: { tipo: 'diaria' }, area: 'pessoal', serie: 6, feito: false },
    { id: 'h2', titulo: 'meditar 10 min', freq: { tipo: 'diaria' }, area: 'pessoal', serie: 12, feito: false },
    { id: 'h3', titulo: 'treino de força', freq: { tipo: 'semanal', dias: [1, 3, 5] }, area: 'pessoal', serie: 2, feito: false },
    { id: 'h5', titulo: 'regar plantas', freq: { tipo: 'intervalo', n: 3 }, area: null, serie: 3, feito: false },
    { id: 'h6', titulo: 'estudar swift', freq: { tipo: 'intervalo', n: 2 }, area: 'aprendizado', serie: 4, feito: false },
  ];
  const hoje = new Date().getDay();
  const cabe = h => h.freq.tipo !== 'semanal' || h.freq.dias.includes(hoje);
  const rotuloFreq = f => f.tipo === 'diaria' ? 'todo dia' : f.tipo === 'semanal' ? f.dias.map(d => DIAS[d]).join(' · ') : `a cada ${f.n} dias`;

  function torrada(id, texto, desfazer) {
    const t = $(id);
    $('span', t).textContent = texto;
    const b = $('button', t);
    b.hidden = !desfazer;
    b.onclick = () => { desfazer?.(); t.classList.remove('visivel'); };
    t.classList.add('visivel');
    clearTimeout(t._fim);
    t._fim = setTimeout(() => t.classList.remove('visivel'), 3600);
  }

  /* 1 · tarefas */
  const nomeVista = v => v === 'hoje' ? 'Hoje' : v === 'inbox' ? 'Inbox' : v.startsWith('area:') ? A.NOMES[v.slice(5)] : A.PROJETO;
  function renderVistas() {
    const vs = ['hoje', 'inbox', ...AREAS.map(a => `area:${a}`), 'projeto:metas'];
    $('#t1Vistas').innerHTML = vs.map(v => `<button data-v="${v}" class="${v === estado.vista ? 'ativa' : ''}">${esc(nomeVista(v))}<small>${dois(A.abertos(ts, v))}</small></button>`).join('');
  }
  function linhaTarefa(t, tipo) {
    const cod = t.area ? A.AREAS[t.area] : 'IN';
    const meta = [t.atraso ? `<span class="atr">${t.atraso}</span>` : '', t.hora ? `<span>${t.hora}</span>` : '', t.repete ? '<span>↻ repete</span>' : '', t.pin ? '<span>fixada</span>' : '', !t.atraso && !t.hora && t.quando ? `<span>${t.quando}</span>` : ''].join('');
    return `<div class="linha-t${t.feita ? ' feita' : ''}${t.id === estado.sel ? ' sel' : ''}" data-id="${t.id}">
      <div class="fundo-arrasto"><span>✓ concluir</span><span></span></div>
      <div class="corpo-t"><button class="c" aria-label="concluir"></button><span class="t"><b>${esc(t.titulo)}</b>${meta ? `<small>${meta}</small>` : ''}</span><span class="cod">${cod}</span></div>
    </div>`;
  }
  function renderTarefas() {
    const v = estado.vista;
    $('#t1Kicker').textContent = `tarefas · ${nomeVista(v).toLowerCase()}`;
    $('#t1Titulo').textContent = nomeVista(v);
    R.conta($('#t1Num'), A.abertos(ts, v));
    $('#t1Lista').innerHTML = A.grupos(ts, v).map(([nome, itens, tipo]) => `<div class="grupo12 ${tipo}"><b>${dois(itens.length)}</b>${nome}</div>${itens.map(t => linhaTarefa(t, tipo)).join('')}`).join('');
    renderVistas();
  }
  $('#t1Vistas').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    estado.vista = b.dataset.v;
    renderTarefas();
  });
  function alternar(id, origem) {
    const t = ts.find(x => x.id === id);
    t.feita = !t.feita;
    renderTudo();
    if (origem === 't1') torrada('#t1Torrada', t.feita ? 'tarefa concluída' : 'reaberta', () => { t.feita = !t.feita; renderTudo(); });
  }
  function adiar(id) {
    const t = ts.find(x => x.id === id);
    const antes = { hora: t.hora, atraso: t.atraso, pin: t.pin, quando: t.quando };
    Object.assign(t, { hora: undefined, atraso: undefined, pin: false, quando: 'amanhã' });
    renderTudo();
    torrada('#t1Torrada', 'adiada para amanhã', () => { Object.assign(t, antes); renderTudo(); });
  }
  $('#t1Lista').addEventListener('click', e => {
    const linha = e.target.closest('.linha-t');
    if (!linha || linha._arrastou) return;
    if (e.target.closest('.c')) { alternar(linha.dataset.id, 't1'); return; }
    estado.sel = linha.dataset.id;
    renderTarefas();
    renderFicha(true);
  });
  function arrasto() {
    let alvo = null, x0 = 0, dx = 0;
    $('#t1Lista').addEventListener('pointerdown', e => {
      const linha = e.target.closest('.linha-t');
      if (!linha || e.target.closest('.c')) return;
      alvo = linha; x0 = e.clientX; dx = 0; linha._arrastou = false;
      $('.corpo-t', linha).style.transition = 'none';
    });
    addEventListener('pointermove', e => {
      if (!alvo) return;
      dx = Math.max(-130, Math.min(130, e.clientX - x0));
      if (Math.abs(dx) > 6) alvo._arrastou = true;
      $('.corpo-t', alvo).style.transform = `translateX(${dx}px)`;
      const fundo = $('.fundo-arrasto', alvo);
      fundo.classList.toggle('adia', dx < 0);
      fundo.innerHTML = dx < 0 ? '<span></span><span>adiar →</span>' : '<span>✓ concluir</span><span></span>';
      fundo.style.opacity = Math.min(1, Math.abs(dx) / 70);
    });
    addEventListener('pointerup', () => {
      if (!alvo) return;
      const l = alvo, id = l.dataset.id;
      alvo = null;
      const c = $('.corpo-t', l);
      c.style.transition = '';
      c.style.transform = '';
      $('.fundo-arrasto', l).style.opacity = 0;
      setTimeout(() => { l._arrastou = false; }, 0);
      if (dx > 80) alternar(id, 't1');
      else if (dx < -80) adiar(id);
    });
  }

  let digitando = 0;
  function captura() {
    const folha = $('#t1Captura'), mais = $('#t1Mais'), p = $('#t1Digita');
    const teclas = $$('.teclado i', folha);
    mais.addEventListener('click', () => {
      const aberta = folha.classList.toggle('aberta');
      mais.classList.toggle('aberto', aberta);
      clearInterval(digitando);
      p.textContent = '';
      if (!aberta) return;
      const frase = 'ligar para o síndico amanhã 9h';
      let i = 0;
      digitando = setInterval(() => {
        p.textContent = frase.slice(0, ++i);
        const tk = teclas[Math.random() * teclas.length | 0];
        tk.classList.add('tecla');
        setTimeout(() => tk.classList.remove('tecla'), 120);
        if (i < frase.length) return;
        clearInterval(digitando);
        setTimeout(() => {
          folha.classList.remove('aberta');
          mais.classList.remove('aberto');
          const nova = { id: `n${Date.now()}`, titulo: 'ligar para o síndico', inbox: true, novo: true };
          ts.push(nova);
          renderTudo();
          torrada('#t1Torrada', 'capturada · amanhã 09:00 · inbox', () => { ts.splice(ts.indexOf(nova), 1); renderTudo(); });
        }, 700);
      }, 60);
    });
  }

  /* 2 · ficha da tarefa */
  const calMes = { ano: new Date().getFullYear(), mes: new Date().getMonth(), escolhido: new Date().getDate() };
  function renderFicha(trocou) {
    const t = ts.find(x => x.id === estado.sel) ?? ts[0];
    $('#t2Id').textContent = `#${t.id}`;
    $('#t2Onde').textContent = `${t.area ? A.NOMES[t.area].toLowerCase() : 'inbox'} · ${A.vencimento(t)}`;
    $('#t2Titulo').textContent = t.titulo;
    $('#t2Nota').textContent = t.nota ?? '';
    const quando = t.atraso || t.hora || t.pin ? 'hoje' : t.quando === 'amanhã' ? 'amanhã' : t.quando ? '+7 dias' : 'sem data';
    const rotData = calMes.escolhido ? `${dois(calMes.escolhido)}/${dois(calMes.mes + 1)}${t.hora ? ' · ' + t.hora : ''}` : 'escolher';
    $('#t2Quando').innerHTML = ['hoje', 'amanhã', '+7 dias', 'sem data'].map(q => `<button class="${q === quando ? 'on' : ''}" data-q="${q}">${q}</button>`).join('') + `<button class="data" data-cal aria-expanded="${$('#t2Cal').classList.contains('aberto')}">▦ ${rotData}</button>`;
    $('#t2Area').innerHTML = [...AREAS.map(a => [a, A.AREAS[a]]), ['inbox', 'inbox']].map(([a, c]) => `<button class="${(t.area ?? 'inbox') === a && !(a !== 'inbox' && t.inbox) ? 'on' : ''}" data-a="${a}">${c}</button>`).join('');
    $('#t2Repete').innerHTML = ['não', 'diária', 'semanal', 'mensal'].map(r => `<button class="${(t.repete ? 'semanal' : 'não') === r ? 'on' : ''}" data-r="${r}">${r}</button>`).join('');
    const fx = $('#t2Fixar');
    fx.classList.toggle('ligado', !!t.pin);
    fx.setAttribute('aria-pressed', String(!!t.pin));
    $('#t2Concluir span').textContent = t.feita ? 'Reabrir' : 'Concluir';
    renderCal();
    if (trocou) { const f = $('#t2Folha'); f.classList.remove('troca'); void f.offsetWidth; f.classList.add('troca'); }
  }
  function renderCal() {
    const { ano, mes, escolhido } = calMes;
    const primeiro = new Date(ano, mes, 1), dias = new Date(ano, mes + 1, 0).getDate();
    const hj = new Date();
    const vazio = (primeiro.getDay() + 6) % 7;
    let h = `<div class="cal12-topo"><button data-m="-1">‹</button><span>${MESES[mes]} ${ano}</span><button data-m="1">›</button></div><div class="cal12-grade">`;
    h += ['s', 't', 'q', 'q', 's', 's', 'd'].map(d => `<span>${d}</span>`).join('');
    h += '<i></i>'.repeat(vazio);
    for (let d = 1; d <= dias; d++) {
      const ehHoje = d === hj.getDate() && mes === hj.getMonth() && ano === hj.getFullYear();
      const passado = new Date(ano, mes, d) < new Date(hj.getFullYear(), hj.getMonth(), hj.getDate());
      h += `<button data-d="${d}" class="${ehHoje ? 'hoje ' : ''}${passado ? 'passado ' : ''}${d === escolhido ? 'on' : ''}">${d}</button>`;
    }
    $('#t2Cal').innerHTML = h + '</div>';
  }
  $('#t2Cal').addEventListener('click', e => {
    const m = e.target.closest('[data-m]'), d = e.target.closest('[data-d]');
    if (m) { const n = new Date(calMes.ano, calMes.mes + Number(m.dataset.m), 1); calMes.ano = n.getFullYear(); calMes.mes = n.getMonth(); calMes.escolhido = 0; renderCal(); }
    if (d) { calMes.escolhido = Number(d.dataset.d); $('#t2Cal').classList.remove('aberto'); renderFicha(false); }
  });
  $('#t2Quando').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.hasAttribute('data-cal')) { $('#t2Cal').classList.toggle('aberto'); renderFicha(false); return; }
    const t = ts.find(x => x.id === estado.sel);
    const q = b.dataset.q;
    Object.assign(t, { atraso: undefined, hora: q === 'hoje' ? (t.hora ?? '09:00') : undefined, pin: false, quando: q === 'hoje' || q === 'sem data' ? undefined : q === 'amanhã' ? 'amanhã' : 'em 7 dias' });
    const d = new Date(); d.setDate(d.getDate() + (q === 'amanhã' ? 1 : q === '+7 dias' ? 7 : 0));
    Object.assign(calMes, { ano: d.getFullYear(), mes: d.getMonth(), escolhido: q === 'sem data' ? 0 : d.getDate() });
    renderTudo();
  });
  $('#t2Area').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    const t = ts.find(x => x.id === estado.sel);
    if (b.dataset.a === 'inbox') Object.assign(t, { inbox: true, area: undefined });
    else Object.assign(t, { inbox: false, area: b.dataset.a });
    renderTudo();
    pisca(t.area);
  });
  $('#t2Repete').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    ts.find(x => x.id === estado.sel).repete = b.dataset.r !== 'não';
    renderTudo();
    $$('#t2Repete button').forEach(x => x.classList.toggle('on', x === b));
  });
  $('#t2Fixar').addEventListener('click', () => { const t = ts.find(x => x.id === estado.sel); t.pin = !t.pin; renderTudo(); });
  $('#t2Concluir').addEventListener('click', e => { const b = e.currentTarget; b.classList.remove('enche'); void b.offsetWidth; b.classList.add('enche'); alternar(estado.sel, 't2'); });
  $('#t2Adiar').addEventListener('click', () => adiar(estado.sel));
  $('#t2Titulo').addEventListener('input', e => { ts.find(x => x.id === estado.sel).titulo = e.target.textContent; renderTarefas(); renderInbox(); });

  /* 3 · inbox */
  function renderInbox() {
    const itens = ts.filter(t => t.inbox && !t.feita);
    $('#t3Num').textContent = dois(itens.length);
    $('#t3Lista').innerHTML = itens.map(t => `<div class="item-i${t.novo ? ' entra' : ''}" data-id="${t.id}"><b>${esc(t.titulo)}</b><div class="codigos">${AREAS.map(a => `<button data-a="${a}" title="${A.NOMES[a]}">${A.AREAS[a]}</button>`).join('')}</div></div>`).join('');
    itens.forEach(t => { delete t.novo; });
    $('#t3Zero').classList.toggle('visivel', itens.length === 0);
  }
  $('#t3Lista').addEventListener('click', e => {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    const item = b.closest('.item-i'), t = ts.find(x => x.id === item.dataset.id), area = b.dataset.a;
    item.classList.add('voa');
    setTimeout(() => {
      Object.assign(t, { inbox: false, area });
      renderTudo();
      pisca(area);
      torrada('#t3Torrada', `movida para ${A.NOMES[area]}`, () => { Object.assign(t, { inbox: true, area: undefined, novo: true }); renderTudo(); });
    }, 380);
  });

  /* 4 · áreas */
  function renderAreas() {
    $('#t4Grade').innerHTML = AREAS.map(a => {
      const todas = ts.filter(t => !t.inbox && t.area === a), abertas = todas.filter(t => !t.feita).length;
      const feitas = todas.length - abertas, on = todas.length ? Math.round(feitas / todas.length * 12) : 0;
      return `<button class="area-c${a === 'trabalho' ? ' quente' : ''}" data-a="${a}"><span class="cod">${A.AREAS[a]}</span><b>${dois(abertas)}</b><span>${A.NOMES[a]}</span><span class="tr12">${Array.from({ length: 12 }, (_, k) => `<i class="${k < on ? 'on' : ''}"></i>`).join('')}</span></button>`;
    }).join('');
    const proj = ts.filter(t => t.projeto), feitas = proj.filter(t => t.feita).length, f = proj.length ? feitas / proj.length : 0;
    const r = 26, c = 2 * Math.PI * r;
    $('#t4Projeto').innerHTML = `<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="${r}" stroke="#333" stroke-width="5"/><circle cx="32" cy="32" r="${r}" stroke="var(--sinal)" stroke-width="5" stroke-dasharray="${c * f} ${c}" transform="rotate(-90 32 32)"/><text x="32" y="36" text-anchor="middle" fill="#f1f0ea" stroke="none" style="font:500 13px Geist Mono">${Math.round(f * 100)}%</text></svg>
      <span><span class="mono">projeto</span><b>${A.PROJETO}</b><small>${feitas} de ${proj.length} feitas · aprendizado</small></span><button class="abrir" data-v="projeto:metas" aria-label="abrir">↗</button>`;
  }
  function pisca(area) {
    const c = area && $(`#t4Grade [data-a="${area}"]`);
    if (!c) return;
    c.classList.remove('pisca'); void c.offsetWidth; c.classList.add('pisca');
  }
  $('#t4Grade').addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) { estado.vista = `area:${b.dataset.a}`; renderTarefas(); } });
  $('#t4Projeto').addEventListener('click', e => { if (e.target.closest('.abrir')) { estado.vista = 'projeto:metas'; renderTarefas(); } });

  /* 5 · corpo */
  const onda = { alvo: 0, nivel: 0, v: 0 };
  let corSinal = '#f5103f';
  const CORES = [['laranja', '#ff5a1f'], ['vermelho', '#f2362b'], ['carmim', '#b5122f'], ['rubi', '#dc0f3c'], ['cereja', '#f5103f'], ['neon', '#ff1a55'], ['azul', '#3a6dff'], ['cobalto', '#1c35b8']];
  function cores() {
    const caixa = document.createElement('div');
    caixa.className = 'cores12 console';
    caixa.innerHTML = CORES.map(([n, c]) => `<button data-cor="${n}" style="--c:${c}"><i></i>${n}</button>`).join('');
    if (new URLSearchParams(location.search).has('cores')) document.body.append(caixa);
    const usar = n => {
      if (!CORES.some(([k]) => k === n)) n = 'cereja';
      document.documentElement.dataset.cor = n;
      corSinal = CORES.find(([k]) => k === n)[1];
      $$('button', caixa).forEach(b => b.classList.toggle('on', b.dataset.cor === n));
      if (caixa.isConnected) { const u = new URL(location.href); u.searchParams.set('cor', n); history.replaceState(null, '', u); }
    };
    caixa.addEventListener('click', e => { const b = e.target.closest('button'); if (b) usar(b.dataset.cor); });
    usar(new URLSearchParams(location.search).get('cor'));
  }
  function renderCorpo() {
    const d = new Date();
    $('#t5Kicker').textContent = `corpo · ${DIAS_L[d.getDay()]}`;
    R.conta($('#t5Litros'), estado.agua, { fmt: litros });
    $('#t5Meta').textContent = `de ${litros(estado.meta)} l · ${Math.round(estado.agua / estado.meta * 100)}%`;
    onda.alvo = Math.min(1, estado.agua / estado.meta);
    const doDia = habitos.filter(cabe), fora = habitos.filter(h => !cabe(h));
    $('#t5Feitos').textContent = `${doDia.filter(h => h.feito).length}/${doDia.length} hoje`;
    const linha = (h, f) => `<div class="hab${h.feito ? ' feito' : ''}${f ? ' fora' : ''}${h.id === estado.habSel ? ' sel' : ''}" data-id="${h.id}"><button class="q" aria-label="marcar"${f ? ' disabled' : ''}></button><span><b>${esc(h.titulo)}</b><small>${rotuloFreq(h.freq)}${h.area ? ` · ${A.NOMES[h.area].toLowerCase()}` : ''}</small></span><span class="serie">${dois(h.serie + (h.feito ? 1 : 0))}</span></div>`;
    $('#t5Lista').innerHTML = doDia.map(h => linha(h, false)).join('') + (fora.length ? `<div class="grupo12">fora do dia</div>${fora.map(h => linha(h, true)).join('')}` : '');
    const anel = f => { const r = 7, c = 2 * Math.PI * r; return `<svg class="anel" viewBox="0 0 18 18"><circle cx="9" cy="9" r="${r}" stroke="currentColor" opacity=".25" stroke-width="2.4"/><circle cx="9" cy="9" r="${r}" stroke="var(--sinal)" stroke-width="2.4" stroke-dasharray="${c * f} ${c}" transform="rotate(-90 9 9)"/></svg>`; };
    $('#t5Semana').innerHTML = D.semana.map(s => {
      const f = s.hoje ? estado.agua / estado.meta : Math.min(1, s.litros / 2);
      return `<div class="dia5${s.hoje ? ' hoje' : ''}"><span>${s.nome}</span><b>${s.dia}</b>${anel(Math.min(1, f))}</div>`;
    }).join('');
  }
  function ondaCorpo() {
    const c = $('#t5Onda'), g = c.getContext('2d');
    const dpr = Math.min(2, devicePixelRatio || 1), W = 330, H = 132;
    c.width = W * dpr; c.height = H * dpr;
    let t0 = performance.now();
    const passo = t => {
      const dt = Math.min(.05, (t - t0) / 1000); t0 = t;
      onda.v += ((onda.alvo - onda.nivel) * 30 - onda.v * 6) * dt;
      onda.nivel += onda.v * dt;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, H);
      const y0 = H - onda.nivel * H, s = t / 1000;
      g.beginPath(); g.moveTo(0, H);
      for (let x = 0; x <= W; x += 4) g.lineTo(x, y0 + Math.sin(x / 28 + s * 2.2) * 4 + Math.sin(x / 13 - s * 3) * 1.6);
      g.lineTo(W, H); g.closePath();
      g.fillStyle = corSinal; g.fill();
      requestAnimationFrame(passo);
    };
    requestAnimationFrame(passo);
  }
  $('#t5Agua').addEventListener('click', () => {
    estado.agua += 250;
    renderCorpo();
    const g = $('#t5Gota'); g.animate([{ transform: 'scale(.8)' }, { transform: 'scale(1.15)' }, { transform: 'scale(1)' }], { duration: 500, easing: 'cubic-bezier(.34,1.56,.64,1)' });
  });
  $('#t5Lista').addEventListener('click', e => {
    const linha = e.target.closest('.hab');
    if (!linha) return;
    const h = habitos.find(x => x.id === linha.dataset.id);
    if (e.target.closest('.q')) { if (cabe(h)) { h.feito = !h.feito; renderCorpo(); renderHabito(false); } return; }
    estado.habSel = h.id;
    renderCorpo();
    renderHabito(true);
  });

  /* 6 · ficha do hábito */
  function renderHabito(trocou) {
    const h = habitos.find(x => x.id === estado.habSel);
    R.conta($('#t6Serie'), h.serie + (h.feito ? 1 : 0), { fmt: v => dois(Math.round(v)) });
    $('#t6Titulo').textContent = h.titulo;
    $('#t6Freq').textContent = `${rotuloFreq(h.freq)} · ${h.area ? A.NOMES[h.area].toLowerCase() : 'sem área'}`;
    $('#t6Tipo').innerHTML = [['diaria', 'todo dia'], ['semanal', 'semana'], ['intervalo', 'intervalo']].map(([k, n]) => `<button data-t="${k}" class="${h.freq.tipo === k ? 'on' : ''}">${n}</button>`).join('');
    const dias = h.freq.tipo === 'semanal' ? h.freq.dias : [];
    $('#t6Dias').innerHTML = [1, 2, 3, 4, 5, 6, 0].map(d => `<button data-d="${d}" class="${dias.includes(d) ? 'on' : ''}">${DIAS[d]}</button>`).join('');
    $('#t6Dias').classList.toggle('visivel', h.freq.tipo === 'semanal');
    $('#t6Intervalo').classList.toggle('visivel', h.freq.tipo === 'intervalo');
    $('#t6N').textContent = h.freq.tipo === 'intervalo' ? h.freq.n : 2;
    $('#t6Area').innerHTML = [...AREAS.map(a => [a, A.AREAS[a]]), ['', 'sem área']].map(([a, c]) => `<button data-a="${a}" class="${(h.area ?? '') === a ? 'on' : ''}">${c}</button>`).join('');
    const semente = [...h.id].reduce((s, c) => s + c.charCodeAt(0), 0);
    const total = 70, feitos = h.serie;
    $('#t6Mapa').innerHTML = Array.from({ length: total }, (_, k) => {
      const atras = total - 1 - k;
      const on = atras === 0 ? h.feito : atras <= feitos ? true : ((semente * (k + 3) * 7) % 10) < 4;
      return `<i class="${on ? 'on' : ''}${atras === 0 ? ' hoje' : ''}"></i>`;
    }).join('');
    if (trocou) { const f = $('#t6Folha'); f.classList.remove('troca'); void f.offsetWidth; f.classList.add('troca'); }
  }
  $('#t6Tipo').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    const h = habitos.find(x => x.id === estado.habSel);
    h.freq = b.dataset.t === 'diaria' ? { tipo: 'diaria' } : b.dataset.t === 'semanal' ? { tipo: 'semanal', dias: [hoje] } : { tipo: 'intervalo', n: 2 };
    renderHabito(false); renderCorpo();
  });
  $('#t6Dias').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    const h = habitos.find(x => x.id === estado.habSel), d = Number(b.dataset.d);
    const dias = h.freq.dias.includes(d) ? h.freq.dias.filter(x => x !== d) : [...h.freq.dias, d].sort();
    h.freq = dias.length ? { tipo: 'semanal', dias } : { tipo: 'diaria' };
    renderHabito(false); renderCorpo();
  });
  $('#t6Intervalo').addEventListener('click', e => {
    const b = e.target.closest('[data-passo]');
    if (!b) return;
    const h = habitos.find(x => x.id === estado.habSel);
    h.freq = { tipo: 'intervalo', n: Math.max(2, Math.min(30, h.freq.n + Number(b.dataset.passo))) };
    renderHabito(false); renderCorpo();
  });
  $('#t6Area').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    habitos.find(x => x.id === estado.habSel).area = b.dataset.a || null;
    renderHabito(false); renderCorpo();
  });
  $('#t6Titulo').addEventListener('input', e => { habitos.find(x => x.id === estado.habSel).titulo = e.target.textContent; renderCorpo(); });

  /* 7 · ajustes */
  let ultimoSync = Date.now() - 12000;
  function renderSync() {
    const s = Math.round((Date.now() - ultimoSync) / 1000);
    $('#t7Ha').textContent = s < 60 ? `há ${s} s` : `há ${Math.round(s / 60)} min`;
  }
  function barras() {
    $('#t7Barras').innerHTML = Array.from({ length: 40 }, (_, k) => `<i class="${k > 33 ? 'on' : ''}" style="height:${20 + ((k * 37) % 80)}%"></i>`).join('');
  }
  $('#t7Agora').addEventListener('click', () => {
    const s = $('#t7Sync');
    s.classList.add('girando');
    $('#t7Estado').textContent = 'sincronizando';
    setTimeout(() => {
      s.classList.remove('girando');
      $('#t7Estado').textContent = 'sincronizado';
      ultimoSync = Date.now();
      renderSync();
      const b = $$('#t7Barras i'); b.shift().remove(); $('#t7Barras').insertAdjacentHTML('beforeend', `<i class="on" style="height:${30 + Math.random() * 70}%"></i>`);
    }, 1100);
  });
  $$('#t7 .interruptor').forEach(i => i.addEventListener('click', () => { const on = i.classList.toggle('ligado'); i.setAttribute('aria-pressed', String(on)); }));

  /* 8 · acesso */
  $('#t8Form').addEventListener('submit', e => {
    e.preventDefault();
    const tok = $('#t8Token').value.trim(), f = $('#t8Form'), erro = $('#t8Erro');
    if (tok === '' || tok === 'errado') {
      erro.textContent = tok === '' ? 'cole o token para entrar' : 'token recusado pelo servidor';
      f.classList.remove('treme'); void f.offsetWidth; f.classList.add('treme');
      return;
    }
    erro.textContent = '';
    const b = $('#t8Entrar'); b.classList.remove('enche'); void b.offsetWidth; b.classList.add('enche');
    setTimeout(() => {
      const ok = document.createElement('div');
      ok.className = 't8-ok';
      ok.innerHTML = '<b>OK</b>conectado.';
      $('#t8').append(ok);
      setTimeout(() => { ok.remove(); $('#t8Token').value = ''; }, 2200);
    }, 650);
  });

  function renderTudo() {
    renderTarefas();
    renderFicha(false);
    renderInbox();
    renderAreas();
  }

  function escala() {
    const e = Math.min(.86, (innerHeight - 60) / 800);
    document.documentElement.style.setProperty('--escala', Math.max(.6, e).toFixed(3));
  }
  function relogio() { $$('.hora').forEach(h => { h.textContent = hhmm(); }); renderSync(); }

  $$('[data-inclina]').forEach(fone => {
    fone.addEventListener('pointermove', e => {
      const r = fone.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
      fone.style.transform = `rotateY(${x * 6}deg) rotateX(${-y * 6}deg)`;
    });
    fone.addEventListener('pointerleave', () => { fone.style.transform = ''; });
  });

  function entrar() {
    document.body.classList.remove('entrou');
    void document.body.offsetWidth;
    document.body.classList.add('entrou');
  }

  cores();
  escala();
  addEventListener('resize', escala);
  renderTudo();
  renderCorpo();
  renderHabito(false);
  barras();
  relogio();
  setInterval(relogio, 1000);
  arrasto();
  captura();
  ondaCorpo();
  R.estatica($('#t8Ruido'), { escala: 3, alfa: .9 });
  if (window.Estrela) {
    Estrela.criar($('#t8Estrela'), { tema: 'escuro', ponteiro: true, ganho: 1.3 });
    Estrela.criar($('#t7Estrela'), { tema: 'claro', entrada: false, balanco: true });
  }

  const linhas = ['<b>ANOTA</b> · rodada 12 · iphone', 'tarefas · ficha · inbox · áreas', 'corpo · hábitos · ajustes · acesso', 'tudo ligado · pronto'];
  $('#repetir').addEventListener('click', () => R.abertura({ linhas, aoTerminar: entrar }));
  if (new URLSearchParams(location.search).has('sem-abertura')) entrar();
  else R.abertura({ linhas, aoTerminar: entrar });
})();
