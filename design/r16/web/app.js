const PROX = '2026-12-30', telas = {}, ABAS = [['lancamentos', 'Lançamentos'], ['previsao', 'Previsão'], ['calendario', 'Calendário'], ['compromissos', 'Compromissos']];
let mes = '2026-12', aberto = HOJE, aba = 'lancamentos';
const nomeDoMes = () => `${MES[Number(mes.slice(5)) - 1]} ${mes.slice(0, 4)}`;
function desenhar() { telas[aba](); $$('[data-mes="-1"]').forEach((b) => { b.disabled = mes === '2026-12'; }); $$('[data-mes="1"]').forEach((b) => { b.disabled = mes === '2027-02'; }); }
function abrirAba(nome) { aba = telas[nome] ? nome : 'lancamentos'; if (location.hash !== `#${aba}`) history.replaceState(null, '', `#${aba}`); $$('[data-tela]').forEach((t) => { t.hidden = t.dataset.tela !== aba; }); $('#abas').innerHTML = ABAS.map(([k, n]) => `<button data-aba="${k}"${k === aba ? ' class="on" aria-current="page"' : ''}>${n}</button>`).join(''); desenhar(); }
document.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.aba) { const topo = b.closest('#abas'); abrirAba(b.dataset.aba); if (topo) $(`#abas [data-aba="${aba}"]`).focus(); }
  else if (b.dataset.pagar) pagar(b.dataset.pagar);
  else if (b.dataset.receber) receber(b.dataset.receber);
  else if (b.dataset.mes) { mes = new Date(Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(5)) - 1 + Number(b.dataset.mes), 1)).toISOString().slice(0, 7); aberto = mes === HOJE.slice(0, 7) ? HOJE : `${mes}-01`; desenhar(); }
});
addEventListener('hashchange', () => abrirAba(location.hash.slice(1)));
{
const resumo = () => { const pts = serie(), v = menor(pts.filter((p) => p.dia < PROX)).saldo, vals = pts.map((p) => p.saldo), max = Math.max(...vals), min = Math.min(0, ...vals), x = (i) => (i / (pts.length - 1)) * 200, y = (s) => 2 + ((max - s) / (max - min || 1)) * 38; return `<button class="mini-prev" data-aba="previsao"><span>${v < 0 ? 'Vai faltar' : 'Dá para gastar'} até ${curto(PROX)}</span><strong class="${v < 0 ? 'ruim' : ''}">${inteiro(Math.abs(v))}</strong><svg viewBox="0 0 200 42" preserveAspectRatio="none" aria-hidden="true"><path d="M0 ${y(vals[0])}${vals.map((s, i) => (i ? `H${x(i)}V${y(s)}` : '')).join('')}" fill="none" stroke="currentColor" stroke-width="1.5" vector-effect="non-scaling-stroke"/></svg></button>`; };
let filtro = null, texto = '', abertas = false;
const sel = new Set();
const opcoes = (atual) => `<option value=""${atual ? '' : ' selected'}>sem categoria</option>${CATS.map((c) => `<option${c.nome === atual ? ' selected' : ''}>${c.nome}</option>`).join('')}`;
const passa = (l) => l.dia.startsWith(mes) && (!filtro || (filtro.t === 'pago' ? l.pago === filtro.v : filtro.t === 'cat' ? l.cat === filtro.v : filtro.t === 'sem' ? !l.cat && l.cents < 0 : l.de && !l.recebido)) && (!texto || semAcento(`${l.desc} ${l.cat ?? ''} ${l.de ?? ''} ${NUM.format(Math.abs(l.cents) / 100)}`).includes(semAcento(texto)));
const visiveis = () => lanc.filter(passa).sort((a, b) => b.dia.localeCompare(a.dia));
telas.lancamentos = function () {
  const item = (t, v, nome, valor, extra = '') => `<button data-f="${t}|${esc(v)}" class="${filtro?.t === t && filtro.v === v ? 'on' : ''}" aria-pressed="${filtro?.t === t && filtro.v === v}"><span>${esc(nome)}</span><span class="val">${valor}</span>${extra}</button>`;
  const sem = lanc.filter((l) => l.dia.startsWith(mes) && !l.cat && l.cents < 0), dev = aReceber().reduce((s, [, v]) => s + v, 0);
  $('#lado').innerHTML = `${resumo()}<section><h2>Contas</h2>${CONTAS.map((c) => item('pago', c.nome, c.nome, NUM.format(c.saldo / 100))).join('')}${item('pago', 'cartão', 'cartão, fatura aberta', sinal(-fatura(0)))}</section>
  <section><h2>Resolver</h2>${item('sem', '', 'Sem categoria', sem.length)}${item('dev', '', 'Vão me devolver', NUM.format(dev / 100))}</section>
  <section><h2>Gastos por categoria</h2>${CATS.map((c) => { const g = gasto(c.nome, mes), p = g / c.limite; return item('cat', c.nome, c.nome, `${inteiro(g).slice(3)} <span class="leve">/ ${inteiro(c.limite).slice(3)}</span>`, `<span class="trilho${p > 1 ? ' estoura' : ''}"><i style="width:${Math.min(1, p) * 100}%"></i></span>`); }).join('')}</section>`;
  const vs = visiveis(), vem = filtro || texto ? [] : futuros().filter((e) => e.dia.startsWith(mes)), mostra = abertas ? vem : vem.slice(0, 4);
  let ultimo = '';
  $('#linhas').innerHTML = (vem.length ? `<tr class="corte"><td colspan="6">Ainda vai acontecer ${vem.length > 4 ? `<button id="mais">${abertas ? 'mostrar só as próximas' : `ver as ${vem.length}`}</button>` : ''}</td></tr>${mostra.map((e) => `<tr class="vem"><td></td><td>${curto(e.dia)}</td><td class="desc">${esc(e.nome)}</td><td><button class="bt mini" data-pagar="${e.id}">${e.cents > 0 ? 'Recebi' : 'Paguei'}</button></td><td>corrente</td><td class="val${e.cents > 0 ? ' mais' : ''}">${sinal(e.cents)}</td></tr>`).join('')}${vs.length ? '<tr class="corte"><td colspan="6">Já aconteceu</td></tr>' : ''}` : '') + vs.map((l) => { const d = l.dia === ultimo ? '' : rotulo(l.dia); ultimo = l.dia; return `<tr class="${sel.has(l.id) ? 'sel' : ''}" data-l="${l.id}"><td><input type="checkbox" aria-label="Selecionar ${esc(l.desc)}"${sel.has(l.id) ? ' checked' : ''}></td><td>${d}</td><td class="desc"><input value="${esc(l.desc)}" aria-label="Descrição">${l.de ? `<span class="etq">${l.recebido ? 'devolvido' : `${esc(l.de)} devolve`}</span>` : ''}</td><td>${l.cents > 0 ? '<span class="leve">entrada</span>' : `<select class="${l.cat ? '' : 'vazia'}" aria-label="Categoria de ${esc(l.desc)}">${opcoes(l.cat)}</select>`}</td><td>${l.pago}</td><td class="val${l.cents > 0 ? ' mais' : ''}">${sinal(l.cents)}</td></tr>`; }).join('') + (vs.length || vem.length ? '' : '<tr><td colspan="6" style="text-align:center;height:90px" class="leve">Nada encontrado neste mês</td></tr>');
  $('#mesLivro').textContent = nomeDoMes(); const pe = $('#pe'), esc2 = lanc.filter((l) => sel.has(l.id));
  if (esc2.length) { pe.className = 'pe massa'; pe.innerHTML = `<b>${esc2.length} ${esc2.length === 1 ? 'selecionado' : 'selecionados'}, ${reais(esc2.reduce((s, l) => s + l.cents, 0))}</b><span class="fim"></span><select class="campo" id="massaCat" aria-label="Categoria para os selecionados"><option>Mudar categoria…</option>${CATS.map((c) => `<option>${c.nome}</option>`).join('')}</select><button class="bt" id="massaDev">Alguém devolve</button><button class="bt" id="massaDel">Excluir</button><button class="bt" id="massaFim">Cancelar</button>`; }
  else { const e = vs.filter((l) => l.cents > 0).reduce((s, l) => s + l.cents, 0), g = vs.filter((l) => l.cents < 0).reduce((s, l) => s + l.cents, 0), m = menor(serie()); pe.className = 'pe'; pe.innerHTML = `<span>${vs.length} lançamentos</span><span>Entrou <b class="val mais">${reais(e)}</b></span><span>Saiu <b>${reais(-g)}</b></span><span class="fim">Menor saldo à frente: <b class="${m.saldo < 0 ? 'ruim' : ''}">${reais(m.saldo)}</b> em ${curto(m.dia)}</span>`; }
  $('#todas').checked = vs.length > 0 && vs.every((l) => sel.has(l.id));
}
const mudar = (ls, patch, texto) => { const antes = ls.map((l) => ({ ...l })); ls.forEach((l) => Object.assign(l, patch)); avisar(texto, () => ls.forEach((l, i) => { delete l.de; Object.assign(l, antes[i]); })); sel.clear(); desenhar(); };
document.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.f) { const [t, v] = b.dataset.f.split('|'); filtro = filtro?.t === t && filtro.v === v ? null : { t, v }; sel.clear(); desenhar(); }
  else if (b.id === 'mais') { abertas = !abertas; desenhar(); }
  else if (b.id === 'massaFim') { sel.clear(); desenhar(); }
  else if (b.id === 'massaDev') mudar(lanc.filter((l) => sel.has(l.id)), { de: 'Rui' }, 'Marcados: Rui devolve');
  else if (b.id === 'massaDel') { const antes = lanc, n = sel.size; lanc = lanc.filter((l) => !sel.has(l.id)); sel.clear(); avisar(`${n} excluídos`, () => { lanc = antes; }); desenhar(); }
});
document.addEventListener('change', (e) => {
  const tr = e.target.closest('tr[data-l]'), l = lanc.find((x) => x.id === tr?.dataset.l);
  if (e.target.id === 'todas') { visiveis().forEach((x) => (e.target.checked ? sel.add(x.id) : sel.delete(x.id))); desenhar(); }
  else if (e.target.id === 'massaCat') mudar(lanc.filter((x) => sel.has(x.id)), { cat: e.target.value }, `${sel.size} em ${e.target.value}`);
  else if (l && e.target.type === 'checkbox') { if (e.target.checked) sel.add(l.id); else sel.delete(l.id); desenhar(); }
  else if (l && e.target.tagName === 'SELECT') { sel.clear(); mudar([l], { cat: e.target.value || null }, `${l.desc} em ${e.target.value || 'sem categoria'}`); }
  else if (l) l.desc = e.target.value.trim() || l.desc;
});
$('#busca').oninput = (e) => { texto = e.target.value; desenhar(); };
$('#frase').oninput = (e) => { const g = ler(e.target.value); $('#lido').innerHTML = e.target.value.trim() ? [g.cents ? reais(-g.cents) : null, g.cat ?? 'sem categoria', g.pago, rotulo(g.dia)].map((x) => `<span class="${x ? '' : 'falta'}">${esc(x ?? 'falta o valor')}</span>`).join('') : ''; };
$('#form').onsubmit = (e) => { e.preventDefault(); if (lancarFrase($('#frase').value)) { $('#frase').value = ''; $('#lido').innerHTML = ''; } };
}
{
let foco = null, pts = [];
telas.previsao = function () {
  pts = serie();
  const ate = pts.filter((p) => p.dia < PROX), m = menor(pts), livre = menor(ate).saldo;
  const l = $('#livre'); l.textContent = inteiro(Math.abs(livre)); l.className = livre < 0 ? 'ruim' : ''; $('#livreNome').textContent = livre < 0 ? 'Vai faltar' : 'Dá para gastar';
  $('#ate').textContent = `até o salário de ${curto(PROX)}`;
  const t = -futuros().filter((e) => e.dia < PROX && e.cents < 0).reduce((s, e) => s + e.cents, 0);
  $('#conta').innerHTML = `Você tem <b>${reais(CONTAS[0].saldo)}</b> na conta e <b>${reais(t)}</b> já têm destino antes do próximo salário. ${m.saldo < 0 ? `O saldo fica negativo em <b>${curto(m.dia)}</b>.` : `O dia mais apertado até fevereiro é <b>${curto(m.dia)}</b>.`}`;
  $('#eseLimpa').hidden = !simulado;
  grafico();
  const ev = futuros(), lista = ev.filter((e) => e.tipo !== 'simulado'), fica = new Map(); ev.reduce((s, e) => { fica.set(e.id, s + e.cents); return s + e.cents; }, CONTAS[0].saldo);
  $('#vem').innerHTML = lista.map((e) => `<li class="li" data-dia="${e.dia}"><span class="q">${curto(e.dia)}</span><span>${esc(e.nome)}</span><span class="val${e.cents > 0 ? ' mais' : ''}">${sinal(e.cents)}</span><span class="leve fica">fica ${NUM.format(fica.get(e.id) / 100)}</span><button class="bt mini" data-pagar="${e.id}">${e.cents > 0 ? 'Recebi' : 'Paguei'}</button></li>`).join('');
  const tot = (mesDe, f) => ev.filter((e) => e.dia.startsWith(mesDe) && f(e)).reduce((s, e) => s + e.cents, 0);
  $('#meses').innerHTML = ['2026-12', '2027-01', '2027-02'].map((k, i) => { const entra = tot(k, (e) => e.cents > 0), contas = tot(k, (e) => e.tipo === 'conta'), cartao = tot(k, (e) => e.tipo === 'fatura'), outros = tot(k, (e) => e.tipo === 'divida' || e.tipo === 'simulado'), fim = pts.findLast((p) => p.dia.startsWith(k)).saldo; return `<tr><th>${MES[Number(k.slice(5)) - 1]}${i ? '' : '<small>de hoje em diante</small>'}</th>${[entra, contas, cartao, outros].map((v) => `<td class="${v > 0 ? 'val mais' : ''}">${v ? sinal(v) : '<span class="leve">nada</span>'}</td>`).join('')}<td class="val${fim < 0 ? ' ruim' : ''}">${NUM.format(fim / 100)}</td></tr>`; }).join('');
};
function grafico() {
  const caixa = $('#grafico'), w = caixa.clientWidth, h = caixa.clientHeight, e = 58, base = h - 44;
  const vals = pts.map((p) => p.saldo), min = Math.min(0, ...vals), max = Math.max(...vals, 100000), passo = (max - min) / 100 > 6000 ? 200000 : 100000;
  const x = (i) => e + (i / (pts.length - 1)) * (w - e - 14), y = (v) => 14 + ((max - v) / (max - min)) * (base - 14);
  let d = `M${x(0)} ${y(vals[0])}`; for (let i = 1; i < vals.length; i++) d += `H${x(i)}V${y(vals[i])}`;
  const m = menor(pts), im = pts.indexOf(m), nivel = []; for (let v = Math.ceil(min / passo) * passo; v <= max; v += passo) nivel.push(v);
  const fora = im > pts.length * .75, zero = y(0);
  const eixo = pts.map((p, i) => [p, i]).filter(([p, i]) => i === 0 || p.dia.endsWith('-01') || p.dia.endsWith('-15'));
  $('svg', caixa).innerHTML = `<defs><clipPath id="cima"><rect x="0" y="0" width="${w}" height="${zero}"/></clipPath><clipPath id="baixo"><rect x="0" y="${zero}" width="${w}" height="${h}"/></clipPath></defs>
  ${nivel.map((v) => `<line x1="${e}" x2="${w - 14}" y1="${y(v)}" y2="${y(v)}" stroke="#fff" stroke-opacity="${v === 0 ? .4 : .1}"/><text x="${e - 10}" y="${y(v) + 4}" text-anchor="end" fill="#a9a8a2">${v === 0 ? '0' : `${v / 100000} mil`}</text>`).join('')}
  <path d="${d}V${zero}H${x(0)}Z" fill="#fff" fill-opacity=".09" clip-path="url(#cima)"/><path d="${d}V${zero}H${x(0)}Z" fill="#f5103f" fill-opacity=".5" clip-path="url(#baixo)"/>
  <path d="${d}" fill="none" stroke="#f1f0ec" stroke-width="2" clip-path="url(#cima)"/><path d="${d}" fill="none" stroke="#ff4d6f" stroke-width="2" clip-path="url(#baixo)"/>
  ${pts.map((p, i) => p.ev.map((v, k) => `<rect x="${x(i) - 3}" y="${base + 6 + k * 8}" width="6" height="6" rx="${v.cents > 0 ? 3 : 0}" fill="${v.cents > 0 ? '#8ea2ff' : v.tipo === 'simulado' ? '#ff4d6f' : '#c9c8c2'}"/>`).join('')).join('')}
  ${eixo.map(([p, i]) => `<text x="${x(i)}" y="${h - 4}" text-anchor="${i === 0 ? 'start' : 'middle'}" fill="#a9a8a2">${i === 0 ? 'hoje' : curto(p.dia)}</text>`).join('')}
  <circle cx="${x(im)}" cy="${y(m.saldo)}" r="5" fill="#f5103f" stroke="#111" stroke-width="2"/><text x="${x(im) + (fora ? -12 : 12)}" y="${Math.min(zero - 8, y(m.saldo) - 10)}" text-anchor="${fora ? 'end' : 'start'}" fill="#fff" font-weight="500">${inteiro(m.saldo)}</text>
  ${foco === null ? '' : `<line x1="${x(foco)}" x2="${x(foco)}" y1="0" y2="${base}" stroke="#fff" stroke-opacity=".6"/><circle cx="${x(foco)}" cy="${y(vals[foco])}" r="4" fill="#fff"/>`}`;
  const dica = $('#dica'); dica.hidden = foco === null;
  if (foco !== null) { const p = pts[foco]; dica.innerHTML = `<div><span>${semana(p.dia)}, ${curto(p.dia)}</span><b>${reais(p.saldo)}</b></div>${p.ev.map((v) => `<div><span>${esc(v.nome)}</span><span class="val${v.cents > 0 ? ' mais' : ''}">${sinal(v.cents)}</span></div>`).join('')}`; dica.style.left = `${x(foco) > w / 2 ? x(foco) - dica.offsetWidth - 12 : x(foco) + 12}px`; }
}
const g = $('#grafico');
g.onpointermove = (e) => { const r = g.getBoundingClientRect(); foco = Math.max(0, Math.min(pts.length - 1, Math.round(((e.clientX - r.left - 58) / (r.width - 72)) * (pts.length - 1)))); grafico(); };
g.onpointerleave = () => { foco = null; grafico(); };
$('#vem').onpointerover = (e) => { const li = e.target.closest('[data-dia]'); if (li) { foco = pts.findIndex((p) => p.dia === li.dataset.dia); grafico(); } };
$('#vem').onpointerleave = () => { foco = null; grafico(); };
const simular = () => { const v = Math.round(Number($('#eseValor').value.replace(/[^\d,]/g, '').replace(',', '.')) * 100), modo = $('#eseModo').value; simulado = v > 0 ? { nome: 'E se', cents: v, modo: modo === '1v' ? 'à vista' : 'cartão', vezes: parseInt(modo, 10) } : null; desenhar(); };
$('#eseValor').oninput = simular; $('#eseModo').onchange = simular;
$('#eseLimpa').onclick = () => { $('#eseValor').value = ''; simular(); };
$('#ese').onsubmit = (e) => e.preventDefault();
addEventListener('resize', () => { if (aba === 'previsao') grafico(); });
}
{
telas.calendario = function () {
  const pts = new Map(serie().map((p) => [p.dia, p])), m = menor([...pts.values()]), ini = `${mes}-01`, recuo = (new Date(ms(ini)).getUTCDay() + 6) % 7, inicio = soma(ini, -recuo);
  const ultimo = new Date(Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(5)), 0)).getUTCDate(), n = Math.ceil((recuo + ultimo) / 7) * 7;
  $('#mesCal').textContent = nomeDoMes();
  $('#grade').innerHTML = Array.from({ length: n }, (_, i) => {
    const dia = soma(inicio, i), p = pts.get(dia), feitos = lanc.filter((l) => l.dia === dia).sort((a, b) => a.cents - b.cents), vem = p?.ev ?? [];
    const itens = [...vem.map((e) => `<div class="ev futuro${e.cents > 0 ? ' mais' : ''}"><span>${esc(e.nome)}</span><span>${inteiro(Math.abs(e.cents)).slice(3)}</span></div>`), ...feitos.map((l) => `<div class="ev${l.cents > 0 ? ' val mais' : ''}"><span>${esc(l.desc)}</span><span>${inteiro(Math.abs(l.cents)).slice(3)}</span></div>`)];
    const mostra = itens.length > 3 ? [...itens.slice(0, 2), `<div class="ev resto"><span>mais ${itens.length - 2}</span></div>`] : itens;
    return `<button class="d${dia.slice(0, 7) !== mes ? ' fora' : ''}${dia < HOJE ? ' passou' : ''}${dia === HOJE ? ' hoje' : ''}${dia === aberto ? ' aberto' : ''}" data-d="${dia}" aria-label="${curto(dia)}, ${itens.length} itens"${dia.slice(0, 7) !== mes ? ' tabindex="-1"' : ''}><header><b>${Number(dia.slice(8))}</b>${p && (vem.length || dia === HOJE) ? `<span class="${p.dia === m.dia || p.saldo < 0 ? 'aperta' : ''}">fica ${inteiro(p.saldo).replace('R$ ', '')}</span>` : ''}</header>${mostra.join('')}</button>`;
  }).join('');
  const p = pts.get(aberto), feitos = lanc.filter((l) => l.dia === aberto), vem = p?.ev ?? [], frase = $('#fraseDia')?.value ?? '';
  const somar = (xs, f) => xs.filter((x) => x.dia.startsWith(mes) && f(x.cents)).reduce((s, x) => s + x.cents, 0), feito = (f) => somar(lanc.filter((l) => !l.de), f), falta = (f) => somar(futuros().filter((e) => e.tipo !== 'simulado'), f);
  $('#painel').innerHTML = `<section class="bloco cartao"><div class="cab"><h2>${semana(aberto)}, ${curto(aberto)}${aberto === HOJE ? ', hoje' : ''}</h2><span>${p ? `saldo ${reais(p.saldo)}` : ''}</span></div>${vem.map((e) => `<div class="linha"><span>${esc(e.nome)}<small>previsto</small></span><span class="val${e.cents > 0 ? ' mais' : ''}">${sinal(e.cents)}</span><button class="bt mini" data-pagar="${e.id}">${e.cents > 0 ? 'Recebi' : 'Paguei'}</button></div>`).join('')}${feitos.map((l) => `<div class="linha"><span>${esc(l.desc)}<small>${l.cat ?? (l.cents > 0 ? 'entrada' : 'sem categoria')}, ${l.pago}${l.de ? `, ${esc(l.de)} devolve` : ''}</small></span><span class="val${l.cents > 0 ? ' mais' : ''}">${sinal(l.cents)}</span></div>`).join('')}${vem.length + feitos.length ? '' : '<p class="leve">Nada neste dia</p>'}${aberto <= HOJE ? '<form class="lancar" id="formDia"><input class="campo" id="fraseDia" aria-label="Lançar neste dia" placeholder="45,90 feira mercado" autocomplete="off"><button class="bt forte">Lançar</button></form>' : ''}</section>
  <section class="bloco cartao"><div class="cab"><h2>Resumo de ${MES[Number(mes.slice(5)) - 1]}</h2></div>${[['Já entrou', feito((c) => c > 0)], ['Já saiu', feito((c) => c < 0)], ['Ainda entra', falta((c) => c > 0)], ['Ainda sai', falta((c) => c < 0)]].filter(([, v]) => v).map(([n, v]) => `<div class="linha"><span>${n}</span><span class="val${v > 0 ? ' mais' : ''}">${sinal(v)}</span></div>`).join('')}<div class="linha"><span>Corrente no fim do mês</span><span class="val">${NUM.format([...pts.values()].findLast((x) => x.dia.startsWith(mes)).saldo / 100)}</span></div></section>
  <p class="leve leg2"><i class="sai"></i>vai sair <i class="ent"></i>vai entrar</p>`;
  if ($('#formDia')) { $('#fraseDia').value = frase; $('#formDia').onsubmit = (e) => { e.preventDefault(); const v = $('#fraseDia').value; $('#fraseDia').value = ''; const novo = lancarFrase(v); if (novo) { novo.dia = aberto; desenhar(); $('#fraseDia').focus(); } else { $('#fraseDia').value = v; avisar('Escreva o valor e o que foi, como 45,90 feira'); } }; }
}
$('#grade').onclick = (e) => { const b = e.target.closest('[data-d]'); if (b) { aberto = b.dataset.d; desenhar(); $(`[data-d="${aberto}"]`)?.focus(); } };
}
{
telas.compromissos = function () {
  const fut = [0, 1, 2, 3, 4, 5].map((k) => ({ nome: MES[k].slice(0, 3), par: parcelasEm(k), novo: k === 0 ? comprasDoCartao() : 0 })), topo = Math.max(...fut.map((f) => f.par + f.novo));
  const devo = DIVIDAS.filter((d) => !pagos.has(d.id)), rec = aReceber(), fatPaga = pagos.has('fatura-2027-01-15');
  $('#fatura').innerHTML = `<div class="cab"><h2>Fatura de 15 jan</h2><span>${fatPaga ? 'paga' : 'aberta'}</span></div><strong>${inteiro(fatura(0))}</strong><div class="meses" role="img" aria-label="Faturas dos próximos seis meses">${fut.map((f) => `<div>${inteiro(f.par + f.novo).slice(3)}${f.novo ? `<i class="novo" style="height:${(f.novo / topo) * 92}px"></i>` : ''}<i style="height:${(f.par / topo) * 92}px"></i><span>${f.nome}</span></div>`).join('')}</div><p class="leg"><i></i>parcelas<i class="novo"></i>compras novas</p>${PARCELAS.map((p) => `<div class="parc"><span>${p.nome}<small>${p.atual} de ${p.de}, termina em ${MES[(p.de - p.atual) % 12].slice(0, 3)}</small></span><span class="pinos" aria-hidden="true">${Array.from({ length: p.de }, (_, i) => `<i class="${i < p.atual - 1 ? 'foi' : ''}"></i>`).join('')}</span><span class="val">${NUM.format(p.cents / 100)}</span></div>`).join('')}`;
  $('#devo').innerHTML = `<div class="cab"><h2>Eu devo</h2><span>${reais(devo.reduce((s, d) => s + d.cents, 0))}</span></div>${devo.map((d) => `<div class="linha"><span>${esc(d.nome)}<small>${reais(d.cents)}</small></span><input class="campo" type="date" data-divida="${d.id}" value="${d.dia}" min="${HOJE}" max="${FIM}" aria-label="Quando: ${esc(d.nome)}"><button class="bt mini" data-pagar="${d.id}">Paguei</button></div>`).join('') || '<p class="leve">Você não deve nada a ninguém</p>'}`;
  $('#devem').innerHTML = `<div class="cab"><h2>Me devem</h2><span>${reais(rec.reduce((s, [, v]) => s + v, 0))}</span></div>${rec.map(([q, v]) => `<div class="linha"><span>${esc(q)}<small>${lanc.filter((l) => l.de === q && !l.recebido).map((l) => esc(l.desc)).join(', ')}</small></span><span class="val">${NUM.format(v / 100)}</span><button class="bt mini" data-receber="${esc(q)}">Recebi</button></div>`).join('') || '<p class="leve">Ninguém te deve nada</p>'}`;
  const ativas = REGRAS.filter((r) => !r.parada), sai = -ativas.filter((r) => r.cents < 0).reduce((s, r) => s + r.cents, 0), entra = ativas.filter((r) => r.cents > 0).reduce((s, r) => s + r.cents, 0);
  $('#fixas').innerHTML = `<div class="cab"><h2>Todo mês</h2><span>${entra ? `${Math.round((sai / entra) * 100)}% do que entra já é conta fixa` : ''}</span></div><div class="trilho grosso"><i style="width:${entra ? Math.min(100, (sai / entra) * 100) : 0}%"></i></div><div class="duas"><span>Entra <b class="val mais">${reais(entra)}</b></span><span>Contas <b class="val">${reais(sai)}</b></span></div>${REGRAS.map((r, i) => [r, i]).sort((x, y) => x[0].dia - y[0].dia).map(([r, i]) => `<div class="linha fixa${r.parada ? ' parada' : ''}"><span class="q">dia ${r.dia}</span><span>${r.nome}</span><span class="val${r.cents > 0 ? ' mais' : ''}">${sinal(r.cents)}</span><button class="chave" role="switch" aria-checked="${!r.parada}" aria-label="${r.nome}, dia ${r.dia}" data-regra="${i}"><i></i></button></div>`).join('')}`;
};
$('.t-compromissos').addEventListener('change', (e) => { const d = DIVIDAS.find((x) => x.id === e.target.dataset.divida); if (d && e.target.value >= HOJE && e.target.value <= FIM) { d.dia = e.target.value; desenhar(); } });
$('#fixas').onclick = (e) => { const b = e.target.closest('[data-regra]'); if (!b) return; const r = REGRAS[b.dataset.regra]; r.parada = !r.parada; avisar(`${r.nome} ${r.parada ? 'pausado' : 'ativo'}`, () => { r.parada = !r.parada; }); desenhar(); $(`[data-regra="${b.dataset.regra}"]`).focus(); };
$('#novaDivida').onsubmit = (e) => { e.preventDefault(); const g = ler($('#fraseDivida').value); if (!g.cents || !g.desc) { avisar('Escreva quanto e para quem, como 200 devolver ao Beto'); return; } const d = { id: `d${Date.now()}`, nome: g.desc, cents: -g.cents, dia: PROX }; DIVIDAS.push(d); $('#fraseDivida').value = ''; avisar(`${d.nome} em ${curto(PROX)}`, () => { DIVIDAS.splice(DIVIDAS.indexOf(d), 1); }); desenhar(); };
}
$('#nav').innerHTML = ['Início', 'Tarefas', 'Corpo', 'Dinheiro'].map((n) => `<span${n === 'Dinheiro' ? ' class="on"' : ''}>${n}</span>`).join('');
$$('[data-em-breve]').forEach((b) => { b.onclick = () => avisar('No mockup este botão só mostra o lugar'); });
abrirAba(location.hash.slice(1));
