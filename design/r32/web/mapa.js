window.P32.mapa = (peca, aoEscolher) => {
  'use strict';
  const { $, REDUZ } = window.R11, { tela, mola, nova, css, linha, area, cores, estrela } = window.R20.base;
  const T2 = Math.PI * 2, caixa = $('.nos32', peca); let mundos = [], nos = [], sel = null, volta = 0;
  const anda = nova(0), abre = [];
  const traca = (ctx, ps, cor, l = 1.4, fecha = true) => { ctx.beginPath(); ps.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); if (fecha) ctx.closePath(); ctx.strokeStyle = cor; ctx.lineWidth = l; ctx.stroke(); };
  tela($('canvas', peca), (ctx, W, H, dt, s) => {
    if (!nos.length) return;
    const { TINTA, APOIO, FRACO, PAPEL } = cores(), sinal = css('--sinal'), SK = 34, G = 14, E = 24, SOBE = Math.min(26, H * .06), D = H - SOBE * 3 - E - 104;
    const peso = mundos.reduce((t, m) => t + m.n + 1.4, 0), util = W - SK - G * 3 - 12; let x = 2; ctx.lineJoin = 'round';
    mola(anda, dt, 26, 8); volta *= Math.exp(-dt * 1.4);
    mundos.forEach((m, i) => { m.w = util * (m.n + 1.4) / peso; m.x = x; m.y = H - 46 - E - i * SOBE; x += m.w + G; mola(abre[i], dt, 50, 9); });
    const em = (m, u, v) => [m.x + u * m.w + v * SK, m.y - v * D];
    nos.forEach(n => { const m = mundos[n.m]; mola(n.cheio, dt, 90, 9); mola(n.sobe, dt, 120, 10); n.sobe.alvo = n.id === sel ? 1 : 0; [n.x, n.y] = em(m, (n.k + .8 + (n.porta ? .45 : 0)) / (m.n + 1), .5 - .33 * Math.cos(n.k * Math.PI / 2)); });
    [...mundos].reverse().forEach(m => {
      const viva = m.aberto, cor = viva ? TINTA : FRACO, A = em(m, 0, 0), B = em(m, 1, 0), C = em(m, 1, 1), F = em(m, 0, 1), d = ([a, b]) => [a, b + E];
      area(ctx, [A, B, C, F], PAPEL); area(ctx, [A, B, d(B), d(A)], m.feito ? TINTA : PAPEL); area(ctx, [B, C, d(C), d(B)], m.feito ? TINTA : PAPEL);
      ctx.save(); ctx.beginPath(); [A, B, C, F].forEach(p => ctx.lineTo(...p)); ctx.clip(); ctx.strokeStyle = cor; ctx.lineWidth = 1; ctx.globalAlpha = .2;
      [[.3, .72], [.74, .28]].forEach(([u, v], q) => { const [cx, cy] = em(m, u, v); for (let r = 1; r < 9; r++) { ctx.beginPath(); for (let a = 0; a <= 40; a++) { const t = a / 40 * T2, z = r * 17 * (1 + .16 * Math.sin(t * 3 + q * 2 + m.n) + .08 * Math.cos(t * 5 + r * .3)); ctx.lineTo(cx + Math.cos(t) * z, cy + Math.sin(t) * z * .62); } ctx.stroke(); } });
      ctx.restore(); ctx.globalAlpha = 1; ctx.strokeStyle = m.feito ? PAPEL : cor; ctx.lineWidth = 1; ctx.globalAlpha = .5;
      for (let k = A[0] + 6; k < B[0]; k += 6) linha(ctx, k, A[1] + 3, k, A[1] + E - 3);
      for (let k = 1; k < 24; k++) { const p = em(m, 1, k / 24); linha(ctx, p[0], p[1] + 3, p[0], p[1] + E - 3); }
      ctx.globalAlpha = 1; traca(ctx, [A, B, C, F], cor, 1.5); traca(ctx, [A, d(A), d(B), B], cor, 1.5, false); traca(ctx, [d(B), d(C), C], cor, 1.5, false);
      ctx.font = `500 11px ${css('--mono')}`; ctx.fillStyle = m.atual ? TINTA : APOIO; ctx.textBaseline = 'top'; ctx.fillText(m.nome.toUpperCase(), A[0], A[1] + E + 9); ctx.fillStyle = APOIO; ctx.font = `400 11px ${css('--mono')}`; ctx.fillText((m.aberto ? `${m.titulo} · ${m.ok}/${m.n - 1}` : `fechado · ${m.n - 1} fases`).toUpperCase(), A[0], A[1] + E + 24);
    });
    ctx.lineCap = 'round';
    nos.forEach((n, i) => { const p = nos[i + 1]; if (!p) return; const feito = n.on && p.on, vivo = n.aberto && p.aberto; ctx.strokeStyle = vivo ? TINTA : FRACO; ctx.lineWidth = feito ? 5 : 2; ctx.setLineDash(feito ? [] : [1, 7]); const mx = (n.x + p.x) / 2; ctx.beginPath(); ctx.moveTo(n.x, n.y); ctx.bezierCurveTo(mx, n.y, mx, p.y, p.x, p.y); ctx.stroke(); });
    ctx.setLineDash([]); ctx.lineCap = 'butt';
    const cadeado = (x, y, cor) => { ctx.strokeStyle = cor; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x - 4, y - 3); ctx.lineTo(x - 4, y - 7); ctx.arc(x, y - 7, 4, Math.PI, 0); ctx.lineTo(x + 4, y - 3); ctx.stroke(); area(ctx, [[x - 6.5, y - 3], [x + 6.5, y - 3], [x + 6.5, y + 6], [x - 6.5, y + 6]], PAPEL); traca(ctx, [[x - 6.5, y - 3], [x + 6.5, y - 3], [x + 6.5, y + 6], [x - 6.5, y + 6]], cor, 1.4); linha(ctx, x, y, x, y + 3); };
    const porta = n => {
      const f = Math.max(0, Math.min(1, n.cheio.v)), cor = n.aberto ? TINTA : FRACO, w = 21, h = 52, x = n.x, y = n.y + 8 - n.sobe.v * 5, g = 9, arco = r => [[x - r, y], ...Array.from({ length: 17 }, (_, k) => { const a = Math.PI + k / 16 * Math.PI; return [x + Math.cos(a) * r, y - h + 22 + Math.sin(a) * r]; }), [x + r, y]];
      const fora = arco(w), tras = fora.map(([a, b]) => [a + g, b - 5]); area(ctx, tras, PAPEL); traca(ctx, tras, cor, 1.3); for (let k = 9; k < fora.length - 1; k++) area(ctx, [fora[k], fora[k + 1], tras[k + 1], tras[k]], PAPEL);
      ctx.strokeStyle = cor; ctx.lineWidth = 1; for (let k = 8; k < fora.length; k++) linha(ctx, ...fora[k], ...tras[k]); for (let k = y - 6; k > y - h + 24; k -= 6) linha(ctx, x + w, k, x + w + g, k - 5);
      area(ctx, fora, PAPEL); traca(ctx, fora, cor, 1.5); const vao = arco(w - 6); area(ctx, vao, n.aberto && f > .1 ? TINTA : PAPEL); traca(ctx, vao, cor, 1.3);
      const L = (w - 6) * 2, c = L * (1 - f * .72), x0 = x - w + 6, topo = y - h + 24; area(ctx, [[x0, y], [x0 + c, y + f * 5], [x0 + c, topo + f * 5], [x0, topo]], PAPEL); traca(ctx, [[x0, y], [x0 + c, y + f * 5], [x0 + c, topo + f * 5], [x0, topo]], cor, 1.2); ctx.globalAlpha = .5; [.25, .5, .75].forEach(q => linha(ctx, x0 + c * q, topo + 2, x0 + c * q, y)); ctx.globalAlpha = 1; if (!n.on) cadeado(x, y - 17, cor);
    };
    [...nos].sort((a, b) => a.y - b.y).forEach(n => {
      if (n.porta) return porta(n);
      const f = n.cheio.v > .5, R = Math.min(18, mundos[0].w / (mundos[0].n + 1) * .46), V = .5, alt = 8, y = n.y - n.sobe.v * 6, cor = n.aberto ? TINTA : FRACO, fundo = f ? TINTA : PAPEL, risco = f ? PAPEL : cor;
      ctx.beginPath(); ctx.moveTo(n.x - R, y); ctx.lineTo(n.x - R, y + alt); ctx.ellipse(n.x, y + alt, R, R * V, 0, Math.PI, 0, true); ctx.lineTo(n.x + R, y); ctx.closePath(); ctx.fillStyle = fundo; ctx.fill(); ctx.strokeStyle = n.agora ? sinal : cor; ctx.lineWidth = n.agora ? 2 : 1.4; ctx.stroke();
      ctx.strokeStyle = risco; ctx.lineWidth = 1; ctx.globalAlpha = .6; for (let k = 1; k < 12; k++) { const a = k / 12 * Math.PI; linha(ctx, n.x + Math.cos(a) * R, y + Math.sin(a) * R * V + 1, n.x + Math.cos(a) * R, y + Math.sin(a) * R * V + alt - 1); } ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.ellipse(n.x, y, R, R * V, 0, 0, T2); ctx.fillStyle = fundo; ctx.fill(); ctx.strokeStyle = n.agora ? sinal : f ? PAPEL : cor; ctx.lineWidth = n.agora ? 2 : 1.4; ctx.stroke();
      if (n.outros) { ctx.strokeStyle = f ? PAPEL : n.agora ? sinal : cor; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(n.x, y, R * .76, R * V * .76, 0, 0, T2); ctx.stroke(); }
      if (!n.aberto) cadeado(n.x, y - 3, cor); else if (f) { ctx.strokeStyle = PAPEL; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(n.x - 6, y); ctx.lineTo(n.x - 2, y + 3.5); ctx.lineTo(n.x + 6, y - 3.5); ctx.stroke(); } else if (!n.agora) { ctx.fillStyle = TINTA; ctx.font = `500 12px ${css('--mono')}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(n.k + 1, n.x, y + .5); ctx.textAlign = 'left'; }
    });
    const v = Math.max(0, Math.min(nos.length - 1, anda.v)), a = nos[Math.floor(v)], b = nos[Math.ceil(v)], r = v % 1, pulo = Math.sin(r * Math.PI) * 26, bx = a.x + (b.x - a.x) * r, by = a.y + (b.y - a.y) * r - 27 - pulo - (REDUZ ? 0 : Math.abs(Math.sin(s * 2.2)) * 5) - (a.porta ? 34 : 0);
    estrela(ctx, bx, by, 25, REDUZ ? .3 : Math.sin(s * .9) * .4 + volta * T2, PAPEL);
    nos.forEach(n => { const t = `translate(${n.x.toFixed(1)}px, ${(n.porta ? n.y - 18 : n.y + 2).toFixed(1)}px) translate(-50%, -50%)`; if (n.el && n.el.style.transform !== t) n.el.style.transform = t; });
  });
  caixa.addEventListener('click', e => { const b = e.target.closest('button'); if (b) aoEscolher(b.dataset.no); });
  return { por: (ms, lista, escolhido, entrada) => {
    mundos = ms.map((m, i) => ({ ...(mundos[i] ?? {}), ...m })); mundos.forEach((_, i) => { abre[i] ??= nova(0); });
    nos = lista.map(l => ({ x: 0, y: 0, cheio: nova(0), sobe: nova(0), ...(entrada ? {} : nos.find(n => n.id === l.id)), agora: false, ...l })); nos.forEach(n => { n.cheio.alvo = n.on ? 1 : 0; }); sel = escolhido;
    const i = nos.findIndex(n => n.agora), alvo = i < 0 ? nos.length - 1 : i; if (alvo !== anda.alvo) volta = 1; anda.alvo = alvo; if (entrada) anda.v = Math.max(0, alvo - 1);
    if (caixa.children.length !== nos.length) caixa.innerHTML = nos.map(n => `<button type="button" data-no="${n.id}"></button>`).join('');
    nos.forEach((n, k) => { n.el = caixa.children[k]; n.el.title = n.nome; n.el.setAttribute('aria-label', `${n.nome}, ${n.on ? 'feita' : n.aberto ? 'aberta' : 'fechada'}`); n.el.setAttribute('aria-pressed', String(n.id === sel)); n.el.classList.toggle('porta', !!n.porta); n.el.classList.toggle('agora', !!n.agora); });
  } };
};
