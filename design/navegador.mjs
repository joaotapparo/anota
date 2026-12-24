// navegador.mjs — dirige um Chrome headless pelo DevTools Protocol, sem dependências.
// Usado pelos testes de regressão dos mockups (verificar.mjs).
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';

const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const dormir = ms => new Promise(r => setTimeout(r, ms));

export async function abrir(url, { largura = 1440, altura = 900, data } = {}) {
  const porta = 9400 + Math.floor(Math.random() * 500);
  const chrome = spawn(CHROME, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--disable-extensions',
    `--window-size=${largura},${altura}`, '--force-device-scale-factor=1',
    `--remote-debugging-port=${porta}`, `--user-data-dir=${path.join(tmpdir(), 'anota-cdp-' + porta)}`, 'about:blank',
  ], { stdio: 'ignore' });

  let alvo = null;
  for (let i = 0; i < 75 && !alvo; i++) {
    try { const l = await (await fetch(`http://127.0.0.1:${porta}/json/list`)).json(); alvo = l.find(t => t.type === 'page'); } catch { /* ainda subindo */ }
    if (!alvo) await dormir(200);
  }
  if (!alvo) { chrome.kill(); throw new Error('Chrome não abriu a porta de depuração'); }

  const ws = new WebSocket(alvo.webSocketDebuggerUrl);
  await new Promise((ok, falha) => { ws.onopen = ok; ws.onerror = falha; });
  let seq = 0;
  const pendentes = new Map();
  const erros = [];
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pendentes.has(m.id)) { pendentes.get(m.id)(m); pendentes.delete(m.id); return; }
    if (m.method === 'Runtime.exceptionThrown') erros.push('exceção: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
    if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) erros.push('console.' + m.params.type + ': ' + m.params.args.map(a => a.value ?? a.description).join(' '));
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') erros.push('log: ' + m.params.entry.text + ' ' + (m.params.entry.url || ''));
  };
  const enviar = (method, params = {}) => new Promise(ok => { const id = ++seq; pendentes.set(id, ok); ws.send(JSON.stringify({ id, method, params })); });

  await enviar('Page.enable'); await enviar('Runtime.enable'); await enviar('Log.enable');
  // Sem isto, a tecla Escape com um campo em foco marca a página como oculta e o navegador para de animar.
  await enviar('Emulation.setFocusEmulationEnabled', { enabled: true });
  if (data) {
    const desvio = new Date(data).getTime() - Date.now();
    await enviar('Page.addScriptToEvaluateOnNewDocument', { source: `(() => { const Real = Date, desvio = ${desvio}; window.Date = class extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + desvio); } static now() { return Real.now() + desvio; } }; })()` });
  }
  await enviar('Emulation.setDeviceMetricsOverride', { width: largura, height: altura, deviceScaleFactor: 1, mobile: false });
  const js = async expressao => {
    const r = await enviar('Runtime.evaluate', { expression: expressao, awaitPromise: true, returnByValue: true });
    if (r.result.exceptionDetails) erros.push('avaliação: ' + (r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text));
    return r.result.result?.value;
  };
  if (url) {
    await enviar('Page.navigate', { url });
    for (let i = 0; i < 120; i++) { if (await js("document.readyState === 'complete' && !!document.body")) break; await dormir(100); }
    await js('document.fonts && document.fonts.ready.then(() => true)');
  }

  const api = {
    erros, js, dormir,
    acordar: () => enviar('Emulation.setFocusEmulationEnabled', { enabled: true }),
    async foto(nome, dir, recorte, escala = 1, esperarQuadros = true, formato = 'png') {
      // Espera alguns quadros serem desenhados: senão a foto pega animações que ainda nem começaram.
      if (esperarQuadros) await Promise.race([
        js(`new Promise(r => { let n = 4; const f = () => (--n <= 0 ? r(true) : requestAnimationFrame(f)); requestAnimationFrame(f); })`),
        dormir(1500),
      ]);
      const params = { format: formato, ...(formato === 'jpeg' ? { quality: 90 } : {}) };
      if (recorte) params.clip = { ...recorte, scale: escala };
      const r = await enviar('Page.captureScreenshot', params);
      const { mkdir, writeFile } = await import('node:fs/promises');
      await mkdir(dir, { recursive: true });
      await writeFile(path.join(dir, `${nome}.${formato === 'jpeg' ? 'jpg' : 'png'}`), Buffer.from(r.result.data, 'base64'));
    },
    async centro(seletor) {
      return js(`(() => { const e = document.querySelector(${JSON.stringify(seletor)}); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
    },
    async mover(x, y) { await enviar('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }); },
    async clicar(seletor) {
      const c = await api.centro(seletor);
      if (!c) throw new Error('não achei ' + seletor);
      await enviar('Input.dispatchMouseEvent', { type: 'mouseMoved', x: c.x, y: c.y });
      await dormir(80);
      await enviar('Input.dispatchMouseEvent', { type: 'mousePressed', x: c.x, y: c.y, button: 'left', clickCount: 1 });
      await dormir(50);
      await enviar('Input.dispatchMouseEvent', { type: 'mouseReleased', x: c.x, y: c.y, button: 'left', clickCount: 1 });
      return c;
    },
    async arrastar(seletor, dx, dy = 0, passos = 12) {
      const c = await api.centro(seletor);
      if (!c) throw new Error('não achei ' + seletor);
      await enviar('Input.dispatchMouseEvent', { type: 'mouseMoved', x: c.x, y: c.y });
      await enviar('Input.dispatchMouseEvent', { type: 'mousePressed', x: c.x, y: c.y, button: 'left', buttons: 1, clickCount: 1 });
      for (let i = 1; i <= passos; i++) {
        await enviar('Input.dispatchMouseEvent', { type: 'mouseMoved', x: c.x + (dx * i) / passos, y: c.y + (dy * i) / passos, button: 'left', buttons: 1 });
        await dormir(16);
      }
      await enviar('Input.dispatchMouseEvent', { type: 'mouseReleased', x: c.x + dx, y: c.y + dy, button: 'left', buttons: 0, clickCount: 1 });
      return c;
    },
    async digitar(texto) { await enviar('Input.insertText', { text: texto }); },
    async tecla(tecla, codigo, vk, texto) {
      const base = { key: tecla, code: codigo, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk };
      const char = texto ?? (tecla.length === 1 ? tecla : undefined);
      await enviar('Input.dispatchKeyEvent', { type: 'keyDown', ...base, ...(char !== undefined ? { text: char } : {}) });
      await enviar('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
    },
    fechar() { try { ws.close(); } catch { /* já fechado */ } chrome.kill(); },
  };
  return api;
}
