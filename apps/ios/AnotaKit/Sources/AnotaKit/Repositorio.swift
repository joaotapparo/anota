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
