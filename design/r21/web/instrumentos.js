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

  const TINTA = '#161616', APOIO = '#5b5a55', APAGADO = '#c8c5be';
  const linha = (ctx, x1, y1, x2, y2) => { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); };
  const ponto = (ctx, x, y, r, cor) => { ctx.beginPath(); ctx.arc(x, y, r, 0, 6.3); ctx.fillStyle = cor; ctx.fill(); };
  const mouseEm = el => { const m = { x: 0, y: 0, dentro: false }; el.addEventListener('pointermove', e => { const b = el.getBoundingClientRect(); m.x = e.clientX - b.left; m.y = e.clientY - b.top; m.dentro = true; }); el.addEventListener('pointerleave', () => { m.dentro = false; }); return m; };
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
    const n = nova(0), mouse = mouseEm(peca), M = 12, cx = 102, A = 62; let ps = [], pulsos = [], giro = 0, vel = .5, alto = 1, alvoSolta = null, temAgora = true;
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
      const ocup = y => ps.some(p => !p.agora && y >= yDe(p.f) && y <= yDe(p.fim)), cor = y => ocup(y) || y >= yn ? TINTA : '#b4b0a7';
      const fio = (sg, frente) => {
        let tr = [];
        const fecha = () => {
          if (tr.length > 1) {
            ctx.lineJoin = 'round';
            if (frente) { ctx.strokeStyle = papel; ctx.lineWidth = 9; ctx.lineCap = 'butt'; ctx.beginPath(); tr.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.stroke(); }
            ctx.lineCap = 'round';
            for (let i = 1; i < tr.length; i++) { const p = tr[i - 1], q = tr[i]; ctx.strokeStyle = cor(q.y); ctx.lineWidth = frente ? 2.6 + 3 * Math.abs(q.z) : 1.4 + .8 * (1 - Math.abs(q.z)); linha(ctx, p.x, p.y, q.x, q.y); }
          }
          tr = [];
        };
        for (let y = M; y <= H - M; y += 3) { const e = em(y), z = e.z * sg; if (frente ? z >= -.04 : z < .04) tr.push({ y, x: cx + e.c * e.a * sg, z }); else fecha(); }
        fecha();
      };
      fio(1, false); fio(-1, false);
      ps.filter(p => !p.agora).forEach(p => { const a = yDe(p.f), b = yDe(p.fim); ctx.fillStyle = TINTA; ctx.beginPath(); for (let y = a; y <= b; y += 2) { const e = em(y), x = cx - Math.abs(e.c) * e.a; y === a ? ctx.moveTo(x, y) : ctx.lineTo(x, y); } for (let y = b; y >= a; y -= 2) { const e = em(y); ctx.lineTo(cx + Math.abs(e.c) * e.a, y); } ctx.closePath(); ctx.fill(); });
      ctx.lineCap = 'butt';
      for (let y = M + 4; y <= H - M; y += 8) { const e = em(y), o = ocup(y), h = Math.abs(e.c) * e.a - (o ? 5 : 0); if (h < 1) continue; ctx.strokeStyle = o ? papel : cor(y); ctx.globalAlpha = o ? .6 : .5 + .5 * Math.abs(e.c); ctx.lineWidth = o ? 1.2 : 1.6; linha(ctx, cx - h, y, cx + h, y); }
      ctx.globalAlpha = 1; fio(1, true); fio(-1, true); ctx.lineCap = 'butt';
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
    const sob = () => gs.find(g => g.x != null && Math.hypot(mouse.x - g.x, mouse.y - g.y) < g.r.v + 6);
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
      const cheia = g => !algum || g.ativa;
      gs.forEach(g => { const m = k * 2, c = g.atraso ? sinal : TINTA; forma(ctx, g.x + 5, g.y + 6, g.r.v, g.N, g.a, m); ctx.fillStyle = cheia(g) ? c : papel; ctx.globalAlpha = cheia(g) ? .5 : 1; ctx.fill(); ctx.globalAlpha = 1; if (!cheia(g)) { ctx.strokeStyle = APAGADO; ctx.lineWidth = 1; ctx.stroke(); } });
      gs.forEach(g => {
        const r = Math.max(1, g.r.v), m = k * 2, c = g.atraso ? sinal : TINTA, on = cheia(g); forma(ctx, g.x, g.y, r, g.N, g.a, m); ctx.fillStyle = on ? c : papel; ctx.fill(); ctx.strokeStyle = on ? papel : c; ctx.lineWidth = 1.2; ctx.stroke();
        const traço = on ? papel : c, miolo = r * .4, ini = r * .5, fim = r - m * 1.5, nT = 48; ctx.strokeStyle = traço;
        for (let j = 0; j < nT; j++) { const a = g.a + j / nT * Math.PI * 2, feito = j / nT < g.frac; ctx.globalAlpha = feito ? 1 : .32; ctx.lineWidth = feito ? 2 : 1.1; linha(ctx, g.x + Math.cos(a) * ini, g.y + Math.sin(a) * ini, g.x + Math.cos(a) * fim, g.y + Math.sin(a) * fim); }
        ctx.globalAlpha = 1; ponto(ctx, g.x, g.y, miolo, papel); if (!on) { ctx.beginPath(); ctx.arc(g.x, g.y, miolo, 0, 6.3); ctx.lineWidth = 1.2; ctx.stroke(); }
        ctx.fillStyle = g.atraso ? css('--sinal-texto') : TINTA; ctx.font = `500 ${Math.round(Math.max(13, r * .4))}px Geist, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(g.abertas, g.x, g.y + 1); ctx.textAlign = 'left';
      });
      const ord = gs.slice(); ord.forEach(g => { g.yg = g.y; }); const vis = ord.map(g => { g.cy = g.y; return g; }); vis.forEach(g => { g.y = g.cy; }); espalha(vis, 42, 18, H - 18);
      vis.forEach(g => { poeRot(g); ctx.strokeStyle = TINTA; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(g.x + g.r.v + k * 2 + 5, g.cy); ctx.lineTo(Math.max(g.x + g.r.v + k * 2 + 5, 190), g.cy); ctx.lineTo(200, g.ry); ctx.stroke(); });
    });
    return { por: (lista, entrada) => { gs = lista.map(l => { const a = gs.find(g => g.id === l.id), r = a && !entrada ? a.r : nova(0); return { ...l, N: 9 + Math.min(12, l.abertas) * 3, r }; }); rotulos($('.rots20', peca), gs); if (entrada) impulso = 4; }, pulso: () => { impulso = 7; }, estado: () => gs.map(g => [g.id, g.abertas, g.N]) };
  }

  function garrafa(peca, { aoBeber }) {
    const n = nova(0), mouse = mouseEm(peca), cx = 96; let marcas = [], ritmo = 0, giro = 0, amp = 1.6, tomb = 0, gotas = [], aneis = [];
    const suave = t => t * t * (3 - 2 * t);
    const R = u => u < .06 ? 80 + 6 * Math.sqrt(1 - (1 - u / .06) ** 2) : u < .52 ? 86 : u < .8 ? 86 - 54 * suave((u - .52) / .28) : u < .95 ? 32 : 32 + 8 * suave((u - .95) / .05);
    peca.addEventListener('click', e => { if (!e.target.closest('button')) aoBeber(); });
    tela($('canvas', peca), (ctx, W, H, dt, s) => {
      mola(n, dt, 30, 6); giro += REDUZ ? 0 : dt * (mouse.dentro ? .7 : .28); amp += (1.6 - amp) * dt * 1.3; tomb += ((mouse.dentro ? (mouse.x - cx) / 100 : 0) * 9 - tomb) * dt * 4;
      const azul = css('--eletrico'), papel = css('--papel'), sinal = css('--sinal'), Y = u => H - 24 - u * (H - 48), ry = u => R(u) * .23, uDe = f => Math.max(0, Math.min(1.16, f)) * .8, nv = uDe(n.v), passos = 220;
      const perfil = (a, b, lado) => Array.from({ length: passos + 1 }, (_, i) => { const u = a + (b - a) * i / passos; return [cx + lado * R(u), Y(u)]; });
      const nivelY = (u, th) => Y(u) + Math.cos(th) * ry(u) + Math.sin(th) * tomb + (REDUZ ? 0 : Math.sin(th * 3 + s * 2.4) * amp * .6 + Math.sin(th * 2 - s * 1.7) * amp * .5);
      const meridiano = (th, a, b, agua) => { ctx.beginPath(); for (let i = 0; i <= 40; i++) { const u = a + (b - a) * i / 40, x = cx + Math.sin(th) * R(u), y = agua && i === 40 ? nivelY(b, th) : Y(u) + Math.cos(th) * ry(u); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); };
      ctx.lineWidth = 1; ctx.strokeStyle = '#a5a299';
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
      const N = ds.length, passo = Math.PI * 2 / N, R = raio = H / 2 - 4, cy = H / 2, giro = pos + (REDUZ ? 0 : Math.sin(s * .8) * .11), x0 = 26, rx = 18, LM = Math.min(176, W - 100), sinal = css('--sinal'), azul = css('--eletrico'), papel = css('--papel');
      const Y = (a, r = R) => cy + Math.sin(a) * r, X = a => rx * Math.cos(a);
      ctx.strokeStyle = TINTA;
      for (let k = 0; k < N * 5; k++) { const a = volta(k / 5 - giro) * passo, c = Math.cos(a); if (c < .02) continue; ctx.globalAlpha = .25 + .75 * c; ctx.lineWidth = 1.4; const x = x0 + X(a) - 26, l = k % 5 ? 7 : 13; linha(ctx, x, Y(a), x + l, Y(a)); }
      ctx.globalAlpha = 1; ctx.textBaseline = 'middle';
      ds.map((d, i) => { mola(d.h, dt, 40, 8); return { d, i, a: volta(i - giro) * passo }; }).filter(o => Math.cos(o.a) > .03).sort((p, q) => Math.cos(p.a) - Math.cos(q.a)).forEach(({ d, i, a }) => {
        const c = Math.cos(a), m = passo * .43, a1 = a - m, a2 = a + m, y1 = Y(a1), y2 = Y(a2), foco = Math.max(0, 1 - Math.abs(volta(i - pos)) / .8), len = 34 + d.h.v * LM + foco * 8, xa = x0 + X(a), xb = xa + len, alt = y2 - y1, cor = d.tipo === 'hoje' ? sinal : d.tipo === 'entra' ? azul : TINTA, cheio = d.tipo !== 'vem' && d.tipo !== 'nada', e1 = Y(a1, R - 22), e2 = Y(a2, R - 22);
        ctx.beginPath(); ctx.moveTo(xb, y1); ctx.lineTo(xb + 7, e1); ctx.lineTo(xb + 7, e2); ctx.lineTo(xb, y2); ctx.closePath(); ctx.fillStyle = cheio ? cor : papel; ctx.globalAlpha = cheio ? .62 : 1; ctx.fill(); ctx.globalAlpha = 1; ctx.strokeStyle = cheio ? papel : d.tipo === 'nada' ? '#b4b0a7' : TINTA; ctx.lineWidth = 1; ctx.stroke();
        ctx.beginPath(); ctx.rect(xa, y1, len, alt); ctx.fillStyle = cheio ? cor : papel; ctx.fill(); if (!cheio) { ctx.lineWidth = d.tipo === 'nada' ? 1 : 1.5; ctx.stroke(); }
        ctx.strokeStyle = cheio ? papel : d.tipo === 'nada' ? 'transparent' : TINTA; ctx.lineWidth = 1.2; ctx.globalAlpha = cheio ? .55 : .8; for (let x = xa + 38; x < xb - 3; x += 6) linha(ctx, x, y1 + alt * .16, x, y2 - alt * .16); ctx.globalAlpha = 1;
        if (alt > 13) { ctx.fillStyle = cheio ? '#fff' : d.tipo === 'nada' ? APOIO : TINTA; ctx.font = `500 ${Math.round(11 + 9 * Math.max(0, c - .5) * 2 * (.6 + .4 * foco))}px Geist, sans-serif`; ctx.textAlign = 'center'; ctx.fillText(d.dia, xa + 18, (y1 + y2) / 2 + 1); ctx.textAlign = 'left'; }
        if (alt > 15 && d.rot) { ctx.font = `${foco > .5 ? '500 13px' : '11px'} ${css('--mono')}`; ctx.fillStyle = d.tipo === 'hoje' ? css('--sinal-texto') : d.tipo === 'entra' ? css('--eletrico-texto') : foco > .5 ? TINTA : APOIO; ctx.fillText(d.rot, xb + 14, (y1 + y2) / 2 + 1); }
      });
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
          ctx.fillStyle = c.cor; ctx.beginPath(); ctx.moveTo(x0 - R, t); ctx.lineTo(x0 - R, b); ctx.ellipse(x0, b, R, ry, 0, Math.PI, 0, true); ctx.lineTo(x0 + R, t); ctx.ellipse(x0, t, R, ry, 0, 0, Math.PI, true); ctx.closePath(); ctx.fill();
          ctx.strokeStyle = '#e7e4de'; ctx.lineWidth = 1.2; const g = fase * (i % 2 ? -1 : 1);
          for (let k = 0; k < 72; k++) { const a = (k / 72 * Math.PI * 2 + g) % (Math.PI * 2), cz = Math.cos(a); if (cz < .06) continue; ctx.globalAlpha = .18 + cz * .5; const x = x0 + Math.sin(a) * R, yy = cz * ry; linha(ctx, x, t + yy + 3, x, b + yy - 2); }
          ctx.globalAlpha = 1; ctx.beginPath(); ctx.ellipse(x0, t, R, ry, 0, 0, 6.3); ctx.fillStyle = c.cor; ctx.fill(); ctx.strokeStyle = '#e7e4de'; ctx.lineWidth = 1.5; ctx.stroke();
          ctx.globalAlpha = .5; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(x0, t, R * .84, ry * .8, 0, 0, 6.3); ctx.stroke(); ctx.globalAlpha = 1;
        }
        y = topo - (c.vivo ? 9 : 0);
      });
      const vis = cs.filter(c => { if (c.el) c.el.style.opacity = c.vivo && c.cai.v > .6 ? 1 : 0; return c.vivo; }); espalha(vis, 34, 20, H - 16); ctx.strokeStyle = TINTA; ctx.lineWidth = 1;
      vis.forEach(c => { poeRot(c); if (c.cai.v > .6) { ctx.beginPath(); ctx.moveTo(cx + R + c.sobe + 3, c.y); ctx.lineTo(cx + R + 18, c.ry); ctx.lineTo(cx + R + 24, c.ry); ctx.stroke(); } });
    });
    return { por: (lista, entrada) => { cs = lista.map((l, i) => { const a = cs.find(c => c.txt === l.txt), novo = !a || entrada, h = novo ? nova(l.f) : a.h; h.alvo = l.f; if (novo) h.v = l.f; return { sobe: 0, ...l, h, cai: novo ? nova(1) : a.cai, espera: novo ? .15 + i * .09 : 0 }; }); rotulos($('.rots20', peca), cs); }, soma: () => cs.reduce((t, c) => t + Math.max(0, c.h.v), 0) };
  }

  function cordas(peca) {
    let ps = [], dias = 31, hoje = 0, varre = 9; const mouse = mouseEm(peca), toque = {}, x0 = 30, x1 = 166;
    let antes = -1;
    tela($('canvas', peca), (ctx, W, H, dt, s) => {
      const yDe = d => 12 + (d - 1) / (dias - 1) * (H - 24), passo = (H - 24) / (dias - 1);
      const vAntes = varre; varre += dt * 26;
      if (varre < dias + 2) for (let d = Math.ceil(vAntes); d < varre; d++) toque[d] = 1;
      const sob = mouse.dentro && mouse.x < x1 + 12 ? Math.round((mouse.y - 12) / passo) + 1 : -1;
      if (sob !== antes) { if (sob > 0) toque[sob] = 1; antes = sob; }
      ctx.font = `11px ${css('--mono')}`; ctx.textBaseline = 'middle'; const azul = css('--eletrico'), sinal = css('--sinal');
      for (let d = 1; d <= dias; d++) {
        toque[d] = (toque[d] ?? 0) * Math.exp(-dt * 1.7);
        const p = ps.find(q => q.dia === d), y = yDe(d), futuro = d > hoje, a = REDUZ ? 0 : (p ? (futuro ? p.amp : .9) + toque[d] * 8 : toque[d] * 4), cor = p ? p.entra ? azul : TINTA : APAGADO;
        ctx.strokeStyle = cor; ctx.lineWidth = p ? 2 : 1; ctx.beginPath();
        const voltas = p ? p.voltas : 3; for (let x = x0; x <= x1; x += 2) { const u = (x - x0) / (x1 - x0), yy = y + Math.sin(u * Math.PI * voltas) * Math.cos(s * (7 + d * .23)) * a; x === x0 ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy); } ctx.stroke();
        if (p) { ponto(ctx, x0, y, 4, cor); ponto(ctx, x1, y, 4, cor); }
        if (p || d === 1 || d === 8) { ctx.fillStyle = APOIO; ctx.fillText(String(d).padStart(2, '0'), 4, y); }
      }
      ps.forEach(p => { p.y = yDe(p.dia); }); espalha(ps, 19, 12, H - 12);
      ps.forEach(p => { poeRot(p); ctx.strokeStyle = TINTA; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x1 + 5, p.y); ctx.lineTo(x1 + 14, p.ry); ctx.stroke(); });
      const yh = yDe(Math.min(dias, hoje)); ctx.strokeStyle = sinal; ctx.lineWidth = 2; linha(ctx, x0 - 6, yh, x1 + 6, yh); ponto(ctx, x0 + (x1 - x0) * (.5 + .5 * Math.sin(s * .9)), yh, 8, sinal);
    });
    return { por: (lista, d, h, entrada) => { dias = d; hoje = h; const max = Math.max(...lista.map(l => Math.abs(l.valor)), 1); ps = lista.map((l, i) => ({ ...l, amp: 3 + 9 * Math.sqrt(Math.abs(l.valor) / max), voltas: 5 + i * 2 % 5 })); if (entrada) varre = 0; rotulos($('.rots20', peca), ps); } };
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

  return { adn, engrenagens, garrafa, roda, moedas, cordas, traco, azulejos, linhas, subir };
})();
