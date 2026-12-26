window.D = {
  areas: [{ id: 'trabalho', nome: 'Trabalho' }, { id: 'pessoal', nome: 'Pessoal' }, { id: 'casa', nome: 'Casa' }, { id: 'curso', nome: 'Aprendizado' }],
  tarefas: [
    { id: 't1', t: 'Enviar o relatório do trimestre', area: 'trabalho', em: -2, min: 25, adiou: 3 },
    { id: 't2', t: 'Revisão semanal', area: 'pessoal', em: -1, min: 25, repete: 'semanal' },
    { id: 't3', t: 'Ligar para o banco', area: 'pessoal', em: 0, hora: '15:30', min: 10, nota: 'Perguntar da tarifa do cartão.' },
    { id: 't4', t: 'Revisar a proposta do cliente', area: 'trabalho', em: 0, hora: '16:30', min: 45 },
    { id: 't5', t: 'Academia', area: 'pessoal', em: 0, hora: '18:30', min: 60, repete: 'semanal' },
    { id: 't6', t: 'Comprar pilhas', area: 'casa', em: 0, min: 10 },
    { id: 't7', t: 'Responder os e-mails', area: 'trabalho', em: 0, hora: '09:00', min: 25, ok: true },
    { id: 't8', t: 'Lavar a louça', area: 'casa', em: 0, min: 10, ok: true },
    { id: 't9', t: 'Marcar o dentista', area: 'pessoal', em: 1, min: 10 },
    { id: 't10', t: 'Lição 4 do curso', area: 'curso', em: 3, min: 45 },
    { id: 't11', t: 'Trocar o filtro de água', area: 'casa', em: 4, min: 10 },
    { id: 't12', t: 'Ideia de presente para a Lia', em: null, inbox: true, min: 10 },
    { id: 't13', t: 'Ver passagens para julho', em: null, inbox: true, min: 25 },
    { id: 't14', t: 'Trocar a senha do wi-fi', em: null, inbox: true, min: 10 },
    { id: 't15', t: 'Organizar as fotos do ano', area: 'pessoal', em: null, min: 45 }
  ],
  agenda: [{ h: '10:00', fim: '11:00', t: 'Reunião do time' }, { h: '15:00', fim: '15:15', t: 'Conversa rápida' }],
  goles: [{ h: '08:10', ml: 250 }, { h: '10:30', ml: 250 }, { h: '12:50', ml: 500 }], meta: 2000,
  habitos: [
    { id: 'h1', nome: 'Ler 20 minutos', serie: 6, sem: [1, 1, 1, 1, 1, 1, 0], ic: 'M4 5c3-1 6-1 8 1 2-2 5-2 8-1v13c-3-1-6-1-8 1-2-2-5-2-8-1z M12 6v13' },
    { id: 'h2', nome: 'Alongar', serie: 4, sem: [0, 0, 0, 1, 1, 1, 1], ic: 'M12 4a2 2 0 1 0 .1 0 M12 8v7 M5 10l7 1 7-1 M12 15l-4 6 M12 15l4 6' },
    { id: 'h3', nome: 'Tomar remédio', serie: 1, sem: [0, 1, 1, 0, 0, 1, 0], ic: 'M7 13l6-6a4 4 0 0 1 6 6l-6 6a4 4 0 0 1-6-6z M10 10l6 6' }
  ],
  contas: [{ id: 'conta', nome: 'Conta', v: 128410 }, { id: 'vale', nome: 'Vale', v: 28760 }, { id: 'reserva', nome: 'Reserva', v: 300000 }],
  cats: ['mercado', 'restaurante', 'transporte', 'lazer', 'saúde', 'moradia'],
  metas: { mercado: 45000, transporte: 20000, restaurante: 24000, lazer: 20000 },
  gastos: [
    { d: 3, t: 'academia', c: 'saúde', v: -9900 }, { d: 5, t: 'salário', c: 'salário', v: 420000 }, { d: 6, t: 'mercado do mês', c: 'mercado', v: -21240 }, { d: 8, t: 'luz', c: 'moradia', v: -18000 },
    { d: 10, t: 'aluguel', c: 'moradia', v: -110000 }, { d: 11, t: 'uber dividido', c: 'transporte', v: -4700, deve: ['Rui', 2350] }, { d: 12, t: 'jantar', c: 'restaurante', v: -6400 }, { d: 13, t: 'farmácia', c: 'saúde', v: -3165 },
    { d: 14, t: 'ingresso', c: 'lazer', v: -9000, deve: ['Lia', 9000] }, { d: 15, t: 'passe do mês', c: 'transporte', v: -15000 }, { d: 16, t: 'feira', c: 'mercado', v: -14590 }, { d: 17, t: 'padaria', c: 'restaurante', v: -1850, conta: 'vale' },
    { d: 18, t: 'almoço do time', c: 'restaurante', v: -14380, deve: ['Rui', 14380] }, { d: 18, t: 'cinema', c: 'lazer', v: -5200 }
  ],
  fixas: [
    { id: 'f1', d: 3, t: 'academia', v: -9900, on: true }, { id: 'f2', d: 5, t: 'salário', v: 420000, on: true }, { id: 'f3', d: 8, t: 'luz', v: -18000, on: true, tarefa: true },
    { id: 'f4', d: 10, t: 'aluguel', v: -110000, on: true }, { id: 'f5', d: 28, t: 'internet', v: -11990, on: true, tarefa: true }, { id: 'f6', d: 30, t: 'streaming', v: -3990, on: true }
  ],
  meses: [['jul', 178200], ['ago', 187840], ['set', 183600], ['out', 179440], ['nov', 175180]],
  compras: [{ id: 'c1', t: 'leite', q: '2' }, { id: 'c2', t: 'arroz', q: '2 kg' }, { id: 'c3', t: 'banana' }, { id: 'c4', t: 'pão de forma' }, { id: 'c5', t: 'café', pego: true }]
};
