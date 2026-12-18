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
}

public enum Tipo: String, Codable, Sendable {
    case area, projeto, tarefa
}
