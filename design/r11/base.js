window.R11 = (() => {
  'use strict';
  const REDUZ = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const espera = ms => new Promise(r => setTimeout(r, ms));
  const ease = t => 1 - Math.pow(1 - t, 4);

  const FILTROS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true">
    <filter id="refracao" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency=".006 .009" numOctaves="2" seed="7" result="ruido"/>
      <feGaussianBlur in="ruido" stdDeviation="3" result="liso"/>
      <feDisplacementMap in="SourceGraphic" in2="liso" scale="46" xChannelSelector="R" yChannelSelector="G"/>
    </filter>
  </svg>`;
  document.body.insertAdjacentHTML('afterbegin', FILTROS);
  window.Estrela?.favicon();

  function rola(raiz = document) {
    $$('[data-rola]', raiz).forEach(el => {
      if (el.dataset.rolou) return;
      el.dataset.rolou = '1';
      const texto = el.textContent;
      el.textContent = '';
      const caixa = document.createElement('span');
      caixa.className = 'rola';
      [...texto].forEach((c, i) => {
        const letra = document.createElement('i');
        const v = c === ' ' ? '\u00a0' : c;
        letra.textContent = v;
        letra.dataset.t = v;
        letra.style.setProperty('--d', i);
        caixa.append(letra);
      });
      el.append(caixa);
    });
  }

  const GLIFOS = '▓▒░/\\<>_#01=+*';
  function decifra(el, final = el.textContent, dur = 520) {
    if (REDUZ) { el.textContent = final; return; }
    const inicio = performance.now();
    const passo = agora => {
      const p = Math.min(1, (agora - inicio) / dur);
      const fixos = Math.floor(final.length * ease(p));
      let s = final.slice(0, fixos);
      for (let i = fixos; i < final.length; i++) s += final[i] === ' ' ? ' ' : GLIFOS[Math.random() * GLIFOS.length | 0];
      el.textContent = s;
      if (p < 1) requestAnimationFrame(passo);
    };
    requestAnimationFrame(passo);
  }

  const animacoes = new WeakMap();
  function conta(el, ate, { de, dur = 900, fmt = v => Math.round(v) } = {}) {
    const anterior = animacoes.get(el);
    const inicioV = de ?? anterior?.atual ?? ate;
    const estado = { atual: inicioV };
    animacoes.set(el, estado);
    if (REDUZ || inicioV === ate) { estado.atual = ate; el.textContent = fmt(ate); return; }
    const t0 = performance.now();
    const passo = agora => {
      if (animacoes.get(el) !== estado) return;
      const p = Math.min(1, (agora - t0) / dur);
      estado.atual = inicioV + (ate - inicioV) * ease(p);
      el.textContent = fmt(estado.atual);
      if (p < 1) requestAnimationFrame(passo);
    };
    requestAnimationFrame(passo);
  }

  function revela(raiz) {
    $$('[data-entra]', raiz).forEach((el, i) => { if (!el.style.getPropertyValue('--d')) el.style.setProperty('--d', i); });
    raiz.classList.remove('entrou');
    void raiz.offsetWidth;
    raiz.classList.add('entrou');
    $$('[data-decifra]', raiz).forEach((el, i) => {
      el.dataset.final ??= el.textContent;
      setTimeout(() => decifra(el, el.dataset.final, 600), 200 + i * 45);
    });
  }

  function estatica(canvas, { escala = 3, alfa = 1 } = {}) {
    const ctx = canvas.getContext('2d');
    let img, buf, vivo = true;
    const ajustar = () => {
      canvas.width = Math.ceil(canvas.clientWidth / escala);
      canvas.height = Math.ceil(canvas.clientHeight / escala);
      img = ctx.createImageData(canvas.width, canvas.height);
      buf = new Uint32Array(img.data.buffer);
    };
    ajustar();
    addEventListener('resize', ajustar);
    let quadro = 0;
    const passo = () => {
      if (!vivo) return;
      if (++quadro % 2 === 0) {
        for (let i = 0; i < buf.length; i++) {
          const v = Math.random() * 255 * alfa | 0;
          buf[i] = 0xff000000 | (v << 16) | (v << 8) | v;
        }
        const faixa = (performance.now() / 6) % canvas.height | 0;
        for (let x = 0; x < canvas.width; x++) for (let y = faixa; y < Math.min(canvas.height, faixa + 3); y++) buf[y * canvas.width + x] = 0xffeeeeee;
        ctx.putImageData(img, 0, 0);
      }
      requestAnimationFrame(passo);
    };
    requestAnimationFrame(passo);
    return () => { vivo = false; };
  }

  async function abertura({ linhas, aoTerminar, rapida = false }) {
    let boot = $('#boot');
    if (!boot) {
      boot = document.createElement('div');
      boot.id = 'boot';
      document.body.append(boot);
    }
    boot.className = 'boot';
    boot.innerHTML = `<div class="tela-boot"><canvas></canvas>
      <div class="boot-marca"><canvas class="boot-estrela"></canvas><strong>ANOTA</strong><em>sintonizando o canal do dia</em></div>
      <pre class="boot-log"></pre><span class="boot-pct">000%</span><div class="boot-barra"><i></i></div></div>`;
    const parar = estatica($('canvas', boot), { escala: 3, alfa: .55 });
    const log = $('.boot-log', boot), barra = $('.boot-barra i', boot), pct = $('.boot-pct', boot);
    const marca = $('.boot-marca strong', boot);
    const pararMatriz = window.Estrela ? Estrela.matriz($('.boot-estrela', boot), { colunas: 25 }) : () => {};
    decifra(marca, 'ANOTA', 900);
    const total = linhas.length;
    const atraso = rapida || REDUZ ? 0 : 170;
    for (let i = 0; i < total; i++) {
      log.innerHTML += linhas[i] + '\n';
      const v = Math.round((i + 1) / total * 100);
      barra.style.width = v + '%';
      pct.textContent = String(v).padStart(3, '0') + '%';
      await espera(atraso + Math.random() * atraso * .6);
    }
    await espera(rapida || REDUZ ? 0 : 260);
    boot.classList.add('desliga');
    setTimeout(() => aoTerminar?.(), REDUZ ? 0 : 600);
    setTimeout(() => { parar(); pararMatriz(); boot.remove(); }, 1700);
  }

  function ponteiroVidro() {
    addEventListener('pointermove', e => {
      const alvo = e.target.closest?.('.vidro');
      if (!alvo) return;
      const r = alvo.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width * 100, y = (e.clientY - r.top) / r.height * 100;
      alvo.style.setProperty('--mx', x + '%');
      alvo.style.setProperty('--my', y + '%');
      alvo.style.setProperty('--ang', `${Math.round(Math.atan2(y - 50, x - 50) * 180 / Math.PI + 225)}deg`);
    }, { passive: true });
  }

  function magnetico(raiz = document) {
    $$('[data-ima]', raiz).forEach(el => {
      const forca = +el.dataset.ima || .3;
      el.addEventListener('pointermove', e => {
        const r = el.getBoundingClientRect();
        const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
        el.style.translate = `${dx * forca}px ${dy * forca}px`;
      });
      el.addEventListener('pointerleave', () => { el.style.translate = ''; });
      el.style.transition = (el.style.transition ? el.style.transition + ', ' : '') + 'translate .5s cubic-bezier(.34,1.56,.64,1)';
    });
  }

  let avisoTimer;
  function aviso(texto, { acao, aoAgir, tom = '' } = {}) {
    let el = $('#aviso');
    if (!el) { el = document.createElement('div'); el.id = 'aviso'; el.className = 'aviso console'; document.body.append(el); }
    el.dataset.tom = tom;
    el.innerHTML = `<i class="aviso-ponto"></i><span>${esc(texto)}</span>${acao ? `<button>${esc(acao)}</button>` : ''}`;
    if (acao) el.querySelector('button').onclick = () => { aoAgir?.(); el.classList.remove('visivel'); };
    el.classList.remove('visivel');
    void el.offsetWidth;
    el.classList.add('visivel');
    clearTimeout(avisoTimer);
    avisoTimer = setTimeout(() => el.classList.remove('visivel'), 4200);
  }

  return { REDUZ, $, $$, esc, espera, ease, rola, decifra, conta, revela, estatica, abertura, ponteiroVidro, magnetico, aviso };
})();
