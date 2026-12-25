import GRDB

public struct Area: Codable, Hashable, Sendable, Identifiable, FetchableRecord, PersistableRecord {
    public static let databaseTableName = "areas"
    public var id: String
    public var name: String
    public var sort: Int
    public var createdAt: String
    public var updatedAt: String
    public var deletedAt: String?

    enum CodingKeys: String, CodingKey, ColumnExpression {
        case id, name, sort
        case createdAt = "created_at", updatedAt = "updated_at", deletedAt = "deleted_at"
    }

    public var codigo: String { String(name.uppercased().prefix(2)) }

    public func encode(to encoder: Encoder) throws {
        var c = encoder.container(keyedBy: CodingKeys.self)
        try c.encode(id, forKey: .id)
        try c.encode(name, forKey: .name)
        try c.encode(sort, forKey: .sort)
        try c.encode(createdAt, forKey: .createdAt)
        try c.encode(updatedAt, forKey: .updatedAt)
        try c.encode(deletedAt, forKey: .deletedAt)
    }
}

public struct Projeto: Codable, Hashable, Sendable, Identifiable, FetchableRecord, PersistableRecord {
    public static let databaseTableName = "projects"
    public var id: String
    public var name: String
    public var areaId: String?
    public var notes: String
    public var archived: Bool
    public var createdAt: String
    public var updatedAt: String
    public var deletedAt: String?

    enum CodingKeys: String, CodingKey, ColumnExpression {
        case id, name, notes, archived
        case areaId = "area_id"
        case createdAt = "created_at", updatedAt = "updated_at", deletedAt = "deleted_at"
    }

    public func encode(to encoder: Encoder) throws {
        var c = encoder.container(keyedBy: CodingKeys.self)
        try c.encode(id, forKey: .id)
        try c.encode(name, forKey: .name)
        try c.encode(areaId, forKey: .areaId)
        try c.encode(notes, forKey: .notes)
        try c.encode(archived, forKey: .archived)
        try c.encode(createdAt, forKey: .createdAt)
        try c.encode(updatedAt, forKey: .updatedAt)
        try c.encode(deletedAt, forKey: .deletedAt)
    }
}

public struct Tarefa: Codable, Hashable, Sendable, Identifiable, FetchableRecord, PersistableRecord {
    public static let databaseTableName = "tasks"
    public var id: String
    public var title: String
    public var notes: String
    public var areaId: String?
    public var projectId: String?
    public var inbox: Bool
    public var pinned: Bool
    public var dueAt: String?
    public var recurrence: String?
    public var seriesId: String?
    public var seriesIdx: Int?
    public var status: String
    public var completedAt: String?
    public var createdAt: String
    public var updatedAt: String
    public var deletedAt: String?

    enum CodingKeys: String, CodingKey, ColumnExpression {
        case id, title, notes, inbox, pinned, recurrence, status
        case areaId = "area_id", projectId = "project_id", dueAt = "due_at"
        case seriesId = "series_id", seriesIdx = "series_idx", completedAt = "completed_at"
        case createdAt = "created_at", updatedAt = "updated_at", deletedAt = "deleted_at"
    }

    public var feita: Bool { status == "done" }

    public init(id: String, title: String, notes: String, areaId: String?, projectId: String?, inbox: Bool, pinned: Bool, dueAt: String?, recurrence: String?, seriesId: String?, seriesIdx: Int?, status: String, completedAt: String?, createdAt: String, updatedAt: String, deletedAt: String?) {
        self.id = id
        self.title = title
        self.notes = notes
        self.areaId = areaId
        self.projectId = projectId
        self.inbox = inbox
        self.pinned = pinned
        self.dueAt = dueAt
        self.recurrence = recurrence
        self.seriesId = seriesId
        self.seriesIdx = seriesIdx
        self.status = status
        self.completedAt = completedAt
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
        try c.encode(projectId, forKey: .projectId)
        try c.encode(inbox, forKey: .inbox)
        try c.encode(pinned, forKey: .pinned)
        try c.encode(dueAt, forKey: .dueAt)
        try c.encode(recurrence, forKey: .recurrence)
        try c.encode(seriesId, forKey: .seriesId)
        try c.encode(seriesIdx, forKey: .seriesIdx)
        try c.encode(status, forKey: .status)
        try c.encode(completedAt, forKey: .completedAt)
        try c.encode(createdAt, forKey: .createdAt)
        try c.encode(updatedAt, forKey: .updatedAt)
        try c.encode(deletedAt, forKey: .deletedAt)
    }
}

public enum Tipo: String, Codable, Sendable {
    case area, projeto, tarefa, habito, habitoCheck = "check", registro, registroMeta = "meta"
    case conta, categoria, lancamento, orcamento, recorrente, ajuste, compra, detalhe, plano
}
