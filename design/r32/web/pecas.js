window.P32 = (() => {
  'use strict';
  const { $, REDUZ } = window.R11, { tela, mola, nova, css, linha, ponto, mouseEm, area, espalha, rotulos, poeRot, cores } = window.R20.base;
  const T2 = Math.PI * 2, preso = v => Math.max(0, Math.min(1, v));
  const traca = (ctx, ps, cor, l = 1.4, fecha = true) => { ctx.beginPath(); ps.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); if (fecha) ctx.closePath(); ctx.strokeStyle = cor; ctx.lineWidth = l; ctx.stroke(); };
  const fio = (ctx, x, p, xf) => { ctx.strokeStyle = cores().TINTA; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, p.y); ctx.lineTo(xf - 12, p.y); ctx.lineTo(xf, p.ry); ctx.stroke(); };
  const casa = (antes, lista, novo) => lista.map(l => ({ ...novo(l), ...(antes.find(a => a.id === l.id) ?? {}), ...l, y: 0, ry: 0 }));

  function escada(peca) {
    let ps = [], giro = 0, impulso = 0; const mouse = mouseEm(peca), bola = nova(0), pulo = nova(0), cx = 94, R = 84, V = .27, ang = T2 / 11;
    peca.addEventListener('click', e => { if (!e.target.closest('button')) impulso = 5; });
    tela($('canvas', peca), (ctx, W, H, dt) => {
      const { TINTA, PAPEL } = cores(), sinal = css('--sinal'), N = ps.length; if (!N) return;
      impulso *= Math.exp(-dt * 1.5); giro = REDUZ ? .5 : giro + dt * (.16 + impulso);
      const K = Math.max(3, Math.round(30 / N)), total = N * K, chao = H - 34, h = (chao - 66) / total, e = Math.min(9, h * .5), corr = 26;
      ps.forEach(p => { mola(p.cheio, dt, 60, 11); mola(p.sai, dt, 90, 12); }); mola(bola, dt, 30, 7); mola(pulo, dt, 120, 9);
      const lado = [];
      ps.forEach((p, i) => { p.y = chao - (i + .5) * K * h; p.sai.alvo = mouse.dentro && Math.abs(mouse.y - p.y) < K * h / 2 ? 1 : 0; for (let k = 0; k < K; k++) { const j = i * K + k, a = j * ang + giro; lado.push({ p, j, k, a, y: chao - j * h, z: Math.sin(a + ang / 2) }); } });
      const em = (a, r, y) => [cx + Math.cos(a) * r, y + Math.sin(a) * r * V];
      const corrimao = d => { const m = d.a + ang / 2, r = R + d.p.sai.v * 7, A = em(m, r - 3, d.y), B = em(m + ang, r - 3, d.y - h); ctx.globalAlpha = d.z > 0 ? 1 : .45; ctx.strokeStyle = TINTA; ctx.lineWidth = 1; linha(ctx, ...A, A[0], A[1] - corr); if (d.j < total - 1) { ctx.lineWidth = 1.6; linha(ctx, A[0], A[1] - corr, B[0], B[1] - corr); } ctx.globalAlpha = 1; };
      const degrau = d => {
        const cheio = d.p.cheio.v * K > d.k + .5, cor = cheio ? TINTA : PAPEL, risco = cheio ? PAPEL : TINTA, borda = !cheio && d.p.agora ? sinal : TINTA, r = R + d.p.sai.v * 7, passos = [0, .25, .5, .75, 1].map(f => d.a + f * ang), arco = passos.map(a => em(a, r, d.y)), desce = q => q.map(([x, y]) => [x, y + e]), I = em(d.a, 11, d.y), J = em(d.a + ang, 11, d.y);
        [[I, arco[0]], [arco[4], J], arco].forEach(q => { area(ctx, [...q, ...desce(q).reverse()], cor); traca(ctx, [...q, ...desce(q).reverse()], borda, 1.2); });
        if (d.z > 0) { ctx.strokeStyle = risco; ctx.globalAlpha = .5; ctx.lineWidth = 1; for (let n = 1; n < 10; n++) { const q = em(d.a + n / 10 * ang, r, d.y); linha(ctx, q[0], q[1] + 1, q[0], q[1] + e - 1); } ctx.globalAlpha = 1; }
        const topo = [I, ...arco, J]; area(ctx, topo, cor); traca(ctx, topo, cheio ? PAPEL : borda, d.p.agora && !cheio ? 1.8 : 1.3);
        ctx.strokeStyle = risco; ctx.lineWidth = 1; ctx.globalAlpha = cheio ? .55 : .35; [.25, .5, .75].forEach(f => linha(ctx, ...em(d.a + f * ang, 26, d.y), ...em(d.a + f * ang, r - 4, d.y))); ctx.globalAlpha = 1;
      };
      const pilar = () => { area(ctx, [[cx - 9, 24], [cx + 9, 24], [cx + 9, chao + 8], [cx - 9, chao + 8]], PAPEL); ctx.strokeStyle = TINTA; ctx.lineWidth = 1; for (let n = 0; n < 7; n++) { const a = (n / 7 * Math.PI + giro) % Math.PI; ctx.globalAlpha = .5; linha(ctx, cx + Math.cos(a) * 9, 24, cx + Math.cos(a) * 9, chao + 8); } ctx.globalAlpha = 1; ctx.lineWidth = 1.4; linha(ctx, cx - 9, 24, cx - 9, chao + 8); linha(ctx, cx + 9, 24, cx + 9, chao + 8); ctx.beginPath(); ctx.ellipse(cx, 24, 9, 2.6, 0, 0, T2); ctx.fillStyle = PAPEL; ctx.fill(); ctx.stroke(); };
      ctx.lineJoin = 'round'; ctx.beginPath(); ctx.ellipse(cx, chao + 9, R + 8, (R + 8) * V, 0, 0, T2); ctx.fillStyle = PAPEL; ctx.fill(); ctx.strokeStyle = TINTA; ctx.lineWidth = 1.4; ctx.stroke(); ctx.globalAlpha = .4; ctx.lineWidth = 1; for (let n = 0; n < 48; n++) { const a = n / 48 * T2 + giro; linha(ctx, cx + Math.cos(a) * R * .94, chao + 9 + Math.sin(a) * R * .94 * V, cx + Math.cos(a) * (R + 6), chao + 9 + Math.sin(a) * (R + 6) * V); } ctx.globalAlpha = 1;
      lado.sort((a, b) => a.z - b.z); lado.filter(d => d.z <= 0).forEach(d => { corrimao(d); degrau(d); }); pilar();
      const naBola = ps.findIndex(p => p.agora), jb = bola.v * total, b = em((jb + .5) * ang + giro, R * .92, chao - jb * h), frente = Math.sin((jb + .5) * ang + giro) > -.5, poe = () => { if (naBola < 0) return; ponto(ctx, b[0], b[1] - 15 - Math.abs(pulo.v) * 16, 9.5, PAPEL); ponto(ctx, b[0], b[1] - 15 - Math.abs(pulo.v) * 16, 8, sinal); };
      if (!frente) poe(); lado.filter(d => d.z > 0).forEach(d => { degrau(d); corrimao(d); }); if (frente) poe();
      const vis = espalha([...ps], 32, 18, H - 16); vis.forEach(p => { poeRot(p); fio(ctx, cx + R + 6 + p.sai.v * 7, p, 204); });
    });
    return { por: (lista, entrada) => { const antes = ps.findIndex(p => p.agora); ps = casa(entrada ? [] : ps, lista, () => ({ cheio: nova(0), sai: nova(0) })); ps.forEach(p => { p.cheio.alvo = p.on ? 1 : 0; }); const i = ps.findIndex(p => p.agora); bola.alvo = i < 0 ? 1 : i / ps.length; if (i !== antes) pulo.d = 9; rotulos($('.rots20', peca), ps); } };
  }

  function chave(peca) {
    let ps = [], gira = 0, vg = 0, impulso = 0; const mouse = mouseEm(peca), aro = nova(0), cx = 88, FUNDO = [26, 14, 30, 20, 28, 12, 24, 30, 16, 26, 14, 22];
    peca.addEventListener('click', e => { if (!e.target.closest('button')) impulso += T2; });
    tela($('canvas', peca), (ctx, W, H, dt, s) => {
      const { TINTA, PAPEL } = cores(), sinal = css('--sinal'), N = ps.length; if (!N) return;
      const alvo = REDUZ ? .45 : impulso + Math.sin(s * .6) * .5 + (mouse.dentro ? (mouse.x - cx) / 420 : 0); if (REDUZ) gira = alvo; else { vg += ((alvo - gira) * 22 - vg * 6) * dt; gira += vg * dt; }
      mola(aro, dt); ps.forEach(p => { mola(p.cheio, dt, 60, 9); mola(p.sai, dt, 90, 12); });
      const c = Math.cos(gira), q = Math.sin(gira), E = 8, em = (x, y, z) => [cx + x * c + z * q, y + (z * c - x * q) * .16], RA = 62, ya = RA + 14, y0 = ya + RA + 8, y1 = H - 26, L = (y1 - y0) / N, esq = -26, dir = 34, cara = c >= 0 ? E : -E;
      const anel = (r, z, n = 48) => Array.from({ length: n }, (_, i) => em(Math.cos(i / n * T2) * r, ya + Math.sin(i / n * T2) * r, z));
      const argola = aro.v > .5, corA = argola ? TINTA : PAPEL, riscoA = argola ? PAPEL : TINTA; ctx.lineJoin = 'round';
      area(ctx, anel(RA, -cara), corA); traca(ctx, anel(RA, -cara), TINTA, 1.3);
      for (let i = 0; i < 96; i++) { const a = i / 96 * T2, b = (i + 1) / 96 * T2, P = (t, z) => em(Math.cos(t) * RA, ya + Math.sin(t) * RA, z); area(ctx, [P(a, -cara), P(b, -cara), P(b, cara), P(a, cara)], corA); if (i % 2) continue; ctx.strokeStyle = riscoA; ctx.globalAlpha = .55; ctx.lineWidth = 1; linha(ctx, ...P(a, -cara), ...P(a, cara)); ctx.globalAlpha = 1; }
      ps.forEach((p, i) => {
        const f = FUNDO[i % FUNDO.length] * Math.max(0, p.cheio.v), a = y0 + i * L, b = a + L, sx = p.sai.v * 4, ponta = i === N - 1 ? 16 : 0, meio = (a + b) / 2, borda = [[dir + sx, a], [dir + sx, a + L * .18], [dir + sx - f, meio - L * .1], [dir + sx - f, meio + L * .1], [dir + sx, b - L * .18], [dir + sx - ponta, b]], forma = [[esq, a], ...borda, ...(ponta ? [[-6, b + 14]] : []), [esq + ponta * .4, b]], cheio = p.cheio.v > .5, cor = cheio ? TINTA : PAPEL, risco = cheio ? PAPEL : TINTA, contorno = p.agora ? sinal : TINTA;
        p.y = meio; p.sai.alvo = mouse.dentro && Math.abs(mouse.y - meio) < L / 2 ? 1 : 0;
        const F = z => forma.map(([x, y]) => em(x, y, z)); area(ctx, F(-cara), cor); traca(ctx, F(-cara), contorno, 1.2);
        forma.forEach((v, k) => { const w = forma[(k + 1) % forma.length]; if (v[1] === w[1]) return; const quad = [em(...v, -cara), em(...w, -cara), em(...w, cara), em(...v, cara)]; area(ctx, quad, cor); traca(ctx, quad, contorno, 1); ctx.strokeStyle = risco; ctx.globalAlpha = .55; const n = Math.max(1, Math.round(Math.hypot(w[0] - v[0], w[1] - v[1]) / 6)); for (let m = 1; m < n; m++) { const x = v[0] + (w[0] - v[0]) * m / n, y = v[1] + (w[1] - v[1]) * m / n; linha(ctx, ...em(x, y, -cara), ...em(x, y, cara)); } ctx.globalAlpha = 1; });
      });
      ps.forEach((p, i) => {
        const f = FUNDO[i % FUNDO.length] * Math.max(0, p.cheio.v), a = y0 + i * L, b = a + L, sx = p.sai.v * 4, ponta = i === N - 1 ? 16 : 0, meio = (a + b) / 2, cheio = p.cheio.v > .5, cor = cheio ? TINTA : PAPEL, risco = cheio ? PAPEL : TINTA, G = v => v.map(([x, y]) => em(x, y, cara)), forma = G([[esq, a], [dir + sx, a], [dir + sx, a + L * .18], [dir + sx - f, meio - L * .1], [dir + sx - f, meio + L * .1], [dir + sx, b - L * .18], [dir + sx - ponta, b], ...(ponta ? [[-6, b + 14]] : []), [esq + ponta * .4, b]]);
        area(ctx, forma, cor); traca(ctx, forma, p.agora ? sinal : cheio ? PAPEL : TINTA, p.agora ? 2 : 1.4);
        ctx.strokeStyle = risco; ctx.lineWidth = 1; ctx.globalAlpha = cheio ? .55 : .35; for (let y = a + 6; y < b - 3; y += 6) linha(ctx, ...em(1, y, cara), ...em(dir - f - 4, y, cara)); ctx.globalAlpha = 1; ctx.lineWidth = 1.3; [-16, -7].forEach(x => linha(ctx, ...em(x, a, cara), ...em(x, b, cara)));
      });
      area(ctx, [em(-15, ya + RA - 8, cara), em(15, ya + RA - 8, cara), em(34, y0, cara), em(-26, y0, cara)], corA); traca(ctx, [em(-15, ya + RA - 4, cara), em(-26, y0, cara), em(34, y0, cara), em(15, ya + RA - 4, cara)], TINTA, 1.4);
      area(ctx, anel(RA, cara), corA); traca(ctx, anel(RA, cara), argola ? PAPEL : TINTA, 1.4); ctx.strokeStyle = riscoA; ctx.lineWidth = 1; ctx.globalAlpha = .5; for (let i = 0; i < 60; i++) { const a = i / 60 * T2; linha(ctx, ...em(Math.cos(a) * 34, ya + Math.sin(a) * 34, cara), ...em(Math.cos(a) * 54, ya + Math.sin(a) * 54, cara)); } ctx.globalAlpha = 1;
      area(ctx, anel(25, cara), PAPEL); traca(ctx, anel(25, cara), TINTA, 1.4);
      const vis = espalha([...ps], 32, 18, H - 16); vis.forEach(p => { poeRot(p); fio(ctx, cx + Math.abs(c) * 36 + Math.abs(q) * E + 6, p, 204); });
    });
    return { por: (lista, entrada) => { ps = casa(entrada ? [] : ps, lista, () => ({ cheio: nova(0), sai: nova(0) })); ps.forEach(p => { p.cheio.alvo = p.on ? 1 : 0; }); aro.alvo = ps.every(p => p.on) ? 1 : 0; rotulos($('.rots20', peca), ps); } };
  }

  function gaveta(peca, aoEscolher) {
    let ps = []; const mouse = mouseEm(peca);
    peca.addEventListener('click', e => { if (e.target.closest('button')) return; const p = ps.find(p => p.sob); if (p) aoEscolher(p.id); });
    tela($('canvas', peca), (ctx, W, H, dt, s) => {
      const { TINTA, PAPEL } = cores(), N = ps.length; ctx.lineJoin = 'round';
      const frente = H - 138, fx = 6, fw = 168, passo = Math.min(84, (frente - 64) / Math.max(1, N)), prof = N * 3 + 8, alto = N * passo;
      let sob = null; if (mouse.dentro && mouse.x < 200) for (let i = 0; i < N; i++) if (mouse.y > frente - 6 - (i + 1) * passo && mouse.y < frente - 6 - i * passo) sob = i;
      traca(ctx, [[fx, frente], [fx + prof, frente - alto - 4], [fx + prof + 146, frente - alto - 4], [fx + fw, frente]], TINTA, 1.3); area(ctx, [[fx, frente], [fx + prof, frente - alto - 4], [fx + prof, frente - alto + 16], [fx, frente + 20]], PAPEL);
      for (let i = N - 1; i >= 0; i--) {
        const p = ps[i]; mola(p.sobe, dt, 90, 10); mola(p.cheio, dt, 60, 11); mola(p.cai, dt, 60, 10); p.sob = sob === i; p.sobe.alvo = p.sel ? 1 : p.sob ? .45 : 0;
        const cheio = p.cheio.v > .5, cor = p.alerta && !cheio ? css('--sinal') : cheio ? TINTA : PAPEL, claro = cor !== PAPEL, risco = claro ? PAPEL : TINTA, x = fx + 8 + i * 3, w = 148 - i * 1.5, y = frente + 6 - (i + 1) * passo + 14 - p.sobe.v * 22 - (1 - p.cai.v) * (H + 40) + (REDUZ ? 0 : Math.sin(s * 1.1 + i * .9) * 1.4), aba = x + 6 + (i % 3) * 46, pe = frente + 30, g = 7;
        const lado = [[x + w, y], [x + w + g, y - 4], [x + w + g, pe - 4], [x + w, pe]]; area(ctx, lado, cor); traca(ctx, lado, claro ? PAPEL : TINTA, 1.1);
        ctx.strokeStyle = risco; ctx.globalAlpha = .55; ctx.lineWidth = 1; for (let k = y + 6; k < pe; k += 6) linha(ctx, x + w + 1, k, x + w + g - 1, k - 3.6);
        ctx.globalAlpha = 1; const f = [[x, y], [aba, y], [aba + 5, y - 14], [aba + 43, y - 14], [aba + 48, y], [x + w, y], [x + w, pe], [x, pe]]; area(ctx, f, cor); traca(ctx, f, claro ? PAPEL : TINTA, 1.4);
        ctx.strokeStyle = risco; ctx.lineWidth = 1; ctx.globalAlpha = claro ? .5 : .3; for (let k = x + 7; k < x + w - 2; k += 7) linha(ctx, k, y + 6, k, pe); ctx.globalAlpha = 1; ctx.lineWidth = 1.2; linha(ctx, aba + 11, y - 7, aba + 37, y - 7);
        p.x = x + w + g; p.y = y + 8;
      }
      const g = 12, y = frente, b = H - 14, lateral = [[fx + fw, y], [fx + fw + g, y - 7], [fx + fw + g, b - 7], [fx + fw, b]]; area(ctx, lateral, PAPEL); traca(ctx, lateral, TINTA, 1.4); ctx.strokeStyle = TINTA; ctx.lineWidth = 1; ctx.globalAlpha = .5; for (let k = y + 7; k < b; k += 6) linha(ctx, fx + fw + 1, k, fx + fw + g - 1, k - 6); ctx.globalAlpha = 1;
      const topo = [[fx, y], [fx + g, y - 7], [fx + fw + g, y - 7], [fx + fw, y]]; area(ctx, topo, PAPEL); traca(ctx, topo, TINTA, 1.3); area(ctx, [[fx, y], [fx + fw, y], [fx + fw, b], [fx, b]], TINTA); ctx.strokeStyle = PAPEL; ctx.globalAlpha = .4; for (let k = fx + 7; k < fx + fw - 3; k += 7) linha(ctx, k, y + 7, k, b - 7); ctx.globalAlpha = 1;
      area(ctx, [[fx + 48, y + 22], [fx + 120, y + 22], [fx + 120, y + 48], [fx + 48, y + 48]], PAPEL); traca(ctx, [[fx + 52, y + 26], [fx + 116, y + 26], [fx + 116, y + 44], [fx + 52, y + 44]], TINTA, 1); ctx.fillStyle = TINTA; ctx.font = `500 11px ${css('--mono')}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('VAGAS', fx + 84, y + 35.5); ctx.textAlign = 'left';
      area(ctx, [[fx + 54, y + 70], [fx + 114, y + 70], [fx + 108, y + 88], [fx + 60, y + 88]], PAPEL); ctx.strokeStyle = TINTA; ctx.lineWidth = 1; [75, 79, 83].forEach(k => linha(ctx, fx + 62, y + k, fx + 106, y + k));
      const vis = espalha([...ps], 34, 18, H - 60); vis.forEach(p => { poeRot(p); if (p.cai.v > .7) fio(ctx, p.x + 3, p, 206); });
    });
    return { por: (lista, entrada) => { ps = casa(entrada ? [] : ps, lista, () => ({ sobe: nova(0), cheio: nova(0), cai: nova(1) })); ps.forEach(p => { p.cheio.alvo = p.on ? 1 : 0; }); rotulos($('.rots20', peca), ps); } };
  }

  function fechadura(peca) {
    let ps = [], fase = 0; const mouse = mouseEm(peca), abre = nova(0), CORTE = 112;
    tela($('canvas', peca), (ctx, W, H, dt, s) => {
      const { TINTA, PAPEL } = cores(), sinal = css('--sinal'), N = ps.length; if (!N) return; ctx.lineJoin = 'round'; fase += REDUZ ? 0 : dt * .5; mola(abre, dt, 30, 7);
      const x0 = 6, x1 = 172, y0 = 22, y1 = H - 12, L = (y1 - y0) / N, r = Math.min(17, L * .3), g = 14, desce = abre.v * 12;
      const caixa = (a, b, dy) => { const lat = [[b, y0 + dy], [b + g, y0 - 10 + dy], [b + g, y1 - 10 + dy], [b, y1 + dy]], topo = [[a, y0 + dy], [a + g, y0 - 10 + dy], [b + g, y0 - 10 + dy], [b, y0 + dy]], cara = [[a, y0 + dy], [b, y0 + dy], [b, y1 + dy], [a, y1 + dy]]; [lat, topo, cara].forEach(q => { area(ctx, q, PAPEL); traca(ctx, q, TINTA, 1.5); }); ctx.strokeStyle = TINTA; ctx.lineWidth = 1; ctx.globalAlpha = .4; for (let y = y0 + 6; y < y1; y += 6) linha(ctx, b + 1, y + dy, b + g - 1, y - 9 + dy); ctx.save(); ctx.beginPath(); ctx.rect(a, y0 + dy, b - a, y1 - y0); ctx.clip(); ctx.globalAlpha = .22; for (let y = y0 - 200; y < y1 + 200; y += 7) linha(ctx, a, y + dy, b, y + (a < 50 ? -1 : 1) * (b - a) + dy); ctx.restore(); ctx.globalAlpha = 1; };
      caixa(CORTE, x1, desce); caixa(x0, CORTE, 0);
      const pino = (a, b, y, cheio, cor) => { const f = cheio ? cor ?? TINTA : PAPEL, l = cheio ? PAPEL : TINTA, k = r * .3; ctx.beginPath(); ctx.moveTo(a, y - r); ctx.lineTo(b, y - r); ctx.ellipse(b, y, k, r, 0, -Math.PI / 2, Math.PI / 2); ctx.lineTo(a, y + r); ctx.ellipse(a, y, k, r, 0, Math.PI / 2, -Math.PI / 2); ctx.closePath(); ctx.fillStyle = f; ctx.fill(); ctx.strokeStyle = l; ctx.lineWidth = 1; for (let i = 0; i < 9; i++) { const v = (i / 9 + fase / 3) % 1 * Math.PI - Math.PI / 2; ctx.globalAlpha = .2 + Math.cos(v) * .4; linha(ctx, a + 2, y + Math.sin(v) * r, b + Math.cos(v) * k - 1, y + Math.sin(v) * r); } ctx.globalAlpha = 1; ctx.lineWidth = 1.4; ctx.strokeStyle = cheio && !cor ? PAPEL : TINTA; ctx.beginPath(); ctx.ellipse(b, y, k, r, 0, 0, T2); ctx.stroke(); ctx.strokeStyle = TINTA; linha(ctx, a, y - r, b, y - r); linha(ctx, a, y + r, b, y + r); };
      ps.forEach((p, i) => {
        mola(p.fora, dt, 70, 8); mola(p.sai, dt, 90, 12); const y = y0 + (i + .5) * L, sob = mouse.dentro && Math.abs(mouse.y - y) < L / 2; p.sai.alvo = sob ? 1 : 0; p.y = y;
        const mexe = REDUZ || p.nivel === 2 ? 0 : Math.sin(s * 2 + i * 1.3) * 1.5, m = CORTE + p.fora.v * 30 + mexe - p.sai.v * 5 * (p.nivel === 2 ? 0 : 1), a = m - 44, dy = p.nivel === 2 ? desce : 0, canal = r + 4;
        area(ctx, [[x0 + 8, y - canal], [x1 - 6, y - canal], [x1 - 6, y + canal], [x0 + 8, y + canal]], PAPEL); traca(ctx, [[x0 + 8, y - canal], [x1 - 6, y - canal], [x1 - 6, y + canal], [x0 + 8, y + canal]], TINTA, 1.2);
        const voltas = 6, ini = x0 + 11, vao = (a - 6 - ini) / voltas; ctx.lineWidth = 1.5; ctx.strokeStyle = TINTA; for (let k = 0; k < voltas; k++) { ctx.globalAlpha = .4; linha(ctx, ini + (k + .5) * vao, y + r * .8, ini + (k + 1) * vao, y - r * .8); ctx.globalAlpha = 1; linha(ctx, ini + k * vao, y - r * .8, ini + (k + .5) * vao, y + r * .8); }
        pino(m + 3, Math.min(x1 - 10, m + 46 - p.fora.v * 28), y + dy, p.nivel > 0); pino(a, m, y, p.nivel === 2);
        if (p.nivel < 2 && p.obrigatorio && m > CORTE + 2) { ctx.save(); ctx.beginPath(); ctx.rect(CORTE, y - canal, m - CORTE + 6, canal * 2); ctx.clip(); pino(a, m, y, true, p.nivel === 0 ? sinal : TINTA); ctx.restore(); }
      });
      ctx.setLineDash([5, 4]); ctx.strokeStyle = TINTA; ctx.lineWidth = 1.5; linha(ctx, CORTE, 4, CORTE, H); ctx.setLineDash([]);
      const vis = espalha([...ps], 34, 18, H - 16); vis.forEach(p => { poeRot(p); fio(ctx, x1 + g + 3, p, 206); });
    });
    return { por: (lista, entrada) => { ps = casa(entrada ? [] : ps, lista, () => ({ fora: nova(1), sai: nova(0) })); ps.forEach(p => { p.fora.alvo = [1, .45, 0][p.nivel]; }); abre.alvo = ps.every(p => p.nivel === 2) ? 1 : 0; rotulos($('.rots20', peca), ps); } };
  }
  return { escada, chave, gaveta, fechadura };
})();
