(() => {
  'use strict';
  const N = window.Anota, D = window.Anota10;
  const $ = s => document.querySelector(s);
  const MOLA = 'cubic-bezier(.3, 1.4, .4, 1)';
  if (N.REDUZ) document.documentElement.classList.add('reduz');

  const CAIXA = '<svg class="caixa" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.5"/><path d="M7 12.5l3.2 3.2L17 8.5"/></svg>';
  const TOTAL = () => D.tarefas.abertas.length + D.habitos.filter(h => !h.feita).length;

  function rolar(el, texto) {
    const fim = String(texto);
    if (el.textContent === fim) return;
    if (N.REDUZ) { el.textContent = fim; return; }
    const saida = el.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(-.7em)', opacity: 0 }], { duration: 170, easing: 'ease-in', fill: 'forwards' });
    saida.onfinish = () => {
      saida.cancel();
      el.textContent = fim;
      el.animate([{ transform: 'translateY(.7em)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 380, easing: MOLA });
    };
  }

  function contar(el, de, ate, formato, dur = 1100, espera = 0) {
    if (N.REDUZ) { el.textContent = formato(ate); return; }
    const inicio = performance.now() + espera;
    const passo = agora => {
      const p = Math.min(1, Math.max(0, (agora - inicio) / dur));
      const e = 1 - Math.pow(1 - p, 4);
      el.textContent = formato(Math.round(de + (ate - de) * e));
      if (p < 1) requestAnimationFrame(passo);
    };
    requestAnimationFrame(passo);
  }

  /* ---------- relógio e abertura ---------- */
  $('#dataLonga').textContent = D.data.longa;
  $('#dataCurta').textContent = `${D.data.dia} de ${D.MESES[D.data.mes]}`;
  const tique = () => { $('#hora').textContent = N.hhmm(); };
  tique(); setInterval(tique, 15000);
  $('#saudacao').textContent = N.saudacao() + '.';
  const atrasadas = D.tarefas.atrasadas;
  $('#entradela').textContent = atrasadas
    ? `${atrasadas === 1 ? 'Uma tarefa ficou' : atrasadas + ' tarefas ficaram'} para trás. Vale resolver ${atrasadas === 1 ? 'ela' : 'elas'} primeiro, antes de abrir o resto.`
    : 'Nada ficou para trás ontem. O dia começa em ordem.';
  const numTitulo = $('#tituloNum');
  numTitulo.textContent = '0';
  setTimeout(() => contar(numTitulo, 0, TOTAL(), n => n, 1200, 0), 650);

  /* ---------- tarefas ---------- */
  function htmlTarefa(t, feita, classe = '') {
    const area = t.area ? D.NOMES[t.area].toLowerCase() : 'sem área';
    const extra = t.repete ? '<i>todos os dias</i>' : t.pin ? '<i>sem hora</i>' : t.projeto ? '<i>metas 2026</i>' : '';
    const margem = !feita && t.atraso ? '<span class="margem-tarefa">ontem!</span>' : t.hora ? `<span class="tarefa-hora">${t.hora}</span>` : '';
    return `<li data-id="${t.id}" class="${feita ? 'feita' : ''} ${classe}">${CAIXA}<div><p class="tarefa-t">${N.esc(t.titulo)}</p><div class="tarefa-m"><i>${area}</i>${extra}</div></div>${margem}</li>`;
  }

  function pintarTarefas(animar = false) {
    const antes = animar ? N.fotografar('#listaTarefas li') : null;
    $('#listaTarefas').innerHTML = D.tarefas.abertas.map(t => htmlTarefa(t, false)).join('');
    $('#listaConcluidas').innerHTML = D.tarefas.feitas.map(t => htmlTarefa(t, true)).join('');
    const n = D.tarefas.feitas.length;
    $('#gatilhoConcluidas').hidden = !n;
    $('#gatilhoConcluidas').textContent = `${n} já concluída${n > 1 ? 's' : ''} hoje`;
    $('#ixHoje').textContent = D.dois(D.tarefas.abertas.length);
    if (animar) N.flip(antes, '#listaTarefas li');
  }
  pintarTarefas();

  $('#gatilhoConcluidas').addEventListener('click', () => {
    const lista = $('#listaConcluidas');
    lista.hidden = false;
    const alvo = lista.getBoundingClientRect().height;
    lista.animate([{ opacity: 0, transform: 'translateY(-8px)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: N.CURVA });
    $('#gatilhoConcluidas').hidden = true;
    scrollBy({ top: alvo, behavior: 'smooth' });
  });

  function concluir(id, desfazer = false) {
    const de = desfazer ? D.tarefas.feitas : D.tarefas.abertas;
    const para = desfazer ? D.tarefas.abertas : D.tarefas.feitas;
    const i = de.findIndex(t => t.id === id);
    if (i < 0) return;
    const [t] = de.splice(i, 1);
    if (!desfazer) {
      const li = $(`#listaTarefas li[data-id="${id}"]`);
      li?.classList.add('feita');
      setTimeout(() => { para.push(t); pintarTarefas(true); rolar(numTitulo, TOTAL()); }, N.REDUZ ? 0 : 750);
    } else {
      para.unshift(t);
      pintarTarefas(true);
      rolar(numTitulo, TOTAL());
    }
    D.tarefas.atrasadas = D.tarefas.abertas.filter(x => x.atraso).length;
  }

  document.addEventListener('click', e => {
    const li = e.target.closest('#listaTarefas li, #listaConcluidas li');
    if (!li) return;
    concluir(li.dataset.id, li.parentElement.id === 'listaConcluidas');
  });

  /* ---------- hábitos ---------- */
  function pintarHabitos() {
    $('#listaHabitos').innerHTML = D.habitos.map(h => `<li data-id="${h.id}" class="${h.feita ? 'feita' : ''}">${CAIXA}<span class="habito-t">${N.esc(h.titulo)}</span><span class="habito-f"><b>${h.serie + (h.feita ? 1 : 0)}</b> em série · ${h.freq}</span></li>`).join('');
    const n = D.habitos.filter(h => h.feita).length;
    $('#habitosValor').textContent = `${n} de ${D.habitos.length} hoje`;
    $('#ixHabitos').textContent = `${n}/${D.habitos.length}`;
  }
  pintarHabitos();
  $('#listaHabitos').addEventListener('click', e => {
    const li = e.target.closest('li');
    if (!li) return;
    const h = D.habitos.find(x => x.id === li.dataset.id);
    h.feita = !h.feita;
    li.classList.toggle('feita', h.feita);
    const f = $('.habito-f', li), b = $('b', f);
    b.textContent = h.serie + (h.feita ? 1 : 0);
    if (!N.REDUZ) b.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.5)', color: '#c23b14' }, { transform: 'scale(1)' }], { duration: 500, easing: MOLA });
    $('#habitosValor').textContent = `${D.habitos.filter(x => x.feita).length} de ${D.habitos.length} hoje`;
    $('#ixHabitos').textContent = `${D.habitos.filter(x => x.feita).length}/${D.habitos.length}`;
    rolar(numTitulo, TOTAL());
  });

  /* ---------- água ---------- */
  function pintarAgua() {
    const ml = D.totalAgua();
    $('#liquido').style.width = Math.min(100, ml / D.agua.meta * 100) + '%';
    $('#aguaValor').textContent = Math.round(ml / D.agua.meta * 100) + '% da meta';
    $('#aguaResumo').textContent = `${D.litros(ml)} L`;
    $('#ixAgua').textContent = `${D.litros(ml)} L`;
  }
  setTimeout(pintarAgua, N.REDUZ ? 0 : 900);
  document.querySelectorAll('.copo').forEach(b => b.addEventListener('click', () => {
    const antes = D.totalAgua();
    D.agua.copos.push({ hora: N.hhmm(), ml: +b.dataset.ml });
    pintarAgua();
    if (N.REDUZ) return;
    const vidro = $('.caneta-vidro'), gota = document.createElement('span');
    gota.className = 'gota';
    gota.style.left = `calc(${Math.min(100, antes / D.agua.meta * 100)}% - 4px)`;
    vidro.appendChild(gota);
    setTimeout(() => gota.remove(), 750);
    if (D.totalAgua() >= D.agua.meta && antes < D.agua.meta) aviso('Meta de água batida. Bem feito.');
  }));

  /* ---------- dinheiro ---------- */
  const din = D.dinheiro;
  $('#entrou').textContent = D.brl(din.entradas);
  $('#saiu').textContent = '−' + D.brl(din.saidas);
  $('#metasPct').textContent = din.metasPct + '%';
  setTimeout(() => contar($('#saldo'), 0, din.saldo, c => D.brl(c), 1400), 500);
  $('#metas').innerHTML = din.metas.map(m => {
    const p = Math.round(m.gasto / m.meta * 100);
    return `<li class="${p >= 80 ? 'perto' : ''}"><span>${m.cat}</span><span class="m-trilho"><i data-largura="${p}"></i></span><span class="m-valor">${D.brl(m.gasto)} <span style="color:var(--tinta-3)">/ ${D.brl(m.meta)}</span></span></li>`;
  }).join('');
  $('#ixDinheiro').textContent = D.brl(din.saldo);
  setTimeout(() => document.querySelectorAll('.m-trilho i').forEach(i => { i.style.width = i.dataset.largura + '%'; }), N.REDUZ ? 0 : 1300);

  /* ---------- semana ---------- */
  const diasSemana = $('#diasSemana');
  diasSemana.innerHTML = '<li class="s-cab"><span></span><span></span><span>tarefas</span><span>hábitos</span><span>água</span></li>' + D.semana.map(d =>
    `<li class="${d.hoje ? 'hoje-e' : ''}"><span class="s-dia">${d.nome}</span><span class="s-num">${d.dia}</span><span>${d.tarefas}</span><span>${d.habitos}</span><span class="s-l">${D.litros(d.litros * 1000)} L</span></li>`).join('');

  /* ---------- índice ativo ---------- */
  const links = new Map([...document.querySelectorAll('.indice-item')].map(a => [a.getAttribute('href').slice(1), a]));
  const observador = new IntersectionObserver(entradas => entradas.forEach(x => {
    if (!x.isIntersecting) return;
    links.forEach(a => a.classList.remove('ativo'));
    links.get(x.target.id)?.classList.add('ativo');
  }), { rootMargin: '-35% 0px -55% 0px' });
  document.querySelectorAll('.indice-item').forEach(a => observador.observe($(a.getAttribute('href'))));

  /* ---------- aviso ---------- */
  let timerAviso = 0;
  function aviso(texto, desfazer) {
    const el = $('#aviso');
    clearTimeout(timerAviso);
    el.innerHTML = `<span>${N.esc(texto)}</span>${desfazer ? '<button type="button">desfazer</button>' : ''}`;
    el.hidden = false;
    el.style.animation = 'none';
    void el.offsetWidth;
    el.style.animation = '';
    $('button', el)?.addEventListener('click', () => { el.hidden = true; desfazer(); });
    timerAviso = setTimeout(() => {
      el.style.animation = 'none';
      void el.offsetWidth;
      el.classList.add('saindo');
      el.style.animation = '';
      setTimeout(() => { el.hidden = true; el.classList.remove('saindo'); }, 320);
    }, 4200);
  }

  document.querySelectorAll('[data-abrir]').forEach(a => a.addEventListener('click', e => {
    e.preventDefault();
    aviso(`O módulo ${a.dataset.abrir} chega na etapa 2.`);
  }));

  /* ---------- captura ---------- */
  const veu = $('#veu'), cartao = $('#captura'), texto = $('#capturaTexto'), leitura = $('#leitura');
  let aberta = false;
  function abrir() {
    aberta = true;
    veu.hidden = false; cartao.hidden = false;
    cartao.classList.remove('saindo'); cartao.classList.add('entrando');
    texto.focus();
  }
  function fechar() {
    if (!aberta) return;
    aberta = false;
    veu.classList.add('saindo'); cartao.classList.remove('entrando'); cartao.classList.add('saindo');
    setTimeout(() => { veu.hidden = true; cartao.hidden = true; veu.classList.remove('saindo'); cartao.classList.remove('saindo'); texto.value = ''; ler(); }, N.REDUZ ? 0 : 320);
  }
  function ler() {
    const bruto = texto.value.trim();
    if (!bruto) { leitura.innerHTML = 'sem data, vai para a <strong>inbox</strong>'; return; }
    const r = N.analisar(bruto);
    leitura.innerHTML = r.data
      ? `${r.data.toDateString() === new Date().toDateString() ? 'vai para <strong>hoje</strong>' : 'agendada para'} · <mark>${N.rotuloData(r)}</mark>`
      : 'sem data, vai para a <strong>inbox</strong>';
    texto.style.height = 'auto';
    texto.style.height = texto.scrollHeight + 'px';
  }
  function guardar() {
    const bruto = texto.value.trim();
    if (!bruto) { fechar(); return; }
    const t = N.montarCaptura(bruto);
    const id = t.id;
    if (t.destino === 'hoje') {
      t.atraso = null;
      D.tarefas.abertas.push(t);
      const antes = N.fotografar('#listaTarefas li');
      $('#listaTarefas').insertAdjacentHTML('beforeend', htmlTarefa(t, false, 'nova'));
      $(`#listaTarefas li[data-id="${id}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      N.flip(antes, '#listaTarefas li');
      rolar(numTitulo, TOTAL());
      $('#ixHoje').textContent = D.dois(D.tarefas.abertas.length);
    }
    fechar();
    setTimeout(() => aviso(t.destino === 'hoje' ? 'Anotada em para hoje.' : 'Guardada na inbox.', () => {
      if (t.destino === 'hoje') {
        D.tarefas.abertas = D.tarefas.abertas.filter(x => x.id !== id);
        pintarTarefas(true);
        rolar(numTitulo, TOTAL());
      }
    }), N.REDUZ ? 0 : 200);
  }
  texto.addEventListener('input', ler);
  texto.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); guardar(); }
    if (e.key === 'Escape') { e.stopPropagation(); fechar(); }
  });
  veu.addEventListener('click', fechar);
  $('#botaoEscrever').addEventListener('click', abrir);
  document.addEventListener('keydown', e => {
    if (aberta || e.metaKey || e.ctrlKey || e.altKey) return;
    const digitando = /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName);
    if (!digitando && e.key === 'n') { e.preventDefault(); abrir(); }
  });

  /* ---------- abertura ---------- */
  requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.add('pronto')));
  $('#repetir').addEventListener('click', () => location.reload());
})();
