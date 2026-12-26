import Foundation
import GRDB
import Testing
@testable import AnotaKit

private let ts = "2026-01-01T00:00:00.000Z"

private func regra(_ id: String, dia: Int = 28, tipo: TipoLancamento = .saida, centavos: Int = 1000, tarefa: Bool = false) -> Recorrente {
    Recorrente(id: id, description: "x", amountCents: centavos, kind: tipo, accountId: "c", categoryId: nil, frequency: "monthly", dayOfMonth: dia, dayOfWeek: nil, month: nil, startDay: "2026-01-01", endDay: nil, active: true, asTask: tarefa, createdAt: ts, updatedAt: ts, deletedAt: nil)
}

private func lanc(_ dia: String, _ centavos: Int, categoria: String? = nil, tipo: TipoLancamento = .saida, devedor: String? = nil) -> Lancamento {
    Lancamento(id: uuidv7(doIso(ts)!), accountId: "c", categoryId: categoria, kind: tipo, amountCents: centavos, description: "x", day: dia, reimbursableBy: devedor, createdAt: ts, updatedAt: ts)
}

@Suite("Análises")
struct AnalisesTests {
    private struct Fixture: Decodable {
        struct Nome: Decodable { let id: String; let name: String }
        struct Lido: Decodable { let kind: TipoLancamento; let amount_cents: Int; let description: String; let category_id: String?; let account_id: String?; let day: String }
        struct Caso: Decodable { let frase: String; let lido: Lido? }
        let hoje: String; let categorias: [Nome]; let contas: [Nome]; let casos: [Caso]
    }

    @Test("lê o gasto falado exatamente como as fixtures do TypeScript")
    func gastos() throws {
        let url = URL(fileURLWithPath: #filePath).deletingLastPathComponent().appending(path: "../../../../../packages/shared/fixtures/gastos.json").standardized
        let f = try JSONDecoder().decode(Fixture.self, from: Data(contentsOf: url))
        for c in f.casos {
            let lido = lerGasto(c.frase, categorias: f.categorias.map { ($0.id, $0.name) }, contas: f.contas.map { ($0.id, $0.name) }, hoje: f.hoje)
            let esperado = c.lido.map { GastoFalado(kind: $0.kind, amountCents: $0.amount_cents, description: $0.description, categoryId: $0.category_id, accountId: $0.account_id, day: $0.day) }
            #expect(lido == esperado, "\(c.frase)")
        }
    }

    @Test("previsão soma o que falta cair e ignora o que já entrou")
    func previsao() {
        var d = DadosDinheiro()
        d.contas = [Conta(id: "c", name: "Conta", createdAt: ts, updatedAt: ts)]
        d.recorrentes = [regra("a"), regra("b", dia: 30, tipo: .entrada, centavos: 5000), regra("c", dia: 26), regra("d", dia: 10), regra("e", dia: 10, centavos: 700, tarefa: true)]
        var feito = lanc("2026-12-20", 1000)
        feito.recurringId = "c"
        feito.recurringPeriod = "2026-12"
        d.lancamentos = [lanc("2026-12-01", 101000, tipo: .entrada), feito]
        let p = d.prever(hoje: "2026-12-24")
        #expect(p.itens.map(\.recorrente.id) == ["e", "a", "b"])
        #expect(p.ate == "2026-12-31" && p.entradasCents == 5000 && p.saidasCents == 1700 && p.saldoCents == 103300)
        #expect(vencimentos(regra("v", dia: 2), de: "2026-12-29", ate: "2027-01-03").map(\.vencimento) == ["2027-01-02"])
    }

    @Test("comparação vai só até o mesmo dia do mês passado")
    func comparacao() {
        var d = DadosDinheiro()
        d.lancamentos = [lanc("2026-12-10", 300, categoria: "m"), lanc("2026-11-09", 100, categoria: "m"), lanc("2026-11-25", 999, categoria: "m"), lanc("2026-11-05", 1000, categoria: "z"), lanc("2026-12-02", 50, devedor: "alguém")]
        let c = d.comparar(mes: "2026-12", hoje: "2026-12-24")
        #expect(c.total == Par(atual: 300, anterior: 1100) && c.ateODia == 24)
        #expect(c.categorias.map(\.categoria) == ["z", "m"])
        #expect(d.aReceber.count == 1 && d.devedores == ["alguém"])
    }

    @Test("resumo da semana e busca leem o banco local")
    func semanaEBusca() async throws {
        let a = try Ambiente()
        let conta = try await a.repo.criarConta("Conta")
        let mercado = try await a.repo.criarCategoria("Mercado")
        try await a.repo.lancar(conta: conta.id, categoria: mercado.id, tipo: .saida, centavos: 500, descricao: "Pão francês", dia: "2026-12-16")
        try await a.repo.lancar(conta: conta.id, categoria: nil, tipo: .saida, centavos: 900, descricao: "táxi", dia: "2026-12-08")
        let t = try await a.repo.capturar("Pagar condomínio hoje")
        try await a.repo.concluir(t.id)
        let r = try await a.banco.escritor.read { try Vistas.semana($0, hoje: "2026-12-17", offset: -180) }
        #expect(r.de == "2026-12-14" && r.tarefas == Par(atual: 1) && r.gastos == Par(atual: 500, anterior: 900))
        #expect(r.maiorCategoria == mercado.id && r.maiorCents == 500)
        let achou = try await a.banco.escritor.read { db in try ["condominio", "PAO", "mercado", "nada disso", " "].map { try Vistas.buscar(db, $0) } }
        #expect(achou[0].tarefas.count == 1 && achou[1].lancamentos.count == 1 && achou[2].lancamentos.count == 1)
        #expect(achou[3].vazio && achou[4].vazio)
    }

    @Test("lista de compras: anota vários, marca, fecha e desfaz, e chega ao servidor")
    func compras() async throws {
        let a = try Ambiente()
        let itens = try await a.repo.anotarCompras("leite, 2 kg de arroz, 1,5l suco\n3x sabão; café")
        #expect(itens.map(\.title) == ["leite", "arroz", "suco", "sabão", "café"])
        #expect(itens.map(\.quantity) == ["", "2 kg", "1,5l", "3x", ""])
        try await a.repo.marcarCompra(itens[0].id, true)
        let fechados = try await a.repo.fecharCompras()
        #expect(fechados == [itens[0].id])
        try await a.sync.sincronizar()
        #expect(a.servidor.com { a.servidor.compras.count } == 5)
        #expect(a.servidor.com { a.servidor.compras[itens[0].id]?.closedAt } != nil)
        try await a.repo.reabrirCompras(fechados)
        #expect(try await a.banco.escritor.read { try ItemCompra.fetchOne($0, key: itens[0].id)?.closedAt } == nil)
        #expect(try await a.pendentes() == 1)
    }
}

@Suite("Avisos do dinheiro e do app")
struct AvisosTests {
    private let agora = doIso("2026-12-24T15:00:00.000Z")!

    @Test("avisa às 19h da véspera, junta contas do mesmo dia e pula a que já entrou")
    func contas() {
        var d = DadosDinheiro()
        d.recorrentes = [regra("a", dia: 28), regra("b", dia: 28, centavos: 500), regra("c", dia: 30), regra("s", dia: 29, tipo: .entrada)]
        var feita = lanc("2026-12-20", 1000)
        feita.recurringId = "c"
        feita.recurringPeriod = "2026-12"
        d.lancamentos = [feita]
        let l = Lembretes.planejarContas(d, agora: agora, offset: -180, dias: 10)
        #expect(l.map(\.id) == ["conta-2026-12-28"])
        #expect(l[0].quando == doIso("2026-12-27T22:00:00.000Z"))
        #expect(l[0].titulo == "2 contas vencem amanhã" && l[0].corpo == "x · x · R$ 15,00")
    }

    @Test("conta que varia avisa um valor aproximado")
    func aproximada() {
        var d = DadosDinheiro(), luz = regra("a", dia: 28, centavos: 11200)
        luz.variable = true
        d.recorrentes = [luz]
        #expect(Lembretes.planejarContas(d, agora: agora, offset: -180, dias: 10).map(\.corpo) == ["cerca de R$ 112,00"])
        d.recorrentes.append(regra("b", dia: 28, centavos: 500))
        #expect(Lembretes.planejarContas(d, agora: agora, offset: -180, dias: 10).map(\.corpo) == ["x · x · cerca de R$ 117,00"])
    }

    @Test("a conta de amanhã não é avisada depois das 19h")
    func tarde() {
        var d = DadosDinheiro()
        d.recorrentes = [regra("a", dia: 25)]
        #expect(Lembretes.planejarContas(d, agora: agora, offset: -180, dias: 3).count == 1)
        #expect(Lembretes.planejarContas(d, agora: doIso("2026-12-24T22:30:00.000Z")!, offset: -180, dias: 3).isEmpty)
    }

    @Test("a meta avisa uma vez aos 80% e outra ao estourar")
    func metas() {
        var d = DadosDinheiro()
        d.categorias = [Categoria(id: "m", name: "Mercado", createdAt: ts, updatedAt: ts)]
        d.metas = [Orcamento(id: "o", categoryId: "m", monthlyLimitCents: 10000, createdAt: ts, updatedAt: ts, deletedAt: nil)]
        d.lancamentos = [lanc("2026-12-02", 7900, categoria: "m")]
        #expect(Lembretes.metasEmAlerta(d, mes: "2026-12", avisados: []).isEmpty)
        d.lancamentos.append(lanc("2026-12-03", 600, categoria: "m"))
        let perto = Lembretes.metasEmAlerta(d, mes: "2026-12", avisados: [])
        #expect(perto.map(\.titulo) == ["meta de mercado em 85%"] && perto[0].corpo == "sobram R$ 15,00 até o fim do mês")
        #expect(Lembretes.metasEmAlerta(d, mes: "2026-12", avisados: [perto[0].id]).isEmpty)
        d.lancamentos.append(lanc("2026-12-04", 2000, categoria: "m"))
        #expect(Lembretes.metasEmAlerta(d, mes: "2026-12", avisados: [perto[0].id]).map(\.titulo) == ["meta de mercado estourou"])
    }

    @Test("lê a validade do perfil e avisa 2 dias e 1 dia antes")
    func validade() throws {
        let xml = "lixo<?xml version=\"1.0\"?><plist version=\"1.0\"><dict><key>ExpirationDate</key><date>2026-12-31T21:03:00Z</date></dict></plist>fim"
        let fim = try #require(Lembretes.lerValidade(perfil: Data(xml.utf8)))
        #expect(fim == doIso("2026-12-31T21:03:00.000Z"))
        #expect(Lembretes.validade(fim, agora: agora).map(\.quando) == [doIso("2026-12-29T21:03:00.000Z")!, doIso("2026-12-30T21:03:00.000Z")!])
        #expect(Lembretes.validade(fim, agora: fim).isEmpty)
        #expect(Lembretes.lerValidade(perfil: Data("nada".utf8)) == nil)
    }

    @Test("a frase falada usa a conta habitual da categoria")
    func frase() async throws {
        let a = try Ambiente()
        await #expect(throws: ErroGasto.self) { _ = try await a.repo.lancarFrase("45 no mercado") }
        let conta = try await a.repo.criarConta("Conta"), vale = try await a.repo.criarConta("Vale")
        let mercado = try await a.repo.criarCategoria("Mercado")
        try await a.repo.lancar(conta: vale.id, categoria: mercado.id, tipo: .saida, centavos: 100, descricao: "x", dia: "2026-12-10")
        try await a.repo.lancar(conta: conta.id, categoria: nil, tipo: .saida, centavos: 100, descricao: "x", dia: "2026-12-12")
        let l = try await a.repo.lancarFrase("gastei 45 no mercado").lancamento
        #expect(l.accountId == vale.id && l.amountCents == 4500 && l.categoryId == mercado.id)
        #expect(try await a.repo.lancarFrase("10 de estacionamento").lancamento.accountId == conta.id)
        await #expect(throws: ErroGasto.self) { _ = try await a.repo.lancarFrase("no mercado") }
    }
}
