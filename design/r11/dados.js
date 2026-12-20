window.Anota10 = (() => {
  'use strict';
  const A = window.Anota;
  const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  const LONGOS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const NUM = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const brl = c => `R$ ${NUM.format(Math.abs(c) / 100)}`;
  const litros = ml => (ml / 1000).toFixed(2).replace('.', ',');
  const dois = n => String(n).padStart(2, '0');

  const agora = new Date();
  const ds = agora.getDay();
  const data = { dia: agora.getDate(), mes: agora.getMonth(), ano: agora.getFullYear(), diaSemana: ds, longa: `${LONGOS[ds]}, ${agora.getDate()} de ${MESES[agora.getMonth()]}`, curta: `${DIAS[ds]}, ${dois(agora.getDate())} ${MESES[agora.getMonth()].slice(0, 3)}` };

  const ts = A.dados();
  const doDia = A.conjunto(ts, 'hoje');
  const tarefas = {
    abertas: doDia.filter(t => !t.feita),
    feitas: doDia.filter(t => t.feita),
    atrasadas: doDia.filter(t => !t.feita && t.atraso).length,
    inbox: A.abertos(ts, 'inbox'),
  };

  const HABITOS_BASE = [
    { id: 'h1', titulo: 'lavar louça', freq: { tipo: 'diaria' }, serie: 6 },
    { id: 'h2', titulo: 'meditar 10 min', freq: { tipo: 'diaria' }, serie: 12 },
    { id: 'h3', titulo: 'treino de força', freq: { tipo: 'semanal', dias: [1, 3, 5] }, serie: 2 },
    { id: 'h4', titulo: 'lavar roupa', freq: { tipo: 'semanal', dias: [3, 6] }, serie: 1 },
    { id: 'h5', titulo: 'regar plantas', freq: { tipo: 'intervalo', n: 3, ultimo: -5 }, serie: 3 },
    { id: 'h6', titulo: 'estudar swift', freq: { tipo: 'intervalo', n: 2, ultimo: -1 }, serie: 4 },
  ];
  const cabe = h => h.freq.tipo === 'diaria' || (h.freq.tipo === 'semanal' ? h.freq.dias.includes(ds) : -h.freq.ultimo >= h.freq.n);
  const rotuloFreq = f => f.tipo === 'diaria' ? 'todo dia' : f.tipo === 'semanal' ? f.dias.map(d => DIAS[d]).join(' · ') : `a cada ${f.n} dias`;
  const habitos = HABITOS_BASE.filter(cabe).map(h => ({ id: h.id, titulo: h.titulo, freq: rotuloFreq(h.freq), serie: h.serie, feita: false }));

  const AGUA_AMOSTRA = { [-3]: [2.25, '2/4', '2/4'], [-2]: [1.00, '1/1', '1/1'], [-1]: [1.75, '2/4', '2/4'] };
  const semana = [-3, -2, -1, 0, 1, 2, 3].map(off => {
    const d = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + off);
    const hoje = off === 0;
    const [l, h, t] = hoje ? [1.25, `${habitos.filter(x => x.feita).length}/${dois(habitos.length)}`, `${dois(tarefas.feitas.length)}/${dois(doDia.length)}`] : (AGUA_AMOSTRA[off] ?? [0, '00/00', '00/00']);
    return { off, nome: DIAS[d.getDay()], dia: dois(d.getDate()), litros: l, habitos: h, tarefas: t, hoje };
  });

  const agua = { meta: 2000, copo: 250, copos: [{ hora: '07:30', ml: 250 }, { hora: '09:40', ml: 500 }, { hora: '12:15', ml: 500 }] };
  const totalAgua = () => agua.copos.reduce((s, c) => s + c.ml, 0);

  const dinheiro = {
    entradas: 750000,
    saidas: 468210,
    metas: [
      { cat: 'moradia', gasto: 225000, meta: 250000 },
      { cat: 'transporte', gasto: 27000, meta: 60000 },
      { cat: 'mercado', gasto: 125660, meta: 140000 },
      { cat: 'lazer', gasto: 40550, meta: 50000 },
    ],
    lancamentos: [{ desc: 'feira da manhã', valor: -9535 }, { desc: 'condomínio', valor: -45000 }, { desc: 'consulta', valor: -30000 }, { desc: 'salário', valor: 750000 }],
  };
  dinheiro.saldo = dinheiro.entradas - dinheiro.saidas;
  dinheiro.metasPct = Math.round(dinheiro.metas.reduce((s, m) => s + m.gasto, 0) / dinheiro.metas.reduce((s, m) => s + m.meta, 0) * 100);

  const agenda = tarefas.abertas.filter(t => t.hora).map(t => ({ hora: t.hora, titulo: t.titulo }));

  return { DIAS, LONGOS, MESES, brl, litros, dois, data, tarefas, habitos, semana, agua, totalAgua, dinheiro, agenda, NOMES: A.NOMES };
})();
