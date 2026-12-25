const HOJE = '2026-12-16', FIM = '2027-02-28';
const CATS = [['mercado', 45000], ['restaurante', 25000], ['transporte', 30000], ['moradia', 180000], ['saúde', 20000], ['lazer', 15000], ['assinaturas', 6000], ['casa', 15000]].map(([nome, limite]) => ({ nome, limite }));
const CONTAS = [{ nome: 'corrente', saldo: 124000 }, { nome: 'vale', saldo: 41250 }, { nome: 'reserva', saldo: 150000, guardada: true }];
const L = (dia, desc, cat, pago, cents, extra = {}) => ({ id: `l${L.n = (L.n ?? 0) + 1}`, dia: `2026-12-${String(dia).padStart(2, '0')}`, desc, cat, pago, cents, ...extra });
let lanc = [
  L(1, 'Mercado do bairro', 'mercado', 'vale', -8640), L(1, 'Recarga do ônibus', 'transporte', 'corrente', -1200), L(2, 'Farmácia', 'saúde', 'cartão', -3890), L(4, 'Streaming', 'assinaturas', 'cartão', -2790),
  L(5, 'Academia', 'saúde', 'corrente', -9900, { rec: true }), L(5, 'Gasolina', 'transporte', 'cartão', -12000), L(6, 'Feira', 'mercado', 'vale', -5430), L(6, 'Cinema', 'lazer', 'cartão', -4800),
  L(7, 'Táxi para o aeroporto', 'transporte', 'cartão', -6600, { de: 'trabalho' }), L(8, 'Padaria', 'mercado', 'vale', -1890), L(9, 'Mercado do bairro', 'mercado', 'vale', -13275), L(10, 'Condomínio', 'moradia', 'corrente', -48000, { rec: true }),
  L(10, 'Táxi de volta', 'transporte', 'cartão', -6600, { de: 'trabalho' }), L(11, 'Lâmpadas', 'casa', 'cartão', -4260), L(11, 'PG*SERVICOS 0291', null, 'cartão', -3990), L(12, 'Internet', 'moradia', 'corrente', -11000, { rec: true }),
  L(12, 'Jantar', 'restaurante', 'cartão', -8400), L(12, 'Jantar, parte do Rui', 'restaurante', 'cartão', -8400, { de: 'Rui' }), L(13, 'Feira', 'mercado', 'vale', -6120), L(13, 'Presente', 'lazer', 'cartão', -11500),
  L(14, 'Gasolina', 'transporte', 'cartão', -11840), L(14, 'MP*LOJAVIRTUAL', null, 'cartão', -5780), L(15, 'Salário', null, 'corrente', 210000, { rec: true }), L(15, 'Ração', 'casa', 'cartão', -7490),
  L(16, 'Padaria', 'mercado', 'vale', -1460), L(16, 'Almoço', 'restaurante', 'corrente', -3200),
];
const PARCELAS = [{ nome: 'Notebook', cents: 18990, atual: 3, de: 10 }, { nome: 'Tênis', cents: 7450, atual: 2, de: 4 }, { nome: 'Passagem', cents: 12000, atual: 1, de: 3 }];
const DIVIDAS = [{ id: 'lia', nome: 'Devolver à Lia', cents: 60000, dia: '2026-12-30' }];
const REGRAS = [['Academia', 5, -9900, 'saúde'], ['Condomínio', 10, -48000, 'moradia'], ['Internet', 12, -11000, 'moradia'], ['Salário', 15, 210000, null], ['Seguro do carro', 20, -19000, 'transporte'], ['Aluguel', 24, -98000, 'moradia'], ['Salário', 30, 210000, null]].map(([nome, dia, cents, cat]) => ({ nome, dia, cents, cat }));
const pagos = new Set();
let simulado = null;

const NUM = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2 });
const reais = (c) => `${c < 0 ? '−' : ''}R$ ${NUM.format(Math.abs(c) / 100)}`;
const sinal = (c) => `${c < 0 ? '−' : '+'}${NUM.format(Math.abs(c) / 100)}`;
const inteiro = (c) => `${c < 0 ? '−' : ''}R$ ${Math.round(Math.abs(c) / 100).toLocaleString('pt-BR')}`;
const ms = (d) => Date.parse(`${d}T00:00:00Z`);
const soma = (d, n) => new Date(ms(d) + n * 864e5).toISOString().slice(0, 10);
const entre = (a, b) => Math.round((ms(b) - ms(a)) / 864e5);
const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const SEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const curto = (d) => `${Number(d.slice(8))} ${MES[Number(d.slice(5, 7)) - 1].slice(0, 3)}`;
const semana = (d) => SEM[new Date(ms(d)).getUTCDay()];
const rotulo = (d) => { const n = entre(HOJE, d); return n === 0 ? 'hoje' : n === 1 ? 'amanhã' : n === -1 ? 'ontem' : curto(d); };
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const $ = (s, e = document) => e.querySelector(s);
const $$ = (s, e = document) => [...e.querySelectorAll(s)];

const comprasDoCartao = () => -lanc.filter((l) => l.pago === 'cartão').reduce((s, l) => s + l.cents, 0);
const parcelasEm = (k) => PARCELAS.filter((p) => p.atual + k <= p.de).reduce((s, p) => s + p.cents, 0);
const simuladoNaFatura = (k) => (simulado?.modo === 'cartão' && k < simulado.vezes ? Math.round(simulado.cents / simulado.vezes) : 0);
const fatura = (k) => (k === 0 ? comprasDoCartao() : 0) + parcelasEm(k) + simuladoNaFatura(k);
function futuros() {
  const saida = [];
  for (const mes of ['2026-12', '2027-01', '2027-02']) for (const r of REGRAS) {
    const dia = `${mes}-${String(r.dia).padStart(2, '0')}`;
    if (r.parada || Number.isNaN(ms(dia)) || dia <= HOJE || dia > FIM) continue;
    saida.push({ id: `${r.nome}-${dia}`, dia, nome: r.nome, cents: r.cents, cat: r.cat, tipo: r.cents > 0 ? 'entra' : 'conta' });
  }
  ['2027-01-15', '2027-02-15'].forEach((dia, k) => saida.push({ id: `fatura-${dia}`, dia, nome: 'Fatura do cartão', cents: -fatura(k), tipo: 'fatura' }));
  for (const d of DIVIDAS) if (d.dia) saida.push({ id: d.id, dia: d.dia, nome: d.nome, cents: -d.cents, tipo: 'divida' });
  if (simulado?.modo === 'à vista') saida.push({ id: 'simulado', dia: HOJE, nome: simulado.nome, cents: -simulado.cents, tipo: 'simulado' });
  return saida.filter((e) => !pagos.has(e.id)).sort((a, b) => a.dia.localeCompare(b.dia) || b.cents - a.cents);
}
function serie() {
  const ev = futuros();
  let s = CONTAS[0].saldo;
  return Array.from({ length: entre(HOJE, FIM) + 1 }, (_, i) => { const dia = soma(HOJE, i), doDia = ev.filter((e) => e.dia === dia); s += doDia.reduce((t, e) => t + e.cents, 0); return { dia, saldo: s, ev: doDia }; });
}
const menor = (pts) => pts.reduce((m, p) => (p.saldo < m.saldo ? p : m));
const gasto = (nome, noMes = '') => -lanc.filter((l) => l.dia.startsWith(noMes) && l.cat === nome && l.cents < 0 && !l.de).reduce((s, l) => s + l.cents, 0);
const aReceber = () => { const m = new Map(); for (const l of lanc) if (l.de && !l.recebido) m.set(l.de, (m.get(l.de) ?? 0) - l.cents); return [...m]; };
function pagar(id) {
  const e = futuros().find((x) => x.id === id);
  if (!e) return;
  const novo = { id: `p-${id}`, dia: HOJE, desc: e.nome, cat: e.cat ?? null, pago: 'corrente', cents: e.cents, rec: e.tipo === 'conta' };
  pagos.add(id); CONTAS[0].saldo += e.cents; lanc.push(novo);
  avisar(`${e.nome} ${e.cents > 0 ? 'recebido' : 'pago'}`, () => { pagos.delete(id); CONTAS[0].saldo -= e.cents; lanc = lanc.filter((l) => l !== novo); });
  desenhar();
}
function receber(quem) {
  const ls = lanc.filter((l) => l.de === quem && !l.recebido), t = -ls.reduce((s, l) => s + l.cents, 0);
  ls.forEach((l) => { l.recebido = true; }); CONTAS[0].saldo += t;
  avisar(`${reais(t)} de ${quem}`, () => { ls.forEach((l) => { l.recebido = false; }); CONTAS[0].saldo -= t; });
  desenhar();
}
const semAcento = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
function ler(frase) {
  const m = frase.match(/(\d+(?:[.,]\d{1,2})?)/);
  let resto = m ? frase.replace(m[0], ' ') : frase, dia = HOJE, pago = 'corrente', cat = null;
  const tira = (re, f) => { const x = semAcento(resto).match(re); if (x) { resto = resto.slice(0, x.index) + resto.slice(x.index + x[0].length); f(x); } };
  tira(/\bontem\b/, () => { dia = soma(HOJE, -1); });
  tira(/\b(cartao|vale)\b/, (x) => { pago = x[1] === 'cartao' ? 'cartão' : 'vale'; });
  for (const c of CATS) if (!cat) tira(new RegExp(`\\b${semAcento(c.nome)}\\b`), () => { cat = c.nome; });
  const desc = resto.replace(/\s+/g, ' ').trim() || cat || '';
  if (!cat) cat = lanc.findLast((l) => l.cat && desc && semAcento(l.desc).startsWith(semAcento(desc)))?.cat ?? null;
  return { cents: m ? -Math.round(Number(m[1].replace(',', '.')) * 100) : 0, desc: desc.charAt(0).toUpperCase() + desc.slice(1), dia, pago, cat };
}
function lancarFrase(frase) {
  const g = ler(frase);
  if (!g.cents || !g.desc) return false;
  const novo = { id: `n${Date.now()}`, ...g }, conta = CONTAS.find((c) => c.nome === g.pago);
  lanc.push(novo); if (conta) conta.saldo += g.cents;
  avisar(`${g.desc} ${reais(-g.cents)} lançado`, () => { lanc = lanc.filter((l) => l !== novo); if (conta) conta.saldo -= g.cents; });
  desenhar();
  return novo;
}
let relogio;
function avisar(texto, desfazer) {
  $('.aviso')?.remove(); clearTimeout(relogio);
  const d = document.createElement('div');
  d.className = 'aviso'; d.setAttribute('role', 'status'); d.innerHTML = `<span>${esc(texto)}</span>${desfazer ? '<button>desfazer</button>' : ''}`;
  if (desfazer) $('button', d).onclick = () => { desfazer(); d.remove(); desenhar(); };
  document.body.append(d); relogio = setTimeout(() => d.remove(), 6000);
}
function moldura(qual) {
  document.body.insertAdjacentHTML('beforeend', `<nav class="troca" aria-label="Propostas">${[['a', 'A · Livro'], ['b', 'B · Fôlego'], ['c', 'C · Calendário']].map(([k, n]) => `<a href="${k}.html"${k === qual ? ' class="on" aria-current="page"' : ''}>${n}</a>`).join('')}</nav>`);
  $('#nav').innerHTML = ['Início', 'Tarefas', 'Corpo', 'Dinheiro'].map((n) => `<span${n === 'Dinheiro' ? ' class="on"' : ''}>${n}</span>`).join('');
  $$('[data-em-breve]').forEach((b) => { b.onclick = () => avisar('No mockup este botão só mostra o lugar'); });
}
