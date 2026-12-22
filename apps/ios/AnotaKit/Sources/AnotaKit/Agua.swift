import Foundation
import GRDB

public let metaPadraoMl: Double = 2000
public let copoMl: Double = 250

public struct Registro: Codable, Hashable, Sendable, Identifiable, FetchableRecord, PersistableRecord {
    public static let databaseTableName = "registros"
    public var id: String
    public var kind: String
    public var value: Double?
    public var unit: String?
    public var notes: String
    public var day: String
    public var recordedAt: String?
    public var createdAt: String
    public var updatedAt: String
    public var deletedAt: String?

    enum CodingKeys: String, CodingKey, ColumnExpression {
        case id, kind, value, unit, notes, day
        case recordedAt = "recorded_at"
        case createdAt = "created_at", updatedAt = "updated_at", deletedAt = "deleted_at"
    }

    public init(id: String, kind: String, value: Double?, unit: String?, notes: String, day: String, recordedAt: String?, createdAt: String, updatedAt: String, deletedAt: String?) {
        self.id = id
        self.kind = kind
        self.value = value
        self.unit = unit
        self.notes = notes
        self.day = day
        self.recordedAt = recordedAt
        self.createdAt = createdAt
        self.updatedAt = updatedAt
        self.deletedAt = deletedAt
    }

    public func encode(to encoder: Encoder) throws {
        var c = encoder.container(keyedBy: CodingKeys.self)
        try c.encode(id, forKey: .id)
        try c.encode(kind, forKey: .kind)
        try c.encode(value, forKey: .value)
        try c.encode(unit, forKey: .unit)
        try c.encode(notes, forKey: .notes)
        try c.encode(day, forKey: .day)
        try c.encode(recordedAt, forKey: .recordedAt)
        try c.encode(createdAt, forKey: .createdAt)
        try c.encode(updatedAt, forKey: .updatedAt)
        try c.encode(deletedAt, forKey: .deletedAt)
    }

    var instante: Int64 { doIso(recordedAt ?? createdAt) ?? 0 }
}

public struct RegistroMeta: Codable, Hashable, Sendable, Identifiable, FetchableRecord, PersistableRecord {
    public static let databaseTableName = "registro_metas"
    public var id: String
    public var kind: String
    public var goal: Double
    public var createdAt: String
    public var updatedAt: String
    public var deletedAt: String?

    enum CodingKeys: String, CodingKey, ColumnExpression {
        case id, kind, goal
        case createdAt = "created_at", updatedAt = "updated_at", deletedAt = "deleted_at"
    }

    public init(id: String, kind: String, goal: Double, createdAt: String, updatedAt: String, deletedAt: String?) {
        self.id = id
        self.kind = kind
        self.goal = goal
        self.createdAt = createdAt
        self.updatedAt = updatedAt
        self.deletedAt = deletedAt
    }

    public func encode(to encoder: Encoder) throws {
        var c = encoder.container(keyedBy: CodingKeys.self)
        try c.encode(id, forKey: .id)
        try c.encode(kind, forKey: .kind)
        try c.encode(goal, forKey: .goal)
        try c.encode(createdAt, forKey: .createdAt)
        try c.encode(updatedAt, forKey: .updatedAt)
        try c.encode(deletedAt, forKey: .deletedAt)
    }
}

public struct Gole: Equatable, Sendable, Identifiable {
    public var id: String
    public var ml: Double
    public var hora: String
    public var minuto: Int
}

public struct AguaDoDia: Equatable, Sendable {
    public var dia: String
    public var totalMl: Double
    public var metaMl: Double
    public var goles: [Gole]
    public var porHora: [Double]
    public var serie: Int

    public init(dia: String = "", totalMl: Double = 0, metaMl: Double = metaPadraoMl, goles: [Gole] = [], porHora: [Double] = Array(repeating: 0, count: 24), serie: Int = 0) {
        self.dia = dia
        self.totalMl = totalMl
        self.metaMl = metaMl
        self.goles = goles
        self.porHora = porHora
        self.serie = serie
    }

    public var fracao: Double { metaMl > 0 ? min(1, totalMl / metaMl) : 0 }
    public var ultimo: Gole? { goles.last }
}

public func litros(_ ml: Double) -> String {
    String(format: "%.2f", ml / 1000).replacingOccurrences(of: ".", with: ",")
}

public enum AguaVista {
    public static func doDia(_ registros: [Registro], metas: [RegistroMeta], dia: String, offsetMin: Int) -> AguaDoDia {
        let meta = metaMl(metas)
        let doDia = registros
            .filter { $0.kind == "agua" && $0.deletedAt == nil && $0.day == dia }
            .sorted { ($0.instante, $0.id) < ($1.instante, $1.id) }
        let goles = doDia.map { r -> Gole in
            let p = partesLocais(r.instante, offsetMin)
            return Gole(id: r.id, ml: r.value ?? 0, hora: String(format: "%02d:%02d", p.hora, p.minuto), minuto: p.hora * 60 + p.minuto)
        }
        var horas = Array(repeating: 0.0, count: 24)
        for g in goles { horas[g.minuto / 60] += g.ml }
        return AguaDoDia(dia: dia, totalMl: goles.reduce(0) { $0 + $1.ml }, metaMl: meta, goles: goles, porHora: horas, serie: serie(registros, hoje: dia, meta: meta))
    }

    public static func metaMl(_ metas: [RegistroMeta]) -> Double {
        metas.first { $0.kind == "agua" && $0.deletedAt == nil }?.goal ?? metaPadraoMl
    }

    public static func serie(_ registros: [Registro], hoje: String, meta: Double) -> Int {
        var totais: [String: Double] = [:]
        for r in registros where r.kind == "agua" && r.deletedAt == nil { totais[r.day, default: 0] += r.value ?? 0 }
        let bateu = { (d: String) in (totais[d] ?? 0) >= meta }
        guard var dia = bateu(hoje) ? hoje : DiaLocal.somar(hoje, -1) else { return 0 }
        var n = 0
        while bateu(dia) {
            n += 1
            guard let anterior = DiaLocal.somar(dia, -1) else { break }
            dia = anterior
        }
        return n
    }
}

public extension Repositorio {
    func agua(dia: String) async throws -> AguaDoDia {
        let offset = relogio.offset()
        return try await banco.escritor.read { db in
            let registros = try Registro.fetchAll(db, sql: "SELECT * FROM registros WHERE kind = 'agua' AND deleted_at IS NULL")
            let metas = try RegistroMeta.fetchAll(db, sql: "SELECT * FROM registro_metas WHERE kind = 'agua' AND deleted_at IS NULL ORDER BY updated_at DESC")
            return AguaVista.doDia(registros, metas: metas, dia: dia, offsetMin: offset)
        }
    }

    @discardableResult
    func beber(_ ml: Double) async throws -> Registro {
        let agora = relogio.agora()
        let instante = paraIso(agora)
        let r = Registro(id: uuidv7(agora), kind: "agua", value: ml, unit: "ml", notes: "", day: DiaLocal.de(agora, offsetMin: relogio.offset()), recordedAt: instante, createdAt: instante, updatedAt: instante, deletedAt: nil)
        try await banco.escritor.write { db in try salvar(db, r) }
        return r
    }

    @discardableResult
    func apagarGole(_ id: String) async throws -> Registro {
        try await banco.escritor.write { db in
            guard var r = try Registro.fetchOne(db, key: id), r.deletedAt == nil else { throw ErroRepositorio.naoEncontrada }
            r.updatedAt = carimbo(depoisDe: r.updatedAt)
            r.deletedAt = r.updatedAt
            try salvar(db, r)
            return r
        }
    }

    @discardableResult
    func restaurarGole(_ id: String) async throws -> Registro {
        try await banco.escritor.write { db in
            guard var r = try Registro.fetchOne(db, key: id) else { throw ErroRepositorio.naoEncontrada }
            r.updatedAt = carimbo(depoisDe: r.updatedAt)
            r.deletedAt = nil
            try salvar(db, r)
            return r
        }
    }

    @discardableResult
    func definirMetaAgua(_ ml: Double) async throws -> RegistroMeta {
        try await banco.escritor.write { db in
            let agora = paraIso(relogio.agora())
            var m = try RegistroMeta.fetchOne(db, sql: "SELECT * FROM registro_metas WHERE kind = 'agua' ORDER BY deleted_at IS NOT NULL, updated_at DESC")
                ?? RegistroMeta(id: uuidv7(relogio.agora()), kind: "agua", goal: ml, createdAt: agora, updatedAt: "", deletedAt: nil)
            m.goal = ml
            m.deletedAt = nil
            m.updatedAt = carimbo(depoisDe: m.updatedAt.isEmpty ? nil : m.updatedAt)
            try m.save(db)
            try Fila.marcar(db, .registroMeta, m.id, m.updatedAt)
            return m
        }
    }

    private func salvar(_ db: Database, _ r: Registro) throws {
        try r.save(db)
        try Fila.marcar(db, .registro, r.id, r.updatedAt)
    }
}
