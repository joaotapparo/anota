import AnotaKit
import Testing
@testable import Anota

@MainActor
struct SiriTests {
    @Test("a Siri anota no mesmo banco que o app e os widgets leem, entendendo a data falada")
    func anota() async throws {
        let titulo = "comprar pão \(UInt32.random(in: 0...UInt32.max))"
        var intencao = AnotarTarefa()
        intencao.texto = "\(titulo) amanhã às 9h"
        _ = try await intencao.perform()
        let banco = try Compartilhado.banco()
        let t = try #require(try await banco.escritor.read { db in try Tarefa.fetchOne(db, sql: "SELECT * FROM tasks WHERE title = ?", arguments: [titulo]) })
        #expect(t.inbox)
        let partes = partesLocais(try #require(t.dueAt.flatMap(doIso)), offsetLocal())
        #expect(partes.hora == 9 && partes.minuto == 0)
    }

    @Test("a Siri lança o gasto falado na categoria e na conta certas")
    func gasto() async throws {
        let banco = try Compartilhado.banco(), repo = Repositorio(banco: banco)
        let sufixo = "\(UInt32.random(in: 0...UInt32.max))"
        let conta = try await repo.criarConta("Conta \(sufixo)"), categoria = try await repo.criarCategoria("Feira\(sufixo)")
        var intencao = LancarGasto()
        intencao.frase = "gastei 45,90 em feira\(sufixo) Conta \(sufixo) ontem"
        _ = try await intencao.perform()
        let l = try #require(try await banco.escritor.read { db in try Lancamento.fetchOne(db, sql: "SELECT * FROM transactions WHERE category_id = ?", arguments: [categoria.id]) })
        #expect(l.amountCents == 4590 && l.kind == .saida)
        #expect(l.day == DiaLocal.somar(DiaLocal.de(agoraMs(), offsetMin: offsetLocal()), -1))
        let contas = try await banco.escritor.read { try DadosDinheiro.ler($0).contas.count }
        #expect(contas == 1 || l.accountId == conta.id)
    }
}
