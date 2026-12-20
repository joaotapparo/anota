(() => {
  'use strict';
  const N = window.Anota, D = window.Anota10, P = window.Pontos;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const REDUZ = N.REDUZ;
  if (REDUZ) document.documentElement.classList.add('reduz');

  const TOTAL = () => D.tarefas.abertas.length + D.habitos.filter(h => !h.feita).length;
  const FEITAS = () => D.tarefas.feitas.length + D.habitos.filter(h => h.feita).length;
  const GERAL = () => D.tarefas.abertas.length + D.tarefas.feitas.length + D.habitos.length;

  function trocar(el, texto) {
    const fim = String(texto);
    if (el.textContent === fim) return;
    el.textContent = fim;
    if (REDUZ) return;
    el.animate([{ opacity: .2, transform: 'scale(.86)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.3, 1.4, .4, 1)' });
  }

  /* ---------- relógio ---------- */
  $('#dataMicro').textContent = `${D.data.nome ?? ''} ${D.data.dia}.${String(D.data.mes + 1).padStart(2, '0')}`;
  const tique = () => { $('#hora').textContent = N.hhmm(); };
  tique(); setInterval(tique, 15000);

  /* ---------- tarefas ---------- */
  function pintarTarefas() {
    $('#listaTarefas').innerHTML = D.tarefas.abertas.map((t, i) => {
      const direita = t.atraso ? `<span class="atraso-t">${t.atraso}</span>` : t.hora ? `<span class="hora-t">${t.hora}</span>` : '';
      return `<li data-id="${t.id}"><span class="idx">${String(i + 1).padStart(2, '0')}</span><span class="titulo-t">${N.esc(t.titulo)}</span>${direita}</li>`;
    }).join('');
    const a = D.tarefas.atrasadas;
    $('#hojeAtraso').textContent = a ? `${String(a).padStart(2, '0')} ATRASADAS` : 'EM DIA';
    $('#hojeAtraso').classList.toggle('alerta', !!a);
    $('#hojePe').textContent = `${String(D.tarefas.abertas.length).padStart(2, '0')} ABERTAS · ${String(D.tarefas.feitas.length).padStart(2, '0')} FEITAS`;
    $('#abaTarefas').textContent = String(D.tarefas.abertas.length).padStart(2, '0');
  }
  function concluir(id) {
    const i = D.tarefas.abertas.findIndex(t => t.id === id);
    if (i < 0) return;
    const [t] = D.tarefas.abertas.splice(i, 1);
    const li = $(`#listaTarefas li[data-id="${id}"]`);
    li?.classList.add('feita');
    D.tarefas.feitas.push(t);
    D.tarefas.atrasadas = D.tarefas.abertas.filter(x => x.atraso).length;
    setTimeout(() => { li?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' }); setTimeout(pintarTarefas, 320); }, REDUZ ? 0 : 900);
    anel();
  }
  pintarTarefas();
  $('#listaTarefas').addEventListener('click', e => { const li = e.target.closest('li'); if (li && !li.classList.contains('feita')) concluir(li.dataset.id); });

  /* ---------- anel do dia ---------- */
  const anelHoje = P.anel($('#anelHoje'), 32);
  let acesos = 0;
  function anel(instantaneo = false) {
    const k = Math.round(FEITAS() / Math.max(1, GERAL()) * 32);
    anelHoje.acender(k, !instantaneo);
    acesos = k;
    trocar($('#anelNum'), TOTAL());
    $('#anelPe').textContent = `${String(FEITAS()).padStart(2, '0')} DE ${String(GERAL()).padStart(2, '0')} CONCLUÍDAS`;
  }
  $('#anelNum').textContent = '0';
  setTimeout(() => anel(true), REDUZ ? 0 : 900);

  /* ---------- água ---------- */
  const anelAgua = P.anel($('#anelAgua'), 24, { inicio: -90 });
  function pintarAgua() {
    const ml = D.totalAgua(), p = Math.min(1, ml / D.agua.meta);
    anelAgua.acender(Math.round(p * 24));
    trocar($('#aguaLitros'), D.litros(ml));
    $('#aguaPct').textContent = `${Math.round(p * 100)}% · META 2,00 L`;
    $('#aguaPct').classList.toggle('alerta', p >= 1);
    $('#aguaPe').textContent = `FALTAM ${D.litros(Math.max(0, D.agua.meta - ml))} L`;
    $('#abaAgua').textContent = D.litros(ml);
  }
  setTimeout(pintarAgua, REDUZ ? 0 : 700);
  $$('.botoes button').forEach(b => b.addEventListener('click', () => {
    D.agua.copos.push({ hora: N.hhmm(), ml: +b.dataset.ml });
    pintarAgua();
    if (D.totalAgua() >= D.agua.meta && D.totalAgua() - b.dataset.ml < D.agua.meta) aviso('META DE ÁGUA BATIDA');
  }));

  /* ---------- hábitos ---------- */
  function pintarHabitos() {
    $('#listaHabitos').innerHTML = D.habitos.map(h => `<li data-id="${h.id}" class="${h.feita ? 'feita' : ''}"><span class="interruptor"><span class="chave"></span></span><span class="hab-t">${N.esc(h.titulo)}</span><span class="hab-f">${String(h.serie + (h.feita ? 1 : 0)).padStart(2, '0')} EM SÉRIE</span></li>`).join('');
    const n = D.habitos.filter(h => h.feita).length;
    $('#habitosPe').textContent = `${n}/${D.habitos.length} FEITOS`;
    $('#abaHabitos').textContent = `${n}/${D.habitos.length}`;
  }
  pintarHabitos();
  $('#listaHabitos').addEventListener('click', e => {
    const li = e.target.closest('li');
    if (!li) return;
    const h = D.habitos.find(x => x.id === li.dataset.id);
    h.feita = !h.feita;
    li.classList.toggle('feita', h.feita);
    $('.hab-f', li).textContent = `${String(h.serie + (h.feita ? 1 : 0)).padStart(2, '0')} EM SÉRIE`;
    const n = D.habitos.filter(x => x.feita).length;
    $('#habitosPe').textContent = `${n}/${D.habitos.length} FEITOS`;
    $('#abaHabitos').textContent = `${n}/${D.habitos.length}`;
    anel();
  });

  /* ---------- dinheiro ---------- */
  const din = D.dinheiro;
  $('#metas').innerHTML = din.metas.map(m => {
    const p = Math.round(m.gasto / m.meta * 12);
    return `<li><span>${m.cat}</span><span class="traco">${Array.from({ length: 12 }, (_, i) => `<i class="${i < p ? 'on' : ''} ${p >= 10 ? 'perto' : ''}" style="transition-delay:${i * 35}ms"></i>`).join('')}</span></li>`;
  }).join('');
  $('#entrou').textContent = D.brl(din.entradas);
  $('#saiu').textContent = D.brl(din.saidas);
  $('#metasPe').textContent = `METAS ${din.metasPct}%`;
  $('#abaDinheiro').textContent = din.metasPct + '%';
  let centavos = 0;
  const inicioSaldo = performance.now() + (REDUZ ? 0 : 1100);
  const contar = agora => {
    const t = Math.min(1, Math.max(0, (agora - inicioSaldo) / 1300));
    const v = Math.round(din.saldo * (1 - Math.pow(1 - t, 4)));
    if (v !== centavos) { centavos = v; $('#saldo').textContent = D.brl(v); }
    if (t < 1) requestAnimationFrame(contar);
  };
  requestAnimationFrame(contar);

  /* ---------- semana ---------- */
  $('#semana').innerHTML = D.semana.map(d => {
    const n = Math.round(Math.min(1, d.litros / 2.25) * 6);
    return `<div class="dia-s ${d.hoje ? 'hj' : ''}"><span class="micro">${d.nome} ${d.dia}</span><span class="g">${Array.from({ length: 6 }, (_, i) => `<i class="${i < n ? 'on' : ''}" style="transition-delay:${i * 50}ms"></i>`).join('')}</span><span class="micro">${D.litros(d.litros * 1000)} L</span></div>`;
  }).join('');

  /* ---------- aviso ---------- */
  let timer = 0;
  function aviso(texto, desfazer) {
    const el = $('#aviso');
    clearTimeout(timer);
    el.innerHTML = `<span>${N.esc(texto)}</span>${desfazer ? '<button type="button">DESFAZER</button>' : ''}`;
    el.hidden = false; el.className = 'aviso';
    void el.offsetWidth;
    $('button', el)?.addEventListener('click', () => { el.hidden = true; desfazer(); });
    timer = setTimeout(() => { el.className = 'aviso saindo'; setTimeout(() => { el.hidden = true; }, 320); }, 4000);
  }
  $$('[data-aviso]').forEach(b => b.addEventListener('click', () => aviso(b.dataset.aviso)));
  $$('.abas button').forEach(b => b.addEventListener('click', () => aviso(`${b.dataset.modulo} abre na etapa 2.`)));

  /* ---------- captura ---------- */
  const entrada = $('#entrada'), leitura = $('#leitura');
  function ler() {
    const bruto = entrada.value.trim();
    if (!bruto) { leitura.textContent = ''; return; }
    const r = N.analisar(bruto);
    leitura.textContent = r.data ? `→ ${r.data.toDateString() === new Date().toDateString() ? 'HOJE' : N.rotuloData(r).toUpperCase()}` : '→ INBOX';
  }
  entrada.addEventListener('input', ler);
  entrada.addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    const bruto = entrada.value.trim();
    if (!bruto) return;
    const t = N.montarCaptura(bruto), id = t.id;
    entrada.value = ''; ler();
    if (t.destino === 'hoje') {
      D.tarefas.abertas.push(t);
      pintarTarefas();
      $(`#listaTarefas li[data-id="${id}"]`)?.classList.add('nova');
      anel();
    }
    aviso(t.destino === 'hoje' ? 'ANOTADA EM PARA HOJE' : t.quando ? `AGENDADA PARA ${t.quando.toUpperCase()}` : 'GUARDADA NA INBOX', () => {
      if (t.destino !== 'hoje') return;
      D.tarefas.abertas = D.tarefas.abertas.filter(x => x.id !== id);
      pintarTarefas(); anel();
    });
  });
  document.addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName)) return;
    if (e.key === 'n') { e.preventDefault(); entrada.focus(); }
  });

  requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.add('pronto')));
  $('#repetir').addEventListener('click', () => location.reload());
})();
