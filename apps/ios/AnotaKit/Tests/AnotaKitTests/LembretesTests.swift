import Foundation
import Testing
@testable import AnotaKit

@Suite("Lembretes e resumo dos widgets")
struct LembretesTests {
    let agora = doIso("2026-12-17T11:00:00.000Z")!

    func tarefa(_ titulo: String, due: String?, pinned: Bool = false, status: String = "open") -> Tarefa {
        Tarefa(id: uuidv7(agora + Int64(titulo.count)), title: titulo, notes: "", areaId: nil, projectId: nil, inbox: false, pinned: pinned, dueAt: due, recurrence: nil, seriesId: nil, seriesIdx: nil, status: status, completedAt: nil, createdAt: paraIso(agora), updatedAt: paraIso(agora), deletedAt: nil)
    }

    @Test("lembra no horário só das tarefas com hora e ainda no futuro")
    func noHorario() {
        let tarefas = [
            tarefa("fechar proposta", due: "2026-12-17T17:00:00.000Z"),
            tarefa("já passou", due: "2026-12-17T10:00:00.000Z"),
            tarefa("sem hora", due: "2026-12-18T03:00:00.000Z"),
            tarefa("fixada", due: nil, pinned: true),
        ]
        let l = Lembretes.planejar(tarefas, agora: agora, offset: -180, resumoDiario: false, noHorario: true)
        #expect(l.map(\.titulo) == ["fechar proposta"])
        #expect(l[0].corpo == "hoje · 14:00")
        #expect(l[0].quando == doIso("2026-12-17T17:00:00.000Z"))
    }

    @Test("o resumo das 9h conta o que vence até o fim de cada dia, atrasadas incluídas, e pula dias vazios")
    func resumo() {
        let tarefas = [
            tarefa("renovar plano", due: "2026-12-15T03:00:00.000Z"),
            tarefa("treino", due: "2026-12-18T21:30:00.000Z"),
            tarefa("café", due: nil, pinned: true),
        ]
        let depois = doIso("2026-12-17T13:00:00.000Z")!
        let l = Lembretes.planejar(tarefas, agora: depois, offset: -180, resumoDiario: true, noHorario: false, dias: 3)
        #expect(l.map(\.id) == ["resumo-2026-12-18", "resumo-2026-12-19"])
        #expect(l[0].quando == doIso("2026-12-18T12:00:00.000Z"))
        #expect(l[0].titulo == "hoje · 03 tarefas")
        #expect(l[0].corpo == "renovar plano · treino 18:30 · café")
        #expect(l[1].titulo == "hoje · 03 tarefas")
    }

    @Test("o resumo de hoje entra se ainda não deu 9h")
    func resumoDeHojeAntesDas9() {
        let cedo = doIso("2026-12-17T10:00:00.000Z")!
        let l = Lembretes.planejar([tarefa("café", due: nil, pinned: true)], agora: cedo, offset: -180, resumoDiario: true, noHorario: false, dias: 1)
        #expect(l.map(\.id) == ["resumo-2026-12-17"])
        #expect(l[0].titulo == "hoje · 01 tarefa")
    }

    @Test("respeita o limite do iOS, ficando com os mais próximos")
    func limite() {
        let tarefas = (1...80).map { tarefa(String(repeating: "x", count: $0), due: paraIso(agora + Int64($0) * 3_600_000)) }
        let l = Lembretes.planejar(tarefas, agora: agora, offset: -180, resumoDiario: true, noHorario: true, limite: 60)
        #expect(l.count == 60)
        #expect(l == l.sorted { $0.quando < $1.quando })
        #expect(l.first?.quando == agora + 3_600_000)
    }

    @Test("o resumo do widget traz abertas de hoje, progresso e sem área")
    func resumoWidget() async throws {
        let a = try Ambiente()
        a.tempo.ms = agora
        _ = try await a.repo.capturar("pagar conta hoje 15h")
        let feita = try await a.repo.capturar("daily hoje 9h")
        try await a.repo.concluir(feita.id)
        _ = try await a.repo.capturar("ideia solta")
        let r = try await a.banco.escritor.read { try Vistas.resumo($0, agora: agora, offset: -180) }
        #expect(r.abertas.map(\.title) == ["pagar conta"])
        #expect(r.feitas == 1 && r.total == 2 && r.semArea == 2)
        #expect(r.agua.totalMl == 0)
        try await a.repo.beber(250)
        try await a.repo.beber(500)
        #expect(try await a.banco.escritor.read { try Vistas.resumo($0, agora: agora, offset: -180) }.agua.totalMl == 750)
    }

    @Test("o banco antigo é movido para o App Group uma vez, com o WAL, sem apagar um banco que já esteja lá")
    func migrarBanco() throws {
        let raiz = FileManager.default.temporaryDirectory.appending(path: "anota-\(UUID().uuidString)")
        let antiga = raiz.appending(path: "antiga/anota.sqlite"), nova = raiz.appending(path: "grupo/anota.sqlite")
        try FileManager.default.createDirectory(at: antiga.deletingLastPathComponent(), withIntermediateDirectories: true)
        try Data("banco".utf8).write(to: antiga)
        try Data("wal".utf8).write(to: URL(filePath: antiga.path + "-wal"))
        try Compartilhado.migrarBancoAntigo(de: antiga, para: nova)
        #expect(try String(contentsOf: nova, encoding: .utf8) == "banco")
        #expect(try String(contentsOf: URL(filePath: nova.path + "-wal"), encoding: .utf8) == "wal")
        #expect(!FileManager.default.fileExists(atPath: antiga.path))
        try Data("outro".utf8).write(to: antiga)
        try Compartilhado.migrarBancoAntigo(de: antiga, para: nova)
        #expect(try String(contentsOf: nova, encoding: .utf8) == "banco")
    }
}
