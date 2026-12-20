(() => {
  'use strict';
  const N = window.Anota, D = window.Anota10;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const MOLA = 'cubic-bezier(.34, 1.56, .64, 1)';
  if (N.REDUZ) document.documentElement.classList.add('reduz');

  const CORES = { tarefas: '#5b5bf0', habitos: '#15b386', agua: '#2e9bff', dinheiro: '#f2a516', semana: '#ec4899', inbox: '#64748b', relogio: '#8b5cf6' };
  const ROTULOS = { tarefas: 'Tarefas', habitos: 'Hábitos', agua: 'Água', dinheiro: 'Dinheiro', semana: 'Semana', inbox: 'Inbox' };
  const ICONE = {
    tarefas: '<path d="M4 6l2.5 2.5L11 4"/><path d="M4 13.5l2.5 2.5L11 11.5"/><path d="M13 6h4M13 13.5h4"/>',
    habitos: '<path d="M4 10a6 6 0 0 1 10.5-4M16 10a6 6 0 0 1-10.5 4"/><path d="M14 3v3h-3M6 17v-3h3"/>',
    agua: '<path d="M10 2.5s5.5 6.2 5.5 10a5.5 5.5 0 0 1-11 0c0-3.8 5.5-10 5.5-10z"/>',
    dinheiro: '<rect x="3" y="5.5" width="14" height="9.5" rx="2.5"/><path d="M3 9h14M6 12.5h3"/>',
    semana: '<rect x="3" y="4.5" width="14" height="12" rx="2.5"/><path d="M3 8.5h14M7 3v3M13 3v3"/>',
    inbox: '<path d="M3 11.5V15a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 17 15v-3.5"/><path d="M3 11.5h4l1.5 2.5h3L13 11.5h4M5.5 11.5l2-7h5l2 7"/>',
    relogio: '<circle cx="10" cy="10" r="7"/><path d="M10 6v4.2l2.8 1.6"/>',
  };
  const V = window.AnotaBento || {};
  for (const k in V.icones || {}) ICONE[k] = V.icones[k];
  const icone = m => `<svg viewBox="0 0 20 20">${ICONE[m]}</svg>`;
  $$('[data-ic]').forEach(el => { el.innerHTML = icone(el.dataset.ic); });

  function contar(el, de, ate, formato, dur = 1100, espera = 0) {
    if (N.REDUZ) { el.textContent = formato(ate); return; }
    const inicio = performance.now() + espera;
    const passo = agora => {
      const p = Math.min(1, Math.max(0, (agora - inicio) / dur));
      el.textContent = formato(Math.round(de + (ate - de) * (1 - Math.pow(1 - p, 4))));
      if (p < 1) requestAnimationFrame(passo);
    };
    requestAnimationFrame(passo);
  }

  function confete(x, y, cor, n = 12) {
    if (N.REDUZ) return;
    const tons = [cor, '#ffd166', '#ffffff', cor];
    for (let i = 0; i < n; i++) {
      const p = document.createElement('i'), a = Math.random() * Math.PI * 2, d = 28 + Math.random() * 46;
      p.className = 'confete';
      p.style.cssText = `left:${x - 3}px;top:${y - 3}px;--tx:${Math.cos(a) * d}px;--ty:${Math.sin(a) * d - 24}px;background:${tons[i % 4]}`;
      document.body.appendChild(p);
      setTimeout(() => p.remove(), 850);
    }
  }

  function aviso(texto, desfazer) {
    const el = $('#aviso');
    clearTimeout(el._t);
    el.innerHTML = `<span>${N.esc(texto)}</span>${desfazer ? '<button type="button">desfazer</button>' : ''}`;
    el.hidden = false;
    el.className = 'aviso';
    void el.offsetWidth;
    $('button', el)?.addEventListener('click', () => { el.hidden = true; desfazer(); });
    el._t = setTimeout(() => { el.classList.add('saindo'); setTimeout(() => { el.hidden = true; }, 320); }, 4000);
  }

  /* ---------- tarefas ---------- */
  function htmlTarefa(t, feita, i = 0) {
    const direita = !feita && t.atraso ? '<span class="atraso-t">atrasada</span>' : t.hora ? `<span class="hora-t">${t.hora}</span>` : '';
    return `<li data-id="${t.id}" class="${feita ? 'feita' : ''}" ${i ? `data-anima style="--i:${i}"` : ''}><span class="marca-caixa" role="button" aria-label="Concluir"></span><span class="titulo-t">${N.esc(t.titulo)}</span>${direita}</li>`;
  }
  function pintarTarefas() {
    const lista = $('#listaTarefas');
    lista.innerHTML = D.tarefas.abertas.slice(0, 6).map(t => htmlTarefa(t, false)).join('');
    const total = D.tarefas.abertas.length + D.tarefas.feitas.length, feitas = D.tarefas.feitas.length;
    $('#focoBarra').style.width = (total ? feitas / total * 100 : 0) + '%';
    $('#focoTexto').textContent = `${feitas} de ${total} concluídas`;
    const proxima = D.tarefas.abertas.find(t => t.hora);
    $('#focoSub').textContent = [D.tarefas.atrasadas ? `${D.tarefas.atrasadas} atrasadas` : 'nada atrasada', proxima ? `próxima às ${proxima.hora}` : 'sem hora marcada'].join(' · ');
    if (!contandoFoco) $('#focoNum').textContent = TOTAL();
    if ($('#zoom').dataset.modulo === 'tarefas') pintarCorpoZoom();
  }
  function alternarTarefa(id, desfazer) {
    const de = desfazer ? D.tarefas.feitas : D.tarefas.abertas, para = desfazer ? D.tarefas.abertas : D.tarefas.feitas;
    const i = de.findIndex(t => t.id === id);
    if (i < 0) return;
    const [t] = de.splice(i, 1);
    para.push(t);
    D.tarefas.atrasadas = D.tarefas.abertas.filter(x => x.atraso).length;
    if (!desfazer) {
      $$(`li[data-id="${id}"]`).forEach(li => { li.classList.add('feita'); const c = $('.marca-caixa', li); c?.classList.add('pulso'); const r = c?.getBoundingClientRect(); if (r) confete(r.left + 13, r.top + 13, CORES.tarefas); });
      setTimeout(pintarTarefas, N.REDUZ ? 0 : 700);
    } else pintarTarefas();
  }
  const TOTAL = () => D.tarefas.abertas.length + D.habitos.filter(h => !h.feita).length;
  let contandoFoco = true;
  function pintarFocoNum() { contar($('#focoNum'), 0, TOTAL(), n => n, 900); setTimeout(() => { contandoFoco = false; }, N.REDUZ ? 0 : 1450); }
  pintarTarefas();
  setTimeout(pintarFocoNum, N.REDUZ ? 0 : 500);

  /* ---------- hábitos ---------- */
  const ANEL = '<span class="anel"><svg viewBox="0 0 34 34"><circle class="a-f" cx="17" cy="17" r="14" pathLength="100"/><circle class="a-v" cx="17" cy="17" r="14" pathLength="100"/></svg><svg class="i" viewBox="0 0 20 20"><path d="M5 10.5l3.2 3.2L15 6.5"/></svg></span>';
  function htmlHabito(h, i = 0) {
    return `<li data-id="${h.id}" class="${h.feita ? 'feita' : ''}" role="button" ${i ? `data-anima style="--i:${i}"` : ''}>${ANEL}<span><span class="hab-t">${N.esc(h.titulo)}</span><br><span class="hab-f">${h.serie + (h.feita ? 1 : 0)} em série · ${h.freq}</span></span></li>`;
  }
  function pintarHabitos() {
    $('#listaHabitos').innerHTML = D.habitos.map(h => htmlHabito(h)).join('');
    const n = D.habitos.filter(h => h.feita).length;
    $('#habitosConta').textContent = `${n}/${D.habitos.length}`;
    if ($('#zoom').dataset.modulo === 'habitos') pintarCorpoZoom();
  }
  function alternarHabito(id) {
    const h = D.habitos.find(x => x.id === id);
    h.feita = !h.feita;
    $$(`li[data-id="${id}"]`).forEach(li => {
      li.classList.toggle('feita', h.feita);
      if (h.feita) { const r = li.querySelector('.anel')?.getBoundingClientRect(); if (r) confete(r.left + 17, r.top + 17, CORES.habitos); }
      $('.hab-f', li).textContent = `${h.serie + (h.feita ? 1 : 0)} em série · ${h.freq}`;
    });
    $('#habitosConta').textContent = `${D.habitos.filter(x => x.feita).length}/${D.habitos.length}`;
    $('#focoNum').textContent = TOTAL();
  }
  pintarHabitos();

  /* ---------- água ---------- */
  function pintarAgua() {
    const ml = D.totalAgua(), p = Math.min(100, ml / D.agua.meta * 100);
    const liquido = $('#liquido');
    if (liquido) liquido.style.height = p + '%';
    $('#aguaConta').textContent = Math.round(p) + '%';
    $('#aguaLitros').textContent = `${D.litros(ml)} L`;
    V.aoAgua?.(ml, Math.round(p));
    if ($('#zoom').dataset.modulo === 'agua') pintarCorpoZoom();
  }
  setTimeout(pintarAgua, N.REDUZ ? 0 : 900);
  document.addEventListener('click', e => {
    const b = e.target.closest('.mais button');
    if (!b) return;
    const antes = D.totalAgua();
    D.agua.copos.push({ hora: N.hhmm(), ml: +b.dataset.ml });
    pintarAgua();
    if (N.REDUZ) return;
    const alvo = $('.copo .bolhas');
    for (let i = 0; i < 7; i++) {
      const s = document.createElement('i');
      s.className = 'bolha';
      s.style.left = 8 + Math.random() * 84 + '%';
      s.style.animationDelay = Math.random() * 300 + 'ms';
      s.style.animationDuration = 700 + Math.random() * 500 + 'ms';
      alvo.appendChild(s);
      setTimeout(() => s.remove(), 1500);
    }
    const r = b.getBoundingClientRect();
    confete(r.left + r.width / 2, r.top, CORES.agua, 8);
    if (D.totalAgua() >= D.agua.meta && antes < D.agua.meta) aviso('Meta de água batida. Bem feito.');
  });

  /* ---------- dinheiro ---------- */
  function pintarDinheiro() {
    $('#entrou').textContent = D.brl(D.dinheiro.entradas);
    $('#saiu').textContent = D.brl(D.dinheiro.saidas);
    $('#metasConta').textContent = `metas ${D.dinheiro.metasPct}%`;
    $('#barras').innerHTML = D.dinheiro.metas.map(m => {
      const p = Math.round(m.gasto / m.meta * 100);
      return `<li class="${p >= 80 ? 'perto' : ''}"><span>${m.cat}</span><span class="b-t"><i data-p="${p}"></i></span><em>${p}%</em></li>`;
    }).join('');
    $$('#barras i').forEach(i => { i.style.width = i.dataset.p + '%'; });
  }
  setTimeout(() => contar($('#saldo'), 0, D.dinheiro.saldo, c => D.brl(c), 1400), 400);
  setTimeout(pintarDinheiro, N.REDUZ ? 0 : 800);

  /* ---------- semana, inbox, relógio ---------- */
  $('#colunas').innerHTML = D.semana.map((d, i) => `<div class="coluna-dia ${d.hoje ? 'hj' : ''}"><em>${D.litros(d.litros * 1000)} L</em><div class="pilula"><i style="--i:${i}" data-p="${Math.min(100, d.litros / 2.25 * 100)}"></i></div><b>${d.dia}</b><span>${d.nome}</span></div>`).join('');
  setTimeout(() => $$('#colunas .pilula i').forEach(i => { i.style.height = i.dataset.p + '%'; }), N.REDUZ ? 0 : 600);
  const media = D.semana.slice(0, 4).reduce((s, d) => s + d.litros, 0) / 4;
  $('#semanaConta').textContent = `média ${D.litros(media * 1000)} L`;

  const inbox = N.dados().filter(t => t.inbox);
  $('#pilha').innerHTML = inbox.slice(0, 3).map(t => `<span>${N.esc(t.titulo)}</span>`).join('');
  $('#inboxConta').textContent = inbox.length;

  function virar(el, txt) {
    if (el.dataset.v === txt) return;
    const antigo = el.dataset.v ?? '';
    el.dataset.v = txt;
    if (N.REDUZ || !antigo) { el.textContent = txt; return; }
    el.innerHTML = `<i class="d-sai">${el.textContent}</i><i class="d-vem">${txt}</i>`;
    setTimeout(() => { if (el.dataset.v === txt) el.textContent = txt; }, 520);
  }
  const digitos = $$('#relogio .dig');
  function tique() {
    const [h, m, s] = N.hhmmss().split(':');
    if (digitos.length) { virar(digitos[0], h[0]); virar(digitos[1], h[1]); virar(digitos[2], m[0]); virar(digitos[3], m[1]); }
    virar($('#segundos'), s);
    V.aoTique?.(N.hhmmss());
  }
  tique(); setInterval(tique, 1000);
  $('#dataCurta').textContent = `${D.data.curta} · ${D.data.diaSemana === 0 || D.data.diaSemana === 6 ? 'dia de descanso' : 'dia útil'}`;
  $('#semanaPontos').innerHTML = D.semana.map(d => `<span class="${d.hoje ? 'hj' : d.off < 0 ? 'p' : ''}"></span>`).join('');

  /* ---------- inclinação ---------- */
  $$('.tile').forEach(tile => {
    tile.addEventListener('pointermove', e => {
      if (N.REDUZ || e.pointerType !== 'mouse') return;
      const r = tile.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      tile.style.setProperty('--ry', ((px - .5) * 6).toFixed(2) + 'deg');
      tile.style.setProperty('--rx', ((.5 - py) * 6).toFixed(2) + 'deg');
      tile.style.setProperty('--mx', px * 100 + '%');
      tile.style.setProperty('--my', py * 100 + '%');
      tile.style.transition = 'transform .12s ease-out, box-shadow .5s, opacity .4s, filter .4s';
    });
    tile.addEventListener('pointerleave', () => {
      tile.style.transition = '';
      tile.style.setProperty('--rx', '0deg'); tile.style.setProperty('--ry', '0deg');
    });
  });

  /* ---------- zoom ---------- */
  const grade = $('#grade'), zoom = $('#zoom'), veuZoom = $('#veuZoom');
  const COMANDOS = {
    tarefas: { ic: 'tarefas', nome: 'abrir', rodape: () => `<button class="botao" data-aviso="Tarefas abre na etapa 2.">Abrir Tarefas →</button>` },
    habitos: { ic: 'habitos', nome: 'abrir', rodape: () => `<button class="botao" data-aviso="Hábitos abre na etapa 2.">Abrir Hábitos →</button>` },
    agua: { ic: 'agua', nome: 'abrir', rodape: () => `<button class="botao" data-aviso="Água abre na etapa 2.">Abrir Água →</button>` },
    dinheiro: { ic: 'dinheiro', nome: 'abrir', rodape: () => `<button class="botao" data-aviso="Dinheiro abre na etapa 2.">Abrir Dinheiro →</button>` },
    semana: { ic: 'semana', nome: 'abrir', rodape: () => `<button class="botao" data-aviso="Semana abre na etapa 2.">Abrir Semana →</button>` },
    inbox: { ic: 'inbox', nome: 'abrir', rodape: () => `<button class="botao" data-aviso="Triagem abre na etapa 2.">Triagar agora →</button>` },
  };
  const resumoG = itens => `<div class="resumo-g">${itens.map(([b, s]) => `<div><b>${b}</b><span>${s}</span></div>`).join('')}</div>`;
  const linhas = itens => `<ul class="linhas">${itens.map(([a, b, i]) => `<li data-anima style="--i:${i}"><span>${N.esc(a)}</span><em>${b}</em></li>`).join('')}</ul>`;

  function corpoZoom(m) {
    const T = D.tarefas;
    if (m === 'tarefas') return `<div class="zoom-corpo"><div><p class="grupo-t">abertas · ${T.abertas.length}</p><ul class="tarefas">${T.abertas.map((t, i) => htmlTarefa(t, false, i)).join('')}</ul></div><div><p class="grupo-t">concluídas hoje · ${T.feitas.length}</p><ul class="tarefas">${T.feitas.map((t, i) => htmlTarefa(t, true, i)).join('')}</ul><p class="grupo-t" style="margin-top:18px">na inbox · ${T.inbox}</p><p style="margin:0;font-weight:500;color:var(--tinta-2)">Itens sem lugar. A triagem move cada um para uma área ou projeto.</p></div></div>${COMANDOS[m].rodape()}`;
    if (m === 'habitos') {
      const n = D.habitos.filter(h => h.feita).length;
      return `<div class="zoom-corpo"><div><p class="grupo-t">hoje</p><ul class="habitos">${D.habitos.map((h, i) => htmlHabito(h, i)).join('')}</ul></div><div>${resumoG([[`${n}/${D.habitos.length}`, 'feitos hoje'], [Math.max(...D.habitos.map(h => h.serie)), 'maior série'], ['86%', 'da semana']])}<p style="margin:0;font-weight:500;color:var(--tinta-2)">Marcar todos até as 23h59 mantém a série. A semana conta só os dias em que o hábito estava na lista.</p></div></div>${COMANDOS[m].rodape()}`;
    }
    if (m === 'agua') return `<div class="zoom-corpo"><div class="agua-zoom"><b>${D.litros(D.totalAgua())} L</b><div class="copo" style="--cor:${CORES.agua}"><div class="liquido" style="height:${Math.min(100, D.totalAgua() / D.agua.meta * 100)}%"></div></div><div class="mais"><button data-ml="250">+250 ml</button><button data-ml="500">+500 ml</button></div></div><div><p class="grupo-t">hoje</p>${linhas(D.agua.copos.map((c, i) => [c.hora, `${D.litros(c.ml * 1000)} L`, null, i]))}</div></div>${COMANDOS[m].rodape()}`;
    if (m === 'dinheiro') return `<div class="zoom-corpo"><div>${resumoG([[D.brl(D.dinheiro.saldo), 'saldo'], [`+${D.brl(D.dinheiro.entradas)}`, 'entrou'], [`−${D.brl(D.dinheiro.saidas)}`, 'saiu'], [`${D.dinheiro.metasPct}%`, 'das metas']])}<ul class="barras">${D.dinheiro.metas.map(m2 => `<li class="${m2.gasto / m2.meta >= .8 ? 'perto' : ''}"><span>${m2.cat}</span><span class="b-t"><i style="width:${Math.round(m2.gasto / m2.meta * 100)}%"></i></span><em>${D.brl(m2.gasto)}</em></li>`).join('')}</ul></div><div><p class="grupo-t">últimos lançamentos</p><ul class="linhas">${D.dinheiro.lancamentos.map((l, i) => `<li data-anima style="--i:${i}"><span>${N.esc(l.desc)}</span><em class="${l.valor < 0 ? 'neg' : 'pos'}">${l.valor < 0 ? '−' : '+'}${D.brl(l.valor)}</em></li>`).join('')}</ul></div></div>${COMANDOS[m].rodape()}`;
    if (m === 'semana') return `<div class="zoom-corpo"><div class="colunas">${$('#colunas').innerHTML}</div><div><p class="grupo-t">por dia</p><ul class="linhas">${D.semana.map((d, i) => `<li data-anima style="--i:${i}"><span>${D.LONGOS[D.data.diaSemana + d.off] ?? d.nome} · ${d.dia}</span><em>${D.litros(d.litros * 1000)} L</em></li>`).join('')}</ul></div></div>${COMANDOS[m].rodape()}`;
    return `<div class="zoom-corpo um"><div><p class="grupo-t">sem lugar · ${inbox.length}</p><ul class="linhas">${inbox.map((t, i) => `<li data-anima style="--i:${i}"><span>${N.esc(t.titulo)}</span><em>inbox</em></li>`).join('')}</ul></div></div>${COMANDOS[m].rodape()}`;
  }
  function pintarCorpoZoom() { $('.zoom-conteudo', zoom).innerHTML = corpoZoom(zoom.dataset.modulo); }
  function abrirZoom(modulo, tile) {
    const g = grade.getBoundingClientRect(), r = (tile ?? $(`.tile[data-modulo="${modulo}"]`)).getBoundingClientRect();
    zoom.dataset.modulo = modulo;
    zoom.style.cssText += `;left:${g.left}px;top:${g.top}px;width:${g.width}px;height:${g.height}px;--cor:${CORES[modulo]};--de:translate(${r.left - g.left}px,${r.top - g.top}px) scale(${Math.min(r.width / g.width, r.height / g.height).toFixed(3)})`;
    zoom.innerHTML = `<div class="zoom-topo"><div><span class="rotulo"><span class="icone">${icone(modulo)}</span>${ROTULOS[modulo]}</span><h2>${ROTULOS[modulo]}</h2></div><button class="fechar" aria-label="Fechar">✕</button></div><div class="zoom-conteudo">${corpoZoom(modulo)}</div>`;
    veuZoom.hidden = false; zoom.hidden = false;
    grade.classList.add('atenuada');
    zoom.className = 'zoom entrando';
  }
  function fecharZoom() {
    if (zoom.hidden) return;
    zoom.className = 'zoom saindo'; veuZoom.className = 'veu saindo';
    setTimeout(() => { zoom.hidden = true; veuZoom.hidden = true; zoom.dataset.modulo = ''; grade.classList.remove('atenuada'); }, N.REDUZ ? 0 : 360);
  }

  /* ---------- paleta ---------- */
  const paleta = $('#paleta'), veuPaleta = $('#veuPaleta'), entrada = $('#paletaEntrada'), lista = $('#paletaLista');
  let ativo = 0;
  function opcoes() {
    const q = entrada.value.trim().toLowerCase();
    const itens = [];
    if (q) {
      const t = N.montarCaptura(entrada.value.trim());
      itens.push({ anotar: true, rotulo: `Anotar “${N.esc(entrada.value.trim())}”`, sub: t.destino === 'hoje' ? `hoje${t.hora ? ' · ' + t.hora : ''}` : 'inbox', t });
    }
    for (const m of ['tarefas', 'habitos', 'agua', 'dinheiro', 'semana', 'inbox']) {
      const rotulo = `Ir para ${ROTULOS[m]}`;
      if (!q || rotulo.toLowerCase().includes(q)) itens.push({ modulo: m, rotulo, sub: m === 'tarefas' ? `${D.tarefas.abertas.length} abertas` : m === 'inbox' ? `${inbox.length} itens` : '' });
    }
    return itens;
  }
  function pintarPaleta() {
    const itens = opcoes();
    ativo = Math.min(ativo, Math.max(0, itens.length - 1));
    lista.innerHTML = itens.map((o, i) => o.anotar
      ? `<li class="${i === ativo ? 'ativo' : ''}" data-i="${i}"><span class="icone" style="--cor:${CORES.tarefas}">${icone('tarefas')}</span><span class="anotar">${o.rotulo}</span><small>${o.sub}</small></li>`
      : `<li class="${i === ativo ? 'ativo' : ''}" data-i="${i}"><span class="icone" style="--cor:${CORES[o.modulo]}">${icone(o.modulo)}</span><span>${o.rotulo}</span><small>${o.sub}</small></li>`).join('');
    lista.hidden = !itens.length;
  }
  function abrirPaleta() { entrada.value = ''; ativo = 0; pintarPaleta(); veuPaleta.hidden = false; paleta.hidden = false; veuPaleta.className = 'veu'; paleta.className = 'paleta entrando'; setTimeout(() => entrada.focus(), N.REDUZ ? 0 : 80); }
  function fecharPaleta() { paleta.className = 'paleta saindo'; veuPaleta.className = 'veu saindo'; setTimeout(() => { paleta.hidden = true; veuPaleta.hidden = true; }, N.REDUZ ? 0 : 260); }
  function executar() {
    const o = opcoes()[ativo];
    if (!o) return;
    fecharPaleta();
    if (o.anotar) {
      const t = o.t;
      if (t.destino === 'hoje') {
        D.tarefas.abertas.push(t);
        pintarTarefas();
        $(`#listaTarefas li[data-id="${t.id}"]`)?.classList.add('nova');
        $('#focoNum').textContent = TOTAL();
      }
      setTimeout(() => aviso(t.destino === 'hoje' ? 'Anotada em para hoje.' : 'Guardada na inbox.', () => { if (t.destino === 'hoje') { D.tarefas.abertas = D.tarefas.abertas.filter(x => x.id !== t.id); pintarTarefas(); $('#focoNum').textContent = TOTAL(); } }), N.REDUZ ? 0 : 150);
    } else abrirZoom(o.modulo);
  }
  entrada.addEventListener('input', () => { ativo = 0; pintarPaleta(); });
  entrada.addEventListener('keydown', e => {
    const n = opcoes().length;
    if (e.key === 'ArrowDown') { e.preventDefault(); ativo = (ativo + 1) % n; pintarPaleta(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); ativo = (ativo - 1 + n) % n; pintarPaleta(); }
    else if (e.key === 'Enter') { e.preventDefault(); executar(); }
    else if (e.key === 'Escape') { e.stopPropagation(); fecharPaleta(); }
  });
  lista.addEventListener('click', e => { const li = e.target.closest('li'); if (!li) return; ativo = +li.dataset.i; executar(); });
  $('#abrirComando').addEventListener('click', abrirPaleta);
  veuPaleta.addEventListener('click', fecharPaleta);

  /* ---------- eventos gerais ---------- */
  document.addEventListener('click', e => {
    const z = e.target.closest('[data-zoom]');
    if (z) { e.preventDefault(); abrirZoom(z.dataset.zoom); return; }
    const av = e.target.closest('[data-aviso]');
    if (av) { fecharZoom(); setTimeout(() => aviso(av.dataset.aviso), N.REDUZ ? 0 : 250); return; }
    const caixa = e.target.closest('.marca-caixa, .tarefas li');
    if (caixa) { alternarTarefa(caixa.closest('li').dataset.id, caixa.closest('li').classList.contains('feita')); return; }
    const hl = e.target.closest('.habitos li');
    if (hl) { alternarHabito(hl.dataset.id); return; }
    if (e.target.closest('.fechar')) fecharZoom();
    const tile = e.target.closest('.tile');
    if (tile && !e.target.closest('button, li') && tile.dataset.modulo in COMANDOS) abrirZoom(tile.dataset.modulo, tile);
  });
  veuZoom.addEventListener('click', fecharZoom);
  document.addEventListener('keydown', e => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); paleta.hidden ? abrirPaleta() : fecharPaleta(); return; }
    if (e.key === 'Escape' && paleta.hidden) fecharZoom();
    if (/^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName) || e.metaKey || e.ctrlKey) return;
    const m = { 1: 'tarefas', 2: 'habitos', 3: 'agua', 4: 'dinheiro', 5: 'semana' }[e.key];
    if (m) abrirZoom(m);
  });

  requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.add('pronto')));
  $('#repetir').addEventListener('click', () => location.reload());
})();
