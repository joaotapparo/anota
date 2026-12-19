import Foundation
import GRDB

public struct Habito: Codable, Hashable, Sendable, Identifiable, FetchableRecord, PersistableRecord {
    public static let databaseTableName = "habits"
    public var id: String
    public var title: String
    public var notes: String
    public var areaId: String?
    public var frequency: String
    public var archived: Bool
    public var createdAt: String
    public var updatedAt: String
    public var deletedAt: String?

    enum CodingKeys: String, CodingKey, ColumnExpression {
        case id, title, notes, frequency, archived
        case areaId = "area_id"
        case createdAt = "created_at", updatedAt = "updated_at", deletedAt = "deleted_at"
    }

    public init(id: String, title: String, notes: String, areaId: String?, frequency: String, archived: Bool, createdAt: String, updatedAt: String, deletedAt: String?) {
        self.id = id
        self.title = title
        self.notes = notes
        self.areaId = areaId
        self.frequency = frequency
        self.archived = archived
        self.createdAt = createdAt
        self.updatedAt = updatedAt
        self.deletedAt = deletedAt
    }

    public func encode(to encoder: Encoder) throws {
        var c = encoder.container(keyedBy: CodingKeys.self)
        try c.encode(id, forKey: .id)
        try c.encode(title, forKey: .title)
        try c.encode(notes, forKey: .notes)
        try c.encode(areaId, forKey: .areaId)
        try c.encode(frequency, forKey: .frequency)
        try c.encode(archived, forKey: .archived)
        try c.encode(createdAt, forKey: .createdAt)
        try c.encode(updatedAt, forKey: .updatedAt)
        try c.encode(deletedAt, forKey: .deletedAt)
    }
}

public struct HabitoCheck: Codable, Hashable, Sendable, Identifiable, FetchableRecord, PersistableRecord {
    public static let databaseTableName = "habit_checks"
    public var id: String
    public var habitId: String
    public var day: String
    public var createdAt: String
    public var updatedAt: String
    public var deletedAt: String?

    enum CodingKeys: String, CodingKey, ColumnExpression {
        case id, day
        case habitId = "habit_id"
        case createdAt = "created_at", updatedAt = "updated_at", deletedAt = "deleted_at"
    }

    public init(id: String, habitId: String, day: String, createdAt: String, updatedAt: String, deletedAt: String?) {
        self.id = id
        self.habitId = habitId
        self.day = day
        self.createdAt = createdAt
        self.updatedAt = updatedAt
        self.deletedAt = deletedAt
    }

    public func encode(to encoder: Encoder) throws {
        var c = encoder.container(keyedBy: CodingKeys.self)
        try c.encode(id, forKey: .id)
        try c.encode(habitId, forKey: .habitId)
        try c.encode(day, forKey: .day)
        try c.encode(createdAt, forKey: .createdAt)
        try c.encode(updatedAt, forKey: .updatedAt)
        try c.encode(deletedAt, forKey: .deletedAt)
    }
}

public enum Frequencia: Hashable, Sendable {
    case diaria
    case semanal([Int])
    case intervalo(Int)

    private static let siglas = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"]

    public init?(_ texto: String) {
        if texto == "daily" { self = .diaria; return }
        if texto.hasPrefix("weekly:") {
            let partes = texto.dropFirst("weekly:".count).split(separator: ",").map(String.init)
            let dias = partes.compactMap { Frequencia.siglas.firstIndex(of: $0) }
            if dias.count == partes.count && !dias.isEmpty { self = .semanal(dias) } else { return nil }
            return
        }
        if texto.hasPrefix("interval:"), let n = Int(texto.dropFirst("interval:".count)), n > 0 {
            self = .intervalo(n)
            return
        }
        return nil
    }

    public var texto: String {
        switch self {
        case .diaria: "daily"
        case let .semanal(dias): "weekly:" + dias.sorted().map { Frequencia.siglas[$0] }.joined(separator: ",")
        case let .intervalo(n): "interval:\(n)"
        }
    }

    public var rotulo: String {
        switch self {
        case .diaria: "diária"
        case let .semanal(dias): dias.sorted().map { ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"][$0] }.joined(separator: " ")
        case let .intervalo(n): "a cada \(n) dias"
        }
    }

    public var passo: Int {
        switch self {
        case .diaria: 1
        case .semanal: 7
        case let .intervalo(n): n
        }
    }

    public func cabe(noDia diaSemana: Int, dia: String, checks: [String]) -> Bool {
        switch self {
        case .diaria: return true
        case let .semanal(dias): return dias.contains(diaSemana)
        case let .intervalo(n):
            if checks.contains(dia) { return true }
            guard let ultimoCheck = checks.filter({ $0 < dia }).max(), let decorridos = diasEntre(ultimoCheck, dia) else { return true }
            return decorridos >= n
        }
    }

    public func serie(dia: String, checks: [String]) -> Int {
        let dias = Set(checks)
        var atual = dia
        if !dias.contains(atual) {
            guard let anterior = DiaLocal.somar(atual, -passo) else { return 0 }
            atual = anterior
            guard dias.contains(atual) else { return 0 }
        }
        var total = 0
        while dias.contains(atual) {
            total += 1
            guard let anterior = DiaLocal.somar(atual, -passo) else { break }
            atual = anterior
        }
        return total
    }
}

public struct HabitoDoDia: Equatable, Sendable, Identifiable {
    public var habito: Habito
    public var feito: Bool
    public var serie: Int
    public var cabe: Bool
    public var id: String { habito.id }

    public init(habito: Habito, feito: Bool, serie: Int, cabe: Bool) {
        self.habito = habito
        self.feito = feito
        self.serie = serie
        self.cabe = cabe
    }
}

public enum DiaLocal {
    public static func de(_ ms: Int64, offsetMin: Int) -> String {
        let p = partesLocais(ms, offsetMin)
        return String(format: "%04d-%02d-%02d", p.ano, p.mes, p.dia)
    }

    public static func partes(_ dia: String) -> (ano: Int, mes: Int, dia: Int)? {
        let t = Array(dia.utf8)
        guard t.count == 10, t[4] == 45, t[7] == 45 else { return nil }
        guard let ano = Int(dia.prefix(4)), let mes = Int(dia.dropFirst(5).prefix(2)), let dia = Int(dia.suffix(2)), dataValida(ano, mes, dia) else { return nil }
        return (ano, mes, dia)
    }

    public static func somar(_ dia: String, _ dias: Int) -> String? {
        guard let numero = numero(dia) else { return nil }
        let c = civilDeDias(Int64(numero + dias))
        return String(format: "%04d-%02d-%02d", c.ano, c.mes, c.dia)
    }

    public static func numero(_ dia: String) -> Int? {
        guard let p = partes(dia) else { return nil }
        return Int(diasDesdeEpoca(ano: p.ano, mes: p.mes, dia: p.dia))
    }
}

public func diasEntre(_ de: String, _ ate: String) -> Int? {
    guard let a = DiaLocal.numero(de), let b = DiaLocal.numero(ate) else { return nil }
    return b - a
}

public func idCheck(_ habitId: String, _ dia: String) -> String {
    idOcorrencia(habitId, DiaLocal.numero(dia) ?? 0)
}
