(() => {
  'use strict';
  const N = window.Anota, D = window.Anota10, P = window.Pontos;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const REDUZ = N.REDUZ;
  if (REDUZ) document.documentElement.classList.add('reduz');

  const ORDEM = ['inicio', 'tarefas', 'habitos', 'agua', 'dinheiro'];
  const ANGULO = { inicio: 0, tarefas: 72, habitos: 144, agua: 216, dinheiro: 288 };
  const palco = $('#palco'), orbital = $('#orbital'), nucleo = $('#nucleo');
  let atual = 'inicio', anel = null;
  $$('.sat').forEach((s, i) => { s.style.setProperty('--n', i); });
  const TOTAL = () => D.tarefas.abertas.length + D.habitos.filter(h => !h.feita).length;

  function medir() {
    const r = Math.min(palco.clientWidth, palco.clientHeight) / 2 - 96;
    orbital.style.setProperty('--r', r + 'px');
    const n = Math.max(280, Math.min(440, r * 2 - 170));
    palco.style.setProperty('--nucleo', n + 'px');
  }

  function trocar(el, texto) {
    const fim = String(texto);
    if (el.textContent === fim) return;
    el.textContent = fim;
    if (!REDUZ) el.animate([{ opacity: .2, scale: .8 }, { opacity: 1, scale: 1 }], { duration: 420, easing: 'cubic-bezier(.3, 1.4, .4, 1)' });
  }

  /* ---------- satélites ---------- */
  function pintarSats() {
    $('.doto[data-v="inicio"]').textContent = TOTAL();
    $('.doto[data-v="tarefas"]').textContent = D.tarefas.abertas.length;
    $('.doto[data-v="habitos"]').textContent = `${D.habitos.filter(h => h.feita).length}/${D.habitos.length}`;
    $('.doto[data-v="agua"]').textContent = D.litros(D.totalAgua());
    $('.doto[data-v="dinheiro"]').textContent = D.dinheiro.metasPct + '%';
  }

  /* ---------- páginas ---------- */
  function pagina(m) {
    const T = D.tarefas;
    if (m === 'inicio') return `<div class="pagina"><div class="anel" id="anelPagina" style="--d:8px"></div><div class="anel-centro"><b id="nNum">0</b><span class="micro">PARA HOJE</span><span class="micro">${D.data.dia}.${String(D.data.mes + 1).padStart(2, '0')} · ${D.LONGOS[D.data.diaSemana].toUpperCase()}</span></div></div>`;
    if (m === 'tarefas') return `<div class="pagina"><span class="micro">${T.abertas.length} ABERTAS · ${T.atrasadas} ATRASADAS</span><ul class="n-lista">${T.abertas.slice(0, 6).map(t => `<li data-id="${t.id}" class="${t.feita ? 'feita' : ''}"><span class="n-t">${N.esc(t.titulo)}</span><span class="n-d ${t.atraso ? 'quente' : ''}">${t.atraso || t.hora || 'SEM HORA'}</span></li>`).join('')}</ul><button class="n-botao ghost" data-aviso="Tarefas abre na etapa 2.">ABRIR TAREFAS ↗</button></div>`;
    if (m === 'habitos') return `<div class="pagina"><span class="micro">${D.habitos.filter(h => h.feita).length}/${D.habitos.length} FEITOS HOJE</span><ul class="n-lista chaves">${D.habitos.map(h => `<li data-id="${h.id}" class="${h.feita ? 'feita' : ''}"><span class="n-t">${N.esc(h.titulo)}</span><span class="n-d">${String(h.serie + (h.feita ? 1 : 0)).padStart(2, '0')} EM SÉRIE</span><span class="n-chave"></span></li>`).join('')}</ul><button class="n-botao ghost" data-aviso="Hábitos abre na etapa 2.">ABRIR HÁBITOS ↗</button></div>`;
    if (m === 'agua') { const ml = D.totalAgua(); return `<div class="pagina"><div class="anel" id="anelPagina" style="--d:14px"></div><div class="anel-centro"><b id="nNum" style="font-size:86px">${D.litros(ml)}</b><span class="micro">LITROS · META 2,00</span><button class="n-botao" data-ml="250">+ 250 ML</button></div></div>`; }
    const d = D.dinheiro;
    return `<div class="pagina"><span class="micro">SALDO</span><b class="n-num" style="margin-top:6px">${D.brl(d.saldo)}</b><span class="micro" style="margin-top:6px">ENTROU ${D.brl(d.entradas)} · SAIU ${D.brl(d.saidas)}</span><ul class="n-linhas">${d.metas.map(x => { const p = Math.round(x.gasto / x.meta * 14); return `<li><span>${x.cat}</span><span class="n-seg">${Array.from({ length: 14 }, (_, k) => `<i class="${k < p ? 'on' : ''} ${p >= 12 ? 'perto' : ''}" style="transition-delay:${k * 40}ms"></i>`).join('')}</span><em>${D.brl(x.gasto)}</em></li>`; }).join('')}</ul><button class="n-botao ghost" data-aviso="Dinheiro abre na etapa 2.">ABRIR DINHEIRO ↗</button></div>`;
  }

  function montarAnel() {
    const el = $('#anelPagina');
    if (!el) { anel = null; return; }
    anel = P.anel(el, atual === 'agua' ? 16 : 32);
    const tam = atual === 'agua' ? 14 : 8;
    el.style.setProperty('--r', Math.min(el.clientWidth, el.clientHeight) / 2 - tam + 'px');
    acender();
  }
  function acender(instantaneo = false) {
    if (!anel) return;
    if (atual === 'agua') { anel.acender(Math.round(Math.min(1, D.totalAgua() / D.agua.meta) * 16), !instantaneo); return; }
    const feitas = D.tarefas.feitas.length + D.habitos.filter(h => h.feita).length, total = D.tarefas.abertas.length + D.tarefas.feitas.length + D.habitos.length;
    anel.acender(Math.round(feitas / Math.max(1, total) * 32), !instantaneo);
    trocar($('#nNum'), TOTAL());
  }

  function ir(m, silencioso) {
    if (!ORDEM.includes(m)) return;
    const mudou = m !== atual;
    atual = m;
    $$('.sat').forEach(s => s.classList.toggle('ativo', s.dataset.m === atual));
    orbital.style.setProperty('--rot', -ANGULO[atual] + 'deg');
    pintarSats();
    if (!mudou && nucleo.firstElementChild) { acender(); return; }
    const mostrar = () => {
      nucleo.innerHTML = pagina(atual);
      const p = nucleo.firstElementChild;
      if (!silencioso && !REDUZ) { p.classList.add('entrando'); setTimeout(() => { montarAnel(); acender(); }, 250); }
      else montarAnel();
    };
    const antiga = nucleo.firstElementChild;
    if (antiga && !REDUZ && !silencioso) { antiga.classList.add('saindo'); setTimeout(mostrar, 220); }
    else mostrar();
  }
  $$('.sat').forEach(s => s.addEventListener('click', e => { e.stopPropagation(); ir(s.dataset.m); }));

  nucleo.addEventListener('click', e => {
    const av = e.target.closest('[data-aviso]');
    if (av) { aviso(av.dataset.aviso); return; }
    const b = e.target.closest('[data-ml]');
    if (b) {
      D.agua.copos.push({ hora: N.hhmm(), ml: +b.dataset.ml });
      trocar($('#nNum'), D.litros(D.totalAgua()));
      acender(); pintarSats();
      if (D.totalAgua() >= D.agua.meta && D.totalAgua() - b.dataset.ml < D.agua.meta) aviso('META DE ÁGUA BATIDA');
      return;
    }
    const li = e.target.closest('li');
    if (!li) return;
    li.classList.toggle('feita');
    if (atual === 'habitos') {
      const h = D.habitos.find(x => x.id === li.dataset.id);
      h.feita = !h.feita;
      $('.n-d', li).textContent = `${String(h.serie + (h.feita ? 1 : 0)).padStart(2, '0')} EM SÉRIE`;
    } else {
      const de = D.tarefas.abertas, para = D.tarefas.feitas, k = de.findIndex(t => t.id === li.dataset.id);
      if (k >= 0) { para.push(de.splice(k, 1)[0]); D.tarefas.atrasadas = de.filter(x => x.atraso).length; }
      else { const j = para.findIndex(t => t.id === li.dataset.id); if (j >= 0) de.push(para.splice(j, 1)[0]); }
    }
    pintarSats();
  });

  /* ---------- arrasto, roda e teclado ---------- */
  let x0 = null, rot0 = 0;
  const rotAtual = () => -ANGULO[atual];
  const anguloDe = e => Math.atan2(e.clientY - (palco.offsetTop + palco.offsetHeight / 2), e.clientX - (palco.clientWidth / 2)) * 180 / Math.PI;
  palco.addEventListener('pointerdown', e => { if (e.target.closest('.nucleo')) return; x0 = anguloDe(e); rot0 = rotAtual(); palco.classList.add('arrastando'); orbital.classList.add('arrastando'); palco.setPointerCapture(e.pointerId); });
  palco.addEventListener('pointermove', e => {
    if (x0 === null) return;
    let d = anguloDe(e) - x0;
    if (d > 180) d -= 360; if (d < -180) d += 360;
    orbital.style.setProperty('--rot', rot0 + d + 'deg');
  });
  const soltar = () => {
    if (x0 === null) return;
    x0 = null;
    palco.classList.remove('arrastando'); orbital.classList.remove('arrastando');
    const rot = parseFloat(getComputedStyle(orbital).getPropertyValue('--rot'));
    let melhor = atual, dist = 1e9;
    for (const m of ORDEM) { const dd = Math.abs(((rot + ANGULO[m] + 540) % 360) - 180); if (dd < dist) { dist = dd; melhor = m; } }
    ir(melhor, true);
  }
  palco.addEventListener('pointerup', soltar);
  palco.addEventListener('pointercancel', soltar);
  let ultimo = 0;
  palco.addEventListener('wheel', e => {
    const agora = Date.now();
    if (agora - ultimo < 500 || Math.abs(e.deltaY) < 20) return;
    ultimo = agora;
    const i = ORDEM.indexOf(atual);
    ir(ORDEM[(i + (e.deltaY > 0 ? 1 : ORDEM.length - 1)) % ORDEM.length]);
  }, { passive: true });
  document.addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName)) return;
    const i = ORDEM.indexOf(atual);
    if (e.key === 'ArrowRight') { e.preventDefault(); ir(ORDEM[(i + 1) % ORDEM.length]); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); ir(ORDEM[(i + ORDEM.length - 1) % ORDEM.length]); }
    else if (e.key === 'Enter') { const li = $('.n-lista li:not(.feita)', nucleo); if (li) li.click(); else if (atual === 'agua') $('[data-ml]', nucleo)?.click(); }
    else if (e.key === 'n') { e.preventDefault(); $('#entrada').focus(); }
  });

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

  /* ---------- captura ---------- */
  const entrada = $('#entrada'), leitura = $('#leitura');
  const ler = () => {
    const bruto = entrada.value.trim();
    if (!bruto) { leitura.textContent = ''; return; }
    const r = N.analisar(bruto);
    leitura.textContent = r.data ? `→ ${r.data.toDateString() === new Date().toDateString() ? 'HOJE' : N.rotuloData(r).toUpperCase()}` : '→ INBOX';
  };
  entrada.addEventListener('input', ler);
  entrada.addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    const bruto = entrada.value.trim();
    if (!bruto) return;
    const t = N.montarCaptura(bruto), id = t.id;
    entrada.value = ''; ler();
    if (t.destino === 'hoje') {
      D.tarefas.abertas.push(t);
      if (atual !== 'inicio') ir('tarefas', true); else ir('inicio', true);
      nucleo.querySelector(`li[data-id="${id}"]`)?.animate([{ opacity: 0, translate: '16px 0' }, { opacity: 1, translate: '0 0' }], { duration: 600, easing: N.CURVA });
    }
    aviso(t.destino === 'hoje' ? 'ANOTADA EM PARA HOJE' : t.quando ? `AGENDADA PARA ${t.quando.toUpperCase()}` : 'GUARDADA NA INBOX', () => { if (t.destino === 'hoje') { D.tarefas.abertas = D.tarefas.abertas.filter(x => x.id !== id); ir(atual, true); } });
  });

  /* ---------- base ---------- */
  $('#dataMicro').textContent = `${D.data.dia}.${String(D.data.mes + 1).padStart(2, '0')}`;
  const tique = () => { $('#hora').textContent = N.hhmm(); };
  tique(); setInterval(tique, 15000);
  $('#semana').innerHTML = D.semana.map((d, i) => `<div class="dia-s ${d.hoje ? 'hj' : ''}" style="--p:${Math.round(Math.min(1, d.litros / 2.25) * 100)};--n:${i}" title="${D.litros(d.litros * 1000)} L"><span>${d.nome}</span></div>`).join('');

  medir();
  addEventListener('resize', () => { medir(); });
  orbital.style.setProperty('--rot', '0deg');
  ir('inicio', true);
  requestAnimationFrame(() => requestAnimationFrame(() => { montarAnel(); setTimeout(() => acender(true), REDUZ ? 0 : 1100); }));
  $('#repetir').addEventListener('click', () => location.reload());
})();
