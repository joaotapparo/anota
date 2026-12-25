import Foundation
import GRDB

public struct ItemCompra: Codable, Hashable, Sendable, Identifiable, FetchableRecord, PersistableRecord {
    public static let databaseTableName = "shopping_items"
    public var id: String
    public var title: String
    public var quantity: String
    public var checkedAt: String?
    public var closedAt: String?
    public var createdAt: String
    public var updatedAt: String
    public var deletedAt: String?

    enum CodingKeys: String, CodingKey, ColumnExpression {
        case id, title, quantity
        case checkedAt = "checked_at", closedAt = "closed_at"
        case createdAt = "created_at", updatedAt = "updated_at", deletedAt = "deleted_at"
    }

    public func encode(to encoder: Encoder) throws {
        var c = encoder.container(keyedBy: CodingKeys.self)
        try c.encode(id, forKey: .id)
        try c.encode(title, forKey: .title)
        try c.encode(quantity, forKey: .quantity)
        try c.encode(checkedAt, forKey: .checkedAt)
        try c.encode(closedAt, forKey: .closedAt)
        try c.encode(createdAt, forKey: .createdAt)
        try c.encode(updatedAt, forKey: .updatedAt)
        try c.encode(deletedAt, forKey: .deletedAt)
    }
}

public struct ItemDigitado: Equatable, Sendable {
    public var title: String
    public var quantity: String
}

public func lerItens(_ texto: String) -> [ItemDigitado] {
    let separador = #/[\n;]|,(?!\d)|\s+e\s+(?=\d)/#
    let quantidade = #/^(\d+(?:[.,]\d+)?\s*(?:kg|g|l|ml|un|cx|pct|dz)?|\d+x)\s+(?:de\s+)?(.+)$/#.ignoresCase()
    return texto.split(separator: separador).map { $0.trimmingCharacters(in: .whitespacesAndNewlines) }.filter { !$0.isEmpty }.map { parte in
        guard let m = parte.wholeMatch(of: quantidade) else { return ItemDigitado(title: String(parte.prefix(200)), quantity: "") }
        return ItemDigitado(title: String(m.2.prefix(200)), quantity: String(m.1.replacing(#/\s+/#, with: " ").prefix(40)))
    }
}

public extension Repositorio {
    @discardableResult
    func anotarCompra(_ titulo: String, _ quantidade: String) async throws -> ItemCompra {
        let agora = relogio.agora()
        return try await banco.escritor.write { db in
            let item = ItemCompra(id: uuidv7(agora), title: String(titulo.prefix(200)), quantity: String(quantidade.prefix(40)), checkedAt: nil, closedAt: nil, createdAt: paraIso(agora), updatedAt: paraIso(agora), deletedAt: nil)
            try item.save(db)
            try Fila.marcar(db, .compra, item.id, item.updatedAt)
            return item
        }
    }

    @discardableResult
    func anotarCompras(_ texto: String) async throws -> [ItemCompra] {
        let itens = lerItens(texto), agora = relogio.agora()
        guard !itens.isEmpty else { throw ErroRepositorio.tituloVazio }
        return try await banco.escritor.write { db in
            try itens.enumerated().map { i, x in
                let instante = paraIso(agora + Int64(i))
                let item = ItemCompra(id: uuidv7(agora + Int64(i)), title: x.title, quantity: x.quantity, checkedAt: nil, closedAt: nil, createdAt: instante, updatedAt: instante, deletedAt: nil)
                try item.save(db)
                try Fila.marcar(db, .compra, item.id, item.updatedAt)
                return item
            }
        }
    }

    @discardableResult
    func mudarCompra(_ id: String, _ mudar: @escaping @Sendable (inout ItemCompra, String) -> Void) async throws -> ItemCompra {
        try await banco.escritor.write { db in
            guard var item = try ItemCompra.fetchOne(db, key: id) else { throw ErroRepositorio.naoEncontrada }
            item.updatedAt = carimbo(depoisDe: item.updatedAt)
            mudar(&item, item.updatedAt)
            try item.save(db)
            try Fila.marcar(db, .compra, item.id, item.updatedAt)
            return item
        }
    }

    func marcarCompra(_ id: String, _ marcada: Bool) async throws { try await mudarCompra(id) { $0.checkedAt = marcada ? $1 : nil } }
    func excluirCompra(_ id: String) async throws { try await mudarCompra(id) { $0.deletedAt = $1 } }
    func restaurarCompra(_ id: String) async throws { try await mudarCompra(id) { item, _ in item.deletedAt = nil } }

    @discardableResult
    func fecharCompras() async throws -> [String] {
        let ids = try await banco.escritor.read { db in
            try String.fetchAll(db, sql: "SELECT id FROM shopping_items WHERE deleted_at IS NULL AND closed_at IS NULL AND checked_at IS NOT NULL")
        }
        for id in ids { try await mudarCompra(id) { $0.closedAt = $1 } }
        return ids
    }

    func reabrirCompras(_ ids: [String]) async throws {
        for id in ids { try await mudarCompra(id) { item, _ in item.closedAt = nil } }
    }
}
