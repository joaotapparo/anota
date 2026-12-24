(() => {
  'use strict';
  const R = window.R11;
  const { $, $$, esc } = R;
  const dois = n => String(n).padStart(2, '0');
  const hhmm = (d = new Date()) => `${dois(d.getHours())}:${dois(d.getMinutes())}`;
  const NUM = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const brl = c => NUM.format(Math.abs(c) / 100);
  const semAcento = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  const hoje = new Date();
  const diaIso = d => `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`;
  const somaDias = (n, base = hoje) => { const d = new Date(base); d.setDate(d.getDate() + n); return diaIso(d); };
  const HOJE = diaIso(hoje);
  const rotuloDia = dia => dia === HOJE ? 'hoje' : dia === somaDias(-1) ? 'ontem' : `${dia.slice(8, 10)}/${dia.slice(5, 7)}`;

  const CONTAS = [{ id: 'c', nome: 'Conta' }, { id: 'v', nome: 'Vale' }];
  const CATS = [
    { id: 'mercado', nome: 'mercado', meta: 90000 },
    { id: 'casa', nome: 'casa', meta: 180000 },
    { id: 'transporte', nome: 'transporte', meta: 40000 },
    { id: 'lazer', nome: 'lazer', meta: 50000 },
    { id: 'saude', nome: 'saúde', meta: null },
    { id: 'renda', nome: 'renda', meta: null },
  ];
  const nomeCat = id => CATS.find(c => c.id === id)?.nome ?? 'sem categoria';

  let seq = 0;
  const L = (desc, cat, valor, conta, dia, extra = {}) => ({ id: `l${++seq}`, desc, cat, valor, conta, dia, criado: dia, ...extra });
  const est = {
    lanc: [
      L('café da esquina', 'lazer', -1250, 'c', HOJE),
      L('feira', 'mercado', -8730, 'v', HOJE),
      L('aplicativo de transporte', 'transporte', -2340, 'c', somaDias(-1)),
      L('farmácia', 'saude', -4590, 'c', somaDias(-1)),
      L('streaming', 'lazer', -3990, 'c', somaDias(-2), { rec: 'streaming · todo dia 5' }),
      L('mercado do mês', 'mercado', -41220, 'v', somaDias(-3)),
      L('conta de luz', 'casa', -21800, 'c', somaDias(-4), { rec: 'luz · todo dia 10' }),
      L('aluguel', 'casa', -150000, 'c', somaDias(-6), { rec: 'aluguel · todo dia 5' }),
      L('salário', 'renda', 750000, 'c', somaDias(-8), { rec: 'salário · todo dia 30' }),
      L('vale do mês', 'renda', 80000, 'v', somaDias(-8)),
    ],
    ajustes: { c: 182345, v: 0 },
    recorrentes: [
      { id: 'r1', desc: 'aluguel', valor: -150000, dia: 5, conta: 'c', ativa: true },
      { id: 'r2', desc: 'streaming', valor: -3990, dia: 5, conta: 'c', ativa: true },
      { id: 'r3', desc: 'luz', valor: -21800, dia: 10, conta: 'c', ativa: true },
      { id: 'r4', desc: 'salário', valor: 750000, dia: 30, conta: 'c', ativa: true },
      { id: 'r5', desc: 'academia', valor: -11990, dia: 15, conta: 'c', ativa: false },
    ],
    sel: 'l2',
    filtro: null,
    d4: 'metas',
    novo: { centavos: 0, tipo: 'saida', cat: 'mercado', conta: 'c', dia: 0 },
  };

  const saldo = conta => est.lanc.filter(l => l.conta === conta).reduce((s, l) => s + l.valor, 0) + est.ajustes[conta];
  const doMes = () => est.lanc.filter(l => l.dia.slice(0, 7) === HOJE.slice(0, 7));
  const gasto = cat => doMes().filter(l => l.cat === cat && l.valor < 0).reduce((s, l) => s - l.valor, 0);
  const metasPct = () => {
    const comMeta = CATS.filter(c => c.meta);
    const limite = comMeta.reduce((s, c) => s + c.meta, 0);
    return limite ? Math.round(comMeta.reduce((s, c) => s + Math.min(gasto(c.id), c.meta), 0) / limite * 100) : 0;
  };

  function torrada(texto, desfazer) {
    const t = $('#d1Torrada');
    $('span', t).textContent = texto;
    const b = $('button', t);
    b.hidden = !desfazer;
    b.onclick = () => { desfazer?.(); t.classList.remove('visivel'); };
    t.classList.add('visivel');
    clearTimeout(t._fim);
    t._fim = setTimeout(() => t.classList.remove('visivel'), 3600);
  }

  /* 1 · dinheiro */
  function renderD1(animar = false) {
    const total = CONTAS.reduce((s, c) => s + saldo(c.id), 0);
    const el = $('#d1Saldo');
    if (animar) R.conta(el, total, { fmt: v => NUM.format(Math.round(v) / 100), de: Number(el.dataset.v || 0), dur: 900 });
    else el.textContent = NUM.format(total / 100);
    el.dataset.v = total;
    el.classList.toggle('negativo', total < 0);
    $('#d1Contas').innerHTML = CONTAS.map(c => `<button class="${est.filtro === c.id ? 'on' : ''}" data-conta="${c.id}"><span class="mono">${esc(c.nome)}</span><b>${saldo(c.id) < 0 ? '−' : ''}${brl(saldo(c.id))}</b></button>`).join('');
    const mes = doMes();
    $('#d1Entrou').textContent = `+${brl(mes.filter(l => l.valor > 0).reduce((s, l) => s + l.valor, 0))}`;
    $('#d1Saiu').textContent = `−${brl(mes.filter(l => l.valor < 0).reduce((s, l) => s - l.valor, 0))}`;
    const pct = metasPct();
    $('#d1Pct').textContent = `${pct}%`;
    $('#d1AnelArco').style.strokeDasharray = `${(pct / 100) * 94.2} 94.2`;
    $('#d1Anel').classList.toggle('estourou', pct >= 100);
    $('#d1Filtro').textContent = est.filtro ? `só ${CONTAS.find(c => c.id === est.filtro).nome.toLowerCase()} ×` : 'todas';
    const lista = est.lanc.filter(l => !est.filtro || l.conta === est.filtro).sort((a, b) => b.dia.localeCompare(a.dia));
    const dias = [...new Set(lista.map(l => l.dia))];
    $('#d1Lista').innerHTML = dias.map(d => {
      const doDia = lista.filter(l => l.dia === d);
      const soma = doDia.reduce((s, l) => s + l.valor, 0);
      return `<p class="f3-dia"><span>${rotuloDia(d)}</span><span>${soma < 0 ? '−' : '+'}${brl(soma)}</span></p>${doDia.map(l => `
        <div class="d1-linha ${l.novo ? 'novo' : ''} ${est.sel === l.id ? 'sel' : ''}" data-id="${l.id}">
          <div class="d1-fundo mono">excluir</div>
          <div class="f3-l">
            <span class="f3-ic ${l.valor > 0 ? 'renda' : ''}">${esc(semAcento(nomeCat(l.cat))[0].toUpperCase())}</span>
            <span><b>${esc(l.desc)}</b><span>${esc(nomeCat(l.cat))} · ${esc(CONTAS.find(c => c.id === l.conta).nome.toLowerCase())}${l.rec ? ' · ↻' : ''}</span></span>
            <span class="f3-v ${l.valor > 0 ? 'mais' : ''}">${l.valor > 0 ? '+' : '−'}${brl(l.valor)}</span>
          </div>
        </div>`).join('')}`;
    }).join('');
    est.lanc.forEach(l => { delete l.novo; });
  }

  function arrastoD1() {
    let alvo = null, x0 = 0, dx = 0;
    $('#d1Lista').addEventListener('pointerdown', e => {
      const linha = e.target.closest('.d1-linha');
      if (!linha) return;
      alvo = linha; x0 = e.clientX; dx = 0;
      linha.setPointerCapture(e.pointerId);
    });
    $('#d1Lista').addEventListener('pointermove', e => {
      if (!alvo) return;
      dx = Math.min(0, e.clientX - x0);
      $('.f3-l', alvo).style.transform = `translateX(${dx}px)`;
      $('.d1-fundo', alvo).style.opacity = Math.min(1, -dx / 90);
    });
    $('#d1Lista').addEventListener('pointerup', () => {
      if (!alvo) return;
      const linha = alvo; alvo = null;
      $('.f3-l', linha).style.transform = '';
      $('.d1-fundo', linha).style.opacity = '';
      if (dx < -90) return excluir(linha.dataset.id);
      if (Math.abs(dx) < 6) { est.sel = linha.dataset.id; renderD1(); renderD3(true); }
    });
  }

  function excluir(id) {
    const i = est.lanc.findIndex(l => l.id === id);
    if (i < 0) return;
    const [l] = est.lanc.splice(i, 1);
    if (est.sel === id) est.sel = est.lanc[0]?.id;
    tudo(true);
    torrada(`excluído · ${l.desc}`, () => { est.lanc.splice(i, 0, l); est.sel = l.id; tudo(true); });
  }

  /* 2 · lançar */
  function renderD2() {
    const n = est.novo;
    $('#d2Valor').textContent = NUM.format(n.centavos / 100);
    $('#d2Valor').classList.toggle('vazio', n.centavos === 0);
    $$('#d2Tipo button').forEach(b => b.classList.toggle('on', b.dataset.tipo === n.tipo));
    const cats = CATS.filter(c => (n.tipo === 'entrada') === (c.id === 'renda') || c.id === 'saude' && n.tipo === 'saida');
    if (!cats.some(c => c.id === n.cat)) n.cat = cats[0].id;
    $('#d2Cats').innerHTML = cats.map(c => `<button class="${n.cat === c.id ? 'on' : ''}" data-cat="${c.id}">${esc(c.nome)}</button>`).join('');
    $('#d2Conta').innerHTML = CONTAS.map(c => `<button class="${n.conta === c.id ? 'on' : ''}" data-conta="${c.id}">${esc(c.nome)}</button>`).join('');
    $$('#d2Dia button').forEach(b => b.classList.toggle('on', Number(b.dataset.dia) === n.dia));
    const cat = CATS.find(c => c.id === n.cat);
    const resto = cat?.meta ? cat.meta - gasto(cat.id) - (n.tipo === 'saida' ? n.centavos : 0) : null;
    $('#d2Leitura').innerHTML = n.centavos === 0 ? 'digite o valor' : resto === null ? `${n.tipo === 'saida' ? 'sai de' : 'entra em'} ${esc(CONTAS.find(c => c.id === n.conta).nome.toLowerCase())}` : resto >= 0 ? `sobram <b>${brl(resto)}</b> da meta de ${esc(cat.nome)}` : `<b class="estoura">passa ${brl(-resto)}</b> da meta de ${esc(cat.nome)}`;
    $('#d2Ok').disabled = n.centavos === 0;
  }

  function lancar() {
    const n = est.novo;
    if (n.centavos === 0) return;
    const desc = $('#d2Desc').value.trim() || nomeCat(n.cat);
    const dia = n.dia === -2 ? somaDias(-4) : somaDias(n.dia);
    const l = L(desc, n.cat, n.tipo === 'saida' ? -n.centavos : n.centavos, n.conta, dia, { novo: true });
    est.lanc.push(l);
    est.sel = l.id;
    est.novo = { ...n, centavos: 0, dia: 0 };
    $('#d2Desc').value = '';
    $('#d2Ok').classList.add('enche');
    setTimeout(() => $('#d2Ok').classList.remove('enche'), 700);
    tudo(true);
    torrada(`lançado ${l.valor < 0 ? '−' : '+'}${brl(l.valor)} · ${desc}`, () => { est.lanc.splice(est.lanc.indexOf(l), 1); est.sel = est.lanc[0]?.id; tudo(true); });
  }

  function eventosD2() {
    $('#d2Teclado').addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      const n = est.novo;
      if (b.hasAttribute('data-apaga')) n.centavos = Math.floor(n.centavos / 10);
      else n.centavos = Math.min(99999999, Number(`${n.centavos}${b.textContent}`));
      renderD2();
    });
    $('#d2Tipo').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { est.novo.tipo = b.dataset.tipo; renderD2(); } });
    $('#d2Cats').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { est.novo.cat = b.dataset.cat; renderD2(); } });
    $('#d2Conta').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { est.novo.conta = b.dataset.conta; renderD2(); } });
    $('#d2Dia').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { est.novo.dia = Number(b.dataset.dia); renderD2(); } });
    $('#d2Ok').addEventListener('click', lancar);
    $('#d1Mais').addEventListener('click', () => { $('#d2').classList.remove('pisca'); void $('#d2').offsetWidth; $('#d2').classList.add('pisca'); });
  }

  /* 3 · ficha */
  function renderD3(troca = false) {
    const l = est.lanc.find(x => x.id === est.sel);
    const folha = $('#d3Folha');
    folha.classList.toggle('vazia', !l);
    if (!l) return;
    if (troca) { folha.classList.remove('troca'); void folha.offsetWidth; folha.classList.add('troca'); }
    $('#d3Ic').textContent = semAcento(nomeCat(l.cat))[0].toUpperCase();
    $('#d3Ic').classList.toggle('renda', l.valor > 0);
    $('#d3Tipo').textContent = `${l.valor > 0 ? 'entrada' : 'saída'} · ${nomeCat(l.cat)}`;
    $('#d3Valor').textContent = `${l.valor > 0 ? '+' : '−'}R$ ${brl(l.valor)}`;
    $('#d3Valor').classList.toggle('mais', l.valor > 0);
    $('#d3Cab').textContent = `${CONTAS.find(c => c.id === l.conta).nome.toLowerCase()} · ${rotuloDia(l.dia)}`;
    if (document.activeElement !== $('#d3Titulo')) $('#d3Titulo').textContent = l.desc;
    $('#d3ValorCampo').textContent = brl(l.valor);
    $('#d3Cats').innerHTML = CATS.map(c => `<button class="${l.cat === c.id ? 'on' : ''}" data-cat="${c.id}">${esc(c.nome)}</button>`).join('');
    $('#d3Conta').innerHTML = CONTAS.map(c => `<button class="${l.conta === c.id ? 'on' : ''}" data-conta="${c.id}">${esc(c.nome)}</button>`).join('');
    $$('#d3TipoSeg button').forEach(b => b.classList.toggle('on', (b.dataset.tipo === 'entrada') === (l.valor > 0)));
    const opcoes = [HOJE, somaDias(-1), somaDias(-2)];
    if (!opcoes.includes(l.dia)) opcoes.push(l.dia);
    $('#d3Dia').innerHTML = opcoes.map(d => `<button class="${l.dia === d ? 'on' : ''}" data-dia="${d}">${rotuloDia(d)}</button>`).join('') + '<button class="data">outro</button>';
    $('#d3Rec').hidden = !l.rec;
    $('b', $('#d3Rec')).textContent = l.rec ?? '';
    $('#d3Criado').textContent = `criado ${rotuloDia(l.criado)}`;
  }

  function mudarSel(f, texto) {
    const l = est.lanc.find(x => x.id === est.sel);
    if (!l) return;
    f(l);
    tudo(true);
    torrada(texto ?? '✓ salvo');
  }

  function eventosD3() {
    $('#d3Cats').addEventListener('click', e => { const b = e.target.closest('button'); if (b) mudarSel(l => { l.cat = b.dataset.cat; }); });
    $('#d3Conta').addEventListener('click', e => { const b = e.target.closest('button'); if (b) mudarSel(l => { l.conta = b.dataset.conta; }, `movido para ${CONTAS.find(c => c.id === b.dataset.conta).nome.toLowerCase()}`); });
    $('#d3TipoSeg').addEventListener('click', e => { const b = e.target.closest('button'); if (b) mudarSel(l => { l.valor = Math.abs(l.valor) * (b.dataset.tipo === 'entrada' ? 1 : -1); }); });
    $('#d3Dia').addEventListener('click', e => { const b = e.target.closest('button[data-dia]'); if (b) mudarSel(l => { l.dia = b.dataset.dia; }); });
    $('#d3Titulo').addEventListener('blur', () => mudarSel(l => { l.desc = $('#d3Titulo').textContent.trim() || l.desc; }));
    $('#d3Titulo').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); } });
    $('#d3Mudar').addEventListener('click', () => mudarSel(l => { l.valor = Math.round(l.valor * 1.1); }, 'valor +10% (no app abre o teclado de 02)'));
    $('#d3Excluir').addEventListener('click', () => excluir(est.sel));
    $('#d3Duplicar').addEventListener('click', () => {
      const l = est.lanc.find(x => x.id === est.sel);
      if (!l) return;
      const c = L(l.desc, l.cat, l.valor, l.conta, HOJE, { novo: true });
      est.lanc.push(c);
      est.sel = c.id;
      tudo(true);
      torrada(`duplicado para hoje · ${l.desc}`, () => { est.lanc.splice(est.lanc.indexOf(c), 1); est.sel = l.id; tudo(true); });
    });
  }

  /* 4 · metas, recorrentes e contas */
  function renderD4() {
    $$('#d4Vistas button').forEach(b => b.classList.toggle('ativa', b.dataset.v === est.d4));
    const corpo = $('#d4Corpo');
    if (est.d4 === 'metas') {
      corpo.innerHTML = `<p class="t3-dica">Quanto pode sair por mês em cada categoria. <em>Reembolsáveis</em> não contam.</p>` + CATS.filter(c => c.id !== 'renda').map(c => {
        const g = gasto(c.id), pct = c.meta ? Math.min(100, g / c.meta * 100) : 0;
        return `<div class="d4-meta ${c.meta && g > c.meta ? 'estourou' : ''} ${c.meta ? '' : 'sem'}">
          <div class="d4-meta-topo"><b>${esc(c.nome)}</b><span class="mono">${c.meta ? `${brl(g)} de ${brl(c.meta)}` : `${brl(g)} · sem meta`}</span></div>
          <div class="d4-barra"><i style="width:${pct}%"></i></div>
          <div class="d4-passos"><button class="mono" data-cat="${c.id}" data-passo="-5000">−50</button><b class="mono">${c.meta ? brl(c.meta) : '—'}</b><button class="mono" data-cat="${c.id}" data-passo="5000">+50</button></div>
        </div>`;
      }).join('');
    } else if (est.d4 === 'recorrentes') {
      corpo.innerHTML = `<p class="t3-dica">Entram sozinhas no dia. <em>Excluir</em> o lançamento gerado não faz voltar.</p>` + est.recorrentes.map(r => {
        const prox = r.dia >= hoje.getDate() ? `dia ${r.dia}` : `${r.dia}/${dois(hoje.getMonth() + 2 > 12 ? 1 : hoje.getMonth() + 2)}`;
        return `<div class="d4-rec ${r.ativa ? '' : 'parada'}">
          <span class="d4-rec-dia"><b>${dois(r.dia)}</b><span class="mono">todo mês</span></span>
          <span class="d4-rec-t"><b>${esc(r.desc)}</b><span class="mono">${r.ativa ? prox : 'pausada'} · ${esc(CONTAS.find(c => c.id === r.conta).nome.toLowerCase())}</span></span>
          <span class="d4-rec-v ${r.valor > 0 ? 'mais' : ''}">${r.valor > 0 ? '+' : '−'}${brl(r.valor)}</span>
          <button class="interruptor ${r.ativa ? 'ligado' : ''}" data-rec="${r.id}" aria-label="ativa"><i></i></button>
        </div>`;
      }).join('') + '<button class="d4-nova mono">+ nova recorrente</button>';
    } else {
      corpo.innerHTML = `<p class="t3-dica">Se o banco mostra outro saldo, informe o real: o Anota grava a <em>diferença</em> como ajuste.</p>` + CONTAS.map(c => `
        <div class="t7-grupo d4-conta">
          <span class="mono">${esc(c.nome.toLowerCase())}</span>
          <div class="t7-item"><div><b>${saldo(c.id) < 0 ? '−' : ''}R$ ${brl(saldo(c.id))}</b><small>saldo no Anota</small></div><button class="mono d4-ajustar" data-conta="${c.id}">ajustar</button></div>
          <div class="d4-ajuste" data-conta="${c.id}" hidden><span>R$</span><input inputmode="decimal" placeholder="saldo real"><button class="mono">gravar</button></div>
        </div>`).join('');
    }
  }

  function eventosD4() {
    $('#d4Vistas').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { est.d4 = b.dataset.v; renderD4(); } });
    $('#d4Corpo').addEventListener('click', e => {
      const passo = e.target.closest('[data-passo]');
      if (passo) {
        const c = CATS.find(x => x.id === passo.dataset.cat);
        c.meta = Math.max(0, (c.meta ?? 0) + Number(passo.dataset.passo)) || null;
        renderD4(); renderD1(); renderD2();
        return;
      }
      const rec = e.target.closest('[data-rec]');
      if (rec) { const r = est.recorrentes.find(x => x.id === rec.dataset.rec); r.ativa = !r.ativa; renderD4(); return; }
      const ajustar = e.target.closest('.d4-ajustar');
      if (ajustar) { const caixa = $(`.d4-ajuste[data-conta="${ajustar.dataset.conta}"]`); caixa.hidden = !caixa.hidden; $('input', caixa).focus(); return; }
      const gravar = e.target.closest('.d4-ajuste button');
      if (gravar) {
        const caixa = gravar.closest('.d4-ajuste');
        const real = Math.round(Number($('input', caixa).value.replace(/\./g, '').replace(',', '.')) * 100);
        if (!Number.isFinite(real)) return;
        const conta = caixa.dataset.conta;
        const dif = real - saldo(conta);
        est.ajustes[conta] += dif;
        tudo(true);
        torrada(`ajuste ${dif < 0 ? '−' : '+'}${brl(dif)} em ${CONTAS.find(c => c.id === conta).nome.toLowerCase()}`, () => { est.ajustes[conta] -= dif; tudo(true); });
      }
    });
    $('#d1Metas').addEventListener('click', () => { est.d4 = 'metas'; renderD4(); $('#d4').classList.remove('pisca'); void $('#d4').offsetWidth; $('#d4').classList.add('pisca'); });
    $('#d1Contas').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { est.filtro = est.filtro === b.dataset.conta ? null : b.dataset.conta; renderD1(); } });
    $('#d1Filtro').addEventListener('click', () => { est.filtro = null; renderD1(); });
  }

  function tudo(animar = false) { renderD1(animar); renderD2(); renderD3(); renderD4(); }

  function escala() {
    const e = Math.min(.86, (innerHeight - 60) / 800);
    document.documentElement.style.setProperty('--escala', Math.max(.6, e).toFixed(3));
  }
  function relogio() { $$('.hora').forEach(h => { h.textContent = hhmm(); }); }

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
    R.conta($('#d1Saldo'), CONTAS.reduce((s, c) => s + saldo(c.id), 0), { fmt: v => NUM.format(Math.round(v) / 100), de: 0, dur: 1400 });
  }

  escala();
  addEventListener('resize', escala);
  tudo();
  relogio();
  setInterval(relogio, 1000);
  arrastoD1();
  eventosD2();
  eventosD3();
  eventosD4();

  const linhas = ['<b>ANOTA</b> · rodada 13 · iphone', 'saldo por conta · lançar · ficha', 'metas · recorrentes · ajuste', 'tudo ligado · pronto'];
  $('#repetir').addEventListener('click', () => R.abertura({ linhas, aoTerminar: entrar }));
  if (new URLSearchParams(location.search).has('sem-abertura')) entrar();
  else R.abertura({ linhas, aoTerminar: entrar });
})();
