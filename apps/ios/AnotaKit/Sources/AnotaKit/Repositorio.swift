import Foundation
import GRDB

public struct Relogio: Sendable {
    public var agora: @Sendable () -> Int64
    public var offset: @Sendable () -> Int

    public init(agora: @escaping @Sendable () -> Int64, offset: @escaping @Sendable () -> Int) {
        self.agora = agora
        self.offset = offset
    }

    public static let sistema = Relogio(agora: { agoraMs() }, offset: { offsetLocal() })
}

public enum ErroRepositorio: Error, Equatable {
    case naoEncontrada
    case tituloVazio
}

public struct Repositorio: Sendable {
    public let banco: Banco
    public let relogio: Relogio

    public init(banco: Banco, relogio: Relogio = .sistema) {
        self.banco = banco
        self.relogio = relogio
    }

    func carimbo(depoisDe anterior: String?) -> String {
        let agora = relogio.agora()
        guard let anterior, let ms = doIso(anterior) else { return paraIso(agora) }
        return paraIso(max(agora, ms + 1))
    }

    private func salvar(_ db: Database, _ t: Tarefa) throws {
        try t.save(db)
        try Fila.marcar(db, .tarefa, t.id, t.updatedAt)
    }

    private func alterar(_ id: String, _ mudar: @Sendable (inout Tarefa) -> Void) async throws -> Tarefa {
        try await banco.escritor.write { db in
            guard var t = try Tarefa.fetchOne(db, key: id) else { throw ErroRepositorio.naoEncontrada }
            mudar(&t)
            t.updatedAt = carimbo(depoisDe: t.updatedAt)
            try salvar(db, t)
            return t
        }
    }

    @discardableResult
    public func capturar(_ texto: String) async throws -> Tarefa {
        let agora = relogio.agora()
        let c = analisarCaptura(texto, agoraMs: agora, offsetMin: relogio.offset())
        guard !c.title.isEmpty else { throw ErroRepositorio.tituloVazio }
        let instante = paraIso(agora)
        let t = Tarefa(
            id: uuidv7(agora), title: c.title, notes: "", areaId: nil, projectId: nil, inbox: c.inbox, pinned: false,
            dueAt: c.dueAt, recurrence: nil, seriesId: nil, seriesIdx: nil, status: "open", completedAt: nil,
            createdAt: instante, updatedAt: instante, deletedAt: nil
        )
        try await banco.escritor.write { db in try salvar(db, t) }
        return t
    }

    @discardableResult
    public func concluir(_ id: String) async throws -> Tarefa {
        let offset = relogio.offset()
        return try await banco.escritor.write { db in
            guard var t = try Tarefa.fetchOne(db, key: id) else { throw ErroRepositorio.naoEncontrada }
            if t.feita { return t }
            let instante = carimbo(depoisDe: t.updatedAt)
            t.status = "done"
            t.completedAt = instante
            t.updatedAt = instante
            try salvar(db, t)
            if let proxima = proximaOcorrencia(t, agora: doIso(instante) ?? relogio.agora(), offset: offset),
               try Tarefa.fetchOne(db, key: proxima.id) == nil {
                try salvar(db, proxima)
            }
            return t
        }
    }

    @discardableResult
    public func reabrir(_ id: String) async throws -> Tarefa {
        try await alterar(id) { t in
            t.status = "open"
            t.completedAt = nil
        }
    }

    @discardableResult
    public func adiar(_ id: String) async throws -> Tarefa {
        let amanha = paraIso(somaDias(inicioDoDiaLocal(relogio.agora(), relogio.offset()), 1, relogio.offset()))
        return try await alterar(id) { t in
            t.dueAt = amanha
            t.pinned = false
        }
    }

    @discardableResult
    public func mover(_ id: String, area: String?) async throws -> Tarefa {
        try await alterar(id) { t in
            t.areaId = area
            t.inbox = area == nil
        }
    }

    @discardableResult
    public func fixar(_ id: String, _ fixada: Bool) async throws -> Tarefa {
        try await alterar(id) { t in t.pinned = fixada }
    }

    @discardableResult
    public func editar(_ id: String, titulo: String? = nil, notas: String? = nil) async throws -> Tarefa {
        try await alterar(id) { t in
            if let titulo, !titulo.trimmingCharacters(in: .whitespaces).isEmpty { t.title = titulo }
            if let notas { t.notes = notas }
        }
    }

    @discardableResult
    public func excluir(_ id: String) async throws -> Tarefa {
        let instante = paraIso(relogio.agora())
        return try await alterar(id) { t in t.deletedAt = instante }
    }

    public func restaurar(_ anterior: Tarefa) async throws {
        try await banco.escritor.write { db in
            guard var atual = try Tarefa.fetchOne(db, key: anterior.id) else { return }
            let carimbado = carimbo(depoisDe: atual.updatedAt)
            atual = anterior
            atual.updatedAt = carimbado
            try salvar(db, atual)
        }
    }
}

public func proximaOcorrencia(_ t: Tarefa, agora: Int64, offset: Int) -> Tarefa? {
    guard t.feita, t.deletedAt == nil, let rec = t.recurrence, let regra = lerRecorrencia(rec), let serie = t.seriesId, let idx = t.seriesIdx else { return nil }
    let base = t.dueAt.flatMap(doIso) ?? t.completedAt.flatMap(doIso) ?? agora
    let instante = paraIso(agora)
    return Tarefa(
        id: idOcorrencia(serie, idx + 1), title: t.title, notes: t.notes, areaId: t.areaId, projectId: t.projectId,
        inbox: t.inbox, pinned: t.pinned, dueAt: paraIso(proximoVencimento(regra, base, offset)), recurrence: rec,
        seriesId: serie, seriesIdx: idx + 1, status: "open", completedAt: nil, createdAt: instante, updatedAt: instante, deletedAt: nil
    )
}

public extension Repositorio {
    func habitos() async throws -> [Habito] {
        try await banco.escritor.read { db in
            try Habito.fetchAll(db, sql: "SELECT * FROM habits WHERE deleted_at IS NULL ORDER BY rowid")
        }
    }

    func habitosDoDia(_ dia: String, offsetMin: Int) async throws -> [HabitoDoDia] {
        guard let numero = DiaLocal.numero(dia) else { return [] }
        let diaSemana = (numero + 4) % 7
        return try await banco.escritor.read { db in
            let vivos = try Habito.fetchAll(db, sql: "SELECT * FROM habits WHERE deleted_at IS NULL AND archived = 0 ORDER BY rowid")
            var saida: [HabitoDoDia] = []
            for habito in vivos {
                guard let regra = Frequencia(habito.frequency) else { continue }
                let checks = try HabitoCheck.fetchAll(db, sql: "SELECT * FROM habit_checks WHERE habit_id = ? AND deleted_at IS NULL ORDER BY day", arguments: [habito.id])
                let dias = Set(checks.map(\.day))
                guard regra.cabe(noDia: diaSemana, dia: dia, ultimoCheck: checks.last?.day) else { continue }
                let feito = dias.contains(dia)
                saida.append(HabitoDoDia(habito: habito, feito: feito, serie: regra == .diaria ? serie(dias, aPartirDe: dia, feito: feito) : nil))
            }
            return saida
        }
    }

    private func serie(_ dias: Set<String>, aPartirDe dia: String, feito: Bool) -> Int {
        guard var atual = DiaLocal.numero(dia) else { return 0 }
        if !feito {
            while let texto = textoDoDia(atual), !dias.contains(texto) {
                atual -= 1
                if DiaLocal.numero(dia)! - atual > 4_000 { return 0 }
            }
            guard dias.contains(textoDoDia(atual) ?? "") else { return 0 }
        }
        var total = 0
        while let texto = textoDoDia(atual), dias.contains(texto) {
            total += 1
            atual -= 1
        }
        return total
    }

    private func textoDoDia(_ numero: Int) -> String? {
        let c = civilDeDias(Int64(numero))
        guard dataValida(c.ano, c.mes, c.dia) else { return nil }
        return String(format: "%04d-%02d-%02d", c.ano, c.mes, c.dia)
    }

    @discardableResult
    func criarHabito(titulo: String, frequencia: Frequencia = .diaria, areaId: String? = nil, notas: String = "") async throws -> Habito {
        let limpo = titulo.trimmingCharacters(in: .whitespaces)
        guard !limpo.isEmpty else { throw ErroRepositorio.tituloVazio }
        let instante = paraIso(relogio.agora())
        let h = Habito(id: uuidv7(relogio.agora()), title: limpo, notes: notas, areaId: areaId, frequency: frequencia.texto, archived: false, createdAt: instante, updatedAt: instante, deletedAt: nil)
        try await banco.escritor.write { db in try salvar(db, h) }
        return h
    }

    @discardableResult
    func editarHabito(_ id: String, titulo: String? = nil, notas: String? = nil, frequencia: Frequencia? = nil, areaId: String?? = nil, arquivar: Bool? = nil) async throws -> Habito {
        try await banco.escritor.write { db in
            guard var h = try Habito.fetchOne(db, key: id), h.deletedAt == nil else { throw ErroRepositorio.naoEncontrada }
            if let titulo, !titulo.trimmingCharacters(in: .whitespaces).isEmpty { h.title = titulo }
            if let notas { h.notes = notas }
            if let frequencia { h.frequency = frequencia.texto }
            if let areaId { h.areaId = areaId }
            if let arquivar { h.archived = arquivar }
            h.updatedAt = carimbo(depoisDe: h.updatedAt)
            try salvar(db, h)
            return h
        }
    }

    @discardableResult
    func excluirHabito(_ id: String) async throws -> Habito {
        try await banco.escritor.write { db in
            guard let h = try Habito.fetchOne(db, key: id), h.deletedAt == nil else { throw ErroRepositorio.naoEncontrada }
            let instante = paraIso(relogio.agora())
            var apagado = h
            apagado.deletedAt = instante
            apagado.updatedAt = carimbo(depoisDe: h.updatedAt)
            try salvar(db, apagado)
            for var c in try HabitoCheck.fetchAll(db, sql: "SELECT * FROM habit_checks WHERE habit_id = ? AND deleted_at IS NULL", arguments: [id]) {
                c.deletedAt = instante
                c.updatedAt = carimbo(depoisDe: c.updatedAt)
                try salvar(db, c)
            }
            return apagado
        }
    }

    @discardableResult
    func marcar(_ id: String, dia: String) async throws -> HabitoCheck {
        try await banco.escritor.write { db in try alternarCheck(db, habito: id, dia: dia, feito: true) }
    }

    @discardableResult
    func desmarcar(_ id: String, dia: String) async throws -> HabitoCheck {
        try await banco.escritor.write { db in try alternarCheck(db, habito: id, dia: dia, feito: false) }
    }

    private func alternarCheck(_ db: Database, habito: String, dia: String, feito: Bool) throws -> HabitoCheck {
        guard DiaLocal.partes(dia) != nil else { throw ErroRepositorio.naoEncontrada }
        guard let alvo = try Habito.fetchOne(db, key: habito), alvo.deletedAt == nil else { throw ErroRepositorio.naoEncontrada }
        let id = idCheck(habito, dia)
        var c = try HabitoCheck.fetchOne(db, key: id) ?? HabitoCheck(id: id, habitId: habito, day: dia, createdAt: paraIso(relogio.agora()), updatedAt: "", deletedAt: nil)
        c.updatedAt = carimbo(depoisDe: c.updatedAt.isEmpty ? nil : c.updatedAt)
        c.deletedAt = feito ? nil : c.updatedAt
        try salvar(db, c)
        return c
    }

    private func salvar(_ db: Database, _ h: Habito) throws {
        try h.save(db)
        try Fila.marcar(db, .habito, h.id, h.updatedAt)
    }

    private func salvar(_ db: Database, _ c: HabitoCheck) throws {
        try c.save(db)
        try Fila.marcar(db, .habitoCheck, c.id, c.updatedAt)
    }
}
