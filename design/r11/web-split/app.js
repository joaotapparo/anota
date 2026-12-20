(() => {
  'use strict';
  const A = window.Anota, D = window.Anota10, R = window.R11;
  const { $, $$, esc } = R;
  const dois = n => String(n).padStart(2, '0');
  const agora = () => new Date();
  const hhmm = (d = agora()) => `${dois(d.getHours())}:${dois(d.getMinutes())}`;
  const NUM = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const INT = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
  const brl = c => `R$ ${NUM.format(Math.abs(c) / 100)}`;
  const litros = ml => (ml / 1000).toFixed(2).replace('.', ',');
  const ROTAS = ['inicio', 'tarefas', 'corpo', 'dinheiro'];
  const DIAS_C = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  const DIAS_L = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  const semAcento = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  const est = {
    ts: A.dados(),
    vista: 'hoje',
    sel: null,
    ficha: null,
    habitos: D.habitos.map(h => ({ ...h })),
    copos: D.agua.copos.map(c => ({ ...c })),
    meta: D.agua.meta,
    entradas: D.dinheiro.entradas,
    saidas: D.dinheiro.saidas,
    metas: D.dinheiro.metas.map(m => ({ ...m })),
    lanc: [
      { id: 'l1', dia: 0, desc: 'feira da manhã', cat: 'mercado', valor: -9535 },
      { id: 'l2', dia: 0, desc: 'padaria', cat: 'mercado', valor: -1890 },
      { id: 'l3', dia: -1, desc: 'condomínio', cat: 'moradia', valor: -45000 },
      { id: 'l4', dia: -1, desc: 'corrida de app', cat: 'transporte', valor: -2340 },
      { id: 'l5', dia: -2, desc: 'consulta', cat: 'saúde', valor: -30000 },
      { id: 'l6', dia: -2, desc: 'assinatura de música', cat: 'lazer', valor: -2190 },
      { id: 'l7', dia: -3, desc: 'farmácia', cat: 'saúde', valor: -4610 },
      { id: 'l8', dia: -5, desc: 'salário', cat: 'renda', valor: 750000 },
      { id: 'l9', dia: -6, desc: 'cinema', cat: 'lazer', valor: -6400 },
    ],
  };
  let rota = 'inicio';
  let novo = 0;

  /* ---------- derivados ---------- */
  const doDia = () => A.conjunto(est.ts, 'hoje');
  const abertasHoje = () => doDia().filter(t => !t.feita);
  const atrasadas = () => doDia().filter(t => !t.feita && t.atraso).length;
  const totalAgua = () => est.copos.reduce((s, c) => s + c.ml, 0);
  const habFeitos = () => est.habitos.filter(h => h.feita).length;
  const saldo = () => est.entradas - est.saidas;
  const metasPct = () => Math.round(est.metas.reduce((s, m) => s + m.gasto, 0) / est.metas.reduce((s, m) => s + m.meta, 0) * 100);
  const proxima = () => abertasHoje().filter(t => t.hora && t.hora >= hhmm()).sort((a, b) => a.hora.localeCompare(b.hora))[0] ?? abertasHoje().find(t => t.hora);
  const rotVista = v => v === 'hoje' ? 'hoje' : v === 'inbox' ? 'inbox' : v.startsWith('area:') ? A.NOMES[v.slice(5)] : A.PROJETO;

  /* ---------- logo ---------- */
  function logo() {
    const c = $('#logo'), g = c.getContext('2d');
    let fase = 0, vel = .012;
    c.parentElement.addEventListener('pointerenter', () => { vel = .06; });
    c.parentElement.addEventListener('pointerleave', () => { vel = .012; });
    const passo = () => {
      fase += vel;
      g.fillStyle = '#ecebe6';
      g.fillRect(0, 0, 56, 56);
      g.strokeStyle = '#121212';
      g.lineWidth = 1.6;
      for (let i = -6; i < 14; i++) {
        g.beginPath();
        for (let x = 0; x <= 56; x += 2) {
          const y = i * 5 + x * .55 + Math.sin(x * .16 + fase + i * .5) * 4;
          x ? g.lineTo(x, y) : g.moveTo(x, y);
        }
        g.stroke();
      }
      requestAnimationFrame(passo);
    };
    passo();
  }

  /* ---------- navegação ---------- */
  function marcarNav() {
    const nav = $('#nav');
    $$('button', nav).forEach(b => b.classList.toggle('ativa', b.dataset.ir === rota));
    const ativa = $('button.ativa', nav), luz = $('#navLuz');
    if (ativa) { luz.style.left = ativa.offsetLeft + 'px'; luz.style.width = ativa.offsetWidth + 'px'; }
  }

  const HEROIS = { modTarefas: '#tarNum', modAgua: '#aguaNum', modHabitos: '#habConta', modDinheiro: '#metasNum' };
  function ir(nova, { forcar = false, origem = null } = {}) {
    if (!ROTAS.includes(nova) || (nova === rota && !forcar)) return;
    const num = origem?.querySelector('.mod-num');
    const heroi = num && $(HEROIS[num.id]);
    if (num && heroi) num.style.viewTransitionName = 'heroi';
    const limpar = () => { if (num) num.style.viewTransitionName = ''; if (heroi) heroi.style.viewTransitionName = ''; };
    const trocar = () => {
      if (num) num.style.viewTransitionName = '';
      if (heroi) heroi.style.viewTransitionName = 'heroi';
      rota = nova;
      document.body.dataset.rota = nova;
      $$('.tela').forEach(t => { t.hidden = t.dataset.tela !== nova; });
      history.replaceState(null, '', '#' + nova);
      fecharFicha(true);
      marcarNav();
      renderTudo();
      entrar(nova);
    };
    if (document.startViewTransition && !R.REDUZ && !forcar) document.startViewTransition(trocar).finished.finally(limpar);
    else { trocar(); limpar(); }
  }

  function entrar(nome) {
    const tela = $('#t-' + nome);
    R.revela(tela);
    if (nome === 'tarefas') { renderLista(true); desenharOnda(); }
    if (nome === 'dinheiro') { desenharMedidor(true); renderCategorias(true); }
    if (nome === 'corpo') { renderAgua(true); }
    if (nome === 'inicio') painel?.desenhar(true);
  }

  /* ---------- letreiro ---------- */
  function renderLetreiro() {
    const p = proxima();
    const atr = doDia().find(t => !t.feita && t.atraso);
    const itens = [
      atr ? `<b>${atrasadas()} atrasadas</b> — ${esc(atr.titulo)}` : '<b>nada atrasado</b>',
      p ? `próxima <b>${p.hora}</b> ${esc(p.titulo)}` : 'agenda livre',
      `água <b>${litros(totalAgua())}</b> / ${litros(est.meta)} l`,
      `hábitos <b>${habFeitos()}/${est.habitos.length}</b>`,
      `saldo <b>${brl(saldo())}</b>`,
      `metas em <b>${metasPct()}%</b>`,
      `inbox <b>${A.abertos(est.ts, 'inbox')}</b> notas`,
    ];
    const bloco = itens.map(i => `<span>${i}</span><span>✦</span>`).join('');
    $('#letreiro').innerHTML = bloco + bloco;
  }

  /* ---------- INÍCIO ---------- */
  function renderInicio() {
    const d = agora();
    const tarefas = abertasHoje().length, habPend = est.habitos.length - habFeitos();
    const coisas = tarefas + habPend;
    $('#iniData').dataset.final = `${DIAS_L[d.getDay()]} ${dois(d.getDate())}.${dois(d.getMonth() + 1)}`;
    if (!$('#t-inicio').classList.contains('entrou')) $('#iniData').textContent = $('#iniData').dataset.final;
    const s = A.saudacao();
    $('#iniSaudacao').textContent = s[0].toUpperCase() + s.slice(1) + '.';
    const num = $('#iniNum');
    if (num.textContent !== String(coisas)) { R.decifra(num, String(coisas), 420); }
    const atr = atrasadas();
    $('#iniAtraso').textContent = atr ? `e ${atr} atrasaram.` : 'e nada atrasou.';
    const p = proxima();
    $('#iniLede').innerHTML = `<b>${tarefas} tarefas</b> e <b>${habPend} hábitos</b> no dia. ${p ? `A próxima é às ${p.hora}: ${esc(p.titulo.toLowerCase())}.` : 'Nada marcado com hora.'} A inbox guarda ${A.abertos(est.ts, 'inbox')} notas esperando triagem.`;
    R.conta($('#modTarefas'), tarefas, { fmt: v => dois(Math.round(v)) });
    $('#modTarefasSub').textContent = `abertas · ${atr} atrasadas`;
    R.conta($('#modAgua'), totalAgua(), { fmt: litros });
    $('#modAguaSub').textContent = `de ${litros(est.meta)} l · ${Math.round(totalAgua() / est.meta * 100)}%`;
    $('#modHabitos').textContent = `${habFeitos()}/${est.habitos.length}`;
    $('#modHabitosSub').textContent = `maior série · ${Math.max(...est.habitos.map(h => h.serie))} dias`;
    R.conta($('#modDinheiro'), metasPct(), { fmt: v => Math.round(v) + '%' });
    $('#modDinheiroSub').textContent = `das metas · ${brl(saldo())}`;
    tracos('#modTarefasTracos', 1 - tarefas / Math.max(1, doDia().length));
    tracos('#modAguaTracos', totalAgua() / est.meta);
    tracos('#modHabitosTracos', habFeitos() / Math.max(1, est.habitos.length));
    tracos('#modDinheiroTracos', metasPct() / 100);
    painel?.desenhar();
  }
  function tracos(sel, frac) {
    const el = $(sel), n = 14, on = Math.round(Math.min(1, frac) * n);
    if (el.children.length !== n) el.innerHTML = Array.from({ length: n }, (_, k) => `<i style="--k:${k}"></i>`).join('');
    [...el.children].forEach((i, k) => i.classList.toggle('on', k < on));
  }

  function relogio() {
    const d = agora();
    $('#iniHora').textContent = `${hhmm(d)}:${dois(d.getSeconds())}`;
    painel?.tique();
    const s = $('#syncSeg');
    s.textContent = (+s.textContent + 1) % 30;
  }

  /* ---------- painel do início ---------- */
  function criarPainel() {
    const raiz = $('#painel');
    let modo = new URLSearchParams(location.search).get('painel') || 'foco';
    let minuto = -1;
    const minDe = h => { const [a, b] = h.split(':').map(Number); return a * 60 + b; };
    const agoraMin = () => { const d = agora(); return d.getHours() * 60 + d.getMinutes(); };
    const falta = t => { const f = minDe(t.hora) - agoraMin(); return f > 0 ? `em ${Math.floor(f / 60)}h${dois(f % 60)}` : f > -60 ? 'agora' : `há ${Math.floor(-f / 60)}h${dois(-f % 60)}`; };
    const comHora = () => doDia().filter(t => t.hora).sort((a, b) => a.hora.localeCompare(b.hora));
    const meta = t => [t.area ? A.NOMES[t.area] : 'inbox', t.repete ? 'repete' : '', t.nota ? 'nota' : ''].filter(Boolean).join(' · ');

    function foco() {
      const p = proxima();
      const lista = comHora().filter(t => !t.feita && t !== p);
      if (!p) return `<div class="foco"><p class="mono foco-rot">agenda livre</p><b class="foco-hora">--:--</b><h2 class="foco-tit">Nada com hora até o fim do dia.</h2></div>`;
      const ini = p.atraso ? agoraMin() - 60 : Math.max(0, ...comHora().filter(t => t.feita || minDe(t.hora) <= agoraMin()).map(t => minDe(t.hora)), agoraMin() - 180);
      const frac = Math.max(0, Math.min(1, (agoraMin() - ini) / Math.max(1, minDe(p.hora) - ini)));
      let d = '';
      for (let x = 0; x <= 520; x += 2) d += `${x ? 'L' : 'M'}${x} ${32 + Math.sin(x / 520 * Math.PI * 2 * 26) * 22}`;
      const mx = frac * 520, my = 32 + Math.sin(mx / 520 * Math.PI * 2 * 26) * 22;
      return `<div class="foco" data-entra>
        <p class="mono foco-rot"><span class="pulso"></span>próxima · <b>${falta(p)}</b></p>
        <b class="foco-hora">${p.hora}</b>
        <h2 class="foco-tit">${esc(p.titulo)}</h2>
        <p class="mono foco-meta">${esc(meta(p))}</p>
        <div class="foco-onda"><svg viewBox="0 0 520 64" preserveAspectRatio="none"><path class="base" d="${d}"/><path class="feito" d="${d}" style="clip-path: inset(0 ${(1 - frac) * 100}% 0 0)"/><circle cx="${mx}" cy="${my}" r="6"/></svg>
          <div class="mono foco-eixo"><span>${dois(Math.floor(ini / 60))}:${dois(ini % 60)}</span><span>agora</span><span>${p.hora}</span></div></div>
        <div class="foco-acoes">
          <button class="pilula" data-foco="concluir" data-id="${p.id}"><span class="pilula-ic">✓</span><span data-rola>Concluir</span><span class="mono pilula-hora">x</span></button>
          <button class="circulo" data-foco="adiar" data-id="${p.id}" title="adiar 1 hora">+1h</button>
          <button class="circulo" data-foco="abrir" data-id="${p.id}" title="abrir a ficha">↗</button>
        </div>
        <div class="foco-depois"><p class="mono">depois</p>${lista.slice(0, 3).map(t => `<button class="depois" data-foco="abrir" data-id="${t.id}"><b>${t.hora}</b><span>${esc(t.titulo)}</span><span class="mono">${falta(t)}</span></button>`).join('') || '<p class="mono vazio">mais nada hoje</p>'}</div>
      </div>`;
    }

    function agenda() {
      const de = 6, ate = 23, am = agoraMin();
      const linhas = [];
      for (let h = de; h <= ate; h++) linhas.push(`<div class="ag-linha ${h * 60 + 59 < am ? 'passou' : ''}"><span class="mono">${dois(h)}:00</span><i></i></div>`);
      const pos = min => (min - de * 60) / ((ate - de + 1) * 60) * 100;
      const p = proxima();
      const blocos = comHora().map(t => `<button class="ag-bloco ${t.feita ? 'feita' : ''} ${p && t.id === p.id ? 'prox' : ''}" style="top:${pos(minDe(t.hora))}%" data-foco="abrir" data-id="${t.id}"><b>${t.hora}</b><span>${esc(t.titulo)}</span><span class="mono">${esc(meta(t))}</span></button>`).join('');
      const sem = doDia().filter(t => !t.hora && !t.feita);
      return `<div class="agenda-v" data-entra>
        <div class="mono ag-topo"><span>hoje · ${comHora().length} com hora</span><span>${sem.length} sem hora: ${sem.map(t => esc(t.titulo.toLowerCase())).join(' · ').slice(0, 60)}</span></div>
        <div class="ag-grade">${linhas.join('')}${blocos}<div class="ag-agora" style="top:${pos(am)}%"><span class="mono">${hhmm()}</span></div></div>
      </div>`;
    }

    function lista() {
      const ab = abertasHoje(), total = doDia().length, feitas = total - ab.length;
      const prox = comHora().filter(t => !t.feita).slice(0, 4);
      return `<div class="lista-v" data-entra>
        <div class="lv-topo"><div><p class="mono">${A.saudacao()}</p><b class="lv-dia">${DIAS_L[agora().getDay()]}, ${agora().getDate()}</b></div></div>
        <div class="lv-heroi"><b>${ab.length + est.habitos.length - habFeitos()}</b><span>coisas hoje</span></div>
        <div class="lv-tracos">${Array.from({ length: 60 }, (_, k) => `<i class="${k < Math.round(feitas / total * 60) ? 'on' : ''}"></i>`).join('')}</div>
        <div class="mono lv-eixo"><span>0</span><span>${feitas} de ${total} feitas</span></div>
        <p class="lv-sec">Próximas</p>
        <ul class="lv-lista">${prox.map(t => `<li data-foco="concluir" data-id="${t.id}"><span class="c"></span><span class="t">${esc(t.titulo)}</span><span class="mono h">${t.hora}</span></li>`).join('')}</ul>
        <div class="lv-tiles">
          <button class="ft escuro" data-ir="corpo"><b>${litros(totalAgua())}</b><span>litros</span></button>
          <button class="ft laranja" data-ir="corpo"><b>${habFeitos()}/${est.habitos.length}</b><span>hábitos</span></button>
          <button class="ft contorno" data-ir="dinheiro"><b>${metasPct()}%</b><span>metas</span></button>
        </div>
      </div>`;
    }

    function desenhar(entrada = false) {
      minuto = agoraMin();
      $$('#chave button').forEach(b => b.classList.toggle('ativa', b.dataset.painel === modo));
      raiz.dataset.modo = modo;
      raiz.innerHTML = { foco, agenda, lista }[modo]();
      R.rola(raiz);
      if (entrada) R.revela(raiz); else raiz.classList.add('entrou');
    }

    $('#chave').addEventListener('click', e => {
      const b = e.target.closest('[data-painel]');
      if (!b || b.dataset.painel === modo) return;
      modo = b.dataset.painel;
      const u = new URL(location.href); u.searchParams.set('painel', modo); history.replaceState(null, '', u);
      desenhar(true);
    });
    raiz.addEventListener('click', e => {
      const b = e.target.closest('[data-foco]');
      if (!b) return;
      const t = est.ts.find(x => x.id === b.dataset.id);
      if (!t) return;
      if (b.dataset.foco === 'concluir') {
        if (b.tagName === 'LI') b.classList.add('feita');
        faiscas(b);
        setTimeout(() => alternar(t.id), b.tagName === 'LI' ? 350 : 0);
        setTimeout(() => desenhar(true), 450);
      }
      if (b.dataset.foco === 'adiar') {
        const antes = t.hora;
        const m = Math.min(23 * 60 + 59, minDe(t.hora) + 60);
        t.hora = `${dois(Math.floor(m / 60))}:${dois(m % 60)}`;
        renderTudoMenosLista(); desenhar(true);
        R.aviso(`adiada para ${t.hora}`, { acao: 'desfazer', aoAgir: () => { t.hora = antes; renderTudoMenosLista(); desenhar(true); } });
      }
      if (b.dataset.foco === 'abrir') { ir('tarefas'); setTimeout(() => abrirFicha(t.id), 700); }
    });
    return { desenhar, tique: () => { if (agoraMin() !== minuto) desenhar(); } };
  }

  /* ---------- TAREFAS ---------- */
  function renderVistas() {
    $('#vistas').innerHTML = A.VISTAS.map(v => `<li><button class="${v === est.vista ? 'ativa' : ''}" data-vista="${v}"><i class="q"></i><span data-rola>${esc(rotVista(v))}</span><span class="n">${dois(A.abertos(est.ts, v))}</span></button></li>`).join('');
    R.rola($('#vistas'));
    const sem = D.semana;
    $('#barrinhas').innerHTML = sem.map((d, i) => {
      const [f, t] = d.hoje ? [doDia().filter(x => x.feita).length, doDia().length] : d.tarefas.split('/').map(Number);
      const h = t ? Math.max(6, f / t * 100) : 6;
      return `<div><i class="${d.hoje ? 'hoje' : ''}" style="height:${h}%"></i><span>${d.nome[0]}</span></div>`;
    }).join('');
  }

  const CHECK = '<svg viewBox="0 0 16 16"><path d="M3 8.5l3.2 3.2L13 4.5"/></svg>';
  function linhaTarefa(t) {
    const meta = [t.area ? A.NOMES[t.area] : 'inbox', t.atraso ? `desde ${t.atraso}` : t.quando ? t.quando : t.pin ? 'fixada no hoje' : '', t.repete ? 'repete' : '', t.nota ? 'nota' : ''].filter(Boolean).join(' · ');
    const hora = t.atraso ? 'atrasada' : t.hora ?? (t.quando ? t.quando : '—');
    return `<div class="tarefa ${t.feita ? 'feita' : ''} ${t.atraso && !t.feita ? 'atrasada' : ''} ${est.sel === t.id ? 'sel' : ''}" data-id="${t.id}">
      <button class="check" data-check aria-label="concluir">${CHECK}</button>
      <div class="tt"><span class="titulo">${esc(t.titulo)}</span><span class="mono meta">${esc(meta)}</span></div>
      <span class="mono hora">${esc(hora)}</span></div>`;
  }

  function renderLista(entrada = false) {
    const g = A.grupos(est.ts, est.vista);
    $('#lista').innerHTML = g.length ? g.map(([nome, ts]) => `<div class="mono grupo-rot"><span>${esc(nome)}</span><span>${dois(ts.length)}</span></div>${ts.map(linhaTarefa).join('')}`).join('') : '<p class="mono grupo-rot">nada por aqui</p>';
    if (entrada && !R.REDUZ) $$('#lista .tarefa, #lista .grupo-rot').forEach((el, i) => el.animate([{ opacity: 0, transform: 'translateY(16px)', filter: 'blur(6px)' }, { opacity: 1, transform: 'none', filter: 'none' }], { duration: 700, delay: 140 + i * 40, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'backwards' }));
    renderContador();
  }

  function renderContador() {
    const itens = A.conjunto(est.ts, est.vista);
    const ab = itens.filter(t => !t.feita).length;
    R.conta($('#tarNum'), ab, { fmt: v => dois(Math.round(v)) });
    $('#tarRot').textContent = 'abertas';
    $('#tarDe').textContent = `de ${dois(itens.length)} · ${rotVista(est.vista)}`;
    const atr = itens.filter(t => !t.feita && t.atraso).length;
    $('#tarAtraso').textContent = atr ? `${atr} atrasadas` : 'em dia';
    desenharOnda();
  }

  function desenharOnda() {
    const itens = A.conjunto(est.ts, est.vista);
    const feitas = itens.filter(t => t.feita).length, total = itens.length || 1;
    const frac = feitas / total;
    const svg = $('#onda');
    if (!svg.dataset.pronta) {
      let d = '';
      for (let x = 0; x <= 440; x += 2) d += `${x ? 'L' : 'M'}${x} ${40 + Math.sin(x / 440 * Math.PI * 2 * 22) * 24}`;
      svg.innerHTML = `<path class="base" d="${d}"/><path class="feito" d="${d}"/><circle class="marca" r="6" cx="0" cy="0"/>`;
      svg.dataset.pronta = '1';
    }
    $('.feito', svg).style.clipPath = `inset(0 ${(1 - frac) * 100}% 0 0)`;
    const x = frac * 440, y = 40 + Math.sin(x / 440 * Math.PI * 2 * 22) * 24;
    $('.marca', svg).style.transform = `translate(${x}px, ${y}px)`;
    $('#ondaFeitas').textContent = `${feitas} feitas`;
    $('#ondaTotal').textContent = total;
  }

  function faiscas(el, cor = 'var(--sinal)') {
    if (R.REDUZ) return;
    const r = el.getBoundingClientRect();
    for (let i = 0; i < 12; i++) {
      const f = document.createElement('i');
      f.className = 'faisca';
      f.style.background = cor;
      f.style.left = r.left + r.width / 2 + 'px';
      f.style.top = r.top + r.height / 2 + 'px';
      document.body.append(f);
      const a = Math.random() * Math.PI * 2, d = 24 + Math.random() * 46, s = 2 + Math.random() * 6;
      f.style.width = f.style.height = s + 'px';
      f.animate([{ transform: 'translate(-50%,-50%)', opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(a) * d}px), calc(-50% + ${Math.sin(a) * d + 18}px)) rotate(${Math.random() * 180}deg)`, opacity: 0 }], { duration: 600 + Math.random() * 300, easing: 'cubic-bezier(.2,.8,.3,1)' }).finished.then(() => f.remove());
    }
  }

  function alternar(id) {
    const t = est.ts.find(x => x.id === id);
    if (!t) return;
    t.feita = !t.feita;
    const linha = $(`.tarefa[data-id="${id}"]`);
    if (linha) {
      linha.classList.toggle('feita', t.feita);
      if (t.feita) faiscas($('.check', linha));
    }
    renderContador();
    renderTudoMenosLista();
    if (est.ficha === id) abrirFicha(id, false);
    setTimeout(() => {
      const antes = A.fotografar('#lista .tarefa');
      renderLista();
      A.flip(antes, '#lista .tarefa');
    }, 650);
    R.aviso(t.feita ? 'concluída' : 'reaberta', { acao: 'desfazer', aoAgir: () => alternar(id) });
  }

  const QUANDO = [{ rot: 'hoje · sem hora', f: { pin: true, hora: null, quando: null } }, { rot: 'hoje · 14:00', f: { pin: false, hora: '14:00', quando: null } }, { rot: 'amanhã', f: { pin: false, hora: null, quando: 'amanhã' } }, { rot: 'sem data', f: { pin: false, hora: null, quando: null } }];
  const AREAS = Object.keys(A.NOMES);

  function abrirFicha(id, animar = true) {
    const t = est.ts.find(x => x.id === id);
    if (!t) return;
    est.ficha = id; est.sel = id;
    $$('#lista .tarefa').forEach(l => l.classList.toggle('sel', l.dataset.id === id));
    const f = $('#ficha');
    f.innerHTML = `
      <div class="faixa"><span>tarefa / ${esc(t.id)} · <b data-decifra>${t.feita ? 'concluída' : 'aberta'}</b></span><button class="fechar" data-fechar aria-label="fechar">×</button></div>
      <span class="ficha-area mono" data-entra><i></i>${esc(t.area ? A.NOMES[t.area] : 'inbox')}${t.projeto ? ' · ' + esc(A.PROJETO) : ''}</span>
      <h3 class="ficha-titulo" contenteditable="plaintext-only" spellcheck="false" data-entra>${esc(t.titulo)}</h3>
      <p class="ficha-nota" contenteditable="plaintext-only" data-entra>${esc(t.nota ?? '')}</p>
      <div class="campos" data-entra>
        <button class="campo" data-campo="quando"><span class="mono">quando</span><b>${esc(A.vencimento(t))}</b></button>
        <button class="campo" data-campo="onde"><span class="mono">onde</span><b>${esc(t.area ? A.NOMES[t.area] : 'inbox')}</b></button>
        <button class="campo" data-campo="repete"><span class="mono">repete</span><b>${t.repete ? 'toda semana' : 'não'}</b></button>
        <button class="campo" data-campo="fixar"><span class="mono">fixar no hoje</span><b>${t.pin ? 'sim' : 'não'}</b></button>
      </div>
      <div class="ficha-pe" data-entra>
        <button class="pilula" data-acao="concluir"><span class="pilula-ic">${t.feita ? '↺' : '✓'}</span><span data-rola>${t.feita ? 'Reabrir' : 'Concluir'}</span><span class="mono pilula-hora">x</span></button>
        <button class="circulo" data-acao="duplicar" title="duplicar (d)">⧉</button>
        <button class="circulo" data-acao="excluir" title="excluir (⌫)">⌫</button>
      </div>`;
    R.rola(f);
    $('#t-tarefas').classList.add('com-ficha');
    f.classList.add('aberta');
    f.setAttribute('aria-hidden', 'false');
    if (animar) R.revela(f); else f.classList.add('entrou');
    $('.ficha-titulo', f).addEventListener('input', e => {
      t.titulo = e.target.textContent;
      const l = $(`.tarefa[data-id="${id}"] .titulo`);
      if (l) l.textContent = t.titulo;
    });
    $('.ficha-nota', f).addEventListener('input', e => { t.nota = e.target.textContent; });
  }

  function fecharFicha(silencioso = false) {
    if (!est.ficha && silencioso) return;
    est.ficha = null;
    const f = $('#ficha');
    f.classList.remove('aberta');
    f.setAttribute('aria-hidden', 'true');
    $('#t-tarefas').classList.remove('com-ficha');
  }

  function mudarCampo(campo) {
    const t = est.ts.find(x => x.id === est.ficha);
    if (!t) return;
    const antes = { ...t };
    if (campo === 'quando') {
      const atual = QUANDO.findIndex(q => q.rot === A.vencimento(t));
      Object.assign(t, QUANDO[(atual + 1) % QUANDO.length].f, { atraso: null });
    }
    if (campo === 'onde') t.area = AREAS[(AREAS.indexOf(t.area) + 1) % AREAS.length];
    if (campo === 'repete') t.repete = !t.repete;
    if (campo === 'fixar') t.pin = !t.pin;
    const saiu = !A.conjunto(est.ts, est.vista).some(x => x.id === t.id);
    abrirFicha(t.id, false);
    const b = $(`[data-campo="${campo}"] b`);
    if (b) R.decifra(b, b.textContent, 380);
    renderLista();
    renderTudoMenosLista();
    if (saiu || campo === 'onde') R.aviso(saiu ? `saiu de ${rotVista(est.vista)}` : `movida para ${A.NOMES[t.area]}`, { acao: 'desfazer', aoAgir: () => { Object.assign(t, antes); renderLista(); renderTudoMenosLista(); if (est.ficha) abrirFicha(t.id, false); } });
  }

  function acaoFicha(acao) {
    const t = est.ts.find(x => x.id === est.ficha);
    if (!t) return;
    if (acao === 'concluir') alternar(t.id);
    if (acao === 'duplicar') {
      const c = { ...t, id: `c${++novo}`, feita: false };
      est.ts.splice(est.ts.indexOf(t) + 1, 0, c);
      renderLista(); renderTudoMenosLista(); abrirFicha(c.id);
      R.aviso('duplicada');
    }
    if (acao === 'excluir') {
      const i = est.ts.indexOf(t);
      est.ts.splice(i, 1);
      fecharFicha();
      const antes = A.fotografar('#lista .tarefa');
      renderLista(); A.flip(antes, '#lista .tarefa'); renderTudoMenosLista();
      R.aviso('excluída', { acao: 'desfazer', aoAgir: () => { est.ts.splice(i, 0, t); renderLista(); renderTudoMenosLista(); } });
    }
  }

  function moverSel(passo) {
    const ids = $$('#lista .tarefa').map(l => l.dataset.id);
    if (!ids.length) return;
    let i = ids.indexOf(est.sel);
    i = i < 0 ? 0 : Math.max(0, Math.min(ids.length - 1, i + passo));
    est.sel = ids[i];
    $$('#lista .tarefa').forEach(l => l.classList.toggle('sel', l.dataset.id === est.sel));
    $(`.tarefa[data-id="${est.sel}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    if (est.ficha) abrirFicha(est.sel, false);
  }

  /* ---------- CORPO ---------- */
  function renderAgua(entrada = false) {
    const total = totalAgua();
    R.conta($('#aguaNum'), total, { fmt: litros, de: entrada ? 0 : undefined, dur: entrada ? 1400 : 900 });
    $('#aguaMeta').textContent = `de ${litros(est.meta)}`;
    const tr = $('#aguaTracos'), n = 48, on = Math.round(Math.min(1, total / est.meta) * n);
    if (tr.children.length !== n) tr.innerHTML = Array.from({ length: n }, (_, k) => `<i style="--k:${k}"></i>`).join('');
    [...tr.children].forEach((i, k) => i.classList.toggle('on', k < on));
    $('#aguaCopos').textContent = `${est.copos.length} copos · ${INT.format(total)} ml`;
    $('#ultimaHora').textContent = est.copos.length ? `última ${est.copos[est.copos.length - 1].hora}` : 'nenhum copo';
    grafico(entrada);
    agua.nivel(total / est.meta);
  }

  function grafico(entrada) {
    const svg = $('#aguaGrafico');
    const ini = 6 * 60, fim = 22 * 60, W = 560, H = 140;
    const d = agora(), minAgora = d.getHours() * 60 + d.getMinutes();
    const pts = est.copos.map(c => { const [h, m] = c.hora.split(':').map(Number); return { min: h * 60 + m, ml: c.ml }; }).sort((a, b) => a.min - b.min);
    let linhas = '';
    for (let x = 0; x <= W; x += 4) {
      const min = ini + x / W * (fim - ini);
      const acum = pts.filter(p => p.min <= min).reduce((s, p) => s + p.ml, 0);
      const ideal = (min - ini) / (fim - ini) * est.meta;
      const futuro = min > minAgora;
      const h = futuro ? 6 : Math.max(4, Math.min(1.1, acum / est.meta) * H);
      const cor = futuro ? '#cdc9c1' : acum >= ideal ? 'var(--eletrico)' : '#2a2a2a';
      linhas += `<line x1="${x}" x2="${x}" y1="${H + 6}" y2="${H + 6 - h}" stroke="${cor}" stroke-width="1.4" ${futuro ? 'stroke-dasharray="1 3"' : ''} style="--k:${x / 4}"/>`;
    }
    const xa = Math.max(0, Math.min(W, (minAgora - ini) / (fim - ini) * W));
    svg.innerHTML = `<line x1="0" y1="${H + 6}" x2="${W}" y2="${H + 6 - H * 1}" stroke="var(--tinta)" stroke-width="1" stroke-dasharray="3 4" opacity=".5"/>${linhas}<line x1="${xa}" x2="${xa}" y1="-4" y2="${H + 8}" stroke="var(--sinal)" stroke-width="1.2"/><circle cx="${xa}" cy="-4" r="4" fill="var(--sinal)"/><text x="${xa + 8}" y="0" font-family="Geist Mono" font-size="10" fill="var(--sinal)">AGORA</text><text x="${W}" y="${6 - 8}" text-anchor="end" font-family="Geist Mono" font-size="10" fill="var(--tinta-3)">RITMO IDEAL</text>`;
    if (entrada && !R.REDUZ) $$('line[style]', svg).forEach((l, i) => l.animate([{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }], { duration: 700, delay: i * 4, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'backwards' }));
    $$('line[style]', svg).forEach(l => { l.style.transformOrigin = `0 ${H + 6}px`; l.style.transformBox = 'view-box'; });
  }

  function beber(ml, origem) {
    const c = { hora: hhmm(), ml };
    est.copos.push(c);
    renderAgua();
    renderTudoMenosLista();
    agua.respingo(ml);
    if (origem) faiscas(origem, 'var(--eletrico)');
    R.aviso(`+${ml} ml · ${litros(totalAgua())} l`, { tom: 'agua', acao: 'desfazer', aoAgir: () => { est.copos.splice(est.copos.indexOf(c), 1); renderAgua(); renderTudoMenosLista(); } });
  }

  function criarAgua() {
    const cv = $('#aguaCanvas'), cap = $('#capsula'), ctx = cv.getContext('2d');
    let W = 0, H = 0, dpr = 1, alvo = .6, nivel = 0, vn = 0, amp = 6, inclina = 0, inclinaAlvo = 0;
    const bolhas = Array.from({ length: 26 }, () => ({ x: Math.random(), y: Math.random(), r: 1 + Math.random() * 3, v: .03 + Math.random() * .08 }));
    const ajustar = () => { W = cap.clientWidth; H = cap.clientHeight; dpr = Math.min(2, devicePixelRatio || 1); cv.width = W * dpr; cv.height = H * dpr; };
    new ResizeObserver(ajustar).observe(cap);
    cap.addEventListener('pointermove', e => { const b = cap.getBoundingClientRect(); inclinaAlvo = ((e.clientX - b.left) / b.width - .5) * 40; });
    cap.addEventListener('pointerleave', () => { inclinaAlvo = 0; });
    cap.addEventListener('click', () => beber(250, cap));
    let t0 = performance.now();
    const passo = t => {
      requestAnimationFrame(passo);
      if (rota !== 'corpo' || !W) return;
      const dt = Math.min(.05, (t - t0) / 1000); t0 = t;
      vn += ((alvo - nivel) * 40 - vn * 7) * dt; nivel += vn * dt;
      amp += (6 - amp) * dt * 1.5;
      inclina += (inclinaAlvo - inclina) * dt * 4;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const base = H * (1 - Math.min(1.04, nivel) * .92) - 6;
      const s = t / 1000;
      const onda = (fase, a, f, cor1, cor2) => {
        ctx.beginPath();
        ctx.moveTo(0, H);
        for (let x = 0; x <= W; x += 3) {
          const y = base + Math.sin(x * f + s * 2.2 + fase) * a + Math.sin(x * f * 2.3 - s * 1.4) * a * .35 + (x / W - .5) * inclina;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(W, H);
        ctx.closePath();
        const g = ctx.createLinearGradient(0, base - 20, 0, H);
        g.addColorStop(0, cor1); g.addColorStop(1, cor2);
        ctx.fillStyle = g;
        ctx.fill();
      };
      onda(1.7, amp * .8, .028, 'rgba(120,150,255,.55)', 'rgba(40,70,230,.55)');
      onda(0, amp, .022, 'rgba(70,110,255,.92)', 'rgba(20,40,170,.96)');
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      for (const b of bolhas) {
        b.y -= b.v * dt;
        if (b.y < 0) { b.y = 1; b.x = Math.random(); }
        const y = base + (H - base) * b.y, x = b.x * W + Math.sin(s * 2 + b.y * 10) * 4;
        if (y > base + 6) { ctx.beginPath(); ctx.arc(x, y, b.r, 0, 6.29); ctx.fill(); }
      }
      ctx.strokeStyle = 'rgba(255,255,255,.7)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let x = 0; x <= W; x += 3) {
        const y = base + Math.sin(x * .022 + s * 2.2) * amp + Math.sin(x * .022 * 2.3 - s * 1.4) * amp * .35 + (x / W - .5) * inclina;
        x ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.stroke();
    };
    requestAnimationFrame(passo);
    return { nivel: v => { alvo = v; }, respingo: ml => { amp = 14 + ml / 25; vn += .9; } };
  }
  let agua, painel;

  const ICONES = [
    '<svg viewBox="0 0 24 24"><path d="M4 14h16M6 14l1.5 6h9L18 14M9 10c0-2 1-3 3-3s3 1 3 3M12 4v3"/></svg>',
    '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/></svg>',
    '<svg viewBox="0 0 24 24"><path d="M12 21c-4-3-7-6-7-10a7 7 0 0 1 14 0c0 4-3 7-7 10z"/><path d="M12 8v6M9 11h6"/></svg>',
  ];
  function renderHabitos() {
    const tiles = $('#tiles');
    if (tiles.children.length !== est.habitos.length) {
      tiles.innerHTML = est.habitos.map((h, i) => `<button class="tile t${i % 3}" data-hab="${h.id}" data-entra><i class="tinta"></i><span class="ok">✓</span>${ICONES[i % 3]}<div><b><span class="serie">${h.serie}</span><small>d</small></b><span class="nome">${esc(h.titulo)}</span><span class="mono freq">${esc(h.freq)}</span></div></button>`).join('');
    }
    est.habitos.forEach(h => $(`[data-hab="${h.id}"]`)?.classList.toggle('feito', !!h.feita));
    $('#habConta').textContent = `${habFeitos()}/${est.habitos.length}`;
    const sem = D.semana;
    $('#semanaCab').innerHTML = '<span></span>' + sem.map(d => `<span class="${d.hoje ? 'hoje' : ''}">${d.nome}</span>`).join('');
    const hash = s => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
    $('#semanaHab').innerHTML = est.habitos.map(h => `<div class="hab-linha"><span>${esc(h.titulo)}</span>${sem.map(d => {
      if (d.off > 0) return '<i class="fora"></i>';
      if (d.hoje) return `<i class="hoje ${h.feita ? 'on' : ''}"></i>`;
      return `<i class="${hash(h.id + d.off) % 4 ? 'on' : ''}"></i>`;
    }).join('')}</div>`).join('');
    const rec = est.habitos.reduce((a, b) => b.serie > a.serie ? b : a);
    R.conta($('#recordeNum'), rec.serie);
    $('#recordeNome').textContent = `${rec.titulo} · maior série`;
  }

  function marcarHabito(id, ev) {
    const h = est.habitos.find(x => x.id === id);
    const tile = $(`[data-hab="${id}"]`);
    const b = tile.getBoundingClientRect();
    const tinta = $('.tinta', tile);
    tinta.style.left = (ev ? ev.clientX - b.left : b.width / 2) + 'px';
    tinta.style.top = (ev ? ev.clientY - b.top : b.height / 2) + 'px';
    h.feita = !h.feita;
    h.serie += h.feita ? 1 : -1;
    R.conta($('.serie', tile), h.serie, { de: h.serie + (h.feita ? -1 : 1), dur: 600 });
    if (h.feita) faiscas(tile);
    renderHabitos();
    renderTudoMenosLista();
  }

  /* ---------- DINHEIRO ---------- */
  function desenharMedidor(entrada = false) {
    const svg = $('#medidor');
    const N = 48, cx = 150, cy = 160, r1 = 112, r2 = 142;
    if (!svg.dataset.pronto) {
      svg.setAttribute('viewBox', '0 0 300 170');
      let s = '';
      for (let i = 0; i < N; i++) {
        const a = Math.PI + i / (N - 1) * Math.PI;
        const rr = i % 6 === 0 ? r1 - 8 : r1;
        s += `<line x1="${cx + rr * Math.cos(a)}" y1="${cy + rr * Math.sin(a)}" x2="${cx + r2 * Math.cos(a)}" y2="${cy + r2 * Math.sin(a)}"/>`;
      }
      svg.innerHTML = s;
      svg.dataset.pronto = '1';
    }
    const pct = metasPct(), on = Math.round(Math.min(1, pct / 100) * N);
    const linhas = $$('line', svg);
    linhas.forEach((l, i) => {
      const atraso = entrada ? i * 22 : 0;
      setTimeout(() => { l.classList.toggle('on', i < on); l.classList.toggle('alto', i < on && i >= N * .8); }, atraso);
      if (entrada) l.classList.remove('on', 'alto');
    });
    R.conta($('#metasNum'), pct, { fmt: v => Math.round(v) + '%', de: entrada ? 0 : undefined, dur: entrada ? 1200 : 800 });
  }

  function renderCategorias(entrada = false) {
    $('#categorias').innerHTML = est.metas.map(m => {
      const p = m.gasto / m.meta, on = Math.round(Math.min(1, p) * 20);
      return `<li><span class="mono">${esc(m.cat)}</span><span class="segs">${Array.from({ length: 20 }, (_, k) => `<i style="--k:${k}" class="${entrada ? '' : k < on ? (p >= .9 ? 'on alto' : 'on') : ''}" data-on="${k < on ? (p >= .9 ? 'on alto' : 'on') : ''}"></i>`).join('')}</span><span class="mono">${Math.round(p * 100)}%</span></li>`;
    }).join('');
    if (entrada) requestAnimationFrame(() => setTimeout(() => $$('#categorias i').forEach(i => { i.className = i.dataset.on; }), 300));
  }

  function renderDinheiro(entrada = false) {
    const s = saldo();
    R.conta($('#saldoNum'), Math.floor(Math.abs(s) / 100), { fmt: v => INT.format(Math.round(v)), de: entrada ? 0 : undefined, dur: entrada ? 1500 : 900 });
    $('#saldoCent').textContent = ',' + dois(Math.abs(s) % 100);
    $('#dinEntrou').textContent = '+' + brl(est.entradas);
    $('#dinSaiu').textContent = '−' + brl(est.saidas);
    const d = agora();
    $('#dinMes').textContent = `${dois(d.getMonth() + 1)}.${d.getFullYear()}`;
    const grupos = new Map();
    est.lanc.forEach(l => { if (!grupos.has(l.dia)) grupos.set(l.dia, []); grupos.get(l.dia).push(l); });
    const rotDia = off => { if (off === 0) return 'hoje'; if (off === -1) return 'ontem'; const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() + off); return `${dois(x.getDate())} ${D.MESES[x.getMonth()].slice(0, 3)}`; };
    $('#extrato').innerHTML = [...grupos.keys()].sort((a, b) => b - a).map(off => `<p class="dia-rot">${rotDia(off)}</p>${grupos.get(off).map(l => `<div class="lanc ${l.novo ? 'novo' : ''}"><span class="lanc-ic">${esc(semAcento(l.cat[0]).toUpperCase())}</span><span class="lanc-desc"><b>${esc(l.desc)}</b><span>${esc(l.cat)}</span></span><span class="lanc-valor ${l.valor > 0 ? 'mais' : ''}">${l.valor > 0 ? '+' : '−'}${brl(l.valor)}</span></div>`).join('')}`).join('');
    est.lanc.forEach(l => { delete l.novo; });
  }

  const CATS = ['mercado', 'moradia', 'transporte', 'lazer', 'saúde'];
  let catSel = 'mercado', centavos = 0;
  function abrirLancar() {
    centavos = 0; catSel = 'mercado';
    $('#lancarValor').value = '0,00';
    $('#lancarDesc').value = '';
    $('#lancarCats').innerHTML = CATS.map(c => `<button data-cat="${c}" class="${c === catSel ? 'sel' : ''}">${c}</button>`).join('');
    $('#lancar').classList.add('aberta');
    $('#lancar').setAttribute('aria-hidden', 'false');
    $('#veu').classList.add('ativo');
    setTimeout(() => $('#lancarValor').focus(), 120);
  }
  function fecharLancar() {
    document.activeElement?.blur();
    $('#lancar').classList.remove('aberta');
    $('#lancar').setAttribute('aria-hidden', 'true');
    if (!$('#captura').classList.contains('aberta')) $('#veu').classList.remove('ativo');
  }
  function confirmarLancar() {
    if (!centavos) { $('#lancarValor').animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-8px)' }, { transform: 'translateX(8px)' }, { transform: 'translateX(0)' }], { duration: 300 }); return; }
    const desc = $('#lancarDesc').value.trim() || catSel;
    const l = { id: `l${++novo}x`, dia: 0, desc, cat: catSel, valor: -centavos, novo: true };
    est.lanc.unshift(l);
    est.saidas += centavos;
    const m = est.metas.find(x => x.cat === catSel);
    if (m) m.gasto += centavos;
    fecharLancar();
    renderDinheiro(); desenharMedidor(); renderCategorias(); renderTudoMenosLista();
    R.aviso(`lançado −${brl(centavos)}`, { acao: 'desfazer', aoAgir: () => { est.lanc.splice(est.lanc.indexOf(l), 1); est.saidas -= centavos; if (m) m.gasto -= l.valor * -1; renderDinheiro(); desenharMedidor(); renderCategorias(); renderTudoMenosLista(); } });
  }

  /* ---------- captura ---------- */
  function abrirCaptura() {
    $('#captura').classList.add('aberta');
    $('#captura').setAttribute('aria-hidden', 'false');
    $('#veu').classList.add('ativo');
    setTimeout(() => $('#capturaEntrada').focus(), 80);
    analisarCaptura();
  }
  function fecharCaptura() {
    $('#captura').classList.remove('aberta');
    $('#captura').setAttribute('aria-hidden', 'true');
    $('#capturaEntrada').blur();
    if (!$('#lancar').classList.contains('aberta')) $('#veu').classList.remove('ativo');
  }
  function analisarCaptura() {
    const v = $('#capturaEntrada').value;
    const r = A.analisar(v);
    $('#capturaAnalise').innerHTML = !v.trim() ? '<span>diga quando: <b>hoje</b> · <b>amanhã 9h</b> · <b>sexta</b></span>'
      : r.data ? `<span>título <b>${esc(r.titulo)}</b></span><span class="chip">${esc(A.rotuloData(r))}</span><span>vai para <b>${A.montarCaptura(v).destino}</b></span>` : `<span>título <b>${esc(r.titulo)}</b></span><span>sem data · vai para a <b>inbox</b></span>`;
  }
  function capturar() {
    const v = $('#capturaEntrada').value.trim();
    if (!v) return;
    const t = A.montarCaptura(v);
    t.id = `n${++novo}x`;
    delete t.destino;
    est.ts.unshift(t);
    $('#capturaEntrada').value = '';
    fecharCaptura();
    renderTudo();
    R.aviso(`anotado em ${t.inbox ? 'inbox' : 'hoje'}`, { acao: 'desfazer', aoAgir: () => { est.ts.splice(est.ts.indexOf(t), 1); renderTudo(); } });
  }

  /* ---------- tudo ---------- */
  function renderTudoMenosLista() {
    renderLetreiro();
    renderInicio();
    renderVistas();
    if (rota === 'tarefas') renderContador();
    renderHabitos();
    if (rota === 'dinheiro') renderDinheiro();
    if (rota === 'corpo') agua?.nivel(totalAgua() / est.meta);
  }
  function renderTudo() {
    renderTudoMenosLista();
    if (rota === 'tarefas') renderLista();
    if (rota === 'dinheiro') renderDinheiro(true);
  }

  /* ---------- eventos ---------- */
  document.addEventListener('click', e => {
    const irPara = e.target.closest('[data-ir]');
    if (irPara) { ir(irPara.dataset.ir, { origem: irPara.closest('.mod') }); return; }
    if (e.target.closest('[data-capturar]')) { abrirCaptura(); return; }
    const vista = e.target.closest('[data-vista]');
    if (vista) { est.vista = vista.dataset.vista; est.sel = null; fecharFicha(); renderVistas(); renderLista(true); return; }
    const check = e.target.closest('[data-check]');
    if (check) { alternar(check.closest('.tarefa').dataset.id); return; }
    const linha = e.target.closest('#lista .tarefa');
    if (linha) { abrirFicha(linha.dataset.id); return; }
    if (e.target.closest('[data-fechar]')) { fecharFicha(); return; }
    const campo = e.target.closest('[data-campo]');
    if (campo) { mudarCampo(campo.dataset.campo); return; }
    const acao = e.target.closest('[data-acao]');
    if (acao) { acaoFicha(acao.dataset.acao); return; }
    const ml = e.target.closest('[data-ml]');
    if (ml) { beber(+ml.dataset.ml, ml); return; }
    const hab = e.target.closest('[data-hab]');
    if (hab) { marcarHabito(hab.dataset.hab, e); return; }
    const cat = e.target.closest('[data-cat]');
    if (cat) { catSel = cat.dataset.cat; $$('#lancarCats button').forEach(b => b.classList.toggle('sel', b === cat)); return; }
    if (e.target.id === 'veu') { fecharCaptura(); fecharLancar(); }
  });
  $('#abrirLancar').addEventListener('click', abrirLancar);
  $('#abrirAjuste').addEventListener('click', () => R.aviso('ajuste abre a conferência da conta'));
  $('#lancarCancelar').addEventListener('click', fecharLancar);
  $('#lancarOk').addEventListener('click', confirmarLancar);
  $('#lancarValor').addEventListener('input', e => {
    centavos = Math.min(99999999, +(e.target.value.replace(/\D/g, '') || 0));
    e.target.value = NUM.format(centavos / 100);
  });
  $('#lancar').addEventListener('keydown', e => { if (e.key === 'Enter') confirmarLancar(); });
  $('#capturaEntrada').addEventListener('input', analisarCaptura);
  $('#capturaEntrada').addEventListener('keydown', e => { if (e.key === 'Enter') capturar(); });

  document.addEventListener('keydown', e => {
    const digitando = e.target.closest?.('input, [contenteditable]');
    if (e.key === 'Escape') {
      if ($('#captura').classList.contains('aberta')) return fecharCaptura();
      if ($('#lancar').classList.contains('aberta')) return fecharLancar();
      if (est.ficha) return fecharFicha();
      if (digitando) e.target.blur();
      return;
    }
    if (digitando || e.metaKey || e.ctrlKey || e.altKey) return;
    if (/^[1-4]$/.test(e.key)) { ir(ROTAS[+e.key - 1]); return; }
    if (e.key === 'n') { e.preventDefault(); abrirCaptura(); return; }
    if (rota === 'tarefas') {
      if (e.key === 'ArrowDown' || e.key === 'j') { e.preventDefault(); moverSel(1); }
      if (e.key === 'ArrowUp' || e.key === 'k') { e.preventDefault(); moverSel(-1); }
      if (e.key === 'Enter' && est.sel) abrirFicha(est.sel);
      if ((e.key === 'x' || e.key === 't') && est.sel) alternar(est.sel);
      if (e.key === 'd' && est.ficha) acaoFicha('duplicar');
      if ((e.key === 'Backspace' || e.key === 'Delete') && est.ficha) acaoFicha('excluir');
    }
    if (rota === 'corpo' && (e.key === 'a' || e.key === '+')) beber(250, $('#capsula'));
    if (rota === 'dinheiro' && e.key === 'l') { e.preventDefault(); abrirLancar(); }
  });

  /* ---------- abertura ---------- */
  function linhasBoot() {
    const hex = Math.random().toString(16).slice(2, 10);
    return [
      'anota/os r11 · <b>sprawl</b>',
      'montando banco local ............ ok',
      'fila de sync · 0 pendentes',
      `cursor do servidor · 0x${hex}`,
      `tarefas · ${doDia().length} no dia · ${atrasadas()} atrasadas`,
      `hábitos · ${est.habitos.length} para hoje`,
      `água · ${litros(totalAgua())} de ${litros(est.meta)} l`,
      `dinheiro · metas em ${metasPct()}%`,
      'sintonizando canal ........... <b>ok</b>',
    ];
  }
  function abrir(rapida = false) {
    $$('.tela').forEach(t => t.classList.remove('entrou'));
    R.abertura({ linhas: linhasBoot(), rapida, aoTerminar: () => entrar(rota) });
  }

  /* ---------- início ---------- */
  R.rola(document);
  R.ponteiroVidro();
  R.magnetico(document);
  logo();
  agua = criarAgua();
  painel = criarPainel();
  const inicial = location.hash.slice(1);
  if (ROTAS.includes(inicial)) {
    rota = inicial;
    document.body.dataset.rota = rota;
    $$('.tela').forEach(t => { t.hidden = t.dataset.tela !== rota; });
  }
  renderTudo();
  if (rota === 'dinheiro') desenharMedidor();
  requestAnimationFrame(marcarNav);
  document.fonts.ready.then(marcarNav);
  addEventListener('resize', marcarNav);
  relogio();
  setInterval(relogio, 1000);
  $('#repetir').addEventListener('click', () => abrir());
  const params = new URLSearchParams(location.search);
  if (params.has('sem-abertura')) entrar(rota); else abrir();
})();
