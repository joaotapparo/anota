(() => {
  'use strict';
  const N = window.Anota, D = window.Anota10, P = window.Pontos;
  const $ = (s, r = document) => r.querySelector(s);
  const REDUZ = N.REDUZ;
  if (REDUZ) document.documentElement.classList.add('reduz');

  const MODULOS = ['inicio', 'tarefas', 'habitos', 'agua', 'dinheiro'];
  const TITULOS = { inicio: 'HOJE', tarefas: 'TAREFAS', habitos: 'HABITOS', agua: 'AGUA', dinheiro: 'DINHEIRO' };
  const tela = $('#tela'), comando = $('#comando'), log = $('#log');
  let atual = 0, sel = 0;
  const TOTAL = () => D.tarefas.abertas.length + D.habitos.filter(h => !h.feita).length;

  function registrar(texto, classe = '') {
    const li = document.createElement('li');
    li.textContent = texto;
    li.className = classe;
    log.appendChild(li);
    while (log.children.length > 7) log.firstChild.remove();
  }

  /* ---------- tela ---------- */
  const linha = (t, i, marc, dir, quente) => `<li data-id="${t.id}" class="${t.feita ? 'feita' : ''}" data-f style="--f:${i}"><span class="idx">${String(i + 1).padStart(2, '0')}</span><span class="marc">${t.feita ? '[■]' : '[ ]'}</span><span class="titulo-t">${N.esc(t.titulo)}</span><span class="dir ${quente ? 'quente' : ''}">${dir}</span></li>`;

  function pintarTela() {
    const m = MODULOS[atual], T = D.tarefas;
    let html = '';
    if (m === 'inicio') {
      const proxima = T.abertas.find(t => t.hora);
      html = `<p class="cab micro"><span>00 / INÍCIO</span><span>${D.data.dia}.${String(D.data.mes + 1).padStart(2, '0')} · ${N.hhmm()}</span></p>
        <div class="resumo">
          <div data-f style="--f:0"><b>${TOTAL()}</b><span class="micro">PARA HOJE</span></div>
          <div data-f style="--f:1"><b>${T.abertas.length}</b><span class="micro">TAREFAS · ${T.atrasadas} ATRASADAS</span></div>
          <div data-f style="--f:2"><b>${D.habitos.filter(h => h.feita).length}/${D.habitos.length}</b><span class="micro">HÁBITOS FEITOS</span></div>
          <div data-f style="--f:3"><b>${D.dinheiro.metasPct}%</b><span class="micro">DAS METAS DE DINHEIRO</span></div>
        </div>
        <p class="nota micro" data-f style="--f:4">ÁGUA ${D.litros(D.totalAgua())} L DE 2,00 · SALDO ${D.brl(D.dinheiro.saldo)}${proxima ? `<br>A SEGUIR <b>${proxima.hora}</b> ${N.esc(proxima.titulo)}` : ''}</p>`;
    } else if (m === 'tarefas') {
      html = `<p class="cab micro"><span>01 / TAREFAS</span><span>${T.abertas.length} ABERTAS · ${T.feitas.length} FEITAS</span></p><ul class="itens">${T.abertas.map((t, i) => linha(t, i, '', t.atraso ? `${t.atraso} · ATRASADA` : t.hora || 'SEM HORA', !!t.atraso)).join('')}${T.feitas.map((t, i) => linha(t, T.abertas.length + i, '', 'FEITO', false)).join('')}</ul>`;
    } else if (m === 'habitos') {
      html = `<p class="cab micro"><span>02 / HÁBITOS</span><span>${D.habitos.filter(h => h.feita).length}/${D.habitos.length} FEITOS</span></p><ul class="itens">${D.habitos.map((h, i) => linha({ id: h.id, titulo: h.titulo, feita: h.feita }, i, '', `${h.serie + (h.feita ? 1 : 0)} EM SÉRIE`, false)).join('')}</ul>`;
    } else if (m === 'agua') {
      const ml = D.totalAgua(), n = Math.round(Math.min(1, ml / D.agua.meta) * 24);
      html = `<p class="cab micro"><span>03 / ÁGUA</span><span>META 2,00 L · FALTA ${D.litros(Math.max(0, D.agua.meta - ml))} L</span></p>
        <p class="grande" data-f style="--f:0">${D.litros(ml)}<small>LITROS</small></p>
        <div class="grade-pontos" data-f style="--f:1">${Array.from({ length: 24 }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</div>
        <div class="botoes" data-f style="--f:2"><button data-ml="250">+250</button><button data-ml="500">+500</button></div>`;
    } else {
      const d = D.dinheiro;
      html = `<p class="cab micro"><span>04 / DINHEIRO</span><span>ENTROU ${D.brl(d.entradas)} · SAIU ${D.brl(d.saidas)}</span></p>
        <p class="grande g" data-f style="--f:0">${D.brl(d.saldo)}<small>SALDO</small></p>
        <ul class="barras">${d.metas.map((x, i) => { const p = Math.round(x.gasto / x.meta * 20); return `<li data-f style="--f:${i + 1}"><span>${x.cat}</span><span class="barra">${Array.from({ length: 20 }, (_, k) => `<i class="${k < p ? 'on' : ''} ${p >= 16 ? 'perto' : ''}"></i>`).join('')}</span><em>${D.brl(x.gasto)} / ${D.brl(x.meta)}</em></li>`; }).join('')}</ul>`;
    }
    tela.innerHTML = html;
    sel = 0;
    marcar();
  }
  function marcar() {
    $$itens().forEach((li, i) => li.classList.toggle('sel', i === sel));
    $('#statusEsq').textContent = $$itens().length ? `SEL ${String(sel + 1).padStart(2, '0')}/${String($$itens().length).padStart(2, '0')}` : 'SEL --';
  }
  const $$itens = () => [...tela.querySelectorAll('.itens li')];

  function ir(i, silencioso) {
    i = Math.max(0, Math.min(MODULOS.length - 1, i));
    const mudou = i !== atual;
    atual = i;
    if (!silencioso) registrar(`${MODULOS[i].toUpperCase()}`);
    if (mudou && !REDUZ) {
      tela.classList.remove('troca'); void tela.offsetWidth; tela.classList.add('troca');
      document.body.classList.remove('treme'); void document.body.offsetWidth; document.body.classList.add('treme');
    }
    pintarTela();
    const m = MODULOS[atual];
    P.decodificar($('#titulo'), TITULOS[m], { cor: '#ecece1', grade: '#232321', reduz: REDUZ }, mudou ? 650 : 900);
    $('#subtitulo').innerHTML = { inicio: `TUDO QUE ESTÁ ABERTO NESTE <b>${D.data.longa}</b>`, tarefas: `<b>${D.tarefas.abertas.length}</b> ABERTAS · <b>${D.tarefas.atrasadas}</b> ATRASADAS`, habitos: `<b>${D.habitos.filter(h => h.feita).length}/${D.habitos.length}</b> FEITOS HOJE`, agua: `<b>${D.litros(D.totalAgua())} L</b> DE <b>2,00 L</b>`, dinheiro: `METAS EM <b>${D.dinheiro.metasPct}%</b>` }[m];
    $('#statusDir').textContent = `${String(atual).padStart(2, '0')}/${String(MODULOS.length - 1).padStart(2, '0')} ${TITULOS[m]}`;
  }

  function alternar() {
    const m = MODULOS[atual];
    if (m === 'agua') { beber(250); return; }
    const li = $$itens()[sel];
    if (!li) return;
    if (m === 'habitos') {
      const h = D.habitos.find(x => x.id === li.dataset.id);
      h.feita = !h.feita;
      registrar(`${h.feita ? 'OK' : 'DESFEITO'} · ${h.titulo.toUpperCase()}`, 'ok');
    } else {
      const de = li.classList.contains('feita') ? D.tarefas.feitas : D.tarefas.abertas, para = li.classList.contains('feita') ? D.tarefas.abertas : D.tarefas.feitas;
      const k = de.findIndex(t => t.id === li.dataset.id);
      if (k < 0) return;
      para.push(de.splice(k, 1)[0]);
      D.tarefas.atrasadas = D.tarefas.abertas.filter(x => x.atraso).length;
      registrar(`${li.classList.contains('feita') ? 'REABERTA' : 'FEITO'} · ${$('.titulo-t', li).textContent.toUpperCase()}`, 'ok');
    }
    sel = Math.min(sel, Math.max(0, $$itens().length - 1));
    pintarTela();
  }
  function beber(ml) {
    D.agua.copos.push({ hora: N.hhmm(), ml });
    registrar(`OK · +${ml} ML → ${D.litros(D.totalAgua())} L`, 'ok');
    pintarTela();
    if (D.totalAgua() >= D.agua.meta && D.totalAgua() - ml < D.agua.meta) aviso('META DE ÁGUA BATIDA');
  }
  tela.addEventListener('click', e => {
    const b = e.target.closest('[data-ml]');
    if (b) { beber(+b.dataset.ml); return; }
    const li = e.target.closest('.itens li');
    if (li) { sel = $$itens().indexOf(li); alternar(); }
  });

  /* ---------- prompt ---------- */
  function executar() {
    const bruto = comando.value.trim();
    comando.value = '';
    if (!bruto) { alternar(); return; }
    const c = bruto.toLowerCase();
    registrar(`> ${bruto}`);
    if (/^\+?\d+$/.test(c) && +c >= 1 && +c <= 5 && c.length === 1) { ir(+c - 1); return; }
    if (/^\+\s*\d{2,4}$/.test(c)) { ir(3, true); beber(+c.slice(1)); return; }
    const alvo = MODULOS.find(x => x === c || (c.length === 1 && x[0] === c) || (c.length > 1 && x.startsWith(c)));
    if (alvo) { ir(MODULOS.indexOf(alvo)); return; }
    const t = N.montarCaptura(bruto), id = t.id;
    if (t.destino === 'hoje') {
      D.tarefas.abertas.push(t);
      registrar(`OK → HOJE${t.hora ? ' ' + t.hora : ''} · ${t.titulo.toUpperCase()}`, 'ok');
      ir(1, true);
      const li = tela.querySelector(`li[data-id="${id}"]`);
      if (li) { sel = $$itens().indexOf(li); marcar(); li.animate([{ background: '#ff3b2f' }, { background: 'transparent' }], { duration: 900 }); }
    } else {
      registrar(`OK → ${t.quando ? 'AGENDADA ' + t.quando.toUpperCase() : 'INBOX'} · ${t.titulo.toUpperCase()}`, 'ok');
      ir(0, true);
    }
    aviso(t.destino === 'hoje' ? 'ANOTADA EM PARA HOJE' : t.quando ? `AGENDADA PARA ${t.quando.toUpperCase()}` : 'GUARDADA NA INBOX', () => {
      if (t.destino === 'hoje') { D.tarefas.abertas = D.tarefas.abertas.filter(x => x.id !== id); }
      ir(atual, true);
    });
  }
  comando.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); executar(); }
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const n = $$itens().length;
      if (n) { sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + n) % n; marcar(); }
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); ir(atual + (e.key === 'ArrowRight' ? 1 : -1)); }
    else if (e.key === 'Escape') { comando.value = ''; }
  });
  document.addEventListener('click', () => comando.focus({ preventScroll: true }));

  /* ---------- aviso ---------- */
  let timer = 0;
  function aviso(texto, desfazer) {
    const el = $('#aviso');
    clearTimeout(timer);
    el.innerHTML = `<span>${N.esc(texto)}</span>${desfazer ? '<button type="button">DESFAZER</button>' : ''}`;
    el.hidden = false; el.className = 'aviso';
    void el.offsetWidth;
    $('button', el)?.addEventListener('click', () => { el.hidden = true; desfazer(); });
    timer = setTimeout(() => { el.className = 'aviso saindo'; setTimeout(() => { el.hidden = true; }, 260); }, 4000);
  }

  /* ---------- relógio e boot ---------- */
  $('#dataMicro').textContent = `${D.data.nome ?? ''}${D.LONGOS[D.data.diaSemana].toUpperCase()} ${D.data.dia}.${String(D.data.mes + 1).padStart(2, '0')}`;
  const tique = () => { $('#hora').textContent = N.hhmm(); };
  tique(); setInterval(tique, 5000);

  ir(0, true);
  requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.add('pronto')));
  ['ANOTA DECK 1.0', `SYNC OK · ${N.hhmm()}`, 'PRONTO. DIGITE UM COMANDO.'].forEach((t, i) => setTimeout(() => registrar(t, i === 2 ? 'ok' : ''), REDUZ ? 0 : 500 + i * 420));
  setTimeout(() => comando.focus({ preventScroll: true }), 100);
  $('#repetir').addEventListener('click', () => location.reload());
})();
