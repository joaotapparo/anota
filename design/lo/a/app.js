// Anota · Layout A · Painel de controle
const A = window.Anota;
const { REDUZ, CURVA, SAIDA, $, $$, esc, dois, hhmm, hhmmss, AREAS, NOMES, PROJETO, embaralhar, digitar, analisar, rotuloData, conjunto } = A;
const raiz = document.documentElement;

const AREA_DO_PROJETO = 'aprendizado';
const REPETICOES = [['', 'não'], ['diária', 'diária'], ['semanal', 'semanal'], ['mensal', 'mensal']];
const CRIADAS = { t1: '02/12', t2: '05/12', t3: '09/12', t4: '01/12', t5: '11/12', t6: '08/12', t9: '10/12' };
const SEMANA_FMT = new Intl.DateTimeFormat('pt-BR', { weekday: 'short' });
const DIAS = { dom: 0, seg: 1, ter: 2, qua: 3, qui: 4, sex: 5, sáb: 6, domingo: 0, segunda: 1, 'terça': 2, quarta: 3, quinta: 4, sexta: 5, 'sábado': 6 };
const diaNum = d => d.getFullYear() * 400 + d.getMonth() * 32 + d.getDate();
const meiaNoite = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
const noDia = (n, hora) => { const d = meiaNoite(); if (hora) d.setHours(hora[0], hora[1], 0, 0); return new Date(d.getTime() + n * 864e5); };
const temHora = d => !!d && (d.getHours() > 0 || d.getMinutes() > 0);
const diasAte = rotulo => (DIAS[rotulo] - meiaNoite().getDay() + 7) % 7 || 7;
const diasDesde = rotulo => (meiaNoite().getDay() - DIAS[rotulo] + 7) % 7 || 7;
const diaSemanaRotulo = d => SEMANA_FMT.format(d).replace('.', '');

function dataInicial(t) {
  if (t.hora) return noDia(0, t.hora.split(':').map(Number));
  if (t.atraso) return noDia(t.atraso === 'ontem' ? -1 : -diasDesde(t.atraso));
  if (t.quando === 'amanhã') return noDia(1);
  if (t.quando) return noDia(diasAte(t.quando));
  return null;
}

function sincronizar(t) {
  delete t.hora; delete t.atraso; delete t.quando; delete t.hoje;
  if (!t.data) { t.pin = t.fixada; return; }
  const diff = diaNum(t.data) - diaNum(meiaNoite());
  if (diff < 0) t.atraso = diff === -1 ? 'ontem' : diaSemanaRotulo(t.data);
  else if (diff === 0) { if (temHora(t.data)) t.hora = hhmm(t.data); else t.hoje = true; }
  else t.quando = (diff === 1 ? 'amanhã' : diff < 7 ? diaSemanaRotulo(t.data) : `${dois(t.data.getDate())}/${dois(t.data.getMonth() + 1)}`) + (temHora(t.data) ? ` · ${hhmm(t.data)}` : '');
  t.pin = t.fixada || !!t.hoje;
}

function adotar(t) {
  t.fixada = !!t.pin && !t.hora;
  t.repete = t.repete ? 'semanal' : null;
  t.data = dataInicial(t);
  sincronizar(t);
}

const tarefas = A.dados();
for (const t of tarefas) adotar(t);

const rotuloVencimento = t => !t.data ? (t.fixada ? 'hoje · sem hora' : 'sem data')
  : t.atraso ? `${t.atraso} · atrasada`
  : t.hora ? `hoje · ${t.hora}` : t.hoje ? 'hoje · sem hora' : t.quando;

const pixel = A.criarPixels($('#pixels'));

const DIAS_SEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const DIAS_LONGOS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const diaSemanaEm = off => (meiaNoite().getDay() + off + 700) % 7;
const diaDe = off => new Date(meiaNoite().getTime() + off * 864e5);

const habitos = [
  { id: 'h1', titulo: 'lavar louça', nota: 'Depois do jantar, antes de dormir.', area: 'pessoal', freq: { tipo: 'diaria' }, checks: [-1, -2, -3, -4, -5, -6, -8, -9, -10, -11, -12], criada: '28/11' },
  { id: 'h2', titulo: 'lavar roupa', nota: '', area: 'pessoal', freq: { tipo: 'semanal', dias: [3, 6] }, checks: [-2, -4], criada: '05/12' },
  { id: 'h3', titulo: 'treino de força', nota: 'Academia fecha às 22h.', area: null, freq: { tipo: 'semanal', dias: [1, 3, 5] }, checks: [-1, -3], criada: '01/12' },
  { id: 'h4', titulo: 'estudar swift', nota: '', area: 'aprendizado', freq: { tipo: 'intervalo', n: 2 }, checks: [-1], criada: '09/12' },
  { id: 'h5', titulo: 'regar plantas', nota: '', area: null, freq: { tipo: 'intervalo', n: 3 }, checks: [-5], criada: '11/12' },
  { id: 'h6', titulo: 'medicar o gato', nota: '', area: null, freq: { tipo: 'diaria' }, checks: [-30, -31], criada: '08/12', arquivado: true },
];

const feito = (h, off) => h.checks.includes(off);
const rotuloFreq = f => f.tipo === 'diaria' ? 'diária' : f.tipo === 'semanal' ? f.dias.slice().sort((a, b) => a - b).map(d => DIAS_SEM[d]).join(' ') : `a cada ${f.n} dias`;

function cabe(h, off) {
  if (h.arquivado) return false;
  const f = h.freq;
  if (f.tipo === 'diaria') return true;
  if (f.tipo === 'semanal') return f.dias.includes(diaSemanaEm(off));
  if (feito(h, off)) return true;
  const ultimos = h.checks.filter(c => c < off);
  return ultimos.length === 0 ? true : off - Math.max(...ultimos) >= f.n;
}

function serie(h, off) {
  const f = h.freq, passo = f.tipo === 'semanal' ? 7 : f.tipo === 'intervalo' ? f.n : 1;
  let o = feito(h, off) ? off : off - passo, n = 0;
  while (feito(h, o)) { n++; o -= passo; }
  return n;
}

function vistaDe(h) {
  return { id: h.id, habito: h, titulo: h.titulo, nota: h.nota, feita: feito(h, estado.dia), area: h.area, data: null, fixada: false, repete: null, projeto: null, inbox: false };
}

const deHoje = () => habitos.filter(h => !h.arquivado && cabe(h, estado.dia)).map(vistaDe);

const aguas = [];
let aguaMeta = 2000, seqAgua = 0;
const AGUA_BASE = [
  [0, '07:30', 250, ''], [0, '09:40', 500, ''], [0, '12:15', 500, 'almoço'],
  [-1, '08:10', 500, ''], [-1, '13:00', 750, ''], [-1, '20:05', 250, ''],
  [-2, '07:45', 500, ''], [-2, '12:30', 500, ''], [-2, '18:00', 1000, 'treino'],
  [-3, '09:00', 750, ''], [-3, '16:20', 1000, ''],
  [-4, '08:00', 500, ''], [-4, '19:00', 500, ''],
  [-5, '07:30', 250, ''], [-5, '12:00', 1000, ''], [-5, '21:00', 1000, ''],
  [-6, '08:15', 1000, ''], [-6, '20:30', 750, ''],
];
for (const [off, hora, ml, nota] of AGUA_BASE) aguas.push({ id: `a${++seqAgua}`, off, hora, ml, nota, seq: seqAgua });

const COPO = 250;
const litros = ml => (ml / 1000).toFixed(2).replace('.', ',');
const totalAgua = off => aguas.filter(a => a.off === off).reduce((s, a) => s + a.ml, 0);
const doDia = off => aguas.filter(a => a.off === off).sort((x, y) => y.seq - x.seq);
const rotuloMl = ml => ml >= 1000 && ml % 50 === 0 ? `${litros(ml)} L` : `${ml} ml`;
const limparCmd = bruto => bruto.replace(/^\s*(?:anota|>)\s+/i, '').replace(/^["“”']+|["“”']+$/g, '').trim();
const pctAgua = () => Math.round(totalAgua(estado.dia) / aguaMeta * 100);

function lerMl(bruto) {
  const t = bruto.trim();
  if (!t) return null;
  const m = t.toLowerCase().match(/^(\d+(?:[.,]\d{1,3})?)\s*(ml|mℓ|l|litros?)?\b\s*(.*)$/);
  if (!m) return { ml: COPO, nota: t };
  let n = parseFloat(m[1].replace(',', '.'));
  if (m[2] && m[2] !== 'ml' && m[2] !== 'mℓ') n *= 1000;
  else if (m[1].includes(',') || m[1].includes('.')) n *= 1000;
  return { ml: Math.max(1, Math.round(n)), nota: m[3].trim() };
}

const CONTAS = { normal: 'conta normal', vale: 'vale alimentação' };
const CATEGORIAS = { moradia: '#FF5B1C', transporte: '#4D9FFF', mercado: '#62D987', lazer: '#FFB020', saude: '#FF4D6D', educacao: '#B98CFF' };
const ROTULO_CAT = { moradia: 'moradia', transporte: 'transporte', mercado: 'mercado', lazer: 'lazer', saude: 'saúde', educacao: 'educação' };
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const FREQUENCIAS = [['mensal', 'mensal'], ['semanal', 'semanal'], ['anual', 'anual']];
const lancamentos = [], recorrentes = [];
const metas = { moradia: 250000, transporte: 60000, mercado: 140000, lazer: 50000 };
let seqLanc = 0, vistasDin = [], vistasMetas = [], vistasRec = [];

function novoLancamento(off, desc, centavos, cat, conta = 'normal', tipo = 'despesa') {
  const l = { id: `d${++seqLanc}`, off, seq: ++seqLanc, desc, centavos, cat, conta, tipo };
  l.titulo = desc;
  lancamentos.push(l);
}
{
  const hj = meiaNoite().getDate();
  const LANC_MES = [
    [1, 'aluguel', 180000, 'moradia'], [2, 'salário', 750000, null, 'normal', 'receita'], [3, 'combustível', 15000, 'transporte'],
    [5, 'compras da semana', 32040, 'mercado'], [6, 'cinema', 6000, 'lazer'], [8, 'feira', 25010, 'mercado'], [8, 'farmácia', 8000, 'saude'],
    [10, 'estacionamento', 3000, 'transporte'], [10, 'bar com amigos', 9550, 'lazer'], [12, 'curso online', 12000, 'educacao'], [12, 'supermercado', 41000, 'mercado'],
    [14, 'padaria', 18075, 'mercado'], [14, 'jogo', 25000, 'lazer'], [16, 'aplicativo de corrida', 9000, 'transporte'], [16, 'consulta', 30000, 'saude'],
    [16, 'condomínio', 45000, 'moradia'], [18, 'feira da manhã', 9535, 'mercado'],
  ];
  const LANC_VALE = [[2, 'recarga do vale', 60000, null, 'vale', 'receita'], [4, 'almoço', 4500, 'mercado', 'vale'], [11, 'almoço', 6200, 'mercado', 'vale'], [17, 'lanche', 3850, 'mercado', 'vale']];
  const LANC_ANTERIOR = [[0, 'aluguel', 180000, 'moradia'], [1, 'supermercado', 41000, 'mercado'], [2, 'salário', 750000, null, 'normal', 'receita'], [3, 'pedágio', 17500, 'transporte'], [4, 'show', 18000, 'lazer'], [5, 'livros', 7000, 'educacao']];
  for (const [dia, desc, c, cat, conta, tipo] of [...LANC_MES, ...LANC_VALE]) novoLancamento(-Math.max(0, hj - dia), desc, c, cat, conta, tipo);
  for (const [k, desc, c, cat, conta, tipo] of LANC_ANTERIOR) novoLancamento(-hj - k, desc, c, cat, conta, tipo);
  for (const [id, desc, centavos, freq, diaFreq, cat, conta, tipo] of [['r1', 'streaming de música', 2990, 'mensal', 10, 'lazer', 'normal'], ['r2', 'academia', 12000, 'mensal', 5, 'saude', 'normal'], ['r3', 'recarga do vale', 60000, 'mensal', 2, null, 'vale', 'receita']]) {
    recorrentes.push({ id, titulo: desc, centavos, freq, dia: diaFreq, cat, conta, tipo, ativa: true });
  }
}

const NUM = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const brl = c => `R$ ${NUM.format(Math.abs(c) / 100)}`;
const brlSinal = (c, tipo) => `${tipo === 'receita' ? '+' : '−'}${brl(c)}`;
const centavosDe = t => Math.round(parseFloat(String(t).replace(/\./g, '').replace(',', '.')) * 100);
const isoDe = off => { const d = diaDe(off); return `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`; };
const mesChave = off => { const d = new Date(meiaNoite().getTime() + off * 864e5); return d.getFullYear() * 12 + d.getMonth(); };
const chaveVista = () => mesChave(0) + estado.mes;
const doMes = () => lancamentos.filter(l => mesChave(l.off) === chaveVista());
const daConta = ls => ls.filter(l => l.conta === estado.conta);
const emMeta = t => String(t.id).startsWith('m:');

function derivDin() {
  vistasDin = daConta(doMes());
  vistasMetas = Object.keys(CATEGORIAS).map(c => ({ id: `m:${c}`, cat: c, titulo: ROTULO_CAT[c], limite: metas[c] ?? 0 }));
  vistasRec = [...recorrentes];
}

function totais(ls) {
  const entradas = ls.filter(l => l.tipo === 'receita').reduce((s, l) => s + l.centavos, 0);
  const saidas = ls.filter(l => l.tipo !== 'receita').reduce((s, l) => s + l.centavos, 0);
  const gasto = {};
  for (const l of ls) if (l.tipo !== 'receita' && l.cat) gasto[l.cat] = (gasto[l.cat] ?? 0) + l.centavos;
  const comMeta = Object.keys(metas);
  const pct = comMeta.length ? Math.round(comMeta.reduce((s, c) => s + (gasto[c] ?? 0), 0) / comMeta.reduce((s, c) => s + metas[c], 0) * 100) : 0;
  return { entradas, saidas, saldo: entradas - saidas, gasto, pct };
}

const estado = { modulo: 'inicio', sel: null, drawer: null, dia: 0, sub: 'mes', mes: 0, conta: 'normal' };
let ultimaSync = Date.now(), tudoFeito = false, novoId = 100, salvoTimer = 0, editando = null;

const porId = id => tarefas.find(t => t.id === id)
  ?? habitos.find(h => h.id === id)
  ?? aguas.find(a => a.id === id)
  ?? lancamentos.find(l => l.id === id)
  ?? recorrentes.find(r => r.id === id)
  ?? vistasMetas.find(m => m.id === id)
  ?? null;

const tipoDe = t => Array.isArray(t.checks) ? 'habito'
  : t.ml !== undefined ? 'agua'
  : emMeta(t) ? 'meta'
  : typeof t.freq === 'string' ? 'recorrente'
  : t.centavos !== undefined ? 'lancamento'
  : 'tarefa';

function linhasHoje() {
  const ts = conjunto(tarefas, 'hoje');
  const abertas = ts.filter(t => !t.feita);
  return {
    atrasadas: abertas.filter(t => t.atraso),
    comHora: abertas.filter(t => !t.atraso && t.hora).sort((a, b) => a.hora.localeCompare(b.hora)),
    fixadas: abertas.filter(t => !t.atraso && !t.hora),
    feitas: ts.filter(t => t.feita),
  };
}
const abertasHoje = () => { const L = linhasHoje(); return L.atrasadas.length + L.comHora.length + L.fixadas.length; };
const visiveis = () => { const L = linhasHoje(); return [...L.atrasadas, ...L.comHora, ...L.fixadas, ...L.feitas]; };

function proximoAberto(id) {
  const ts = visiveis(), i = ts.findIndex(t => t.id === id);
  if (i < 0) return null;
  return ts.slice(i + 1).find(t => !t.feita)?.id ?? ts.find(t => !t.feita && t.id !== id)?.id ?? null;
}

function registroVisivel(t) {
  if (tipoDe(t) === 'agua') return estado.modulo === 'agua' && doDia(estado.dia).includes(t);
  if (estado.modulo !== 'dinheiro') return false;
  if (estado.sub === 'metas') return vistasMetas.includes(t);
  if (estado.sub === 'recorrentes') return vistasRec.includes(t);
  return vistasDin.includes(t);
}

/* ---------- render ---------- */
function renderizar(op = {}) {
  renderColuna(op);
  renderCentro(op);
  renderDrawer();
  atualizarCabeca();
  atualizarTicker();
  atualizarStatus();
}

function renderColuna(op = {}) {
  const antes = op.flip ? A.fotografar('#colunaLista .linha') : null;
  const L = linhasHoje();
  $('#hojeNum').textContent = dois(abertasHoje());
  $('#hojeContas').textContent = `${L.atrasadas.length} atrasadas · ${L.feitas.length} concluídas`;
  const linha = (t, i) => `<li class="linha${t.feita ? ' is-feita' : ''}${t.id === estado.sel ? ' is-sel' : ''}" data-id="${t.id}"${op.entrada ? ' data-anim' : ''} style="--i:${i};--dy:6px" title="${esc(t.titulo)}">
    <button class="caixa" data-alternar="${t.id}" aria-label="${t.feita ? 'Reabrir' : 'Concluir'}"><svg viewBox="0 0 12 12"><path d="M2.5 6.5l2.5 2.5L9.5 3.5"/></svg></button>
    <span class="titulo-linha">${esc(t.titulo)}</span>
    <span class="fichas">${t.atraso ? `<span class="ficha atraso">${esc(t.atraso)}</span>` : ''}${t.hora ? `<span class="dim">${t.hora}</span>` : ''}${!t.atraso && !t.hora ? `<span class="dim">sem hora</span>` : ''}</span>
  </li>`;
  const secoes = [
    ['atrasadas', L.atrasadas],
    ['hoje', [...L.comHora, ...L.fixadas]],
    ['concluídas', L.feitas],
  ].filter(s => s[1].length);
  let i = 0;
  $('#colunaLista').innerHTML = secoes.map(([nome, ts]) => `<li class="col-rot">${nome} <b>${dois(ts.length)}</b></li>` + ts.map(t => linha(t, i++)).join('')).join('')
    || `<li class="col-rot">hoje</li><li class="linha-vazia"><span class="cursor-bloco"></span>nada por aqui</li>`;
  if (antes) A.flip(antes, '#colunaLista .linha');
}

function renderCentro(op = {}) {
  const inicio = estado.modulo === 'inicio';
  $('#grade').hidden = !inicio;
  $('#modulo').hidden = inicio;
  if (inicio) {
    $('#modulo').innerHTML = '';
    $('#grade').innerHTML = gradeHTML();
    return;
  }
  $('#grade').innerHTML = '';
  const antes = op.flip ? A.fotografar('#modulo .linha') : null;
  $('#modulo').innerHTML = moduloHTML(op);
  if (antes) A.flip(antes, '#modulo .linha');
  posicionarBarra();
}

function gradeHTML() {
  const hj = deHoje(), feitosH = hj.filter(v => v.feita).length;
  const pendentesH = hj.filter(v => !v.feita).slice(0, 5);
  const tot = totalAgua(0), copos = Math.max(1, Math.ceil(aguaMeta / COPO)), cheios = Math.min(copos, Math.floor(tot / COPO)), falta = aguaMeta - tot;
  const totD = totais(daConta(doMes()));
  const itemHabito = v => {
    const h = v.habito, s = serie(h, 0);
    return `<li class="linha habito" data-id="${v.id}" title="${esc(h.titulo)}">
      <button class="caixa" data-alternar="${v.id}" aria-label="Marcar"><svg viewBox="0 0 12 12"><path d="M2.5 6.5l2.5 2.5L9.5 3.5"/></svg></button>
      <span class="titulo-linha">${esc(h.titulo)}</span>
      <span class="fichas">${s ? `<span class="sdim">↑ ${dois(s)}</span>` : ''}<span class="ficha">${esc(rotuloFreq(h.freq))}</span></span>
    </li>`;
  };
  const itemMeta = c => {
    const g = totD.gasto[c] ?? 0, lim = metas[c];
    return `<li data-meta-abrir="m:${c}" title="${ROTULO_CAT[c]}">
      <span class="mm-nome">${ROTULO_CAT[c]}</span>
      <i class="mm-barra"><b class="${g > lim ? 'estourou' : ''}" style="width:${Math.min(100, Math.round(g / lim * 100))}%"></b></i>
      <span class="mm-valor">${brl(g)}</span>
    </li>`;
  };
  return `<section class="cartao" data-cartao="habitos">
    <button type="button" class="cartao-topo" data-abrir="habitos"><span class="cerq">##</span>hábitos<i class="linha-p"></i><span class="n">${dois(feitosH)}/${dois(hj.length)}</span><span class="seta">›</span></button>
    <div class="barra-grossa"><i style="width:${hj.length ? Math.round(feitosH / hj.length * 100) : 0}%"></i></div>
    <ul class="lista-cartao">${pendentesH.length ? pendentesH.map(itemHabito).join('') : `<li class="linha-vazia"><span class="cursor-bloco"></span>tudo feito hoje</li>`}</ul>
  </section>
  <section class="cartao" data-cartao="agua">
    <button type="button" class="cartao-topo" data-abrir="agua"><span class="cerq">##</span>água<i class="linha-p"></i><span class="n">${pctAgua()}%</span><span class="seta">›</span></button>
    <div class="agua-grande"><b class="numerao">${litros(tot)}</b><span class="unidade">L</span><span class="meta-rot">de ${litros(aguaMeta)} L</span></div>
    <div class="copos">${Array.from({ length: copos }, (_, i) => `<i class="copo${i < cheios ? ' cheio' : ''}" style="--nivel:${i === cheios ? Math.min(100, Math.round((tot - cheios * COPO) / COPO * 100)) : 0}%"></i>`).join('')}</div>
    <div class="acoes-agua"><button type="button" class="chip" data-ml="250">+250</button><button type="button" class="chip" data-ml="500">+500</button><span class="copo-texto${falta <= 0 ? ' batida' : ''}">${falta <= 0 ? 'meta batida' : `faltam ${falta.toLocaleString('pt-BR')} ml`}</span></div>
  </section>
  <section class="cartao" data-cartao="dinheiro">
    <button type="button" class="cartao-topo" data-abrir="dinheiro"><span class="cerq">##</span>dinheiro<i class="linha-p"></i><span class="n">metas ${totD.pct}%</span><span class="seta">›</span></button>
    <div class="din-grande"><span class="rot">saldo · ${MESES[new Date().getMonth()]}</span><b class="numerao${totD.saldo < 0 ? ' neg' : ''}">${totD.saldo < 0 ? '−' : ''}${brl(totD.saldo)}</b></div>
    <dl class="ent-sai"><div><dt>entradas</dt><dd class="receita">+${brl(totD.entradas)}</dd></div><div><dt>saídas</dt><dd class="perigo">−${brl(totD.saidas)}</dd></div></dl>
    <ul class="mini-metas">${Object.keys(metas).map(itemMeta).join('')}</ul>
  </section>
  <section class="cartao" data-cartao="semana">
    <div class="cartao-topo"><span class="cerq">##</span>semana<i class="linha-p"></i><span class="n">tarefas · hábitos · água</span></div>
    <div class="semana-cartao">${semanaCartaoHTML()}</div>
  </section>`;
}

function contagensDia(off) {
  const tarefasDia = tarefas.filter(t => {
    if (t.inbox) return false;
    return t.data ? Math.floor((t.data - meiaNoite()) / 864e5) === off : false;
  });
  const devidos = habitos.filter(h => !h.arquivado && cabe(h, off));
  return {
    tTotal: tarefasDia.length,
    tFeitas: tarefasDia.filter(t => t.feita).length,
    hTotal: devidos.length,
    hFeitos: devidos.filter(h => feito(h, off)).length,
    agua: totalAgua(off),
  };
}

function semanaCartaoHTML() {
  const hoje = meiaNoite(), segunda = -((hoje.getDay() + 6) % 7);
  return Array.from({ length: 7 }, (_, k) => {
    const off = segunda + k, d = diaDe(off), futuro = off > 0, c = contagensDia(off);
    return `<div class="dia-col${off === 0 ? ' is-hoje' : ''}${futuro ? ' futuro' : ''}">
      <span class="d">${DIAS_SEM[diaSemanaEm(off)]}</span>
      <b class="n">${dois(d.getDate())}</b>
      <span class="q"><b>T</b>${dois(c.tFeitas)}/${dois(c.tTotal)}</span>
      <span class="q"><b>H</b>${dois(c.hFeitos)}/${dois(c.hTotal)}</span>
      <span class="q"><b>Á</b>${litros(c.agua)} L</span>
    </div>`;
  }).join('');
}

function fichaTag(t, contexto) {
  const f = [];
  if (t.atraso) f.push(`<span class="ficha atraso">${esc(t.atraso)}</span>`);
  if (t.hora) f.push(`<span class="dim">${t.hora}</span>`);
  if (t.repete) f.push(`<span class="ficha" title="Repete ${t.repete}"><svg><use href="#i-repete"/></svg></span>`);
  if (t.quando) f.push(`<span class="ficha">${esc(t.quando)}</span>`);
  if (t.inbox) f.push(`<span class="ficha">inbox</span>`);
  else if (t.area) f.push(`<span class="ficha">${AREAS[t.area]}</span>`);
  if (t.projeto && contexto !== 'projeto') f.push(`<span class="ficha">metas</span>`);
  if (t.nota) f.push(`<span class="ficha" title="Tem nota"><svg><use href="#i-nota"/></svg></span>`);
  return f.join('');
}

function linhaTarefaHTML(t, i, op, inbox = false) {
  const tri = inbox ? `<span class="triar">${Object.keys(AREAS).map(a => `<button class="ficha tri-ar" data-mover="${t.id}" data-destino="${a}" title="Mover para ${NOMES[a]}">${AREAS[a]}</button>`).join('')}</span>` : '';
  return `<li class="linha${t.feita ? ' is-feita' : ''}" data-id="${t.id}"${op.entrada ? ' data-anim' : ''} style="--i:${i};--dy:6px">
    <button class="caixa" data-alternar="${t.id}" aria-label="${t.feita ? 'Reabrir' : 'Concluir'}"><svg viewBox="0 0 12 12"><path d="M2.5 6.5l2.5 2.5L9.5 3.5"/></svg></button>
    <span class="titulo-linha">${esc(t.titulo)}</span>
    <span class="fichas">${tri}${fichaTag(t)}</span>
  </li>`;
}

function linhaHabitoHTML(v, i, op, fora) {
  const h = v.habito, f = [];
  const s = serie(h, estado.dia);
  if (s) f.push(`<span class="ficha serie" title="Série de ${s}">↑ ${dois(s)}</span>`);
  f.push(`<span class="ficha">${esc(rotuloFreq(h.freq))}</span>`);
  if (h.area) f.push(`<span class="ficha">${AREAS[h.area]}</span>`);
  if (h.nota) f.push(`<span class="ficha" title="Tem nota"><svg><use href="#i-nota"/></svg></span>`);
  f.push(`<span class="semana-mini" title="Últimos 7 dias">${Array.from({ length: 7 }, (_, k) => { const o = estado.dia - 6 + k; return `<i class="${feito(h, o) ? 'on' : cabe(h, o) ? '' : 'fora'}"></i>`; }).join('')}</span>`);
  return `<li class="linha habito${v.feita ? ' is-feita' : ''}${fora ? ' fora-do-dia' : ''}" data-id="${h.id}"${op.entrada ? ' data-anim' : ''} style="--i:${i};--dy:6px">
    <button class="caixa" data-alternar="${h.id}" aria-label="${v.feita ? 'Desmarcar' : 'Marcar'}"><svg viewBox="0 0 12 12"><path d="M2.5 6.5l2.5 2.5L9.5 3.5"/></svg></button>
    <span class="titulo-linha">${esc(h.titulo)}</span>
    <span class="fichas">${f.join('')}</span>
  </li>`;
}

function linhaAguaHTML(a, i, op) {
  return `<li class="linha registro" data-id="${a.id}"${op.entrada ? ' data-anim' : ''} style="--i:${i};--dy:6px">
    <button class="caixa" tabindex="-1" aria-hidden="true"></button>
    <span class="titulo-linha">${esc(rotuloMl(a.ml))}</span>
    <span class="fichas"><span class="dim">${a.hora}</span>${a.nota ? `<span class="ficha" title="Tem nota"><svg><use href="#i-nota"/></svg></span>` : ''}</span>
  </li>`;
}

function linhaLancHTML(l, i, op) {
  const rec = l.tipo === 'receita';
  const cat = l.cat ? `<span class="ficha cat" style="--cor:${CATEGORIAS[l.cat]}"><i class="ponto-cat"></i>${ROTULO_CAT[l.cat]}</span>` : '';
  return `<li class="linha lancamento" data-id="${l.id}"${op.entrada ? ' data-anim' : ''} style="--i:${i};--dy:6px">
    <button class="caixa" tabindex="-1" aria-hidden="true"></button>
    <span class="sinal-valor${rec ? ' receita' : ''}">${rec ? '+' : '−'}</span>
    <span class="titulo-linha">${esc(l.titulo)}</span>
    <span class="fichas">${cat}${l.conta === 'vale' ? '<span class="ficha">vale</span>' : ''}<span class="valor${rec ? ' receita' : ''}">${brlSinal(l.centavos, l.tipo)}</span></span>
  </li>`;
}

function linhaMetaHTML(t, i, op) {
  const g = totais(daConta(doMes())).gasto[t.cat] ?? 0, lim = t.limite, pct = lim ? g / lim * 100 : 0;
  const texto = !lim ? 'sem meta' : g > lim ? `${brl(g)} de ${brl(lim)} · passou ${brl(g - lim)}` : `${brl(g)} de ${brl(lim)} · restam ${brl(lim - g)}`;
  return `<li class="linha meta${lim ? '' : ' sem-meta'}${lim && g > lim ? ' estourou' : ''}" data-id="${t.id}"${op.entrada ? ' data-anim' : ''} style="--i:${i};--dy:6px">
    <button class="caixa" tabindex="-1" aria-hidden="true"></button>
    <span class="titulo-linha">${esc(t.titulo)}</span>
    <span class="fichas">${lim ? `<i class="meta-barra"><b style="width:${Math.min(100, Math.round(pct))}%"></b></i>` : ''}<span class="meta-texto">${texto}</span></span>
  </li>`;
}

function linhaRecHTML(r, i, op) {
  const rec = r.tipo === 'receita';
  const cat = r.cat ? `<span class="ficha cat" style="--cor:${CATEGORIAS[r.cat]}"><i class="ponto-cat"></i>${ROTULO_CAT[r.cat]}</span>` : '';
  return `<li class="linha recorrente" data-id="${r.id}"${op.entrada ? ' data-anim' : ''} style="--i:${i};--dy:6px">
    <button class="caixa" tabindex="-1" aria-hidden="true"></button>
    <span class="sinal-valor${rec ? ' receita' : ''}">${rec ? '+' : '−'}</span>
    <span class="titulo-linha">${esc(r.titulo)}</span>
    <span class="fichas"><span class="ficha">${brl(r.centavos)}</span><span class="ficha">${r.freq} ${r.freq === 'semanal' ? DIAS_SEM[r.dia - 1] : `dia ${dois(r.dia)}`}</span><span class="ficha${r.ativa ? '' : ' inativa'}">${r.ativa ? 'ativa' : 'desativada'}</span>${r.conta === 'vale' ? '<span class="ficha">vale</span>' : ''}${cat}</span>
  </li>`;
}

function semanaModHTML(tipo) {
  const hoje = meiaNoite(), segunda = -((hoje.getDay() + 6) % 7);
  return Array.from({ length: 7 }, (_, k) => {
    const off = segunda + k, d = diaDe(off), futuro = off > 0;
    const q = tipo === 'agua'
      ? `${litros(totalAgua(off))}/${litros(aguaMeta)}`
      : (() => { const devido = habitos.filter(h => !h.arquivado && cabe(h, off)); return `${dois(devido.filter(h => feito(h, off)).length)}/${dois(devido.length)}`; })();
    return `<button type="button" class="semana-celula${off === 0 ? ' is-hoje' : ''}${off === estado.dia ? ' is-sel' : ''}${futuro ? ' futuro' : ''}" data-dia="${off}"${futuro ? ' disabled' : ''} aria-label="${DIAS_LONGOS[diaSemanaEm(off)]} ${dois(d.getDate())}/${dois(d.getMonth() + 1)}"><span class="d">${DIAS_SEM[diaSemanaEm(off)]}</span><span class="n">${dois(d.getDate())}</span><span class="q">${q}</span></button>`;
  }).join('');
}

function faixaAguaHTML() {
  const tot = totalAgua(estado.dia), n = Math.max(1, Math.ceil(aguaMeta / COPO)), cheios = Math.min(n, Math.floor(tot / COPO)), falta = aguaMeta - tot;
  return Array.from({ length: n }, (_, i) => `<i class="copo${i < cheios ? ' cheio' : ''}" style="--nivel:${i === cheios ? Math.min(100, Math.round((tot - cheios * COPO) / COPO * 100)) : 0}%"></i>`).join('')
    + `<span class="copo-texto${falta <= 0 ? ' batida' : ''}"><span>${litros(tot)} L · ${falta <= 0 ? 'meta batida' : `faltam ${falta.toLocaleString('pt-BR')} ml`}</span><span>·</span><button type="button" class="meta-btn" data-meta-agua title="Editar a meta">meta ${litros(aguaMeta)} L</button></span>`;
}

function grupoHTML(nome, tipo, linhas, i0, op) {
  return `<section class="grupo ${tipo}" data-grupo="${tipo || 'abertas'}">
    <h2 class="grupo-topo"${op.entrada ? ' data-anim' : ''} style="--i:${i0};--dy:4px"><span class="cerq">##</span>${nome}<i class="pontos-linha"></i><span class="n">${dois(linhas.length)}</span></h2>
    <ul class="lista">${linhas.join('')}</ul>
  </section>`;
}

function moduloTarefasHTML(op) {
  const abertas = tarefas.filter(t => !t.inbox && !t.feita);
  const grupos = [
    ['inbox', tarefas.filter(t => t.inbox && !t.feita), 'inbox', true],
    ['agendadas', abertas.filter(t => t.quando), '', false],
    ['sem data', abertas.filter(t => !t.quando && !t.hora && !t.atraso && !t.pin), '', false],
    ['concluídas', tarefas.filter(t => t.feita), 'feitas', false],
  ].filter(g => g[1].length);
  if (!grupos.length) return `<p class="lista-vazia"><span class="cursor-bloco"></span>nada por aqui · tudo em ordem</p>`;
  let i = 0;
  return grupos.map(([nome, ts, tipo, inbox]) => grupoHTML(nome, tipo, ts.map(t => linhaTarefaHTML(t, i++, op, inbox)), i++, op)).join('');
}

function moduloHabitosHTML(op) {
  const vivos = habitos.filter(h => !h.arquivado), dia = estado.dia;
  const grupos = [
    [dia === 0 ? 'de hoje' : DIAS_LONGOS[diaSemanaEm(dia)], vivos.filter(h => cabe(h, dia)), '', false],
    ['fora do dia', vivos.filter(h => !cabe(h, dia)), 'fora', true],
    ['arquivados', habitos.filter(h => h.arquivado), 'arquivados', true],
  ].filter(g => g[1].length);
  if (!grupos.length) return `<p class="lista-vazia"><span class="cursor-bloco"></span>nenhum hábito · escreva um na linha de comando</p>`;
  let i = 0;
  return `<div class="semana-mod">${semanaModHTML('habitos')}</div>`
    + grupos.map(([nome, hs, tipo, fora]) => grupoHTML(nome, tipo, hs.map(h => linhaHabitoHTML(vistaDe(h), i++, op, fora)), i++, op)).join('');
}

function moduloAguaHTML(op) {
  const itens = doDia(estado.dia);
  const atalhos = `<div class="atalhos-agua">${[250, 500, 750].map(ml => `<button type="button" class="chip" data-ml="${ml}">+ ${ml} ml</button>`).join('')}</div>`;
  const lista = itens.length
    ? grupoHTML(estado.dia === 0 ? 'de hoje' : DIAS_LONGOS[diaSemanaEm(estado.dia)], 'agua', itens.map((a, i) => linhaAguaHTML(a, i, op)), itens.length, op)
    : `<p class="lista-vazia"><span class="cursor-bloco"></span>nada registrado · use os atalhos ou a linha de comando</p>`;
  return `<div class="semana-mod">${semanaModHTML('agua')}</div>
    <div class="faixa-agua" id="faixaAgua">${faixaAguaHTML()}</div>
    ${atalhos}${lista}`;
}

const resumoCelula = (cls, rotulo, v, q) => `<div class="resumo-celula ${cls}"><span class="d">${rotulo}</span><span class="v">${v}</span><span class="q">${q}</span></div>`;

function moduloDinheiroHTML(op) {
  const hj = meiaNoite(), tot = totais(daConta(doMes()));
  const d = new Date(hj.getFullYear(), hj.getMonth() + estado.mes, 1);
  const rotulosSub = { mes: 'mês', metas: 'metas', recorrentes: 'recorrentes' };
  const abas = `<nav class="sub-abas" id="subAbas"><span class="sub-barra" id="subBarra"></span>${['mes', 'metas', 'recorrentes'].map(s => `<button type="button" class="sub-aba${estado.sub === s ? ' is-ativa' : ''}" data-sub="${s}">${rotulosSub[s]}</button>`).join('')}</nav>`;
  const barra = `<div class="barra-dinheiro">
    <div class="seletor-mes"><button type="button" data-mes="-1" aria-label="Mês anterior">‹</button><span>${MESES[d.getMonth()]} ${d.getFullYear()}</span><button type="button" data-mes="1" aria-label="Mês seguinte"${estado.mes >= 0 ? ' disabled' : ''}>›</button></div>
    <div class="chips-conta">${Object.entries(CONTAS).map(([c, nome]) => `<button type="button" class="chip${estado.conta === c ? ' is-on' : ''}" data-conta-banco="${c}">${nome}</button>`).join('')}</div>
  </div>`;
  const resumo = `<div class="resumo">${resumoCelula('saldo', 'saldo', tot.saldo < 0 ? `−${brl(tot.saldo)}` : brl(tot.saldo), 'entradas − saídas')}
    ${resumoCelula('', 'entradas', brl(tot.entradas), 'no mês')}
    ${resumoCelula('perigo', 'saídas', brl(tot.saidas), 'no mês')}
    ${resumoCelula(tot.pct > 100 ? 'perigo' : '', 'metas', `${tot.pct}%`, tot.pct > 100 ? 'acima do limite' : 'gasto das metas')}</div>`;
  let lista;
  if (estado.sub === 'metas') {
    lista = grupoHTML('metas do mês', 'metas', vistasMetas.map((x, i) => linhaMetaHTML(x, i, op)), 0, op);
  } else if (estado.sub === 'recorrentes') {
    lista = vistasRec.length
      ? grupoHTML('recorrentes', 'recorrentes', vistasRec.map((x, i) => linhaRecHTML(x, i, op)), 0, op)
      : `<p class="lista-vazia"><span class="cursor-bloco"></span>nenhuma recorrente nesta conta</p>`;
  } else {
    const porDia = new Map();
    for (const l of vistasDin) { if (!porDia.has(l.off)) porDia.set(l.off, []); porDia.get(l.off).push(l); }
    const dias = [...porDia.keys()].sort((a, b) => b - a);
    if (!dias.length) return abas + barra + resumo + `<p class="lista-vazia"><span class="cursor-bloco"></span>nenhum lançamento neste mês · use a linha de comando</p>`;
    let i = 0;
    lista = dias.map(off => {
      const dd = diaDe(off), ls = porDia.get(off).sort((a, b) => b.seq - a.seq);
      return grupoHTML(`${dois(dd.getDate())} · ${DIAS_SEM[dd.getDay()]}`, 'dia', ls.map(l => linhaLancHTML(l, i++, op)), i++, op);
    }).join('');
  }
  return abas + barra + resumo + lista;
}

function moduloHTML(op) {
  if (estado.modulo === 'tarefas') return moduloTarefasHTML(op);
  if (estado.modulo === 'habitos') return moduloHabitosHTML(op);
  if (estado.modulo === 'agua') return moduloAguaHTML(op);
  return moduloDinheiroHTML(op);
}

/* ---------- cabeça do centro, ticker e status ---------- */
const NOMES_MODULO = { inicio: 'início', tarefas: 'tarefas', habitos: 'hábitos', agua: 'água', dinheiro: 'dinheiro' };

function linhaDoModulo() {
  const hj = deHoje(), feitosH = hj.filter(v => v.feita).length;
  if (estado.modulo === 'inicio') {
    const L = linhasHoje(), tot = totalAgua(0);
    return `${A.saudacao()} · ${A.dataCurta()} · ${dois(L.atrasadas.length + L.comHora.length + L.fixadas.length)} tarefas · ${dois(hj.length - feitosH)} hábitos · ${litros(tot)} L`;
  }
  if (estado.modulo === 'tarefas') {
    return `todas as listas · ${dois(tarefas.filter(t => t.inbox && !t.feita).length)} na inbox · ${dois(tarefas.filter(t => !t.inbox && !t.feita && t.quando).length)} agendadas`;
  }
  if (estado.modulo === 'habitos') {
    return `${estado.dia === 0 ? 'hoje' : DIAS_LONGOS[diaSemanaEm(estado.dia)]} · ${dois(hj.length)} no dia · ${dois(feitosH)} feitos`;
  }
  if (estado.modulo === 'agua') {
    return `${estado.dia === 0 ? 'hoje' : DIAS_LONGOS[diaSemanaEm(estado.dia)]} · ${litros(totalAgua(estado.dia))} L de ${litros(aguaMeta)} L · ${pctAgua()}%`;
  }
  const hj2 = meiaNoite(), d = new Date(hj2.getFullYear(), hj2.getMonth() + estado.mes, 1);
  return `${MESES[d.getMonth()]} · ${CONTAS[estado.conta]} · metas ${totais(daConta(doMes())).pct}%`;
}

function atualizarCabeca() {
  const el = $('#tituloTexto');
  const alvo = tudoFeito && estado.modulo === 'inicio' ? 'tudo feito.' : NOMES_MODULO[estado.modulo];
  if (el.textContent !== alvo || el.dataset.txt !== alvo) embaralhar(el, alvo, 420);
  const so = $('#sobrelinha'), linha = tudoFeito && estado.modulo === 'inicio' ? 'nenhuma tarefa aberta · dia livre' : linhaDoModulo();
  if (so.dataset.txt !== linha) digitar(so, linha, 8);
}

function atualizarTicker() {
  const L = linhasHoje(), hj = deHoje();
  const itens = [
    ...L.comHora.filter(t => !t.feita).map(t => `${t.hora} ${t.titulo}`),
    ...L.fixadas.filter(t => !t.feita).map(t => t.titulo),
    ...L.atrasadas.map(t => `${t.titulo} · ${t.atraso}`),
    ...hj.filter(v => !v.feita).map(v => v.titulo),
  ].slice(0, 7);
  const lote = `<div class="lote"><b>▸</b><span class="rotulo-ticker">${itens.length ? 'próximas' : 'tudo feito'}</span>${itens.length ? itens.map(x => `<b>▸</b><span>${esc(x)}</span>`).join('') : '<span>nada pendente · dia livre</span>'}</div>`;
  $('#fita').innerHTML = lote + lote;
}

function atualizarStatus() {
  const L = linhasHoje(), hj = deHoje();
  const total = L.atrasadas.length + L.comHora.length + L.fixadas.length + hj.length;
  const feitas = L.feitas.length + hj.filter(v => v.feita).length;
  const n = Math.min(Math.max(total, 1), 12);
  $('#segmentos').innerHTML = Array.from({ length: n }, (_, i) => `<i class="${total && i < Math.round(feitas / total * n) ? 'on' : ''}"></i>`).join('');
  $('#andamento').textContent = `${feitas}/${total}`;
}

function tique() {
  const d = new Date();
  $('#relogio').textContent = hhmmss(d);
  $('#syncTexto').textContent = `sync ok · há ${dois(Math.min(99, Math.floor((Date.now() - ultimaSync) / 1000)))}s`;
}

/* ---------- drawer com a ficha de edição ---------- */
function abrirDrawer(id) {
  estado.drawer = id;
  renderDrawer();
}

function fecharDrawer() {
  if (!estado.drawer) return;
  estado.drawer = null;
  $('#drawer').classList.remove('aberto');
}

function flashSalvo() {
  const el = $('#salvoDrawer');
  clearTimeout(salvoTimer);
  el.hidden = true;
  void el.offsetWidth;
  el.hidden = false;
  salvoTimer = setTimeout(() => { el.hidden = true; }, 1400);
}

function guardar(pulso) {
  ultimaSync = Date.now();
  flashSalvo();
  renderizar({ flip: true });
  if (pulso && !REDUZ) $(pulso)?.animate([{ transform: 'scale(.94)', opacity: .6 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: CURVA });
}

const editandoAgora = () => editando !== null && $('#drawerCorpo').contains(document.activeElement);

function renderDrawer() {
  const id = estado.drawer;
  if (!id) return;
  if (editandoAgora()) return;
  const t = porId(id);
  if (!t) { estado.drawer = null; $('#drawer').classList.remove('aberto'); return; }
  $('#drawerCorpo').innerHTML = fichaHTML(t);
  $('#drawerId').textContent = t.id;
  $('#drawer').classList.add('aberto');
}

const notaRica = texto => esc(texto).replace(/(https?:\/\/[^\s<]+|#[\p{L}\d_-]+)/gu, trecho => trecho[0] === '#' ? `<span class="tag">${trecho}</span>` : `<a href="${trecho}" target="_blank" rel="noopener">${trecho}</a>`);

function cabecaFicha(olho) {
  return `<p class="foco-olho">${esc(olho.filter(Boolean).join(' · '))}</p><i class="foco-linha"></i>`;
}

const chip = (atributos, texto, ativa) => `<button type="button" class="chip${ativa ? ' is-on' : ''}" ${atributos}>${texto}</button>`;

function chipsData(t) {
  const d = t.data;
  const em = n => !!d && diaNum(d) === diaNum(noDia(n));
  return chip(`data-quando="${t.id}" data-dias="0"`, 'hoje', em(0))
    + chip(`data-quando="${t.id}" data-dias="1"`, 'amanhã', em(1))
    + chip(`data-quando="${t.id}" data-dias="7"`, '+7 dias', em(7))
    + chip(`data-quando="${t.id}" data-dias=""`, 'sem data', !d)
    + (temHora(d) ? chip(`data-quando="${t.id}" data-dias="semhora"`, 'sem hora', false) : '');
}

function chipsOnde(t) {
  return Object.keys(AREAS).map(a => chip(`data-onde="${t.id}" data-destino="${a}"`, AREAS[a], !t.inbox && !t.projeto && t.area === a)).join('')
    + chip(`data-onde="${t.id}" data-destino="projeto"`, PROJETO, !!t.projeto)
    + chip(`data-onde="${t.id}" data-destino="inbox"`, 'inbox', !!t.inbox);
}

const chipsRepete = t => REPETICOES.map(([valor, rotulo]) => chip(`data-repete="${t.id}" data-valor="${valor}"`, rotulo, (t.repete ?? '') === valor)).join('');

function acoesHTML(t) {
  return t.feita
    ? `<button class="btn" data-reabrir="${t.id}"><svg><use href="#i-voltar"/></svg>reabrir</button>`
    : `<button class="btn principal" data-concluir="${t.id}"><svg><use href="#i-check"/></svg>concluir</button><button class="btn" data-adiar="${t.id}">adiar → amanhã</button>`;
}

function fichaTarefaHTML(t) {
  return `${cabecaFicha([t.feita && 'concluída', t.area && !t.inbox && NOMES[t.area], t.inbox && 'inbox', rotuloVencimento(t), t.repete && `repete ${t.repete}`, t.projeto && PROJETO])}
    <h2 class="foco-titulo" data-renomear="${t.id}" title="Clique para renomear">${esc(t.titulo)}</h2>
    <div class="ficha-foco">
      <h3 class="secao-painel"><span class="cerq">##</span>nota<i class="pontos-linha"></i><kbd class="dica">e</kbd></h3>
      <div class="nota-caixa${t.nota ? '' : ' vazia'}" data-nota="${t.id}">${t.nota ? notaRica(t.nota) : '+ adicionar nota'}</div>
      <div class="campo-linha">
        <span class="campo-nome">quando<kbd class="dica">d</kbd></span>
        <div class="chips">${chipsData(t)}</div>
        <label class="quando-campo"><span class="prefixo">&gt;</span><input id="quandoEntrada" type="text" spellcheck="false" autocomplete="off" placeholder="${t.data ? '' : 'ex.: sexta 15h'}" aria-label="Quando"><span class="leitura" id="quandoLeitura">${esc(rotuloVencimento(t))}</span></label>
      </div>
      <div class="campo-linha"><span class="campo-nome">onde</span><div class="chips">${chipsOnde(t)}</div></div>
      <div class="campo-linha"><span class="campo-nome">repete</span><div class="chips">${chipsRepete(t)}</div></div>
      <div class="campo-linha"><span class="campo-nome">hoje</span><div class="chips">${chip(`data-fixar="${t.id}"`, 'fixar no hoje', !!t.fixada)}</div></div>
    </div>
    <div class="foco-acoes">${acoesHTML(t)}</div>
    <div class="ficha-pe"><span>${CRIADAS[t.id] ? `criada ${CRIADAS[t.id]}` : ''}</span><span><button data-duplicar="${t.id}">duplicar</button><button class="excluir" data-excluir="${t.id}">excluir</button></span></div>`;
}

const chipH = (atributos, texto, ativa) => `<button type="button" class="chip${ativa ? ' is-on' : ''}" ${atributos}>${texto}</button>`;

function acoesHabitoHTML(v) {
  return v.feita
    ? `<button class="btn" data-reabrir="${v.id}"><svg><use href="#i-voltar"/></svg>desmarcar</button>`
    : `<button class="btn principal" data-concluir="${v.id}"><svg><use href="#i-check"/></svg>feito</button>`;
}

function fichaHabitoHTML(h) {
  const f = h.freq;
  const dias = [1, 2, 3, 4, 5, 6, 0].map(d => chipH(`data-hfreq="${h.id}" data-tipo="semanal" data-dia="${d}"`, DIAS_SEM[d], f.tipo === 'semanal' && f.dias.includes(d))).join('');
  const onde = Object.keys(AREAS).map(a => chipH(`data-harea="${h.id}" data-destino="${a}"`, AREAS[a], h.area === a)).join('')
    + chipH(`data-harea="${h.id}" data-destino=""`, 'sem área', !h.area);
  const s = serie(h, estado.dia);
  return `${cabecaFicha([h.area && NOMES[h.area], rotuloFreq(h.freq), s && `série ${s}`, h.arquivado && 'arquivado'])}
    <h2 class="foco-titulo" data-renomear="${h.id}" title="Clique para renomear">${esc(h.titulo)}</h2>
    <div class="ficha-foco">
      <h3 class="secao-painel"><span class="cerq">##</span>nota<i class="pontos-linha"></i><kbd class="dica">e</kbd></h3>
      <div class="nota-caixa${h.nota ? '' : ' vazia'}" data-nota="${h.id}">${h.nota ? esc(h.nota) : '+ adicionar nota'}</div>
      <div class="campo-linha">
        <span class="campo-nome">repete<kbd class="dica">d</kbd></span>
        <div class="chips">${chipH(`data-hfreq="${h.id}" data-tipo="diaria"`, 'diária', f.tipo === 'diaria')}</div>
        <div class="chips dias">${dias}</div>
        <label class="chip intervalo${f.tipo === 'intervalo' ? ' is-on' : ''}" title="A cada quantos dias">a cada <input type="number" min="2" max="999" inputmode="numeric" value="${f.tipo === 'intervalo' ? f.n : ''}" placeholder="N" data-hintervalo="${h.id}" aria-label="A cada quantos dias"> dias</label>
      </div>
      <div class="campo-linha"><span class="campo-nome">onde</span><div class="chips">${onde}</div></div>
    </div>
    <div class="foco-acoes">${acoesHabitoHTML(vistaDe(h))}</div>
    <div class="ficha-pe"><span>criada ${h.criada}${h.arquivado ? ' · arquivado' : ''}</span><span><button data-harquivar="${h.id}">${h.arquivado ? 'reabrir hábito' : 'arquivar'}</button><button class="excluir" data-excluir-h="${h.id}">excluir</button></span></div>`;
}

const campoAtalho = (t, id, rotulo, tecla, entrada, leitura, extra = '') => `<div class="campo-linha"><span class="campo-nome">${rotulo}${tecla ? `<kbd class="dica">${tecla}</kbd>` : ''}</span><label class="quando-campo campo-solo"><span class="prefixo">&gt;</span><input ${extra} id="${id}" data-atalho="${t?.id}" value="${esc(entrada)}" aria-label="${rotulo}">${leitura ? `<span class="leitura">${esc(leitura)}</span>` : ''}</label></div>`;

function fichaAguaHTML(t) {
  return `${cabecaFicha([t.hora, DIAS_LONGOS[diaSemanaEm(t.off)], t.ml >= 1000 ? `${litros(t.ml)} L` : ''])}
    <h2 class="foco-titulo" data-renomear="${t.id}" title="Clique para editar a quantidade">${esc(rotuloMl(t.ml))}</h2>
    <div class="ficha-foco">
      <h3 class="secao-painel"><span class="cerq">##</span>nota<i class="pontos-linha"></i><kbd class="dica">e</kbd></h3>
      <div class="nota-caixa${t.nota ? '' : ' vazia'}" data-nota="${t.id}">${t.nota ? esc(t.nota) : '+ adicionar nota'}</div>
      ${campoAtalho(t, 'horaEntrada', 'hora', 'd', t.hora, DIAS_LONGOS[diaSemanaEm(t.off)], 'maxlength="5"')}
    </div>
    <div class="ficha-pe"><span>registro · ${DIAS_LONGOS[diaSemanaEm(t.off)]}</span><span><button class="excluir" data-excluir-r="${t.id}">excluir</button></span></div>`;
}

function fichaLancHTML(t) {
  return `${cabecaFicha([t.tipo, t.cat && ROTULO_CAT[t.cat], CONTAS[t.conta], `${dois(diaDe(t.off).getDate())} · ${DIAS_SEM[diaDe(t.off).getDay()]}`])}
    <h2 class="foco-titulo" data-renomear="${t.id}" title="Clique para renomear">${esc(t.titulo)}</h2>
    <div class="ficha-foco">
      ${campoAtalho(t, 'valorEntrada', 'valor', 'd', `${t.tipo === 'receita' ? '+' : ''}${NUM.format(t.centavos / 100)}`, brlSinal(t.centavos, t.tipo), 'inputmode="decimal"')}
      <div class="campo-linha"><span class="campo-nome">tipo</span><div class="chips">${chip(`data-tipo="${t.id}" data-valor="despesa"`, 'despesa', t.tipo !== 'receita')}${chip(`data-tipo="${t.id}" data-valor="receita"`, 'receita', t.tipo === 'receita')}</div></div>
      <div class="campo-linha"><span class="campo-nome">categoria</span><div class="chips">${Object.keys(CATEGORIAS).map(c => chip(`data-cat="${t.id}" data-valor="${c}"`, ROTULO_CAT[c], t.cat === c)).join('')}${chip(`data-cat="${t.id}" data-valor=""`, 'sem categoria', !t.cat)}</div></div>
      <div class="campo-linha"><span class="campo-nome">conta</span><div class="chips">${Object.entries(CONTAS).map(([c, nome]) => chip(`data-banco="${t.id}" data-valor="${c}"`, nome, t.conta === c)).join('')}</div></div>
      ${campoAtalho(t, 'dataEntrada', 'data', '', isoDe(t.off), `${DIAS_LONGOS[diaDe(t.off).getDay()]} · ${MESES[diaDe(t.off).getMonth()]}`, 'placeholder="AAAA-MM-DD"')}
    </div>
    <div class="ficha-pe"><span>lançamento · ${CONTAS[t.conta]}</span><span><button class="excluir" data-excluir-r="${t.id}">excluir</button></span></div>`;
}

function fichaMetaHTML(t) {
  const g = totais(daConta(doMes())).gasto[t.cat] ?? 0;
  return `${cabecaFicha(['meta', t.limite ? brl(t.limite) : 'sem limite'])}
    <h2 class="foco-titulo">${esc(t.titulo)}</h2>
    <div class="ficha-foco">
      <h3 class="secao-painel"><span class="cerq">##</span>limite mensal<i class="pontos-linha"></i><kbd class="dica">d</kbd></h3>
      ${campoAtalho(t, 'limiteEntrada', 'valor', 'd', t.limite ? NUM.format(t.limite / 100) : '', t.limite ? `${brl(g)} gasto` : 'sem meta', 'inputmode="decimal"')}
    </div>
    <div class="foco-acoes">${t.limite ? `<button class="btn" data-meta-limite="${t.id}" data-valor="0">remover meta</button>` : `<button class="btn principal" data-meta-limite="${t.id}" data-valor="novo">criar meta</button>`}</div>
    <div class="ficha-pe"><span>meta · ${MESES[diaDe(0).getMonth()]}</span><span></span></div>`;
}

function fichaRecHTML(t) {
  return `${cabecaFicha(['recorrente', t.freq, t.ativa ? 'ativa' : 'desativada'])}
    <h2 class="foco-titulo" data-renomear="${t.id}" title="Clique para renomear">${esc(t.titulo)}</h2>
    <div class="ficha-foco">
      ${campoAtalho(t, 'valorEntrada', 'valor', 'd', NUM.format(t.centavos / 100), brlSinal(t.centavos, t.tipo), 'inputmode="decimal"')}
      <div class="campo-linha"><span class="campo-nome">frequência</span><div class="chips">${FREQUENCIAS.map(([v, r]) => chip(`data-freq="${t.id}" data-valor="${v}"`, r, t.freq === v)).join('')}</div></div>
      <div class="campo-linha"><span class="campo-nome">dia</span><label class="quando-campo campo-solo"><span class="prefixo">&gt;</span><input id="diaEntrada" data-atalho="${t.id}" type="number" min="1" max="${t.freq === 'semanal' ? 7 : t.freq === 'anual' ? 366 : 31}" value="${t.dia}" aria-label="Dia"><span class="leitura">${t.freq === 'semanal' ? DIAS_SEM[t.dia - 1] : `todo dia ${dois(t.dia)}`}</span></label></div>
      <div class="campo-linha"><span class="campo-nome">ativa</span><div class="chips">${chip(`data-ativa="${t.id}" data-valor="1"`, 'ativa', t.ativa)}${chip(`data-ativa="${t.id}" data-valor="0"`, 'desativada', !t.ativa)}</div></div>
    </div>
    <div class="ficha-pe"><span>recorrente · ${CONTAS[t.conta]}</span><span><button class="excluir" data-excluir-r="${t.id}">excluir</button></span></div>`;
}

function fichaHTML(t) {
  const tipo = tipoDe(t);
  if (tipo === 'habito') return fichaHabitoHTML(t);
  if (tipo === 'agua') return fichaAguaHTML(t);
  if (tipo === 'meta') return fichaMetaHTML(t);
  if (tipo === 'recorrente') return fichaRecHTML(t);
  if (tipo === 'lancamento') return fichaLancHTML(t);
  return fichaTarefaHTML(t);
}

/* ---------- editores de texto ---------- */
const crescer = (campo, minimo) => { campo.style.height = 'auto'; campo.style.height = Math.max(minimo, campo.scrollHeight) + 'px'; };

function abrirEditor(campo, texto, aoFechar, multiline) {
  campo.value = texto;
  editando = campo;
  campo.focus();
  campo.setSelectionRange(campo.value.length, campo.value.length);
  let fechado = false;
  const fechar = (aplicar, porBlur) => {
    if (fechado) return;
    fechado = true;
    editando = null;
    if (aplicar) aoFechar(campo.value.trim());
    if (porBlur) setTimeout(() => renderDrawer(), 0);
    else { campo.blur(); renderDrawer(); }
  };
  campo.addEventListener('input', () => crescer(campo, 0));
  campo.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.key === 'Escape') { e.preventDefault(); fechar(false, false); }
    else if (e.key === 'Enter' && (!multiline || e.metaKey || e.ctrlKey)) { e.preventDefault(); fechar(true, false); }
  });
  campo.addEventListener('blur', () => fechar(true, true));
  crescer(campo, 0);
}

function renomear(t) {
  const alvo = $('#drawerCorpo .foco-titulo[data-renomear]');
  if (!alvo) return;
  const campo = document.createElement('textarea');
  campo.className = 'foco-titulo-input';
  campo.rows = 1;
  campo.setAttribute('aria-label', 'Título');
  alvo.replaceWith(campo);
  abrirEditor(campo, t.titulo, valor => {
    if (valor === '' || valor === t.titulo) return;
    const antes = t.titulo;
    t.titulo = valor;
    aplicarMudanca(t, { titulo: antes }, 'título alterado', true);
  }, false);
}

function editarNota(t) {
  const caixa = $('#drawerCorpo .nota-caixa');
  if (!caixa) return;
  caixa.classList.remove('vazia');
  caixa.classList.add('editando');
  const campo = document.createElement('textarea');
  campo.placeholder = 'escreva a nota';
  campo.setAttribute('aria-label', 'Nota');
  caixa.replaceChildren(campo);
  abrirEditor(campo, t.nota ?? '', valor => {
    if (valor === (t.nota ?? '').trim()) return;
    const antes = t.nota;
    if (valor) t.nota = valor; else delete t.nota;
    aplicarMudanca(t, { nota: antes }, 'nota', true);
  }, true);
}

function renomearHabito(h) {
  const alvo = $('#drawerCorpo .foco-titulo[data-renomear]');
  if (!alvo) return;
  const campo = document.createElement('textarea');
  campo.className = 'foco-titulo-input';
  campo.rows = 1;
  campo.setAttribute('aria-label', 'Título do hábito');
  alvo.replaceWith(campo);
  abrirEditor(campo, h.titulo, valor => {
    if (valor === '' || valor === h.titulo) return;
    const antes = h.titulo;
    h.titulo = valor;
    aplicarHabito(h, { titulo: antes }, 'título alterado', true);
  }, false);
}

function editarNotaHabito(h) {
  const caixa = $('#drawerCorpo .nota-caixa');
  if (!caixa) return;
  caixa.classList.remove('vazia');
  caixa.classList.add('editando');
  const campo = document.createElement('textarea');
  campo.placeholder = 'escreva a nota';
  campo.setAttribute('aria-label', 'Nota do hábito');
  caixa.replaceChildren(campo);
  abrirEditor(campo, h.nota ?? '', valor => {
    if (valor === (h.nota ?? '')) return;
    const antes = h.nota;
    h.nota = valor;
    aplicarHabito(h, { nota: antes }, 'nota', true);
  }, true);
}

function renomearRegistro(t) {
  const alvo = $('#drawerCorpo .foco-titulo[data-renomear]');
  if (!alvo) return;
  const campo = document.createElement('textarea');
  campo.className = 'foco-titulo-input';
  campo.rows = 1;
  campo.setAttribute('aria-label', tipoDe(t) === 'agua' ? 'Quantidade' : 'Descrição');
  alvo.replaceWith(campo);
  if (tipoDe(t) === 'agua') {
    abrirEditor(campo, rotuloMl(t.ml), valor => {
      const r = lerMl(valor);
      if (!r || r.ml === t.ml) return;
      const antes = t.ml;
      t.ml = r.ml;
      aplicarRegistro(t, { ml: antes }, rotuloMl(t.ml));
    }, false);
    return;
  }
  abrirEditor(campo, t.titulo, valor => {
    if (valor === '' || valor === t.titulo) return;
    const antes = t.titulo;
    t.titulo = valor;
    t.desc = valor;
    aplicarRegistro(t, { titulo: antes, desc: antes }, 'descrição alterada', true);
  }, false);
}

function editarNotaRegistro(t) {
  const caixa = $('#drawerCorpo .nota-caixa');
  if (!caixa || tipoDe(t) !== 'agua') return;
  caixa.classList.remove('vazia');
  caixa.classList.add('editando');
  const campo = document.createElement('textarea');
  campo.placeholder = 'escreva a nota';
  campo.setAttribute('aria-label', 'Nota do registro');
  caixa.replaceChildren(campo);
  abrirEditor(campo, t.nota ?? '', valor => {
    if (valor === (t.nota ?? '')) return;
    const antes = t.nota;
    t.nota = valor;
    aplicarRegistro(t, { nota: antes }, 'nota', true);
  }, true);
}

/* ---------- quando, onde, repete ---------- */
function lerQuando(texto) {
  const limpo = texto.trim();
  if (!limpo) return null;
  const m = limpo.match(/^(?:às\s+)?(\d{1,2})(?::(\d{2})|h(\d{2})?)?$/i);
  if (m) {
    const h = +m[1], min = +(m[2] ?? m[3] ?? 0);
    return h > 23 || min > 59 ? false : { data: noDia(0, [h, min]), comHora: true };
  }
  const r = analisar(limpo);
  return r.data && r.inicio === 0 ? r : false;
}

function mudarData(t, data) {
  const antes = { data: t.data, fixada: t.fixada };
  t.data = data;
  if (data) t.fixada = false;
  sincronizar(t);
  aplicarMudanca(t, antes, data ? rotuloVencimento(t) : 'sem data');
}

function mudarOnde(t, destino) {
  const antes = { area: t.area, projeto: t.projeto, inbox: t.inbox };
  if (destino === 'inbox') { t.inbox = true; delete t.area; delete t.projeto; }
  else if (destino === 'projeto') { t.projeto = true; t.area = AREA_DO_PROJETO; t.inbox = false; }
  else { t.area = destino; delete t.projeto; t.inbox = false; }
  aplicarMudanca(t, antes, `movida para ${destino === 'projeto' ? PROJETO : destino === 'inbox' ? 'inbox' : NOMES[destino]}`, true);
}

function mudarRepete(t, valor) {
  t.repete = valor || null;
  guardar(`.chip[data-repete][data-valor="${valor}"]`);
}

function alternarFixar(t) {
  const antes = { data: t.data, fixada: t.fixada };
  t.fixada = !t.fixada;
  sincronizar(t);
  aplicarMudanca(t, antes, t.fixada ? 'fixada no hoje' : 'saiu do hoje');
}

function aplicarMudanca(t, antes, rotulo, comAviso = false) {
  const ficou = visiveis().includes(t);
  if (!ficou && estado.sel === t.id) estado.sel = proximoAberto(t.id) ?? estado.sel;
  ultimaSync = Date.now();
  renderizar({ flip: true });
  if (ficou && !comAviso) { flashSalvo(); return; }
  captura.aviso('→', rotulo, () => {
    Object.assign(t, antes);
    sincronizar(t);
    estado.sel = t.id;
    ultimaSync = Date.now();
    renderizar({ flip: true });
  });
}

function duplicar(id) {
  const t = porId(id);
  if (!t || tipoDe(t) !== 'tarefa') return;
  const copia = structuredClone(t);
  copia.id = `d${++novoId}`;
  copia.feita = false;
  tarefas.splice(tarefas.indexOf(t) + 1, 0, copia);
  ultimaSync = Date.now();
  renderizar({ flip: true });
  $(`.linha[data-id="${copia.id}"]`)?.classList.add('nova');
  captura.aviso('+', 'tarefa duplicada', () => {
    tarefas.splice(tarefas.indexOf(copia), 1);
    ultimaSync = Date.now();
    renderizar({ flip: true });
  });
}

function excluir(id) {
  const t = porId(id);
  if (!t || tipoDe(t) !== 'tarefa') return;
  const posicao = tarefas.indexOf(t);
  tarefas.splice(posicao, 1);
  if (estado.sel === id) estado.sel = proximoAberto(id);
  if (estado.drawer === id) fecharDrawer();
  ultimaSync = Date.now();
  renderizar({ flip: true });
  captura.aviso('×', 'tarefa excluída', () => {
    tarefas.splice(Math.min(posicao, tarefas.length), 0, t);
    estado.sel = id;
    ultimaSync = Date.now();
    renderizar({ flip: true });
  });
}

/* ---------- ações da lista ---------- */
function alternar(id) {
  const t = porId(id);
  if (!t || tipoDe(t) !== 'tarefa') return;
  const li = $(`.linha[data-id="${id}"]`);
  if (!li || li.dataset.ocupado) return;
  if (t.feita) { reabrir(id); return; }
  li.dataset.ocupado = '1';
  li.classList.add('fazendo');
  const r = $('.caixa', li).getBoundingClientRect();
  pixel.estourar(r.left + 8, r.top + 8);
  const desfazer = () => { t.feita = false; estado.sel = id; tudoFeito = false; ultimaSync = Date.now(); renderizar({ flip: true }); };
  setTimeout(() => {
    li.classList.remove('fazendo');
    li.classList.add('is-feita', 'glitch');
    embaralhar($('.titulo-linha', li), t.titulo, 260, true);
    setTimeout(() => li.classList.remove('glitch'), 320);
  }, REDUZ ? 0 : 140);
  setTimeout(() => {
    delete li.dataset.ocupado;
    t.feita = true;
    ultimaSync = Date.now();
    if (estado.sel === id) estado.sel = proximoAberto(id);
    renderizar({ flip: true });
    captura.aviso('✓', 'tarefa concluída', desfazer);
    if (abertasHoje() === 0) zerarDia();
  }, REDUZ ? 0 : 540);
}

function reabrir(id) {
  const t = porId(id);
  if (!t || tipoDe(t) !== 'tarefa') return;
  t.feita = false;
  estado.sel = id;
  tudoFeito = false;
  ultimaSync = Date.now();
  renderizar({ flip: true });
}

function zerarDia() {
  tudoFeito = true;
  atualizarCabeca();
  atualizarTicker();
  atualizarStatus();
  pixel.chuva();
}

function selecionar(id) {
  estado.sel = id;
  $$('#colunaLista .linha.is-sel').forEach(l => l.classList.remove('is-sel'));
  $(`#colunaLista .linha[data-id="${id}"]`)?.classList.add('is-sel');
}

function navegar(dir) {
  const ts = visiveis();
  if (!ts.length) return;
  const i = ts.findIndex(t => t.id === estado.sel);
  const prox = ts[Math.max(0, Math.min(ts.length - 1, i + dir))] ?? ts[0];
  selecionar(prox.id);
  if (estado.drawer && estado.drawer !== prox.id) { estado.drawer = prox.id; renderDrawer(); }
}

/* ---------- hábitos: marcar, freq, excluir ---------- */
function marcar(h, dia, sim) {
  h.checks = h.checks.filter(c => c !== dia);
  if (sim) h.checks.push(dia);
  ultimaSync = Date.now();
}

function alternarHabito(id) {
  const h = habitos.find(x => x.id === id);
  if (!h || !cabe(h, estado.dia)) return;
  const li = $(`.linha[data-id="${id}"]`);
  if (li && li.dataset.ocupado) return;
  const dia = estado.dia;
  const desfazer = () => { marcar(h, dia, !feito(h, dia)); renderizar({ flip: true }); };
  if (feito(h, dia)) { marcar(h, dia, false); renderizar({ flip: true }); captura.aviso('←', 'dia desmarcado', desfazer); return; }
  if (li) {
    li.dataset.ocupado = '1';
    li.classList.add('fazendo');
    const r = $('.caixa', li).getBoundingClientRect();
    pixel.estourar(r.left + 8, r.top + 8);
    setTimeout(() => {
      li.classList.remove('fazendo');
      li.classList.add('is-feita', 'glitch');
      embaralhar($('.titulo-linha', li), h.titulo, 260, true);
      setTimeout(() => li.classList.remove('glitch'), 320);
    }, REDUZ ? 0 : 140);
  }
  setTimeout(() => {
    if (li) delete li.dataset.ocupado;
    marcar(h, dia, true);
    renderizar({ flip: true });
    captura.aviso('✓', `feito · série de ${serie(h, dia)}`, desfazer);
    if (dia === 0 && deHoje().length && deHoje().every(x => x.feita)) zerarDia();
  }, REDUZ ? 0 : 540);
}

const copiaFreq = f => JSON.parse(JSON.stringify(f));

function aplicarHabito(h, antes, rotulo, comAviso = false) {
  const estavaNoDia = cabe(h, estado.dia);
  ultimaSync = Date.now();
  renderizar({ flip: true });
  if (!comAviso) { flashSalvo(); return; }
  captura.aviso('→', rotulo, () => { Object.assign(h, antes); ultimaSync = Date.now(); renderizar({ flip: true }); });
}

function mudarFrequencia(h, freq) {
  const antes = { freq: copiaFreq(h.freq) };
  h.freq = freq;
  aplicarHabito(h, antes, `repete ${rotuloFreq(freq)}`, true);
}
function mudarDiaSemana(h, d) {
  const f = copiaFreq(h.freq), dias = f.tipo === 'semanal' ? f.dias : [];
  const novo = dias.includes(d) ? dias.filter(x => x !== d) : [...dias, d];
  mudarFrequencia(h, novo.length ? { tipo: 'semanal', dias: novo } : { tipo: 'diaria' });
}
function mudarAreaHabito(h, a) { const antes = h.area; h.area = a; aplicarHabito(h, { area: antes }, a ? `movido para ${NOMES[a]}` : 'sem área', true); }

function excluirHabito(id) {
  const h = habitos.find(x => x.id === id);
  if (!h) return;
  const posicao = habitos.indexOf(h);
  habitos.splice(posicao, 1);
  if (estado.drawer === id) fecharDrawer();
  ultimaSync = Date.now();
  renderizar({ flip: true });
  captura.aviso('×', 'hábito excluído', () => { habitos.splice(Math.min(posicao, habitos.length), 0, h); ultimaSync = Date.now(); renderizar({ flip: true }); });
}

function arquivarHabito(h) {
  const antes = h.arquivado;
  h.arquivado = !h.arquivado;
  aplicarHabito(h, { arquivado: antes }, h.arquivado ? 'hábito arquivado' : 'hábito reaberto', true);
}

/* ---------- água ---------- */
function lancarAgua(ml, nota, rotulo = `+ ${ml} ml`) {
  const r = { id: `a${++novoId}`, off: estado.dia, hora: hhmm(), ml, nota, seq: ++seqAgua };
  aguas.push(r);
  ultimaSync = Date.now();
  renderizar({ flip: true });
  $(`.linha[data-id="${r.id}"]`)?.classList.add('nova');
  const an = $('#analise');
  an.textContent = `✓ ${r.ml} ml`;
  an.hidden = false;
  an.classList.add('ok');
  setTimeout(() => { an.hidden = true; an.classList.remove('ok'); }, 2200);
  captura.aviso('+', rotulo, () => {
    aguas.splice(aguas.indexOf(r), 1);
    ultimaSync = Date.now();
    renderizar({ flip: true });
  });
}

function capturarAgua(bruto) {
  const r = lerMl(limparCmd(bruto));
  if (!r) return;
  lancarAgua(r.ml, r.nota, `+ registrado · ${r.ml} ml`);
}

function editarMetaAgua() {
  const alvo = $('[data-meta-agua]');
  if (!alvo) return;
  const campo = document.createElement('label');
  campo.className = 'meta-campo';
  campo.innerHTML = `<span class="prefixo">&gt;</span><input id="metaEntrada" inputmode="decimal" value="${litros(aguaMeta)}" aria-label="Meta em litros"><span>L</span>`;
  alvo.replaceWith(campo);
  const entrada = $('input', campo);
  entrada.focus();
  entrada.select();
}

function aplicarMetaAgua(campo) {
  if (!campo.isConnected) return;
  const n = parseFloat(campo.value.replace(',', '.'));
  const ml = Number.isFinite(n) && n > 0 ? Math.round(n * 1000) : aguaMeta;
  if (ml === aguaMeta) { renderizar({ flip: true }); return; }
  const antes = aguaMeta;
  aguaMeta = ml;
  ultimaSync = Date.now();
  renderizar({ flip: true });
  captura.aviso('→', `meta: ${litros(ml)} L`, () => { aguaMeta = antes; ultimaSync = Date.now(); renderizar({ flip: true }); });
}

function aplicarRegistro(t, antes, rotulo, quieto = false) {
  derivDin();
  t = porId(t.id) ?? t;
  const ficou = registroVisivel(t);
  ultimaSync = Date.now();
  renderizar({ flip: true });
  if (quieto && ficou) { flashSalvo(); return; }
  captura.aviso('→', rotulo, () => {
    if (emMeta(t)) { if (antes.limite) metas[t.cat] = antes.limite; else delete metas[t.cat]; }
    else Object.assign(t, antes);
    derivDin();
    ultimaSync = Date.now();
    renderizar({ flip: true });
  });
}

function excluirRegistro(t) {
  const tipo = tipoDe(t);
  const lista = tipo === 'agua' ? aguas : tipo === 'recorrente' ? recorrentes : lancamentos;
  if (tipo === 'meta' || !lista.includes(t)) return;
  const posicao = lista.indexOf(t);
  lista.splice(posicao, 1);
  derivDin();
  if (estado.drawer === t.id) fecharDrawer();
  ultimaSync = Date.now();
  renderizar({ flip: true });
  captura.aviso('×', tipo === 'agua' ? 'registro excluído' : tipo === 'recorrente' ? 'recorrente excluída' : 'lançamento excluído', () => {
    lista.splice(Math.min(posicao, lista.length), 0, t);
    derivDin();
    ultimaSync = Date.now();
    renderizar({ flip: true });
  });
}

function aplicarAtalhoRegistro(t, campo) {
  if (!t || !campo.isConnected) return;
  const v = campo.value.trim();
  if (campo.id === 'horaEntrada') {
    const m = v.match(/^(\d{1,2}):(\d{2})$/);
    if (!m || +m[1] > 23 || +m[2] > 59) { renderizar({ flip: true }); return; }
    const hora = `${dois(+m[1])}:${dois(+m[2])}`;
    if (hora === t.hora) { if (v !== hora) renderizar({ flip: true }); return; }
    const antes = t.hora;
    t.hora = hora;
    aplicarRegistro(t, { hora: antes }, 'hora', true);
    return;
  }
  if (campo.id === 'dataEntrada') {
    const m = v.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) { renderizar({ flip: true }); return; }
    const alvo = new Date(+m[1], +m[2] - 1, +m[3]), off = Math.round((alvo - meiaNoite()) / 864e5);
    if (isNaN(alvo) || off === t.off) { renderizar({ flip: true }); return; }
    const antes = t.off;
    t.off = off;
    aplicarRegistro(t, { off: antes }, `movido para ${v}`);
    return;
  }
  if (campo.id === 'diaEntrada') {
    const n = Math.max(1, Math.min(t.freq === 'semanal' ? 7 : t.freq === 'anual' ? 366 : 31, +v || 1));
    if (n === t.dia) { if (String(n) !== v) renderizar({ flip: true }); return; }
    const antes = t.dia;
    t.dia = n;
    aplicarRegistro(t, { dia: antes }, `${t.freq} ${t.freq === 'semanal' ? DIAS_SEM[n - 1] : 'dia ' + dois(n)}`);
    return;
  }
  if (campo.id === 'limiteEntrada') {
    const c = v ? centavosDe(v) : 0;
    if (isNaN(c) || c < 0 || c === t.limite) { if (c !== t.limite || v !== (t.limite ? NUM.format(t.limite / 100) : '')) renderizar({ flip: true }); return; }
    const antes = t.limite;
    if (c) metas[t.cat] = c; else delete metas[t.cat];
    aplicarRegistro(t, { limite: antes }, `${c ? 'meta' : 'sem meta'} · ${t.titulo}${c ? ' ' + brl(c) : ''}`);
    return;
  }
  if (campo.id === 'valorEntrada') {
    const c = centavosDe(v.replace(/^[+-]/, ''));
    const tipo = v.startsWith('+') ? 'receita' : v.startsWith('-') ? 'despesa' : t.tipo;
    if (isNaN(c) || c <= 0 || (c === t.centavos && tipo === t.tipo)) { renderizar({ flip: true }); return; }
    const antes = { centavos: t.centavos, tipo: t.tipo };
    t.centavos = c;
    t.tipo = tipo;
    aplicarRegistro(t, antes, `valor · ${brlSinal(c, t.tipo)}`);
  }
}

/* ---------- dinheiro ---------- */
function capturarDinheiro(bruto) {
  const limpo = limparCmd(bruto);
  const m = limpo.match(/^(.*?)\s*([+-])?\s*(\d+(?:[.,]\d{1,2})?)\s*$/);
  if (!m) {
    const an = $('#analise');
    an.textContent = 'informe um valor';
    an.hidden = false;
    setTimeout(() => { an.hidden = true; }, 2200);
    return;
  }
  const tipo = m[2] === '+' ? 'receita' : 'despesa', desc = m[1].trim() || 'sem descrição', centavos = centavosDe(m[3]);
  novoLancamento(0, desc, centavos, null, estado.conta, tipo);
  const l = lancamentos[lancamentos.length - 1];
  derivDin();
  ultimaSync = Date.now();
  renderizar({ flip: true });
  $(`.linha[data-id="${l.id}"]`)?.classList.add('nova');
  const an = $('#analise');
  an.textContent = `✓ ${tipo} · ${brlSinal(centavos, tipo)}`;
  an.hidden = false;
  an.classList.add('ok');
  setTimeout(() => { an.hidden = true; an.classList.remove('ok'); }, 2200);
  captura.aviso(tipo === 'receita' ? '+' : '−', `lançado · ${brlSinal(centavos, tipo)}`, () => {
    lancamentos.splice(lancamentos.indexOf(l), 1);
    derivDin();
    ultimaSync = Date.now();
    renderizar({ flip: true });
  });
}

/* ---------- módulos ---------- */
const MODULO_DA_TECLA = { i: 'inicio', t: 'tarefas', h: 'habitos', a: 'agua', d: 'dinheiro' };

function trocarModulo(m) {
  if (estado.modulo === m) return;
  estado.modulo = m;
  estado.dia = 0;
  if (m === 'dinheiro') { estado.mes = 0; estado.conta = 'normal'; estado.sub = 'mes'; }
  derivDin();
  listaExemplos.splice(0, listaExemplos.length, ...(EXEMPLOS[m] ?? EXEMPLOS.inicio));
  tudoFeito = false;
  fecharDrawer();
  renderizar({ entrada: true });
}

function escolherDia(off) {
  if (off > 0 || estado.dia === off) return;
  estado.dia = off;
  renderizar({ entrada: true });
}

function trocarSub(sub) {
  if (estado.sub === sub) return;
  estado.sub = sub;
  renderizar({ entrada: true });
}

function trocarMes(delta) {
  const mes = Math.min(0, estado.mes + delta);
  if (mes === estado.mes) return;
  estado.mes = mes;
  derivDin();
  renderizar({ entrada: true });
}

function trocarConta(c) {
  if (estado.conta === c) return;
  estado.conta = c;
  derivDin();
  renderizar({ entrada: true });
}

function posicionarBarraEm(navSeletor, barraSeletor) {
  const ativa = $(`${navSeletor} .sub-aba.is-ativa`), barra = $(barraSeletor), navEl = $(navSeletor);
  if (!ativa || !navEl || navEl.offsetParent === null) return;
  const nav = navEl.getBoundingClientRect(), r = ativa.getBoundingClientRect();
  barra.style.left = r.left - nav.left + 'px';
  barra.style.width = r.width + 'px';
}
function posicionarBarra() {
  posicionarBarraEm('#subAbas', '#subBarra');
}

/* ---------- captura rápida ---------- */
const listaExemplos = [];
const EXEMPLOS = {
  inicio: ['anota "comprar café amanhã 9h"', 'anota "treino segunda 18h"', 'anota "ligar para o banco"'],
  tarefas: ['anota "comprar café amanhã 9h"', 'anota "ligar para o banco"'],
  habitos: ['anota "meditar 10 min"', 'anota "ler 20 páginas"', 'anota "esticar antes de dormir"'],
  agua: ['anota "500 ml depois do treino"', '500ml', 'anota "um copo"'],
  dinheiro: ['anota "mercado 120,50"', 'anota "salário +5000"', 'anota "800,00"'],
};
listaExemplos.splice(0, listaExemplos.length, ...EXEMPLOS.inicio);
const captura = A.criarCaptura({
  exemplos: listaExemplos,
  aoSubmeter: Object.assign(bruto => {
    if (estado.modulo === 'agua') { capturarAgua(bruto); return; }
    if (estado.modulo === 'dinheiro') { capturarDinheiro(bruto); return; }
    const titulo = bruto.replace(/^(?:anota|>)\s+/i, '').replace(/^["“”']+|["“”']+$/g, '').trim();
    if (!titulo) return;
    const h = { id: `h${++novoId}`, titulo, nota: '', area: null, freq: { tipo: 'diaria' }, checks: [], criada: `${dois(new Date().getDate())}/${dois(new Date().getMonth() + 1)}` };
    habitos.push(h);
    ultimaSync = Date.now();
    renderizar({ flip: true });
    $(`.linha[data-id="${h.id}"]`)?.classList.add('nova');
    const an = $('#analise');
    an.textContent = '✓ hábito diário';
    an.hidden = false;
    an.classList.add('ok');
    setTimeout(() => { an.hidden = true; an.classList.remove('ok'); }, 2200);
    captura.aviso('+', 'hábito criado · diária', () => { habitos.splice(habitos.indexOf(h), 1); renderizar({ flip: true }); });
  }, { ativo: () => estado.modulo === 'habitos' || estado.modulo === 'agua' || estado.modulo === 'dinheiro' }),
  aoCapturar: t => {
    adotar(t);
    tarefas.unshift(t);
    ultimaSync = Date.now();
    const p = $('.prefixo').getBoundingClientRect();
    pixel.estourar(p.right, p.top + 23, 8, .7);
    renderizar({ flip: true });
    $(`.linha[data-id="${t.id}"]`)?.classList.add('nova');
    captura.aviso('+', `capturada · ${t.destino}${t.hora ? ' · ' + t.hora : ''}`, () => {
      tarefas.splice(tarefas.indexOf(t), 1);
      if (estado.sel === t.id) estado.sel = visiveis().find(v => !v.feita)?.id ?? null;
      renderizar({ flip: true });
    });
  },
});

/* ---------- paletas ---------- */
const ACENTOS = { carbono: '#FF5B1C', sinal: '#E4002B', navy: '#4D9FFF', mare: '#E4002B', terminal: '#B6FF6E', papel: '#FF5A1F' };
const PELES = ['carbono', 'sinal', 'navy', 'mare', 'terminal', 'papel'];
function trocarPele(p) {
  if (raiz.dataset.pele === p) return;
  const cortina = $('#cortina');
  cortina.style.setProperty('--c', ACENTOS[p]);
  cortina.classList.remove('fechar');
  cortina.classList.add('abrir');
  setTimeout(() => {
    raiz.dataset.pele = p;
    $$('.pele').forEach(b => b.classList.toggle('is-ativa', b.dataset.pele === p));
    cortina.classList.remove('abrir');
    void cortina.offsetWidth;
    cortina.classList.add('fechar');
  }, REDUZ ? 0 : 320);
}

/* ---------- eventos ---------- */
document.body.addEventListener('click', e => {
  if (e.target.closest('#drawerCorpo a')) return;
  if (e.target.closest('[data-fechar]')) { fecharDrawer(); return; }
  const botao = e.target.closest('[data-alternar]');
  if (botao) {
    const alvo = porId(botao.dataset.alternar);
    if (alvo && Array.isArray(alvo.checks)) alternarHabito(botao.dataset.alternar);
    else alternar(botao.dataset.alternar);
    return;
  }
  const ml = e.target.closest('[data-ml]');
  if (ml) { lancarAgua(+ml.dataset.ml, ''); return; }
  const moverB = e.target.closest('[data-mover]');
  if (moverB) { const t = porId(moverB.dataset.mover); if (t) mudarOnde(t, moverB.dataset.destino); return; }
  const fichaB = e.target.closest('[data-concluir], [data-reabrir], [data-adiar], [data-quando], [data-onde], [data-repete], [data-fixar], [data-duplicar], [data-excluir]');
  if (fichaB) {
    const id = fichaB.dataset.concluir ?? fichaB.dataset.reabrir ?? fichaB.dataset.adiar ?? fichaB.dataset.quando ?? fichaB.dataset.onde ?? fichaB.dataset.repete ?? fichaB.dataset.fixar ?? fichaB.dataset.duplicar ?? fichaB.dataset.excluir;
    const t = porId(id);
    if (!t) return;
    if (fichaB.dataset.concluir) { if (Array.isArray(t.checks)) alternarHabito(id); else alternar(id); }
    else if (fichaB.dataset.reabrir) { if (Array.isArray(t.checks)) alternarHabito(id); else reabrir(id); }
    else if (fichaB.dataset.adiar) mudarData(t, noDia(1));
    else if (fichaB.dataset.quando !== undefined) {
      if (fichaB.dataset.dias === '') mudarData(t, null);
      else if (fichaB.dataset.dias === 'semhora') mudarData(t, noDia(0));
      else mudarData(t, noDia(+fichaB.dataset.dias, temHora(t.data) ? [t.data.getHours(), t.data.getMinutes()] : null));
    }
    else if (fichaB.dataset.onde !== undefined) mudarOnde(t, fichaB.dataset.destino);
    else if (fichaB.dataset.repete !== undefined) mudarRepete(t, fichaB.dataset.valor);
    else if (fichaB.dataset.fixar !== undefined) alternarFixar(t);
    else if (fichaB.dataset.duplicar !== undefined) duplicar(id);
    else if (fichaB.dataset.excluir !== undefined) excluir(id);
    return;
  }
  const habB = e.target.closest('[data-hfreq], [data-harea], [data-harquivar], [data-excluir-h]');
  if (habB) {
    const id = habB.dataset.hfreq ?? habB.dataset.harea ?? habB.dataset.harquivar ?? habB.dataset.excluirH;
    const h = habitos.find(x => x.id === id);
    if (!h) return;
    if (habB.dataset.hfreq) { if (habB.dataset.tipo === 'diaria') mudarFrequencia(h, { tipo: 'diaria' }); else mudarDiaSemana(h, +habB.dataset.dia); }
    else if (habB.dataset.harea) mudarAreaHabito(h, habB.dataset.destino || null);
    else if (habB.dataset.harquivar) arquivarHabito(h);
    else excluirHabito(id);
    return;
  }
  const regB = e.target.closest('[data-excluir-r], [data-tipo], [data-cat], [data-banco], [data-freq], [data-ativa], [data-meta-limite]');
  if (regB) {
    const t = porId(regB.dataset.excluirR ?? regB.dataset.tipo ?? regB.dataset.cat ?? regB.dataset.banco ?? regB.dataset.freq ?? regB.dataset.ativa ?? regB.dataset.metaLimite);
    if (!t) return;
    if (regB.dataset.excluirR !== undefined) excluirRegistro(t);
    else if (regB.dataset.metaLimite !== undefined) {
      const antes = t.limite;
      if (regB.dataset.valor === '0') { delete metas[t.cat]; aplicarRegistro(t, { limite: antes }, `meta removida · ${t.titulo}`); }
      else {
        const campo = $('#limiteEntrada'), c = campo && centavosDe(campo.value.trim());
        metas[t.cat] = c > 0 ? c : 50000;
        aplicarRegistro(t, { limite: antes }, `meta criada · ${t.titulo} ${brl(metas[t.cat])}`);
      }
    }
    else if (regB.dataset.freq !== undefined) { const a = t.freq; t.freq = regB.dataset.valor; aplicarRegistro(t, { freq: a }, `repete ${t.freq}`); }
    else if (regB.dataset.ativa !== undefined) { const a = t.ativa; t.ativa = regB.dataset.valor === '1'; aplicarRegistro(t, { ativa: a }, t.ativa ? 'recorrente ativada' : 'recorrente desativada'); }
    else if (regB.dataset.tipo !== undefined) { const a = t.tipo; t.tipo = regB.dataset.valor; aplicarRegistro(t, { tipo: a }, `tipo · ${t.tipo}`); }
    else if (regB.dataset.cat !== undefined) { const a = t.cat; t.cat = regB.dataset.valor || null; aplicarRegistro(t, { cat: a }, t.cat ? `categoria · ${ROTULO_CAT[t.cat]}` : 'sem categoria'); }
    else if (regB.dataset.banco !== undefined) { const a = t.conta; t.conta = regB.dataset.valor; aplicarRegistro(t, { conta: a }, `conta · ${CONTAS[t.conta]}`); }
    return;
  }
  if (e.target.closest('[data-meta-agua]')) { editarMetaAgua(); return; }
  const metaAberta = e.target.closest('[data-meta-abrir]');
  if (metaAberta) { abrirDrawer(metaAberta.dataset.metaAbrir); return; }
  const abrirM = e.target.closest('[data-abrir]');
  if (abrirM) { trocarModulo(abrirM.dataset.abrir); return; }
  const celula = e.target.closest('[data-dia]');
  if (celula) { escolherDia(+celula.dataset.dia); return; }
  const sub = e.target.closest('[data-sub]');
  if (sub) { trocarSub(sub.dataset.sub); return; }
  const mes = e.target.closest('[data-mes]');
  if (mes) { trocarMes(+mes.dataset.mes); return; }
  const conta = e.target.closest('[data-conta-banco]');
  if (conta) { trocarConta(conta.dataset.contaBanco); return; }
  const pele = e.target.closest('.pele');
  if (pele) { trocarPele(pele.dataset.pele); return; }
  const intervalo = e.target.closest('.chip.intervalo');
  if (intervalo) { $('input', intervalo)?.focus(); return; }
  const linha = e.target.closest('.linha');
  if (linha) {
    const t = porId(linha.dataset.id);
    if (!t) return;
    if (visiveis().some(v => v.id === linha.dataset.id)) selecionar(linha.dataset.id);
    abrirDrawer(linha.dataset.id);
    return;
  }
  const corpo = $('#drawerCorpo');
  if (!corpo.contains(e.target)) return;
  const t = porId(estado.drawer);
  if (!t) return;
  if (e.target.closest('.foco-titulo[data-renomear]')) {
    if (Array.isArray(t.checks)) renomearHabito(t);
    else if (tipoDe(t) === 'agua') renomearRegistro(t);
    else if (tipoDe(t) === 'lancamento' || tipoDe(t) === 'recorrente') renomearRegistro(t);
    else renomear(t);
  }
  else if (e.target.closest('.nota-caixa')) {
    if (Array.isArray(t.checks)) editarNotaHabito(t);
    else if (tipoDe(t) === 'agua') editarNotaRegistro(t);
    else if (tipoDe(t) === 'tarefa') editarNota(t);
  }
});

$('#drawerCorpo').addEventListener('input', e => {
  if (e.target.id !== 'quandoEntrada') return;
  const leitura = $('#quandoLeitura'), t = porId(estado.drawer);
  if (!e.target.value.trim()) { leitura.className = 'leitura'; leitura.textContent = rotuloVencimento(t); return; }
  const r = lerQuando(e.target.value);
  leitura.className = `leitura ${r ? 'ok' : 'erro'}`;
  leitura.textContent = r ? rotuloData(r) : 'não entendi';
});

$('#drawerCorpo').addEventListener('keydown', e => {
  if (e.target.id === 'quandoEntrada') {
    e.stopPropagation();
    if (e.key === 'Escape') { e.target.value = ''; e.target.dispatchEvent(new Event('input', { bubbles: true })); e.target.blur(); }
    else if (e.key === 'Enter') {
      e.preventDefault();
      const r = lerQuando(e.target.value), t = porId(estado.drawer);
      if (r && t) mudarData(t, r.data);
    }
    return;
  }
  const id = e.target.dataset?.atalho;
  if (id && e.key === 'Enter') { e.preventDefault(); aplicarAtalhoRegistro(porId(id), e.target); }
});

$('#drawerCorpo').addEventListener('focusout', e => {
  const id = e.target.dataset?.atalho;
  if (id && !$('#drawerCorpo').contains(e.relatedTarget)) aplicarAtalhoRegistro(porId(id), e.target);
});

$('#drawerCorpo').addEventListener('change', e => {
  const campo = e.target.closest('[data-hintervalo]');
  if (!campo) return;
  const h = habitos.find(x => x.id === campo.dataset.hintervalo);
  if (!h) return;
  const n = Math.max(2, Math.min(999, +campo.value || 2));
  campo.value = n;
  mudarFrequencia(h, { tipo: 'intervalo', n });
});

$('#modulo').addEventListener('keydown', e => { if (e.target.id === 'metaEntrada' && e.key === 'Enter') { e.preventDefault(); aplicarMetaAgua(e.target); } });
$('#modulo').addEventListener('focusout', e => { if (e.target.id === 'metaEntrada') aplicarMetaAgua(e.target); });

/* atalho g: espera por uma letra de módulo */
let esperando = false, esperaTimer = 0;
function cancelarEspera() {
  esperando = false;
  clearTimeout(esperaTimer);
  $('#aguardando').hidden = true;
}
function iniciarEspera() {
  esperando = true;
  clearTimeout(esperaTimer);
  esperaTimer = setTimeout(cancelarEspera, 1500);
  $('#aguardando').hidden = false;
}

addEventListener('keydown', e => {
  if (e.target instanceof Element && e.target.closest('input, textarea')) return;
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (esperando) {
    const destino = MODULO_DA_TECLA[e.key.toLowerCase()];
    cancelarEspera();
    if (destino) trocarModulo(destino);
    return;
  }
  if (e.key === 'g' || e.key === 'G') { iniciarEspera(); return; }
  if (e.key === 'Escape') { if (estado.drawer) fecharDrawer(); return; }
  const t = estado.sel ? porId(estado.sel) : null;
  const fichaAberta = estado.drawer && t && estado.drawer === estado.sel && tipoDe(t) === 'tarefa';
  const habitFicha = estado.drawer && porId(estado.drawer) && Array.isArray(porId(estado.drawer).checks);
  if (habitFicha && e.key.toLowerCase() === 'e') { e.preventDefault(); editarNotaHabito(porId(estado.drawer)); return; }
  if (habitFicha && e.key.toLowerCase() === 't') { e.preventDefault(); renomearHabito(porId(estado.drawer)); return; }
  if (habitFicha && e.key.toLowerCase() === 'd') { e.preventDefault(); $('#drawerCorpo [data-hfreq]')?.focus(); return; }
  if (habitFicha && (e.key === 'Backspace' || e.key === 'Delete')) { e.preventDefault(); excluirHabito(estado.drawer); return; }
  if (fichaAberta) {
    const k = e.key.toLowerCase();
    if (k === 'e') { e.preventDefault(); editarNota(t); return; }
    if (k === 't') { e.preventDefault(); renomear(t); return; }
    if (k === 'd') { e.preventDefault(); $('#quandoEntrada')?.focus(); return; }
    if (k === 'p') { e.preventDefault(); alternarFixar(t); return; }
    if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); excluir(t.id); return; }
  }
  if (e.key === 'n' || e.key === 'N') { e.preventDefault(); captura.entrada.focus(); return; }
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); navegar(e.key === 'ArrowDown' ? 1 : -1); return; }
  if (e.key === 'Enter' && estado.sel && !estado.drawer) { alternar(estado.sel); return; }
  if (/^[1-6]$/.test(e.key)) trocarPele(PELES[+e.key - 1]);
});

document.addEventListener('animationend', e => {
  if (e.pseudoElement || e.animationName !== 'entrar') return;
  e.target.removeAttribute?.('data-anim');
});

addEventListener('resize', () => posicionarBarra());
$('#btnRepetir').addEventListener('click', () => location.reload());

/* ---------- abertura ---------- */
function abrirTela() {
  derivDin();
  estado.sel = visiveis().find(t => !t.feita)?.id ?? null;
  renderizar({ entrada: true });
  tique();
  setInterval(tique, 1000);
  captura.iniciarExemplos(REDUZ ? 0 : 1500);
  document.fonts?.ready.then(posicionarBarra);
  posicionarBarra();
  requestAnimationFrame(() => raiz.classList.add('pronto'));
}

abrirTela();
window.estado = estado;
