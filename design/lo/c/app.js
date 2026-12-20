// Anota · Layout C · Estações.
// O dia inteiro num ponto só: um anel central de progresso (tarefas + hábitos) com quatro badges
// ligadas por linhas finas — hoje, hábitos, água e dinheiro. Régua da semana logo acima do dock
// de cinco estações, que trocam com deslize horizontal (clique, ← → ou g + inicial).
// O núcleo comum vive em ../../comum/nucleo.js; as funções puras do modelo vieram de ../r9/app.js.
const A = window.Anota;
const { REDUZ, $, $$, esc, dois, hhmm, embaralhar, digitar } = A;
const raiz = document.documentElement;

const DIAS = { dom: 0, seg: 1, ter: 2, qua: 3, qui: 4, sex: 5, sáb: 6, domingo: 0, segunda: 1, 'terça': 2, quarta: 3, quinta: 4, sexta: 5, 'sábado': 6 };
const diaNum = d => d.getFullYear() * 400 + d.getMonth() * 32 + d.getDate();
const meiaNoite = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
const noDia = (n, hora) => { const d = meiaNoite(); if (hora) d.setHours(hora[0], hora[1], 0, 0); return new Date(d.getTime() + n * 864e5); };
const temHora = d => !!d && (d.getHours() > 0 || d.getMinutes() > 0);
const diasAte = rotulo => (DIAS[rotulo] - meiaNoite().getDay() + 7) % 7 || 7;
const diasDesde = rotulo => (meiaNoite().getDay() - DIAS[rotulo] + 7) % 7 || 7;
const SEMANA_FMT = new Intl.DateTimeFormat('pt-BR', { weekday: 'short' });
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
const rotuloMl = ml => ml >= 1000 && ml % 50 === 0 ? `${litros(ml)} L` : `${ml} ml`;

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

const metas = { moradia: 250000, transporte: 60000, mercado: 140000, lazer: 50000 };
const lancamentos = [];
let seqLanc = 0;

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
}

const NUM = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const brl = c => `R$ ${NUM.format(Math.abs(c) / 100)}`;
const mesChave = off => { const d = new Date(meiaNoite().getTime() + off * 864e5); return d.getFullYear() * 12 + d.getMonth(); };
const doMes = () => lancamentos.filter(l => mesChave(l.off) === mesChave(0));
const daConta = ls => ls.filter(l => l.conta === 'normal');

function totais(ls) {
  const entradas = ls.filter(l => l.tipo === 'receita').reduce((s, l) => s + l.centavos, 0);
  const saidas = ls.filter(l => l.tipo !== 'receita').reduce((s, l) => s + l.centavos, 0);
  const gasto = {};
  for (const l of ls) if (l.tipo !== 'receita' && l.cat) gasto[l.cat] = (gasto[l.cat] ?? 0) + l.centavos;
  const comMeta = Object.keys(metas);
  const pct = comMeta.length ? Math.round(comMeta.reduce((s, c) => s + (gasto[c] ?? 0), 0) / comMeta.reduce((s, c) => s + metas[c], 0) * 100) : 0;
  return { entradas, saidas, saldo: entradas - saidas, gasto, pct };
}

const estado = { modulo: 'inicio', dia: 0 };
let ultimaSync = Date.now(), novoId = 100;
const pixel = A.criarPixels($('#pixels'));

const tarefasDe = off => tarefas.filter(t => {
  if (t.inbox) return false;
  if (!t.data) return off === 0 && t.fixada;
  const diff = diaNum(t.data) - diaNum(meiaNoite());
  if (off === 0) return diff <= 0;
  return diff === off;
});
const devidos = off => habitos.filter(h => !h.arquivado && cabe(h, off));

function contagem(off) {
  const ts = tarefasDe(off), hs = devidos(off);
  return { tTotal: ts.length, tFeitas: ts.filter(t => t.feita).length, hTotal: hs.length, hFeitos: hs.filter(h => feito(h, off)).length };
}
const pctAgua = () => Math.round(totalAgua(estado.dia) / aguaMeta * 100);
const saldoMes = () => totais(daConta(doMes())).saldo;
const pctMetas = () => totais(daConta(doMes())).pct;

const RAIO = 150, VOLTA = 2 * Math.PI * RAIO;

function pinta(el, txt) {
  if (el.textContent === txt) return;
  el.textContent = txt;
  if (el.dataset.pronto === '1' && !REDUZ) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
  el.dataset.pronto = '1';
}

function atualizarHUD() {
  const off = estado.dia, c = contagem(off);
  const total = c.tTotal + c.hTotal, feitas = c.tFeitas + c.hFeitos;
  const frac = `${feitas}/${total}`;
  const fracEl = $('#anelFrac');
  if (fracEl.textContent !== frac || fracEl.dataset.txt !== frac) embaralhar(fracEl, frac, 360);
  $('#anelRot').textContent = total > 0 && feitas === total ? 'tudo feito' : off === 0 ? 'para hoje' : `para ${DIAS_SEM[diaSemanaEm(off)]}`;
  const arco = $('#anelArco');
  arco.style.strokeDasharray = VOLTA.toFixed(2);
  arco.style.strokeDashoffset = (VOLTA * (total ? 1 - feitas / total : 1)).toFixed(2);
  pinta($('#dadoHoje'), String(c.tTotal - c.tFeitas));
  $('#rotHoje').textContent = off === 0 ? 'hoje' : DIAS_SEM[diaSemanaEm(off)];
  pinta($('#dadoHabitos'), `${c.hFeitos}/${c.hTotal}`);
  pinta($('#dadoAgua'), rotuloMl(totalAgua(off)));
  const saldo = saldoMes();
  pinta($('#dadoDinheiro'), saldo < 0 ? `−${brl(saldo)}` : brl(saldo));
  const h = devidos(off).find(x => !feito(x, off));
  $('#habitoProximo').innerHTML = h
    ? `<button type="button" class="caixa" aria-label="Marcar ${esc(h.titulo)}"><svg viewBox="0 0 12 12"><path d="M2.5 6.5l2.5 2.5L9.5 3.5"/></svg></button><span class="habito-titulo">${esc(h.titulo)}</span><span class="habito-freq">${esc(rotuloFreq(h.freq))}</span>`
    : `<span class="habito-vazio">tudo feito por aqui</span>`;
}

function atualizarSemana() {
  const hj = meiaNoite(), segunda = -((hj.getDay() + 6) % 7);
  $('#semana').innerHTML = Array.from({ length: 7 }, (_, k) => {
    const off = segunda + k, d = diaDe(off), futuro = off > 0, c = contagem(off);
    return `<button type="button" class="dia${off === 0 ? ' is-hoje' : ''}${off === estado.dia ? ' is-sel' : ''}${futuro ? ' futuro' : ''}" data-dia="${off}"${futuro ? ' disabled' : ''} aria-label="${DIAS_LONGOS[diaSemanaEm(off)]} ${dois(d.getDate())}/${dois(d.getMonth() + 1)}"><span class="d">${DIAS_SEM[diaSemanaEm(off)]}</span><b class="n">${dois(d.getDate())}</b><span class="q">${c.tFeitas + c.hFeitos}/${c.tTotal + c.hTotal}</span></button>`;
  }).join('');
}

function atualizarSobrelinha() {
  if (estado.modulo !== 'inicio') return;
  const c = contagem(estado.dia);
  const linha = `${A.saudacao()} · ${A.dataCurta()} · ${dois(c.tTotal - c.tFeitas)} tarefas abertas · ${dois(c.hTotal - c.hFeitos)} hábitos abertos`;
  const el = $('#sobrelinha');
  if (el.dataset.txt !== linha) digitar(el, linha, 8);
}

function atualizarDock() {
  const c = contagem(estado.dia);
  const valores = { inicio: '', tarefas: String(c.tTotal - c.tFeitas), habitos: String(c.hTotal - c.hFeitos), agua: `${pctAgua()}%`, dinheiro: `${pctMetas()}%` };
  $$('.est').forEach(b => {
    const el = $('.est-c', b);
    if (el) pinta(el, valores[b.dataset.estacao]);
    b.classList.toggle('is-ativa', b.dataset.estacao === estado.modulo);
  });
}

function atualizarStatus() {
  const c = contagem(estado.dia), total = c.tTotal + c.hTotal, feitas = c.tFeitas + c.hFeitos;
  const n = Math.min(Math.max(total, 1), 12);
  $('#segmentos').innerHTML = Array.from({ length: n }, (_, i) => `<i class="${total && i < Math.round(feitas / total * n) ? 'on' : ''}"></i>`).join('');
  $('#andamento').textContent = `${feitas}/${total}`;
}

function atualizarTudo() {
  atualizarHUD();
  atualizarSemana();
  atualizarDock();
  atualizarStatus();
  atualizarSobrelinha();
}

const ORDEM = ['inicio', 'tarefas', 'habitos', 'agua', 'dinheiro'];

function trocarEstacao(m) {
  if (estado.modulo === m) return;
  estado.modulo = m;
  $('#trilho').style.transform = `translateX(${-ORDEM.indexOf(m) * 100}%)`;
  atualizarDock();
}

function marcarHabito() {
  const off = estado.dia, h = devidos(off).find(x => !feito(x, off));
  if (!h) return;
  const r = $('#habitoProximo .caixa')?.getBoundingClientRect();
  if (r && !REDUZ) pixel.estourar(r.left + 8, r.top + 8);
  h.checks.push(off);
  ultimaSync = Date.now();
  atualizarTudo();
  const c = contagem(off);
  if (c.tTotal + c.hTotal > 0 && c.tFeitas + c.hFeitos === c.tTotal + c.hTotal) pixel.chuva();
  captura.aviso('✓', `feito · série de ${serie(h, off)}`, () => {
    h.checks = h.checks.filter(x => x !== off);
    ultimaSync = Date.now();
    atualizarTudo();
  });
}

function lancarAgua(ml, nota = '', rotulo = `+ ${ml} ml`) {
  const r = { id: `a${++novoId}`, off: estado.dia, hora: hhmm(), ml, nota, seq: ++seqAgua };
  aguas.push(r);
  ultimaSync = Date.now();
  atualizarTudo();
  const b = $('#dadoAgua').getBoundingClientRect();
  if (b && !REDUZ) pixel.estourar(b.left + b.width / 2, b.top + b.height / 2, 8, .7);
  captura.aviso('+', rotulo, () => {
    aguas.splice(aguas.indexOf(r), 1);
    ultimaSync = Date.now();
    atualizarTudo();
  });
}

function escolherDia(off) {
  if (off > 0 || off === estado.dia) return;
  estado.dia = off;
  atualizarTudo();
}

const captura = A.criarCaptura({
  aoCapturar: t => {
    adotar(t);
    tarefas.unshift(t);
    ultimaSync = Date.now();
    const p = $('.prefixo').getBoundingClientRect();
    if (!REDUZ) pixel.estourar(p.right, p.top + 23, 8, .7);
    atualizarTudo();
    captura.aviso('+', `capturada · ${t.destino}${t.hora ? ' · ' + t.hora : ''}`, () => {
      tarefas.splice(tarefas.indexOf(t), 1);
      ultimaSync = Date.now();
      atualizarTudo();
    });
  },
});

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

$('#trilho').addEventListener('click', e => {
  if (estado.modulo !== 'inicio') return;
  if (e.target.closest('.caixa')) { marcarHabito(); return; }
  const ml = e.target.closest('[data-ml]');
  if (ml) { lancarAgua(+ml.dataset.ml); return; }
  const badge = e.target.closest('.badge');
  if (badge) trocarEstacao(badge.dataset.estacao);
});
$('#semana').addEventListener('click', e => { const d = e.target.closest('[data-dia]'); if (d) escolherDia(+d.dataset.dia); });
$('#dockEstacoes').addEventListener('click', e => { const b = e.target.closest('.est'); if (b) trocarEstacao(b.dataset.estacao); });
$$('.pele').forEach(b => b.addEventListener('click', () => trocarPele(b.dataset.pele)));
$('#btnRepetir').addEventListener('click', () => location.reload());

const TECLA_DA_ESTACAO = { i: 'inicio', t: 'tarefas', h: 'habitos', a: 'agua', d: 'dinheiro' };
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
    const destino = TECLA_DA_ESTACAO[e.key.toLowerCase()];
    cancelarEspera();
    if (destino) trocarEstacao(destino);
    return;
  }
  if (e.key === 'g' || e.key === 'G') { iniciarEspera(); return; }
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    e.preventDefault();
    const i = ORDEM.indexOf(estado.modulo);
    trocarEstacao(ORDEM[(i + (e.key === 'ArrowRight' ? 1 : ORDEM.length - 1)) % ORDEM.length]);
    return;
  }
  if (e.key === 'Enter' && estado.modulo === 'inicio') { marcarHabito(); return; }
  if (e.key === 'n' || e.key === 'N') { e.preventDefault(); captura.entrada.focus(); return; }
  if (/^[1-6]$/.test(e.key)) trocarPele(PELES[+e.key - 1]);
});

document.addEventListener('animationend', e => {
  if (e.pseudoElement || e.animationName !== 'entrar') return;
  e.target.removeAttribute?.('data-anim');
});

function tique() {
  $('#syncTexto').textContent = `sync ok · há ${dois(Math.min(99, Math.floor((Date.now() - ultimaSync) / 1000)))}s`;
}

function abrirTela() {
  atualizarTudo();
  tique();
  setInterval(tique, 1000);
  captura.iniciarExemplos(REDUZ ? 0 : 1500);
  requestAnimationFrame(() => raiz.classList.add('pronto'));
}

abrirTela();
window.estado = estado;

