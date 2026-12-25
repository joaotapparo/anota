const AREAS = ['trabalho', 'casa', 'pessoal'];
const T = (titulo, dia, area, extra = {}) => ({ id: `t${T.n = (T.n ?? 0) + 1}`, titulo, dia, hora: null, area, min: 15, feita: null, repete: 'não', lugar: 'qualquer', nota: '', ...extra });
let tarefas = [
  T('Marcar dentista', '2026-12-14', 'pessoal', { min: 5, adiou: 3 }), T('Revisar contrato', HOJE, 'trabalho', { hora: '15:00', min: 45, lugar: 'trabalho' }), T('Lavar a roupa', HOJE, 'casa', { min: 10, repete: 'semanal', lugar: 'casa' }), T('Responder cliente', HOJE, 'trabalho', { feita: HOJE }),
  T('Entregar relatório', '2026-12-18', 'trabalho', { min: 45, passos: [['Juntar os números', true], ['Escrever o resumo', false], ['Pedir revisão', false]] }), T('Revisão da semana', '2026-12-20', 'pessoal', { repete: 'semanal' }), T('Levar o carro na oficina', '2026-12-22', 'pessoal', { hora: '09:00', min: 60 }), T('Presente da Ana', '2026-12-23', 'pessoal', { min: 25 }),
  T('Reunião de planejamento', '2026-12-28', 'trabalho', { hora: '10:00', min: 60 }), T('Renovar documento', '2027-01-05', 'pessoal', { min: 25 }), T('Limpar o quarto', '2026-12-19', 'casa', { min: 25, repete: 'semanal', lugar: 'casa' }), T('Organizar as fotos', null, 'pessoal'), T('Trocar a torneira', null, 'casa', { min: 45 }),
  T('Ideia para o escritório', null, null), T('Ver preço de pneu', null, null),
];
let compras = [{ id: 'c1', nome: 'Café', ok: false }, { id: 'c2', nome: 'Detergente', ok: false }, { id: 'c3', nome: 'Pilha AA', ok: true }];
const rotina = { agua: 1000, meta: 2000, habitos: [{ nome: 'Alongar', serie: 4, ok: true }, { nome: 'Ler 10 min', serie: 2, ok: false }] };
const abertas = () => tarefas.filter((t) => !t.feita);
const porHora = (a, b) => (a.hora ?? '99').localeCompare(b.hora ?? '99') || (a.dia ?? '9').localeCompare(b.dia ?? '9');
function concluir(id) { const t = tarefas.find((x) => x.id === id); if (!t) return; const antes = t.feita; t.feita = antes ? null : HOJE; avisar(antes ? `${t.titulo} voltou` : `${t.titulo} feita`, () => { t.feita = antes; }); desenhar(); }
function moverPara(id, dia) { const t = tarefas.find((x) => x.id === id); if (!t || t.dia === dia) return; const antes = t.dia, n = t.adiou ?? 0; t.dia = dia; if (antes && antes <= HOJE && (!dia || dia > HOJE)) t.adiou = n + 1; avisar(`${t.titulo} em ${dia ? rotulo(dia) : 'sem data'}`, () => { t.dia = antes; t.adiou = n; }); desenhar(); }

{
  let vista = 'mes', pulou = 0, cron = null;
  const camadas = { tarefas: true, contas: true };
  const candidatas = () => abertas().filter((t) => t.dia && t.dia <= HOJE).sort((a, b) => a.min - b.min || porHora(a, b));
  const motivo = (t) => [`leva ${t.min} min`, t.dia < HOJE ? `atrasada ${-entre(HOJE, t.dia)} dias` : t.hora ? `marcada para ${t.hora}` : 'é para hoje'].join(', ');
  const linhaT = (t) => `<li class="it${t.feita ? ' feita' : ''}" draggable="true" data-arrasta="${t.id}"><button class="bola" data-concluir="${t.id}" aria-label="${t.feita ? 'Reabrir' : 'Concluir'} ${esc(t.titulo)}"></button><button class="nome" data-abrir="${t.id}">${esc(t.titulo)}<small>${[t.hora, t.area ?? 'sem área', t.dia && t.dia < HOJE && !t.feita ? `<b class="ruim">atrasada desde ${curto(t.dia)}</b>` : ''].filter(Boolean).join(', ')}</small></button></li>`;
  const linhaC = (e) => `<li class="it conta"><button class="bola quadrada" data-pagar="${e.id}" aria-label="${e.cents > 0 ? 'Recebi' : 'Paguei'} ${esc(e.nome)}"></button><span class="nome">${esc(e.nome)}<small>${e.cents > 0 ? 'vai entrar' : 'vai sair'}</small></span><span class="val${e.cents > 0 ? ' mais' : ''}">${sinal(e.cents)}</span></li>`;
  const doDia = (dia) => tarefas.filter((t) => (dia === HOJE ? (t.feita ? t.feita === HOJE : t.dia && t.dia <= HOJE) : t.dia === dia && !t.feita)).sort((a, b) => Boolean(a.feita) - Boolean(b.feita) || porHora(a, b));
  const relogio = () => { const s = Math.max(0, Math.round((cron.fim - Date.now()) / 1000)); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
  telas.vida = function () {
    const pts = new Map(serie().map((p) => [p.dia, p])), ev = futuros().filter((e) => e.tipo !== 'simulado'), ts = doDia(aberto), cs = ev.filter((e) => e.dia === aberto), hoje = aberto === HOJE;
    const lista = candidatas(), s = cron ? tarefas.find((t) => t.id === cron.id) : lista[pulou % (lista.length || 1)], livre = menor([...pts.values()].filter((p) => p.dia < PROX)).saldo;
    const n = ts.filter((t) => !t.feita).length, gastou = -lanc.filter((l) => l.dia === aberto && l.cents < 0).reduce((t, l) => t + l.cents, 0);
    const frase = [n ? `${n} ${n === 1 ? 'tarefa' : 'tarefas'}` : 'Nenhuma tarefa', cs.length ? `${cs.length} ${cs.length === 1 ? 'conta' : 'contas'}` : '', gastou ? `${reais(gastou)} gastos` : ''].filter(Boolean).join(', ');
    $('#dia').innerHTML = `<header class="dia-cab"><div><h1>${hoje ? 'Hoje' : `${LONGO[new Date(ms(aberto)).getUTCDay()]}, ${curto(aberto)}`}</h1><p class="leve">${hoje ? `${LONGO[new Date(ms(aberto)).getUTCDay()]}, ${curto(aberto)}. ` : ''}${frase}</p></div>${hoje ? '<button class="bt mini" data-acao="semana">Sua semana</button>' : '<button class="bt mini" id="voltar">Voltar para hoje</button>'}</header>
    ${hoje ? `<section class="agora">${s ? `<p>${cron ? 'Em andamento' : 'E agora?'}</p><h2>${esc(s.titulo)}</h2><p>${cron ? `<b class="tempo" id="tempo">${relogio()}</b>` : motivo(s)}</p><div><button class="bt" id="${cron ? 'terminei' : 'comecar'}">${cron ? 'Terminei' : `Começar ${s.min} min`}</button>${cron ? '<button class="bt vazado" id="parar">Parar</button>' : `<button class="bt vazado" data-concluir="${s.id}">Já fiz</button>${lista.length > 1 ? '<button class="bt vazado" id="pular">Outra</button>' : ''}`}</div>` : '<h2>Nada mais para hoje.</h2><p>O que vem depois está no calendário.</p>'}</section>` : ''}
    <ul class="itens">${ts.filter((t) => !hoje || t !== s).map(linhaT).join('')}${cs.map(linhaC).join('')}${ts.length + cs.length || hoje ? '' : '<li class="leve nada">Dia livre. Arraste uma tarefa para cá ou anote no campo do topo.</li>'}</ul>
    ${hoje ? `<section class="rotina" aria-label="Rotina">${rotina.semAgua ? '' : `<button class="agua" id="agua" style="--p:${Math.min(100, (rotina.agua / rotina.meta) * 100)}%"><span>Água</span><span>${NUM.format(rotina.agua / 1000).slice(0, -1)} de ${rotina.meta / 1000} L</span><b>+250</b></button>`}${rotina.habitos.map((h, i) => `<button class="hab${h.ok ? ' ok' : ''}" data-habito="${i}" aria-pressed="${h.ok}">${h.nome}<small>${h.serie} dias</small></button>`).join('')}</section>` : ''}
    ${hoje ? '<button class="bt largo" data-acao="fechar">Fechar o dia</button>' : ''}<button class="saldo" data-aba="previsao"><span>${hoje ? `${livre < 0 ? 'Vai faltar' : 'Dá para gastar'} até ${curto(PROX)}` : pts.get(aberto) ? 'Saldo previsto neste dia' : 'Ver a previsão do dinheiro'}</span><b class="${(hoje ? livre : pts.get(aberto)?.saldo ?? 0) < 0 ? 'ruim' : ''}">${hoje ? reais(Math.abs(livre)) : pts.get(aberto) ? reais(pts.get(aberto).saldo) : ''}</b></button>`;
    $$('[data-vista]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.vista === vista)); $$('[data-camada]').forEach((b) => b.setAttribute('aria-pressed', camadas[b.dataset.camada]));
    $('#mesVida').textContent = vista === 'mes' ? nomeDoMes() : 'Próximos dias'; $$('.t-vida [data-mes]').forEach((b) => { b.hidden = vista !== 'mes'; });
    $('#grade').hidden = $('#semana').hidden = vista !== 'mes'; $('#proximos').hidden = vista === 'mes';
    if (vista === 'mes') {
      const ini = `${mes}-01`, recuo = (new Date(ms(ini)).getUTCDay() + 6) % 7, inicio = soma(ini, -recuo), ultimo = new Date(Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(5)), 0)).getUTCDate(), qtd = Math.ceil((recuo + ultimo) / 7) * 7, m = menor([...pts.values()]);
      $('#grade').innerHTML = Array.from({ length: qtd }, (_, i) => {
        const dia = soma(inicio, i), p = pts.get(dia), tt = camadas.tarefas ? tarefas.filter((t) => t.dia === dia && !t.feita).sort(porHora) : [], cc = camadas.contas ? ev.filter((e) => e.dia === dia) : [], g = camadas.contas ? -lanc.filter((l) => l.dia === dia && l.cents < 0).reduce((x, l) => x + l.cents, 0) : 0;
        const itens = [...cc.map((e) => `<span class="ev dinheiro${e.cents > 0 ? ' mais' : ''}"><span>${esc(e.nome)}</span><span>${inteiro(Math.abs(e.cents)).slice(3)}</span></span>`), ...tt.map((t) => `<span class="ev tarefa${dia < HOJE ? ' tarde' : ''}" draggable="true" data-arrasta="${t.id}"><span>${t.hora ? `<b>${t.hora}</b> ` : ''}${esc(t.titulo)}</span></span>`)], mostra = itens.length > 3 ? [...itens.slice(0, 2), `<span class="ev resto">mais ${itens.length - 2}</span>`] : itens;
        return `<button class="d${dia.slice(0, 7) !== mes ? ' fora' : ''}${dia < HOJE ? ' passou' : ''}${dia === HOJE ? ' hoje' : ''}${dia === aberto ? ' aberto' : ''}" data-d="${dia}" aria-label="${curto(dia)}, ${tt.length} tarefas, ${cc.length} contas"><span class="d-cab"><b>${Number(dia.slice(8))}</b>${p && cc.length ? `<span class="${p.dia === m.dia || p.saldo < 0 ? 'ruim' : ''}">fica ${inteiro(p.saldo).replace('R$ ', '')}</span>` : g ? `<span>gastou ${inteiro(g).slice(3)}</span>` : ''}</span>${mostra.join('')}</button>`;
      }).join('');
    } else {
      const dias = new Map(), por = (dia, html) => dias.set(dia, [...(dias.get(dia) ?? []), html]);
      if (camadas.tarefas) abertas().filter((t) => t.dia).sort(porHora).forEach((t) => por(t.dia < HOJE ? HOJE : t.dia, linhaT(t)));
      if (camadas.contas) ev.filter((e) => e.dia <= '2027-01-31').forEach((e) => por(e.dia, linhaC(e)));
      $('#proximos').innerHTML = [...dias].sort(([a], [b]) => a.localeCompare(b)).map(([dia, itens]) => `<section><h3><b>${Number(dia.slice(8))}</b>${rotulo(dia) === curto(dia) ? `${LONGO[new Date(ms(dia)).getUTCDay()]}, ${MES[Number(dia.slice(5, 7)) - 1].slice(0, 3)}` : rotulo(dia)}</h3><ul>${itens.join('')}</ul></section>`).join('');
    }
  };
  const casa = $('.t-vida');
  casa.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.d) { aberto = b.dataset.d; if (aberto.slice(0, 7) !== mes && aberto >= '2026-12-01' && aberto <= FIM) mes = aberto.slice(0, 7); desenhar(); $(`[data-d="${aberto}"]`)?.focus(); }
    else if (b.dataset.vista) { vista = b.dataset.vista; desenhar(); }
    else if (b.dataset.camada) { camadas[b.dataset.camada] = !camadas[b.dataset.camada]; desenhar(); }
    else if (b.dataset.habito) { const h = rotina.habitos[b.dataset.habito]; h.ok = !h.ok; h.serie += h.ok ? 1 : -1; desenhar(); }
    else if (b.id === 'voltar') { aberto = HOJE; mes = HOJE.slice(0, 7); desenhar(); }
    else if (b.id === 'agua') { rotina.agua += 250; avisar('250 ml', () => { rotina.agua -= 250; }); desenhar(); }
    else if (b.id === 'pular') { pulou += 1; desenhar(); }
    else if (b.id === 'comecar') { const l = candidatas(), t = l[pulou % l.length]; cron = { id: t.id, fim: Date.now() + t.min * 60000 }; desenhar(); }
    else if (b.id === 'parar') { cron = null; desenhar(); }
    else if (b.id === 'terminei') { const { id } = cron; cron = null; concluir(id); }
  });
  setInterval(() => { if (cron && $('#tempo')) $('#tempo').textContent = relogio(); }, 1000);
  let arrastada = null;
  document.addEventListener('dragstart', (e) => { arrastada = e.target.closest?.('[data-arrasta]')?.dataset.arrasta ?? null; });
  casa.addEventListener('dragover', (e) => { const d = e.target.closest('[data-d]'); $$('.solta').forEach((x) => x !== d && x.classList.remove('solta')); if (d && arrastada) { e.preventDefault(); d.classList.add('solta'); } });
  casa.addEventListener('drop', (e) => { const d = e.target.closest('[data-d]'); if (d && arrastada) { e.preventDefault(); moverPara(arrastada, d.dataset.d); arrastada = null; } });
}

{
  let v = 'proximos', sel = null;
  const vistas = () => [['proximos', 'Todas', abertas().length], ['inbox', 'Sem área', abertas().filter((t) => !t.area).length], ...AREAS.map((a) => [a, a, abertas().filter((t) => t.area === a).length]), ['compras', 'Lista de compras', compras.filter((c) => !c.ok).length], ['feitas', 'Feitas', tarefas.length - abertas().length]];
  const grupos = () => {
    if (v === 'feitas') return [['Feitas', tarefas.filter((t) => t.feita)]];
    const ts = abertas().filter((t) => v === 'proximos' || (v === 'inbox' ? !t.area : t.area === v)).sort((a, b) => (a.dia ?? '9').localeCompare(b.dia ?? '9') || porHora(a, b)), f = soma(HOJE, 7);
    return [['Atrasadas', ts.filter((t) => t.dia && t.dia < HOJE)], ['Hoje', ts.filter((t) => t.dia === HOJE)], ['Próximos 7 dias', ts.filter((t) => t.dia > HOJE && t.dia <= f)], ['Depois', ts.filter((t) => t.dia > f)], ['Sem data', ts.filter((t) => !t.dia)]].filter(([, x]) => x.length);
  };
  const chips = (campo, ops, t) => `<div class="chips">${ops.map(([val, nome]) => `<button data-campo="${campo}" data-valor="${val ?? ''}" aria-pressed="${(t[campo] ?? '') === (val ?? '')}">${nome}</button>`).join('')}</div>`;
  telas.tarefas = function () {
    $('#vistas').innerHTML = vistas().map(([k, n, q], i) => `${i === 2 || i === 5 ? '<hr>' : ''}<button data-v="${k}" class="${k === v ? 'on' : ''}" aria-pressed="${k === v}"><span>${n}</span><span>${q || ''}</span></button>`).join('');
    const t = tarefas.find((x) => x.id === sel);
    $('#listaT').innerHTML = v === 'compras' ? `<h2>Lista de compras</h2><ul>${compras.map((c) => `<li class="it${c.ok ? ' feita' : ''}"><button class="bola quadrada" data-compra="${c.id}" aria-label="${c.ok ? 'Desmarcar' : 'Marcar'} ${esc(c.nome)}"></button><span class="nome">${esc(c.nome)}</span></li>`).join('')}</ul>` : grupos().map(([n, ts]) => `<h2 class="${n === 'Atrasadas' ? 'ruim' : ''}">${n}</h2><ul>${ts.map((x) => `<li class="it${x.feita ? ' feita' : ''}${x.id === sel ? ' sel' : ''}"><button class="bola" data-concluir="${x.id}" aria-label="${x.feita ? 'Reabrir' : 'Concluir'} ${esc(x.titulo)}"></button><button class="nome" data-abrir="${x.id}">${esc(x.titulo)}</button><span class="leve">${x.area ?? 'sem área'}</span><span class="quando">${x.dia ? `${rotulo(x.dia)}${x.hora ? `, ${x.hora}` : ''}` : ''}</span></li>`).join('')}</ul>`).join('') || '<p class="leve nada">Nada aqui. Anote no campo do topo.</p>';
    $('.t-tarefas').classList.toggle('com-ficha', Boolean(t) && v !== 'compras'); $('#fichaT').hidden = !t || v === 'compras';
    if (t) $('#fichaT').innerHTML = `<div class="cab"><h2>Detalhes</h2><button class="bt mini" id="fechaFicha">Fechar</button></div><input class="titulo" id="tituloT" aria-label="Título" value="${esc(t.titulo)}">${(t.adiou ?? 0) >= 3 && !t.feita ? `<div class="adiada"><b>Você já adiou ${t.adiou} vezes.</b> Quebre em passos, marque um horário ou desista dela.</div>` : ''}<p class="rot">Quando</p>${chips('dia', [[HOJE, 'hoje'], [soma(HOJE, 1), 'amanhã'], [soma(HOJE, 7), 'em 7 dias'], [null, 'sem data']], t)}<div class="dupla"><input class="campo" type="date" id="diaT" aria-label="Dia" value="${t.dia ?? ''}"><input class="campo" type="time" id="horaT" aria-label="Hora" value="${t.hora ?? ''}"></div><p class="rot">Onde</p>${chips('area', AREAS.map((a) => [a, a]), t)}<p class="rot">Passos</p>${(t.passos ?? []).map(([n, ok], i) => `<label class="passo"><input type="checkbox" data-passo="${i}"${ok ? ' checked' : ''}><span>${esc(n)}</span></label>`).join('')}<form id="novoPasso"><input class="campo" aria-label="Novo passo" placeholder="Primeiro passo pequeno" autocomplete="off"></form><p class="rot">Nota</p><textarea class="campo" id="notaT" aria-label="Nota" rows="2">${esc(t.nota)}</textarea><details${$('#fichaT details')?.open ? ' open' : ''}><summary>Mais opções</summary><p class="rot">Repete</p>${chips('repete', ['não', 'diária', 'semanal', 'mensal'].map((x) => [x, x]), t)}<p class="rot">Leva</p>${chips('min', [5, 10, 25, 45].map((x) => [x, `${x} min`]), t)}<p class="rot">Só dá para fazer em</p>${chips('lugar', ['qualquer', 'casa', 'trabalho'].map((x) => [x, x === 'qualquer' ? 'qualquer lugar' : x]), t)}</details><div class="dupla fim"><button class="bt forte" data-concluir="${t.id}">${t.feita ? 'Reabrir' : 'Concluir'}</button><button class="bt" id="excluiT">Excluir</button></div>`;
  };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button'), t = tarefas.find((x) => x.id === sel); if (!b) return;
    if (b.dataset.concluir) concluir(b.dataset.concluir);
    else if (b.dataset.abrir) { sel = b.dataset.abrir; const x = tarefas.find((y) => y.id === sel); if (v !== 'proximos' && v !== x.area && !(v === 'inbox' && !x.area) || x.feita) v = x.feita ? 'feitas' : 'proximos'; if (aba !== 'tarefas') abrirAba('tarefas'); else desenhar(); }
    else if (b.dataset.v) { v = b.dataset.v; sel = null; desenhar(); }
    else if (b.dataset.compra) { const c = compras.find((x) => x.id === b.dataset.compra); c.ok = !c.ok; desenhar(); }
    else if (b.dataset.campo && t) { const { campo, valor } = b.dataset; if (campo === 'dia') moverPara(t.id, valor || null); else { t[campo] = campo === 'min' ? Number(valor) : valor; desenhar(); } }
    else if (b.id === 'fechaFicha') { sel = null; desenhar(); }
    else if (b.id === 'excluiT') { const antes = tarefas; tarefas = tarefas.filter((x) => x !== t); sel = null; avisar(`${t.titulo} excluída`, () => { tarefas = antes; }); desenhar(); }
  });
  $('#fichaT').addEventListener('change', (e) => { const t = tarefas.find((x) => x.id === sel); if (!t) return; if (e.target.dataset.passo) t.passos[e.target.dataset.passo][1] = e.target.checked; else if (e.target.id === 'notaT') t.nota = e.target.value; else if (e.target.id === 'tituloT') t.titulo = e.target.value.trim() || t.titulo; else if (e.target.id === 'horaT') t.hora = e.target.value || null; else if (e.target.id === 'diaT') { moverPara(t.id, e.target.value || null); return; } desenhar(); });
  $('#fichaT').addEventListener('submit', (e) => { e.preventDefault(); const t = tarefas.find((x) => x.id === sel), n = $('input', e.target).value.trim(); if (!n) return; (t.passos ??= []).push([n, false]); desenhar(); $('#novoPasso input').focus(); });
  telas.verTarefas = (qual) => { v = qual; sel = null; };
  telas.abrirTarefa = (id) => { sel = id; v = tarefas.find((t) => t.id === id).feita ? 'feitas' : 'proximos'; abrirAba('tarefas'); };
}

{
  let forcado = null;
  const DIAS_N = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'];
  const adivinha = (f) => { const s = semAcento(f).trim(); return /^(agua|beber|bebi)\b/.test(s) ? 'agua' : /^r\$|^\d+([.,]\d{1,2})?\s+\p{L}|\d+,\d{2}\b|\breais\b/u.test(s) && !/^\d+\s*h/.test(s) ? 'gasto' : /^comprar\b/.test(s) ? 'compra' : 'tarefa'; };
  function lerTarefa(f) {
    let r = f, dia = aba === 'vida' && aberto > HOJE ? aberto : null, hora = null;
    const tira = (re, fn) => { const x = semAcento(r).match(re); if (x) { r = `${r.slice(0, x.index)} ${r.slice(x.index + x[0].length)}`; fn(x); } };
    tira(/\bhoje\b/, () => { dia = HOJE; }); tira(/\bamanha\b/, () => { dia = soma(HOJE, 1); });
    tira(/\bdia (\d{1,2})\b/, (x) => { let d = `2026-12-${x[1].padStart(2, '0')}`; if (d < HOJE) d = `2027-01-${x[1].padStart(2, '0')}`; if (!Number.isNaN(ms(d))) dia = d; });
    tira(new RegExp(`\\b(${DIAS_N.join('|')})\\b`), (x) => { const falta = (DIAS_N.indexOf(x[1]) - new Date(ms(HOJE)).getUTCDay() + 7) % 7 || 7; dia = soma(HOJE, falta); });
    tira(/\b(\d{1,2})(?:h(\d{2})?|:(\d{2}))(?!\d)/, (x) => { if (Number(x[1]) < 24) { hora = `${x[1].padStart(2, '0')}:${x[2] ?? x[3] ?? '00'}`; dia ??= HOJE; } });
    const t = r.replace(/\s+/g, ' ').trim();
    return { titulo: t.charAt(0).toUpperCase() + t.slice(1), dia, hora };
  }
  const NOMES = { tarefa: 'Tarefa', gasto: 'Gasto', compra: 'Lista de compras', agua: 'Água' };
  function mostrar() {
    const f = $('#anota').value, tipo = forcado ?? adivinha(f), caixa = $('#leitura');
    caixa.hidden = !f.trim(); if (caixa.hidden) { forcado = null; return; }
    let det = [];
    if (tipo === 'tarefa') { const t = lerTarefa(f); det = [t.titulo, t.dia ? rotulo(t.dia) : 'sem data', t.hora]; } else if (tipo === 'gasto') { const g = ler(f); det = [g.cents ? reais(-g.cents) : 'falta o valor', g.desc, g.cat ?? 'sem categoria', g.pago, rotulo(g.dia)]; } else if (tipo === 'compra') det = [f.replace(/^\s*comprar\s+/i, '')]; else det = [`${f.match(/\d+/)?.[0] ?? 250} ml`];
    caixa.innerHTML = `<div class="tipos">${Object.entries(NOMES).map(([k, n]) => `<button type="button" data-tipo="${k}" aria-pressed="${k === tipo}">${n}</button>`).join('')}</div><p>${det.filter(Boolean).map((d) => `<span>${esc(d)}</span>`).join('')}</p><kbd>enter</kbd>`;
  }
  $('#anota').oninput = mostrar;
  $('#leitura').onclick = (e) => { const b = e.target.closest('[data-tipo]'); if (b) { forcado = b.dataset.tipo; mostrar(); $('#anota').focus(); } };
  $('#anotar').onsubmit = (e) => {
    e.preventDefault(); const f = $('#anota').value; if (!f.trim()) return; const tipo = forcado ?? adivinha(f); let ok = true;
    if (tipo === 'gasto') ok = Boolean(lancarFrase(f));
    else if (tipo === 'agua') { const ml = Number(f.match(/\d+/)?.[0] ?? 250); rotina.agua += ml; avisar(`${ml} ml`, () => { rotina.agua -= ml; }); }
    else if (tipo === 'compra') { const n = f.replace(/^\s*comprar\s+/i, '').trim(), c = { id: `c${Date.now()}`, nome: n.charAt(0).toUpperCase() + n.slice(1), ok: false }; compras.push(c); avisar(`${c.nome} na lista de compras`, () => { compras = compras.filter((x) => x !== c); }); }
    else { const l = lerTarefa(f), t = T(l.titulo, l.dia, null, { hora: l.hora }); ok = Boolean(l.titulo); if (ok) { tarefas.push(t); avisar(`${t.titulo}, ${t.dia ? rotulo(t.dia) : 'sem data'}`, () => { tarefas = tarefas.filter((x) => x !== t); }); } }
    if (!ok) { avisar('Falta o valor ou o que foi, como 45,90 feira'); return; }
    $('#anota').value = ''; forcado = null; mostrar(); desenhar();
  };
  document.addEventListener('keydown', (e) => { if ($('dialog') || e.target.matches('input,select,textarea') || e.metaKey || e.ctrlKey || e.altKey) { if (e.key === 'Escape') e.target.blur(); return; } if (e.key === 'n') { e.preventDefault(); $('#anota').focus(); } else if ('123'.includes(e.key)) abrirAba(['vida', 'tarefas', 'lancamentos'][Number(e.key) - 1]); });
}
