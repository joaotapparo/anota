import Foundation
import GRDB
import Testing
@testable import AnotaKit

@Suite("Água")
struct AguaTests {
    let hoje = "2026-12-17"

    @Test("beber soma no dia local, com a hora local e o total por hora")
    func beber() async throws {
        let a = try Ambiente()
        a.tempo.ms = doIso("2026-12-17T11:30:00.000Z")!
        try await a.repo.beber(250)
        a.tempo.ms = doIso("2026-12-17T11:45:00.000Z")!
        try await a.repo.beber(300)
        a.tempo.ms = doIso("2026-12-18T02:10:00.000Z")!
        let tarde = try await a.repo.beber(150)
        #expect(tarde.day == hoje && tarde.unit == "ml" && tarde.recordedAt == tarde.createdAt)

        let v = try await a.repo.agua(dia: hoje)
        #expect(v.totalMl == 700 && v.metaMl == metaPadraoMl)
        #expect(v.goles.map(\.hora) == ["08:30", "08:45", "23:10"])
        #expect(v.porHora[8] == 550 && v.porHora[23] == 150)
        #expect(v.ultimo?.id == tarde.id && abs(v.fracao - 0.35) < 0.0001)
        #expect(litros(v.totalMl) == "0,70")
        #expect(try await a.pendentes() == 3)
    }

    @Test("apagar tira do total e restaurar devolve, sempre com updated_at subindo")
    func apagar() async throws {
        let a = try Ambiente()
        let r = try await a.repo.beber(250)
        let apagado = try await a.repo.apagarGole(r.id)
        #expect(apagado.deletedAt == apagado.updatedAt && apagado.updatedAt > r.updatedAt)
        #expect(try await a.repo.agua(dia: hoje).totalMl == 0)
        await #expect(throws: ErroRepositorio.naoEncontrada) { try await a.repo.apagarGole(r.id) }
        let volta = try await a.repo.restaurarGole(r.id)
        #expect(volta.deletedAt == nil && volta.updatedAt > apagado.updatedAt)
        #expect(try await a.repo.agua(dia: hoje).totalMl == 250)
    }

    @Test("a meta reaproveita a mesma linha e a série conta os dias que bateram")
    func meta() async throws {
        let a = try Ambiente()
        let m = try await a.repo.definirMetaAgua(500)
        let m2 = try await a.repo.definirMetaAgua(750)
        #expect(m2.id == m.id && m2.goal == 750 && m2.updatedAt > m.updatedAt)
        a.tempo.ms = doIso("2026-12-15T15:00:00.000Z")!
        try await a.repo.beber(750)
        a.tempo.ms = doIso("2026-12-16T15:00:00.000Z")!
        try await a.repo.beber(500)
        try await a.repo.beber(250)
        a.tempo.ms = doIso("2026-12-17T15:00:00.000Z")!
        try await a.repo.beber(250)
        #expect(try await a.repo.agua(dia: hoje).serie == 2)
        try await a.repo.beber(500)
        #expect(try await a.repo.agua(dia: hoje).serie == 3)
        #expect(try await a.repo.agua(dia: hoje).metaMl == 750)
    }

    @Test("a água vai e volta pelo sync, com null explícito no JSON")
    func sync() async throws {
        let a = try Ambiente()
        let r = try await a.repo.beber(250)
        try await a.repo.definirMetaAgua(2500)
        try await a.sync.sincronizar()
        #expect(try await a.pendentes() == 0)
        #expect(a.servidor.com { a.servidor.registros[r.id]?.value } == 250)
        #expect(a.servidor.com { a.servidor.metas.values.first?.goal } == 2500)

        let deFora = Registro(id: uuidv7(), kind: "agua", value: 300, unit: "ml", notes: "", day: hoje, recordedAt: nil, createdAt: "2026-12-17T16:00:00.000Z", updatedAt: "2026-12-17T16:00:00.000Z", deletedAt: nil)
        a.servidor.com { a.servidor.registros[deFora.id] = deFora }
        try await a.sync.sincronizar()
        #expect(try await a.repo.agua(dia: hoje).totalMl == 550)
    }

    @Test("meta criada offline com outro id converge para a linha do servidor")
    func metaConverge() async throws {
        let a = try Ambiente()
        let doServidor = RegistroMeta(id: uuidv7(), kind: "agua", goal: 2000, createdAt: "2026-12-16T12:00:00.000Z", updatedAt: "2026-12-16T12:00:00.000Z", deletedAt: nil)
        a.servidor.com { a.servidor.metas[doServidor.id] = doServidor }
        let local = try await a.repo.definirMetaAgua(3000)
        #expect(local.id != doServidor.id)
        try await a.sync.sincronizar()
        let linhas = try await a.banco.escritor.read { try RegistroMeta.fetchAll($0) }
        #expect(linhas.map(\.id) == [doServidor.id] && linhas.first?.goal == 3000)
        #expect(try await a.pendentes() == 0)
        let mudada = try await a.repo.definirMetaAgua(1500)
        #expect(mudada.id == doServidor.id)
    }

    @Test("o banco antigo migra para a v3 sem perder tarefas")
    func migracao() async throws {
        let fila = try DatabaseQueue()
        try Banco.migrador.migrate(fila, upTo: "v2")
        try await fila.write { db in
            try db.execute(sql: "INSERT INTO tasks (id, title, created_at, updated_at) VALUES ('x', 'antiga', '2026-12-17T00:00:00.000Z', '2026-12-17T00:00:00.000Z')")
        }
        try Banco.migrador.migrate(fila)
        let tarefas = try await fila.read { try Int.fetchOne($0, sql: "SELECT COUNT(*) FROM tasks")! }
        let tabelas = try await fila.read { try String.fetchAll($0, sql: "SELECT name FROM sqlite_master WHERE type = 'table' AND name LIKE 'registro%' ORDER BY name") }
        #expect(tarefas == 1 && tabelas == ["registro_metas", "registros"])
        #expect(versaoSchema == 5)
    }
}
