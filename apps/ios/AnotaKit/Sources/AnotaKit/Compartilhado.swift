import Foundation
import GRDB

public enum Compartilhado {
    public static let grupo = "group.com.joaotapparo.anota"

    public static var pasta: URL {
        FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: grupo) ?? .applicationSupportDirectory
    }

    public static var caminhoBanco: URL { pasta.appending(path: "anota.sqlite") }

    public static var preferencias: UserDefaults { UserDefaults(suiteName: grupo) ?? .standard }

    public static func migrarBancoAntigo(de antiga: URL, para nova: URL) throws {
        let fm = FileManager.default
        guard antiga != nova, fm.fileExists(atPath: antiga.path), !fm.fileExists(atPath: nova.path) else { return }
        try fm.createDirectory(at: nova.deletingLastPathComponent(), withIntermediateDirectories: true)
        for sufixo in ["-wal", "-shm"] {
            let de = URL(filePath: antiga.path + sufixo), para = URL(filePath: nova.path + sufixo)
            if fm.fileExists(atPath: de.path) { try fm.moveItem(at: de, to: para) }
        }
        try fm.moveItem(at: antiga, to: nova)
    }

    nonisolated(unsafe) private static var aberto: Banco?
    private static let trava = NSLock()

    public static func banco() throws -> Banco {
        trava.lock()
        defer { trava.unlock() }
        if let aberto { return aberto }
        let b = try Banco(caminho: caminhoBanco)
        aberto = b
        return b
    }

    public static func suspender() { NotificationCenter.default.post(name: Database.suspendNotification, object: nil) }
    public static func retomar() { NotificationCenter.default.post(name: Database.resumeNotification, object: nil) }
}

public struct Resumo: Equatable, Sendable {
    public var abertas: [Tarefa] = []
    public var feitas = 0
    public var total = 0
    public var semArea = 0
    public var habitos: [HabitoDoDia] = []
    public var saldoCents = 0
    public var gastoCents = 0
    public var metasPct: Int?
    public var limiteCents = 0
    public var categorias: [Categoria] = []
    public var agua = AguaDoDia()
    public var cursor: String?
    public init() {}
}

extension Vistas {
    public static func resumo(_ db: Database, agora: Int64, offset: Int) throws -> Resumo {
        let h = try hoje(db, agora: agora, offset: offset)
        var r = Resumo()
        r.abertas = h.abertas
        r.feitas = h.feitas.count
        r.total = h.total
        r.semArea = try Int.fetchOne(db, sql: "SELECT COUNT(*) FROM tasks WHERE deleted_at IS NULL AND status = 'open' AND area_id IS NULL AND project_id IS NULL") ?? 0
        r.habitos = try habitosDoDia(db, dia: DiaLocal.de(agora, offsetMin: offset)).filter(\.cabe)
        let dinheiro = try DadosDinheiro.ler(db), mes = dinheiro.mes(DiaLocal.de(agora, offsetMin: offset).mes)
        r.saldoCents = mes.saldoTotalCents
        r.gastoCents = mes.saidasCents
        r.metasPct = mes.metasPct
        r.limiteCents = mes.metas.reduce(0) { $0 + ($1.limiteCents ?? 0) }
        r.categorias = dinheiro.categoriasUsadas(4)
        let registros = try Registro.fetchAll(db, sql: "SELECT * FROM registros WHERE kind = 'agua' AND deleted_at IS NULL")
        let metas = try RegistroMeta.fetchAll(db, sql: "SELECT * FROM registro_metas WHERE kind = 'agua' AND deleted_at IS NULL ORDER BY updated_at DESC")
        r.agua = AguaVista.doDia(registros, metas: metas, dia: DiaLocal.de(agora, offsetMin: offset), offsetMin: offset)
        r.cursor = try Estado.ler(db, "cursor")
        return r
    }

    public static func comData(_ db: Database) throws -> [Tarefa] {
        try Tarefa.fetchAll(db, sql: "SELECT * FROM tasks WHERE deleted_at IS NULL AND status = 'open' AND (due_at IS NOT NULL OR pinned = 1)")
    }
}
