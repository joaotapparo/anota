import Foundation
import GRDB

public let versaoSchema = 7

public final class Banco: Sendable {
    public let escritor: any DatabaseWriter

    public init(caminho: URL?) throws {
        if let caminho {
            try FileManager.default.createDirectory(at: caminho.deletingLastPathComponent(), withIntermediateDirectories: true)
            var config = Configuration()
            config.foreignKeysEnabled = false
            config.observesSuspensionNotifications = true
            config.busyMode = .timeout(5)
            escritor = try DatabasePool(path: caminho.path, configuration: config)
        } else {
            escritor = try DatabaseQueue()
        }
        try Banco.migrador.migrate(escritor)
    }

    public static func emMemoria() throws -> Banco { try Banco(caminho: nil) }

    static var migrador: DatabaseMigrator {
        var m = DatabaseMigrator()
        m.registerMigration("v1") { db in
            try db.execute(sql: """
                CREATE TABLE areas (
                  id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL, sort INTEGER NOT NULL DEFAULT 0,
                  created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT
                );
                CREATE TABLE projects (
                  id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL, area_id TEXT, notes TEXT NOT NULL DEFAULT '',
                  archived INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT
                );
                CREATE TABLE tasks (
                  id TEXT PRIMARY KEY NOT NULL, title TEXT NOT NULL, notes TEXT NOT NULL DEFAULT '',
                  area_id TEXT, project_id TEXT, inbox INTEGER NOT NULL DEFAULT 1, pinned INTEGER NOT NULL DEFAULT 0,
                  due_at TEXT, recurrence TEXT, series_id TEXT, series_idx INTEGER,
                  status TEXT NOT NULL DEFAULT 'open', completed_at TEXT,
                  created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT
                );
                CREATE INDEX tasks_status_due ON tasks (status, due_at);
                CREATE INDEX tasks_updated ON tasks (updated_at);
                CREATE UNIQUE INDEX tasks_serie ON tasks (series_id, series_idx) WHERE series_id IS NOT NULL;
                CREATE TABLE pendentes (
                  tipo TEXT NOT NULL, id TEXT NOT NULL, updated_at TEXT NOT NULL, PRIMARY KEY (tipo, id)
                );
                CREATE TABLE estado (chave TEXT PRIMARY KEY NOT NULL, valor TEXT NOT NULL);
                """)
        }
        m.registerMigration("v2") { db in
            try db.execute(sql: """
                CREATE TABLE habits (
                  id TEXT PRIMARY KEY NOT NULL, title TEXT NOT NULL, notes TEXT NOT NULL DEFAULT '', area_id TEXT,
                  frequency TEXT NOT NULL DEFAULT 'daily', archived INTEGER NOT NULL DEFAULT 0,
                  created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT
                );
                CREATE TABLE habit_checks (
                  id TEXT PRIMARY KEY NOT NULL, habit_id TEXT NOT NULL, day TEXT NOT NULL,
                  created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT
                );
                CREATE UNIQUE INDEX habit_checks_dia ON habit_checks (habit_id, day);
                CREATE INDEX habit_checks_updated ON habit_checks (updated_at);
                """)
        }
        m.registerMigration("v3") { db in
            try db.execute(sql: """
                CREATE TABLE registros (
                  id TEXT PRIMARY KEY NOT NULL, kind TEXT NOT NULL, value REAL, unit TEXT, notes TEXT NOT NULL DEFAULT '',
                  day TEXT NOT NULL, recorded_at TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT
                );
                CREATE INDEX registros_kind_day ON registros (kind, day);
                CREATE TABLE registro_metas (
                  id TEXT PRIMARY KEY NOT NULL, kind TEXT NOT NULL, goal REAL NOT NULL,
                  created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT
                );
                """)
        }
        m.registerMigration("v4") { db in
            try db.execute(sql: """
                CREATE TABLE accounts (
                  id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL, sort INTEGER NOT NULL DEFAULT 0, archived INTEGER NOT NULL DEFAULT 0,
                  created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT
                );
                CREATE TABLE categories (
                  id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL, icon TEXT, color TEXT, sort INTEGER NOT NULL DEFAULT 0,
                  created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT
                );
                CREATE TABLE transactions (
                  id TEXT PRIMARY KEY NOT NULL, account_id TEXT NOT NULL, category_id TEXT, kind TEXT NOT NULL,
                  amount_cents INTEGER NOT NULL, description TEXT NOT NULL, notes TEXT NOT NULL DEFAULT '', day TEXT NOT NULL,
                  source TEXT NOT NULL DEFAULT 'manual', recurring_id TEXT, recurring_period TEXT,
                  reimbursable_by TEXT, reimbursed_on TEXT, card_statement TEXT,
                  created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT
                );
                CREATE INDEX transactions_day ON transactions (day);
                CREATE TABLE budgets (
                  id TEXT PRIMARY KEY NOT NULL, category_id TEXT NOT NULL, monthly_limit_cents INTEGER NOT NULL,
                  created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT
                );
                CREATE TABLE recurring_transactions (
                  id TEXT PRIMARY KEY NOT NULL, description TEXT NOT NULL, amount_cents INTEGER NOT NULL, kind TEXT NOT NULL,
                  account_id TEXT NOT NULL, category_id TEXT, frequency TEXT NOT NULL DEFAULT 'monthly',
                  day_of_month INTEGER, day_of_week INTEGER, month INTEGER, start_day TEXT NOT NULL, end_day TEXT,
                  active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT
                );
                CREATE TABLE balance_adjustments (
                  id TEXT PRIMARY KEY NOT NULL, account_id TEXT NOT NULL, day TEXT NOT NULL, amount_cents INTEGER NOT NULL,
                  note TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT
                );
                """)
        }
        m.registerMigration("v5") { db in
            try db.execute(sql: """
                ALTER TABLE recurring_transactions ADD COLUMN as_task INTEGER NOT NULL DEFAULT 0;
                CREATE TABLE shopping_items (
                  id TEXT PRIMARY KEY NOT NULL, title TEXT NOT NULL, quantity TEXT NOT NULL DEFAULT '', checked_at TEXT, closed_at TEXT,
                  created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT
                );
                """)
        }
        m.registerMigration("v6") { db in
            try db.execute(sql: """
                CREATE TABLE task_details (
                  id TEXT PRIMARY KEY NOT NULL, minutes INTEGER, kind TEXT NOT NULL DEFAULT 'do', place TEXT, next_step TEXT NOT NULL DEFAULT '',
                  steps TEXT NOT NULL DEFAULT '[]', occurrence TEXT, step INTEGER NOT NULL DEFAULT 0, wait_until TEXT,
                  postponed INTEGER NOT NULL DEFAULT 0, postponed_on TEXT, hidden_until TEXT, sessions INTEGER NOT NULL DEFAULT 0,
                  created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT
                );
                CREATE TABLE day_plans (
                  id TEXT PRIMARY KEY NOT NULL, day TEXT NOT NULL, task_ids TEXT NOT NULL DEFAULT '[]', accepted_at TEXT, closed_at TEXT,
                  created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT
                );
                """)
        }
        m.registerMigration("v7") { db in
            try db.execute(sql: """
                ALTER TABLE recurring_transactions ADD COLUMN variable INTEGER NOT NULL DEFAULT 0;
                ALTER TABLE task_details ADD COLUMN bill_id TEXT;
                ALTER TABLE task_details ADD COLUMN paid_cents INTEGER;
                """)
        }
        return m
    }
}

enum Estado {
    static func ler(_ db: Database, _ chave: String) throws -> String? {
        try String.fetchOne(db, sql: "SELECT valor FROM estado WHERE chave = ?", arguments: [chave])
    }

    static func gravar(_ db: Database, _ chave: String, _ valor: String) throws {
        try db.execute(sql: "INSERT INTO estado (chave, valor) VALUES (?, ?) ON CONFLICT (chave) DO UPDATE SET valor = excluded.valor", arguments: [chave, valor])
    }
}

enum Fila {
    static func marcar(_ db: Database, _ tipo: Tipo, _ id: String, _ updatedAt: String) throws {
        try db.execute(
            sql: "INSERT INTO pendentes (tipo, id, updated_at) VALUES (?, ?, ?) ON CONFLICT (tipo, id) DO UPDATE SET updated_at = excluded.updated_at",
            arguments: [tipo.rawValue, id, updatedAt]
        )
    }

    static func ids(_ db: Database, _ tipo: Tipo) throws -> [String] {
        try String.fetchAll(db, sql: "SELECT id FROM pendentes WHERE tipo = ? ORDER BY updated_at", arguments: [tipo.rawValue])
    }

    static func tirar(_ db: Database, _ tipo: Tipo, _ id: String, seAinda updatedAt: String) throws {
        try db.execute(sql: "DELETE FROM pendentes WHERE tipo = ? AND id = ? AND updated_at = ?", arguments: [tipo.rawValue, id, updatedAt])
    }

    static func tamanho(_ db: Database) throws -> Int {
        try Int.fetchOne(db, sql: "SELECT COUNT(*) FROM pendentes") ?? 0
    }
}
