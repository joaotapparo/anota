// nucleo.js — o que os mockups do Anota compartilham: dados fictícios, vistas, parser pt-BR,
// efeitos de texto, captura rápida e utilitários. Script clássico: a página abre por duplo clique.
window.Anota = (() => {
  'use strict';

  const REDUZ = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const CURVA = 'cubic-bezier(.23, 1, .32, 1)';
  const SAIDA = 'cubic-bezier(.4, 0, 1, 1)';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const dois = n => String(n).padStart(2, '0');
  const hhmmss = (d = new Date()) => `${dois(d.getHours())}:${dois(d.getMinutes())}:${dois(d.getSeconds())}`;
  const hhmm = (d = new Date()) => `${dois(d.getHours())}:${dois(d.getMinutes())}`;
  const cor = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  const saudacao = () => { const h = new Date().getHours(); return h < 6 ? 'boa madrugada' : h < 12 ? 'bom dia' : h < 18 ? 'boa tarde' : 'boa noite'; };
  const DIAS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
  const dataCurta = () => { const d = new Date(); return `${DIAS[d.getDay()]} · ${dois(d.getDate())}.${dois(d.getMonth() + 1)}`; };

  const AREAS = { trabalho: 'TR', pessoal: 'PE', compras: 'CO', aprendizado: 'AP' };
  const NOMES = { trabalho: 'Trabalho', pessoal: 'Pessoal', compras: 'Compras', aprendizado: 'Aprendizado' };
  const PROJETO = 'Metas 2026';
  const VISTAS = ['hoje', 'inbox', 'area:trabalho', 'area:pessoal', 'area:compras', 'area:aprendizado', 'projeto:metas'];

  /* ---------- dados fictícios ---------- */
  const BASE = [
    { id: 't1', titulo: 'Responder review do PR do pipeline', area: 'trabalho', atraso: 'ontem', nota: 'Comentários do Marco e da Ana pendentes.' },
    { id: 't2', titulo: 'Renovar plano de saúde', area: 'pessoal', atraso: 'terça' },
    { id: 't3', titulo: 'Fechar proposta da consultoria', area: 'trabalho', hora: '14:00', nota: 'Validar os valores com o Marco antes de enviar.\nAnexar a planilha de escopo (v3) e o cronograma em semanas.' },
    { id: 't4', titulo: 'Treino de força', area: 'pessoal', hora: '18:30', repete: true },
    { id: 't5', titulo: 'Comprar café e filtros', area: 'compras', pin: true },
    { id: 't6', titulo: 'Lição 4 do curso de SwiftUI', area: 'aprendizado', hora: '20:00', projeto: true, nota: 'Meta: publicar o Anota até março.' },
    { id: 't7', titulo: 'Daily do time', area: 'trabalho', hora: '09:15', repete: true, feita: true },
    { id: 't8', titulo: 'Pagar fatura do cartão', area: 'pessoal', hora: '10:00', feita: true },
    { id: 't9', titulo: 'Planejar sprint de janeiro', area: 'trabalho', quando: 'seg' },
    { id: 't10', titulo: 'Agendar café com a Ana', area: 'pessoal', quando: 'sáb' },
    { id: 't11', titulo: 'Presente de aniversário da minha mãe', area: 'pessoal' },
    { id: 't12', titulo: 'Comprar luvas de academia', area: 'compras' },
    { id: 't13', titulo: 'Estudar capítulo 5: concorrência', area: 'aprendizado', projeto: true, quando: 'sáb' },
    { id: 't14', titulo: 'Ler "The Design of Everyday Things"', area: 'aprendizado', projeto: true },
    { id: 'i1', titulo: 'Ideia: podcast sobre ferramentas de estudo', inbox: true },
    { id: 'i2', titulo: 'Ler artigo sobre migrações no GRDB', inbox: true },
    { id: 'i3', titulo: 'Verificar garantia do Kindle', inbox: true },
    { id: 'i4', titulo: 'Reservar mesa para sexta', inbox: true },
    { id: 'i5', titulo: 'Ligar para o síndico sobre o vazamento', inbox: true },
  ];
  const dados = () => structuredClone(BASE);

  /* ---------- vistas ---------- */
  function conjunto(ts, v) {
    if (v === 'hoje') return ts.filter(t => !t.inbox && (t.pin || t.hora || t.atraso));
    if (v === 'inbox') return ts.filter(t => t.inbox);
    if (v.startsWith('area:')) { const a = v.slice(5); return ts.filter(t => !t.inbox && t.area === a); }
    return ts.filter(t => !!t.projeto);
  }
  const abertos = (ts, v) => conjunto(ts, v).filter(t => !t.feita).length;

  // Cada grupo é [nome, tarefas, tipo]; os tipos são "atrasadas", "feitas" ou "".
  function grupos(ts, v) {
    const itens = conjunto(ts, v);
    const abertas = itens.filter(t => !t.feita), feitas = itens.filter(t => t.feita);
    if (v === 'inbox') return [['inbox', abertas, ''], ['concluídas', feitas, 'feitas']].filter(g => g[1].length);
    const g = [];
    const atrasadas = abertas.filter(t => t.atraso);
    if (atrasadas.length) g.push(['atrasadas', atrasadas, 'atrasadas']);
    const hoje = abertas.filter(t => !t.atraso && (t.pin || t.hora));
    if (hoje.length) g.push([v === 'hoje' ? 'hoje' : 'com data hoje', hoje, '']);
    if (v !== 'hoje') {
      const ag = abertas.filter(t => !t.atraso && !t.pin && !t.hora && t.quando);
      if (ag.length) g.push(['agendadas', ag, '']);
      const sd = abertas.filter(t => !t.atraso && !t.pin && !t.hora && !t.quando);
      if (sd.length) g.push(['sem data', sd, '']);
    }
    if (feitas.length) g.push(['concluídas', feitas, 'feitas']);
    return g;
  }

  function infoVista(ts, v) {
    const n = abertos(ts, v);
    if (v === 'hoje') {
      const atras = conjunto(ts, v).filter(t => t.atraso && !t.feita).length;
      return ['hoje', `${saudacao()} · ${dataCurta()} · ${dois(n)} abertas${atras ? ` · ${dois(atras)} atrasadas` : ''}`];
    }
    if (v === 'inbox') return ['inbox', `sem área · ${dois(n)} itens · clique num código para triar`];
    if (v.startsWith('area:')) return [v.slice(5), `área · ${dois(n)} abertas`];
    return ['metas 2026', `projeto · ${dois(n)} abertas`];
  }

  const vencimento = t => t.atraso ? `${t.atraso} · atrasada` : t.hora ? `hoje · ${t.hora}` : t.pin ? 'hoje · sem hora' : t.quando ? t.quando : 'sem data';

  /* ---------- parser de datas pt-BR ---------- */
  const SEMANAS = { domingo: 0, segunda: 1, terca: 2, quarta: 3, quinta: 4, sexta: 5, sabado: 6 };
  const semAcento = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const dia = d => d.getFullYear() * 400 + d.getMonth() * 32 + d.getDate();
  const limpar = s => s.replace(/^\s*(?:anota|>)\s+/i, '').replace(/^["“”']+|["“”']+$/g, '').trim();

  function analisar(bruto) {
    const re = /((?:hoje|amanh[ãa]|depois de amanh[ãa]|domingo|segunda|ter[çc]a|quarta|quinta|sexta|s[áa]bado)(?:\s+(?:às\s+)?\d{1,2}(?::\d{2})?h?)?)\s*["”]?\s*$/i;
    const m = bruto.match(re);
    if (!m) return { titulo: limpar(bruto) || bruto, data: null };
    const token = m[1], inicio = m.index, fim = inicio + token.length;
    const partes = semAcento(token.toLowerCase()).split(/\s+/);
    const base = new Date();
    let data;
    if (partes[0] === 'hoje') data = new Date(base);
    else if (partes[0] === 'amanha') data = new Date(base.getTime() + 864e5);
    else if (partes[0] === 'depois') data = new Date(base.getTime() + 2 * 864e5);
    else {
      let diff = (SEMANAS[partes[0]] - base.getDay() + 7) % 7;
      if (diff === 0) diff = 7;
      data = new Date(base);
      data.setDate(data.getDate() + diff);
    }
    const hora = token.match(/(\d{1,2})(?::(\d{2}))?h?\s*$/i);
    const comHora = !!hora && partes.length > 1;
    if (comHora) data.setHours(+hora[1], hora[2] ? +hora[2] : 0, 0, 0);
    return { titulo: limpar(bruto.slice(0, inicio)) || bruto, inicio, fim, data, comHora };
  }

  const rotuloData = r => {
    const diff = dia(r.data) - dia(new Date());
    const semana = new Intl.DateTimeFormat('pt-BR', { weekday: 'short' }).format(r.data).replace('.', '');
    const hora = r.comHora ? ` · ${hhmm(r.data)}` : '';
    return diff === 0 ? `hoje${hora}` : diff === 1 ? `amanhã${hora}` : diff === 2 ? `depois${hora}` : `${semana} ${dois(r.data.getDate())}${hora}`;
  };

  let novoId = 0;
  // Converte o texto digitado numa tarefa nova. Data de hoje vai para a lista Hoje; o resto, para a inbox.
  function montarCaptura(bruto) {
    const r = analisar(bruto);
    const t = { id: `n${++novoId}`, titulo: r.titulo, destino: 'inbox' };
    if (r.data) {
      const diff = dia(r.data) - dia(new Date());
      if (diff === 0) {
        t.hora = r.comHora ? hhmm(r.data) : null;
        t.pin = !r.comHora;
        t.destino = 'hoje';
      } else t.quando = diff === 1 ? 'amanhã' : new Intl.DateTimeFormat('pt-BR', { weekday: 'short' }).format(r.data).replace('.', '');
    }
    t.inbox = t.destino === 'inbox';
    return t;
  }

  /* ---------- efeitos de texto ---------- */
  const GLIFOS = '█▓▒░<>/\\|=+*#_';
  const glifo = () => GLIFOS[Math.random() * GLIFOS.length | 0];

  function embaralhar(el, final, dur = 380, forcar = false) {
    if (!el) return;
    let inicial = el.dataset.txt ?? el.textContent;
    cancelAnimationFrame(el._quadro);
    el.dataset.txt = final;
    if (forcar) inicial = final.replace(/./g, glifo).slice(0, final.length);
    if (REDUZ || inicial === final) { el.textContent = final; return; }
    const n = Math.max(inicial.length, final.length), inicio = performance.now();
    const passo = agora => {
      const p = Math.min(1, (agora - inicio) / dur);
      let s = '';
      for (let i = 0; i < n; i++) {
        const de = i / n * .55, ate = de + .4;
        s += p >= ate ? (final[i] ?? '') : p >= de ? glifo() : (inicial[i] ?? glifo());
      }
      el.textContent = s;
      if (p < 1) el._quadro = requestAnimationFrame(passo); else el.textContent = final;
    };
    el._quadro = requestAnimationFrame(passo);
  }

  function digitar(el, texto, ms = 10) {
    clearInterval(el._t);
    el.dataset.txt = texto;
    if (REDUZ) { el.textContent = texto; return; }
    let i = 0;
    el.textContent = '';
    el._t = setInterval(() => { el.textContent = texto.slice(0, ++i); if (i >= texto.length) clearInterval(el._t); }, ms);
  }

  /* ---------- animações em andamento (os testes esperam a contagem zerar) ---------- */
  let pendentes = 0;
  const somar = n => { pendentes += n; };

  /* ---------- linhas que mudam de lugar (FLIP) ---------- */
  const fotografar = seletor => new Map($$(seletor).map(el => [el.dataset.id, el.getBoundingClientRect()]));
  function flip(antes, seletor) {
    if (REDUZ) return;
    $$(seletor).forEach(el => {
      const a = antes.get(el.dataset.id);
      if (!a) return;
      const b = el.getBoundingClientRect(), dx = a.left - b.left, dy = a.top - b.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
      const an = el.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: 520, easing: CURVA });
      an.onfinish = () => an.cancel();
    });
  }

  /* ---------- pixels de celebração ---------- */
  function criarPixels(canvas) {
    const ctx = canvas.getContext('2d');
    let particulas = [], quadro = 0;
    const ajustar = () => { canvas.width = innerWidth; canvas.height = innerHeight; };
    ajustar();
    addEventListener('resize', ajustar);
    const laco = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      particulas = particulas.filter(p => p.vida > 0);
      for (const p of particulas) {
        p.x += p.vx; p.y += p.vy; p.vy += p.g; p.vx *= .96; p.vida -= 1;
        ctx.globalAlpha = Math.min(1, p.vida / 18);
        ctx.fillStyle = p.cor;
        ctx.fillRect(Math.round(p.x), Math.round(p.y), p.t, p.t);
      }
      ctx.globalAlpha = 1;
      quadro = particulas.length ? requestAnimationFrame(laco) : 0;
    };
    const soltar = lista => { if (REDUZ) return; particulas.push(...lista); if (!quadro) quadro = requestAnimationFrame(laco); };
    const paleta = () => [cor('--acento'), cor('--ok') || cor('--acento'), cor('--texto')];
    return {
      estourar: (x, y, n = 12, forca = 1) => soltar(Array.from({ length: n }, (_, i) => {
        const a = Math.random() * Math.PI * 2, v = (1.5 + Math.random() * 3.5) * forca;
        return { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1.5, g: .16, t: 2 + Math.round(Math.random() * 3), vida: 26 + Math.random() * 16, cor: paleta()[i % 3] };
      })),
      chuva: () => soltar(Array.from({ length: 110 }, (_, i) => ({
        x: Math.random() * canvas.width, y: -20 - Math.random() * 700, vx: (Math.random() - .5) * .8, vy: 1 + Math.random() * 2.2, g: .015,
        t: 2 + Math.round(Math.random() * 4), vida: 520, cor: paleta()[i % 3],
      }))),
    };
  }

  const EXEMPLOS_PADRAO = ['anota "comprar café amanhã 9h"', 'anota "treino segunda 18h"', 'anota "ligar para o banco"'];

  /* ---------- captura rápida + aviso ---------- */
  // Depende de #comando, #entrada, #espelho, #analise e #aviso na página.
  function criarCaptura({ aoCapturar, desenharEspelho, exemplos = EXEMPLOS_PADRAO, aoSubmeter } = {}) {
    const entrada = $('#entrada'), espelho = $('#espelho'), analise = $('#analise'), avisoEl = $('#aviso'), forma = $('#comando');
    let avisoTimer = 0, esconderTimer = 0, fecharAviso = null, temporizador = 0, exemplo = 0, pos = 0, apagando = false;

    // O aviso desliza sobre a linha de comando, sem empurrar a lista.
    // O prazo de 4200 ms é do aviso que o criou: fechá-lo cedo não pode fechar um aviso mais novo.
    function aviso(sinal, texto, desfazer) {
      if (entrada.value.trim()) return;
      clearTimeout(avisoTimer);
      clearTimeout(esconderTimer);
      // Fechar duas vezes (clique no aviso e o foco que vem logo depois) não pode agendar dois esconderes:
      // só o último seria cancelado, e o órfão esconderia o próximo aviso.
      const fechar = () => {
        if (avisoEl.hidden || avisoEl.classList.contains('sair')) return;
        clearTimeout(avisoTimer);
        avisoEl.classList.add('sair');
        esconderTimer = setTimeout(() => { avisoEl.hidden = true; avisoEl.classList.remove('entrar', 'sair'); }, REDUZ ? 0 : 320);
      };
      fecharAviso = fechar;
      avisoEl.innerHTML = `<b class="sinal">${sinal}</b><span>${esc(texto)}</span>${desfazer ? '<button type="button">desfazer</button>' : ''}`;
      avisoEl.hidden = false;
      avisoEl.classList.remove('entrar', 'sair');
      void avisoEl.offsetWidth;
      avisoEl.classList.add('entrar');
      $('button', avisoEl)?.addEventListener('click', e => { e.stopPropagation(); desfazer(); fechar(); });
      avisoEl.onclick = () => { fechar(); entrada.focus(); };
      avisoTimer = setTimeout(fechar, 4200);
    }

    function refletir() {
      const bruto = entrada.value, r = aoSubmeter?.ativo?.() ? null : analisar(bruto);
      analise.classList.remove('ok');
      if (desenharEspelho) desenharEspelho(bruto, r);
      else if (r && r.data) espelho.innerHTML = `${esc(bruto.slice(0, r.inicio))}<mark>${esc(bruto.slice(r.inicio, r.fim))}</mark>${esc(bruto.slice(r.fim))}`;
      else espelho.textContent = bruto;
      if (r && r.data) { analise.textContent = rotuloData(r); analise.hidden = false; } else analise.hidden = true;
    }

    function capturar() {
      const bruto = entrada.value.trim();
      if (!bruto) return;
      if (aoSubmeter?.ativo?.()) { entrada.value = ''; refletir(); aoSubmeter(bruto); return; }
      const t = montarCaptura(bruto);
      entrada.value = '';
      refletir();
      analise.textContent = t.destino === 'hoje' ? `✓ no seu hoje${t.hora ? ' · ' + t.hora : ''}` : '✓ capturada · inbox';
      analise.hidden = false;
      analise.classList.remove('ok');
      void analise.offsetWidth;
      analise.classList.add('ok');
      forma.classList.add('ok');
      setTimeout(() => forma.classList.remove('ok'), 600);
      aoCapturar?.(t);
    }

    // Escreve e apaga exemplos no campo vazio, até a pessoa focar.
    function maquina() {
      clearTimeout(temporizador);
      if (document.activeElement === entrada) return;
      const alvo = exemplos[exemplo % exemplos.length];
      pos += apagando ? -1 : 1;
      entrada.placeholder = alvo.slice(0, pos);
      let espera = apagando ? 22 : 48 + Math.random() * 40;
      if (!apagando && pos === alvo.length) { espera = 2200; apagando = true; }
      else if (apagando && pos === 0) { apagando = false; exemplo = (exemplo + 1) % exemplos.length; espera = 500; }
      temporizador = setTimeout(maquina, espera);
    }

    forma.addEventListener('submit', e => { e.preventDefault(); capturar(); });
    entrada.addEventListener('input', refletir);
    entrada.addEventListener('focus', () => { clearTimeout(temporizador); entrada.placeholder = ''; fecharAviso?.(); });
    entrada.addEventListener('blur', () => { if (!entrada.value) { pos = 0; apagando = false; temporizador = setTimeout(maquina, 1600); } });
    entrada.addEventListener('keydown', e => { if (e.key === 'Escape') { entrada.value = ''; refletir(); entrada.blur(); } });

    return { aviso, refletir, capturar, entrada, analise, iniciarExemplos: (atraso = 1500) => setTimeout(maquina, atraso) };
  }

  return {
    REDUZ, CURVA, SAIDA, $, $$, esc, dois, hhmmss, hhmm, cor, saudacao, dataCurta,
    AREAS, NOMES, PROJETO, VISTAS, dados, conjunto, abertos, grupos, infoVista, vencimento,
    analisar, rotuloData, montarCaptura, embaralhar, digitar, somar,
    get pendentes() { return pendentes; },
    fotografar, flip, criarPixels, criarCaptura,
  };
})();
