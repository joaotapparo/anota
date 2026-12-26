(() => {
  if (innerWidth <= 500) { location.replace(`app.html${location.search}${location.hash}`); return; }
  const G = [
    ['começo', [['abertura', 'Abertura', 'A estrela abre e pousa', ['A mesma prancheta do web, redesenhada em pé.', 'No fim, a estrela voa para o centro da barra e vira o botão de anotar.', 'Um toque pula.']], ['entrada', 'Entrada', 'Só na primeira vez', ['Pede o token e guarda no iPhone.']]]],
    ['telas', [
      ['inicio', 'Início', 'A próxima coisa, em cima de tudo', ['Mesma ordem do web, em uma coluna: número, DNA, semana e lista.', 'Toque no DNA para anotar naquela hora.', 'Arraste uma tarefa para a direita para concluir, para a esquerda para amanhã.', 'Ao descer, os botões saem da frente e a próxima tarefa fica no topo.']],
      ['cronometro', 'Cronômetro', 'Uma coisa de cada vez', ['Toma o número gigante, em cereja, porque é o agora.', 'O tempo aparece também na ilha e na tela bloqueada.']],
      ['tarefas', 'Tarefas', 'As engrenagens giram com você', ['Toque numa engrenagem para ver só aquela área.', 'O botão principal é “E agora?”, porque anotar já está na estrela.', '“Se eu tiver” abre a sugestão que cabe no tempo.']],
      ['tarefas/inbox', 'Inbox', 'Um toque dá um lugar', ['As áreas aparecem embaixo de cada nota. Sem abrir nada.']],
      ['tarefas/compras', 'Compras', 'A cesta enche no mercado', ['Toque no item, na lista ou no desenho, e ele cai na cesta.']],
      ['corpo', 'Corpo', 'A garrafa na altura do polegar', ['Toque na garrafa ou no botão para beber.', 'Os hábitos vêm logo abaixo, e os quadradinhos corrigem um dia passado.']]]],
    ['dinheiro', [
      ['dinheiro', 'Extrato', 'O tambor gira com o dedo', ['Arraste o tambor e a lista vai até o dia.', 'Toque numa conta para filtrar.']],
      ['dinheiro/gastos', 'Para onde vai', 'A torre continua a mesma', ['Descendo: comparação, cortes, metas e os meses.', 'Cortar afina a moeda na hora.']],
      ['dinheiro/previsao', 'Previsão', 'E se eu gastar?', ['Os botões somam um gasto e o relevo afunda.']],
      ['dinheiro/receber', 'A receber', 'Quem deve e há quanto tempo', ['“Devolveu” acerta a pessoa toda; “recebi”, um gasto.']],
      ['dinheiro/fixas', 'Contas fixas', 'O cano do mês', ['Toque no registro ou na chave para desligar uma conta.']]]],
    ['folhas', [
      ['folha/captura', 'Anotar', 'A estrela abre em qualquer tela', ['O texto é lido enquanto você digita.', 'Tente “dentista amanhã 9h #pessoal” ou “mercado 45,90”.']],
      ['folha/lancar', 'Lançar', 'Valor, categoria, pronto', ['O valor entra da direita para a esquerda.']],
      ['folha/tarefa', 'Ficha da tarefa', 'Tudo em opções de toque', ['Puxe pela borda de cima para fechar.', '“Outro dia” abre o calendário.']],
      ['folha/dia', 'Plano do dia', 'No máximo três coisas', ['Conta com a sua agenda, que só o iPhone lê.', 'As três opções ficam na mesma folha.']],
      ['folha/saida', 'Adiada demais', 'Quatro saídas', ['Aparece ao adiar pela quarta vez.']],
      ['folha/busca', 'Buscar', 'Tudo num campo só', ['A lupa fica no topo de toda tela, porque aqui não há a tecla /.']],
      ['folha/ajustes', 'Ajustes', 'Avisos e sincronização', ['A aparência fica aqui: automática, clara ou escura.', 'Automática segue o iPhone.', 'Mostra até quando o app vale.']]]],
    ['fora do app', [['bloqueio', 'Tela bloqueada', 'Terminar sem abrir', ['Cronômetro, avisos e os três atalhos do topo.']], ['widgets', 'Widgets', 'Marcar da tela de início', ['Hábitos, gasto do mês e hoje.']], ['semrede', 'Sem rede', 'Nada trava', ['A mudança fica guardada e uma linha avisa quantas faltam enviar.']]]]
  ];
  const T = G.flatMap(g => g[1]), el = i => document.getElementById(i), q = el('quadro');
  el('indice').innerHTML = `<h1>Anota no escuro</h1><div class="temas">${[['claro', 'claro'], ['escuro', 'escuro'], ['auto', 'automático']].map(([k, n]) => `<button data-tema-modo="${k}">${n}</button>`).join('')}</div>${G.map(([n, l]) => `<p class="mono">${n}</p>${l.map(([h, t]) => `<button data-h="${h}">${t}</button>`).join('')}`).join('')}`;
  let i = 0;
  const mostra = n => { i = n; const [h, t, f, l] = T[n]; document.querySelectorAll('[data-h]').forEach(b => { const on = b.dataset.h === h; b.classList.toggle('on', on); on ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'); }); el('nota').innerHTML = `<p class="mono">${t}</p><h2>${f}</h2><ul>${l.map(x => `<li>${x}</li>`).join('')}</ul><p class="mono">setas ← → trocam de tela<br>toque no aparelho, ele responde</p>`; };
  const vai = n => { mostra((n + T.length) % T.length); history.replaceState(null, '', `#${T[i][0]}`); q.contentWindow.postMessage({ ir: T[i][0] }, '*'); };
  el('indice').addEventListener('click', e => { const b = e.target.closest('[data-h]'); if (b) vai(T.findIndex(t => t[0] === b.dataset.h)); });
  addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); vai(i + d); } });
  addEventListener('message', e => { const h = e.data?.tela; if (!h) return; const m = { 'dinheiro/extrato': 'dinheiro', 'tarefas/hoje': 'tarefas' }[h] ?? h, n = T.findIndex(t => t[0] === m); if (n >= 0 && !(m === 'inicio' && ['semrede', 'abertura'].includes(T[i][0]))) mostra(n); });
  const cabe = () => el('fone').style.setProperty('--e', Math.min(1, (innerHeight - 28) / 880).toFixed(4)); cabe(); addEventListener('resize', cabe);
  const ini = Math.max(0, T.findIndex(t => `#${t[0]}` === location.hash)); mostra(ini); q.src = `app.html?tema=${window.TEMA.modo()}#${T[ini][0]}`;
})();
