(() => {
  'use strict';
  const A = window.Anota, D = window.Anota10, R = window.R11;
  const { $, $$, esc } = R;
  const dois = n => String(n).padStart(2, '0');
  const hhmm = (d = new Date()) => `${dois(d.getHours())}:${dois(d.getMinutes())}`;
  const litros = ml => (ml / 1000).toFixed(2).replace('.', ',');
  const NUM = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
  const semAcento = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  const ts = A.dados();
  const copos = D.agua.copos.map(c => ({ ...c }));
  const meta = D.agua.meta;
  const totalAgua = () => copos.reduce((s, c) => s + c.ml, 0);
  let saldo = D.dinheiro.entradas - D.dinheiro.saidas;
  const lanc = [
    { dia: 'hoje', desc: 'feira da manhã', cat: 'mercado', valor: -9535 },
    { dia: 'hoje', desc: 'padaria', cat: 'mercado', valor: -1890 },
    { dia: 'ontem', desc: 'condomínio', cat: 'moradia', valor: -45000 },
    { dia: 'ontem', desc: 'corrida de app', cat: 'transporte', valor: -2340 },
    { dia: '18 dez', desc: 'consulta', cat: 'saúde', valor: -30000 },
    { dia: '18 dez', desc: 'assinatura de música', cat: 'lazer', valor: -2190 },
    { dia: '15 dez', desc: 'salário', cat: 'renda', valor: 750000 },
  ];

  function escala() {
    const e = Math.min(1, (innerHeight - 90) / 820, (innerWidth - 360) / (3 * 362 + 2 * 52 + 40));
    document.documentElement.style.setProperty('--escala', Math.max(.55, e).toFixed(3));
  }

  function relogio() {
    const h = hhmm();
    ['#hora1', '#hora2', '#hora3'].forEach(s => { $(s).textContent = h; });
  }

  /* 1 · hoje */
  const doDia = () => A.conjunto(ts, 'hoje');
  function renderHoje() {
    const d = new Date();
    $('#f1Data').textContent = `${DIAS[d.getDay()]}, ${d.getDate()}`;
    const abertas = doDia().filter(t => !t.feita).length;
    const coisas = abertas + D.habitos.length;
    R.conta($('#f1Num'), coisas);
    const feitas = doDia().filter(t => t.feita).length, total = doDia().length;
    const tr = $('#f1Tracos'), n = 60, on = Math.round(feitas / total * n);
    if (tr.children.length !== n) tr.innerHTML = Array.from({ length: n }, (_, k) => `<i style="--k:${k}"></i>`).join('');
    [...tr.children].forEach((i, k) => i.classList.toggle('on', k < on));
    $('#f1Meta').textContent = `${feitas} de ${total} feitas`;
    $('#f1Agua').textContent = litros(totalAgua());
    $('#f1Hab').textContent = `0/${D.habitos.length}`;
  }
  function listaHoje() {
    const itens = doDia().filter(t => !t.feita && t.hora).sort((a, b) => a.hora.localeCompare(b.hora)).slice(0, 3);
    $('#f1Lista').innerHTML = itens.map(t => `<li data-id="${t.id}"><span class="c"></span><span class="t">${esc(t.titulo)}</span><span class="h">${t.hora}</span></li>`).join('');
  }
  $('#f1Lista').addEventListener('click', e => {
    const li = e.target.closest('li');
    if (!li) return;
    const t = ts.find(x => x.id === li.dataset.id);
    t.feita = !t.feita;
    li.classList.toggle('feita', t.feita);
    renderHoje();
  });

  function miniEspiral() {
    const c = $('#miniEspiral'), g = c.getContext('2d');
    const dpr = Math.min(2, devicePixelRatio || 1);
    c.width = 250 * dpr; c.height = 250 * dpr;
    const frases = ts.filter(t => !t.inbox).map(t => semAcento(t.titulo).toUpperCase() + ' · ');
    const aneis = [];
    for (let r = 22, k = 0; r < 125; r += 13, k++) aneis.push({ r, txt: frases[k % frases.length], vel: (k % 2 ? 1 : -1) * (.1 + k * .015), alfa: .25 + k * .07 });
    let t0 = performance.now();
    const passo = t => {
      const s = (t - t0) / 1000;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, 250, 250);
      g.font = '500 8px "Geist Mono", monospace';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#161616';
      for (const a of aneis) {
        const n = Math.floor(2 * Math.PI * a.r / 6.4);
        g.globalAlpha = Math.min(.9, a.alfa);
        for (let i = 0; i < n; i++) {
          const ang = i / n * Math.PI * 2 + s * a.vel;
          g.setTransform(dpr * Math.cos(ang + Math.PI / 2), dpr * Math.sin(ang + Math.PI / 2), -dpr * Math.sin(ang + Math.PI / 2), dpr * Math.cos(ang + Math.PI / 2), dpr * (125 + a.r * Math.cos(ang)), dpr * (125 + a.r * Math.sin(ang)));
          g.fillText(a.txt[i % a.txt.length], 0, 0);
        }
      }
      g.globalAlpha = 1;
      requestAnimationFrame(passo);
    };
    document.fonts.ready.then(() => requestAnimationFrame(passo));
  }

  let digitando = 0;
  function captura() {
    const folha = $('#f1Captura'), mais = $('#f1Mais'), p = $('#f1Digita');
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
        if (i >= frase.length) clearInterval(digitando);
      }, 70);
    });
  }

  /* 2 · água */
  function renderAgua(de) {
    const total = totalAgua();
    R.conta($('#f2Num'), total, { fmt: litros, de });
    R.conta($('#f2Pct'), Math.round(total / meta * 100), { de: de === undefined ? undefined : 0 });
    $('#f2Copos').textContent = copos.length;
    $('#f2Ultima').textContent = copos[copos.length - 1].hora;
    $('#f1Agua').textContent = litros(total);
    const svg = $('#f2Grafico'), W = 300, H = 100, ini = 360, fim = 1320;
    const d = new Date(), agoraMin = d.getHours() * 60 + d.getMinutes();
    const pts = copos.map(c => { const [h, m] = c.hora.split(':').map(Number); return { min: h * 60 + m, ml: c.ml }; });
    let s = `<line x1="0" x2="${W}" y1="${H * .45}" y2="${H * .45}" stroke="#161616" stroke-dasharray="2 3" opacity=".5"/>`;
    for (let x = 0; x <= W; x += 3) {
      const min = ini + x / W * (fim - ini);
      const acum = pts.filter(p => p.min <= min).reduce((a, p) => a + p.ml, 0);
      const futuro = min > agoraMin;
      const h = futuro ? 3 : Math.max(3, Math.min(1, acum / meta) * H);
      const cor = futuro ? '#cdc9c1' : (H - h) < H * .45 ? '#f0643a' : '#9b978f';
      s += `<line x1="${x}" x2="${x}" y1="${H}" y2="${H - h}" stroke="${cor}" stroke-width="1.2"/>`;
    }
    svg.innerHTML = s;
    onda.alvo = Math.min(1, total / meta);
  }
  const onda = { alvo: .6, nivel: 0, v: 0, amp: 5 };
  function ondaAgua() {
    const c = $('#f2Onda'), g = c.getContext('2d');
    const dpr = Math.min(2, devicePixelRatio || 1);
    const W = 340, H = 360;
    c.width = W * dpr; c.height = H * dpr;
    let t0 = performance.now();
    const passo = t => {
      const dt = Math.min(.05, (t - t0) / 1000); t0 = t;
      onda.v += ((onda.alvo - onda.nivel) * 30 - onda.v * 6) * dt;
      onda.nivel += onda.v * dt;
      onda.amp += (5 - onda.amp) * dt * 1.4;
      const s = t / 1000;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, H);
      const base = H - onda.nivel * H * .78;
      [[.12, 1.3, .022], [.2, 0, .03]].forEach(([alfa, fase, f]) => {
        g.beginPath(); g.moveTo(0, H);
        for (let x = 0; x <= W; x += 3) g.lineTo(x, base + Math.sin(x * f + s * 1.8 + fase) * onda.amp + Math.sin(x * f * 2.1 - s) * onda.amp * .4);
        g.lineTo(W, H); g.closePath();
        g.fillStyle = `rgba(42,14,3,${alfa})`;
        g.fill();
      });
      g.strokeStyle = 'rgba(42,14,3,.35)';
      g.setLineDash([2, 4]);
      g.beginPath();
      for (let x = 0; x <= W; x += 3) { const y = base + Math.sin(x * .03 + s * 1.8) * onda.amp + Math.sin(x * .063 - s) * onda.amp * .4; x ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.stroke();
      g.setLineDash([]);
      requestAnimationFrame(passo);
    };
    requestAnimationFrame(passo);
  }
  $('#f2Beber').addEventListener('click', e => {
    copos.push({ hora: hhmm(), ml: 250 });
    const b = e.currentTarget;
    b.classList.remove('enche'); void b.offsetWidth; b.classList.add('enche');
    onda.amp = 16; onda.v += .6;
    renderAgua();
  });

  /* 3 · dinheiro */
  function renderDinheiro() {
    R.conta($('#f3Saldo'), saldo, { fmt: v => NUM.format(Math.round(v) / 100) });
    const grupos = [...new Set(lanc.map(l => l.dia))];
    $('#f3Lista').innerHTML = grupos.map(g => `<p class="f3-dia">${g}</p>${lanc.filter(l => l.dia === g).map(l => `<div class="f3-l ${l.novo ? 'novo' : ''}"><span class="f3-ic ${l.cat === 'renda' ? 'renda' : ''}">${esc(semAcento(l.cat[0]).toUpperCase())}</span><span><b>${esc(l.desc)}</b><span>${esc(l.cat)}</span></span><span class="f3-v ${l.valor > 0 ? 'mais' : ''}">${l.valor > 0 ? '+' : '−'}R$ ${NUM.format(Math.abs(l.valor) / 100)}</span></div>`).join('')}`).join('');
    lanc.forEach(l => { delete l.novo; });
  }
  const EXEMPLOS = [['café', 'lazer', 890], ['mercado', 'mercado', 6420], ['estacionamento', 'transporte', 1500], ['farmácia', 'saúde', 3290]];
  let ex = 0;
  $('#f3Lancar').addEventListener('click', () => {
    const [desc, cat, v] = EXEMPLOS[ex++ % EXEMPLOS.length];
    lanc.unshift({ dia: 'hoje', desc, cat, valor: -v, novo: true });
    saldo -= v;
    const folha = $('#f3Folha');
    folha.style.transform = '';
    renderDinheiro();
  });
  function folhaArrastavel() {
    const f = $('#f3Folha');
    let y0 = 0, base = 0, atual = 0, ativo = false;
    f.addEventListener('pointerdown', e => { ativo = true; y0 = e.clientY; base = atual; f.classList.add('arrastando'); f.setPointerCapture(e.pointerId); });
    f.addEventListener('pointermove', e => {
      if (!ativo) return;
      const zoom = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--escala')) || 1;
      let y = base + (e.clientY - y0) / zoom;
      if (y < -200) y = -200 + (y + 200) * .3;
      if (y > 260) y = 260 + (y - 260) * .3;
      atual = y;
      f.style.transform = `translateY(${y}px)`;
    });
    const soltar = () => {
      if (!ativo) return;
      ativo = false;
      f.classList.remove('arrastando');
      atual = atual < -90 ? -200 : atual > 140 ? 260 : 0;
      f.style.transform = `translateY(${atual}px)`;
    };
    f.addEventListener('pointerup', soltar);
    f.addEventListener('pointercancel', soltar);
  }

  /* inclinação */
  $$('[data-inclina]').forEach(fone => {
    const fig = fone.parentElement;
    fig.addEventListener('pointermove', e => {
      if (e.buttons) return;
      const r = fone.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
      fone.style.transform = `rotateY(${x * 10}deg) rotateX(${-y * 8}deg)`;
    });
    fig.addEventListener('pointerleave', () => { fone.style.transform = ''; });
  });
  $$('.aba').forEach(b => b.addEventListener('click', () => { $$('.aba').forEach(x => x.classList.toggle('ativa', x === b)); }));
  $$('.abas-f3 button').forEach(b => b.addEventListener('click', () => { $$('.abas-f3 button').forEach(x => x.classList.toggle('ativa', x === b)); }));

  function entrar() {
    document.body.classList.remove('entrou');
    void document.body.offsetWidth;
    document.body.classList.add('entrou');
    renderAgua(0);
    R.conta($('#f3Saldo'), saldo, { fmt: v => NUM.format(Math.round(v) / 100), de: 0, dur: 1600 });
  }

  escala();
  addEventListener('resize', escala);
  relogio();
  setInterval(relogio, 10000);
  renderHoje();
  listaHoje();
  miniEspiral();
  captura();
  ondaAgua();
  renderDinheiro();
  folhaArrastavel();
  R.ponteiroVidro();
  const linhas = ['anota/os r11 · <b>ios</b>', 'grdb · banco local ok', 'fila de push · 0', 'widgets · 3 linhas do tempo', 'siri · atalhos prontos', 'abrindo ........ <b>ok</b>'];
  $('#repetir').addEventListener('click', () => R.abertura({ linhas, aoTerminar: entrar }));
  if (new URLSearchParams(location.search).has('sem-abertura')) entrar();
  else R.abertura({ linhas, aoTerminar: entrar });
})();
