(() => {
  'use strict';
  const D = window.Anota10;
  const T = D.tarefas, nH = D.habitos.filter(h => !h.feita).length;
  const itens = [
    `<b>${T.abertas.length}</b> tarefas para hoje`, `<b>${nH}</b> hábitos em aberto`, `<b>${D.litros(D.totalAgua())} L</b> de água`, `saldo de <b>${D.brl(D.dinheiro.saldo)}</b>`, `metas em <b>${D.dinheiro.metasPct}%</b>`,
  ];
  const fita = document.getElementById('tickerFita');
  fita.innerHTML = (itens.map(t => `<span>${t}</span>`).join('')).repeat(4);
})();
