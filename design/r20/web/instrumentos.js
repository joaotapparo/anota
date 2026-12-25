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
    const n = nova(0), mouse = mouseEm(peca), M = 10; let ps = [], pulsos = [], giro = 0, vel = .5, geo = { W: 1 }, alvoSolta = null;
    const meiaHora = x => Math.round(Math.max(0, Math.min(1, (x - M) / (geo.W - M * 2))) * 32) / 32;
    const hora = f => { const m = Math.round(f * 960) + 360; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
    peca.addEventListener('click', e => { if (e.target.closest('button')) return; pulsos.push({ x: (mouse.x - M) / geo.W, v: 1 }, { x: (mouse.x - M) / geo.W, v: -1 }); aoAnotar(hora(meiaHora(mouse.x))); });
    tela($('canvas', peca), (ctx, W, H, dt, s) => {
      geo = { W }; mola(n, dt, 20, 8);
      vel += ((mouse.dentro || soltando() ? 1.5 : .55) - vel) * dt * 2; giro = REDUZ ? .6 : giro + dt * vel;
      pulsos = pulsos.filter(p => (p.x += p.v * dt * .9) < 1.2 && p.x > -.2);
      const topo = 40, pe = H - 60, cy = (topo + pe) / 2, A = Math.min(84, (pe - topo) / 2 - 2), L = W - M * 2, xDe = f => M + Math.max(0, Math.min(1, f)) * L, xn = xDe(n.v), T = Math.PI * 2 / Math.max(150, L / 4.6);
      const sinal = css('--sinal'), papel = css('--papel'), perto = alvoSolta ?? (mouse.dentro ? mouse.x : null);
      const em = x => {
        const vivo = 1 / (1 + Math.exp((xn - x) / 16)); let a = A * (.56 + .4 * vivo);
        pulsos.forEach(p => { a += A * .34 * Math.exp(-((((x - M) / L - p.x) / .035) ** 2)); });
        if (perto != null) a += A * .16 * Math.exp(-(((x - perto) / 44) ** 2));
        const g = x * T - giro; return { a: Math.min(a, A), c: Math.cos(g), z: Math.sin(g) };
      };
      const ocup = x => ps.some(p => x >= xDe(p.f) && x <= xDe(p.fim)), cor = x => ocup(x) || x >= xn ? TINTA : '#b4b0a7';
      const fio = (sg, frente) => {
        let trecho = [];
        const fecha = () => {
          if (trecho.length > 1) {
            ctx.lineCap = 'round'; ctx.lineJoin = 'round';
            if (frente) { ctx.strokeStyle = papel; ctx.lineWidth = 9; ctx.lineCap = 'butt'; ctx.beginPath(); trecho.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.stroke(); ctx.lineCap = 'round'; }
            for (let i = 1; i < trecho.length; i++) { const p = trecho[i - 1], q = trecho[i]; ctx.strokeStyle = cor(q.x); ctx.lineWidth = frente ? 2.6 + 3 * Math.abs(q.z) : 1.4 + .8 * (1 - Math.abs(q.z)); linha(ctx, p.x, p.y, q.x, q.y); }
          }
          trecho = [];
        };
        for (let x = M; x <= W - M; x += 3) { const e = em(x), z = e.z * sg; if (frente ? z >= -.04 : z < .04) trecho.push({ x, y: cy + e.c * e.a * sg, z }); else fecha(); }
        fecha();
      };
      fio(1, false); fio(-1, false);
      ps.forEach(p => { const a = xDe(p.f), b = xDe(p.fim); ctx.fillStyle = TINTA; ctx.beginPath(); for (let x = a; x <= b; x += 2) { const e = em(x), y = cy - Math.abs(e.c) * e.a; x === a ? ctx.moveTo(x, y) : ctx.lineTo(x, y); } for (let x = b; x >= a; x -= 2) { const e = em(x); ctx.lineTo(x, cy + Math.abs(e.c) * e.a); } ctx.closePath(); ctx.fill(); });
      for (let x = M + 4; x <= W - M; x += 8) { const e = em(x), o = ocup(x), h = Math.abs(e.c) * e.a - (o ? 5 : 0); if (h < 1) continue; ctx.strokeStyle = o ? papel : cor(x); ctx.globalAlpha = o ? .6 : .5 + .5 * Math.abs(e.c); ctx.lineWidth = o ? 1.2 : 1.6; linha(ctx, x, cy - h, x, cy + h); }
      ctx.globalAlpha = 1; fio(1, true); fio(-1, true);
      ctx.font = `11px ${css('--mono')}`; ctx.textBaseline = 'middle'; ctx.textAlign = 'center'; ctx.lineWidth = 1;
      for (let k = 0; k <= 32; k++) { const x = xDe(k / 32), cheia = k % 4 === 0; ctx.strokeStyle = cheia ? TINTA : APAGADO; linha(ctx, x, H - 20, x, H - (cheia ? 13 : 16)); if (cheia && Math.abs(x - xn) > 44 && (perto == null || Math.abs(x - xDe(meiaHora(perto))) > 44)) { ctx.fillStyle = APOIO; ctx.textAlign = k === 0 ? 'left' : k === 32 ? 'right' : 'center'; ctx.fillText(`${String(6 + k / 2).padStart(2, '0')}H`, k === 0 ? 0 : k === 32 ? W : x, H - 5); } }
      const lados = [ps.filter((_, i) => i % 2 === 0), ps.filter((_, i) => i % 2)];
      lados.forEach((g, baixo) => {
        g.forEach(p => { p.x = (xDe(p.f) + xDe(p.fim)) / 2; p.y = p.x; }); espalha(g, 150, 6, W - 132);
        g.forEach(p => { const e = em(p.x), dir = baixo ? 1 : -1, y0 = cy + dir * (Math.abs(e.c) * e.a + 3), yl = baixo ? H - 48 : 22, junto = Math.abs(p.ry - p.x) < 2; ctx.strokeStyle = TINTA; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(p.x, y0); if (junto) ctx.lineTo(p.x, yl + dir * 8); else if (p.x > p.ry && p.x < p.ry + 130) ctx.lineTo(p.x, baixo ? H - 60 : 36); else { ctx.lineTo(p.x, yl - dir * 14); ctx.lineTo(p.ry, yl); } ctx.stroke(); if (p.el) p.el.style.transform = `translate(${(p.ry + (junto ? 8 : 0)).toFixed(1)}px, ${baixo ? H - 60 : 0}px)`; });
      });
      if (perto != null) { const f = meiaHora(perto), x = xDe(f); ctx.setLineDash([2, 4]); ctx.strokeStyle = TINTA; linha(ctx, x, topo - 6, x, H - 20); ctx.setLineDash([]); if (Math.abs(x - xn) > 44) { ctx.fillStyle = TINTA; ctx.textAlign = x < 60 ? 'left' : x > W - 60 ? 'right' : 'center'; ctx.fillText(`+ ${hora(f)}`, x < 60 ? 0 : x > W - 60 ? W : x, H - 5); } }
      const e = em(xn); ctx.strokeStyle = sinal; ctx.lineWidth = 2; linha(ctx, xn, cy - A - 6, xn, H - 13); ponto(ctx, xn, cy + Math.cos(s * 1.2) * A * .86, 8, sinal);
      ctx.fillStyle = css('--sinal-texto'); ctx.textAlign = xn < 40 ? 'left' : xn > W - 40 ? 'right' : 'center'; ctx.fillText('AGORA', xn < 40 ? 0 : xn > W - 40 ? W : xn, H - 5); ctx.textAlign = 'left';
    });
    return { por: (f, lista, entrada) => { n.alvo = f; if (entrada && !REDUZ) { n.v = 0; n.d = 0; } ps = lista.sort((a, b) => a.f - b.f); rotulos($('.rots20', peca), ps); }, pulso: () => pulsos.push({ x: n.v, v: 1 }, { x: n.v, v: -1 }), valor: () => n.v, horaEm: cx => hora(meiaHora(cx - peca.getBoundingClientRect().left)), mira: cx => { alvoSolta = cx == null ? null : cx - peca.getBoundingClientRect().left; } };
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

  function onda(cv) {
    const n = nova(0); let pulsos = [];
    tela(cv, (ctx, W, H, dt, s) => {
      n.v += (n.alvo - n.v) * (REDUZ ? 1 : Math.min(1, dt * 3.5));
      pulsos = pulsos.filter(p => (p.x += dt * .75) < 1.3);
      const m = Math.min(46, W * .09), L = W - m * 2, voltas = Math.max(8, Math.round(L / 34));
      const y = x => { let a = H * .2; pulsos.forEach(p => { a += H * .2 * Math.exp(-(((x / L - p.x) / .06) ** 2)); }); return H / 2 + Math.sin(x / L * Math.PI * 2 * voltas - s * 1.6) * Math.min(a, H * .4); };
      const corte = n.v * L, traco = (de, ate) => { ctx.beginPath(); for (let x = de; x <= ate; x++) x === de ? ctx.moveTo(m + x, y(x)) : ctx.lineTo(m + x, y(x)); ctx.stroke(); };
      ctx.lineCap = ctx.lineJoin = 'round'; ctx.strokeStyle = '#75736c'; ctx.lineWidth = 1.4; ctx.setLineDash([.5, 4.5]); traco(corte, L); ctx.setLineDash([]);
      ctx.strokeStyle = '#161616'; ctx.lineWidth = 2; if (corte > 1) traco(0, corte);
      ctx.fillStyle = css('--sinal'); ctx.beginPath(); ctx.arc(m + corte, y(corte), 9, 0, 6.3); ctx.fill();
    });
    return { ir: f => { n.alvo = f; }, pulso: () => pulsos.push({ x: -.1 }), valor: () => n.v };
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

  return { adn, roda, moedas, cordas, onda, traco, azulejos, linhas, subir };
})();
