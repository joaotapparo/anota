(() => {
  'use strict';
  const { $, $$, esc, conta, revela, rola } = window.R11, I = window.R20, P = window.P32, REDUZ = window.R11.REDUZ;
  const par = new URLSearchParams(location.search);
  window.R32 = { mini: ['escada', 'chave'].includes(par.get('peca')) ? par.get('peca') : 'mapa' };
  const D = window.D32, est = { ...D, tri: 0, vaga: 'v1', req: 'r1', reqs: D.reqs.map(([id, nome, n, nivel]) => ({ id, nome, n, nivel, obrigatorio: true })) };
  const pronta = p => p.revisto || p.tarefas.every(q => q.tem + (p.troca ? p.comp : 0) >= q.alvo);
  const REVISAO = ['refazer o currículo-base', 'rever o tipo de vaga', '2 entrevistas simuladas'], REV_BUG = ['trocar de programa', 'rever o tipo de falha', 'refazer um relatório recusado'];
  const emRevisao = p => !!p.troca && !p.revisto && !pronta(p) && (p.comp >= p.troca.max || (p.troca.txt === window.TROCA32.entrevista.txt && est.seca >= 300));
  const FASES = ['quero', 'mandei', 'entrevista', 'proposta', 'não deu'];
  const SECOES = [['plano', 'plano'], ['vagas', 'vagas'], ['falta', 'o que falta']];
  let secao = 'plano', timer = 0, faseSel = null;
  const tri = () => est.tris[est.tri], prox = () => tri().passos.find(p => !p.on), feitos = t => t.passos.filter(p => p.on).length;
  const html = (el, h) => { if (el.innerHTML !== h) el.innerHTML = h; };
  const num = (el, v) => { el.style.setProperty('--n', String(v).length); conta(el, v, { de: el.dataset.v === undefined ? 0 : +el.dataset.v, dur: el.dataset.v === undefined ? 1400 : 900 }); el.dataset.v = v; };
  const segs = (f, cor = 'tinta') => `<span class="segs">${Array.from({ length: 24 }, (_, k) => `<i class="${k < Math.max(f > 0 ? 1 : 0, Math.round(f * 24)) ? `on ${cor}` : ''}" style="--k:${k}"></i>`).join('')}</span>`;
  const grupo = (rot, total, linhas) => linhas ? `<section><header><span class="mono">${rot}</span><b>${total}</b></header>${linhas}</section>` : '';
  const pecas = { escada: P.escada($('#pecaEscada')), chave: P.chave($('#pecaChave')), gaveta: P.gaveta($('#pecaGaveta'), id => { est.vaga = id; desenha(); }), fecha: P.fechadura($('#pecaFecha')), mapa: P.mapa($('#pecaMapa'), id => { faseSel = id; desenha(); }) };
  const mapa = () => window.R32.mini === 'mapa', aberto = i => est.hoje >= est.tris[i].inicio || est.tris.slice(0, i).every(t => t.passos.every(p => p.on));

  function avisa(txt, desfaz) {
    const a = $('#aviso'); $('span', a).textContent = txt; a.classList.add('visivel'); clearTimeout(timer); timer = setTimeout(() => a.classList.remove('visivel'), 4200);
    $('button', a).onclick = () => { desfaz(); a.classList.remove('visivel'); desenha(); };
  }

  function vPlano(entrada) {
    const t = tri(), p = prox(), falta = t.passos.length - feitos(t);
    num($('#plNum'), falta); html($('#plLado'), `<span>${falta === 1 ? 'passo' : 'passos'}</span><span>até ${t.fim}</span>`);
    html($('#plSub'), p ? `agora: <b>${esc(p.nome)}</b> · ${feitos(t)} de ${t.passos.length} feitos` : `<b>trimestre pronto</b> · ${t.passos.length} de ${t.passos.length} feitos`);
    const linha = q => `<button class="l32 ${q.on ? 'feito' : ''} ${q === p ? 'agora' : ''}" data-passo="${q.id}" aria-pressed="${q.on}"><span class="marca">✓</span><span>${esc(q.nome)}</span><span class="mono ${q === p ? 'atencao' : ''}">${q === p ? 'agora' : q.on ? 'feito' : q.quando}</span></button>`;
    html($('#plLista'), ['mostrar o que sei', 'me candidatar'].map((rot, g) => { const l = t.passos.filter(q => q.g === g); return grupo(rot, `${l.filter(q => q.on).length} de ${l.length}`, l.map(linha).join('')); }).join(''));
    $('#plFeito').disabled = !p; $('#plProx').textContent = p ? p.nome : 'tudo feito';
    I.azulejos($('#plTri'), est.tris.map((q, i) => ({ id: i, t: i === est.tri ? 0 : 2, attr: `data-tri="${i}"`, num: `${feitos(q)}<small>de ${q.passos.length}</small>`, nome: q.nome, freq: q.titulo, ok: '' })));
    $$('#plTri .tile').forEach((el, i) => { el.classList.toggle('t0', i === est.tri); el.classList.toggle('t2', i !== est.tri); });
    html($('#metas'), est.metas.map(([n, v, m, mais], i) => `<div class="v32 conta32"><span class="nome">${n}</span>${segs(v / m)}<b>${v.toLocaleString('pt-BR')} <span class="mono">de ${m.toLocaleString('pt-BR')}</span></b>${mais ? `<button class="bt" data-meta="${i}" aria-label="somar 1 em ${n}">+</button>` : '<span></span>'}</div>`).join(''));
    $('#metN').textContent = '2027';
    const r = Math.ceil(falta / t.meses); num($('#ritmo'), r); $('#ritmoTxt').textContent = falta ? `${r === 1 ? 'passo' : 'passos'} por mês fecham` : 'trimestre fechado'; $('#pronto').textContent = `pronto quando ${t.pronto}`;
    const ordem = [...t.passos.filter(q => q.on), ...t.passos.filter(q => !q.on)].map(q => ({ id: q.id, on: q.on, agora: q === p, txt: q.nome, rot: q === p ? 'agora' : '', cls: q === p ? 'agora' : '', attr: `data-passo="${q.id}"` }));
    $('#pecaEscada').hidden = window.R32.mini !== 'escada'; $('#pecaChave').hidden = window.R32.mini !== 'chave';
    pecas.escada.por(ordem, entrada); pecas.chave.por(ordem, entrada);
  }

  function vMapa(entrada) {
    const lista = est.tris.flatMap((t, m) => [...t.passos.map((p, k) => ({ id: p.id, nome: p.nome, quando: p.quando, on: p.on, m, k, outros: !!p.troca, aberto: aberto(m) })), { id: `porta${m}`, nome: m < 3 ? `porta para ${est.tris[m + 1].nome}` : 'proposta de pleno na mão', porta: true, m, k: t.passos.length, aberto: aberto(m), on: t.passos.every(p => p.on) }]);
    const fases = lista.filter(n => !n.porta), ok = fases.filter(n => n.on).length, livres = fases.filter(n => !n.on && n.aberto), agora = livres.find(n => n.m === livres.at(-1).m); if (agora) agora.agora = true;
    const f = lista.find(n => n.id === faseSel) ?? agora ?? lista.at(-1), t = est.tris[f.m], atual = est.tris[(agora ?? f).m];
    num($('#maNum'), ok); html($('#maLado'), `<span>de ${fases.length}</span><span>fases feitas</span>`); $('#maMundo').textContent = `mundo ${est.tris.indexOf(atual) + 1} de 4 · ${atual.titulo}`; $('#maPct').textContent = `${Math.round(ok / fases.length * 100)}% do ano`;
    html($('#maSegs'), `<span class="segs">${fases.map((n, k) => `<i class="${n.on ? 'on tinta' : n.agora ? 'on alto' : ''}" style="--k:${k}"></i>`).join('')}</span>`);
    const faltam = t.passos.filter(p => !p.on).length, p = t.passos.find(q => q.id === f.id), estado = f.on ? 'feita' : f.agora ? 'agora' : f.aberto ? 'aberta' : 'fechada';
    html($('#maFase'), `<p class="mono"><span class="${f.agora ? 'sinal-t' : ''}">${estado}</span> · ${f.porta ? `fim de ${t.nome}` : `fase ${f.k + 1} de ${t.passos.length}`}</p><h2>${esc(f.nome)}</h2><p>${!f.aberto ? `abre em <b>${t.nome.slice(0, 3)}</b> ou ao terminar <b>${est.tris[f.m - 1].nome}</b>` : f.porta ? (f.on ? 'porta aberta' : `faltam <b>${faltam}</b> fases`) : p.on && p.revisto ? 'passou pela <b>revisão</b>' : p.on && p.comp ? 'passou por <b>esforço</b>' : `prazo: <b>${f.quando}</b> · ${f.outros ? 'depende dos outros' : 'depende de você'}`}</p>`);
    const rev = p && emRevisao(p), linhas = !p ? [] : rev ? (p.troca.txt === window.TROCA32.aceito.txt ? REV_BUG : REVISAO).map((txt, k) => ({ txt, k, on: !!p.rev?.[k], tipo: 'rev' })) : p.tarefas.map((q, k) => ({ ...q, k, on: q.tem + (p.troca ? p.comp : 0) >= q.alvo, tipo: 'tarefa' }));
    const troca = p?.troca && !rev && !p.on ? `<button class="l32 troca32" data-troca="${f.id}" ${!f.aberto || pronta(p) ? 'disabled' : ''}><span class="marca">+</span><span>compensar 1: ${p.troca.txt}</span><span class="mono">${p.comp} de ${p.troca.max}</span></button>` : '';
    html($('#maInfo'), p ? `<p class="mono cab32"><span>${rev ? 'revisão · vale pelo que falta' : 'para passar de fase'}</span><b>${linhas.filter(q => q.on).length} de ${linhas.length}</b></p><div class="tarefas32">${linhas.map(q => `<button class="l32 ${q.on ? 'feito' : ''}" data-${q.tipo}="${q.k}" data-de="${f.id}" aria-pressed="${q.on}" ${f.aberto ? '' : 'disabled'}><span class="marca">${q.on || !(q.alvo > 1) ? '✓' : '+'}</span><span>${esc(q.txt)}</span><span class="mono">${q.alvo > 1 ? `${q.tem}/${q.alvo}` : ''}</span></button>`).join('')}${troca}</div>` : `<p class="mono cab32"><span>pronto quando</span></p><p>${esc(t.pronto)}</p>`);
    const bt = $('#maFeito'), resta = linhas.filter(q => !q.on).length; bt.disabled = !f.aberto || !p || p.on || !pronta(p); bt.dataset.passo = bt.disabled ? '' : f.id;
    $('#maAcao').textContent = !f.aberto ? 'Fase fechada' : f.porta ? (f.on ? 'Porta aberta' : 'Porta fechada') : p.on ? 'Fase concluída' : bt.disabled ? `${resta === 1 ? 'Falta' : 'Faltam'} ${resta} ${resta === 1 ? 'tarefa' : 'tarefas'}` : 'Concluir fase';
    pecas.mapa.por(est.tris.map((q, i) => ({ nome: q.nome, titulo: q.titulo, n: q.passos.length + 1, ok: feitos(q), aberto: aberto(i), feito: feitos(q) === q.passos.length, atual: q === atual })), lista, f.id, entrada);
  }

  function vVagas(entrada) {
    const abertas = est.vagas.filter(v => v.fase === 0), vivas = est.vagas.filter(v => v.fase > 0 && v.fase < 4), falta = Math.max(0, est.semana - est.mandadas), v = est.vagas.find(q => q.id === est.vaga);
    num($('#vaNum'), falta); html($('#vaLado'), '<span>para mandar</span><span>até domingo</span>');
    html($('#vaSub'), `<b>${est.mandadas}</b> de ${est.semana} nesta semana · <b>${abertas.length}</b> prontas aqui`);
    const linha = q => `<div class="v32 ${q === v ? 'sel' : ''}"><button class="nome" data-vaga="${q.id}">${esc(q.nome)}</button>${segs((q.nota ?? 0) / 10, q.perto && !q.fase ? 'alto' : 'tinta')}<b>${q.nota?.toFixed(1).replace('.', ',') ?? '—'}</b><span class="mono ${q.perto && !q.fase ? 'atencao' : ''}">${q.fase ? FASES[q.fase] : q.prazo}</span><button class="bt" data-avanca="${q.id}" aria-label="avançar ${esc(q.nome)}">→</button></div>`;
    html($('#vaLista'), grupo('prontas para mandar', `${abertas.length} vagas`, abertas.map(linha).join('')) + grupo('em conversa', `${vivas.length} vagas`, vivas.map(linha).join('')));
    $('#vaAcao').textContent = v.fase === 0 ? 'Já mandei' : 'Avançou'; $('#vaQual').textContent = v.nome; $('#vaMandar').disabled = v.fase > 2;
    html($('#vaFicha'), `<div class="f32"><h2>${esc(v.nome)}</h2><p>${esc(v.cargo)}</p><dl><div><dt>andamento</dt><dd class="op32">${FASES.map((f, i) => `<button class="${i === v.fase ? 'on' : ''}" aria-pressed="${i === v.fase}" data-fase="${i}">${f}</button>`).join('')}</dd></div><div><dt>trabalho</dt><dd>${v.modo}</dd></div><div><dt>por quê</dt><dd>${esc(v.obs)}</dd></div></dl></div>`);
    html($('#vaBarras'), I.linhas([...est.barras.map(b => b[0]), est.mandadas], [...est.barras.map(b => b[1]), 'agora'], est.barras.length, x => x, false));
    $$('#vaBarras i').forEach(i => i.style.setProperty('--h', i.dataset.h));
    const ent = est.vagas.filter(q => q.fase === 2 || q.fase === 3).length; num($('#entNum'), ent); $('#entTxt').textContent = ent === 1 ? 'entrevista este ano' : 'entrevistas este ano'; $('#entSub').textContent = `de ${est.metas[1][2]}${ent ? ` · uma a cada ${Math.round((est.antes + est.mandadas) / ent)} vagas` : ' · nenhuma ainda'}`;
    pecas.gaveta.por(est.vagas.map(q => ({ id: q.id, on: q.fase > 0, alerta: q.perto, sel: q === v, txt: q.nome, rot: q.fase ? FASES[q.fase] : q.prazo, cls: q.perto && !q.fase ? 'agora' : '', attr: `data-vaga="${q.id}"` })), entrada);
  }

  function vFalta(entrada) {
    const fora = est.reqs.filter(r => r.nivel < 2), por = (a, b) => b.n - a.n, r = est.reqs.find(q => q.id === est.req), tem = Math.round(est.reqs.reduce((s, q) => s + q.n * q.nivel / 2, 0) / est.reqs.reduce((s, q) => s + q.n, 0) * 100), topo = [...fora].sort(por)[0];
    num($('#faNum'), fora.length); html($('#faLado'), `<span>requisitos</span><span>ainda faltam</span>`);
    html($('#faSub'), topo ? `mais pedido: <b>${esc(topo.nome)}</b> · em ${topo.n} vagas` : '<b>a porta abre</b> · nada falta');
    const linha = q => `<div class="v32 larga ${q === r ? 'sel' : ''}"><button class="nome" data-req="${q.id}">${esc(q.nome)}</button>${segs(q.n / est.maxReq, q.nivel ? 'tinta' : 'alto')}<b>${q.n} <span class="mono">vagas</span></b><button class="bt" data-sobe="${q.id}" aria-label="avancei em ${esc(q.nome)}">+</button></div>`;
    html($('#faLista'), [[0, 'falta'], [1, 'tenho em parte']].map(([k, rot]) => { const l = est.reqs.filter(q => q.nivel === k).sort(por); return grupo(rot, l.length, l.map(linha).join('')); }).join(''));
    $('#faQual').textContent = r.nivel === 2 ? 'já tenho' : r.nome; $('#faAvanca').disabled = r.nivel === 2;
    const cobre = ids => Math.round(ids.reduce((s, i) => s + est.reqs[i].nivel / 2, 0) / ids.length * 100);
    I.azulejos($('#faTiles'), est.entra.map(([v, ids]) => [est.vagas.find(q => q.id === v).nome, ids]).map(([nome, ids], i) => ({ id: nome, t: 2, attr: `data-empresa="${i}"`, num: `${cobre(ids)}<small>%</small>`, nome, freq: cobre(ids) === 100 ? 'pode mandar' : `falta ${est.reqs[ids.find(k => est.reqs[k].nivel < 2)]?.nome ?? ''}`, ok: '' })));
    const melhores = $$('#faTiles .tile'); melhores.forEach(t => { const cheia = $('b', t).textContent.startsWith('100'); t.classList.toggle('t0', cheia); t.classList.toggle('t2', !cheia); });
    html($('#certs'), est.certs.map(([n, v]) => `<div class="v32 conta32"><span class="nome">${n}</span>${segs(v / 24)}<b>${v}</b><span></span></div>`).join(''));
    num($('#temNum'), tem); $('#temSub').textContent = `você já tem · ${est.reqs.filter(q => q.nivel === 2).length} de ${est.reqs.length} por inteiro`;
    pecas.fecha.por(est.reqs.map(q => ({ id: q.id, nivel: q.nivel, obrigatorio: q.obrigatorio, txt: q.nome, rot: ['falta', 'em parte', ''][q.nivel], cls: q.nivel ? '' : 'agora', attr: `data-req="${q.id}"` })), entrada);
  }

  function desenha(entrada = false) {
    const n = { plano: `${feitos(tri())}/${tri().passos.length}`, vagas: est.vagas.filter(v => v.fase === 0).length, falta: est.reqs.filter(r => r.nivel < 2).length };
    html($('#abas'), SECOES.map(([id, rot]) => `<li><button class="${id === secao ? 'ativa' : ''}" data-aba="${id}" ${id === secao ? 'aria-current="true"' : ''}>${rot} <span class="n">${n[id]}</span></button></li>`).join(''));
    $$('.dv').forEach(d => { d.hidden = d.dataset.secao !== (secao === 'plano' && mapa() ? 'mapa' : secao); });
    ({ plano: mapa() ? vMapa : vPlano, vagas: vVagas, falta: vFalta })[secao](entrada);
    $('#simSeca').hidden = $('#simData').hidden = secao !== 'plano' || !mapa(); $('.lab span').textContent = est.real ? 'Seus dados · só neste Mac' : 'Rodada 32 · Carreira';
    $$('.lab [data-peca]').forEach(b => { b.classList.toggle('on', b.dataset.peca === window.R32.mini); b.hidden = secao !== 'plano'; });
  }
  function abre(id) { secao = SECOES.some(s => s[0] === id) ? id : 'plano'; history.replaceState(null, '', `#carreira/${secao}`); desenha(true); revela($('.dv:not([hidden])')); }
  function marca(id) { const p = est.tris.flatMap(t => t.passos).find(q => q.id === id); p.on = !p.on; desenha(); avisa(p.on ? `feito · ${p.nome}` : `reaberto · ${p.nome}`, () => { p.on = !p.on; }); }
  function fase(id, nova) { const v = est.vagas.find(q => q.id === id), antes = v.fase, mandadas = est.mandadas; if (nova === antes) return; v.fase = nova; if (!antes && nova < 4) est.mandadas += 1; if (antes && !nova) est.mandadas -= 1; est.vaga = id; desenha(); avisa(`${v.nome} · ${FASES[nova]}`, () => { v.fase = antes; est.mandadas = mandadas; }); }
  function sobe(id) { const r = est.reqs.find(q => q.id === id); if (r.nivel === 2) return; r.nivel += 1; est.req = id; desenha(); avisa(`${r.nome} · ${['', 'em parte', 'já tenho'][r.nivel]}`, () => { r.nivel -= 1; }); }

  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    const alvo = est.tris.flatMap(t => t.passos).find(p => p.id === (d.de ?? d.troca));
    if (d.tarefa !== undefined) { const q = alvo.tarefas[+d.tarefa], antes = q.tem, on = alvo.on; faseSel = alvo.id; q.tem = q.alvo === 1 ? 1 - q.tem : Math.min(q.alvo, q.tem + 1); if (q.tem === antes) return; if (alvo.troca && q.txt === 'entrevistas') est.seca = 0; if (!pronta(alvo)) alvo.on = false; desenha(); avisa(`${q.txt} · ${q.alvo > 1 ? `${q.tem} de ${q.alvo}` : q.tem ? 'feito' : 'reaberto'}`, () => { q.tem = antes; alvo.on = on; }); }
    else if (d.rev !== undefined) { faseSel = alvo.id; alvo.rev ??= []; const seca = est.seca; alvo.rev[+d.rev] = !alvo.rev[+d.rev]; if ([0, 1, 2].every(k => alvo.rev[k])) { alvo.revisto = true; est.seca = 0; } desenha(); avisa(alvo.revisto ? 'revisão completa' : 'revisão · anotado', () => { alvo.rev[+d.rev] = !alvo.rev[+d.rev]; alvo.revisto = false; est.seca = seca; }); }
    else if (d.troca) { faseSel = alvo.id; alvo.comp += 1; desenha(); avisa(`compensado · ${alvo.comp} de ${alvo.troca.max}`, () => { alvo.comp -= 1; }); }
    else if (b.id === 'simSeca') { est.seca = 300; faseSel = est.tris[0].passos.find(p => p.troca?.txt === window.TROCA32.entrevista.txt).id; desenha(); }
    else if (b.id === 'simData') { const i = est.tris.findIndex(t => t.inicio > est.hoje); if (i > 0) { est.hoje = est.tris[i].inicio; faseSel = null; desenha(); } }
    else if (d.fora) location.href = `../../r31/web/index.html?sem-abertura#${d.fora}`;
    else if (d.aba) abre(d.aba);
    else if (d.passo) { faseSel = null; marca(d.passo); }
    else if (b.id === 'plFeito') { const p = prox(); if (p) marca(p.id); }
    else if (d.tri) { est.tri = +d.tri; desenha(true); }
    else if (d.meta) { const m = est.metas[+d.meta]; m[1] += 1; desenha(); avisa(`${m[0]} · mais um`, () => { m[1] -= 1; }); }
    else if (d.vaga) { est.vaga = d.vaga; desenha(); }
    else if (d.avanca) { const v = est.vagas.find(q => q.id === d.avanca); if (v.fase < 3) fase(v.id, v.fase + 1); }
    else if (d.fase) fase(est.vaga, +d.fase);
    else if (b.id === 'vaMandar') { const v = est.vagas.find(q => q.id === est.vaga); fase(v.id, v.fase + 1); }
    else if (d.req) { est.req = d.req; desenha(); }
    else if (d.sobe) sobe(d.sobe);
    else if (b.id === 'faAvanca') sobe(est.req);
    else if (d.empresa) { est.vaga = est.entra[+d.empresa][0]; abre('vagas'); }
    else if (d.peca) { window.R32.mini = d.peca; faseSel = null; abre('plano'); }
  });
  addEventListener('hashchange', () => abre(location.hash.split('/')[1]));
  rola(); I.barra($('#comando')); abre(location.hash.split('/')[1]);
})();
