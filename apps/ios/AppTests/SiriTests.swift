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
}
