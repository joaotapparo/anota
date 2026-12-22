import Foundation
import GRDB
import Testing
@testable import AnotaKit

@Suite("Ficha r12")
struct FichaTests {
    @Test("agendar muda a data e solta o fixar; sem data volta a nil")
    func agendar() async throws {
        let a = try Ambiente()
        let t = try await a.repo.capturar("pagar conta")
        let fixada = try await a.repo.fixar(t.id, true)
        let data = "2026-12-20T12:00:00.000Z"
        let agendada = try await a.repo.agendar(t.id, dueAt: data)
        #expect(agendada.dueAt == data && !agendada.pinned && agendada.updatedAt > fixada.updatedAt)
        let sem = try await a.repo.agendar(t.id, dueAt: nil)
        #expect(sem.dueAt == nil)
        await #expect(throws: ErroRepositorio.naoEncontrada) { try await a.repo.agendar(uuidv7(), dueAt: nil) }
    }

    @Test("repetir preenche a série com o próprio id e tirar a repetição limpa os dois campos")
    func repetir() async throws {
        let a = try Ambiente()
        let t = try await a.repo.capturar("regar plantas amanhã")
        let r = try await a.repo.repetir(t.id, "weekly:MON")
        #expect(r.recurrence == "weekly:MON" && r.seriesId == t.id && r.seriesIdx == 0)
        let r2 = try await a.repo.repetir(t.id, "daily")
        #expect(r2.recurrence == "daily" && r2.seriesId == t.id && r2.seriesIdx == 0)
        let sem = try await a.repo.repetir(t.id, nil)
        #expect(sem.recurrence == nil && sem.seriesId == nil && sem.seriesIdx == nil)
    }

    @Test("tarefas do projeto: só as abertas e vivas, pela data")
    func projeto() async throws {
        let a = try Ambiente()
        let instante = paraIso(a.tempo.ms)
        let pr = Projeto(id: uuidv7(), name: "Metas", areaId: nil, notes: "", archived: false, createdAt: instante, updatedAt: instante, deletedAt: nil)
        let t1 = try await a.repo.capturar("ler capítulo")
        let t2 = try await a.repo.capturar("fazer exercício")
        let t3 = try await a.repo.capturar("fora do projeto")
        try await a.banco.escritor.write { db in
            try pr.insert(db)
            try db.execute(sql: "UPDATE tasks SET project_id = ? WHERE id IN (?, ?)", arguments: [pr.id, t1.id, t2.id])
        }
        try await a.repo.concluir(t2.id)
        let lista = try await a.banco.escritor.read { try Vistas.doProjeto($0, pr.id) }
        #expect(lista.map(\.id) == [t1.id])
        #expect(!lista.contains { $0.id == t3.id })
    }

    @Test("histórico do hábito devolve os dias marcados dentro da janela")
    func historico() async throws {
        let a = try Ambiente()
        let h = try await a.repo.criarHabito(titulo: "meditar")
        for d in ["2026-12-01", "2026-12-15", "2026-12-17", "2026-09-01"] { try await a.repo.marcar(h.id, dia: d) }
        try await a.repo.desmarcar(h.id, dia: "2026-12-15")
        let dias = try await a.banco.escritor.read { try Vistas.historicoHabito($0, h.id, ate: "2026-12-17", dias: 70) }
        #expect(dias == ["2026-12-01", "2026-12-17"])
    }

    @Test("água da semana: sete dias terminando hoje, com zero nos dias sem registro")
    func aguaSemana() async throws {
        let a = try Ambiente()
        a.tempo.ms = doIso("2026-12-12T15:00:00.000Z")!
        try await a.repo.beber(250)
        a.tempo.ms = doIso("2026-12-15T15:00:00.000Z")!
        try await a.repo.beber(500)
        try await a.repo.beber(250)
        a.tempo.ms = doIso("2026-12-17T15:00:00.000Z")!
        try await a.repo.beber(1000)
        let painel = try await a.banco.escritor.read { [ms = a.tempo.ms] in try Vistas.painel($0, agora: ms, offset: -180) }
        #expect(painel.aguaSemana.map(\.dia) == ["2026-12-11", "2026-12-12", "2026-12-13", "2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17"])
        #expect(painel.aguaSemana.map(\.ml) == [0, 250, 0, 0, 750, 0, 1000])
    }
}
