import Foundation
import GRDB
import Testing
@testable import AnotaKit

private let ts = "2026-12-01T12:00:00.000Z"
private let normal = "01a283df-9e00-7000-8000-0000000000a1"
private let vale = "01a283df-9e00-7000-8000-0000000000a2"
private let mercado = "01a283df-9e00-7000-8000-0000000000c1"

private func lancamento(_ conta: String, _ tipo: TipoLancamento, _ centavos: Int, dia: String = "2026-12-10", categoria: String? = nil, devedor: String? = nil, devolvido: String? = nil) -> Lancamento {
    Lancamento(id: uuidv7(doIso(ts)!), accountId: conta, categoryId: categoria, kind: tipo, amountCents: centavos, description: "x", day: dia, reimbursableBy: devedor, reimbursedOn: devolvido, createdAt: ts, updatedAt: ts)
}

private func semear(_ banco: Banco) async throws {
    try await banco.escritor.write { db in
        try Conta(id: normal, name: "Conta", createdAt: ts, updatedAt: ts).save(db)
        try Conta(id: vale, name: "Vale", sort: 1, createdAt: ts, updatedAt: ts).save(db)
        try Categoria(id: mercado, name: "Mercado", createdAt: ts, updatedAt: ts).save(db)
    }
}

@Suite("Finanças")
struct FinancasTests {
    @Test("o mês confere com o servidor: saldo, entradas, saídas, a receber e metas")
    func mes() {
        let lancamentos = [
            lancamento(normal, .entrada, 500000),
            lancamento(normal, .saida, 20000, categoria: mercado),
            lancamento(normal, .saida, 7000, devedor: "terceiro"),
            lancamento(normal, .saida, 3000, devedor: "terceiro", devolvido: "2026-12-15"),
            lancamento(vale, .entrada, 80000),
            lancamento(vale, .saida, 15000, categoria: mercado),
            lancamento(normal, .saida, 5000, dia: "2026-11-03", categoria: mercado),
        ]
        let ajustes = [Ajuste(id: "a", accountId: vale, day: "2026-12-11", amountCents: -500, createdAt: ts, updatedAt: ts)]
        let contas = [Conta(id: normal, name: "Conta", createdAt: ts, updatedAt: ts), Conta(id: vale, name: "Vale", sort: 1, createdAt: ts, updatedAt: ts)]
        let categorias = [Categoria(id: mercado, name: "Mercado", createdAt: ts, updatedAt: ts)]
        let metas = [Orcamento(id: "m", categoryId: mercado, monthlyLimitCents: 60000, createdAt: ts, updatedAt: ts)]
        let m = FinancasVista.mes("2026-12", contas: contas, categorias: categorias, lancamentos: lancamentos, ajustes: ajustes, metas: metas)
        #expect(m.contas.map(\.saldoCents) == [500000 - 20000 - 7000 - 5000, 80000 - 15000 - 500])
        #expect(m.entradasCents == 580000 && m.saidasCents == 35000 && m.aReceberCents == 7000)
        #expect(m.categorias.map(\.gastoCents) == [35000])
        #expect(m.metas.first?.gastoCents == 35000 && m.metas.first?.limiteCents == 60000)
        #expect(m.lancamentos.count == 6)
    }

    @Test("reais formata com milhar, vírgula e sinal")
    func formato() {
        #expect(reais(0) == "0,00")
        #expect(reais(123456789) == "1.234.567,89")
        #expect(reais(-777030) == "−7.770,30")
        #expect(reais(5, sinal: true) == "+0,05")
    }

    @Test("lançar, editar, excluir e conciliar passam pela fila e chegam ao servidor")
    func repositorio() async throws {
        let a = try Ambiente()
        try await semear(a.banco)
        let l = try await a.repo.lancar(conta: normal, categoria: mercado, tipo: .saida, centavos: 4590, descricao: "feira")
        #expect(l.day == "2026-12-17")
        try await a.repo.editarLancamento(l.id) { $0.amountCents = 5000 }
        let ajuste = try await a.repo.conciliar(conta: normal, saldoReal: 10000)
        #expect(ajuste.amountCents == 15000)
        #expect(try await a.repo.mesFinanceiro("2026-12").contas.first?.saldoCents == 10000)
        #expect(try await a.pendentes() == 2)

        try await a.sync.sincronizar()
        #expect(try await a.pendentes() == 0)
        #expect(a.servidor.com { a.servidor.lancamentos[l.id]?.amountCents } == 5000)
        #expect(a.servidor.com { a.servidor.ajustes[ajuste.id]?.amountCents } == 15000)

        try await a.repo.excluirLancamento(l.id)
        try await a.sync.sincronizar()
        #expect(a.servidor.com { a.servidor.lancamentos[l.id]?.deletedAt } != nil)
        try await a.repo.restaurarLancamento(l.id)
        #expect(try await a.repo.mesFinanceiro("2026-12").lancamentos.count == 1)
    }

    @Test("meta excluída e recriada mantém o id, e o pull troca a meta local de outro id")
    func metas() async throws {
        let a = try Ambiente()
        try await semear(a.banco)
        let criada = try #require(try await a.repo.definirMeta(categoria: mercado, centavos: 60000))
        let excluida = try #require(try await a.repo.definirMeta(categoria: mercado, centavos: nil))
        #expect(excluida.id == criada.id && excluida.deletedAt != nil)
        let recriada = try #require(try await a.repo.definirMeta(categoria: mercado, centavos: 70000))
        #expect(recriada.id == criada.id && recriada.deletedAt == nil)

        let doServidor = Orcamento(id: "01a283df-9e00-7000-8000-0000000000b9", categoryId: mercado, monthlyLimitCents: 90000, createdAt: ts, updatedAt: "2026-12-18T00:00:00.000Z")
        a.servidor.com { a.servidor.orcamentos[doServidor.id] = doServidor }
        try await a.sync.puxar()
        let locais = try await a.banco.escritor.read { try Orcamento.fetchAll($0) }
        #expect(locais.map(\.id) == [doServidor.id])
        #expect(try await a.repo.mesFinanceiro("2026-12").metas.first?.limiteCents == 90000)
    }

    @Test("o pull traz contas e lançamentos gerados no servidor")
    func pull() async throws {
        let a = try Ambiente()
        let conta = Conta(id: normal, name: "Conta", createdAt: ts, updatedAt: ts)
        var gerado = lancamento(normal, .saida, 3990, dia: "2026-12-05")
        gerado.source = "recurring"
        gerado.recurringId = "r"
        gerado.recurringPeriod = "2026-12"
        a.servidor.com {
            a.servidor.contas[conta.id] = conta
            a.servidor.lancamentos[gerado.id] = gerado
        }
        try await a.sync.sincronizar()
        let m = try await a.repo.mesFinanceiro("2026-12")
        #expect(m.contas.first?.saldoCents == -3990)
        #expect(m.lancamentos.first?.recurringPeriod == "2026-12")
    }
}
