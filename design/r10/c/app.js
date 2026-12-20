(() => {
  'use strict';
  const N = window.Anota, D = window.Anota10;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  if (N.REDUZ) document.documentElement.classList.add('reduz');

  const MODULOS = ['inicio', 'tarefas', 'habitos', 'agua', 'dinheiro'];
  const CORES = { inicio: '#b9a6ff', tarefas: '#ff7a59', habitos: '#5ee0a0', agua: '#58b6ff', dinheiro: '#ffd166' };
  const NOMES = { inicio: 'visão geral', tarefas: 'tarefas', habitos: 'hábitos', agua: 'água', dinheiro: 'dinheiro' };
  const cartoes = $$('.cartao');
  let foco = 0, travado = false;

  cartoes.forEach(c => c.style.setProperty('--cor', CORES[c.dataset.modulo]));
  const TOTAL = () => D.tarefas.abertas.length + D.habitos.filter(h => !h.feita).length;
  const aguaPct = () => Math.min(100, D.totalAgua() / (D.agua.meta * 1.25) * 100);

  function topo(m, extra) {
    return `<div class="cartao-topo"><span class="cartao-olho">${String(MODULOS.indexOf(m)).padStart(2, '0')} · ${NOMES[m]}${extra ? ` · ${extra}` : ''}</span><button class="abrir-modulo" type="button">abrir módulo ↗</button></div>`;
  }
  const linha = (t, feita, i, f) => `<li data-id="${t.id}" class="${feita ? 'feita' : ''}" data-f style="--f:${i}"><span class="anel"></span><span class="lista-t">${N.esc(t.titulo)}</span><span class="lista-f ${!feita && t.atraso ? 'quente' : ''}">${f}</span></li>`;

  function corpo(m) {
    const T = D.tarefas;
    if (m === 'inicio') {
      const nH = D.habitos.filter(h => !h.feita).length;
      const proxima = T.abertas.find(t => t.hora);
      let em = '';
      if (proxima) {
        const [h, mi] = proxima.hora.split(':').map(Number), agora = new Date();
        const mins = h * 60 + mi - (agora.getHours() * 60 + agora.getMinutes());
        em = mins > 0 ? `em ${Math.floor(mins / 60)}h${String(mins % 60).padStart(2, '0')}` : 'já é hora';
      }
      const minimos = [['tarefas', `${T.abertas.length}`, 'abertas'], ['habitos', `${nH}`, 'pendentes'], ['agua', D.litros(D.totalAgua()), 'litros'], ['dinheiro', D.brl(D.dinheiro.saldo), 'saldo']];
      return `<div class="cartao-corpo">
        <h2 class="numero-g" data-f style="--f:0"><span data-conta="${TOTAL()}" data-fmt="int">0</span><small>para hoje</small></h2>
        <p class="numero-pe" data-f style="--f:1">${D.data.longa} · <b>${T.abertas.length} tarefas</b> e <b>${nH} hábitos</b>${T.atrasadas ? `, <b>${T.atrasadas} atrasadas</b>` : ''}.</p>
        <div class="minimos">${minimos.map(([mod, v, rot], i) => `<button class="minimo" type="button" data-ir="${mod}" style="--mc:${CORES[mod]};--f:${i + 2}" data-f><span>${NOMES[mod]}</span><b>${v}</b><i></i></button>`).join('')}</div>
        ${proxima ? `<div class="a-seguir" data-f style="--f:6">a seguir <b>${proxima.hora}</b>${N.esc(proxima.titulo)} <em>${em}</em></div>` : ''}
      </div>`;
    }
    if (m === 'tarefas') { const total = T.abertas.length + T.feitas.length; return `<div class="cartao-corpo"><ul class="lista">${T.abertas.slice(0, 6).map((t, i) => linha(t, false, i + 2, t.atraso ? `${t.atraso} · atrasada` : t.hora || 'sem hora')).join('')}</ul><div class="cartao-pe" data-f style="--f:8"><div class="pe-barra"><i data-p="${total ? Math.round(T.feitas.length / total * 100) : 0}"></i></div><span>${T.feitas.length} de ${total} concluídas hoje</span></div></div>`; }
    if (m === 'habitos') return `<div class="cartao-corpo"><ul class="lista">${D.habitos.map((h, i) => linha({ id: h.id, titulo: h.titulo }, h.feita, i + 2, `${h.serie + (h.feita ? 1 : 0)} em série`)).join('')}</ul><p class="lista-pe">série conta do último dia sem falhar · frequência no módulo</p></div>`;
    if (m === 'agua') {
      const ml = D.totalAgua(), falta = Math.max(0, D.agua.meta - ml);
      return `<div class="cartao-corpo"><div class="agua-lado">
        <div><h2 class="numero-g" data-f style="--f:2"><span data-conta="${ml}" data-fmt="litros">0,00</span><small>litros</small></h2>
        <p class="numero-pe" data-f style="--f:3">meta de 2,00 L · <b data-agua-pct>${Math.round(ml / D.agua.meta * 100)}%</b></p>
        <p class="falta" data-f style="--f:4">${falta ? `faltam ${D.litros(falta)} L para a meta` : 'meta batida'}</p>
        <button class="botao-mais" type="button" data-ml="250" data-f style="--f:5"><span data-conta="250" data-fmt="int">0</span> ml</button></div>
        <div class="tanque" data-f style="--f:1"><div class="tanque-meta"></div><div class="tanque-liquido" style="height:0%"><i class="onda"></i><i class="onda onda-b"></i></div></div>
      </div></div>`;
    }
    const din = D.dinheiro;
    return `<div class="cartao-corpo">
      <h2 class="numero-g m" data-f style="--f:2"><span data-conta="${din.saldo}" data-fmt="brl">R$ 0,00</span><small>saldo</small></h2>
      <p class="numero-pe" data-f style="--f:3">entrou <b style="color:var(--verde)">+${D.brl(din.entradas)}</b> · saiu <b>${D.brl(din.saidas)}</b> · metas em <b>${din.metasPct}%</b></p>
      <ul class="barras-c">${din.metas.map((x, i) => `<li class="${x.gasto / x.meta >= .8 ? 'perto' : ''}" data-f style="--f:${i + 4}"><span>${x.cat}</span><span class="b-t"><i data-p="${Math.round(x.gasto / x.meta * 100)}" style="--f:${i + 4}"></i></span><em>${(x.gasto / 100).toLocaleString("pt-BR")} / ${(x.meta / 100).toLocaleString("pt-BR")}</em></li>`).join('')}</ul>
    </div>`;
  }

  function pintar(...mods) {
    for (const m of mods.length ? mods : MODULOS) {
      const c = cartoes[MODULOS.indexOf(m)], extra = { tarefas: `${D.tarefas.abertas.length} abertas`, habitos: `${D.habitos.filter(h => h.feita).length}/${D.habitos.length} feitos`, agua: `${D.litros(D.totalAgua())} L`, dinheiro: `metas ${D.dinheiro.metasPct}%` }[m];
      c.innerHTML = topo(m, extra) + corpo(m);
    }
    barras();
  }
  function barras() { setTimeout(() => $$('[data-p]').forEach(i => { i.style.width = i.dataset.p + '%'; }), N.REDUZ ? 0 : 60); }

  const FMT = {
    int: n => String(Math.round(n)),
    litros: n => D.litros(Math.round(n)),
    brl: n => D.brl(Math.round(n)),
  };
  function contarNumeros(cartao) {
    $$('[data-conta]', cartao).forEach(el => {
      const ate = +el.dataset.conta, fmt = FMT[el.dataset.fmt];
      if (N.REDUZ || el.dataset.pronto) { el.textContent = fmt(ate); return; }
      el.dataset.pronto = '1';
      const inicio = performance.now() + 300, dur = 1300;
      const passo = agora => {
        const p = Math.min(1, Math.max(0, (agora - inicio) / dur));
        el.textContent = fmt(ate * (1 - Math.pow(1 - p, 4)));
        if (p < 1) requestAnimationFrame(passo);
      };
      requestAnimationFrame(passo);
    });
  }

  /* ---------- carrossel ---------- */
  function dispor() {
    const passo = Math.min(500, innerWidth * .36);
    cartoes.forEach((c, i) => {
      const d = i - foco, a = Math.abs(d);
      const s = d === 0 ? 1 : 1 - .17 * a;
      c.style.transform = `translate(calc(-50% + ${d * passo}px), -50%) scale(${s.toFixed(3)}) rotateY(${d * -16}deg)`;
      c.style.filter = d === 0 ? 'none' : `brightness(${(1 - .22 * a).toFixed(2)}) blur(${(a * .7).toFixed(1)}px)`;
      c.style.opacity = d === 0 ? 1 : a === 1 ? .92 : .6;
      c.style.zIndex = 10 - a;
      c.classList.toggle('focado', d === 0);
    });
  }
  function focar(i, silent) {
    i = Math.max(0, Math.min(MODULOS.length - 1, i));
    cartoes.forEach(c => c.classList.remove('entrando'));
    if (i !== foco || !silent) {
      foco = i;
      const m = MODULOS[i];
      document.body.dataset.foco = m;
      document.body.style.setProperty('--cor', CORES[m]);
      $('#trilhaNome').textContent = NOMES[m];
    }
    dispor();
    const c = cartoes[foco];
    void c.offsetWidth;
    c.classList.add('entrando');
    if (!N.REDUZ) requestAnimationFrame(() => contarNumeros(c));
    barras();
    passos();
    travado = true;
    setTimeout(() => { travado = false; }, N.REDUZ ? 0 : 650);
  }

  const passosEl = $('#passos'), indicador = $('#passosIndicador');
  passosEl.innerHTML = MODULOS.map((m, i) => `<button type="button" data-i="${i}" style="--pc:${CORES[m]}">${NOMES[m]}<b></b></button>`).join('');
  function passos() {
    const valores = [() => `${TOTAL()} hoje`, () => String(D.tarefas.abertas.length), () => `${D.habitos.filter(h => h.feita).length}/${D.habitos.length}`, () => `${D.litros(D.totalAgua())} L`, () => `${D.dinheiro.metasPct}%`];
    $$('button', passosEl).forEach((b, i) => {
      b.classList.toggle('ativo', i === foco);
      $('b', b).textContent = valores[i]();
      if (i === foco) {
        indicador.style.width = b.offsetWidth + 'px';
        indicador.style.transform = `translateX(${b.offsetLeft}px)`;
        indicador.style.background = `color-mix(in srgb, ${CORES[MODULOS[i]]} 20%, transparent)`;
        indicador.style.boxShadow = `0 0 0 1px color-mix(in srgb, ${CORES[MODULOS[i]]} 45%, transparent) inset`;
      }
    });
  }
  passosEl.addEventListener('click', e => { const b = e.target.closest('button'); if (b) focar(+b.dataset.i); });

  cartoes.forEach((c, i) => c.addEventListener('click', e => {
    const mod = c.dataset.modulo;
    const ir = e.target.closest('[data-ir]');
    if (ir) { focar(MODULOS.indexOf(ir.dataset.ir)); return; }
    if (e.target.closest('.abrir-modulo')) { toast(`O módulo ${NOMES[mod]} abre na etapa 2.`); return; }
    if (i !== foco) { focar(i); return; }
    const li = e.target.closest('li');
    if (li) { mod === 'habitos' ? alternarHabito(li.dataset.id, li) : alternarTarefa(li.dataset.id, li); return; }
    const mais = e.target.closest('[data-ml]');
    if (mais) { beber(+mais.dataset.ml, mais); }
  }));

  /* ---------- ações ---------- */
  function faisca(el) {
    if (N.REDUZ || !el) return;
    const r = el.getBoundingClientRect(), c = CORES[cartoes[foco].dataset.modulo];
    for (let i = 0; i < 14; i++) {
      const p = document.createElement('i'), a = Math.random() * Math.PI * 2, d = 22 + Math.random() * 46;
      p.className = 'faisca';
      p.style.cssText = `left:${r.left + r.width / 2}px;top:${r.top + r.height / 2}px;--tx:${Math.cos(a) * d}px;--ty:${Math.sin(a) * d}px;--fc:${c}`;
      document.body.appendChild(p);
      setTimeout(() => p.remove(), 900);
    }
  }
  function comemorar(li) {
    const a = $('.anel', li);
    a?.classList.add('pulso');
    if (a) faisca(a);
  }
  function alternarTarefa(id, li) {
    const desfazer = li.classList.contains('feita');
    const de = desfazer ? D.tarefas.feitas : D.tarefas.abertas, para = desfazer ? D.tarefas.abertas : D.tarefas.feitas;
    const i = de.findIndex(t => t.id === id);
    if (i < 0) return;
    const [t] = de.splice(i, 1);
    para.push(t);
    D.tarefas.atrasadas = D.tarefas.abertas.filter(x => x.atraso).length;
    if (!desfazer) {
      $$(`li[data-id="${id}"]`).forEach(x => { x.classList.add('feita'); comemorar(x); });
      setTimeout(() => pintar('tarefas', 'inicio'), N.REDUZ ? 0 : 650);
    } else pintar('tarefas', 'inicio');
    passos();
  }
  function alternarHabito(id, li) {
    const h = D.habitos.find(x => x.id === id);
    h.feita = !h.feita;
    $$(`li[data-id="${id}"]`).forEach(x => { x.classList.toggle('feita', h.feita); $('.lista-f', x).textContent = `${h.serie + (h.feita ? 1 : 0)} em série`; if (h.feita) comemorar(x); });
    pintar('inicio');
    passos();
  }
  function beber(ml, origem) {
    D.agua.copos.push({ hora: N.hhmm(), ml });
    const l = $('.tanque-liquido', cartoes[3]);
    if (l) {
      l.style.height = aguaPct() + '%';
      const f = $('.falta', cartoes[3]), falta = Math.max(0, D.agua.meta - D.totalAgua());
      if (f) f.textContent = falta ? `faltam ${D.litros(falta)} L para a meta` : 'meta batida';
      const n = $('[data-conta]', cartoes[3]);
      if (n) { n.textContent = D.litros(D.totalAgua()); n.dataset.conta = D.totalAgua(); }
      const pc = $('[data-agua-pct]', cartoes[3]);
      if (pc) pc.textContent = Math.round(D.totalAgua() / D.agua.meta * 100) + '%';
      if (!N.REDUZ) {
        const t = $('.tanque', cartoes[3]);
        for (let i = 0; i < 8; i++) {
          const b = document.createElement('i');
          b.className = 'bolha-c';
          b.style.left = 6 + Math.random() * 88 + '%';
          b.style.animationDelay = Math.random() * 350 + 'ms';
          t.appendChild(b);
          setTimeout(() => b.remove(), 1600);
        }
        origem?.animate([{ transform: 'scale(1)' }, { transform: 'scale(.9)' }, { transform: 'scale(1)' }], { duration: 400, easing: 'cubic-bezier(.3, 1.5, .4, 1)' });
      }
    }
    pintar('inicio');
    passos();
    if (D.totalAgua() >= D.agua.meta && D.totalAgua() - ml < D.agua.meta) toast('Meta de água batida.');
  }

  /* ---------- toast ---------- */
  let timerToast = 0;
  function toast(texto, desfazer) {
    const el = $('#toast');
    clearTimeout(timerToast);
    el.innerHTML = `<span>${N.esc(texto)}</span>${desfazer ? '<button type="button">desfazer</button>' : ''}`;
    el.hidden = false;
    el.style.animation = 'none';
    void el.offsetWidth;
    el.style.animation = '';
    $('button', el)?.addEventListener('click', () => { el.hidden = true; desfazer(); });
    timerToast = setTimeout(() => { el.style.animation = 'none'; void el.offsetWidth; el.classList.add('saindo'); setTimeout(() => { el.hidden = true; el.classList.remove('saindo'); }, 320); }, 4200);
  }

  /* ---------- linha do dia ---------- */
  const trilho = $('#diaTrilho');
  const pos = h => (h - 6) / 18 * 100;
  trilho.insertAdjacentHTML('beforeend', [8, 10, 12, 14, 16, 18, 20, 22].map(h => `<span class="hora-m" style="top:${pos(h)}%">${String(h).padStart(2, '0')}</span>`).join(''));
  const eventos = [...D.tarefas.feitas.filter(t => t.hora).map(t => ({ hora: t.hora, titulo: t.titulo, feito: true })), ...D.agenda];
  trilho.insertAdjacentHTML('beforeend', eventos.map((ev, i) => {
    const [h, m] = ev.hora.split(':').map(Number);
    return `<span class="evento ${ev.feito ? 'feito' : ''}" style="top:${pos(h + m / 60)}%;--i:${i}"><i></i>${ev.hora} ${N.esc(ev.titulo.length > 22 ? ev.titulo.slice(0, 21) + '…' : ev.titulo)}</span>`;
  }).join(''));
  const agora = new Date(), agoraH = agora.getHours() + agora.getMinutes() / 60;
  $('#diaAgoraHora').textContent = N.hhmm();
  const diaAgora = $('#diaAgora');
  diaAgora.style.top = '0%';
  setTimeout(() => { diaAgora.style.top = pos(Math.min(23.9, Math.max(6, agoraH))) + '%'; }, N.REDUZ ? 0 : 1800);

  /* ---------- captura ---------- */
  const veu = $('#veu'), folha = $('#folha'), entrada = $('#folhaEntrada'), leitura = $('#folhaLeitura');
  let aberta = false;
  function abrir() { aberta = true; veu.hidden = false; folha.hidden = false; veu.className = 'veu'; folha.className = 'folha entrando'; setTimeout(() => entrada.focus(), N.REDUZ ? 0 : 120); }
  function fechar() {
    if (!aberta) return;
    aberta = false; veu.className = 'veu saindo'; folha.className = 'folha saindo';
    setTimeout(() => { veu.hidden = true; folha.hidden = true; entrada.value = ''; ler(); }, N.REDUZ ? 0 : 300);
  }
  function ler() {
    const bruto = entrada.value.trim();
    if (!bruto) { leitura.innerHTML = 'sem data · vai para a <strong>inbox</strong>'; return; }
    const r = N.analisar(bruto);
    leitura.innerHTML = r.data ? (r.data.toDateString() === new Date().toDateString() ? 'vai para <strong>hoje</strong>' : `agendada · <strong>${N.rotuloData(r)}</strong>`) : 'sem data · vai para a <strong>inbox</strong>';
  }
  function guardar() {
    const bruto = entrada.value.trim();
    if (!bruto) { fechar(); return; }
    const t = N.montarCaptura(bruto), id = t.id;
    fechar();
    if (t.destino === 'hoje') {
      D.tarefas.abertas.push(t);
      pintar('tarefas', 'inicio');
      focar(1);
      setTimeout(() => {
        const li = $(`li[data-id="${id}"]`, cartoes[1]);
        li?.animate([{ opacity: 0, transform: 'translateX(24px)' }, { opacity: 1, transform: 'none' }], { duration: 600, easing: N.CURVA });
        cartoes[1].animate([{ boxShadow: '0 0 0 0 color-mix(in srgb, #ff7a59 70%, transparent)' }, { boxShadow: '0 0 0 22px transparent' }], { duration: 900, easing: 'ease-out' });
      }, N.REDUZ ? 0 : 500);
    }
    setTimeout(() => toast(t.destino === 'hoje' ? 'Anotada em para hoje.' : 'Guardada na inbox.', () => {
      if (t.destino === 'hoje') { D.tarefas.abertas = D.tarefas.abertas.filter(x => x.id !== id); pintar('tarefas', 'inicio'); passos(); }
    }), N.REDUZ ? 0 : 400);
  }
  entrada.addEventListener('input', ler);
  entrada.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); guardar(); }
    if (e.key === 'Escape') { e.stopPropagation(); fechar(); }
  });
  $('#gatilho').addEventListener('click', abrir);
  veu.addEventListener('click', fechar);

  /* ---------- teclado, roda e arrasto ---------- */
  let ultimo = 0;
  addEventListener('wheel', e => {
    if (aberta || travado || Math.abs(e.deltaY) < 24) return;
    const agoraT = Date.now();
    if (agoraT - ultimo < 250) return;
    ultimo = agoraT;
    focar(foco + (e.deltaY > 0 ? 1 : -1));
  }, { passive: true });
  let x0 = null;
  const palco = $('.palco');
  palco.addEventListener('pointerdown', e => { if (aberta) return; x0 = e.clientX; });
  palco.addEventListener('pointerup', e => {
    if (x0 === null || aberta) return;
    const dx = e.clientX - x0; x0 = null;
    if (Math.abs(dx) > 60 && !travado) focar(foco + (dx < 0 ? 1 : -1));
  });
  document.addEventListener('keydown', e => {
    if (aberta || e.metaKey || e.ctrlKey || e.altKey) return;
    if (/^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName)) return;
    if (e.key === '/') { e.preventDefault(); abrir(); return; }
    if (e.key === 'ArrowRight') { e.preventDefault(); if (!travado) focar(foco + 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); if (!travado) focar(foco - 1); }
    else if (e.key === 'Enter') {
      const li = $('.lista li:not(.feita)', cartoes[foco]);
      if (li) cartoes[foco].dataset.modulo === 'habitos' ? alternarHabito(li.dataset.id, li) : alternarTarefa(li.dataset.id, li);
      else if (cartoes[foco].dataset.modulo === 'agua') beber(250, $('.botao-mais', cartoes[foco]));
    } else if (/^[1-5]$/.test(e.key)) focar(+e.key - 1);
  });

  /* ---------- relógio e abertura ---------- */
  $('#dataCurta').textContent = `${D.data.diaSemana === 0 || D.data.diaSemana === 6 ? 'fim de semana' : 'dia útil'} · ${D.data.dia} ${D.MESES[D.data.mes].slice(0, 3)}`;
  const tique = () => { $('#hora').textContent = N.hhmm() + ':' + String(new Date().getSeconds()).padStart(2, '0'); };
  tique(); setInterval(tique, 1000);

  pintar();
  document.body.style.setProperty('--cor', CORES.inicio);
  cartoes.forEach((c, i) => {
    const d = i - foco;
    c.style.transform = `translate(calc(-50% + ${d * 40}px), calc(-50% + ${70 + Math.abs(d) * 30}px)) scale(.86) rotateY(0deg)`;
    c.style.filter = 'blur(14px) brightness(.5)';
    c.style.opacity = 0;
  });
  requestAnimationFrame(() => requestAnimationFrame(() => {
    document.documentElement.classList.add('pronto');
    focar(0, true);
  }));
  addEventListener('resize', () => dispor());
  $('#repetir').addEventListener('click', () => location.reload());
})();
