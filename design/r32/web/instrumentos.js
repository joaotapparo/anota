window.R20 = (() => {
  'use strict';
  const { $, $$, esc, REDUZ } = window.R11;
  const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  const visivel = el => el.offsetParent !== null;

  function tela(cv, desenhar) {
    const ctx = cv.getContext('2d');
    const m = { W: 0, H: 0 };
    const ajustar = () => { const d = Math.min(2, devicePixelRatio || 1); m.W = cv.clientWidth; m.H = cv.clientHeight; cv.width = m.W * d; cv.height = m.H * d; ctx.setTransform(d, 0, 0, d, 0, 0); };
    new ResizeObserver(ajustar).observe(cv);
    let t0 = performance.now();
    const passo = t => {
      requestAnimationFrame(passo);
      if (!visivel(cv) || !m.W) { t0 = t; return; }
      const dt = Math.min(.04, (t - t0) / 1000); t0 = t;
      ctx.clearRect(0, 0, m.W, m.H);
      desenhar(ctx, m.W, m.H, dt, REDUZ ? 0 : t / 1000);
    };
    requestAnimationFrame(passo);
    return m;
  }
  const mola = (o, dt, k = 40, a = 7) => { if (REDUZ) { o.v = o.alvo; return; } o.d += ((o.alvo - o.v) * k - o.d * a) * dt; o.v += o.d * dt; };
  const nova = alvo => ({ v: 0, d: 0, alvo });

  let TINTA, APOIO, APAGADO, FRACO, PAPEL;
  const lerCores = () => { TINTA = css('--peca'); APOIO = css('--tinta-2'); APAGADO = css('--apagado'); FRACO = css('--fraco'); PAPEL = css('--papel'); };
  lerCores(); addEventListener('tema', lerCores);
  const corDe = c => c.startsWith('--') ? css(c) : c;
  const linha = (ctx, x1, y1, x2, y2) => { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); };
  const ponto = (ctx, x, y, r, cor) => { ctx.beginPath(); ctx.arc(x, y, r, 0, 6.3); ctx.fillStyle = cor; ctx.fill(); };
  const mouseEm = el => { const m = { x: 0, y: 0, dentro: false }; el.addEventListener('pointermove', e => { const b = el.getBoundingClientRect(); m.x = e.clientX - b.left; m.y = e.clientY - b.top; m.dentro = true; }); el.addEventListener('pointerleave', () => { m.dentro = false; }); return m; };
  const area = (ctx, ps, cor) => { ctx.beginPath(); ps.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.fillStyle = cor; ctx.fill(); };
  const chamada = (ctx, x, y, xm, xf, yf) => { ctx.strokeStyle = TINTA; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(Math.max(x, xm), y); ctx.lineTo(xf, yf); ctx.stroke(); };
  function espalha(ps, min, de, ate) {
    ps.sort((a, b) => a.y - b.y).forEach((p, i) => { p.ry = Math.max(p.y, i ? ps[i - 1].ry + min : de); });
    for (let i = ps.length - 1, teto = ate; i >= 0; i--) { ps[i].ry = Math.min(ps[i].ry, teto); teto = ps[i].ry - min; }
    return ps;
  }
  function rotulos(el, ps) {
    const chave = ps.map(p => `${p.attr}|${p.rot}|${p.txt}|${p.cls}`).join('¦');
    if (el.dataset.chave !== chave) { el.dataset.chave = chave; el.innerHTML = ps.map(p => `<${p.attr ? 'button' : 'span'} class="rot20 ${p.cls ?? ''}" ${p.attr ?? ''} title="${esc(p.txt)}">${p.rot ? `<span class="mono">${esc(p.rot)}</span>` : ''}${p.txt ? `<b>${esc(p.txt)}</b>` : ''}</${p.attr ? 'button' : 'span'}>`).join(''); }
    ps.forEach((p, i) => { p.el = el.children[i]; });
  }
  const poeRot = p => { const t = `translateY(${p.ry.toFixed(1)}px) translateY(-50%)`; if (p.el && p.el.style.transform !== t) p.el.style.transform = t; };

  function adn(peca, { aoAnotar, soltando }) {
    const n = nova(0), mouse = mouseEm(peca), M = 20, cx = 102, A = 62; let ps = [], pulsos = [], giro = 0, vel = .5, alto = 1, alvoSolta = null, temAgora = true;
    const meiaHora = y => Math.round(Math.max(0, Math.min(1, (y - M) / (alto - M * 2))) * 32) / 32;
    const hora = f => { const m = Math.round(f * 960) + 360; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
    const pulsar = f => pulsos.push({ p: f, v: 1 }, { p: f, v: -1 });
    peca.addEventListener('click', e => { if (e.target.closest('button')) return; pulsar((mouse.y - M) / alto); aoAnotar(hora(meiaHora(mouse.y))); });
    tela($('canvas', peca), (ctx, W, H, dt, s) => {
      alto = H; mola(n, dt, 20, 8);
      vel += ((mouse.dentro || soltando() ? 1.4 : .5) - vel) * dt * 2; giro = REDUZ ? .6 : giro + dt * vel;
      pulsos = pulsos.filter(p => (p.p += p.v * dt * .9) < 1.2 && p.p > -.2);
      const L = H - M * 2, yDe = f => M + Math.max(0, Math.min(1, f)) * L, yn = temAgora ? yDe(n.v) : -40, T = Math.PI * 2 / Math.max(150, L / 3.2);
      const sinal = css('--sinal'), papel = css('--papel'), perto = alvoSolta ?? (mouse.dentro ? mouse.y : null);
      const em = y => {
        let a = A; pulsos.forEach(p => { a += 16 * Math.exp(-((((y - M) / L - p.p) / .035) ** 2)); }); if (perto != null) a += 9 * Math.exp(-(((y - perto) / 44) ** 2));
        const g = y * T - giro; return { a, c: Math.cos(g), z: Math.sin(g) };
      };
      const ocup = y => ps.some(p => !p.agora && y >= yDe(p.f) && y <= yDe(p.fim)), cor = y => ocup(y) || y >= yn ? TINTA : FRACO;
      const TOMBO = 5, MEIA = 7, passo = 3, lugar = (y, sg) => { const e = em(y); return { x: cx + e.c * e.a * sg, y: y + e.z * sg * TOMBO, z: e.z * sg, o: y }; };
      const fita = (sg, frente) => {
        ctx.lineCap = 'butt';
        for (let y = M, j = 0; y < H - M; y += passo, j++) {
          const p = lugar(y, sg), q = lugar(Math.min(H - M, y + passo), sg); if (frente ? p.z < 0 : p.z >= 0) continue;
          const viva = ocup(y) || y >= yn, cheia = frente && viva, c = viva ? TINTA : FRACO;
          area(ctx, [[p.x, p.y - MEIA], [q.x, q.y - MEIA - .6], [q.x, q.y + MEIA + .6], [p.x, p.y + MEIA]], cheia ? TINTA : papel);
          ctx.strokeStyle = c; ctx.lineWidth = frente ? 1.4 : 1; ctx.globalAlpha = frente ? 1 : .55; linha(ctx, p.x, p.y - MEIA, q.x, q.y - MEIA); linha(ctx, p.x, p.y + MEIA, q.x, q.y + MEIA);
          if (j % 2 === 0) { ctx.strokeStyle = cheia ? papel : c; ctx.lineWidth = 1; ctx.globalAlpha = cheia ? .55 : frente ? .75 : .4; linha(ctx, p.x, p.y - MEIA + 1, p.x, p.y + MEIA - 1); }
          ctx.globalAlpha = 1;
        }
      };
      const degrau = y => { const a = lugar(y, 1), b = lugar(y, -1); linha(ctx, a.x, a.y, b.x, b.y); };
      fita(1, false); fita(-1, false);
      ctx.strokeStyle = TINTA; ctx.lineWidth = 2.4; ps.filter(p => !p.agora).forEach(p => { for (let y = yDe(p.f); y <= yDe(p.fim); y += 1) degrau(y); });
      for (let y = M + 4; y <= H - M; y += 8) { const o = ocup(y); ctx.strokeStyle = o ? papel : cor(y); ctx.globalAlpha = o ? .6 : .8; ctx.lineWidth = o ? 1.2 : 1.5; degrau(y); }
      ctx.globalAlpha = 1; fita(1, true); fita(-1, true);
      const mira = perto == null ? null : meiaHora(perto);
      ctx.font = `11px ${css('--mono')}`; ctx.textBaseline = 'middle'; ctx.fillStyle = APOIO;
      for (let h = 6; h <= 22; h += 2) { const y = yDe((h - 6) / 16); if (mira == null || Math.abs(y - yDe(mira)) > 15) ctx.fillText(`${String(h).padStart(2, '0')}H`, 0, y); }
      ps.forEach(p => { p.y = p.agora ? yn : (yDe(p.f) + yDe(p.fim)) / 2; }); espalha(ps, 40, 18, H - 18);
      ps.forEach(p => { poeRot(p); if (p.agora) return; const e = em(p.y), x = cx + Math.abs(e.c) * e.a + 4; ctx.strokeStyle = TINTA; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, p.y); ctx.lineTo(Math.max(x, 176), p.y); ctx.lineTo(188, p.ry); ctx.stroke(); });
      if (mira != null) { const y = yDe(mira); ctx.setLineDash([2, 4]); ctx.strokeStyle = TINTA; ctx.lineWidth = 1; linha(ctx, 38, y, 180, y); ctx.setLineDash([]); ctx.fillStyle = TINTA; ctx.fillText(hora(mira), 0, y); }
      if (temAgora) { const ag = ps.find(p => p.agora); ctx.strokeStyle = sinal; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx - A - 8, yn); ctx.lineTo(178, yn); ctx.lineTo(188, ag ? ag.ry : yn); ctx.stroke(); ponto(ctx, cx + Math.cos(s * 1.1) * A * .9, yn, 8, sinal); }
    });
    return { por: (f, lista, entrada) => { temAgora = f != null; n.alvo = f ?? 0; if (entrada && !REDUZ) { n.v = 0; n.d = 0; } ps = [...lista, ...(temAgora ? [{ f, fim: f, agora: true, rot: 'agora', txt: '', cls: 'agora' }] : [])].sort((a, b) => a.f - b.f); rotulos($('.rots20', peca), ps); }, pulso: () => pulsar(n.v), valor: () => n.v, horaEm: cy => hora(meiaHora(cy - peca.getBoundingClientRect().top)), mira: cy => { alvoSolta = cy == null ? null : cy - peca.getBoundingClientRect().top; } };
  }

  function engrenagens(peca, { aoEscolher }) {
    let gs = [], giro = 0, impulso = 0; const mouse = mouseEm(peca), xs = [84, 104];
    const sob = () => gs.find(g => g.x != null && Math.hypot(mouse.x - (g.px ?? g.x), mouse.y - g.y) < g.r.v + 6);
    peca.addEventListener('click', e => { if (e.target.closest('button')) return; const g = sob(); if (g) { impulso = 3; aoEscolher(g.id); } });
    const forma = (ctx, x, y, r, N, a, m) => {
      const ext = Math.max(1, r + m * .82), int = Math.max(.5, r - m * .95), p = Math.PI * 2 / N; ctx.beginPath();
      for (let k = 0; k < N; k++) { const c = a + k * p; ctx.arc(x, y, int, c - p * .5, c - p * .3); ctx.arc(x, y, ext, c - p * .14, c + p * .14); ctx.arc(x, y, int, c + p * .3, c + p * .5); }
      ctx.closePath();
    };
    tela($('canvas', peca), (ctx, W, H, dt, s) => {
      if (!gs.length) return;
      const g0 = sob(); peca.style.cursor = g0 ? 'pointer' : ''; impulso *= Math.exp(-dt * 1.8); giro += REDUZ ? 0 : dt * ((mouse.dentro ? .5 : .22) + impulso);
      const alt = k => { let y = 0; gs.forEach((g, i) => { const r = g.N * k; if (!i) { y = r; return; } const d = r + gs[i - 1].N * k; y += Math.sqrt(Math.max(1, d * d - 400)); }); return y + gs[gs.length - 1].N * k; };
      const folga = 14; let lo = .5, hi = Math.min(...gs.map(g => 80 / (g.N + 1.8))); if (alt(hi) > H - folga * 2) for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; if (alt(m) > H - folga * 2) hi = m; else lo = m; } const k = hi;
      gs.forEach(g => { g.r.alvo = g.N * k; mola(g.r, dt, 60, 10); });
      let total = 0; gs.forEach((g, i) => { g.x = gs.length === 1 ? 94 : xs[i % 2]; if (!i) g.y = g.r.v; else { const a = gs[i - 1], d = a.r.v + g.r.v, dx = g.x - a.x; g.y = a.y + Math.sqrt(Math.max(1, d * d - dx * dx)); } total = g.y + g.r.v; });
      const sobe = (H - total) / 2, papel = css('--papel'), sinal = css('--sinal'), algum = gs.some(g => g.ativa);
      gs.forEach((g, i) => { g.y += sobe; if (!i) g.a = giro; else { const a = gs[i - 1], f = Math.atan2(g.y - a.y, g.x - a.x); g.a = f + Math.PI + (f - a.a) * a.N / g.N - Math.PI / g.N; } });
      const cheia = g => !algum || g.ativa, EX = 15, EY = 8, FX = .9, m = k * 2;
      gs.forEach(g => {
        g.px = 6 + g.x * FX; g.c = g.atraso ? sinal : TINTA; const r = Math.max(1, g.r.v), ext = Math.max(1, r + m * .82), int = Math.max(.5, r - m * .95), p = Math.PI * 2 / g.N; g.ps = [];
        for (let q = 0; q < g.N; q++) for (const [raio, d] of [[int, -.5], [int, -.3], [ext, -.15], [ext, 0], [ext, .15], [int, .3]]) { const a = g.a + (q + d) * p; g.ps.push([g.px + Math.cos(a) * raio * FX, g.y + Math.sin(a) * raio]); }
      });
      gs.forEach(g => {
        const on = cheia(g); ctx.lineWidth = 1;
        g.ps.forEach((a, i) => { const b = g.ps[(i + 1) % g.ps.length]; if ((b[1] - a[1]) * EX - (b[0] - a[0]) * EY <= 0) return; area(ctx, [a, b, [b[0] + EX, b[1] + EY], [a[0] + EX, a[1] + EY]], on ? g.c : papel); ctx.strokeStyle = on ? papel : g.c; ctx.globalAlpha = on ? .75 : .8; linha(ctx, a[0], a[1], a[0] + EX, a[1] + EY); ctx.globalAlpha = 1; ctx.strokeStyle = on ? papel : g.c; linha(ctx, a[0] + EX, a[1] + EY, b[0] + EX, b[1] + EY); });
      });
      gs.forEach(g => {
        const r = Math.max(1, g.r.v), on = cheia(g), risco = on ? papel : g.c, miolo = r * .42, ini = r * .52, fim = Math.max(ini, r - m * 1.6), nT = 60, el = (x, y, q) => { ctx.beginPath(); ctx.ellipse(x, y, q * FX, q, 0, 0, 6.3); };
        area(ctx, g.ps, on ? g.c : papel); ctx.strokeStyle = risco; ctx.lineWidth = 1.3; ctx.lineJoin = 'round'; ctx.stroke();
        for (let j = 0; j < nT; j++) { const a = g.a + j / nT * Math.PI * 2, feito = j / nT < g.frac; ctx.globalAlpha = feito ? 1 : .4; ctx.lineWidth = feito ? 2.2 : 1; linha(ctx, g.px + Math.cos(a) * ini * FX, g.y + Math.sin(a) * ini, g.px + Math.cos(a) * fim * FX, g.y + Math.sin(a) * fim); }
        ctx.globalAlpha = .8; ctx.lineWidth = 1; el(g.px, g.y, fim + 2); ctx.stroke(); ctx.globalAlpha = 1;
        const hx = -9, hy = -5; for (let j = 0; j <= 10; j++) { el(g.px + hx * j / 10, g.y + hy * j / 10, miolo); ctx.fillStyle = on ? g.c : papel; ctx.fill(); if (!j) { ctx.strokeStyle = risco; ctx.lineWidth = 1.3; ctx.stroke(); } }
        ctx.strokeStyle = risco; ctx.lineWidth = 1; ctx.globalAlpha = .7; for (let j = 0; j < 30; j++) { const a = g.a + j / 30 * Math.PI * 2, x = Math.cos(a), y = Math.sin(a); if (x * hx + y * hy > 0) continue; linha(ctx, g.px + x * miolo * FX, g.y + y * miolo, g.px + hx + x * miolo * FX, g.y + hy + y * miolo); } ctx.globalAlpha = 1;
        el(g.px + hx, g.y + hy, miolo); ctx.fillStyle = papel; ctx.fill(); ctx.strokeStyle = g.c; ctx.lineWidth = 1.4; ctx.stroke();
        ctx.fillStyle = g.atraso ? css('--sinal-texto') : TINTA; ctx.font = `500 ${Math.round(Math.max(13, r * .42))}px Geist, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(g.abertas, g.px + hx, g.y + hy + 1); ctx.textAlign = 'left';
      });
      const ord = gs.slice(); ord.forEach(g => { g.yg = g.y; }); const vis = ord.map(g => { g.cy = g.y; return g; }); vis.forEach(g => { g.y = g.cy; }); espalha(vis, 42, 18, H - 18);
      vis.forEach(g => { poeRot(g); chamada(ctx, g.px + (g.r.v + m) * FX + EX * .7 + 4, g.cy, 190, 200, g.ry); });
    });
    return { por: (lista, entrada) => { gs = lista.map(l => { const a = gs.find(g => g.id === l.id), r = a && !entrada ? a.r : nova(0); return { ...l, N: 9 + Math.min(12, l.abertas) * 3, r }; }); rotulos($('.rots20', peca), gs); if (entrada) impulso = 4; }, pulso: () => { impulso = 7; }, estado: () => gs.map(g => [g.id, g.abertas, g.N]) };
  }

  function garrafa(peca, { aoBeber }) {
    const n = nova(0), mouse = mouseEm(peca), cx = 96; let marcas = [], ritmo = 0, giro = 0, amp = 1.6, tomb = 0, gotas = [], aneis = [];
    const suave = t => t * t * (3 - 2 * t);
    const R = u => u < .05 ? 79 + 7 * Math.sin(u / .05 * Math.PI / 2) : u < .52 ? 86 : u < .8 ? 86 - 54 * suave((u - .52) / .28) : u < .95 ? 32 : 32 + 8 * suave((u - .95) / .05);
    peca.addEventListener('click', e => { if (!e.target.closest('button')) aoBeber(); });
    tela($('canvas', peca), (ctx, W, H, dt, s) => {
      mola(n, dt, 30, 6); giro += REDUZ ? 0 : dt * (mouse.dentro ? .7 : .28); amp += (1.6 - amp) * dt * 1.3; tomb += ((mouse.dentro ? (mouse.x - cx) / 100 : 0) * 9 - tomb) * dt * 4;
      const azul = css('--eletrico'), papel = css('--papel'), sinal = css('--sinal'), Y = u => H - 24 - u * (H - 48), ry = u => R(u) * .23, uDe = f => Math.max(0, Math.min(1.16, f)) * .8, nv = uDe(n.v), passos = 220;
      const perfil = (a, b, lado) => Array.from({ length: passos + 1 }, (_, i) => { const u = a + (b - a) * i / passos; return [cx + lado * R(u), Y(u)]; });
      const nivelY = (u, th) => Y(u) + Math.cos(th) * ry(u) + Math.sin(th) * tomb + (REDUZ ? 0 : Math.sin(th * 3 + s * 2.4) * amp * .6 + Math.sin(th * 2 - s * 1.7) * amp * .5);
      const meridiano = (th, a, b, agua) => { ctx.beginPath(); for (let i = 0; i <= 40; i++) { const u = a + (b - a) * i / 40, x = cx + Math.sin(th) * R(u), y = agua && i === 40 ? nivelY(b, th) : Y(u) + Math.cos(th) * ry(u); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); };
      ctx.lineWidth = 1; ctx.strokeStyle = FRACO;
      for (let j = 0; j < 36; j++) { const th = (j / 36 * Math.PI * 2 + giro) % (Math.PI * 2), c = Math.cos(th); ctx.globalAlpha = c > 0 ? .35 + .5 * c : .16; meridiano(th, nv, 1, false); }
      ctx.globalAlpha = 1;
      if (nv > .004) {
        ctx.beginPath(); perfil(nv, 0, -1).forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, nivelY(nv, -Math.PI / 2))); ctx.ellipse(cx, Y(0), R(0), ry(0), 0, Math.PI, 0, true); perfil(0, nv, 1).forEach(([x, y]) => ctx.lineTo(x, y));
        for (let i = 0; i <= 40; i++) { const th = Math.PI / 2 - i / 40 * Math.PI; ctx.lineTo(cx + Math.sin(th) * R(nv), nivelY(nv, th)); } ctx.closePath(); ctx.fillStyle = azul; ctx.fill();
        ctx.strokeStyle = papel; ctx.lineWidth = 1.2;
        for (let j = 0; j < 60; j++) { const th = (j / 60 * Math.PI * 2 + giro) % (Math.PI * 2), c = Math.cos(th); if (c < .05) continue; ctx.globalAlpha = .14 + c * .4; meridiano(th, .012, nv, true); }
        ctx.globalAlpha = 1; ctx.lineWidth = 1.8;
        marcas.slice(0, -1).forEach(m => { const u = uDe(m.ate); if (u >= nv - .01) return; ctx.beginPath(); ctx.ellipse(cx, Y(u), R(u), ry(u), 0, 0, Math.PI); ctx.stroke(); });
        ctx.beginPath(); for (let i = 0; i <= 60; i++) { const th = i / 60 * Math.PI * 2, x = cx + Math.sin(th) * R(nv), y = nivelY(nv, th); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.closePath(); ctx.fillStyle = azul; ctx.fill(); ctx.strokeStyle = papel; ctx.lineWidth = 1.6; ctx.stroke();
        aneis = aneis.filter(a => (a.t += dt * .8) < 1); ctx.lineWidth = 1.4; aneis.forEach(a => { if (a.t < 0) return; ctx.globalAlpha = 1 - a.t; ctx.beginPath(); ctx.ellipse(cx, Y(nv), R(nv) * a.t, ry(nv) * a.t, 0, 0, 6.3); ctx.stroke(); }); ctx.globalAlpha = 1;
      }
      ctx.strokeStyle = TINTA; ctx.lineWidth = 1.6; ctx.lineJoin = 'round';
      [-1, 1].forEach(l => { ctx.beginPath(); perfil(0, 1, l).forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke(); }); ctx.beginPath(); ctx.ellipse(cx, Y(0), R(0), ry(0), 0, 0, Math.PI); ctx.stroke(); ctx.beginPath(); ctx.ellipse(cx, Y(1), R(1), ry(1), 0, 0, 6.3); ctx.stroke();
      gotas = gotas.filter(g => { g.v += 1500 * dt; g.y += g.v * dt; if (g.y >= Y(nv)) { amp = 7; n.d += .9; aneis.push({ t: 0 }, { t: -.18 }, { t: -.36 }); return false; } ctx.beginPath(); ctx.ellipse(cx, g.y, 7, 7 + Math.min(9, g.v / 90), 0, 0, 6.3); ctx.fillStyle = azul; ctx.fill(); return true; });
      const um = uDe(1); ctx.setLineDash([3, 4]); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.ellipse(cx, Y(um), R(um), ry(um), 0, 0, Math.PI); ctx.stroke(); ctx.setLineDash([]);
      const ps = marcas.map(m => { m.y = Y(uDe((m.de + m.ate) / 2)); m.u = uDe((m.de + m.ate) / 2); if (m.meta) { m.y = Y(um); m.u = um; } if (m.ritmo) { m.u = uDe(ritmo); m.y = Y(m.u); } return m; }); espalha(ps, 34, 14, H - 14);
      ps.forEach(p => { poeRot(p); const x = cx + R(p.u) + 4; ctx.strokeStyle = p.ritmo ? sinal : TINTA; ctx.lineWidth = p.ritmo ? 2 : 1; ctx.beginPath(); ctx.moveTo(x, p.y); ctx.lineTo(Math.max(x, 192), p.y); ctx.lineTo(202, p.ry); ctx.stroke(); });
      const ur = uDe(ritmo); ctx.strokeStyle = sinal; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(cx, Y(ur), R(ur) + 3, ry(ur) + 1, 0, 0, Math.PI); ctx.stroke(); const th = Math.sin(s * .8) * 1.35; ponto(ctx, cx + Math.sin(th) * (R(ur) + 3), Y(ur) + Math.cos(th) * (ry(ur) + 1), 8, sinal);
    });
    return { nivel: (f, lista, r, entrada) => { n.alvo = f; ritmo = r; if (entrada) { n.v = REDUZ ? f : 0; n.d = 0; } marcas = lista; rotulos($('.rots20', peca), marcas); }, respingo: () => { if (!REDUZ) gotas.push({ y: 4, v: 60 }); }, valor: () => n.v };
  }

  function roda(peca, { aoParar }) {
    let ds = [], pos = 0, alvo = 0, v = 0, ultimo = null, arrasto = null, quieto = 0; const mouse = mouseEm(peca), volta = d => { const N = ds.length || 1; return ((d % N) + N * 1.5) % N - N / 2; };
    const idx = p => { const N = ds.length || 1; return ((Math.round(p) % N) + N) % N; };
    const mirar = (i, avisa = true) => { alvo = pos + volta(i - pos); quieto = avisa ? 0 : 2; ultimo = avisa ? ultimo : i; };
    let raio = 280;
    peca.addEventListener('wheel', e => { e.preventDefault(); alvo += Math.max(-2, Math.min(2, e.deltaY / 60)); quieto = 0; }, { passive: false });
    peca.addEventListener('pointerdown', e => { arrasto = { y: e.clientY, alvo, andou: 0 }; peca.setPointerCapture?.(e.pointerId); });
    peca.addEventListener('pointermove', e => { if (!arrasto) return; const d = e.clientY - arrasto.y; arrasto.andou = Math.max(arrasto.andou, Math.abs(d)); alvo = arrasto.alvo - d / (raio * Math.PI * 2 / ds.length); quieto = 0; });
    peca.addEventListener('pointerup', () => { if (!arrasto) return; if (arrasto.andou < 5) { const a = Math.asin(Math.max(-1, Math.min(1, (mouse.y - peca.clientHeight / 2) / raio))); alvo = Math.round(pos + a / (Math.PI * 2 / ds.length)); } arrasto = null; alvo = Math.round(alvo); quieto = 0; });
    peca.addEventListener('pointercancel', () => { arrasto = null; });
    peca.addEventListener('keydown', e => { const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); e.stopPropagation(); alvo = Math.round(alvo) + d; quieto = 0; } });
    tela($('canvas', peca), (ctx, W, H, dt, s) => {
      if (!ds.length) return;
      if (REDUZ) { pos = Math.round(alvo); v = 0; } else { v += ((alvo - pos) * 46 - v * 9.5) * dt; pos += v * dt; }
      if (!arrasto && Math.abs(v) < .12 && Math.abs(alvo - pos) < .06) { quieto += dt; if (quieto > .12 && Math.abs(alvo - Math.round(alvo)) > .001) { alvo = Math.round(alvo); } const i = idx(alvo); if (quieto > .16 && quieto < 2 && i !== ultimo) { ultimo = i; aoParar(ds[i]); } }
      const N = ds.length, passo = Math.PI * 2 / N, R = raio = H / 2 - 4, cy = H / 2, giro = pos + (REDUZ ? 0 : Math.sin(s * .8) * .11), x0 = 22, rx = 30, BASE = 36, LM = Math.min(150, W - 142), CASCA = .9, sinal = css('--sinal'), azul = css('--eletrico'), papel = css('--papel');
      const P = (u, a, r = 1) => [x0 + rx + u - rx * Math.cos(a) * r, cy + Math.sin(a) * R * r];
      ctx.strokeStyle = TINTA;
      for (let k = 0; k < N * 5; k++) { const a = volta(k / 5 - giro) * passo, c = Math.cos(a); if (c < .02) continue; ctx.globalAlpha = .25 + .75 * c; ctx.lineWidth = 1.4; const [x, y] = P(0, a), l = k % 5 ? 7 : 13; linha(ctx, x - 20, y, x - 20 + l, y); }
      ctx.globalAlpha = 1; ctx.textBaseline = 'middle';
      ctx.beginPath(); ctx.ellipse(x0 + rx + BASE, cy, rx, R, 0, 0, 6.3); ctx.fillStyle = papel; ctx.fill(); ctx.strokeStyle = TINTA; ctx.lineWidth = 1.3; ctx.stroke();
      ctx.lineWidth = 1; for (let j = 0; j < N * 3; j++) { const a = (j / 3 - giro) * passo; ctx.globalAlpha = j % 3 ? .22 : .5; linha(ctx, ...P(BASE, a, .16), ...P(BASE, a, 1)); } ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.ellipse(x0 + rx + BASE, cy, rx * .16, R * .16, 0, 0, 6.3); ctx.fillStyle = papel; ctx.fill(); ctx.stroke();
      const rotulo = [];
      ds.map((d, i) => { mola(d.h, dt, 40, 8); return { d, i, a: volta(i - giro) * passo }; }).filter(o => Math.cos(o.a) > .02).sort((p, q) => Math.cos(p.a) - Math.cos(q.a)).forEach(({ d, i, a }) => {
        const c = Math.cos(a), a1 = a - passo * .47, a2 = a + passo * .47, foco = Math.max(0, 1 - Math.abs(volta(i - pos)) / .8), len = BASE + d.h.v * LM * Math.min(1, c / .25) + foco * 8, cor = d.tipo === 'hoje' ? sinal : d.tipo === 'entra' ? azul : TINTA, cheio = d.tipo !== 'vem' && d.tipo !== 'nada', fraco = d.tipo === 'nada', borda = cheio ? papel : fraco ? FRACO : TINTA, fundo = cheio ? cor : papel;
        const face = (ps, riscos, forca) => { area(ctx, ps, fundo); ctx.strokeStyle = borda; ctx.lineWidth = cheio ? 1 : 1.2; ctx.stroke(); ctx.lineWidth = 1; ctx.globalAlpha = forca; riscos.forEach(([p, q]) => linha(ctx, ...p, ...q)); ctx.globalAlpha = 1; };
        const parede = b => face([P(0, b), P(len, b), P(len, b, CASCA), P(0, b, CASCA)], [.25, .5, .75].map(q => { const r = 1 - (1 - CASCA) * q; return [P(BASE, b, r), P(len, b, r)]; }), .5);
        if (a1 > 0) parede(a1); if (a2 < 0) parede(a2);
        const arco = (u, r, volta2) => Array.from({ length: 5 }, (_, j) => P(u, volta2 ? a2 + (a1 - a2) * j / 4 : a1 + (a2 - a1) * j / 4, r));
        face([...arco(len, 1), ...arco(len, CASCA, true)], [.2, .4, .6, .8].map(q => { const b = a1 + (a2 - a1) * q; return [P(len, b), P(len, b, CASCA)]; }), .7);
        face([...arco(0, 1), ...arco(len, 1, true)], fraco ? [] : [.14, .28, .42, .57, .71, .86].map(q => { const b = a1 + (a2 - a1) * q; return [P(BASE + 2, b), P(len - 1, b)]; }), cheio ? .6 : .75);
        const [xa, ya] = P(0, a), alt = P(0, a2)[1] - P(0, a1)[1], [xb] = P(len, a, CASCA);
        if (alt > 13) { ctx.fillStyle = cheio ? (cor === TINTA ? PAPEL : '#fff') : fraco ? APOIO : TINTA; ctx.font = `500 ${Math.round(11 + 9 * Math.max(0, c - .5) * 2 * (.6 + .4 * foco))}px Geist, sans-serif`; ctx.textAlign = 'center'; ctx.fillText(d.dia, xa + 18, ya + 1); ctx.textAlign = 'left'; }
        if (alt > 15 && d.rot) rotulo.push([d.rot, Math.max(xb + 12, x0 + rx * 2 + BASE + 8), ya + 1, foco, d.tipo]);
      });
      ctx.lineJoin = 'round'; rotulo.forEach(([txt, x, y, foco, tipo]) => { ctx.font = `${foco > .5 ? '500 13px' : '11px'} ${css('--mono')}`; ctx.strokeStyle = papel; ctx.lineWidth = 6; ctx.strokeText(txt, x, y); ctx.fillStyle = tipo === 'hoje' ? css('--sinal-texto') : tipo === 'entra' ? css('--eletrico-texto') : foco > .5 ? TINTA : APOIO; ctx.fillText(txt, x, y); });
    });
    return { por: (lista, hoje, entrada) => { const max = Math.max(...lista.map(l => l.v), 1); ds = lista.map((l, i) => { const h = ds[i]?.h ?? nova(0); if (entrada) { h.v = 0; h.d = 0; } h.alvo = l.v ? .08 + .92 * Math.sqrt(l.v / max) : 0; return { ...l, h }; }); if (entrada) { pos = REDUZ ? hoje : hoje - 9; v = 0; alvo = hoje; ultimo = hoje; quieto = 2; } }, ir: i => { if (i >= 0 && i < ds.length) mirar(i, false); }, girar: i => mirar(i), empurra: () => { v += 7; }, estado: () => ({ n: ds.length, foco: idx(pos), cheias: ds.filter(d => d.v).length }) };
  }

  function moedas(peca) {
    let cs = [], impulso = 0, fase = 0; const mouse = mouseEm(peca), cx = 92, R = 88, ry = 22;
    peca.addEventListener('click', e => { if (!e.target.closest('button')) impulso = 7; });
    tela($('canvas', peca), (ctx, W, H, dt, s) => {
      impulso *= Math.exp(-dt * 1.6); fase += REDUZ ? 0 : dt * (.35 + impulso);
      const util = H - ry * 2 - 8 - cs.length * 9; let y = H - ry - 4;
      cs.forEach((c, i) => {
        mola(c.h, dt, 34, 8); if (c.espera > 0 && !REDUZ) c.espera -= dt; else mola(c.cai, dt, 60, 9);
        const h = Math.max(0, c.h.v) * util, topo = y - h, perto = mouse.dentro && mouse.y < y + 6 && mouse.y > topo - 6;
        c.sobe += ((perto ? 14 : 0) - c.sobe) * Math.min(1, dt * 9);
        const fora = (1 - c.cai.v) * -(H + 60), boia = REDUZ ? 0 : Math.sin(s * 1.4 + i * .8) * 1.6, b = y + fora + boia, t = topo + fora + boia, x0 = cx + c.sobe;
        c.vivo = c.f > .002 || h > 3; c.y = (b + t) / 2 + ry * .4;
        if (c.vivo) {
          ctx.fillStyle = corDe(c.cor); ctx.beginPath(); ctx.moveTo(x0 - R, t); ctx.lineTo(x0 - R, b); ctx.ellipse(x0, b, R, ry, 0, Math.PI, 0, true); ctx.lineTo(x0 + R, t); ctx.ellipse(x0, t, R, ry, 0, 0, Math.PI, true); ctx.closePath(); ctx.fill();
          ctx.strokeStyle = PAPEL; ctx.lineWidth = 1.2; const g = fase * (i % 2 ? -1 : 1);
          for (let k = 0; k < 72; k++) { const a = (k / 72 * Math.PI * 2 + g) % (Math.PI * 2), cz = Math.cos(a); if (cz < .06) continue; ctx.globalAlpha = .18 + cz * .5; const x = x0 + Math.sin(a) * R, yy = cz * ry; linha(ctx, x, t + yy + 3, x, b + yy - 2); }
          ctx.globalAlpha = 1; ctx.beginPath(); ctx.ellipse(x0, t, R, ry, 0, 0, 6.3); ctx.fillStyle = corDe(c.cor); ctx.fill(); ctx.strokeStyle = PAPEL; ctx.lineWidth = 1.5; ctx.stroke();
          ctx.globalAlpha = .5; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(x0, t, R * .84, ry * .8, 0, 0, 6.3); ctx.stroke(); ctx.globalAlpha = 1;
        }
        y = topo - (c.vivo ? 9 : 0);
      });
      const vis = cs.filter(c => { if (c.el) c.el.style.opacity = c.vivo && c.cai.v > .6 ? 1 : 0; return c.vivo; }); espalha(vis, 34, 20, H - 16); ctx.strokeStyle = TINTA; ctx.lineWidth = 1;
      vis.forEach(c => { poeRot(c); if (c.cai.v > .6) { ctx.beginPath(); ctx.moveTo(cx + R + c.sobe + 3, c.y); ctx.lineTo(cx + R + 18, c.ry); ctx.lineTo(cx + R + 24, c.ry); ctx.stroke(); } });
    });
    return { por: (lista, entrada) => { cs = lista.map((l, i) => { const a = cs.find(c => c.txt === l.txt), novo = !a || entrada, h = novo ? nova(l.f) : a.h; h.alvo = l.f; if (novo) h.v = l.f; return { sobe: 0, ...l, h, cai: novo ? nova(1) : a.cai, espera: novo ? .15 + i * .09 : 0 }; }); rotulos($('.rots20', peca), cs); }, soma: () => cs.reduce((t, c) => t + Math.max(0, c.h.v), 0) };
  }

  function canos(peca, { aoFechar }) {
    let ps = [], pontas = [], sob = -1, giro = 0, hoje = 0, fluxo = 0; const mouse = mouseEm(peca), cx = 76, R0 = 44, T = .26, sobra = nova(0), macio = x => { const v = Math.max(0, Math.min(1, x)); return v * v * (3 - 2 * v); };
    peca.addEventListener('click', e => { if (!e.target.closest('button') && sob >= 0) aoFechar(ps[sob].id); });
    tela($('canvas', peca), (ctx, W, H, dt, s) => {
      const papel = css('--papel'), sinal = css('--sinal'), azul = css('--eletrico'), y1 = 24, y2 = H - 26, n = Math.max(1, ps.length), vao = (H - 180) / n, yi = i => 92 + (i + .5) * vao;
      giro += REDUZ ? 0 : dt * .25; fluxo += REDUZ ? 0 : dt * 24;
      sob = mouse.dentro && mouse.x < 190 ? ps.findIndex((p, i) => Math.abs(mouse.y - yi(i)) < Math.min(26, vao / 2)) : -1; peca.style.cursor = sob >= 0 ? 'pointer' : '';
      let f = 1; const rs = [R0]; ps.forEach((p, i) => { if (p.espera > 0 && !REDUZ) p.espera -= dt; else mola(p.a, dt, 60, 9); mola(p.g, dt, 60, 9); if (sob === i) p.vira += dt * 2.4; f -= p.peso * Math.max(0, p.a.v); rs.push(Math.max(4, R0 * Math.sqrt(Math.max(0, f)))); });
      const maior = Math.max(.01, ...ps.map(p => p.peso)), ajuste = Math.min(1, vao * .34 / (R0 * Math.sqrt(maior))), passo = Math.min(34, vao * .7);
      const raio = y => { let r = R0; ps.forEach((p, i) => { r += (rs[i + 1] - rs[i]) * macio((y - yi(i) + 4) / passo); }); return r; };
      const trecho = (a, b, cor, risco) => {
        const ys = []; for (let y = a; y < b; y += 4) ys.push(y); ys.push(b); const ra = raio(a), rb = raio(b);
        ctx.beginPath(); ys.forEach((y, i) => i ? ctx.lineTo(cx - raio(y), y) : ctx.moveTo(cx - ra, y)); ctx.ellipse(cx, b, rb, rb * T, 0, Math.PI, 0, true); ys.slice().reverse().forEach(y => ctx.lineTo(cx + raio(y), y)); ctx.ellipse(cx, a, ra, ra * T, 0, 0, Math.PI); ctx.closePath(); ctx.fillStyle = cor; ctx.fill();
        ctx.save(); ctx.clip(); ctx.strokeStyle = risco; ctx.lineWidth = 1; ctx.globalAlpha = cor === papel ? .34 : .55; ctx.beginPath(); for (let j = 0; j < 22; j++) { const th = j / 22 * Math.PI * 2 + giro, c = Math.cos(th), x = Math.sin(th); if (c < .05) continue; ys.forEach((y, i) => { const r = raio(y); i ? ctx.lineTo(cx + x * r, y + c * r * T) : ctx.moveTo(cx + x * r, y + c * r * T); }); } ctx.stroke();
        ctx.globalAlpha = cor === papel ? .5 : .7; for (let y = y1 + fluxo % 34; y < b; y += 34) { if (y < a - 14) continue; const r = raio(y); ctx.beginPath(); ctx.ellipse(cx, y, r, r * T, 0, 0, Math.PI); ctx.stroke(); } ctx.restore(); ctx.globalAlpha = 1;
      };
      trecho(y1, y2, papel, TINTA); trecho(y1, y1 + 26, azul, papel); trecho(y2 - 26, y2, f < 0 ? sinal : azul, papel);
      ctx.strokeStyle = TINTA; ctx.lineWidth = 1.6; [-1, 1].forEach(l => { ctx.beginPath(); for (let y = y1; y <= y2; y += 4) ctx.lineTo(cx + l * raio(y), y); ctx.lineTo(cx + l * raio(y2), y2); ctx.stroke(); });
      [y1 + 26, y2 - 26, y2].forEach(y => { const r = raio(y); ctx.beginPath(); ctx.ellipse(cx, y, r, r * T, 0, 0, Math.PI); ctx.stroke(); });
      ctx.beginPath(); ctx.ellipse(cx, y1, R0 + 4, (R0 + 4) * T, 0, 0, 6.3); ctx.fillStyle = papel; ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.ellipse(cx, y1, R0 - 4, (R0 - 4) * T, 0, 0, 6.3); ctx.fillStyle = azul; ctx.fill(); ctx.lineWidth = 1.2; ctx.stroke();
      ctx.font = `11px ${css('--mono')}`; ctx.textBaseline = 'middle';
      ps.forEach((p, i) => {
        const y = yi(i), b = Math.max(3, R0 * Math.sqrt(p.peso) * ajuste) * (sob === i ? 1.12 : 1), xs = cx + raio(y) * .9, xe = 160, on = p.ativa, cheio = on && p.dia <= hoje, cor = cheio ? TINTA : papel, risco = cheio ? papel : TINTA, borda = on ? TINTA : FRACO, cap = (x, q) => { ctx.beginPath(); ctx.ellipse(x, y, q * .32, q, 0, 0, 6.3); };
        ctx.setLineDash(on ? [] : [3, 3]); ctx.beginPath(); ctx.ellipse(xs, y, b * .32, b, 0, Math.PI / 2, Math.PI * 1.5); ctx.lineTo(xe, y - b); ctx.ellipse(xe, y, b * .32, b, 0, -Math.PI / 2, Math.PI / 2); ctx.closePath(); ctx.fillStyle = cor; ctx.fill(); ctx.strokeStyle = borda; ctx.lineWidth = 1.4; ctx.stroke(); ctx.setLineDash([]);
        ctx.strokeStyle = risco; ctx.lineWidth = 1; ctx.globalAlpha = on ? .55 : .2; for (let x = xs + 4 + (on ? fluxo % 8 : 0); x < xe - 8; x += 8) { ctx.beginPath(); ctx.ellipse(x, y, b * .32, b, 0, -Math.PI / 2, Math.PI / 2); ctx.stroke(); } ctx.globalAlpha = 1;
        [xs + 7, xe - 1].forEach(x => { const q = b + 3; ctx.beginPath(); ctx.moveTo(x - 5, y - q); ctx.lineTo(x, y - q); ctx.ellipse(x, y, q * .32, q, 0, -Math.PI / 2, Math.PI / 2); ctx.lineTo(x - 5, y + q); ctx.ellipse(x - 5, y, q * .32, q, 0, Math.PI / 2, -Math.PI / 2, true); ctx.closePath(); ctx.fillStyle = cor; ctx.fill(); ctx.strokeStyle = cheio ? papel : borda; ctx.lineWidth = 1.2; ctx.stroke(); });
        cap(xe, b * .72); ctx.fillStyle = papel; ctx.fill(); ctx.strokeStyle = borda; ctx.stroke();
        const xv = (xs + 7 + xe - 6) / 2, yv = y - b - 6 - 5 * Math.max(0, p.a.v), an = p.g.v + p.vira; ctx.strokeStyle = borda; ctx.lineWidth = 3; linha(ctx, xv, y - b, xv, yv); ctx.beginPath(); ctx.ellipse(xv, yv, 12, 4.6, 0, 0, 6.3); ctx.fillStyle = papel; ctx.fill(); ctx.lineWidth = 1.6; ctx.stroke(); ctx.lineWidth = 1.1; for (let j = 0; j < 3; j++) { const a = an + j * Math.PI / 3; linha(ctx, xv - Math.cos(a) * 11, yv - Math.sin(a) * 4.2, xv + Math.cos(a) * 11, yv + Math.sin(a) * 4.2); } ctx.beginPath(); ctx.ellipse(xv, yv, 3, 1.4, 0, 0, 6.3); ctx.fillStyle = borda; ctx.fill();
        ctx.fillStyle = APOIO; ctx.fillText(String(p.dia).padStart(2, '0'), 0, y); p.y = y; p.x = xe + b * .4 + 3;
      });
      const k = ps.filter(p => p.dia <= hoje).length, yh = k === 0 ? yi(0) - vao / 2 : k === ps.length ? yi(k - 1) + vao * .6 : (yi(k - 1) + yi(k)) / 2 + 4; if (ps.length) { const r = raio(yh) + 5, th = Math.sin(s * .9) * 1.4; ctx.strokeStyle = sinal; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(cx, yh, r, r * T, 0, 0, Math.PI); ctx.stroke(); ponto(ctx, cx + Math.sin(th) * r, yh + Math.cos(th) * r * T, 8, sinal); }
      if (pontas.length) { pontas[0].y = y1 + 12; pontas[0].x = cx + R0 + 6; pontas[1].y = y2 - 13; pontas[1].x = cx + raio(y2) + 6; }
      const todos = [...ps, ...pontas]; espalha(todos, 20, 14, H - 16).forEach(p => { poeRot(p); chamada(ctx, p.x, p.y, 182, 190, p.ry); });
    });
    return { por: (lista, { entra, livre, dia }, entrada) => {
      hoje = dia; ps = lista.map((l, i) => { const v = ps.find(p => p.id === l.id), a = v && !entrada ? v.a : nova(0); a.alvo = l.ativa ? 1 : 0; const g = v?.g ?? nova(0); g.alvo = l.ativa ? 0 : 4.7; return { ...l, peso: entra ? l.valor / entra : 1 / lista.length, a, g, vira: v?.vira ?? 0, espera: v && !entrada ? 0 : .3 + i * .1 }; });
      pontas = [{ rot: 'entra', txt: entra, cls: 'ponta29' }, { rot: livre < 0 ? 'falta' : 'livre', txt: livre, cls: 'ponta29' }].map(p => ({ ...p, txt: `R$ ${new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2 }).format(Math.abs(p.txt) / 100)}` })); rotulos($('.rots20', peca), [...ps, ...pontas]);
    }, estado: () => ps.map(p => +p.a.v.toFixed(2)) };
  }

  function cesta(peca) {
    let ps = []; const cx = 98, OX = 24, OY = -15, mouse = mouseEm(peca);
    const forma = (ctx, k, x, y, z, cor, risco, giro) => {
      ctx.strokeStyle = TINTA; ctx.lineWidth = 1.3;
      if (k === 1) { const r = 14 * z, h = 32 * z, t = .3; ctx.beginPath(); ctx.moveTo(x - r, y - h / 2); ctx.lineTo(x - r, y + h / 2); ctx.ellipse(x, y + h / 2, r, r * t, 0, Math.PI, 0, true); ctx.lineTo(x + r, y - h / 2); ctx.closePath(); ctx.fillStyle = cor; ctx.fill(); ctx.stroke(); ctx.strokeStyle = risco; ctx.lineWidth = 1; ctx.globalAlpha = .55; for (let j = 0; j < 16; j++) { const a = j / 16 * Math.PI * 2 + giro, c = Math.cos(a); if (c < .08) continue; linha(ctx, x + Math.sin(a) * r, y - h / 2 + c * r * t, x + Math.sin(a) * r, y + h / 2 + c * r * t); } ctx.globalAlpha = 1; ctx.beginPath(); ctx.ellipse(x, y - h / 2, r, r * t, 0, 0, 6.3); ctx.fillStyle = cor; ctx.fill(); ctx.strokeStyle = cor === TINTA ? risco : TINTA; ctx.lineWidth = 1.3; ctx.stroke(); return; }
      const w = (k === 2 ? 40 : 28) * z, h = (k === 2 ? 22 : 34) * z, dx = 9 * z, dy = -7 * z, a = [x - w / 2 - dx / 2, y - h / 2 - dy / 2], q = (u, v) => [a[0] + u, a[1] + v], traco = cor === TINTA ? risco : TINTA;
      const f = (l, m) => { area(ctx, l, cor); ctx.strokeStyle = traco; ctx.lineWidth = 1.3; ctx.stroke(); ctx.strokeStyle = risco; ctx.lineWidth = 1; ctx.globalAlpha = .5; m(); ctx.globalAlpha = 1; };
      f([q(0, 0), q(w, 0), q(w + dx, dy), q(dx, dy)], () => { for (let i = 5 * z; i < w; i += 5) linha(ctx, ...q(i, 0), ...q(i + dx, dy)); }); f([q(w, 0), q(w + dx, dy), q(w + dx, h + dy), q(w, h)], () => { for (let i = 5; i < h; i += 5) linha(ctx, ...q(w, i), ...q(w + dx, i + dy)); }); f([q(0, 0), q(w, 0), q(w, h), q(0, h)], () => { for (let i = 5; i < w; i += 5) linha(ctx, ...q(i, 0), ...q(i, h)); });
    };
    tela($('canvas', peca), (ctx, W, H, dt, s) => {
      const papel = css('--papel'), rim = H - 172, fundo = H - 20, LA = 82, LB = 64, soltos = ps.filter(p => !p.pego), dentro = ps.filter(p => p.pego), vao = Math.min(64, (rim - 74) / Math.max(1, soltos.length)), z = Math.min(1, vao / 52), lado = (y, l) => cx - OX / 2 + l * (LA + (LB - LA) * (y - rim) / (fundo - rim)), topo = rim - 40 - vao * soltos.length;
      soltos.forEach((p, i) => { p.x.alvo = cx + (i % 2 ? 20 : -20); p.y2.alvo = Math.max(22, topo / 2) + (i + .5) * vao; p.z.alvo = z; }); dentro.forEach((p, i) => { p.x.alvo = cx - 44 + (i % 3) * 44 + (Math.floor(i / 3) % 2 ? 6 : 0); p.y2.alvo = fundo - 26 - Math.floor(i / 3) * 36; p.z.alvo = .95; });
      ps.forEach(p => { if (p.espera > 0 && !REDUZ) { p.espera -= dt; return; } mola(p.x, dt, 60, 10); mola(p.y2, dt, 70, 8.5); mola(p.z, dt, 60, 10); p.giro += REDUZ ? 0 : dt * (p.pego ? .1 : .7); });
      const malha = (dx, dy, cor, al, n) => { ctx.strokeStyle = cor; ctx.lineWidth = 1.1; ctx.globalAlpha = al; for (let i = 1; i < n; i++) { const t = i / n * 2 - 1; linha(ctx, lado(rim, t) + dx, rim + dy, lado(fundo, t) + dx, fundo + dy); } for (let i = 1; i < 6; i++) { const y = rim + (fundo - rim) * i / 6; linha(ctx, lado(y, -1) + dx, y + dy, lado(y, 1) + dx, y + dy); } ctx.globalAlpha = 1; };
      const bal = REDUZ ? 0 : Math.sin(s * .8) * 5, alca = (dx, dy) => { ctx.beginPath(); ctx.moveTo(lado(rim, -1) + dx, rim + dy); ctx.bezierCurveTo(lado(rim, -1) + dx + bal, rim + dy - 74, lado(rim, 1) + dx + bal, rim + dy - 74, lado(rim, 1) + dx, rim + dy); ctx.stroke(); };
      ctx.strokeStyle = APAGADO; ctx.lineWidth = 1.4; alca(OX, OY); malha(OX, OY, TINTA, .2, 14); ctx.strokeStyle = TINTA; ctx.lineWidth = 1.4; linha(ctx, lado(rim, -1) + OX, rim + OY, lado(rim, 1) + OX, rim + OY);
      const ob = p => forma(ctx, p.forma, p.x.v, p.y2.v + (p.pego || REDUZ ? 0 : Math.sin(s * 1.3 + p.k) * 3), Math.max(.01, p.z.v), p.pego ? TINTA : papel, p.pego ? papel : TINTA, p.giro);
      dentro.slice().sort((a, b) => b.y2.v - a.y2.v).forEach(ob);
      ctx.strokeStyle = TINTA; ctx.lineWidth = 1.1; ctx.globalAlpha = .5; for (let i = 1; i < 6; i++) { const y = rim + (fundo - rim) * i / 6; linha(ctx, lado(y, 1), y, lado(y, 1) + OX, y + OY); } for (let i = 1; i < 3; i++) linha(ctx, lado(rim, 1) + OX * i / 3, rim + OY * i / 3, lado(fundo, 1) + OX * i / 3, fundo + OY * i / 3); ctx.globalAlpha = 1;
      malha(0, 0, dentro.length ? css('--apagado') : TINTA, dentro.length ? .9 : .5, 14); if (dentro.length) malha(0, 0, TINTA, .28, 14);
      ctx.strokeStyle = TINTA; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(lado(rim, -1), rim); ctx.lineTo(lado(fundo, -1), fundo); ctx.lineTo(lado(fundo, 1), fundo); ctx.lineTo(lado(fundo, 1) + OX, fundo + OY); ctx.lineTo(lado(rim, 1) + OX, rim + OY); ctx.stroke(); linha(ctx, lado(rim, 1), rim, lado(fundo, 1), fundo); [-1, 1].forEach(l => linha(ctx, lado(rim, l), rim, lado(rim, l) + OX, rim + OY)); area(ctx, [[lado(rim, -1) - 3, rim - 4], [lado(rim, 1) + 3, rim - 4], [lado(rim, 1) + 3, rim + 4], [lado(rim, -1) - 3, rim + 4]], papel); ctx.stroke(); ctx.lineWidth = 2; alca(0, -4);
      soltos.forEach(ob); soltos.forEach(p => { p.y = p.y2.v; }); espalha(soltos, 34, 16, H - 16).forEach(p => { poeRot(p); if (p.el) p.el.style.opacity = p.z.v > .3 ? 1 : 0; if (p.z.v > .3) chamada(ctx, p.x.v + 28 * p.z.v, p.y, 178, 192, p.ry); });
    });
    return { por: (lista, entrada) => { ps = lista.map((l, k) => { const v = ps.find(p => p.id === l.id), y = nova(0), x = nova(cx); x.v = cx; y.v = -30; return { ...l, k, x: v?.x ?? x, y2: v?.y2 ?? y, z: v?.z ?? nova(1), giro: v?.giro ?? k, espera: v && !entrada ? 0 : k * .07 }; }); rotulos($('.rots20', peca), ps.filter(p => !p.pego)); }, dentro: () => ps.filter(p => p.pego).length };
  }

  function prancheta(cv) {
    tela(cv, (ctx, W, H, dt, s) => { const cx = W * .7, cy = H * .47, e = Math.min(H * .4, W * .23); ctx.strokeStyle = APAGADO; ctx.lineWidth = 1; ctx.setLineDash([5, 5]); linha(ctx, cx, cy - e * .95, cx, cy + e * 1.12); linha(ctx, cx - e * .9, cy, cx + e * .9, cy); ctx.setLineDash([]); [.72, .8, 1].forEach(r => { ctx.beginPath(); ctx.arc(cx, cy, r * e, 0, 6.3); ctx.stroke(); }); estrela(ctx, cx, cy, e, REDUZ ? .25 : Math.sin(s * .6) * .38, css('--papel'), { enche: 0, n: 22, grossura: 1.6 }); });
  }

  function placas(peca) {
    let ps = [], fase = 0; const mouse = mouseEm(peca), cx = 100, LX = 80, LZ = 52, T = .5;
    const contorno = (() => { const r = 14, o = []; [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]].forEach(([sx, sz, q]) => { for (let j = 0; j <= 6; j++) { const a = (q + j / 6) * Math.PI / 2; o.push([sx * (LX - r) + Math.cos(a) * r, sz * (LZ - r) + Math.sin(a) * r]); } }); const l = []; o.forEach((p, i) => { const q = o[(i + 1) % o.length], n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 5)); for (let j = 0; j < n; j++) l.push([p[0] + (q[0] - p[0]) * j / n, p[1] + (q[1] - p[1]) * j / n]); }); return l; })();
    tela($('canvas', peca), (ctx, W, H, dt, s) => {
      if (!ps.length) return; const papel = css('--papel'); fase += ((mouse.dentro ? (mouse.x - cx) / 100 * .5 : 0) - fase) * dt * 4;
      const yaw = -.42 + (REDUZ ? 0 : Math.sin(s * .5) * .16) + fase, co = Math.cos(yaw), si = Math.sin(yaw), P = (x, z, y) => [cx + (x * co - z * si) * .98, y + (x * si + z * co) * T], meia = (LX * Math.abs(si) + LZ * co) * T;
      const util = H - meia * 2 - 24, soma = ps.reduce((q, p) => q + p.v.alvo, 0), vao = Math.min(50, util * .55 / Math.max(1, ps.length - 1)), esc = Math.min(130, util - vao * (ps.length - 1));
      ps.forEach(p => { if (p.espera > 0 && !REDUZ) p.espera -= dt; else { mola(p.v, dt, 50, 8); mola(p.cai, dt, 46, 8); } }); let y = 12 + meia;
      ps.forEach((p, i) => { p.esp = 3 + Math.max(0, p.v.v) / soma * esc; p.topo = y + (1 - p.cai.v) * -(H + 40) + (REDUZ ? 0 : Math.sin(s * 1.2 + i * .7) * 2); y += p.esp + vao; });
      const sobra = (H - 12 - meia - (y - vao)) / 2;
      ps.slice().reverse().forEach(p => {
        const i = ps.indexOf(p), y0 = p.topo + sobra, perto = mouse.dentro && Math.abs(mouse.y - (y0 + p.esp / 2)) < vao / 2; p.sobe += ((perto ? 12 : 0) - p.sobe) * Math.min(1, dt * 9); const yt = y0 - p.sobe, on = i === 0, c = TINTA, risco = on ? papel : c, topo = contorno.map(([x, z]) => P(x, z, yt));
        topo.forEach((a, j) => { const b = topo[(j + 1) % topo.length]; if (b[0] - a[0] >= 0) return; area(ctx, [a, b, [b[0], b[1] + p.esp], [a[0], a[1] + p.esp]], on ? c : papel); ctx.strokeStyle = risco; ctx.lineWidth = 1; ctx.globalAlpha = on ? .55 : .6; linha(ctx, a[0], a[1], a[0], a[1] + p.esp); ctx.globalAlpha = 1; ctx.strokeStyle = c; ctx.lineWidth = 1.4; linha(ctx, a[0], a[1] + p.esp, b[0], b[1] + p.esp); });
        area(ctx, topo, on ? c : papel); ctx.strokeStyle = risco; ctx.lineWidth = 1.5; ctx.stroke(); if (!on) { ctx.strokeStyle = c; ctx.stroke(); }
        ctx.save(); ctx.clip(); ctx.strokeStyle = risco; ctx.lineWidth = 1; const nW = on ? 15 : 9;
        for (let q = 1; q < nW; q++) { const z = -LZ + q / nW * LZ * 2; ctx.globalAlpha = on ? .55 : .28; ctx.beginPath(); for (let x = -LX; x <= LX; x += 5) { const o = on ? Math.sin(x * .045 + q * .35 + (REDUZ ? 0 : s * .9)) * 7 * Math.cos(x / LX * 1.4) : 0, [px, py] = P(x, z + o, yt); x === -LX ? ctx.moveTo(px, py) : ctx.lineTo(px, py); } ctx.stroke(); } ctx.restore(); ctx.globalAlpha = 1;
        if (on) { const chip = [[-58, -14], [-32, -14], [-32, 8], [-58, 8]].map(([x, z]) => P(x, z, yt - 3)); area(ctx, chip.map(([x, y2]) => [x, y2 + 3]), c); area(ctx, chip, papel); ctx.strokeStyle = c; ctx.lineWidth = 1.2; ctx.stroke(); [-7, 1].forEach(z => linha(ctx, ...P(-58, z, yt - 3), ...P(-32, z, yt - 3))); linha(ctx, ...P(-45, -14, yt - 3), ...P(-45, 8, yt - 3)); }
        p.y = yt + p.esp / 2 + 4; p.px = Math.max(...topo.map(q => q[0])) + 4;
      });
      espalha(ps, 36, 18, H - 18); ps.forEach(p => { poeRot(p); if (p.el) p.el.style.opacity = p.cai.v > .6 ? 1 : 0; if (p.cai.v > .6) chamada(ctx, p.px, p.y, 190, 200, p.ry); }); ps.sort((a, b) => a.n - b.n);
    });
    return { por: (lista, entrada) => { ps = lista.map((l, n) => { const a = ps.find(p => p.rot === l.rot), velho = a && !entrada, v = velho ? a.v : nova(l.valor); v.alvo = l.valor; if (!velho) v.v = l.valor; return { sobe: 0, ...l, n, v, cai: velho ? a.cai : nova(1), espera: velho ? 0 : .1 + (lista.length - n) * .09 }; }); rotulos($('.rots20', peca), ps); }, soma: () => ps.reduce((t2, p) => t2 + p.v.v, 0) };
  }

  function relevo(peca) {
    let ds = [], teto = nova(1), chao = nova(0), foco = -1; const DX = 26, DY = -16;
    tela($('canvas', peca), (ctx, W, H, dt, s) => {
      if (!ds.length) return; mola(teto, dt, 50, 10); mola(chao, dt, 50, 10); const papel = css('--papel'), sinal = css('--sinal'), azul = css('--eletrico'), w = (W - DX - 2) / ds.length, cima = 44, y = v => cima + (teto.v - v) / Math.max(1, teto.v - chao.v) * (H - cima - 6), z = y(0), n = 6;
      ds.forEach((d, i) => { if (d.espera > 0 && !REDUZ) d.espera -= dt; else mola(d.h, dt, 60, 9); d.sobe += ((i === foco ? 8 : 0) - d.sobe) * Math.min(1, dt * 10); d.t = y(d.h.v) - d.sobe; });
      ds.forEach((d, i) => {
        const x = 1 + i * w, x2 = x + w, neg = d.h.v < 0, cor = neg || d.min ? sinal : d.entra ? azul : TINTA, cheio = neg || d.min || d.ev, risco = cheio ? papel : TINTA, fundo = cheio ? cor : papel, a = neg ? z : d.t, b = neg ? d.t : z, prox = ds[i + 1]?.t ?? z;
        if (!neg) { area(ctx, [[x, a], [x2, a], [x2 + DX, a + DY], [x + DX, a + DY]], fundo); ctx.strokeStyle = risco; ctx.lineWidth = 1; ctx.globalAlpha = .5; for (let j = 0; j < n; j++) { const q = x + (j + .5) / n * w; linha(ctx, q, a, q + DX, a + DY); } ctx.globalAlpha = 1; ctx.strokeStyle = TINTA; ctx.lineWidth = 1.2; linha(ctx, x + DX, a + DY, x2 + DX, a + DY); if (Math.abs((ds[i - 1]?.t ?? 1e4) - d.t) > .6) linha(ctx, x, a, x + DX, a + DY); }
        if (neg) {
          const riscos = ls => { ctx.strokeStyle = papel; ctx.lineWidth = 1; ctx.globalAlpha = .55; ls.forEach(l => linha(ctx, ...l)); ctx.globalAlpha = 1; };
          area(ctx, [[x, z], [x2 + .4, z], [x2 + DX + .4, z + DY], [x + DX, z + DY]], fundo); riscos(Array.from({ length: n }, (_, j) => { const q = x + (j + .5) / n * w; return [q, z, q + DX, z + DY]; })); ctx.strokeStyle = TINTA; ctx.lineWidth = 1.2; linha(ctx, x + DX, z + DY, x2 + DX, z + DY);
          if (prox < b - .6) { area(ctx, [[x2, z], [x2 + DX, z + DY], [x2 + DX, b + DY], [x2, b]], fundo); riscos([1, 2, 3, 4].map(j => [x2 + DX * j / 5, z + DY * j / 5, x2 + DX * j / 5, b + DY * j / 5])); ctx.strokeStyle = TINTA; ctx.lineWidth = 1.2; linha(ctx, x2, b, x2 + DX, b + DY); linha(ctx, x2 + DX, z + DY, x2 + DX, b + DY); }
        }
        if (!neg && prox > a + .6) { area(ctx, [[x2, a], [x2 + DX, a + DY], [x2 + DX, b + DY], [x2, b]], fundo); ctx.strokeStyle = risco; ctx.lineWidth = 1; ctx.globalAlpha = .5; for (let j = 1; j < 5; j++) { const q = j / 5; linha(ctx, x2 + DX * q, a + DY * q, x2 + DX * q, b + DY * q); } ctx.globalAlpha = 1; ctx.strokeStyle = TINTA; ctx.lineWidth = 1.2; linha(ctx, x2, a, x2 + DX, a + DY); linha(ctx, x2 + DX, a + DY, x2 + DX, b + DY); }
        area(ctx, [[x, a], [x2 + .4, a], [x2 + .4, b], [x, b]], fundo); ctx.strokeStyle = risco; ctx.lineWidth = 1.1; ctx.globalAlpha = cheio ? .55 : .5; for (let j = 0; j < n; j++) { const q = x + (j + .5) / n * w; linha(ctx, q, a + 1, q, b); } ctx.globalAlpha = 1;
        ctx.strokeStyle = TINTA; ctx.lineWidth = 1.4; linha(ctx, x, d.t, x2, d.t); if (Math.abs((ds[i - 1]?.t ?? z) - d.t) > .6) linha(ctx, x, Math.min(d.t, ds[i - 1]?.t ?? z), x, Math.max(d.t, ds[i - 1]?.t ?? z));
      });
      ctx.strokeStyle = TINTA; ctx.lineWidth = 1.4; linha(ctx, 0, z, W - DX, z);
      ds.forEach((d, i) => { if (!d.ev) return; const x = 1 + (i + .5) * w + DX / 2, yy = Math.min(d.t, z) + DY / 2, h = 15 + (REDUZ ? 0 : Math.sin(s * 2 + i) * 1.6), c = d.entra ? azul : TINTA; ctx.strokeStyle = c; ctx.lineWidth = 1.4; linha(ctx, x, yy, x, yy - h); ponto(ctx, x, yy - h, 5, c); });
      ctx.strokeStyle = sinal; ctx.lineWidth = 2; const ya = Math.max(8, Math.min(ds[0].t, z) - 28); linha(ctx, 1, z, 1, ya); ponto(ctx, 8, ya, 8, sinal);
    });
    return { por: (lista, entrada) => { ds = lista.map((l, i) => { const h = ds[i] && !entrada ? ds[i].h : nova(0); h.alvo = l.v; return { sobe: 0, t: 0, ...l, h, espera: entrada ? .1 + i * .014 : 0 }; }); teto.alvo = Math.max(...lista.map(l => l.v), 1); chao.alvo = Math.min(0, ...lista.map(l => l.v)); if (entrada) { teto.v = teto.alvo; chao.v = chao.alvo; } }, focar: i => { foco = i; }, chao: () => chao.v, folga: DX };
  }

  const BR = [[0, -1, .8], [1, 0, .72], [0, 1, 1], [-1, 0, .72]], FACES = BR.flatMap(([dx, dy, L], k) => [-1, 1].flatMap(lado => [1, -1].map(fr => {
    const px = -dy * lado, py = dx * lado, r = .13, I = [(dx + px) * r, (dy + py) * r, 0], Q = [dx * L * .26 + px * .2, dy * L * .26 + py * .2, 0], T = [dx * L, dy * L, 0], C = [0, 0, .24 * fr];
    const u = [I[0] - C[0], I[1] - C[1], I[2] - C[2]], v = [T[0] - C[0], T[1] - C[1], T[2] - C[2]]; let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; if (n[2] * fr < 0) n = n.map(x => -x);
    const borda = Array.from({ length: 9 }, (_, i) => { const t = i / 8, m = 1 - t; return [0, 1].map(j => m * m * I[j] + 2 * m * t * Q[j] + t * t * T[j]).concat(0); }), crista = borda.map((_, i) => C.map((c, j) => c + (T[j] - c) * i / 8));
    return { n, borda, crista, cheia: (k + (lado > 0 ? 1 : 0)) % 2 === 0 };
  })));
  const parte = (ctx, ps, f) => { if (f <= 0) return; const n = (ps.length - 1) * Math.min(1, f), c = Math.floor(n), r = n - c; ctx.beginPath(); ctx.moveTo(...ps[0]); for (let i = 1; i <= c; i++) ctx.lineTo(...ps[i]); if (r > 0) ctx.lineTo(ps[c][0] + (ps[c + 1][0] - ps[c][0]) * r, ps[c][1] + (ps[c + 1][1] - ps[c][1]) * r); ctx.stroke(); };
  function estrela(ctx, cx, cy, esc, ry, papel, { traca = 1, risca = 1, enche = 1, n = 8, grossura = 1.1 } = {}) {
    const c = Math.cos(ry), q = Math.sin(ry), crx = Math.cos(.16), srx = Math.sin(.16), gira = ([x, y, z]) => { const X = x * c + z * q, Z = -x * q + z * c; return [X, y * crx - Z * srx, y * srx + Z * crx]; }, P = p => { const r = gira(p); return [cx + r[0] * esc, cy + r[1] * esc]; };
    const em = (ps, i) => { const j = i / n * 8, a = Math.min(7, Math.floor(j)), r = j - a; return [ps[a][0] + (ps[a + 1][0] - ps[a][0]) * r, ps[a][1] + (ps[a + 1][1] - ps[a][1]) * r]; };
    FACES.filter(f => gira(f.n)[2] > .002).forEach((f, o) => {
      const b = f.borda.map(P), k = f.crista.map(P), fase = v => Math.max(0, Math.min(1, v * 1.6 - (o % 8) * .075)), tr = fase(traca), ri = fase(risca), en = f.cheia ? fase(enche) : 0;
      ctx.strokeStyle = TINTA; if (tr >= 1) area(ctx, [k[0], ...b, k[8]], papel);
      if (en > 0) area(ctx, [...k, ...b.map((p, i) => [k[i][0] + (p[0] - k[i][0]) * en, k[i][1] + (p[1] - k[i][1]) * en]).reverse()], TINTA);
      ctx.lineWidth = grossura; if (tr >= 1) { ctx.beginPath(); [k[0], ...b, k[8]].forEach((p, i) => i ? ctx.lineTo(...p) : ctx.moveTo(...p)); ctx.closePath(); ctx.stroke(); } else { parte(ctx, k, tr); parte(ctx, b, tr); }
      ctx.lineWidth = .8; for (let i = 1; i < n; i++) { const v = Math.max(0, Math.min(1, ri * 2 - i / n)); if (!v) continue; const A = em(k, i), B = em(b, i), M = [A[0] + (B[0] - A[0]) * v, A[1] + (B[1] - A[1]) * v]; ctx.strokeStyle = en > .98 ? papel : TINTA; ctx.globalAlpha = .55; linha(ctx, ...A, ...M); ctx.globalAlpha = 1; }
    });
    return [[0, -.8], [.72, 0], [0, 1], [-.72, 0]].map(([x, y]) => P([x, y, 0]));
  }

  function abertura({ saudacao, dia, total, resto, chamadas, barra: nav, aoChegar }) {
    document.querySelector('#boot')?.remove();
    const boot = document.createElement('div'); boot.id = 'boot'; boot.className = 'abre27'; boot.setAttribute('role', 'status');
    boot.innerHTML = `<i class="fundo27"></i><canvas aria-hidden="true"></canvas><p class="mono dia27">${esc(dia)}</p><div class="num27"><b>0</b><span class="mono">${resto}</span></div><p class="oi27">${esc(saudacao)}</p>${chamadas.map(c => `<div class="cham27"><span class="mono">${esc(c[0])}</span><b>${esc(c[1])}</b><em class="${c[3] ? 'atencao' : ''}">${esc(c[2])}</em></div>`).join('')}<span class="mono pula27">toque para pular</span>`;
    document.body.append(boot);
    const num = $('.num27 b', boot), rot = $$('.cham27', boot), T = { fim: REDUZ ? .9 : 2.7, voo: REDUZ ? 0 : .8 }, faixa = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a))), suave = x => x * x * (3 - 2 * x), freia = x => 1 - (1 - x) ** 3;
    let t = REDUZ ? 2.5 : 0, voo = -1, vivo = true, de = null, relogio = 0;
    nav?.sair();
    const partir = () => { if (voo >= 0 || !vivo) return; voo = 0; boot.classList.add('parte'); nav?.chegar(); aoChegar?.(); };
    const pular = e => { if (e.type === 'keydown') { if (e.metaKey || e.ctrlKey || e.altKey) return; e.preventDefault(); e.stopPropagation(); } partir(); };
    const fim = () => { if (!vivo) return; vivo = false; removeEventListener('keydown', pular, true); nav?.pousar(de?.ry ?? 0); boot.remove(); };
    addEventListener('keydown', pular, true); boot.addEventListener('click', pular);
    tela($('canvas', boot), (ctx, W, H, dt, s) => {
      if (!vivo) return;
      t += REDUZ ? 0 : dt; relogio += dt; if (relogio > T.fim) partir(); if (voo >= 0) voo += dt;
      const papel = css('--papel'), sinal = css('--sinal'), some = voo < 0 ? 1 : 1 - faixa(voo, 0, .28), v = voo < 0 ? 0 : T.voo ? suave(faixa(voo, .04, T.voo)) : 1, cx = W * .54, cy = H * .47, esc = Math.min(H * .4, W * .23), lado = Math.max(28, Math.min(64, W * .04));
      ctx.lineJoin = 'round'; ctx.globalAlpha = some;
      const g = freia(faixa(t, 0, .6)); ctx.strokeStyle = APAGADO; ctx.lineWidth = 1; ctx.setLineDash([5, 5]); linha(ctx, cx, cy - esc * .95 * g, cx, cy + esc * 1.12 * g); linha(ctx, cx - esc * .9 * g, cy, cx + esc * .9 * g, cy); ctx.setLineDash([]); [.72, .8, 1].forEach((r, i) => { ctx.beginPath(); ctx.arc(cx, cy, r * esc, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * suave(faixa(t, .05 + i * .1, .75 + i * .1))); ctx.stroke(); });
      const y = H - 40.5, p = freia(faixa(t, 0, 2.4)); ctx.strokeStyle = TINTA; linha(ctx, lado, y, lado + (W - lado * 2) * freia(faixa(t, 0, .7)), y); ponto(ctx, lado + (W - lado * 2) * p, y, 5, sinal);
      const [lx, ly, le] = nav?.lugar() ?? [cx, cy, 0], ry = .2 + Math.sin(t * .9) * .14 + v * Math.PI * 2, X = cx + (lx - cx) * v, Y = cy + (ly - cy) * v - Math.sin(v * Math.PI) * 26, E = esc * (le / esc) ** v;
      const L = T.voo ? { traca: faixa(t, .25, 1.15), risca: faixa(t, .85, 1.6), enche: faixa(t, 1.15, 1.85) } : {};
      ctx.globalAlpha = 1; const pontas = estrela(ctx, X, Y, E, ry, papel, { ...L, n: E > 120 ? 22 : E > 60 ? 14 : 8, grossura: 1.1 + .5 * (1 - v) }); de = { ry: ry - Math.PI * 2 };
      ctx.globalAlpha = some; ctx.strokeStyle = TINTA; ctx.lineWidth = 1; const xr = cx + esc * 1.06;
      rot.forEach((r, i) => { const f = freia(faixa(t, 1.2 + i * .16, 1.6 + i * .16)), P = pontas[i], yr = [cy - esc * .62, cy, cy + esc * .8][i]; if (voo < 0) { parte(ctx, [P, [P[0] + Math.abs(yr - P[1]) * .8 + 8, yr], [xr, yr]], f); if (f > 0) ponto(ctx, ...P, 2.5, TINTA); } r.style.left = `${xr + 10}px`; r.style.top = `${yr - 8}px`; r.classList.toggle('ve', f > .7); });
      const bn = num.getBoundingClientRect(), f0 = freia(faixa(t, 1.05, 1.45)); if (voo < 0) { parte(ctx, [pontas[3], [pontas[3][0] - Math.abs(cy - pontas[3][1]) * .8 - 8, cy], [bn.right + 14, cy]], f0); if (f0 > 0) ponto(ctx, ...pontas[3], 2.5, TINTA); }
      num.parentElement.style.top = `${cy}px`; const c = String(Math.round(total * freia(faixa(t, .2, 1.5)))); if (num.textContent !== c) num.textContent = c; ctx.globalAlpha = 1;
      if (voo >= T.voo + .02) fim();
    });
    return { partir };
  }

  function barra(raiz) {
    const est = { giros: 0, ry: 0, vy: 0, entra: REDUZ ? 9 : 0 }, mouse = mouseEm(raiz), marca = $('.marca25', raiz), dial = $('.nav25', raiz), botoes = $$('button', dial); let sob = null;
    const itens = botoes.map(b => ({ b, cheio: nova(0), pulo: nova(0), fase: 0 }));
    botoes.forEach(b => { b.addEventListener('pointerenter', () => { sob = b; }); b.addEventListener('pointerleave', () => { if (sob === b) sob = null; }); b.addEventListener('focus', () => { if (b.matches(':focus-visible')) sob = b; }); b.addEventListener('blur', () => { sob = null; }); });
    const elipse = (ctx, x, y, a, b) => { ctx.beginPath(); ctx.ellipse(x, y, a, b, 0, 0, 6.3); };
    const MINI = [
      (ctx, F, L, t) => { const e = [], d = []; for (let i = 0; i <= 24; i++) { const y = -21 + i * 1.75, a = y * .15 + t * 1.6; e.push([Math.sin(a) * 11, y]); d.push([-Math.sin(a) * 11, y]); } area(ctx, [...e, ...d.slice().reverse()], F); ctx.strokeStyle = L; ctx.lineWidth = 1; for (let i = 1; i < 24; i += 2) linha(ctx, ...e[i], ...d[i]); ctx.strokeStyle = TINTA; ctx.lineWidth = 1.6; [e, d].forEach(q => { ctx.beginPath(); q.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke(); }); },
      (ctx, F, L, t, papel) => { const q = []; for (let i = 0; i < 10; i++) [[-.2, 15], [-.12, 20], [.12, 20], [.2, 15]].forEach(([o, r]) => { const a = i / 10 * Math.PI * 2 + o + t * .8; q.push([Math.cos(a) * r, Math.sin(a) * r]); }); const g = q.map(([x, y]) => [x + 3, y + 2]); ctx.strokeStyle = TINTA; ctx.lineWidth = 1.2; area(ctx, g, F); ctx.stroke(); area(ctx, q, F); ctx.strokeStyle = F === TINTA ? papel : TINTA; ctx.stroke(); ctx.strokeStyle = L; ctx.lineWidth = .9; for (let i = 0; i < 30; i++) { const a = i / 30 * Math.PI * 2 + t * .8; linha(ctx, Math.cos(a) * 8, Math.sin(a) * 8, Math.cos(a) * 13, Math.sin(a) * 13); } elipse(ctx, 0, 0, 6, 6); ctx.fillStyle = papel; ctx.fill(); ctx.strokeStyle = TINTA; ctx.stroke(); },
      (ctx, F, L, t, papel) => { const r = y => y < -13 ? 4.5 : y < -2 ? 4.5 + 6.5 * (1 - Math.cos((y + 13) / 11 * Math.PI)) / 2 : 11, e = []; for (let y = -21; y <= 20; y += 1) e.push([r(y), y]); area(ctx, [...e, [8, 22], [-8, 22], ...e.slice().reverse().map(([x, y]) => [-x, y])], F); ctx.strokeStyle = L; ctx.lineWidth = .9; [-.75, -.4, 0, .4, .75].forEach(k => { ctx.beginPath(); e.forEach(([x, y], i) => i ? ctx.lineTo(x * k, y) : ctx.moveTo(x * k, y)); ctx.stroke(); }); ctx.beginPath(); for (let x = -10; x <= 10; x++) { const y = 4 + Math.sin(x * .35 + t * 4) * 1.6; x === -10 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); } ctx.lineWidth = 1.4; ctx.stroke(); ctx.strokeStyle = TINTA; ctx.lineWidth = 1.5; [1, -1].forEach(k => { ctx.beginPath(); e.forEach(([x, y], i) => i ? ctx.lineTo(x * k, y) : ctx.moveTo(x * k, y)); ctx.lineTo(8 * k, 22); ctx.lineTo(0, 22); ctx.stroke(); }); elipse(ctx, 0, -21, 5.5, 1.8); ctx.fillStyle = papel; ctx.fill(); ctx.stroke(); },
      (ctx, F, L, t) => { [0, 1, 2, 3].forEach(i => { const y = 13 - i * 9 - Math.max(0, Math.sin(t * 3 - i * .7)) * (t ? 2.5 : 0), x = [0, 2, -1, 1][i], R = 15; ctx.beginPath(); ctx.moveTo(x - R, y); ctx.lineTo(x - R, y + 6); ctx.ellipse(x, y + 6, R, 4, 0, Math.PI, 0, true); ctx.lineTo(x + R, y); ctx.closePath(); ctx.fillStyle = F; ctx.fill(); ctx.strokeStyle = L; ctx.lineWidth = .9; for (let j = 1; j < 12; j++) { const a = j / 12 * Math.PI; linha(ctx, x + Math.cos(a) * R, y + Math.sin(a) * 4 + 1, x + Math.cos(a) * R, y + Math.sin(a) * 4 + 5); } ctx.strokeStyle = TINTA; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(x - R, y); ctx.lineTo(x - R, y + 6); ctx.ellipse(x, y + 6, R, 4, 0, Math.PI, 0, true); ctx.lineTo(x + R, y); ctx.stroke(); elipse(ctx, x, y, R, 4); ctx.fillStyle = F; ctx.fill(); ctx.strokeStyle = L; ctx.stroke(); }); },
      (ctx, F, L, t, papel) => (window.R32?.mini === 'chave' ? miniChave : miniEscada)(ctx, F, L, t, papel)
    ];
    const miniEscada = (ctx, F, L, t) => { const ds = Array.from({ length: 8 }, (_, j) => ({ j, a: j * .9 + t * .8 })).sort((p, q) => Math.sin(p.a + .3) - Math.sin(q.a + .3)); let coluna = false; const pilar = () => { area(ctx, [[-2, -23], [2, -23], [2, 23], [-2, 23]], F); ctx.strokeStyle = TINTA; ctx.lineWidth = 1.2; ctx.strokeRect(-2, -23, 4, 46); coluna = true; }; ds.forEach(({ j, a }) => { if (!coluna && Math.sin(a + .3) > 0) pilar(); const y = 17 - j * 5, P = (q, r, d = 0) => [Math.cos(q) * r, y + Math.sin(q) * r * .3 + d], arco = [0, .4, .8].map(k => P(a + k, 20)); area(ctx, [...arco, ...arco.slice().reverse().map(([x, z]) => [x, z + 3.5])], F); ctx.strokeStyle = TINTA; ctx.lineWidth = 1.1; ctx.stroke(); area(ctx, [P(a, 2), ...arco, P(a + .8, 2)], F); ctx.strokeStyle = F === TINTA ? L : TINTA; ctx.stroke(); }); if (!coluna) pilar(); };
    const miniChave = (ctx, F, L, t, papel) => { const c = Math.cos(Math.sin(t * 1.4) * .7), X = x => x * c, corpo = [[-4, -4], [4, -4], [4, 3], [9, 6], [4, 9], [8, 12], [4, 15], [7, 18], [3, 23], [-4, 20]]; [3 * Math.sqrt(1 - c * c) + 1.5, 0].forEach(d => { area(ctx, corpo.map(([x, y]) => [X(x) + d, y - d * .4]), F); ctx.strokeStyle = d || F !== TINTA ? TINTA : L; ctx.lineWidth = 1.3; ctx.stroke(); elipse(ctx, d, -13 - d * .4, 11 * c, 11); ctx.fillStyle = F; ctx.fill(); ctx.stroke(); }); ctx.strokeStyle = L; ctx.lineWidth = .9; for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2; linha(ctx, Math.cos(a) * 6 * c, -13 + Math.sin(a) * 6, Math.cos(a) * 9.5 * c, -13 + Math.sin(a) * 9.5); } linha(ctx, X(-1), 0, X(-1), 19); elipse(ctx, 0, -13, 4.5 * c, 4.5); ctx.fillStyle = papel; ctx.fill(); ctx.strokeStyle = TINTA; ctx.stroke(); };
    tela($('canvas', raiz), (ctx, W, H, dt, s) => {
      const papel = css('--papel'), sinal = css('--sinal'), b0 = raiz.getBoundingClientRect(), caixa = el => { const b = el.getBoundingClientRect(); return { x: b.left - b0.left, y: b.top - b0.top, w: b.width, h: b.height }; };
      est.entra += dt; ctx.lineJoin = 'round';
      const m = caixa(marca), cx = m.x + m.w / 2, cy = m.y + m.h / 2 - 3, alvo = est.giros * Math.PI * 2 + (REDUZ ? .3 : Math.max(-.4, Math.min(.4, Math.sin(s * .55) * .34 + (mouse.dentro ? (mouse.x - cx) / W * .5 : 0))));
      if (REDUZ) est.ry = alvo; else { est.vy += ((alvo - est.ry) * 40 - est.vy * 9) * dt; est.ry += est.vy * dt; }
      const abre = Math.min(1, est.entra / .9);
      if (!est.fora) estrela(ctx, cx, cy, 27 * (est.pousou ? 1 : 1 - (1 - abre) ** 3), est.ry, papel);
      const ativo = botoes.find(b => b.classList.contains('ativa')) ?? botoes[0];
      itens.forEach((i, k) => {
        const on = i.b === ativo, r = caixa(i.b), z = .92; i.cheio.alvo = on ? 1 : 0; mola(i.cheio, dt, 60, 13); i.pulo.alvo = !on && sob === i.b ? 1 : 0; mola(i.pulo, dt, 160, 12); if (!REDUZ && (on || sob === i.b)) i.fase += dt;
        const f = Math.max(0, Math.min(1, i.cheio.v)), e = Math.max(.01, Math.min(1, est.entra / .5 - k * .15)) * z * (1 + i.pulo.v * .12);
        ctx.save(); ctx.translate(r.x + r.w / 2, r.y + 36); ctx.scale(e, e); MINI[k](ctx, papel, FRACO, i.fase, papel); ctx.beginPath(); ctx.rect(-30, 26 - 52 * f, 60, 52 * f); ctx.clip(); MINI[k](ctx, TINTA, papel, i.fase, papel); ctx.restore();
      });
    });
    return { girar: () => { est.giros += 1; }, entrar: () => { est.entra = 0; est.giros += 1; est.pousou = false; }, sair: () => { est.fora = true; }, chegar: () => { est.entra = 0; est.pousou = true; }, pousar: ry => { est.fora = false; est.ry = ry; est.vy = 0; est.giros = 0; }, lugar: () => { const b = marca.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2 - 3, 27]; }, estado: () => itens.map(i => +i.cheio.v.toFixed(2)) };
  }

  function traco(el, frac, cor = '', n = 48) {
    if (el.children.length !== n) el.innerHTML = Array.from({ length: n }, (_, k) => `<i style="--k:${k}"></i>`).join('');
    const on = Math.round(Math.max(0, Math.min(1, frac)) * n);
    requestAnimationFrame(() => [...el.children].forEach((i, k) => { i.className = k < on ? `on ${cor}` : ''; }));
  }

  function azulejos(el, lista) {
    const chave = lista.map(a => a.id).join('|');
    if (el.dataset.chave !== chave) {
      el.dataset.chave = chave;
      el.innerHTML = lista.map((a, i) => `<div class="tile t${a.t ?? i % 3}" data-az="${esc(a.id)}"><i class="tinta"></i><button class="alvo" ${a.attr}></button><span class="ok" aria-hidden="true"></span>${a.icone ?? '<svg></svg>'}<div><b></b><span class="nome"></span><span class="mono freq"></span></div>${a.extra ? '<div class="extra"></div>' : ''}</div>`).join('');
    }
    lista.forEach((a, i) => {
      const t = el.children[i], por = (s, v) => { const x = $(s, t); if (x.innerHTML !== v) x.innerHTML = v; };
      por('b', a.num); por('.nome', esc(a.nome)); por('.freq', esc(a.freq ?? '')); por('.ok', a.ok ?? '↗');
      $('.alvo', t).setAttribute('aria-label', `${a.nome} ${a.rotulo ?? ''}`); t.classList.toggle('feito', !!a.on);
      if (a.extra) por('.extra', a.extra);
    });
  }
  document.addEventListener('pointerdown', e => { const t = e.target.closest('[data-az]'), i = t && $('.tinta', t); if (i) { const b = t.getBoundingClientRect(); i.style.left = `${e.clientX - b.left}px`; i.style.top = `${e.clientY - b.top}px`; } }, true);

  const linhas = (vals, rots, atual, fmt, entrada) => { const max = Math.max(...vals, 1); return vals.map((v, i) => `<div class="hl ${i === atual ? 'atual' : ''}"><span class="mono">${fmt(v)}</span><i style="--h:${entrada ? 0 : v / max};--k:${i}" data-h="${v / max}"></i><span class="mono">${rots[i]}</span></div>`).join(''); };
  const subir = el => setTimeout(() => $$('i[data-h]', el).forEach(i => { i.style.setProperty('--h', i.dataset.h); }), 260);

  const base = { estrela, tela, mola, nova, css, linha, ponto, mouseEm, area, espalha, rotulos, poeRot, cores: () => ({ TINTA, APOIO, APAGADO, FRACO, PAPEL }) };
  return { base, barra, abertura, adn, engrenagens, garrafa, roda, moedas, canos, cesta, prancheta, placas, relevo, traco, azulejos, linhas, subir };
})();
