(() => {
  'use strict';
  const { $, $$, esc, conta, revela, rola } = window.R11, I = window.R20, P = window.P33, D = window.D33;
  const AREAS = [['ofensiva', 'ofensiva'], ['appsec', 'appsec'], ['soc', 'soc'], ['infra', 'infra'], ['iam', 'acessos'], ['grc', 'grc']], NIVEIS = { meu: ['estágio', 'júnior', 'júnior/pleno', 'pleno', 'sem nível'], acima: ['pleno/sênior', 'sênior', 'especialista', 'liderança'] }, FASES = ['para mandar', 'mandei', 'entrevista', 'proposta', 'não deu'], ACAO = ['Mandei', 'Chamaram', 'Veio proposta', 'Proposta na mão', 'Voltar para a fila'];
  const peso = { ofensiva: 0, appsec: 0, soc: 1, iam: 2, infra: 3, grc: 4 }, est = { areas: new Set(), nivel: 'meu', busca: '', fase: 0, vaga: null, hab: null, lida: null, dias: [0, 0, 0, 0, 0, 0, 0] };
  const real = Object.fromEntries(D.habs.map(h => [h.id, h.n])), hoje = D.dia; D.vagas.forEach((v, i) => { v.ordem = (v.pronto ? 0 : 1000 + (NIVEIS.meu.includes(v.nivel) ? 0 : 1000) + peso[v.area] * 100 + v.dias) + i / 1000; });
  let secao = 'vagas', timer = 0;
  const limpa = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), html = (el, h) => { if (el.innerHTML !== h) el.innerHTML = h; };
  const num = (el, v) => { if (+el.dataset.v === v) return; el.style.setProperty('--n', String(v).length); conta(el, v, { de: +(el.dataset.v ?? 0), dur: 700 }); el.dataset.v = v; };
  function avisa(txt, desfaz) { const a = $('#aviso'), b = $('button', a); $('span', a).textContent = txt; a.classList.add('visivel'); clearTimeout(timer); timer = setTimeout(() => a.classList.remove('visivel'), 4200); b.hidden = !desfaz; b.onclick = () => { desfaz(); a.classList.remove('visivel'); desenha(); }; }

  const passaFiltro = (v, semArea) => (semArea || !est.areas.size || est.areas.has(v.area)) && (est.fase || est.nivel === 'todos' || v.pronto || NIVEIS[est.nivel].includes(v.nivel)) && (!est.busca || limpa(`${v.nome} ${v.cargo} ${v.certs}`).includes(limpa(est.busca)));
  const lista = () => D.vagas.filter(v => v.fase === est.fase && passaFiltro(v)).sort((a, b) => a.ordem - b.ordem);
  const quando = v => v.fase ? FASES[v.fase] : v.prazo || (v.dias ? `há ${v.dias} dias` : 'hoje');
  const fichario = P.fichario($('#pecaFichario'), { aoFolhear: anda, aoSoltar: b => manda(b), aoBandeja: b => { est.fase = est.fase === b ? 0 : b; est.vaga = null; desenha(); } });
  function anda(q) { const l = lista(), i = l.findIndex(v => v.id === est.vaga), n = Math.max(0, Math.min(l.length - 1, i + q)); if (l[n]) { est.vaga = l[n].id; desenha(); $('#fila .sel')?.scrollIntoView({ block: 'nearest' }); } }
  function manda(fase) {
    const l = lista(), i = l.findIndex(v => v.id === est.vaga), v = l[i]; if (!v || fichario.ocupado() || v.fase === fase) return;
    const troca = () => { const antes = v.fase, prox = l[i + 1] ?? l[i - 1]; v.fase = fase; const soma = !antes && fase < 4 ? 1 : antes && !fase ? -1 : 0; est.dias[hoje] = Math.max(0, est.dias[hoje] + soma); est.vaga = prox?.id ?? null; desenha(); avisa(`${v.nome} · ${FASES[fase]}`, () => { v.fase = antes; est.dias[hoje] -= soma; est.vaga = v.id; }); };
    if (fase) fichario.manda(fase, troca); else troca();
  }
  function tarde() { const l = lista(), i = l.findIndex(v => v.id === est.vaga), v = l[i]; if (!v || est.fase) return; const antes = v.ordem; v.ordem = Math.max(...D.vagas.map(q => q.ordem)) + 1; est.vaga = (l[i + 1] ?? l[0]).id; desenha(); avisa(`${v.nome} · foi para o fim da fila`, () => { v.ordem = antes; est.vaga = v.id; }); }
  const abreAnuncio = () => { const v = D.vagas.find(q => q.id === est.vaga); if (v) window.open(v.url, '_blank', 'noopener'); };

  function vVagas() {
    const l = lista(); if (!l.some(v => v.id === est.vaga)) est.vaga = l[0]?.id ?? null; const i = Math.max(0, l.findIndex(v => v.id === est.vaga)), v = l[i], feitas = est.dias.reduce((a, b) => a + b, 0), falta = Math.max(0, D.meta - feitas), porDia = Math.ceil(D.meta / 7);
    num($('#vaNum'), falta); html($('#vaLado'), `<span>para mandar</span><span>${hoje === 6 ? 'até hoje, domingo' : 'até domingo'}</span>`);
    html($('#semana'), est.dias.map((q, k) => `<div class="${k === hoje ? 'hoje' : ''}" title="${q} mandadas"><i>${Array.from({ length: 5 }, (_, z) => `<u class="${q > z * porDia / 5 ? 'on' : ''}"></u>`).join('')}</i>${'stqqssd'[k]}</div>`).join(''));
    const doNivel = D.vagas.filter(q => q.fase === est.fase && passaFiltro(q, true)); html($('#areas'), AREAS.map(([id, n]) => [id, n, doNivel.filter(q => q.area === id).length]).filter(a => a[2] || est.areas.has(a[0])).map(([id, n, q]) => `<button data-area="${id}" class="${est.areas.has(id) ? 'on' : ''}" aria-pressed="${est.areas.has(id)}">${n} ${q}</button>`).join(''));
    html($('#niveis'), [['meu', 'meu nível'], ['acima', 'acima'], ['todos', 'todos']].map(([id, n]) => `<button data-nivel="${id}" ${est.fase ? 'disabled' : ''} class="${est.nivel === id ? 'on' : ''}" aria-pressed="${est.nivel === id}">${n}</button>`).join(''));
    const linha = q => `<button data-vaga="${q.id}" class="${q === v ? 'sel' : ''}" title="${esc(`${q.nome} · ${q.cargo}`)}"><span>${esc(q.nome)}<small>${q.prazo && !q.fase ? esc(q.nivel) : AREAS.find(a => a[0] === q.area)[1]}</small></span><span class="mono ${q.prazo && !q.fase ? 'atencao' : ''}">${esc(q.prazo && !q.fase ? q.prazo : q.nivel)}</span></button>`, grupo = (n, g) => g.length ? `<header><span>${n}</span><span>${g.length}</span></header>${g.map(linha).join('')}` : '';
    html($('#fila'), est.fase ? grupo(FASES[est.fase], l) : grupo('currículo pronto', l.filter(q => q.pronto)) + grupo('na fila', l.filter(q => !q.pronto))); if (!l.length) html($('#fila'), `<p class="com29-vazio">${est.busca || est.areas.size ? 'nada com esse filtro' : 'bandeja vazia'}</p>`);
    if (v && !fichario.ocupado()) html($('#ficha'), `<div class="topo mono"><span>${i + 1} de ${l.length}</span><span class="mono ${v.prazo && !v.fase ? 'atencao' : ''}">${esc(quando(v))}</span></div><h2>${esc(v.nome)}</h2><p class="cargo">${esc(v.cargo)}</p><dl><div><dt>área</dt><dd>${AREAS.find(a => a[0] === v.area)[1]} · ${v.nivel}</dd></div><div><dt>pede</dt><dd title="${esc(v.certs)}">${esc(v.certs) || 'nenhum certificado'}</dd></div><div><dt>currículo</dt><dd>${v.pronto ? '<b>pronto para mandar</b>' : 'falta adaptar'}</dd></div></dl>`);
    $('#vaAcao').textContent = ACAO[est.fase]; $('#vaMandar').disabled = !v || est.fase === 3; $('#btTarde').hidden = !!est.fase; html($('#btFora'), est.fase === 4 ? '' : est.fase ? 'não deu <kbd>x</kbd>' : 'não serve <kbd>x</kbd>'); $('#btFora').hidden = est.fase === 4;
    fichario.por(l.length, i, [1, 2, 3, 4].map(f => D.vagas.filter(q => q.fase === f).length), est.fase);
  }

  const nivel = id => D.habs.find(h => h.id === id).n, passa = (v, n = nivel) => v.pede.every(p => n(p) > 0), abertas = n => D.lidas.filter(v => passa(v, n)).length;
  const som = P.som($('#pecaSom'), { aoMexer: (id, n) => { D.habs.find(h => h.id === id).n = n; est.hab = id; est.lida = null; desenha(); }, aoHabilidade: id => { if (est.hab === id && !est.lida) return; est.hab = id; est.lida = null; desenha(); }, aoVaga: id => { est.lida = est.lida === id ? null : id; est.hab = null; desenha(); } });
  function dicas() { const agora = abertas(id => real[id]); return D.habs.filter(h => real[h.id] === 0).map(h => ({ h, ganho: abertas(id => id === h.id ? 1 : real[id]) - agora, pedem: D.lidas.filter(v => v.pede.includes(h.id)).length })).sort((a, b) => b.ganho - a.ganho || b.pedem - a.pedem).slice(0, 3); }
  function vFalta() {
    if (!est.hab && !est.lida) est.hab = dicas()[0]?.h.id ?? D.habs[0].id; const ok = abertas(), antes = abertas(id => real[id]), mudou = D.habs.filter(h => h.n !== real[h.id]), dif = ok - antes; num($('#faNum'), ok); html($('#faLado'), `<span>de ${D.lidas.length} vagas lidas</span><span>${mudou.length ? `simulando · ${dif < 0 ? '−' : '+'}${Math.abs(dif)}` : 'em que nada falta de vez'}</span>`);
    html($('#dicas'), dicas().map(({ h, ganho, pedem }) => `<button data-dica="${h.id}" class="${h.n !== real[h.id] ? 'on' : ''}" aria-pressed="${h.n !== real[h.id]}"><b>+${ganho}</b><span>${esc(h.nome)}<span class="mono">pedem: ${pedem} ${pedem === 1 ? 'vaga' : 'vagas'}</span></span></button>`).join(''));
    const h = D.habs.find(q => q.id === est.hab), v = D.lidas.find(q => q.id === est.lida), estado = ['falta', 'em parte', 'tenho'];
    som.por(D.habs.map(q => ({ ...q, real: real[q.id] })), D.lidas.map(q => ({ ...q, passa: passa(q) })), est.hab, est.lida);
    if (v) { const f = v.pede.filter(p => !nivel(p)); html($('#faEsq'), `<p class="mono">${passa(v) ? 'você passa' : `${f.length === 1 ? 'falta' : 'faltam'} ${f.length}`}</p><h2>${esc(v.nome)}</h2><p>${esc(v.cargo)}</p>`); html($('#faMeio'), `<p class="mono cab32"><span>o que ela pede</span><b>${v.pede.length - f.length} de ${v.pede.length}</b></p><p class="pede33">${v.pede.map(p => `<button data-hab="${p}" class="${nivel(p) ? '' : 'nao'}">${esc(D.habs.find(q => q.id === p).nome)} · ${estado[nivel(p)]}</button>`).join('')}</p>`); }
    else { const pede = D.lidas.filter(q => q.pede.includes(h.id)); html($('#faEsq'), `<p class="mono">${h.n === real[h.id] ? 'hoje' : 'e se'}</p><h2>${esc(h.nome)}</h2><div class="op32" role="group" aria-label="quanto sei">${estado.map((t, k) => `<button data-nv="${k}" class="${h.n === k ? 'on' : ''}" aria-pressed="${h.n === k}">${t}</button>`).join('')}</div>`); html($('#faMeio'), `<p class="mono cab32"><span>quem pede</span><b>${pede.length} de ${D.lidas.length}</b></p><p class="pede33">${pede.map(q => `<button data-lida="${q.id}" class="${passa(q) ? '' : 'nao'}">${esc(q.nome)}</button>`).join('')}</p><p class="mono" style="margin-top:8px">${h.prova ? `você já tem: ${esc(h.prova)}` : 'nada registrado ainda'}</p>`); }
    $('#faVolta').hidden = !mudou.length; const alvo = v ? D.habs.find(q => v.pede.includes(q.id) && !q.n) : h.n < 2 ? h : null, b = $('#faAcao'); b.disabled = !mudou.length && !alvo; b.dataset.faz = mudou.length ? 'guarda' : 'estuda'; b.dataset.alvo = alvo?.id ?? ''; html(b, mudou.length ? `<span class="pilula-ic">✓</span><span>Já sei isso</span>` : `<span class="pilula-ic">+</span><span>${alvo ? 'Criar tarefa de estudo' : 'Nada a estudar'}</span>`);
  }

  function desenha() {
    html($('#abas'), [['plano', 'plano', ''], ['vagas', 'vagas', D.vagas.filter(v => !v.fase).length], ['falta', 'o que falta', D.habs.filter(h => !real[h.id]).length]].map(([id, r, n]) => `<li><button class="${id === secao ? 'ativa' : ''}" data-aba="${id}">${r} <span class="n">${n}</span></button></li>`).join(''));
    $$('.dv').forEach(d => { d.hidden = d.dataset.secao !== secao; }); ({ vagas: vVagas, falta: vFalta })[secao]();
  }
  function abre(id) { if (id === 'plano') { location.href = '../../r32/web/index.html#carreira/plano'; return; } secao = id === 'falta' ? 'falta' : 'vagas'; history.replaceState(null, '', `#carreira/${secao}`); desenha(); revela($('.dv:not([hidden])')); }
  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.fora) location.href = `../../r31/web/index.html?sem-abertura#${d.fora}`; else if (d.aba) abre(d.aba);
    else if (d.vaga) { est.vaga = d.vaga; desenha(); } else if (d.area) { est.areas.has(d.area) ? est.areas.delete(d.area) : est.areas.add(d.area); desenha(); } else if (d.nivel) { est.nivel = d.nivel; desenha(); }
    else if (b.id === 'btAntes') anda(-1); else if (b.id === 'btDepois') anda(1); else if (b.id === 'vaMandar') manda(est.fase === 4 ? 0 : est.fase + 1); else if (b.id === 'btAbre') abreAnuncio(); else if (b.id === 'btTarde') tarde(); else if (b.id === 'btFora') manda(4);
    else if (d.dica) { const h = D.habs.find(q => q.id === d.dica); h.n = h.n === real[h.id] ? 1 : real[h.id]; est.hab = h.id; est.lida = null; desenha(); } else if (d.nv) { D.habs.find(q => q.id === est.hab).n = +d.nv; desenha(); } else if (d.hab) { est.hab = d.hab; est.lida = null; desenha(); } else if (d.lida) { est.lida = d.lida; est.hab = null; desenha(); }
    else if (b.id === 'faVolta') { D.habs.forEach(h => { h.n = real[h.id]; }); desenha(); }
    else if (b.id === 'faAcao') { if (d.faz === 'guarda') { const antes = { ...real }; D.habs.forEach(h => { real[h.id] = h.n; }); desenha(); avisa('guardado', () => { Object.assign(real, antes); D.habs.forEach(h => { h.n = antes[h.id]; }); }); } else avisa(`tarefa criada · estudar ${D.habs.find(h => h.id === d.alvo).nome}`, () => {}); }
  });
  $('#busca').addEventListener('input', e => { est.busca = e.target.value; est.vaga = null; desenha(); });
  addEventListener('keydown', e => { if (secao !== 'vagas' || e.metaKey || e.ctrlKey || e.altKey) return; if (e.target.id === 'busca') { if (e.key === 'Escape' || e.key === 'Enter') e.target.blur(); return; } if (e.key === 'Enter' && e.target.closest?.('button')) return; const f = { ArrowRight: () => anda(1), ArrowDown: () => anda(1), ArrowLeft: () => anda(-1), ArrowUp: () => anda(-1), Enter: () => { if (est.fase !== 3) manda(est.fase === 4 ? 0 : est.fase + 1); }, x: () => est.fase !== 4 && manda(4), s: tarde, o: abreAnuncio }[e.key]; if (f) { e.preventDefault(); f(); } });
  addEventListener('hashchange', () => abre(location.hash.split('/')[1]));
  rola(); I.barra($('#comando')); abre(location.hash.split('/')[1] ?? 'vagas');
})();
