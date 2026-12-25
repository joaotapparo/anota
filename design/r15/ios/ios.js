(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const h = m => `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, '0') : ''}`;
  const relogio = m => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
  const mmss = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const INICIO = 480, DORMIR = 1290, SOBRA_DO_MES = 1240;
  const EVENTOS = [[540, 570, 'daily'], [600, 660, 'reunião'], [840, 930, 'planejamento']];

  const novas = () => [
    { id: 'relatorio', titulo: 'Enviar o relatório do mês', lugar: 'trabalho', dur: 25, adiada: 0, prazo: true },
    { id: 'falhas', titulo: 'Procurar falhas no programa de bug bounty', lugar: 'depois', dur: 45, adiada: 4, tipo: 'sessão', passo: 'Só ler o escopo e as regras do programa.', nota: 'Terminar a sessão já conta, achando falha ou não.' },
    { id: 'roupa', titulo: 'Lavar a roupa', lugar: 'depois', dur: 5, adiada: 2, tipo: 'rotina', vencida: true, passo: 'Só ligar a máquina.' },
    { id: 'tenis', titulo: 'Comprar um tênis novo', lugar: 'qualquer', dur: 5, adiada: 3, tipo: 'decisão', passo: 'Decidir se compra e até quanto.' },
    { id: 'contador', titulo: 'Responder o contador', lugar: 'qualquer', dur: 10, adiada: 1 },
    { id: 'cozinha', titulo: 'Limpar a cozinha', lugar: 'depois', dur: 25, adiada: 1, tipo: 'rotina', passo: 'Só a pia primeiro.' },
  ];
  let e;
  const zera = () => { e = { m: 465, extra: false, t: novas(), fora: new Set(), pulou: new Set(), aceito: false, dur: null, durDe: null, crono: null, roupa: 0, valor: 350, p5: null, p5modo: '', destino: {}, fixo: null, fechado: false, aviso: null }; };
  const acha = id => e.t.find(t => t.id === id);
  const fimDoTrabalho = () => e.extra ? 1140 : 1020;
  const abertas = () => e.t.filter(t => !t.feita && !t.saiu);
  const pontos = t => (t.prazo ? 100 : 0) + t.adiada * 7 + (t.vencida ? 18 : 0) - t.dur / 10;
  const pode = (t, m, dur = t.dur) => {
    const trabalhando = m >= INICIO && m < fimDoTrabalho();
    if (!trabalhando) return t.lugar !== 'trabalho' || t.prazo;
    return t.lugar === 'trabalho' || (t.lugar === 'qualquer' && dur <= 10);
  };
  function livres() {
    const fim = fimDoTrabalho(), b = [];
    let de = INICIO;
    for (const [i, f] of EVENTOS) { b.push([de, i]); de = f; }
    b.push([de, fim], [fim + 15, DORMIR]);
    return b.map(([i, f]) => [Math.max(i, e.m), f]);
  }
  function plano() {
    const blocos = livres(), feito = [];
    for (const t of abertas().filter(t => !e.fora.has(t.id)).sort((a, b) => pontos(b) - pontos(a))) {
      if (feito.length === 3) break;
      const i = blocos.findIndex(([de, ate]) => ate - de >= t.dur && pode(t, de));
      if (i < 0) continue;
      feito.push({ t, em: blocos[i][0] });
      blocos[i] = [blocos[i][0] + t.dur + 10, blocos[i][1]];
    }
    return feito.sort((a, b) => a.em - b.em);
  }
  function folga() {
    const ev = EVENTOS.find(([i, f]) => e.m < f && i >= e.m || (e.m >= i && e.m < f));
    if (ev && e.m < fimDoTrabalho()) return { min: Math.max(0, ev[0] - e.m), ate: ev[0], nome: ev[2] };
    const ate = e.m < fimDoTrabalho() ? fimDoTrabalho() : DORMIR;
    return { min: Math.max(0, ate - e.m), ate, nome: '' };
  }
  const agora = () => e.m >= DORMIR ? null : abertas().filter(t => !e.pulou.has(t.id) && pode(t, e.m) && t.dur <= folga().min).sort((a, b) => pontos(b) - pontos(a))[0] ?? null;
  const motivos = t => [t.prazo && 'Vence hoje', t.vencida && 'A última vez foi há 9 dias', t.adiada > 1 && `Adiada ${t.adiada} vezes`, `Leva ${t.dur} min`].filter(Boolean);

  function avisar(tela, texto, desfazer) {
    const el = $(`#${tela} .torrada`);
    $$('.torrada').forEach(x => x.classList.remove('visivel'));
    $('span', el).textContent = texto;
    const b = $('button', el);
    b.hidden = !desfazer;
    b.onclick = () => { desfazer?.(); el.classList.remove('visivel'); tudo(); };
    const pe = $(`#${tela} .pe15`);
    if (pe) el.style.bottom = `${pe.parentElement.clientHeight - pe.offsetTop + 10}px`;
    el.classList.add('visivel');
    clearTimeout(e.aviso);
    e.aviso = setTimeout(() => el.classList.remove('visivel'), 4200);
  }

  function p1() {
    const p = e.fixo ?? plano(), falta = p.filter(x => !x.t.feita && !x.t.saiu), min = falta.reduce((s, x) => s + x.t.dur, 0), reunioes = EVENTOS.length;
    $('#p1Resumo').textContent = falta.length ? `${falta.length === 1 ? 'Uma coisa' : `${falta.length} coisas`}, ${min} min no total. O resto espera.` : 'Plano cumprido.';
    const pos = m => `${(m - 420) / (DORMIR - 420) * 100}%`, larg = d => `${d / (DORMIR - 420) * 100}%`;
    $('#p1Regua').innerHTML = EVENTOS.map(([i, f]) => `<i class="ev" style="left:${pos(i)};width:${larg(f - i)}"></i>`).join('')
      + p.map(x => `<i class="pl" style="left:${pos(x.em)};width:${larg(x.t.dur)}"></i>`).join('')
      + `<i class="ag" style="left:${pos(e.m)}"></i><span style="left:0">7h</span><span style="left:${pos(720)}">12h</span><span style="left:${pos(fimDoTrabalho())}">${h(fimDoTrabalho())}</span><span style="left:100%">21h30</span>`;
    $('#p1Regua').setAttribute('aria-label', `${reunioes} compromissos na agenda`);
    $('#p1Lista').innerHTML = p.map(({ t, em }) => `<div class="p1-item ${t.feita || t.saiu ? 'feito' : ''}"><time>${h(em)}</time><div><b>${esc(t.titulo)}</b><small>${esc(motivos(t).slice(0, 2).join('. '))}.</small></div>${t.feita || t.saiu || e.m >= DORMIR ? '<span></span>' : `<button data-troca="${t.id}" aria-label="Trocar ${esc(t.titulo)}">trocar</button>`}</div>`).join('');
    $('#p1Dif').setAttribute('aria-pressed', e.extra);
    $('#p1Ok').disabled = e.aceito || !falta.length || e.m >= DORMIR;
    $('#p1Ok span').textContent = e.aceito ? 'Plano aceito' : 'Aceitar o plano';
  }

  function p2(muda) {
    const t = agora(), f = folga();
    $('#p2Quando').textContent = e.m >= DORMIR ? `${h(e.m)} · fim do dia` : `${h(e.m)} · livre até ${h(f.ate)}`;
    if (e.durDe !== t?.id) { e.durDe = t?.id; e.dur = t ? (t.dur <= 10 ? 10 : t.dur <= 25 ? 25 : 45) : null; }
    const c = $('#p2Cartao');
    if (!t) c.innerHTML = e.m >= DORMIR ? '<h3>Por hoje chega.</h3><p class="passo">Feche o dia e vá descansar.</p>' : '<h3>Nada que caiba agora.</h3><p class="passo">Aproveite a folga. A próxima aparece depois.</p>';
    else c.innerHTML = `<h3>${esc(t.titulo)}</h3>${t.passo ? `<p class="passo">${esc(t.passo)}</p>` : ''}<p class="porque">${esc(motivos(t).join('. '))}.${f.nome ? ` Cabe antes: ${f.nome} às ${h(f.ate)}.` : ''}</p>`;
    if (muda) { c.classList.remove('muda'); void c.offsetWidth; c.classList.add('muda'); }
    $('#p2Pe').hidden = !t;
    $('#p2Pe').style.display = t ? '' : 'none';
    $('#p2Dur').style.display = t?.tipo === 'decisão' ? 'none' : '';
    $$('#p2Dur button').forEach(b => { b.classList.toggle('on', +b.dataset.d === e.dur); b.disabled = +b.dataset.d > f.min; });
    $('#p2Comecar span').textContent = t?.tipo === 'decisão' ? 'Decidir agora' : 'Começar';
  }

  const N = 60;
  $('#p3Svg').innerHTML = Array.from({ length: N }, (_, i) => { const a = i / N * 2 * Math.PI - Math.PI / 2; return `<circle cx="${120 + Math.cos(a) * 108}" cy="${120 + Math.sin(a) * 108}" r="${i % 5 ? 2.6 : 4}"/>`; }).join('');
  function p3() {
    const c = e.crono, t = c && acha(c.id);
    $('#p3Tipo').textContent = c ? (t.tipo ?? 'tarefa') : 'pronto';
    $('#p3Titulo').textContent = c ? t.titulo : 'Nada em andamento';
    $('#p3Passo').textContent = c ? (c.resta <= 0 ? (t.nota ?? 'Tempo. Quer mais 5 minutos ou terminou?') : t.passo ?? 'Só isto, até o tempo acabar.') : 'Toque em Começar na tela 02.';
    $('#p3Tempo').textContent = c ? mmss(Math.max(0, c.resta)) : '00:00';
    $('#p3Sub').textContent = !c ? 'parado' : c.resta <= 0 ? 'acabou' : c.pausa ? 'em pausa' : `de ${c.total / 60} min`;
    const on = c ? Math.ceil(c.resta / c.total * N) : 0;
    $$('#p3Svg circle').forEach((x, i) => x.classList.toggle('on', i < on));
    for (const id of ['p3Feito', 'p3Pausa', 'p3Mais']) $(`#${id}`).disabled = !c;
    if (c && c.resta <= 0) $('#p3Pausa').disabled = true;
    $('#p3Pausa span').textContent = c?.pausa ? 'Continuar' : 'Pausar';
  }

  function p4() {
    $('#p4Hora').textContent = relogio(e.m);
    const n = [], p = plano(), c = e.crono;
    const nota = (m, titulo, texto) => n.push(`<div class="nota15"><header><span>ANOTA</span><span>${h(m)}</span></header><b>${esc(titulo)}</b><p>${esc(texto)}</p></div>`);
    if (e.m >= 465 && e.m < 570) nota(465, 'Seu dia está pronto', p.map(x => x.t.titulo).slice(0, 2).join(' e ') + (p.length > 2 ? ` e mais ${p.length - 2}` : ''));
    if (e.m >= 570 && e.m < 1035 && !e.t.some(t => t.feita) && !c) nota(570, 'Meia hora livre agora', `${agora()?.titulo ?? 'Descanse'}. Comece com 10 minutos.`);
    if (e.roupa === 1) nota(e.m, 'A roupa está batendo', 'Aviso você em 50 min para estender.');
    if (e.roupa === 2) nota(e.m, 'A máquina terminou', 'Estender leva 10 minutos.');
    if (e.m >= 1035 && e.m < 1290 && !c) nota(1035, e.extra ? 'Ainda trabalhando' : 'Trabalho encerrado', agora() ? `Agora: ${agora().titulo.toLowerCase()}` : 'Sem mais nada por hoje.');
    if (e.m >= 1290) nota(1290, 'Vamos fechar o dia?', e.fechado ? 'Dia fechado. Boa noite.' : `${abertas().length} para resolver, menos de 1 minuto.`);
    if (c) n.push(`<div class="nota15 viva"><div><b>${esc(acha(c.id).titulo)}</b><p>${c.resta <= 0 ? 'O tempo acabou' : c.pausa ? 'Em pausa' : 'Em andamento'}</p></div><strong>${mmss(Math.max(0, c.resta))}</strong><div class="barra"><i style="width:${Math.max(0, c.resta / c.total * 100)}%"></i></div></div>`);
    if (p4.html !== n.join('')) $('#p4Pilha').innerHTML = p4.html = n.join('');
    $$('#p4 .nota15').forEach(x => { if (c) x.style.animation = 'none'; });
  }

  function p5() {
    const t = acha(e.p5) ?? abertas().filter(t => t.adiada >= 3).sort((a, b) => b.adiada - a.adiada)[0];
    const f = $('#p5Folha');
    $('#p5N').textContent = t?.adiada ?? 0;
    if (!t || t.feita || t.saiu) { f.innerHTML = '<h2>Nada emperrado.</h2><p>Quando você adiar a mesma tarefa 3 vezes, ela aparece aqui.</p>'; return; }
    if (e.p5modo === 'quebra') {
      f.innerHTML = `<h2>Qual é o primeiro passo de 10 minutos?</h2><p>${esc(t.titulo)}</p><input id="p5Passo" aria-label="Primeiro passo" value="${esc(t.passo ?? '')}" placeholder="abrir o arquivo e ler" autocomplete="off"><button class="pilula12 laranja" data-s="salva"><span>Usar este passo</span></button><button class="pilula12" data-s="volta"><span>Voltar</span></button>`;
      return;
    }
    f.innerHTML = `<h2>${esc(t.titulo)}</h2><p>Adiar de novo não vai resolver. O que faz mais sentido?</p>
      <button class="saida" data-s="quebra"><b>Fazer só um pedaço</b><small>Um passo de 10 minutos</small></button>
      <button class="saida" data-s="marca"><b>Marcar um horário</b><small>Hoje, 18h, e ele avisa na hora</small></button>
      <button class="saida" data-s="decide"><b>Transformar em decisão</b><small>Sim, não ou rever em um dia certo</small></button>
      <button class="saida" data-s="desiste"><b>Desistir dela</b><small>Sai da lista, sem culpa</small></button>`;
  }

  function p6() {
    const t = acha('tenis'), sobra = SOBRA_DO_MES - e.valor;
    $('#p6Titulo').textContent = t.titulo;
    $('#p6Valor').textContent = `R$ ${e.valor}`;
    $('#p6Ok').textContent = `Comprar até R$ ${e.valor}`;
    $('#p6Cabe').innerHTML = `<div class="barra"><i class="compra" style="flex:${e.valor}"></i><i style="flex:${Math.max(0, sobra)}"></i></div><p>${sobra >= 0 ? `Cabe no mês. Pela previsão sobram R$ ${SOBRA_DO_MES.toLocaleString('pt-BR')}; comprando, <b>R$ ${sobra.toLocaleString('pt-BR')}</b>.` : `Não cabe: passa <b>R$ ${-sobra}</b> da sobra prevista.`}</p>`;
    $$('#p6 .pe15 button').forEach(b => { b.disabled = !!(t.feita || t.saiu); });
  }

  function p7() {
    const r = e.roupa, estado = i => (r >= 3 ? 'feito' : i < r ? 'feito' : i === r ? 'atual' : 'depois');
    const passos = [['Ligar a máquina', 'Você faz', '5 min'], ['Batendo', 'O app espera por você', '50 min'], ['Estender', 'Você faz', '10 min']];
    $('#p7Dica').textContent = r === 0 ? 'Agora são só 5 minutos.' : r === 1 ? 'Pode ir. Aviso quando acabar.' : r === 2 ? 'Falta só estender.' : 'Pronto. Volta na semana que vem.';
    $('#p7Passos').innerHTML = passos.map(([a, b, c], i) => `<div class="p7-passo ${estado(i)}"><i>${estado(i) === 'feito' ? '✓' : i + 1}</i><div><b>${a}</b><small>${b}</small></div><time>${c}</time></div>`).join('');
    $('#p7Ok').disabled = r >= 3;
    $('#p7Ok span').textContent = ['Liguei a máquina', 'Simular: a máquina acabou', 'Estendi', 'Feito'][r];
  }

  function p8() {
    const feitas = e.t.filter(t => t.feita), sobras = abertas();
    $('#p8Resumo').textContent = e.fechado ? '' : `${feitas.length === 1 ? '1 feita' : `${feitas.length} feitas`}. ${sobras.length ? `Decida o que fazer com ${sobras.length === 1 ? 'a que sobrou' : `as ${sobras.length} que sobraram`}.` : 'Não sobrou nada.'}`;
    $('#p8Lista').innerHTML = e.fechado ? '<p class="p8-fim">Dia fechado.<br>Boa noite.</p>' : feitas.map(t => `<div class="p8-feita">${esc(t.titulo)}</div>`).join('') + sobras.map(t => { const d = e.destino[t.id] ?? 'amanha'; return `<div class="p8-sobra"><b>${esc(t.titulo)}</b><div class="seg15"><button data-id="${t.id}" data-x="amanha" class="${d === 'amanha' ? 'on' : ''}">amanhã</button><button data-id="${t.id}" data-x="tirar" class="${d === 'tirar' ? 'on' : ''}">tirar</button></div></div>`; }).join('');
    $('#p8Ok').disabled = e.fechado;
  }

  function tudo(muda) {
    $$('.lab15 [data-m]').forEach(b => b.classList.toggle('on', +b.dataset.m === e.m));
    $$('.tela:not(#p4) .hora').forEach(x => { x.textContent = relogio(e.m); });
    p1(); p2(muda); p3(); p4(); p5(); p6(); p7(); p8();
  }
  const conclui = (t, tela, texto) => { t.feita = true; avisar(tela, texto, () => { t.feita = false; if (t.id === 'roupa') e.roupa = 0; }); };

  $('#p1Lista').addEventListener('click', ev => {
    const id = ev.target.closest('[data-troca]')?.dataset.troca;
    if (!id) return;
    if (plano().length < 3 || abertas().length - e.fora.size <= 3) e.fora.clear();
    const antes = e.fixo;
    e.fora.add(id); e.aceito = false; e.fixo = e.m > 465 ? plano() : null; avisar('p1', 'trocada', () => { e.fora.delete(id); e.fixo = antes; }); tudo();
  });
  $('#p1Dif').addEventListener('click', () => { e.extra = !e.extra; e.aceito = false; e.fixo = e.m > 465 ? plano() : null; tudo(true); });
  $('#p1Ok').addEventListener('click', () => { e.aceito = true; e.fixo ??= plano(); avisar('p1', 'plano aceito', () => { e.aceito = false; }); tudo(); });
  $('#p2Dur').addEventListener('click', ev => { const d = ev.target.closest('button')?.dataset.d; if (d) { e.dur = +d; p2(); } });
  $('#p2Comecar').addEventListener('click', () => {
    const t = agora();
    if (t.tipo === 'decisão') { $('#p6').closest('.aparelho').scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    e.crono = { id: t.id, total: e.dur * 60, resta: e.dur * 60, pausa: false }; tudo();
  });
  $('#p2Nao').addEventListener('click', () => {
    const t = agora();
    e.pulou.add(t.id); t.adiada++;
    if (t.adiada >= 3) { e.p5 = t.id; e.p5modo = ''; }
    avisar('p2', t.adiada >= 3 ? `adiada ${t.adiada} vezes · veja a 05` : 'fica para depois', () => { e.pulou.delete(t.id); t.adiada--; }); tudo(true);
  });
  $('#p2Quebrar').addEventListener('click', () => { e.p5 = agora().id; e.p5modo = 'quebra'; tudo(); $('#p5').closest('.aparelho').scrollIntoView({ behavior: 'smooth', block: 'center' }); });
  $('#p3Pausa').addEventListener('click', () => { e.crono.pausa = !e.crono.pausa; tudo(); });
  $('#p3Mais').addEventListener('click', () => { e.crono.resta = Math.max(0, e.crono.resta) + 300; e.crono.total = Math.max(e.crono.total, e.crono.resta); tudo(); });
  $('#p3Feito').addEventListener('click', () => {
    const t = acha(e.crono.id);
    e.crono = null;
    if (t.id === 'roupa' && e.roupa < 2) { e.roupa = 1; e.pulou.add('roupa'); avisar('p3', 'máquina ligada'); }
    else conclui(t, 'p3', t.tipo === 'sessão' ? 'sessão feita · conta' : 'feito');
    tudo(true);
  });
  $('#p5Folha').addEventListener('click', ev => {
    const s = ev.target.closest('[data-s]')?.dataset.s;
    if (!s) return;
    const t = acha(e.p5) ?? abertas().filter(x => x.adiada >= 3).sort((a, b) => b.adiada - a.adiada)[0], antes = { ...t };
    const volta = () => { Object.assign(t, antes); t.saiu = antes.saiu; };
    if (s === 'quebra' || s === 'volta') { e.p5 = t.id; e.p5modo = s === 'quebra' ? 'quebra' : ''; tudo(); if (s === 'quebra') $('#p5Passo').focus({ preventScroll: true }); return; }
    if (s === 'salva') { const v = $('#p5Passo').value.trim(); if (!v) return $('#p5Passo').focus(); t.passo = v; t.dur = 10; t.adiada = 0; avisar('p5', 'virou 10 minutos', volta); }
    if (s === 'marca') { t.adiada = 0; avisar('p5', 'hoje às 18h', volta); }
    if (s === 'decide') { t.tipo = 'decisão'; t.dur = 5; t.adiada = 0; t.passo = 'Sim, não ou rever em um dia certo.'; avisar('p5', 'virou decisão', volta); }
    if (s === 'desiste') { t.saiu = true; avisar('p5', 'saiu da lista', volta); }
    e.pulou.delete(t.id); e.p5 = null; e.p5modo = ''; tudo(true);
  });
  $('#p6Menos').addEventListener('click', () => { e.valor = Math.max(50, e.valor - 50); p6(); });
  $('#p6Mais').addEventListener('click', () => { e.valor += 50; p6(); });
  $('#p6').addEventListener('click', ev => {
    const d = ev.target.closest('[data-dec]')?.dataset.dec, t = acha('tenis');
    if (!d) return;
    if (d === 'comprar') conclui(t, 'p6', `na lista · até R$ ${e.valor}`);
    else { t.saiu = true; avisar('p6', d === 'nao' ? 'decidido: não comprar' : 'volta no dia 5', () => { t.saiu = false; }); }
    tudo(true);
  });
  $('#p7Ok').addEventListener('click', () => {
    e.roupa++;
    if (e.crono?.id === 'roupa') e.crono = null;
    if (e.roupa === 1) e.pulou.add('roupa');
    if (e.roupa === 3) conclui(acha('roupa'), 'p7', 'roupa feita');
    tudo(true);
  });
  $('#p8Lista').addEventListener('click', ev => { const b = ev.target.closest('[data-x]'); if (b) { e.destino[b.dataset.id] = b.dataset.x; p8(); } });
  $('#p8Ok').addEventListener('click', () => { const saem = abertas().filter(t => e.destino[t.id] === 'tirar'); saem.forEach(t => { t.saiu = true; }); e.fechado = true; e.crono = null; avisar('p8', 'dia fechado', () => { saem.forEach(t => { t.saiu = false; }); e.fechado = false; }); tudo(); });
  $('.lab15').addEventListener('click', ev => {
    const b = ev.target.closest('button');
    if (!b) return;
    if (b.id === 'recomeca') { clearTimeout(e.aviso); $$('.torrada').forEach(x => x.classList.remove('visivel')); zera(); } else { e.fixo ??= plano(); e.m = +b.dataset.m; e.pulou = new Set(e.roupa === 1 ? ['roupa'] : []); e.durDe = null; }
    tudo(true);
  });
  setInterval(() => { const c = e.crono; if (c && !c.pausa && c.resta > 0) { c.resta = Math.max(0, c.resta - 15); if (c.resta === 0) tudo(); else { p3(); p4(); } } }, 250);
  zera();
  tudo();
})();
