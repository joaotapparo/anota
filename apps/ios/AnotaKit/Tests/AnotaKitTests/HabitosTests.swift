import Foundation
import GRDB
import Testing
@testable import AnotaKit

@Suite("Hábitos")
struct HabitosTests {
    let dia = "2026-12-17"

    @Test("criar, marcar e desmarcar: o check do dia tem sempre o mesmo id")
    func marcar() async throws {
        let a = try Ambiente()
        let h = try await a.repo.criarHabito(titulo: "  lavar louça ")
        #expect(h.title == "lavar louça" && h.frequency == "daily" && h.createdAt == h.updatedAt)
        await #expect(throws: ErroRepositorio.tituloVazio) { try await a.repo.criarHabito(titulo: "  ") }

        let c = try await a.repo.marcar(h.id, dia: dia)
        #expect(c.id == idCheck(h.id, dia) && c.deletedAt == nil)
        let apagado = try await a.repo.desmarcar(h.id, dia: dia)
        #expect(apagado.id == c.id && apagado.deletedAt == apagado.updatedAt && apagado.updatedAt > c.updatedAt)
        let deNovo = try await a.repo.marcar(h.id, dia: dia)
        #expect(deNovo.id == c.id && deNovo.deletedAt == nil && deNovo.createdAt == c.createdAt)
        let linhas = try await a.banco.escritor.read { try Int.fetchOne($0, sql: "SELECT COUNT(*) FROM habit_checks")! }
        #expect(linhas == 1)
        #expect(try await a.pendentes() == 2)

        await #expect(throws: ErroRepositorio.naoEncontrada) { try await a.repo.marcar(uuidv7(), dia: dia) }
        await #expect(throws: ErroRepositorio.naoEncontrada) { try await a.repo.marcar(h.id, dia: "2026-02-30") }
    }

    @Test("o dia calculado segue o offset e o número do dia dá o dia da semana certo")
    func diaLocal() {
        #expect(DiaLocal.de(doIso("2026-12-18T01:00:00.000Z")!, offsetMin: -180) == "2026-12-17")
        #expect(DiaLocal.de(doIso("2026-12-18T01:00:00.000Z")!, offsetMin: 0) == "2026-12-18")
        #expect(DiaLocal.partes("2026-02-30") == nil && DiaLocal.partes("18/12/2026") == nil)
        #expect(diasEntre("2026-12-17", "2026-12-20") == 3 && diasEntre("2026-12-20", "2026-12-17") == -3)
        #expect((DiaLocal.numero("1970-01-04")! + 4) % 7 == 0)
    }

    @Test("frequência vai e volta do formato do servidor e decide se cabe no dia")
    func frequencia() {
        #expect(Frequencia("weekly:MON,WED,FRI")?.texto == "weekly:MON,WED,FRI")
        #expect(Frequencia("weekly:SUN,MON")?.texto == "weekly:SUN,MON")
        #expect(Frequencia("interval:3")?.texto == "interval:3")
        #expect(Frequencia("daily") == .diaria)
        #expect(Frequencia("weekly:") == nil && Frequencia("weekly:XYZ") == nil && Frequencia("interval:0") == nil)
        #expect(Frequencia.semanal([1, 3, 5]).texto == "weekly:MON,WED,FRI")
        #expect(Frequencia.semanal([1, 3, 5]).cabe(noDia: 3, dia: dia, checks: []))
        #expect(!Frequencia.semanal([1, 3, 5]).cabe(noDia: 4, dia: dia, checks: []))
        #expect(Frequencia.intervalo(3).cabe(noDia: 4, dia: "2026-12-20", checks: ["2026-12-17"]))
        #expect(!Frequencia.intervalo(3).cabe(noDia: 4, dia: "2026-12-19", checks: ["2026-12-17"]))
        #expect(Frequencia.intervalo(3).cabe(noDia: 4, dia: dia, checks: []))
    }

    @Test("a lista do dia só traz o que cabe na frequência e conta a série dos diários")
    func doDia() async throws {
        let a = try Ambiente()
        let louca = try await a.repo.criarHabito(titulo: "lavar louça")
        let roupa = try await a.repo.criarHabito(titulo: "lavar roupa", frequencia: .semanal([4, 5]))
        let cafe = try await a.repo.criarHabito(titulo: "café da manhã", frequencia: .semanal([0]))
        let antigo = try await a.repo.criarHabito(titulo: "antigo")
        try await a.repo.editarHabito(antigo.id, arquivar: true)

        for d in ["2026-12-15", "2026-12-16", "2026-12-17"] { try await a.repo.marcar(louca.id, dia: d) }
        try await a.repo.marcar(roupa.id, dia: "2026-12-17")

        let lista = try await a.repo.habitosDoDia("2026-12-17", offsetMin: -180)
        #expect(lista.map(\.habito.title) == ["lavar louça", "lavar roupa"])
        #expect(lista.map(\.feito) == [true, true])
        #expect(lista.map(\.serie) == [3, 1])

        let segunda = try await a.repo.habitosDoDia("2026-12-14", offsetMin: -180)
        #expect(segunda.map(\.habito.title) == ["lavar louça"])
        #expect(segunda.map(\.serie) == [0])
        let domingo = try await a.repo.habitosDoDia("2026-12-20", offsetMin: -180)
        #expect(domingo.map(\.habito.title) == ["lavar louça", "café da manhã"])
        #expect(domingo.map(\.feito) == [false, false])
        let sabado = try await a.repo.habitosDoDia("2026-12-19", offsetMin: -180)
        #expect(sabado.map(\.serie) == [0])

        let todos = try await a.repo.habitos()
        #expect(todos.count == 4)
        #expect(try await a.repo.habitosDoDia("2026-13-01", offsetMin: -180).isEmpty)
    }

    @Test("marcar um hábito por intervalo no próprio dia não o tira do dia")
    func intervaloNoDia() async throws {
        let a = try Ambiente()
        let h = try await a.repo.criarHabito(titulo: "mudar lençol", frequencia: .intervalo(3))
        try await a.repo.marcar(h.id, dia: "2026-12-15")
        #expect(try await a.repo.habitosDoDia(dia, offsetMin: -180).isEmpty)
        try await a.repo.marcar(h.id, dia: dia)
        let lista = try await a.repo.habitosDoDia(dia, offsetMin: -180)
        #expect(lista.map(\.feito) == [true] && lista.map(\.serie) == [1])
        #expect(Frequencia.intervalo(3).cabe(noDia: 4, dia: "2026-12-20", checks: ["2026-12-15", "2026-12-18"]) == false)
    }

    @Test("a vista do dia traz os que cabem primeiro, com cabe e a série de todo tipo")
    func vistaDoDia() async throws {
        let a = try Ambiente()
        let diaria = try await a.repo.criarHabito(titulo: "lavar louça")
        let semanal = try await a.repo.criarHabito(titulo: "lavar roupa", frequencia: .semanal([4, 5]))
        let fora = try await a.repo.criarHabito(titulo: "café da manhã", frequencia: .semanal([0]))
        let intervalo = try await a.repo.criarHabito(titulo: "mudar lençol", frequencia: .intervalo(2))
        for d in ["2026-12-15", "2026-12-16", "2026-12-17"] { try await a.repo.marcar(diaria.id, dia: d) }
        try await a.repo.marcar(semanal.id, dia: "2026-12-11")
        try await a.repo.marcar(semanal.id, dia: dia)
        try await a.repo.marcar(intervalo.id, dia: "2026-12-13")
        try await a.repo.marcar(intervalo.id, dia: "2026-12-15")
        try await a.repo.excluirHabito(fora.id)

        let lista = try await a.banco.escritor.read { try Vistas.habitosDoDia($0, dia: dia) }
        #expect(lista.map(\.habito.title) == ["lavar louça", "lavar roupa", "mudar lençol"])
        #expect(lista.map(\.cabe) == [true, true, true])
        #expect(lista.map(\.feito) == [true, true, false])
        #expect(lista.map(\.serie) == [3, 1, 2])

        let sabado = try await a.banco.escritor.read { try Vistas.habitosDoDia($0, dia: "2026-12-19") }
        #expect(sabado.map(\.habito.title) == ["lavar louça", "mudar lençol", "lavar roupa"])
        #expect(sabado.map(\.cabe) == [true, true, false])
        #expect(sabado.map(\.serie) == [0, 0, 0])
        #expect(try await a.repo.habitosDoDia("2026-12-19", offsetMin: -180).map(\.habito.title) == ["lavar louça", "mudar lençol"])
        #expect(try await a.banco.escritor.read { try Vistas.habitosDoDia($0, dia: "2026-13-01") }.isEmpty)
    }

    @Test("a vista só lê os checks dos últimos 370 dias e ignora os desmarcados")
    func limiteDeChecks() async throws {
        let a = try Ambiente()
        let h = try await a.repo.criarHabito(titulo: "diário")
        for d in 1...370 { try await a.repo.marcar(h.id, dia: DiaLocal.somar(dia, -d)!) }
        try await a.repo.marcar(h.id, dia: dia)
        let tudo = (1...370).map { DiaLocal.somar(dia, -$0)! } + [dia]
        #expect(Frequencia.diaria.serie(dia: dia, checks: tudo) == 371)

        try await a.repo.marcar(h.id, dia: DiaLocal.somar(dia, -371)!)
        #expect(Frequencia.diaria.serie(dia: dia, checks: tudo + [DiaLocal.somar(dia, -371)!]) == 372)
        #expect(try await a.banco.escritor.read { try Vistas.habitosDoDia($0, dia: dia).map(\.serie) } == [371])

        try await a.repo.desmarcar(h.id, dia: DiaLocal.somar(dia, -1)!)
        #expect(try await a.banco.escritor.read { try Vistas.habitosDoDia($0, dia: dia).map(\.serie) } == [1])
    }

    @Test("o painel traz os hábitos do dia de hoje")
    func painel() async throws {
        let a = try Ambiente()
        a.tempo.ms = doIso("2026-12-17T11:00:00.000Z")!
        let h = try await a.repo.criarHabito(titulo: "lavar louça")
        try await a.repo.criarHabito(titulo: "domingo", frequencia: .semanal([0]))
        let painel = try await a.banco.escritor.read { try Vistas.painel($0, agora: a.tempo.ms, offset: -180) }
        #expect(painel.habitos.map(\.habito.title) == ["lavar louça", "domingo"])
        #expect(painel.habitos.map(\.feito) == [false, false] && painel.habitos.map(\.cabe) == [true, false])
        #expect(painel.habitos[0].habito == h)
        try await a.repo.marcar(h.id, dia: dia)
        let depois = try await a.banco.escritor.read { try Vistas.painel($0, agora: a.tempo.ms, offset: -180) }
        #expect(depois.habitos != painel.habitos && depois.habitos.map(\.serie) == [1, 0])
    }

    @Test("editar e excluir em cascata, tudo marcado na fila")
    func editar() async throws {
        let a = try Ambiente()
        let h = try await a.repo.criarHabito(titulo: "lavar roupa", notas: "depois do treino")
        try await a.repo.marcar(h.id, dia: dia)
        let editado = try await a.repo.editarHabito(h.id, titulo: "lavar roupa e toalhas", frequencia: .intervalo(2), areaId: .some("01a283df-9e00-7000-8000-000000000002"))
        #expect(editado.title == "lavar roupa e toalhas" && editado.frequency == "interval:2" && editado.notes == "depois do treino")
        #expect(editado.areaId == "01a283df-9e00-7000-8000-000000000002" && editado.updatedAt > h.updatedAt)
        #expect(try await a.repo.editarHabito(h.id, areaId: .some(nil)).areaId == nil)

        let apagado = try await a.repo.excluirHabito(h.id)
        #expect(apagado.deletedAt != nil)
        let checks = try await a.banco.escritor.read { try HabitoCheck.fetchAll($0) }
        #expect(checks.count == 1 && checks[0].deletedAt != nil)
        #expect(try await a.repo.habitos().isEmpty)
        #expect(try await a.pendentes() == 2)
        await #expect(throws: ErroRepositorio.naoEncontrada) { try await a.repo.excluirHabito(h.id) }
    }

    @Test("o JSON leva null explícito e só os campos do esquema estrito do servidor")
    func contrato() throws {
        let h = Habito(id: "01a283df-9e00-7000-8000-000000000010", title: "lavar louça", notes: "", areaId: nil, frequency: "daily", archived: false, createdAt: "2026-12-17T12:00:00.000Z", updatedAt: "2026-12-17T12:00:00.000Z", deletedAt: nil)
        let json = try JSONSerialization.jsonObject(with: JSONEncoder().encode(h)) as! [String: Any]
        #expect(Set(json.keys) == ["id", "title", "notes", "area_id", "frequency", "archived", "created_at", "updated_at", "deleted_at"])
        #expect(json["area_id"] is NSNull && json["deleted_at"] is NSNull)
        let c = HabitoCheck(id: h.id, habitId: h.id, day: "2026-12-17", createdAt: h.createdAt, updatedAt: h.updatedAt, deletedAt: nil)
        let cj = try JSONSerialization.jsonObject(with: JSONEncoder().encode(c)) as! [String: Any]
        #expect(Set(cj.keys) == ["id", "habit_id", "day", "created_at", "updated_at", "deleted_at"])
    }

    @Test("hábito criado offline chega ao servidor, e o do servidor chega num aparelho novo")
    func sync() async throws {
        let a = try Ambiente()
        let h = try await a.repo.criarHabito(titulo: "lavar louça", frequencia: .semanal([4, 5]))
        let c = try await a.repo.marcar(h.id, dia: dia)
        a.servidor.online = false
        await #expect(throws: ErroSync.semRede) { try await a.sync.sincronizar() }
        a.servidor.online = true
        #expect(try await a.sync.sincronizar() == ResultadoSync(enviadas: 2, recebidas: 0))
        #expect(a.servidor.com { a.servidor.habitos[h.id] == h && a.servidor.checks[c.id] == c })
        #expect(try await a.pendentes() == 0)

        try await a.repo.desmarcar(h.id, dia: dia)
        try await a.sync.sincronizar()
        #expect(a.servidor.com { a.servidor.checks[c.id]?.deletedAt != nil })

        let b = try Ambiente()
        b.servidor.habitos[h.id] = h
        b.servidor.checks[c.id] = c
        #expect(try await b.sync.sincronizar() == ResultadoSync(enviadas: 0, recebidas: 2))
        #expect(try await b.repo.habitosDoDia(dia, offsetMin: -180).map(\.feito) == [true])
    }

    @Test("a migration v2 preserva os dados da v1")
    func migracao() async throws {
        let caminho = FileManager.default.temporaryDirectory.appending(path: "anota-\(UUID().uuidString)/anota.sqlite")
        let b = try Banco(caminho: caminho)
        try await Repositorio(banco: b).capturar("persistir")
        let deNovo = try Banco(caminho: caminho)
        let n = try await deNovo.escritor.read { try Int.fetchOne($0, sql: "SELECT COUNT(*) FROM tasks")! }
        #expect(n == 1)
        let tabelas = try await deNovo.escritor.read { try String.fetchAll($0, sql: "SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('habits', 'habit_checks')") }
        #expect(tabelas.count == 2)
    }
}
