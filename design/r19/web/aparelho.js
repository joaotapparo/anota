window.R19 = (() => {
  'use strict';
  const { $, $$, REDUZ } = window.R11;
  const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  const visivel = el => el && el.offsetParent !== null;

  let ctxSom = null, ligado = false;
  function som(tipo = 'tecla') {
    if (!ligado || !ctxSom) return;
    const t = ctxSom.currentTime, g = ctxSom.createGain(), n = ctxSom.createBufferSource(), f = ctxSom.createBiquadFilter();
    const [dur, freq, vol] = { tecla: [.035, 2100, .22], palheta: [.018, 3600, .07], chave: [.06, 950, .3], canal: [.28, 1500, .1], papel: [.4, 5200, .06] }[tipo];
    const b = ctxSom.createBuffer(1, ctxSom.sampleRate * dur, ctxSom.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (tipo === 'papel' ? (i % 900 < 420 ? 1 : .1) : 1 - i / d.length);
    n.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    n.connect(f).connect(g).connect(ctxSom.destination); n.start();
  }
  function alternarSom() { ctxSom ??= new AudioContext(); ligado = !ligado; ctxSom.resume(); som('chave'); return ligado; }

  const meia = c => `<b>${c === ' ' ? '&nbsp;' : c}</b>`;
  function palheta(cel, c) {
    const de = cel.dataset.c;
    if (de === c) return;
    cel.dataset.c = c;
    if (REDUZ || de === undefined) { cel.innerHTML = `<i class="ct">${meia(c)}</i><i class="cb">${meia(c)}</i>`; return; }
    const passos = [];
    if (/\d/.test(de) && /\d/.test(c)) { let n = +de; do { n = (n + 1) % 10; passos.push(String(n)); } while (n !== +c && passos.length < 10); if (passos.length > 4) passos.splice(0, passos.length - 4); } else passos.push(c);
    const vez = cel.vez = (cel.vez ?? 0) + 1;
    let ant = de;
    const virar = () => {
      if (cel.vez !== vez || !passos.length) return;
      const p = passos.shift(), dur = passos.length ? 90 : 230;
      cel.innerHTML = `<i class="ct">${meia(p)}</i><i class="cb">${meia(ant)}</i><i class="ct vira">${meia(ant)}</i><i class="cb vira">${meia(p)}</i>`;
      const [, , a, b] = cel.children;
      a.animate([{ transform: 'rotateX(0)' }, { transform: 'rotateX(-90deg)' }], { duration: dur / 2, easing: 'ease-in', fill: 'forwards' });
      b.animate([{ transform: 'rotateX(90deg)' }, { transform: 'rotateX(0)' }], { duration: dur / 2, delay: dur / 2, easing: 'cubic-bezier(.34,1.56,.64,1)', fill: 'both' });
      ant = p; som('palheta');
      setTimeout(() => { if (cel.vez !== vez) return; if (passos.length) virar(); else cel.innerHTML = `<i class="ct">${meia(p)}</i><i class="cb">${meia(p)}</i>`; }, dur + 10);
    };
    virar();
  }
  function flap(el, texto) {
    if (el.getAttribute('aria-label') === texto) return;
    el.classList.add('flap'); el.setAttribute('role', 'img'); el.setAttribute('aria-label', texto);
    const cs = [...texto];
    if (el.children.length !== cs.length) el.innerHTML = cs.map(() => '<span class="fl"></span>').join('');
    cs.forEach((c, i) => { el.children[i].classList.toggle('sep', c === ':'); setTimeout(() => palheta(el.children[i], c), i * 40); });
  }

  const COLUNA = `<i>${Array.from({ length: 10 }, (_, n) => `<b>${n}</b>`).join('')}</i>`;
  function odometro(el, texto, entrada) {
    if (el.getAttribute('aria-label') === texto && !entrada) return;
    el.classList.add('odo'); el.setAttribute('role', 'img'); el.setAttribute('aria-label', texto);
    const forma = texto.replace(/\d/g, '0');
    if (el.dataset.forma !== forma || entrada) { el.dataset.forma = forma; el.innerHTML = [...texto].map(c => /\d/.test(c) ? `<span class="roda">${COLUNA}</span>` : `<span class="fixo">${c}</span>`).join(''); void el.offsetWidth; }
    const rodas = [...texto];
    requestAnimationFrame(() => rodas.forEach((c, i) => { const col = el.children[i]?.querySelector('i'); if (col) { col.style.transitionDelay = `${(rodas.length - i) * 45}ms`; col.style.transform = `translateY(${-c * 10}%)`; } }));
  }

  const onda = { frac: 0, alvo: 0, pulsos: [] };
  function ligarOnda(cv) {
    const ctx = cv.getContext('2d'); let W = 0, H = 0, t0 = performance.now();
    const medir = () => { const d = Math.min(2, devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * d; cv.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0); };
    new ResizeObserver(medir).observe(cv);
    const quadro = agora => {
      requestAnimationFrame(quadro);
      if (!visivel(cv) || !W) { t0 = agora; return; }
      const dt = Math.min(.05, (agora - t0) / 1000), s = REDUZ ? 0 : agora / 1000; t0 = agora;
      onda.frac += (onda.alvo - onda.frac) * Math.min(1, dt * 3.5);
      onda.pulsos = onda.pulsos.filter(p => (p.x += dt * .75) < 1.3);
      ctx.clearRect(0, 0, W, H);
      const m = 16, L = W - m * 2, meio = H / 2;
      const y = x => { let a = H * .25; for (const p of onda.pulsos) a += H * .2 * Math.exp(-(((x / L - p.x) / .05) ** 2)); return meio + Math.sin(x / L * Math.PI * 2 * 18 - s * 1.6) * Math.min(a, H * .43); };
      const corte = onda.frac * L;
      const traco = (de, ate) => { ctx.beginPath(); for (let x = de; x <= ate; x += 1) x === de ? ctx.moveTo(m + x, y(x)) : ctx.lineTo(m + x, y(x)); ctx.stroke(); };
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(242,241,236,.36)'; ctx.lineWidth = 1.4; ctx.setLineDash([.5, 4.5]); traco(corte, L); ctx.setLineDash([]);
      ctx.shadowColor = 'rgba(255,255,255,.8)'; ctx.shadowBlur = 9; ctx.strokeStyle = '#f6f5f0'; ctx.lineWidth = 2; if (corte > 1) traco(0, corte);
      const cor = css('--sinal'); ctx.fillStyle = cor; ctx.shadowColor = cor; ctx.shadowBlur = 20; ctx.beginPath(); ctx.arc(m + corte, y(corte), 7, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
    };
    requestAnimationFrame(quadro);
  }

  const deck = { resta: 0, alvo: 0, vel: 0, ang: 0 };
  function ligarFita(svg) {
    const roda = x => `<g class="carretel" data-x="${x}"><circle class="rolo" cx="${x}" cy="88" r="40"/><circle class="aro" cx="${x}" cy="88" r="19"/><g class="gira">${[0, 60, 120, 180, 240, 300].map(a => `<rect x="${x - 2.5}" y="71" width="5" height="8" rx="1" transform="rotate(${a} ${x} 88)"/>`).join('')}<circle class="furo" cx="${x}" cy="88" r="7"/></g></g>`;
    svg.innerHTML = `<defs><clipPath id="janelaFita"><rect x="66" y="58" width="218" height="60" rx="9"/></clipPath></defs>
      <rect class="casco" x="1" y="1" width="348" height="196" rx="16"/><rect class="rotulo" x="20" y="16" width="310" height="124" rx="7"/><rect class="tarja" x="20" y="124" width="310" height="7"/><rect class="tarja azul" x="20" y="133" width="310" height="3"/>
      <text class="f-tit" id="fitaTit" x="32" y="40"></text><text class="f-lado" x="318" y="41" text-anchor="end">A</text>
      <rect class="janela" x="66" y="58" width="218" height="60" rx="9"/><g clip-path="url(#janelaFita)">${roda(118)}${roda(232)}<path class="reflexo" d="M96 58h34l-30 60H66z"/></g>
      <path class="base" d="M70 197l12-42h186l12 42z"/><circle class="furo" cx="104" cy="179" r="6"/><circle class="furo" cx="246" cy="179" r="6"/><path class="faixaFita" d="M118 181H232"/>
      ${[[14, 11], [336, 11], [14, 187], [336, 187]].map(([x, y]) => `<g transform="translate(${x} ${y})"><circle class="paraf" r="4.2"/><path class="fenda" d="M-2.6-1.4 2.6 1.4"/></g>`).join('')}`;
    const [a, b] = $$('.carretel', svg); let t0 = performance.now();
    const quadro = agora => {
      requestAnimationFrame(quadro);
      const dt = Math.min(.05, (agora - t0) / 1000); t0 = agora;
      if (!visivel(svg.parentElement)) return;
      const antes = deck.resta; deck.resta += (deck.alvo - deck.resta) * Math.min(1, dt * 2.2);
      deck.vel += ((deck.resta - antes) / Math.max(dt, .001) * 2600 - deck.vel) * .2;
      if (!REDUZ) deck.ang += (-16 + deck.vel) * dt;
      [[a, deck.resta], [b, 1 - deck.resta]].forEach(([g, f]) => { $('.rolo', g).setAttribute('r', 20 + f * 34); $('.gira', g).setAttribute('transform', `rotate(${deck.ang} ${g.dataset.x} 88)`); });
    };
    requestAnimationFrame(quadro);
  }

  function ponteiro(svg, frac, entrada) {
    let p = $('.ponteiro', svg);
    if (!p) { svg.insertAdjacentHTML('beforeend', '<g class="ponteiro"><path d="M150 84V30"/><circle cx="150" cy="160" r="8"/></g>'); p = $('.ponteiro', svg); }
    const g = `rotate(${-90 + Math.max(0, Math.min(1.04, frac)) * 180}deg)`;
    if (entrada) { p.style.transition = 'none'; p.style.transform = 'rotate(-94deg)'; void svg.getBoundingClientRect(); p.style.transition = ''; }
    p.style.transform = g;
  }

  let trocando = 0;
  function canal(n, nome, trocar) {
    if (REDUZ) { trocar(); return; }
    const vez = ++trocando;
    $('#canal')?.remove();
    const el = document.createElement('div'); el.id = 'canal'; el.innerHTML = '<canvas></canvas>';
    document.body.append(el); som('canal');
    const parar = window.R11.estatica($('canvas', el), { escala: 4, alfa: .5 });
    const palco = $('#palco'); palco.classList.remove('liga'); palco.classList.add('desliga19');
    setTimeout(() => { if (vez !== trocando) { parar(); return; } trocar(); palco.classList.remove('desliga19'); void palco.offsetWidth; palco.classList.add('liga'); el.classList.add('some'); }, 190);
    setTimeout(() => { parar(); el.remove(); if (vez === trocando) palco.classList.remove('liga'); }, 900);
    const o = $('#osd'); o.textContent = `CANAL ${String(n).padStart(2, '0')}  ${nome}`; o.classList.remove('ve'); void o.offsetWidth; o.classList.add('ve');
  }

  document.addEventListener('pointerdown', e => { const b = e.target.closest('button'); if (b) som(b.matches('.rec13-chave,[data-habito],[data-hab]') ? 'chave' : 'tecla'); });
  return { flap, odometro, onda, ligarOnda, deck, ligarFita, ponteiro, canal, som, alternarSom };
})();
