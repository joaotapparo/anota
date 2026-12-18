// Anota · Rodada 4 · iOS. Um estado só para todas as telas: concluir no widget aparece no app e vice-versa.
(() => {
  'use strict';
  const A = window.Anota;
  const { $, $$, esc, dois, REDUZ } = A;
  const raiz = document.documentElement;

  const AREAS = Object.keys(A.AREAS);
  const PELES = ['carbono', 'sinal', 'navy', 'mare', 'terminal', 'papel'];
  const SVG = {
    check: '<svg viewBox="0 0 12 12"><path d="M2.5 6.5l2.5 2.5L9.5 3.5"/></svg>',
    repete: '<svg class="ic" viewBox="0 0 12 12"><path d="M2 4.5h6.5L6.5 2.5M10 7.5H3.5l2 2"/></svg>',
    nota: '<svg class="ic" viewBox="0 0 12 12"><path d="M2.5 2.5h7v7h-7z"/><path d="M4 5h4M4 7h2.5"/></svg>',
    voltar: '<svg viewBox="0 0 12 12"><path d="M7.5 2L3.5 6l4 4"/></svg>',
    mic: '<svg viewBox="0 0 12 12"><rect x="4" y="1.5" width="4" height="6" rx="2"/><path d="M2.5 6a3.5 3.5 0 0 0 7 0M6 9.5V11"/></svg>',
    hoje: '<svg viewBox="0 0 18 18"><rect x="2.5" y="3.5" width="13" height="12"/><path d="M2.5 7.5h13M6 2v3M12 2v3"/><rect x="6" y="10" width="3" height="3" fill="currentColor"/></svg>',
    inbox: '<svg viewBox="0 0 18 18"><path d="M2.5 10.5l2-7h9l2 7v5h-13z"/><path d="M2.5 10.5h4l1 2h3l1-2h4"/></svg>',
    areas: '<svg viewBox="0 0 18 18"><rect x="2.5" y="2.5" width="5.5" height="5.5"/><rect x="10" y="2.5" width="5.5" height="5.5"/><rect x="2.5" y="10" width="5.5" height="5.5"/><rect x="10" y="10" width="5.5" height="5.5"/></svg>',
    ajustes: '<svg viewBox="0 0 18 18"><path d="M2.5 5h8M13.5 5h2M2.5 13h2M7.5 13h8"/><rect x="10.5" y="3" width="3" height="4"/><rect x="4.5" y="11" width="3" height="4"/></svg>',
    wifi: '<svg class="wifi-ios" viewBox="0 0 15 11"><path fill="currentColor" d="M7.5 2.2c2.2 0 4.2.8 5.7 2.2l1.1-1.1A9.6 9.6 0 0 0 7.5.6 9.6 9.6 0 0 0 .7 3.3l1.1 1.1a8 8 0 0 1 5.7-2.2zm0 3.1c1.3 0 2.5.5 3.5 1.3l1.1-1.1A6.6 6.6 0 0 0 7.5 3.7 6.6 6.6 0 0 0 2.9 5.5L4 6.6c1-.8 2.2-1.3 3.5-1.3zm0 3a2 2 0 0 0-1.4.6L7.5 10.3l1.4-1.4a2 2 0 0 0-1.4-.6z"/></svg>',
    aviao: '<svg class="aviao-ios" viewBox="0 0 15 12"><path fill="currentColor" d="M14 6c0-.6-.5-1-1.1-1H9.6L6.4 0H5l1.6 5H3.4L2.3 3.5H1.2L2 6l-.8 2.5h1.1L3.4 7h3.2L5 12h1.4l3.2-5h3.3C13.5 7 14 6.6 14 6z"/></svg>',
  };

  let ts = A.dados();
  let foco = 't3';
  let offline = false;
  let fila = [];
  let variante = 'console';
  let tinta = false;
  let ultimoSync = Date.now();
  const ocupadas = new Set();

  /* ---------- consultas ---------- */
  const daVista = v => A.conjunto(ts, v);
  const abertasHoje = () => daVista('hoje').filter(t => !t.feita);
  const ordemHora = t => (t.atraso ? '0' : t.hora ? `1${t.hora}` : '2');
  const proximas = () => abertasHoje().toSorted((a, b) => ordemHora(a).localeCompare(ordemHora(b)));
  const progresso = () => { const h = daVista('hoje'); return { feitas: h.filter(t => t.feita).length, total: h.length }; };
  const nomeArea = a => A.NOMES[a] ?? '';
  const quando = t => (t.atraso ? t.atraso : t.hora ? t.hora : t.pin ? 'hoje' : t.quando ?? '');

  /* ---------- molduras ---------- */
  const barraStatus = () => `<div class="status-ios"><span class="hora-ios">9:41</span><span class="icones"><span class="sinal-ios"><i></i><i></i><i></i><i></i></span>${SVG.wifi}${SVG.aviao}<span class="bateria-ios"></span></span></div>`;
  function moldura(id, conteudo) {
    return `<div class="iphone"><div class="tela" data-tela="${id}"><div class="ilha"><span class="ilha-texto"></span><span class="ilha-sinal"></span></div>${barraStatus()}${conteudo}<div class="home-ind"></div></div></div>`;
  }
  const PECAS = {
    app: [
      ['hoje', '01', 'Hoje', 'Toque na caixa para concluir. Arraste a linha: <kbd>→</kbd> conclui, <kbd>←</kbd> adia para amanhã. Toque no título para mandar ao foco. A captura fica no alcance do polegar.'],
      ['captura', '02', 'Captura', 'Folha sobre o teclado. O parser lê enquanto você digita, marca o trecho da data e mostra para onde a tarefa vai antes do enter.'],
      ['inbox', '03', 'Inbox · triagem', 'Arraste a linha para a esquerda e escolha a área. A tarefa sai da inbox e o número da aba de áreas pula.'],
      ['foco', '04', 'Foco', 'O palco do web vira a tela de detalhe: título em tipo grande, número de fundo, ações grandes embaixo.'],
      ['areas', '05', 'Áreas e metas', 'Contagem viva por área e o andamento de Metas 2026.'],
      ['ajustes', '06', 'Ajustes · offline', 'Servidor e token (no Keychain), lembretes e um modo avião de teste: as ações entram na fila e sobem quando a rede volta.'],
    ],
    sistema: [
      ['inicio', '07', 'Início · widgets', 'Pequeno e grande. O grande marca feito direto na tela de início, sem abrir o app.'],
      ['inicio2', '08', 'Início · página 2', 'Médio interativo e o pequeno na variante escolhida acima.'],
      ['bloqueio', '09', 'Tela bloqueada', 'Widgets monocromáticos, como o iOS desenha: em linha, circular e retangular. Lembrete no horário.'],
      ['siri', '10', 'Siri e Atalhos', '“Anota comprar pão amanhã às 9h.” O App Intent usa o mesmo parser e responde sem abrir o app.'],
    ],
  };
  for (const [secao, lista] of Object.entries(PECAS)) {
    $(`#trilha-${secao}`).innerHTML = lista.map(([id, n, nome, texto], i) => `
      <div class="peca" style="--i:${i}">
        ${moldura(id, '')}
        <div class="legenda"><b>${n}</b><strong>${nome}</strong><span>${texto}</span></div>
      </div>`).join('');
  }
  const tela = id => $(`.tela[data-tela="${id}"]`);

  /* ---------- pedaços comuns ---------- */
  const syncLinha = () => offline
    ? `<div class="sync"><span class="led"></span><span>offline · ${dois(fila.length)} na fila</span><span class="fila">${fila.map(() => '<i></i>').join('')}</span><span class="direita">local</span></div>`
    : `<div class="sync"><span class="led"></span><span data-sync>sync ok · agora</span><span class="direita">são paulo</span></div>`;
  function abas(ativa) {
    const inbox = daVista('inbox').filter(t => !t.feita).length;
    const item = (id, rot, bolha = '') => `<button class="aba-ios${ativa === id ? ' is-ativa' : ''}" data-aba="${id}"><span class="ic-aba">${SVG[id]}${bolha}</span>${rot}</button>`;
    return `<nav class="abas-ios">${item('hoje', 'hoje')}${item('inbox', 'inbox', inbox ? `<b class="bolha" data-bolha="inbox">${dois(inbox)}</b>` : '')}${item('areas', 'áreas')}${item('ajustes', 'ajustes')}</nav>`;
  }
  const comando = () => `
    <form class="comando-ios" autocomplete="off">
      <span class="prefixo">&gt;</span>
      <div class="campo"><div class="espelho" aria-hidden="true"></div><input type="text" spellcheck="false" aria-label="Capturar tarefa" placeholder='anota "…"'></div>
      <span class="analise-ios" hidden></span>
      <span class="mic">${SVG.mic}</span>
    </form>`;

  function metaDe(t, tela) {
    const p = [];
    if (t.atraso) p.push(`<span class="atraso">${esc(t.atraso)} · atrasada</span>`);
    else if (tela !== 'hoje' && t.quando) p.push(`<span>${esc(t.quando)}</span>`);
    if (t.area && tela !== 'inbox') p.push(`<span>${A.AREAS[t.area]}</span>`);
    if (t.inbox) p.push('<span>sem área</span>');
    if (t.projeto) p.push('<span>metas</span>');
    if (t.repete) p.push(SVG.repete);
    if (t.nota) p.push(SVG.nota);
    return p.join('<span>·</span>');
  }
  function linha(t, tela) {
    const gesto = tela === 'inbox'
      ? `<div class="areas-gesto">${AREAS.map(a => `<button type="button" data-mover="${t.id}" data-destino="${a}">${A.AREAS[a]}<small>${a.slice(0, 5)}</small></button>`).join('')}</div>`
      : '<div class="fundo-gesto"><span class="esq">✓ concluir</span><span class="dir">amanhã →</span></div>';
    const hora = t.hora ? `<span class="hora">${t.hora}</span>` : t.pin && tela === 'hoje' ? '<span class="hora">—</span>' : '';
    return `<li class="linha${t.feita ? ' is-feita' : ''}${tela === 'hoje' && foco === t.id ? ' is-foco' : ''}" data-id="${t.id}" data-k="${tela}:${t.id}">
      ${gesto}
      <div class="frente"><button type="button" class="caixa" data-alternar="${t.id}" aria-label="${t.feita ? 'Reabrir' : 'Concluir'}">${SVG.check}</button>
      <div class="corpo"><span class="titulo-linha">${esc(t.titulo)}</span><span class="meta">${metaDe(t, tela)}</span></div>${hora}</div>
    </li>`;
  }
  function gruposHtml(v, tela) {
    const gs = A.grupos(ts, v);
    if (!gs.length) return '<p class="vazio-ios"><span class="cursor-bloco"></span>nada por aqui · tudo em ordem</p>';
    return gs.map(([nome, itens, tipo]) => `
      <section class="grupo ${tipo}" data-grupo="${tipo || 'abertas'}">
        <h2 class="grupo-topo"><span class="cerq">##</span><span>${nome}</span><i class="pontos-linha"></i><span class="n">${dois(itens.length)}</span></h2>
        <ul class="lista">${itens.map(t => linha(t, tela)).join('')}</ul>
      </section>`).join('');
  }
  const segs = (feitas, total) => Array.from({ length: total }, (_, i) => `<i class="${i < feitas ? 'on' : ''}"></i>`).join('');

  /* ---------- relógio de dígitos que rolam ---------- */
  const digitos = n => `<span class="digito"><span class="pilha">${Array.from({ length: n }, (_, i) => `<span>${i}</span>`).join('')}</span></span>`;
  const relogioHtml = seg => `<span class="par">${digitos(3)}${digitos(10)}</span><span class="dois">:</span><span class="par">${digitos(6)}${digitos(10)}</span>${seg ? `<span class="seg">${digitos(6)}${digitos(10)}</span>` : ''}`;
  function acertarRelogios() {
    const d = new Date(), s = A.hhmmss(d).replace(/:/g, '');
    for (const el of $$('[data-relogio]')) {
      const ps = $$('.pilha', el);
      ps.forEach((p, i) => { p.style.transform = `translateY(-${Number(s[i]) || 0}em)`; });
      el.dataset.hora = A.hhmmss(d);
    }
    for (const el of $$('[data-hhmm]')) el.textContent = A.hhmm(d);
    const seg = Math.round((Date.now() - ultimoSync) / 1000);
    for (const el of $$('[data-sync]')) el.textContent = `sync ok · ${seg < 5 ? 'agora' : `há ${seg}s`}`;
  }

  /* ---------- FLIP por tela ---------- */
  const fotografar = () => new Map($$('[data-k]').map(el => [el.dataset.k, el.getBoundingClientRect()]));
  function flip(antes) {
    if (REDUZ) return;
    for (const el of $$('[data-k]')) {
      const a = antes.get(el.dataset.k);
      if (!a) continue;
      const b = el.getBoundingClientRect(), dy = a.top - b.top;
      if (Math.abs(dy) < 1) continue;
      el.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 520, easing: A.CURVA });
    }
  }

  /* ---------- telas ---------- */
  function desenharHoje() {
    const el = tela('hoje');
    const { feitas, total } = progresso();
    const atras = abertasHoje().filter(t => t.atraso).length;
    $('.rolagem', el).innerHTML = `
      ${syncLinha()}
      <div class="cabeca-ios">
        <p class="sobrelinha">${A.saudacao()} · ${A.dataCurta().split(' · ')[1]}${atras ? ` · ${dois(atras)} atrasadas` : ''}</p>
        <h1 class="titulo-ios">hoje<span class="cursor-bloco"></span></h1>
        <div class="relogio-ios" data-relogio>${relogioHtml(true)}</div>
      </div>
      <div class="andamento-ios"><span class="segs">${segs(feitas, total)}</span><b data-andamento>${feitas}/${total}</b></div>
      ${gruposHtml('hoje', 'hoje')}`;
  }
  function desenharInbox() {
    const el = tela('inbox');
    const n = daVista('inbox').filter(t => !t.feita).length;
    $('.rolagem', el).innerHTML = `
      ${syncLinha()}
      <div class="cabeca-ios"><p class="sobrelinha">sem área · ${dois(n)} itens</p><h1 class="titulo-ios">inbox<span class="cursor-bloco"></span></h1></div>
      <p class="dica-gesto"><i></i>arraste para triar</p>
      ${gruposHtml('inbox', 'inbox')}`;
  }
  function desenharFoco(embaralhar = false) {
    const el = tela('foco');
    const t = ts.find(x => x.id === foco) ?? proximas()[0];
    if (!t) { $('.rolagem', el).innerHTML = '<p class="vazio-ios">nada em foco</p>'; return; }
    const lista = daVista('hoje');
    const n = Math.max(1, lista.indexOf(t) + 1);
    const olho = [t.area ? nomeArea(t.area) : 'inbox', A.vencimento(t), t.repete ? 'repete' : ''].filter(Boolean).join(' · ');
    $('.rolagem', el).innerHTML = `
      ${syncLinha()}
      <div class="foco">
        <button class="voltar-ios" data-aba="hoje">${SVG.voltar}hoje</button>
        <span class="marcao">${dois(n)}</span>
        <p class="foco-olho">${esc(olho)}</p>
        <i class="foco-linha"></i>
        <h1 class="foco-titulo" data-foco-titulo>${esc(t.titulo)}</h1>
        <p class="foco-nota">${esc(t.nota ?? 'sem nota · toque para escrever')}</p>
        <dl class="campos">
          <div class="campo-reg"><dt>área</dt><dd>${t.area ? nomeArea(t.area) : '—'}</dd></div>
          <div class="campo-reg"><dt>projeto</dt><dd>${t.projeto ? A.PROJETO : '—'}</dd></div>
          <div class="campo-reg"><dt>vence</dt><dd>${esc(A.vencimento(t))}</dd></div>
          <div class="campo-reg"><dt>repete</dt><dd>${t.repete ? 'toda semana' : 'não'}</dd></div>
        </dl>
        <div class="acoes-foco">
          <button class="btn ${t.feita ? '' : 'principal'}" data-alternar="${t.id}">${SVG.check}${t.feita ? 'reabrir' : 'concluir'}</button>
          <button class="btn" data-adiar="${t.id}">→ amanhã</button>
          <button class="btn" data-fixar="${t.id}">${t.pin ? 'desafixar' : 'fixar no hoje'}</button>
        </div>
        <div class="mover-para">${AREAS.map(a => `<button class="${t.area === a ? 'is-on' : ''}" data-area-foco="${a}">${A.AREAS[a]}</button>`).join('')}</div>
      </div>`;
    if (embaralhar) A.embaralhar($('[data-foco-titulo]', el), t.titulo, 420, true);
  }
  function desenharAreas() {
    const el = tela('areas');
    const conta = a => ts.filter(t => !t.inbox && t.area === a && !t.feita).length;
    const max = Math.max(1, ...AREAS.map(conta));
    const proj = ts.filter(t => t.projeto), pf = proj.filter(t => t.feita).length;
    $('.rolagem', el).innerHTML = `
      ${syncLinha()}
      <div class="cabeca-ios"><p class="sobrelinha">4 áreas · 1 projeto</p><h1 class="titulo-ios">áreas<span class="cursor-bloco"></span></h1></div>
      <ul>${AREAS.map((a, i) => `
        <li class="area-item" data-area="${a}"><span class="area-cod">${A.AREAS[a]}</span>
          <div><p class="area-nome">${nomeArea(a)}</p><div class="area-barra"><i style="--i:${i};width:${(conta(a) / max) * 100}%"></i></div></div>
          <span class="area-n" data-conta-area="${a}">${dois(conta(a))}<small>abertas</small></span></li>`).join('')}</ul>
      <div class="projeto-cartao"><p class="rot">projeto · meta</p><h3>${A.PROJETO}</h3><div class="segs">${segs(pf, proj.length)}</div><p>${pf}/${proj.length} feitas · publicar o anota até março</p></div>`;
  }
  function desenharAjustes() {
    const el = tela('ajustes');
    $('.rolagem', el).innerHTML = `
      ${syncLinha()}
      <div class="cabeca-ios"><p class="sobrelinha">app · v0.1</p><h1 class="titulo-ios">ajustes<span class="cursor-bloco"></span></h1></div>
      <div class="ajuste-grupo"><p>servidor</p>
        <div class="ajuste">url<span class="valor">anota.workers.dev</span></div>
        <div class="ajuste">token<span class="valor">•••• •••• 7f3a</span><span class="chave">keychain</span></div>
      </div>
      <div class="ajuste-grupo"><p>lembretes</p>
        <div class="ajuste">resumo do dia · 09:00<button class="interruptor on" data-interruptor aria-label="Resumo do dia"></button></div>
        <div class="ajuste">no horário da tarefa<button class="interruptor on" data-interruptor aria-label="No horário"></button></div>
      </div>
      <div class="ajuste-grupo"><p>teste de sync</p>
        <div class="ajuste">modo avião<button class="interruptor perigo${offline ? ' on' : ''}" data-aviao aria-label="Modo avião"></button></div>
        <ol class="fila-lista" data-fila>${fila.length ? fila.map(f => `<li><b>↑</b>${esc(f)}</li>`).join('') : '<li>fila vazia · tudo no servidor</li>'}</ol>
      </div>`;
  }

  /* ---------- widgets ---------- */
  const caixaW = t => `<button type="button" class="w-caixa" data-w-alternar="${t.id}" aria-label="Concluir">${SVG.check}</button>`;
  const itemW = t => `<div class="w-item" data-w-item="${t.id}">${caixaW(t)}<span class="w-t">${esc(t.titulo)}</span><span class="w-h${t.atraso ? ' atraso' : ''}">${esc(quando(t))}</span></div>`;
  function widgetPequeno(tipo) {
    const p = proximas()[0], { feitas, total } = progresso(), n = abertasHoje().length;
    if (tipo === 'palco') return `<div class="widget w-p w-palco"><p class="w-rot"><i></i>próxima<span class="dir">${p ? esc(quando(p)) : '--'}</span></p>
      <div class="w-prox"><p class="t">${p ? esc(p.titulo) : 'tudo feito.'}</p><div class="w-segs">${segs(feitas, total)}</div></div></div>`;
    return `<div class="widget w-p"><p class="w-rot"><i></i>hoje<span class="dir">${feitas}/${total}</span></p>
      <p class="w-grande-n" data-w="abertas">${dois(n)}</p><div class="w-segs">${segs(feitas, total)}</div>
      <div class="w-prox"><p class="h">${p ? esc(quando(p)) : ''}</p><p class="t">${p ? esc(p.titulo) : 'tudo feito.'}</p></div></div>`;
  }
  function widgetMedio() {
    const { feitas, total } = progresso();
    return `<div class="widget w-m"><div class="w-corpo">
      <div class="w-lado"><p class="w-rot"><i></i>hoje</p><p class="w-grande-n">${dois(abertasHoje().length)}</p><div class="w-segs">${segs(feitas, total)}</div></div>
      <div class="w-lista">${proximas().slice(0, 4).map(itemW).join('') || '<p class="w-rot">tudo feito.</p>'}</div></div></div>`;
  }
  function widgetGrande() {
    const { feitas, total } = progresso();
    return `<div class="widget w-g"><p class="w-rot"><i></i>anota · hoje<span class="dir">${feitas}/${total}</span></p>
      <div class="w-topo"><span class="w-titulo">hoje<span class="cursor-bloco"></span></span><span class="w-hora" data-hhmm></span></div>
      <div class="w-segs">${segs(feitas, total)}</div>
      <div class="w-lista">${proximas().slice(0, 7).map(itemW).join('') || '<p class="w-rot">tudo feito.</p>'}</div>
      <p class="w-rodape"><span>sync · <span data-hhmm></span></span><span>toque para abrir</span></p></div>`;
  }
  const icone = (nome, extra = '') => `<span class="icone-app ${extra}"><i></i><span>${nome}</span></span>`;
  const doca = () => `<div class="doca">${icone('')}${icone('')}${icone('')}${icone('')}</div>`;
  function desenharInicio() {
    $('.conteudo', tela('inicio')).innerHTML = `<div class="papel-parede"></div><div class="inicio">
      ${widgetPequeno(variante)}${icone('Anota', 'icone-anota')}${icone('Mapas')}${icone('Fotos')}${icone('Notas')}
      ${widgetGrande()}</div>${doca()}`;
    $('.conteudo', tela('inicio2')).innerHTML = `<div class="papel-parede"></div><div class="inicio">
      ${widgetMedio()}${widgetPequeno(variante === 'console' ? 'palco' : 'console')}${icone('Música')}${icone('Clima')}${icone('Câmera')}${icone('Livros')}</div>${doca()}`;
  }
  function desenharBloqueio() {
    const { feitas, total } = progresso(), p = proximas()[0], n = abertasHoje().length;
    const inbox = daVista('inbox').filter(t => !t.feita).length;
    const C = 2 * Math.PI * 26, frac = total ? feitas / total : 0;
    const d = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());
    $('.conteudo', tela('bloqueio')).innerHTML = `<div class="bloqueio${tinta ? ' bl-tinta' : ''}"><div class="papel-parede"></div>
      <p class="bl-data">${d.split(',')[0]}<span class="bl-inline"><i></i>${dois(n)} abertas${p?.hora ? ` · ${p.hora}` : ''}</span></p>
      <p class="bl-hora" data-hhmm></p>
      <div class="bl-widgets">
        <div class="bl-circ"><svg viewBox="0 0 62 62"><circle class="trilho-c" cx="31" cy="31" r="26"/><circle class="valor-c" cx="31" cy="31" r="26" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - frac)}"/></svg><b data-bl-feitas>${feitas}/${total}</b><small>hoje</small></div>
        <div class="bl-ret"><p class="rot"><i></i>próxima${p ? ` · ${esc(quando(p))}` : ''}</p><p class="t">${p ? esc(p.titulo) : 'tudo feito.'}</p></div>
        <div class="bl-circ"><b>${dois(inbox)}</b><small>inbox</small></div>
      </div>
      <div class="bl-notif"><span class="ic"></span><div><b>Anota</b><span>Fechar proposta da consultoria · 14:00</span></div><small>agora</small></div>
      <div class="bl-rodape"><i></i><i></i></div></div>`;
  }
  function desenharSiri() {
    $('.conteudo', tela('siri')).innerHTML = `<div class="papel-parede"></div><div class="inicio" style="filter:blur(3px);opacity:.7">
      ${widgetPequeno('console')}${icone('Anota', 'icone-anota')}${icone('')}${icone('')}${icone('')}</div>${doca()}
      <div class="siri-borda"></div>
      <div class="siri-cartao"><p class="siri-fala"></p><div class="siri-res"><span class="ic">✓</span><div><p class="rot">anotado · inbox</p><p class="t">comprar pão</p><p class="d">amanhã · 09:00</p></div></div></div>`;
  }

  function desenharTudo() {
    const antes = fotografar();
    desenharHoje(); desenharInbox(); desenharFoco(); desenharAreas(); desenharAjustes();
    desenharInicio(); desenharBloqueio();
    for (const id of ['hoje', 'inbox', 'areas', 'ajustes', 'foco']) {
      const el = tela(id), ativa = id === 'foco' ? 'hoje' : id;
      el.classList.toggle('offline', offline);
      $('.abas-ios', el)?.replaceWith(document.createRange().createContextualFragment(abas(ativa)));
    }
    for (const el of $$('.tela')) el.classList.toggle('offline', offline && !['inicio', 'inicio2', 'bloqueio', 'siri', 'captura'].includes(el.dataset.tela));
    acertarRelogios();
    flip(antes);
  }

  /* ---------- montagem das telas do app ---------- */
  function montarApp(id, comCaptura) {
    tela(id).insertAdjacentHTML('beforeend', `<div class="app"><div class="rolagem"></div><div class="base">${comCaptura ? comando() : ''}${abas(id)}</div></div>`);
  }
  montarApp('hoje', true); montarApp('inbox', true); montarApp('foco', false); montarApp('areas', false); montarApp('ajustes', false);
  for (const id of ['inicio', 'inicio2', 'bloqueio', 'siri']) tela(id).insertAdjacentHTML('beforeend', '<div class="conteudo"></div>');
  for (const id of ['inicio', 'inicio2', 'bloqueio', 'siri']) $('.status-ios', tela(id)).style.color = '#fff';

  /* ---------- retorno visual ---------- */
  const pixels = A.criarPixels($('#pixels'));
  function ilha(id, texto) {
    const el = $('.ilha', tela(id));
    if (!el) return;
    $('.ilha-texto', el).textContent = texto;
    el.classList.add('viva');
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove('viva'), 1600);
  }
  function aviso(id, sinal, texto, desfazer) {
    const app = $('.app', tela(id));
    $('.aviso-ios', app)?.remove();
    const el = document.createElement('div');
    el.className = 'aviso-ios';
    el.innerHTML = `<b class="sinal">${sinal}</b><span>${esc(texto)}</span>${desfazer ? '<button type="button">desfazer</button>' : ''}`;
    app.append(el);
    const fechar = () => { el.classList.add('sair'); setTimeout(() => el.remove(), REDUZ ? 0 : 300); };
    $('button', el)?.addEventListener('click', () => { desfazer(); fechar(); });
    setTimeout(fechar, 3800);
  }
  function enfileirar(texto) {
    if (!offline) { ultimoSync = Date.now(); return; }
    fila.push(texto);
  }
  const bump = () => { for (const b of $$('[data-bolha="inbox"]')) { b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); } };

  /* ---------- ações ---------- */
  async function alternar(id, origem = 'hoje') {
    const t = ts.find(x => x.id === id);
    if (!t || ocupadas.has(id)) return;
    if (t.feita) { t.feita = false; enfileirar(`reabrir "${t.titulo}"`); desenharTudo(); return; }
    ocupadas.add(id); A.somar(1);
    const linhas = $$(`.linha[data-id="${id}"]`);
    const caixa = $(`.tela[data-tela="${origem}"] [data-alternar="${id}"], .tela[data-tela="${origem}"] [data-w-alternar="${id}"]`);
    const r = caixa?.getBoundingClientRect();
    if (r) pixels.estourar(r.left + r.width / 2, r.top + r.height / 2, 14);
    linhas.forEach(l => l.classList.add('fazendo'));
    $$(`[data-w-item="${id}"]`).forEach(w => w.classList.add('feita'));
    setTimeout(() => {
      linhas.forEach(l => { l.classList.add('glitch'); A.embaralhar($('.titulo-linha', l), t.titulo, 260, true); });
    }, 120);
    setTimeout(() => {
      t.feita = true;
      if (foco === id) foco = proximas().find(x => x.id !== id)?.id ?? id;
      enfileirar(`concluir "${t.titulo}"`);
      desenharTudo();
      desenharFoco(true);
      ilha(origem === 'inicio' || origem === 'inicio2' ? origem : 'hoje', '✓ concluída');
      if (origem === 'hoje' || origem === 'foco') aviso('hoje', '✓', 'tarefa concluída', () => { t.feita = false; enfileirar(`reabrir "${t.titulo}"`); desenharTudo(); });
      if (!abertasHoje().length) pixels.chuva();
      ocupadas.delete(id); A.somar(-1);
    }, 480);
  }
  function sair(id, tela, depois) {
    if (ocupadas.has(id)) return;
    ocupadas.add(id); A.somar(1);
    $$(`.tela[data-tela="${tela}"] .linha[data-id="${id}"]`).forEach(l => l.classList.add('saindo'));
    setTimeout(() => { depois(); desenharTudo(); ocupadas.delete(id); A.somar(-1); }, REDUZ ? 0 : 380);
  }
  function adiar(id, tela = 'hoje') {
    const t = ts.find(x => x.id === id);
    if (!t || t.feita) return;
    const antes = { atraso: t.atraso, hora: t.hora, pin: t.pin, quando: t.quando };
    sair(id, tela, () => {
      Object.assign(t, { atraso: undefined, hora: undefined, pin: false, quando: 'amanhã' });
      if (foco === id) foco = proximas()[0]?.id ?? id;
      enfileirar(`adiar "${t.titulo}"`);
      aviso('hoje', '→', 'adiada para amanhã', () => { Object.assign(t, antes); desenharTudo(); });
    });
  }
  function mover(id, area) {
    const t = ts.find(x => x.id === id);
    if (!t) return;
    sair(id, 'inbox', () => {
      Object.assign(t, { inbox: false, area, quando: t.quando });
      enfileirar(`mover "${t.titulo}" → ${A.AREAS[area]}`);
      aviso('inbox', '→', `movida para ${nomeArea(area)}`, () => { Object.assign(t, { inbox: true, area: undefined }); desenharTudo(); });
      ilha('inbox', `→ ${nomeArea(area)}`);
    });
  }
  function focar(id) {
    if (foco === id) return;
    foco = id;
    $$('.tela[data-tela="hoje"] .linha').forEach(l => l.classList.toggle('is-foco', l.dataset.id === id));
    desenharFoco(true);
  }
  function alternarAviao() {
    offline = !offline;
    if (offline) { desenharTudo(); return; }
    const itens = $$('[data-fila] li');
    itens.forEach((li, i) => setTimeout(() => li.classList.add('subiu'), i * 160));
    $$('.sync .fila i').forEach((q, i) => setTimeout(() => q.classList.add('subindo'), i * 160));
    const n = fila.length;
    setTimeout(() => {
      fila = []; ultimoSync = Date.now(); desenharTudo();
      if (n) { ilha('ajustes', `sync ↑ ${n}`); ilha('hoje', `sync ↑ ${n}`); }
    }, REDUZ ? 0 : 200 + itens.length * 160);
  }

  /* ---------- captura ---------- */
  function ligarCaptura(id) {
    const forma = $('.comando-ios', tela(id)), entrada = $('input', forma), espelho = $('.espelho', forma), analise = $('.analise-ios', forma);
    const refletir = () => {
      const bruto = entrada.value, r = A.analisar(bruto);
      analise.classList.remove('ok');
      if (r.data) {
        espelho.innerHTML = `${esc(bruto.slice(0, r.inicio))}<mark>${esc(bruto.slice(r.inicio, r.fim))}</mark>${esc(bruto.slice(r.fim))}`;
        analise.textContent = A.rotuloData(r); analise.hidden = false;
      } else { espelho.textContent = bruto; analise.hidden = true; }
    };
    entrada.addEventListener('input', refletir);
    forma.addEventListener('submit', e => {
      e.preventDefault();
      const bruto = entrada.value.trim();
      if (!bruto) return;
      const t = A.montarCaptura(bruto);
      ts.unshift(t);
      entrada.value = ''; refletir();
      analise.textContent = t.destino === 'hoje' ? `✓ hoje${t.hora ? ' · ' + t.hora : ''}` : '✓ inbox';
      analise.hidden = false; analise.classList.add('ok');
      forma.classList.add('ok'); setTimeout(() => forma.classList.remove('ok'), 600);
      enfileirar(`criar "${t.titulo}"`);
      desenharTudo();
      for (const l of $$(`.linha[data-id="${t.id}"]`)) l.classList.add('nova');
      ilha(id, t.destino === 'hoje' ? '✓ no seu hoje' : '✓ na inbox');
      if (t.destino === 'inbox') bump();
    });
  }
  ligarCaptura('hoje'); ligarCaptura('inbox');

  /* ---------- gestos nas linhas ---------- */
  const LIMIAR = 88;
  let arrasto = null;
  document.addEventListener('pointerdown', e => {
    const frente = e.target.closest('.frente');
    if (!frente || e.target.closest('.caixa')) return;
    const l = frente.closest('.linha'), telaId = l.closest('.tela').dataset.tela;
    if (!['hoje', 'inbox'].includes(telaId)) return;
    arrasto = { l, frente, telaId, x0: e.clientX, dx: 0, base: l.classList.contains('aberta') ? -224 : 0, moveu: false };
    frente.setPointerCapture(e.pointerId);
  });
  document.addEventListener('pointermove', e => {
    if (!arrasto) return;
    const { l, frente, telaId, x0, base } = arrasto;
    let dx = e.clientX - x0;
    if (!arrasto.moveu && Math.abs(dx) < 6) return;
    arrasto.moveu = true;
    l.classList.add('arrastando');
    if (telaId === 'inbox') dx = Math.min(0, Math.max(-250, base + dx));
    else {
      l.dataset.gesto = dx > 0 ? 'concluir' : 'adiar';
      l.classList.toggle('armada', Math.abs(dx) > LIMIAR);
      dx = Math.sign(dx) * Math.min(Math.abs(dx), 160 + Math.max(0, Math.abs(dx) - 160) * .25);
    }
    arrasto.dx = dx;
    frente.style.transform = `translateX(${dx}px)`;
  });
  document.addEventListener('pointerup', () => {
    if (!arrasto) return;
    const { l, frente, telaId, dx, moveu } = arrasto;
    arrasto = null;
    l.classList.remove('arrastando', 'armada');
    frente.style.transform = '';
    const id = l.dataset.id;
    if (!moveu) {
      if (telaId === 'inbox' && l.classList.contains('aberta')) { l.classList.remove('aberta'); return; }
      if (telaId === 'hoje') focar(id);
      return;
    }
    if (telaId === 'inbox') {
      $$('.tela[data-tela="inbox"] .linha.aberta').forEach(o => o !== l && o.classList.remove('aberta'));
      l.classList.toggle('aberta', dx < -70);
      return;
    }
    if (Math.abs(dx) > LIMIAR) { if (dx > 0) alternar(id, 'hoje'); else adiar(id, 'hoje'); }
    setTimeout(() => delete l.dataset.gesto, 450);
  });

  /* ---------- cliques ---------- */
  document.addEventListener('click', e => {
    const alvo = e.target.closest('button');
    if (!alvo) return;
    const d = alvo.dataset;
    const telaId = alvo.closest('.tela')?.dataset.tela;
    if (d.alternar) alternar(d.alternar, telaId);
    else if (d.wAlternar) alternar(d.wAlternar, telaId);
    else if (d.mover) mover(d.mover, d.destino);
    else if (d.adiar) adiar(d.adiar, 'foco');
    else if (d.fixar) { const t = ts.find(x => x.id === d.fixar); t.pin = !t.pin; enfileirar(`fixar "${t.titulo}"`); desenharTudo(); }
    else if (d.areaFoco) { const t = ts.find(x => x.id === foco); if (t) { t.area = d.areaFoco; t.inbox = false; enfileirar(`mover "${t.titulo}"`); desenharTudo(); } }
    else if (d.aviao !== undefined) alternarAviao();
    else if (d.interruptor !== undefined) alvo.classList.toggle('on');
    else if (d.pele) trocarPele(d.pele);
    else if (d.variante) { variante = d.variante; $$('[data-variante]').forEach(b => b.classList.toggle('is-on', b === alvo)); desenharInicio(); }
    else if (d.tinta !== undefined) { tinta = !tinta; alvo.classList.toggle('is-on', tinta); desenharBloqueio(); acertarRelogios(); }
    else if (alvo.id === 'btnRepetir') location.reload();
  });

  /* ---------- paletas ---------- */
  function trocarPele(nova) {
    if (raiz.dataset.pele === nova) return;
    const cortina = $('#cortina');
    const acento = $(`.pele[data-pele="${nova}"]`).style.getPropertyValue('--p');
    cortina.style.setProperty('--c', acento);
    cortina.className = 'cortina abrir';
    setTimeout(() => {
      raiz.dataset.pele = nova;
      $$('.pele').forEach(p => p.classList.toggle('is-ativa', p.dataset.pele === nova));
      cortina.className = 'cortina fechar';
    }, REDUZ ? 0 : 320);
  }
  document.addEventListener('keydown', e => {
    if (e.target.closest?.('input') || e.metaKey || e.ctrlKey || e.altKey) return;
    if (/^[1-6]$/.test(e.key)) trocarPele(PELES[Number(e.key) - 1]);
  });

  /* ---------- demonstração: folha de captura ---------- */
  const TECLAS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
  function montarCapturaDemo() {
    const el = tela('captura');
    el.insertAdjacentHTML('beforeend', `
      <div class="app"><div class="atras"><div class="rolagem" style="padding-top:8px">${syncLinha()}<div class="cabeca-ios"><p class="sobrelinha">captura rápida</p><h1 class="titulo-ios">hoje<span class="cursor-bloco"></span></h1></div>${gruposHtml('hoje', 'demo')}</div></div></div>
      <div class="folha">
        <div class="folha-alca"></div>
        <p class="folha-topo"><span>nova tarefa</span><span data-demo-destino>inbox</span></p>
        <div class="folha-campo" data-demo-campo></div>
        <dl class="leitura"><div><dt>título</dt><dd data-demo-titulo>—</dd></div><div><dt>quando</dt><dd data-demo-quando>—</dd></div><div><dt>vai para</dt><dd data-demo-vai>inbox</dd></div></dl>
        <div class="folha-envio"><button class="btn" type="button">cancelar</button><button class="btn principal" type="button" data-demo-enviar>capturar</button></div>
        <div class="teclado">
          ${TECLAS.map((l, i) => `<div class="teclas">${i === 2 ? '<span class="tecla larga">⇧</span>' : ''}${[...l].map(c => `<span class="tecla" data-t="${c}">${c}</span>`).join('')}${i === 2 ? '<span class="tecla larga">⌫</span>' : ''}</div>`).join('')}
          <div class="teclas"><span class="tecla larga" data-t="#">123</span><span class="tecla espaco" data-t=" ">espaço</span><span class="tecla enter" data-t="enter">enter</span></div>
        </div>
      </div>`);
    $$('[data-k]', el).forEach(n => n.removeAttribute('data-k'));
  }
  montarCapturaDemo();
  const EXEMPLOS = ['comprar café amanhã 9h', 'ligar para o banco hoje 15h', 'treino de força segunda 18h', 'renovar passaporte'];
  async function demoCaptura() {
    const el = tela('captura');
    const campo = $('[data-demo-campo]', el), enviar = $('[data-demo-enviar]', el);
    const dorme = ms => new Promise(r => setTimeout(r, ms));
    const piscar = async c => {
      const tecla = $(`.tecla[data-t="${c}"]`, el);
      if (!tecla) return;
      tecla.classList.add('on'); await dorme(70); tecla.classList.remove('on');
    };
    const mostrar = (texto, final = false) => {
      const r = A.analisar(texto);
      campo.innerHTML = (r.data ? `${esc(texto.slice(0, r.inicio))}<mark>${esc(texto.slice(r.inicio, r.fim))}</mark>${esc(texto.slice(r.fim))}` : esc(texto)) + (final ? '' : '<span class="cursor-fino"></span>');
      campo.dataset.marca = r.data ? texto.slice(r.inicio, r.fim) : '';
      const destino = r.data && A.rotuloData(r).startsWith('hoje') ? 'hoje' : 'inbox';
      const novo = { titulo: r.titulo || '—', quando: r.data ? A.rotuloData(r) : 'sem data', vai: destino };
      for (const [k, v] of Object.entries(novo)) {
        const dd = $(`[data-demo-${k}]`, el);
        if (dd.textContent !== v) { dd.textContent = v; dd.classList.remove('acende'); void dd.offsetWidth; dd.classList.add('acende'); }
      }
      $('[data-demo-destino]', el).textContent = destino;
    };
    for (let n = 0; ; n = (n + 1) % EXEMPLOS.length) {
      const frase = EXEMPLOS[n];
      enviar.className = 'btn principal'; enviar.textContent = 'capturar';
      for (let i = 1; i <= frase.length; i++) {
        mostrar(frase.slice(0, i));
        const c = A.semAcento ? A.semAcento(frase[i - 1]) : frase[i - 1].normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        piscar(/\d/.test(c) ? '#' : c.toLowerCase());
        await dorme(REDUZ ? 0 : 55 + Math.random() * 60);
      }
      mostrar(frase, true);
      await dorme(1300);
      piscar('enter');
      enviar.className = 'btn ok';
      enviar.textContent = `✓ ${$('[data-demo-vai]', el).textContent === 'hoje' ? 'no seu hoje' : 'na inbox'}`;
      ilha('captura', enviar.textContent);
      await dorme(1500);
      if (REDUZ) return;
    }
  }

  /* ---------- demonstração: Siri ---------- */
  async function demoSiri() {
    const el = tela('siri');
    const dorme = ms => new Promise(r => setTimeout(r, ms));
    const frase = '“Anota comprar pão amanhã às 9h”';
    for (;;) {
      const borda = $('.siri-borda', el), cartao = $('.siri-cartao', el), fala = $('.siri-fala', el), res = $('.siri-res', el);
      borda.classList.add('on'); await dorme(500);
      cartao.classList.add('on');
      for (let i = 1; i <= frase.length; i++) { fala.textContent = frase.slice(0, i); await dorme(REDUZ ? 0 : 38); }
      await dorme(600);
      res.classList.add('on'); borda.classList.remove('on');
      await dorme(3200);
      cartao.classList.remove('on'); res.classList.remove('on');
      await dorme(1600);
      fala.textContent = '';
      if (REDUZ) return;
    }
  }

  /* ---------- demonstração: a inbox espia o gesto ---------- */
  function espiarInbox() {
    if (REDUZ) return;
    const l = $('.tela[data-tela="inbox"] .linha');
    if (!l) return;
    setTimeout(() => { l.classList.add('aberta'); setTimeout(() => l.classList.remove('aberta'), 1500); }, 1400);
  }

  /* ---------- início ---------- */
  raiz.dataset.pele = raiz.dataset.pele || 'mare';
  $$('.pele').forEach(p => p.classList.toggle('is-ativa', p.dataset.pele === raiz.dataset.pele));
  desenharTudo();
  desenharSiri();
  desenharFoco(true);
  setInterval(acertarRelogios, 1000);
  demoCaptura();
  demoSiri();
  espiarInbox();
  raiz.dataset.pronto = '1';
  window.AnotaIos = { estado: () => ts, offline: () => offline, fila: () => fila };
})();
