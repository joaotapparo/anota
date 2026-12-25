let fichaDe = null;
const dinheiroDe = (t) => Math.round(Number(String(t).replace(/[^\d,-]/g, '').replace(',', '.')) * 100) || 0;
const contaDe = (nome) => CONTAS.find((c) => c.nome === nome);
function mexer(l, patch, texto) { const antes = { ...l }, aplica = (novo) => { const a = contaDe(l.pago); if (a) a.saldo -= l.cents; Object.keys(l).forEach((k) => delete l[k]); Object.assign(l, novo); const b = contaDe(l.pago); if (b) b.saldo += l.cents; }; aplica({ ...l, ...patch }); avisar(texto, () => aplica(antes)); desenhar(); }
function dialogo(titulo, html, classe = '') {
  $('dialog')?.remove();
  const d = document.createElement('dialog'); d.className = classe; d.setAttribute('aria-label', titulo);
  d.innerHTML = `<div class="dlg-cab"><h2>${titulo}</h2><button class="bt mini" data-fecha>Fechar</button></div><div class="dlg-corpo">${html}</div>`;
  d.tabIndex = -1; document.body.append(d); d.showModal(); d.focus();
  d.addEventListener('close', () => d.remove());
  d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-fecha]')) d.close(); });
  return d;
}

function abrirBusca() {
  const d = dialogo('Buscar em tudo', '<input class="campo grande" id="q" aria-label="Buscar" placeholder="Tarefa, gasto, conta ou item da lista" autocomplete="off"><div id="achados"></div>', 'busca-d');
  let n = 0, achados = [];
  const pintar = () => {
    const q = semAcento($('#q').value.trim()), tem = (t) => semAcento(t).includes(q);
    achados = !q ? [] : [...tarefas.filter((t) => tem(t.titulo)).slice(0, 5).map((t) => ['Tarefas', t.titulo, t.feita ? 'feita' : t.dia ? rotulo(t.dia) : 'sem data', () => telas.abrirTarefa(t.id)]), ...lanc.filter((l) => tem(`${l.desc} ${l.cat ?? ''} ${NUM.format(Math.abs(l.cents) / 100)}`)).slice(-6).reverse().map((l) => ['Gastos e entradas', l.desc, `${rotulo(l.dia)}, ${sinal(l.cents)}`, () => { fichaDe = l.id; mes = l.dia.slice(0, 7); abrirAba('lancamentos'); }]), ...REGRAS.filter((r) => tem(r.nome)).map((r) => ['Todo mês', r.nome, `dia ${r.dia}, ${sinal(r.cents)}`, () => abrirAba('compromissos')]), ...compras.filter((c) => tem(c.nome)).map((c) => ['Lista de compras', c.nome, c.ok ? 'comprado' : '', () => { telas.verTarefas('compras'); abrirAba('tarefas'); }])];
    n = Math.max(0, Math.min(n, achados.length - 1));
    $('#achados').innerHTML = achados.map(([g, t, s], i) => `${achados[i - 1]?.[0] === g ? '' : `<h3>${g}</h3>`}<button class="achado${i === n ? ' on' : ''}" data-i="${i}"><span>${esc(t)}</span><span class="leve">${esc(s)}</span></button>`).join('') || (q ? '<p class="leve nada">Nada com esse nome</p>' : '<p class="leve nada">Também acha por valor, como 45,90</p>');
  };
  const ir = (i) => { const a = achados[i]; if (a) { d.close(); a[3](); } };
  $('#q').oninput = () => { n = 0; pintar(); };
  $('#q').onkeydown = (e) => { if (e.key === 'Enter') ir(n); else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); n += e.key === 'ArrowDown' ? 1 : -1; pintar(); } };
  $('#achados').onclick = (e) => { const b = e.target.closest('[data-i]'); if (b) ir(Number(b.dataset.i)); };
  pintar(); $('#q').focus();
}

const FATURA = [['2026-12-04', 'Streaming', 'você', -2790], ['2026-12-05', 'Gasolina', 'você', -12000], ['2026-12-06', 'Cinema', 'você', -4800], ['2026-12-11', 'Lâmpadas', 'você', -4260], ['2026-12-12', 'Livraria Central', 'você', -5490], ['2026-12-13', 'Posto da Serra', 'Rui', -9000], ['2026-12-14', 'Pizzaria do Largo', 'você', -7250], ['2026-12-15', 'Drogaria Sol', 'você', -3165], ['2026-12-15', 'Mercado do bairro', 'Rui', -14380], ['2026-12-16', 'Cafeteira', 'você', -5980, '1 de 5'], ['2026-12-16', 'Aplicativo de música', 'você', -2190], ['2026-12-10', 'Pagamento da fatura', 'você', 91200]];
const PALPITE = [[/livraria|cinema/i, 'lazer'], [/posto|gasolina/i, 'transporte'], [/pizz|restaurante/i, 'restaurante'], [/drogaria|farm/i, 'saúde'], [/mercado|feira/i, 'mercado'], [/música|streaming/i, 'assinaturas'], [/cafeteira/i, 'casa']];
function abrirImportar() {
  const d = dialogo('Importar fatura', '<div class="solte"><p><b>Solte aqui o CSV da fatura</b></p><p class="leve">Baixe no site ou app do cartão. O arquivo é lido aqui, e nada é gravado antes de você conferir.</p><button class="bt forte" id="exemplo">Usar a fatura de exemplo</button></div>', 'larga');
  $('#exemplo').onclick = () => {
    const linhas = FATURA.map(([dia, desc, quem, cents, parcela]) => ({ dia, desc, quem, cents, parcela, tipo: cents > 0 ? 'pagamento' : lanc.some((l) => l.dia === dia && l.cents === cents && l.desc === desc) || PARCELAS.some((p) => parcela && p.nome === desc) ? 'repetida' : 'nova', cat: PALPITE.find(([re]) => re.test(desc))?.[1] ?? null }));
    linhas.forEach((l) => { l.vai = l.tipo === 'nova'; });
    const pintar = () => {
      const vao = linhas.filter((l) => l.vai), rui = vao.filter((l) => l.quem !== 'você'), soma2 = (x) => -x.reduce((s, l) => s + l.cents, 0), rep = linhas.filter((l) => l.tipo === 'repetida').length;
      $('.dlg-corpo', d).innerHTML = `<p class="resumo-i"><b>${vao.length} compras novas</b>, ${reais(soma2(vao))}. ${rep} já estavam no Anota e o pagamento da fatura anterior fica de fora.${rui.length ? ` O que Rui comprou, ${reais(soma2(rui))}, entra como “me devem”.` : ''}</p><div class="rolagem"><table><thead><tr><th></th><th>Dia</th><th>Loja</th><th>Quem comprou</th><th>Categoria</th><th>Valor</th></tr></thead><tbody>${linhas.map((l, i) => `<tr class="${l.vai ? '' : 'fora'}"><td><input type="checkbox" data-i="${i}" aria-label="Importar ${esc(l.desc)}"${l.vai ? ' checked' : ''}${l.tipo === 'nova' ? '' : ' disabled'}></td><td>${curto(l.dia)}</td><td>${esc(l.desc)}${l.parcela ? `<span class="etq">${l.parcela}</span>` : ''}</td><td>${l.quem}</td><td>${l.tipo === 'nova' ? `<select data-c="${i}" aria-label="Categoria de ${esc(l.desc)}"><option value="">sem categoria</option>${CATS.map((c) => `<option${c.nome === l.cat ? ' selected' : ''}>${c.nome}</option>`).join('')}</select>` : `<span class="leve">${l.tipo === 'repetida' ? 'já está no Anota' : 'não é gasto'}</span>`}</td><td class="val">${sinal(l.cents)}</td></tr>`).join('')}</tbody></table></div><div class="dlg-pe"><span class="leve">Categorias sugeridas pelo nome da loja</span><button class="bt forte" id="importa"${vao.length ? '' : ' disabled'}>Importar ${vao.length}</button></div>`;
      $('#importa').onclick = () => { const novos = vao.filter((l) => !l.parcela).map((l, i) => ({ id: `i${Date.now()}${i}`, dia: l.dia, desc: l.desc, cat: l.cat, pago: 'cartão', cents: l.cents, ...(l.quem === 'você' ? {} : { de: l.quem }) })), parc = vao.filter((l) => l.parcela).map((l) => { const [atual, de] = l.parcela.split(' de ').map(Number); return { nome: l.desc, cents: -l.cents, atual, de }; }); lanc.push(...novos); PARCELAS.push(...parc); d.close(); mes = HOJE.slice(0, 7); avisar(`${vao.length} compras importadas`, () => { lanc = lanc.filter((l) => !novos.includes(l)); parc.forEach((p) => PARCELAS.splice(PARCELAS.indexOf(p), 1)); }); abrirAba('lancamentos'); };
    };
    $('.dlg-corpo', d).onchange = (e) => { if (e.target.dataset.i) { linhas[e.target.dataset.i].vai = e.target.checked; pintar(); } else if (e.target.dataset.c) linhas[e.target.dataset.c].cat = e.target.value || null; };
    pintar();
  };
}

function abrirSaldo() {
  const d = dialogo('Ajustar saldo', `<p class="leve">Escreva quanto há de verdade em cada conta. A diferença vira um ajuste e não conta como gasto.</p><form id="fs">${CONTAS.map((c, i) => `<label class="lin-f"><span>${c.nome}<small data-dif="${i}">confere com o Anota</small></span><input class="campo" data-s="${i}" inputmode="decimal" value="${NUM.format(c.saldo / 100)}"></label>`).join('')}<div class="dlg-pe"><span></span><button class="bt forte">Salvar</button></div></form>`);
  d.oninput = (e) => { const i = e.target.dataset.s, dif = dinheiroDe(e.target.value) - CONTAS[i].saldo; $(`[data-dif="${i}"]`).textContent = dif ? `ajuste de ${dif > 0 ? '+' : '−'}R$ ${NUM.format(Math.abs(dif) / 100)}` : 'confere com o Anota'; };
  $('#fs').onsubmit = (e) => { e.preventDefault(); const antes = CONTAS.map((c) => c.saldo); $$('[data-s]', d).forEach((x) => { CONTAS[x.dataset.s].saldo = dinheiroDe(x.value); }); d.close(); avisar('Saldo ajustado', () => CONTAS.forEach((c, i) => { c.saldo = antes[i]; })); desenhar(); };
}

function abrirRegra(i) {
  const r = REGRAS[i], d = dialogo(r ? r.nome : 'Nova conta fixa', `<form id="fr"><label class="lin-f"><span>Nome</span><input class="campo" name="nome" required value="${esc(r?.nome ?? '')}"></label><label class="lin-f"><span>Valor</span><input class="campo" name="valor" inputmode="decimal" required value="${r ? NUM.format(Math.abs(r.cents) / 100) : ''}"></label><label class="lin-f"><span>Dia do mês</span><input class="campo" name="dia" type="number" min="1" max="28" required value="${r?.dia ?? ''}"></label><label class="lin-f"><span>Tipo</span><select class="campo" name="tipo"><option value="-1">sai</option><option value="1"${r?.cents > 0 ? ' selected' : ''}>entra</option></select></label><label class="lin-f"><span>Categoria</span><select class="campo" name="cat"><option value="">nenhuma</option>${CATS.map((c) => `<option${c.nome === r?.cat ? ' selected' : ''}>${c.nome}</option>`).join('')}</select></label><div class="dlg-pe">${r ? '<button type="button" class="bt" id="tiraR">Excluir</button>' : '<span></span>'}<button class="bt forte">Salvar</button></div></form>`);
  $('#fr').onsubmit = (e) => { e.preventDefault(); const f = new FormData(e.target), novo = { nome: f.get('nome').trim(), dia: Number(f.get('dia')), cents: Number(f.get('tipo')) * Math.abs(dinheiroDe(f.get('valor'))), cat: f.get('cat') || null, parada: r?.parada }; if (!novo.cents) return; const antes = [...REGRAS]; if (r) REGRAS[i] = novo; else REGRAS.push(novo); d.close(); avisar(`${novo.nome}, todo dia ${novo.dia}`, () => REGRAS.splice(0, REGRAS.length, ...antes)); desenhar(); };
  if (r) $('#tiraR').onclick = () => { REGRAS.splice(i, 1); d.close(); avisar(`${r.nome} excluída`, () => REGRAS.splice(i, 0, r)); desenhar(); };
}

function fecharDia() {
  const d = dialogo('Fechar o dia', '<div id="fd"></div>');
  const pintar = () => {
    const sobra = abertas().filter((t) => t.dia && t.dia <= HOJE), feitas = tarefas.filter((t) => t.feita === HOJE).length, g = -lanc.filter((l) => l.dia === HOJE && l.cents < 0).reduce((s, l) => s + l.cents, 0), am = futuros().filter((e) => e.dia === soma(HOJE, 1)), ta = abertas().filter((t) => t.dia === soma(HOJE, 1));
    $('#fd').innerHTML = `<p class="resumo-i"><b>${feitas} ${feitas === 1 ? 'feita' : 'feitas'}</b> e ${reais(g)} gastos hoje.</p>${sobra.length ? `<p class="leve">O que fazer com o que sobrou?</p>${sobra.map((t) => `<div class="sobra"><span>${esc(t.titulo)}${(t.adiou ?? 0) >= 3 ? `<small class="ruim">adiada ${t.adiou} vezes</small>` : ''}</span><div class="seg"><button data-vai="${t.id}|1">amanhã</button><button data-vai="${t.id}|7">em 7 dias</button><button data-vai="${t.id}|x">sem data</button><button data-vai="${t.id}|d">desistir</button></div></div>`).join('')}` : `<p>Nada pendente. ${ta.length || am.length ? `Amanhã: ${[...ta.map((t) => t.titulo), ...am.map((e) => e.nome)].map(esc).join(', ')}.` : 'Amanhã está livre.'}</p>`}<div class="dlg-pe">${sobra.length ? '<button class="bt" id="tudoAm">Tudo para amanhã</button>' : '<span></span>'}<button class="bt forte" data-fecha>Encerrar</button></div>`;
  };
  const levar = (id, p) => { const t = tarefas.find((x) => x.id === id); if (p === 'd') tarefas = tarefas.filter((x) => x !== t); else { t.dia = p === 'x' ? null : soma(HOJE, Number(p)); t.adiou = (t.adiou ?? 0) + 1; } };
  $('#fd').onclick = (e) => { const b = e.target.closest('button'); if (b?.dataset.vai) levar(...b.dataset.vai.split('|')); else if (b?.id === 'tudoAm') abertas().filter((t) => t.dia && t.dia <= HOJE).forEach((t) => levar(t.id, '1')); else return; desenhar(); pintar(); };
  pintar();
}

function abrirSemana() {
  const g = (a, b) => -lanc.filter((l) => l.dia >= a && l.dia <= b && l.cents < 0 && !l.de).reduce((s, l) => s + l.cents, 0), atual = g(soma(HOJE, -6), HOJE), antes = g(soma(HOJE, -13), soma(HOJE, -7)), dif = atual - antes;
  const cat = CATS.map((c) => [c.nome, -lanc.filter((l) => l.cat === c.nome && l.dia >= soma(HOJE, -6) && l.cents < 0 && !l.de).reduce((s, l) => s + l.cents, 0)]).sort((a, b) => b[1] - a[1])[0], f = soma(HOJE, 7), vem = futuros().filter((e) => e.dia <= f && e.cents < 0), ts = abertas().filter((t) => t.dia > HOJE && t.dia <= f);
  const dias = Array.from({ length: 7 }, (_, i) => soma(HOJE, i - 6)), vs = dias.map((x) => g(x, x)), max = Math.max(1, ...vs);
  dialogo('Sua semana', `<p class="leve">${curto(dias[0])} a ${curto(HOJE)}</p><div class="sem-n"><div><span>Gastos</span><b>${reais(atual)}</b><small>${reais(Math.abs(dif))} a ${dif > 0 ? 'mais' : 'menos'} que na anterior</small></div><div><span>Mais em</span><b>${cat[0]}</b><small>${reais(cat[1])}</small></div><div><span>Tarefas feitas</span><b>${tarefas.filter((t) => t.feita).length}</b><small>${abertas().filter((t) => t.dia && t.dia < HOJE).length} atrasada</small></div></div><div class="sem-b">${dias.map((x, i) => `<div><span>${Math.round(vs[i] / 100)}</span><i style="height:${(vs[i] / max) * 80}px"></i><span>${semana(x)}</span></div>`).join('')}</div><h3>Nos próximos 7 dias</h3><p>${ts.length} tarefas e ${reais(-vem.reduce((s, e) => s + e.cents, 0))} em contas${vem.length ? `: ${vem.map((e) => `${esc(e.nome)} em ${curto(e.dia)}`).join(', ')}` : ''}.</p>`);
}

{
  const nova = (id, ex) => `<form class="nova" data-nova="${id}"><input class="campo" aria-label="${ex}" placeholder="${ex}" autocomplete="off"><button class="bt">Criar</button></form>`;
  telas.ajustes = function () {
    $('#ajustes').innerHTML = `<div class="aj"><section class="cartao bloco"><h2>Categorias</h2><p class="leve">O tipo decide como o gasto aparece em “Para onde vai”.</p><div class="aj-c cabeca"><span>Nome</span><span>Tipo</span><span>Limite por mês</span></div>${CATS.map((c, i) => `<div class="aj-c"><span>${esc(c.nome)}</span><select class="campo" data-cl="${i}" aria-label="Tipo de ${esc(c.nome)}"><option value="precisa">necessário</option><option value="corta"${CLASSE[c.nome] === 'corta' ? ' selected' : ''}>dá para cortar</option></select><input class="campo" data-li="${i}" inputmode="numeric" aria-label="Limite de ${esc(c.nome)}" value="${c.limite ? c.limite / 100 : ''}" placeholder="sem limite"></div>`).join('')}${nova('cat', 'Nova categoria')}</section>
    <div class="aj-p"><section class="cartao bloco"><h2>Áreas das tarefas</h2>${AREAS.map((a) => `<div class="linha"><span>${esc(a)}</span><span class="leve">${abertas().filter((t) => t.area === a).length} abertas</span></div>`).join('')}${nova('area', 'Nova área')}</section><section class="cartao bloco"><h2>Contas</h2>${CONTAS.map((c) => `<div class="linha"><span>${esc(c.nome)}<small>${c.guardada ? 'guardada, fora do “dá para gastar”' : ''}</small></span><span class="val">${reais(c.saldo)}</span></div>`).join('')}<button class="bt largo" data-acao="saldo">Ajustar saldo</button></section></div>
    <div class="aj-p"><section class="cartao bloco"><h2>Rotina</h2><div class="linha"><span>Água<small>${rotina.semAgua ? 'escondida' : `meta de ${rotina.meta / 1000} L`}</small></span><button class="chave" role="switch" aria-checked="${!rotina.semAgua}" aria-label="Mostrar água" id="ajAgua"><i></i></button></div>${rotina.habitos.map((h, i) => `<div class="linha"><span>${esc(h.nome)}<small>${h.serie} dias seguidos</small></span><button class="bt mini" data-tirah="${i}">Tirar</button></div>`).join('')}${nova('hab', 'Novo hábito')}</section><section class="cartao bloco"><h2>Atalhos</h2><dl><dt><kbd>n</kbd></dt><dd>anotar</dd><dt><kbd>/</kbd></dt><dd>buscar</dd><dt><kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd></dt><dd>Vida, Tarefas, Dinheiro</dd><dt><kbd>esc</kbd></dt><dd>fechar</dd></dl></section><section class="cartao bloco"><h2>Sessão</h2><p class="leve">Sincronizado agora há pouco.</p><button class="bt largo" id="sair">Sair deste computador</button></section></div></div>`;
  };
  const casa = $('#ajustes');
  casa.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.tirah) { const i = Number(b.dataset.tirah), [h] = rotina.habitos.splice(i, 1); avisar(`${h.nome} saiu da rotina`, () => rotina.habitos.splice(i, 0, h)); desenhar(); } else if (b.id === 'ajAgua') { rotina.semAgua = !rotina.semAgua; desenhar(); $('#ajAgua').focus(); } else if (b.id === 'sair') $('#entrar').hidden = false; };
  casa.onchange = (e) => { const { cl, li } = e.target.dataset; if (cl) CLASSE[CATS[cl].nome] = e.target.value; else if (li) CATS[li].limite = Math.max(0, dinheiroDe(e.target.value)); else return; avisar('Salvo'); };
  casa.onsubmit = (e) => { e.preventDefault(); const q = e.target.dataset.nova, n = $('input', e.target).value.trim().toLowerCase(); if (!n) return; if (q === 'cat') { if (!CATS.some((c) => c.nome === n)) { CATS.push({ nome: n, limite: 0 }); CLASSE[n] = 'precisa'; } } else if (q === 'area') { if (!AREAS.includes(n)) AREAS.push(n); } else rotina.habitos.push({ nome: n.charAt(0).toUpperCase() + n.slice(1), serie: 0, ok: false }); desenhar(); $(`[data-nova="${q}"] input`).focus(); };
  $('#fEntrar').onsubmit = (e) => { e.preventDefault(); $('#entrar').hidden = true; $('#token').value = ''; abrirAba('vida'); };
}

{
  const devedores = () => [...new Set(lanc.map((l) => l.de).filter(Boolean))];
  const chip = (campo, v, nome, on) => `<button data-fl="${campo}" data-valor="${esc(v ?? '')}" aria-pressed="${on}">${esc(nome)}</button>`;
  telas.fichaLanc = () => {
    const l = lanc.find((x) => x.id === fichaDe), c = $('#fichaL'); $('.t-lancamentos').classList.toggle('com-ficha', Boolean(l)); c.hidden = !l; if (!l) return;
    const classe = l.classe ?? CLASSE[l.cat];
    c.innerHTML = `<div class="cab"><h2>${l.cents > 0 ? 'Entrada' : 'Gasto'}</h2><button class="bt mini" id="fechaL">Fechar</button></div><input class="titulo" id="lDesc" aria-label="Descrição" value="${esc(l.desc)}"><div class="dupla"><input class="campo" id="lValor" inputmode="decimal" aria-label="Valor" value="${NUM.format(Math.abs(l.cents) / 100)}"><input class="campo" id="lDia" type="date" aria-label="Dia" max="${HOJE}" value="${l.dia}"></div>${l.cents > 0 ? '' : `<p class="rot">Categoria</p><div class="chips">${CATS.map((x) => chip('cat', x.nome, x.nome, l.cat === x.nome)).join('')}</div><p class="rot">Este gasto era</p><div class="chips">${chip('classe', 'precisa', 'necessário', classe === 'precisa')}${chip('classe', 'corta', 'dava para cortar', classe === 'corta')}</div>`}<p class="rot">Pago com</p><div class="chips">${['corrente', 'vale', 'cartão'].map((x) => chip('pago', x, x, l.pago === x)).join('')}</div>${l.cents > 0 ? '' : `<p class="rot">Alguém devolve?</p><div class="chips">${chip('de', '', 'não', !l.de)}${devedores().map((x) => chip('de', x, x, l.de === x)).join('')}</div>`}<div class="dupla fim"><button class="bt" id="lDup">Duplicar</button><button class="bt" id="lExc">Excluir</button></div>`;
  };
  $('#fichaL').addEventListener('click', (e) => {
    const b = e.target.closest('button'), l = lanc.find((x) => x.id === fichaDe); if (!b || !l) return; const { fl, valor } = b.dataset;
    if (fl === 'de') { const p = { ...l, de: valor || undefined, recebido: false }; mexer(l, p, valor ? `${valor} devolve ${reais(-l.cents)}` : 'Ninguém devolve'); }
    else if (fl) mexer(l, { [fl]: valor }, `${l.desc}: ${b.textContent}`);
    else if (b.id === 'fechaL') { fichaDe = null; desenhar(); }
    else if (b.id === 'lDup' || b.id === 'lExc') { const c = contaDe(l.pago), copia = { ...l, id: `d${Date.now()}` }, antes = lanc, s = b.id === 'lDup' ? 1 : -1; if (c) c.saldo += s * l.cents; lanc = s > 0 ? [...lanc, copia] : lanc.filter((x) => x !== l); fichaDe = s > 0 ? copia.id : null; avisar(`${l.desc} ${s > 0 ? 'duplicado' : 'excluído'}`, () => { lanc = antes; if (c) c.saldo -= s * l.cents; }); desenhar(); }
  });
  $('#fichaL').addEventListener('change', (e) => { const l = lanc.find((x) => x.id === fichaDe), v = e.target.value; if (!l) return; if (e.target.id === 'lDesc') mexer(l, { desc: v.trim() || l.desc }, 'Salvo'); else if (e.target.id === 'lDia' && v && v <= HOJE) mexer(l, { dia: v }, `${l.desc} em ${curto(v)}`); else if (e.target.id === 'lValor' && dinheiroDe(v)) mexer(l, { cents: Math.sign(l.cents) * Math.abs(dinheiroDe(v)) }, `${l.desc} ${reais(Math.abs(dinheiroDe(v)))}`); });
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.det) { fichaDe = b.dataset.det; desenhar(); $('#lDesc')?.focus(); }
  else if (b.dataset.regraed) abrirRegra(Number(b.dataset.regraed));
  else ({ busca: abrirBusca, importar: abrirImportar, saldo: abrirSaldo, regra: () => abrirRegra(-1), fechar: fecharDia, semana: abrirSemana })[b.dataset.acao]?.();
});
document.addEventListener('keydown', (e) => { if (e.key === '/' && !e.target.matches('input,select,textarea') && !$('dialog')) { e.preventDefault(); abrirBusca(); } });
