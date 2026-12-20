window.Estrela = (() => {
  'use strict';
  const REDUZ = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const NS = 'http://www.w3.org/2000/svg';
  const BRACOS = [
    { dir: [0, -1], L: .80 },
    { dir: [1, 0], L: .70 },
    { dir: [0, 1], L: 1.0 },
    { dir: [-1, 0], L: .70 }
  ];
  const INTERNO = .16, LARGURA = .19, ONDE = .26, ALTURA = .2;
  const VIEWBOX = '-1.1 -1.0 2.2 2.2';

  function geometria() {
    const faces = [];
    BRACOS.forEach((b, k) => {
      const [dx, dy] = b.dir;
      const T = [dx * b.L, dy * b.L, 0];
      [-1, 1].forEach(lado => {
        const px = -dy * lado, py = dx * lado;
        const r = INTERNO / Math.SQRT2;
        const I = [(dx + px) * r, (dy + py) * r, 0];
        const Q = [dx * b.L * ONDE + px * LARGURA, dy * b.L * ONDE + py * LARGURA, 0];
        [1, -1].forEach(frente => faces.push({ braco: k, lado, frente, C: [0, 0, ALTURA * frente], I, Q, T }));
      });
    });
    return faces;
  }
  const FACES = geometria();

  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const pont = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const norm = a => { const m = Math.hypot(...a) || 1; return [a[0] / m, a[1] / m, a[2] / m]; };
  const esc = (a, s) => [a[0] * s, a[1] * s, a[2] * s];

  function rotacao(ry, rx, rz) {
    const cy = Math.cos(ry), sy = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx), cz = Math.cos(rz), sz = Math.sin(rz);
    return v => {
      let [x, y, z] = v;
      [x, z] = [x * cy + z * sy, -x * sy + z * cy];
      [y, z] = [y * cx - z * sx, y * sx + z * cx];
      [x, y] = [x * cz - y * sz, x * sz + y * cz];
      return [x, y, z];
    };
  }

  function normal(f) {
    let n = norm(cruz(sub(f.I, f.C), sub(f.T, f.C)));
    if (n[2] * f.frente < 0) n = esc(n, -1);
    return n;
  }

  function sombra(n, L, brilho = 1) {
    const V = [0, 0, 1];
    const H = norm([L[0] + V[0], L[1] + V[1], L[2] + V[2]]);
    const dif = Math.max(0, pont(n, L));
    const esp = Math.pow(Math.max(0, pont(n, H)), 18);
    const amb = .5 - .5 * n[1];
    const borda = Math.pow(1 - Math.abs(n[2]), 2);
    return { v: Math.min(1, .02 + .06 * amb + .62 * dif * dif + 1.1 * esp * brilho + .25 * borda * amb), esp };
  }

  const TEMAS = {
    escuro: { de: [18, 18, 18], ate: [246, 245, 240] },
    claro: { de: [30, 30, 29], ate: [252, 251, 247] }
  };
  const cor = (tema, v) => {
    const { de, ate } = TEMAS[tema] || TEMAS.escuro;
    const c = de.map((d, i) => Math.round(d + (ate[i] - d) * Math.max(0, Math.min(1, v))));
    return `rgb(${c})`;
  };
  const f3 = n => n.toFixed(4);
  const caminhoFace = (C, I, Q, T) => `M${f3(C[0])} ${f3(C[1])}L${f3(I[0])} ${f3(I[1])}Q${f3(Q[0])} ${f3(Q[1])} ${f3(T[0])} ${f3(T[1])}Z`;

  function silhueta() {
    let d = '';
    BRACOS.forEach((b, k) => {
      const [dx, dy] = b.dir, r = INTERNO / Math.SQRT2;
      const pE = [dy, -dx], pD = [-dy, dx];
      const IE = [(dx + pE[0]) * r, (dy + pE[1]) * r], QE = [dx * b.L * ONDE + pE[0] * LARGURA, dy * b.L * ONDE + pE[1] * LARGURA];
      const QD = [dx * b.L * ONDE + pD[0] * LARGURA, dy * b.L * ONDE + pD[1] * LARGURA];
      const T = [dx * b.L, dy * b.L];
      d += `${k ? 'L' : 'M'}${f3(IE[0])} ${f3(IE[1])}Q${f3(QE[0])} ${f3(QE[1])} ${f3(T[0])} ${f3(T[1])}Q${f3(QD[0])} ${f3(QD[1])} `;
      d += `${f3((dx + pD[0]) * r)} ${f3((dy + pD[1]) * r)}`;
    });
    return d + 'Z';
  }

  function plana({ claro = '#f2f1ec', escuro = '#8d8c86', fundo = null, raio = .42, sinal = null } = {}) {
    const faces = FACES.filter(f => f.frente === 1).map(f => {
      const luz = (f.braco + (f.lado > 0 ? 1 : 0)) % 2 === 0;
      return `<path d="${caminhoFace(f.C, f.I, f.Q, f.T)}" fill="${luz ? claro : escuro}" stroke="${luz ? claro : escuro}" stroke-width=".004" stroke-linejoin="round"/>`;
    }).join('');
    const bg = fundo ? `<rect x="-1.1" y="-1" width="2.2" height="2.2" rx="${raio}" fill="${fundo}"/>` : '';
    const ponto = sinal ? `<circle cx="0" cy="0" r=".045" fill="${sinal}"/>` : '';
    return `<svg xmlns="${NS}" viewBox="${VIEWBOX}">${bg}<g transform="translate(0 -.1) scale(.86)">${faces}${ponto}</g></svg>`;
  }

  function favicon() {
    let link = document.querySelector('link[rel="icon"]');
    if (!link) { link = document.createElement('link'); link.rel = 'icon'; document.head.append(link); }
    link.href = 'data:image/svg+xml,' + encodeURIComponent(plana({ fundo: '#0e0e0e', claro: '#f2f1ec', escuro: '#6f6e69' }));
  }

  function criar(raiz, { tema = 'escuro', ponteiro = false, entrada = true, giraSempre = false, balanco = true, aoGirar, ganho = 1 } = {}) {
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', VIEWBOX);
    svg.setAttribute('class', 'estrela-svg');
    svg.setAttribute('aria-hidden', 'true');
    const uid = 'e' + Math.random().toString(36).slice(2, 8);
    const defs = document.createElementNS(NS, 'defs');
    const grupo = document.createElementNS(NS, 'g');
    grupo.setAttribute('transform', 'translate(0 -.1)');
    const fatias = FACES.map((f, i) => {
      const gr = document.createElementNS(NS, 'linearGradient');
      gr.id = `${uid}g${i}`;
      gr.setAttribute('gradientUnits', 'userSpaceOnUse');
      gr.innerHTML = '<stop offset="0"/><stop offset=".55"/><stop offset="1"/>';
      defs.append(gr);
      const p = document.createElementNS(NS, 'path');
      p.setAttribute('fill', `url(#${gr.id})`);
      p.setAttribute('stroke-width', '.006');
      p.setAttribute('stroke-linejoin', 'round');
      return { f, gr, stops: [...gr.children], p, n0: normal(f) };
    });
    const faisca = document.createElementNS(NS, 'g');
    faisca.innerHTML = `<g class="faisca-in"><circle r=".09" fill="rgba(255,90,31,.35)" filter="url(#${uid}b)"/><path d="M0 -.22Q.012 -.012 .22 0Q.012 .012 0 .22Q-.012 .012 -.22 0Q-.012 -.012 0 -.22Z" fill="#fff"/></g>`;
    defs.insertAdjacentHTML('beforeend', `<filter id="${uid}b" x="-2" y="-2" width="5" height="5"><feGaussianBlur stdDeviation=".05"/></filter>`);
    svg.append(defs, grupo, faisca);
    raiz.append(svg);
    const inFaisca = faisca.firstChild;
    inFaisca.style.cssText = 'transform-box: fill-box; transform-origin: center; opacity: 0';

    const est = { ry: 0, vy: 0, rx: 0, vx: 0, alvoY: 0, giros: 0, alvoX: 0, ptr: null, t0: performance.now(), entrada: entrada && !REDUZ ? performance.now() : -1e9, esfria: 0, vivo: true, visivel: true };
    const molas = (dt) => {
      const k = 70, c = 11;
      est.vy += ((est.alvoY - est.ry) * k - est.vy * c) * dt;
      est.ry += est.vy * dt;
      est.vx += ((est.alvoX - est.rx) * k - est.vx * c) * dt;
      est.rx += est.vx * dt;
    };
    const voltaBack = t => { const c1 = 1.7, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };

    function brilhar(k = Math.floor(Math.random() * 4), forca = 1) {
      if (REDUZ) return;
      const b = BRACOS[k];
      const p = est.ultimo?.[k] || [b.dir[0] * b.L * .55, b.dir[1] * b.L * .55];
      faisca.setAttribute('transform', `translate(${f3(p[0])} ${f3(p[1] - .1)})`);
      inFaisca.animate([
        { transform: 'scale(0) rotate(-45deg)', opacity: 0 },
        { transform: `scale(${forca}) rotate(0deg)`, opacity: 1, offset: .35 },
        { transform: 'scale(0) rotate(45deg)', opacity: 0 }
      ], { duration: 900, easing: 'cubic-bezier(.2,.7,.3,1)' });
    }

    function quadro(agora) {
      if (!est.vivo) return;
      const dt = Math.min(.05, (agora - (est.ant || agora)) / 1000);
      est.ant = agora;
      const t = (agora - est.t0) / 1000;
      const ent = (agora - est.entrada) / 1000;
      const ocioso = REDUZ ? 0 : Math.sin(t * .55) * .42 + Math.sin(t * 1.7) * .06;
      const base = est.ptr ? est.ptr[0] * .75 : ocioso;
      est.alvoY = base + est.giros * Math.PI * 2 + (giraSempre ? t * 2.4 : 0);
      est.alvoX = est.ptr ? -est.ptr[1] * .5 : (REDUZ ? 0 : Math.sin(t * .4) * .12);
      molas(dt);
      if (giraSempre) { est.ry = est.alvoY; est.vy = 0; }
      const rz = balanco && !REDUZ ? Math.sin(t * 1.25) * .035 : 0;
      const entradaRot = ent < 1.4 ? (1 - Math.min(1, ent / 1.2)) * -Math.PI * 1.5 : 0;
      const rot = rotacao(est.ry + entradaRot, est.rx, rz);
      const az = -2.15 + (REDUZ ? 0 : Math.sin(t * .23) * .35);
      const L = norm([Math.cos(az) * .7, Math.sin(az) * .7, .72]);
      const vis = [];
      const pontas = [];
      let maxEsp = 0, maxK = 0;
      fatias.forEach(s => {
        const { f } = s;
        const atrasoK = [0, .09, .18, .27][f.braco];
        const e = ent < 1.4 ? voltaBack(Math.max(0, Math.min(1, (ent - .1 - atrasoK) / .65))) : 1;
        const se = Math.max(0, e);
        const C = rot([f.C[0], f.C[1], f.C[2] * Math.min(1, se)]);
        const I = rot(esc(f.I, Math.min(1, se) ** .5));
        const Q = rot(esc(f.Q, se));
        const T = rot(esc(f.T, se));
        const n = rot(s.n0);
        pontas[f.braco] = [T[0], T[1]];
        if (n[2] <= 0.001 || se <= 0) { s.p.style.display = 'none'; return; }
        s.p.style.display = '';
        const sv = sombra(n, L), esp = sv.esp, v = Math.min(1, sv.v * ganho + (ganho - 1) * .08);
        if (esp > maxEsp) { maxEsp = esp; maxK = f.braco; }
        s.p.setAttribute('d', caminhoFace(C, I, Q, T));
        s.gr.setAttribute('x1', f3(C[0])); s.gr.setAttribute('y1', f3(C[1]));
        s.gr.setAttribute('x2', f3(T[0])); s.gr.setAttribute('y2', f3(T[1]));
        s.stops[0].setAttribute('stop-color', cor(tema, v + .16));
        s.stops[1].setAttribute('stop-color', cor(tema, v));
        s.stops[2].setAttribute('stop-color', cor(tema, v * .55 - .02));
        s.p.setAttribute('stroke', cor(tema, v * .85));
        vis.push({ s, z: (C[2] + I[2] + T[2]) / 3 });
      });
      est.ultimo = pontas.map(p => [p[0] * .62, p[1] * .62]);
      vis.sort((a, b) => a.z - b.z).forEach(({ s }) => grupo.append(s.p));
      if (maxEsp > .82 && agora > est.esfria && ent > 1.4) { est.esfria = agora + 2600; brilhar(maxK, .8); }
      if (ent > .95 && ent < .97 + dt && !est.brilhouEntrada) { est.brilhouEntrada = true; brilhar(2, 1.2); }
      if (est.visivel) requestAnimationFrame(quadro); else est.ant = 0;
    }

    const io = new IntersectionObserver(([e]) => {
      const era = est.visivel;
      est.visivel = e.isIntersecting;
      if (!era && est.visivel && est.vivo) requestAnimationFrame(quadro);
    });
    io.observe(raiz);
    requestAnimationFrame(quadro);

    let onMove;
    if (ponteiro) {
      onMove = e => {
        const r = raiz.getBoundingClientRect();
        const nx = (e.clientX - (r.left + r.width / 2)) / (innerWidth / 2);
        const ny = (e.clientY - (r.top + r.height / 2)) / (innerHeight / 2);
        est.ptr = [Math.max(-1, Math.min(1, nx)), Math.max(-1, Math.min(1, ny))];
      };
      addEventListener('pointermove', onMove);
      document.addEventListener('pointerleave', () => { est.ptr = null; });
    }

    function girar(voltas = 1) {
      est.giros += voltas;
      aoGirar?.();
      setTimeout(() => brilhar(2, 1.1), 520);
    }
    function entrar() { est.entrada = performance.now(); est.brilhouEntrada = false; }
    function destruir() { est.vivo = false; io.disconnect(); if (onMove) removeEventListener('pointermove', onMove); svg.remove(); }
    return { girar, entrar, brilhar, destruir, estado: est };
  }

  function matriz(canvas, { colunas = 23, cor: tinta = '255,255,255', entrada = true, ponto = .38 } = {}) {
    const g = canvas.getContext('2d');
    const dpr = devicePixelRatio || 1;
    const r = canvas.getBoundingClientRect();
    canvas.width = r.width * dpr; canvas.height = r.height * dpr;
    const W = canvas.width, H = canvas.height;
    const passo = W / colunas, linhas = Math.floor(H / passo);
    const escala = W / 2.2;
    const L = norm([-.45, -.6, .66]);
    const caminhos = FACES.filter(f => f.frente === 1).map(f => {
      const p = new Path2D(caminhoFace(f.C, f.I, f.Q, f.T));
      return { p, v: sombra(normal(f), L).v };
    });
    const pontos = [];
    g.setTransform(1, 0, 0, 1, 0, 0);
    for (let j = 0; j < linhas; j++) for (let i = 0; i < colunas; i++) {
      const x = (i + .5) * passo, y = (j + .5) * passo;
      const ux = x / escala - 1.1, uy = y / escala - 1.0 + .1;
      const hit = caminhos.find(c => g.isPointInPath(c.p, ux, uy));
      if (hit) pontos.push({ x, y, v: hit.v, d: Math.random() * .8 + Math.hypot(ux, uy) * .5 });
    }
    const t0 = performance.now();
    let vivo = true;
    function quadro(agora) {
      if (!vivo) return;
      const t = (agora - t0) / 1000;
      g.clearRect(0, 0, W, H);
      pontos.forEach(p => {
        const a = entrada && !REDUZ ? Math.max(0, Math.min(1, (t - p.d) / .25)) : 1;
        const pisca = a < 1 && Math.random() < .3 ? .2 : 1;
        const onda = REDUZ ? 0 : Math.max(0, Math.sin(t * 2.2 - p.x / W * 5 - p.y / H * 3)) ** 8 * .5;
        g.fillStyle = `rgba(${tinta},${(.32 + .68 * Math.min(1, p.v * 1.3 + onda)) * a * pisca})`;
        g.beginPath();
        g.arc(p.x, p.y, passo * ponto, 0, Math.PI * 2);
        g.fill();
      });
      requestAnimationFrame(quadro);
    }
    requestAnimationFrame(quadro);
    return () => { vivo = false; };
  }

  return { criar, plana, silhueta, favicon, matriz, BRACOS, VIEWBOX };
})();
