window.TEMA = (() => {
  'use strict';
  const raiz = document.documentElement, noite = matchMedia('(prefers-color-scheme: dark)'), calmo = matchMedia('(prefers-reduced-motion: reduce)');
  const pedido = new URLSearchParams(location.search).get('tema');
  let modo = ['auto', 'claro', 'escuro'].includes(pedido) ? pedido : 'escuro';
  const atual = () => modo === 'auto' ? (noite.matches ? 'escuro' : 'claro') : modo;
  function marcar() {
    raiz.dataset.tema = atual();
    document.querySelectorAll('[data-tema-modo]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.temaModo === modo)));
    document.querySelectorAll('[data-tema-troca]').forEach(b => { b.querySelector('span').textContent = atual() === 'escuro' ? 'Escuro' : 'Claro'; b.setAttribute('aria-label', `Aparência: ${atual()}. Trocar`); });
    dispatchEvent(new Event('tema'));
    document.querySelectorAll('iframe').forEach(f => f.contentWindow?.postMessage({ tema: modo }, '*'));
  }
  function trocar(novo, origem) {
    const antes = atual(); modo = novo;
    if (atual() === antes) return marcar();
    raiz.classList.add('trocando');
    const fim = () => requestAnimationFrame(() => raiz.classList.remove('trocando'));
    if (!document.startViewTransition || calmo.matches) { marcar(); return fim(); }
    const r = origem?.getBoundingClientRect(), x = r ? r.left + r.width / 2 : innerWidth / 2, y = r ? r.top + r.height / 2 : 0, raio = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const t = document.startViewTransition(marcar);
    t.ready.then(() => raiz.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${raio}px at ${x}px ${y}px)`] }, { duration: 750, easing: 'cubic-bezier(.7,0,.2,1)', pseudoElement: '::view-transition-new(root)' })).catch(() => {});
    t.finished.finally(fim);
  }
  function eclipse(cv) {
    const c = cv.getContext('2d'), k = 2, L = 36; cv.width = cv.height = L * k; let v = atual() === 'escuro' ? 1 : 0;
    const passo = () => {
      requestAnimationFrame(passo);
      const alvo = atual() === 'escuro' ? 1 : 0; v += (alvo - v) * (calmo.matches ? 1 : .12);
      const e = getComputedStyle(raiz), tinta = e.getPropertyValue('--tinta').trim(), papel = e.getPropertyValue('--papel').trim(), R = 13, m = L / 2;
      c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, L, L); c.lineWidth = 1; c.strokeStyle = tinta;
      const rx = q => Math.abs(Math.cos(q)) * R;
      c.beginPath(); c.arc(m, m, R, 0, 6.3); c.fillStyle = papel; c.fill();
      c.globalAlpha = .55; for (let i = 1; i < 6; i++) { c.beginPath(); c.ellipse(m, m, rx(i * Math.PI / 6), R, 0, 0, 6.3); c.stroke(); } c.globalAlpha = 1;
      c.save(); c.beginPath(); c.arc(m, m, R, 0, 6.3); c.clip(); c.beginPath(); c.arc(m + 9 + (1 - v) * 20, m - 5 * v, R * 1.02, 0, 6.3); c.fillStyle = papel; c.fill(); c.lineWidth = 1.3; c.stroke(); c.restore();
      c.lineWidth = 1.4; c.beginPath(); c.arc(m, m, R, 0, 6.3); c.stroke();
    };
    passo();
  }
  raiz.dataset.tema = atual();
  noite.addEventListener('change', () => modo === 'auto' && marcar());
  addEventListener('message', e => { if (e.data?.tema && e.data.tema !== modo) trocar(e.data.tema); });
  addEventListener('click', e => {
    const m = e.target.closest?.('[data-tema-modo]'), t = e.target.closest?.('[data-tema-troca]');
    if (m) trocar(m.dataset.temaModo, m); else if (t) trocar(atual() === 'escuro' ? 'claro' : 'escuro', t);
  });
  addEventListener('DOMContentLoaded', () => { document.querySelectorAll('[data-tema-troca] canvas').forEach(eclipse); setTimeout(marcar); });
  return { modo: () => modo, atual };
})();
