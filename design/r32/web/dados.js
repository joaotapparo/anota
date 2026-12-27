window.F32 = (id, g, nome, quando, tarefas, mais = {}) => ({ id, g, nome, quando, on: false, comp: 0, ...mais, tarefas: tarefas.map(t => { const [txt, alvo, tem] = t.split('|'); return { txt, alvo: +(alvo ?? 1), tem: mais.on ? +(alvo ?? 1) : +(tem ?? 0) }; }) });
window.TROCA32 = { entrevista: { txt: '30 vagas extras + 1 simulada', max: 3 }, aceito: { txt: '2 duplicados ou 1 estudo extra', max: 3 } };
window.D32 = (() => {
  const f = window.F32, { entrevista, aceito } = window.TROCA32, feito = { on: true };
  return {
    hoje: '2027-01-18', mandadas: 12, semana: 40, antes: 56, seca: 20, barras: [[0, '28 dez'], [14, '4 jan'], [42, '11 jan']], maxReq: 12,
    tris: [
      { nome: 'jan a mar', titulo: 'mostrar o que existe', inicio: '2027-01-01', fim: '31 mar', meses: 3, pronto: 'você apresenta um projeto sem anotações', passos: [
        f('a1', 0, 'currículo novo', 'feito', ['escrever', 'revisar'], feito), f('a2', 0, 'página de projetos', 'feito', ['publicar'], feito),
        f('a3', 1, 'primeiras vagas', '22 jan', ['Aurora Pay', 'Norte Frete', 'Casa Lume', 'Banco Ipê']), f('a4', 0, 'três estudos', '28 fev', ['estudos publicados|3|1', 'pedir uma revisão']),
        f('a5', 0, 'treinar a apresentação', 'mar', ['gravar uma vez', 'refazer sem anotações']), f('a6', 0, 'curso de APIs', 'mar', ['aulas|8|3', 'laboratório final']),
        f('a7', 1, 'constância nas vagas', 'mar', ['semanas com a meta batida|9|2']), f('a8', 1, '4 entrevistas', 'mar', ['entrevistas|4|1'], { troca: entrevista })] },
      { nome: 'abr a jun', titulo: 'código', inicio: '2027-04-01', fim: '30 jun', meses: 3, pronto: 'outra pessoa consegue usar a ferramenta', passos: [f('b1', 0, 'prova da certificação', '20 mai', ['laboratórios prontos', 'marcar a prova', 'fazer a prova']), f('b2', 0, 'ferramenta pública', '30 jun', ['testes', 'instruções', 'publicar']), f('b3', 0, 'relatórios enviados', 'jun', ['relatórios|8']), f('b4', 0, '2 relatórios aceitos', 'jun', ['aceitos|2'], { troca: aceito }), f('b5', 1, '5 entrevistas', '30 jun', ['entrevistas|5'], { troca: entrevista })] },
      { nome: 'jul a set', titulo: 'nuvem', inicio: '2027-07-01', fim: '30 set', meses: 3, pronto: 'um projeto roda na nuvem com acesso mínimo', passos: [f('c1', 0, 'laboratório de nuvem', 'ago', ['acessos', 'contêineres']), f('c2', 0, 'revisar projetos abertos', 'set', ['projetos|3']), f('c3', 0, 'relatórios em apps', 'set', ['relatórios|10']), f('c4', 1, 'entrevistas simuladas', 'set', ['simuladas|2'])] },
      { nome: 'out a dez', titulo: 'candidatura forte', inicio: '2027-10-01', fim: '15 dez', meses: 3, pronto: 'proposta na mão', passos: [f('d1', 0, 'palestra em um encontro', 'nov', ['enviar proposta', 'apresentar']), f('d2', 1, 'empresas do topo', 'out', ['candidaturas|5']), f('d3', 1, 'simulado em inglês', 'nov', ['fazer um']), f('d4', 1, '6 entrevistas', 'dez', ['entrevistas|6'], { troca: entrevista })] },
    ],
    metas: [['candidaturas', 68, 1200, 0], ['entrevistas', 1, 24, 1], ['relatórios', 2, 40, 1], ['estudos', 1, 8, 1]],
    vagas: [
      { id: 'v1', nome: 'Aurora Pay', cargo: 'segurança de aplicativos, pleno', nota: 8.5, prazo: 'fecha qua', perto: true, modo: 'remoto', obs: 'pede prática com apps; aceita quem vem de infra', fase: 0 },
      { id: 'v2', nome: 'Norte Frete', cargo: 'operações de segurança, júnior', nota: 8.1, prazo: '29 jan', modo: 'remoto', obs: 'júnior, com mentoria', fase: 0 },
      { id: 'v3', nome: 'Casa Lume', cargo: 'analista de vulnerabilidades', nota: 7.4, prazo: '1 fev', modo: 'híbrido', obs: 'perto do que você já faz', fase: 0 },
      { id: 'v4', nome: 'Banco Ipê', cargo: 'segurança de nuvem, pleno', nota: 6.7, prazo: 'sem prazo', modo: 'híbrido', obs: 'pede nuvem e contêineres', fase: 0 },
      { id: 'v5', nome: 'Vértice', cargo: 'consultoria, pleno', nota: 7.1, prazo: 'há 3 dias', modo: 'remoto', obs: 'fila de talentos', fase: 1 },
      { id: 'v6', nome: 'Mapa Azul', cargo: 'segurança de aplicativos, júnior', nota: 6.9, prazo: 'há 9 dias', modo: 'remoto', obs: 'conversa marcada para sexta', fase: 2 },
    ],
    reqs: [['r1', 'estudo de Android', 9, 1], ['r2', 'contêineres', 8, 0], ['r3', 'código no CI', 7, 0], ['r4', 'testes em API', 11, 1], ['r5', 'nuvem', 10, 1], ['r6', 'automação em Python', 12, 2], ['r7', 'vulnerabilidades', 10, 2], ['r8', 'inglês', 6, 2]],
    entra: [['v1', [0, 3, 5]], ['v2', [4, 6, 5]], ['v3', [6, 7, 5]], ['v4', [1, 4, 6]]],
    certs: [['ofensiva', 17], ['de entrada', 12], ['web', 7]],
  };
})();
