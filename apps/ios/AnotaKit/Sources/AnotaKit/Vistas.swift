import GRDB

public struct Hoje: Equatable, Sendable {
    public var atrasadas: [Tarefa] = []
    public var hoje: [Tarefa] = []
    public var feitas: [Tarefa] = []

    public var total: Int { atrasadas.count + hoje.count + feitas.count }
    public var abertas: [Tarefa] { atrasadas + hoje }
    public init() {}
}

public struct AguaDia: Equatable, Sendable {
    public var dia: String
    public var ml: Double
}

public struct Painel: Equatable, Sendable {
    public var hoje = Hoje()
    public var inbox: [Tarefa] = []
    public var habitos: [HabitoDoDia] = []
    public var agua = AguaDoDia()
    public var aguaSemana: [AguaDia] = []
    public var areas: [Area] = []
    public var projetos: [Projeto] = []
    public var abertasPorArea: [String: Int] = [:]
    public var projetoFeitas: [String: Int] = [:]
    public var projetoTotal: [String: Int] = [:]
    public var pendentes = 0
    public var cursor: String?
    public init() {}
}

private let vivas = "deleted_at IS NULL"

public enum Vistas {
    public static func hoje(_ db: Database, agora: Int64, offset: Int) throws -> Hoje {
        let inicio = paraIso(inicioDoDiaLocal(agora, offset)), fim = paraIso(fimDoDiaLocal(agora, offset))
        let abertas = try Tarefa.fetchAll(db, sql: """
            SELECT * FROM tasks WHERE \(vivas) AND status = 'open' AND (pinned = 1 OR (due_at IS NOT NULL AND due_at < ?))
            ORDER BY due_at IS NULL, due_at, created_at, id
            """, arguments: [fim])
        var h = Hoje()
        h.atrasadas = abertas.filter { ($0.dueAt ?? "~") < inicio }
        h.hoje = abertas.filter { ($0.dueAt ?? "~") >= inicio }
        h.feitas = try Tarefa.fetchAll(db, sql: """
            SELECT * FROM tasks WHERE \(vivas) AND status = 'done' AND completed_at >= ? AND (pinned = 1 OR (due_at IS NOT NULL AND due_at < ?))
            ORDER BY completed_at DESC
            """, arguments: [inicio, fim])
        return h
    }

    public static func inbox(_ db: Database) throws -> [Tarefa] {
        try Tarefa.fetchAll(db, sql: "SELECT * FROM tasks WHERE \(vivas) AND status = 'open' AND inbox = 1 ORDER BY created_at DESC, id DESC")
    }

    public static func habitosDoDia(_ db: Database, dia: String) throws -> [HabitoDoDia] {
        guard let numero = DiaLocal.numero(dia), let desde = DiaLocal.somar(dia, -370) else { return [] }
        let diaSemana = (numero + 4) % 7
        let vivos = try Habito.fetchAll(db, sql: "SELECT * FROM habits WHERE \(vivas) AND archived = 0 ORDER BY rowid")
        var saida: [HabitoDoDia] = []
        for habito in vivos {
            guard let regra = Frequencia(habito.frequency) else { continue }
            let checks = try String.fetchAll(db, sql: "SELECT day FROM habit_checks WHERE habit_id = ? AND deleted_at IS NULL AND day >= ? ORDER BY day", arguments: [habito.id, desde])
            saida.append(HabitoDoDia(habito: habito, feito: checks.contains(dia), serie: regra.serie(dia: dia, checks: checks), cabe: regra.cabe(noDia: diaSemana, dia: dia, checks: checks)))
        }
        return saida.filter(\.cabe) + saida.filter { !$0.cabe }
    }

    public static func daArea(_ db: Database, _ area: String) throws -> [Tarefa] {
        try Tarefa.fetchAll(db, sql: """
            SELECT t.* FROM tasks t LEFT JOIN projects p ON p.id = t.project_id AND p.deleted_at IS NULL
            WHERE t.deleted_at IS NULL AND t.status = 'open' AND COALESCE(t.area_id, p.area_id) = ?
            ORDER BY t.due_at IS NULL, t.due_at, t.created_at
            """, arguments: [area])
    }

    public static func doProjeto(_ db: Database, _ projeto: String) throws -> [Tarefa] {
        try Tarefa.fetchAll(db, sql: """
            SELECT * FROM tasks WHERE \(vivas) AND status = 'open' AND project_id = ?
            ORDER BY due_at IS NULL, due_at, created_at
            """, arguments: [projeto])
    }

    public static func historicoHabito(_ db: Database, _ habito: String, ate dia: String, dias: Int) throws -> [String] {
        guard let desde = DiaLocal.somar(dia, -(dias - 1)) else { return [] }
        return try String.fetchAll(db, sql: "SELECT day FROM habit_checks WHERE habit_id = ? AND deleted_at IS NULL AND day >= ? AND day <= ? ORDER BY day", arguments: [habito, desde, dia])
    }

    public static func aguaSemana(_ db: Database, ate dia: String) throws -> [AguaDia] {
        let dias = (0..<7).reversed().compactMap { DiaLocal.somar(dia, -$0) }
        guard let primeiro = dias.first else { return [] }
        var soma: [String: Double] = [:]
        for linha in try Row.fetchAll(db, sql: "SELECT day, SUM(value) AS ml FROM registros WHERE kind = 'agua' AND \(vivas) AND day >= ? AND day <= ? GROUP BY day", arguments: [primeiro, dia]) {
            soma[linha["day"]] = linha["ml"]
        }
        return dias.map { AguaDia(dia: $0, ml: soma[$0] ?? 0) }
    }

    public static func painel(_ db: Database, agora: Int64, offset: Int) throws -> Painel {
        var p = Painel()
        p.hoje = try hoje(db, agora: agora, offset: offset)
        p.inbox = try inbox(db)
        p.habitos = try habitosDoDia(db, dia: DiaLocal.de(agora, offsetMin: offset))
        p.agua = AguaVista.doDia(
            try Registro.fetchAll(db, sql: "SELECT * FROM registros WHERE kind = 'agua' AND \(vivas)"),
            metas: try RegistroMeta.fetchAll(db, sql: "SELECT * FROM registro_metas WHERE kind = 'agua' AND \(vivas) ORDER BY updated_at DESC"),
            dia: DiaLocal.de(agora, offsetMin: offset), offsetMin: offset
        )
        p.aguaSemana = try aguaSemana(db, ate: DiaLocal.de(agora, offsetMin: offset))
        p.areas = try Area.fetchAll(db, sql: "SELECT * FROM areas WHERE \(vivas) ORDER BY sort, name")
        p.projetos = try Projeto.fetchAll(db, sql: "SELECT * FROM projects WHERE \(vivas) AND archived = 0 ORDER BY name")
        for linha in try Row.fetchAll(db, sql: """
            SELECT COALESCE(t.area_id, p.area_id) AS area, COUNT(*) AS n FROM tasks t LEFT JOIN projects p ON p.id = t.project_id AND p.deleted_at IS NULL
            WHERE t.deleted_at IS NULL AND t.status = 'open' AND COALESCE(t.area_id, p.area_id) IS NOT NULL GROUP BY 1
            """) {
            p.abertasPorArea[linha["area"]] = linha["n"]
        }
        for linha in try Row.fetchAll(db, sql: """
            SELECT project_id AS p, SUM(status = 'done') AS f, COUNT(*) AS n FROM tasks WHERE \(vivas) AND project_id IS NOT NULL GROUP BY 1
            """) {
            p.projetoFeitas[linha["p"]] = linha["f"]
            p.projetoTotal[linha["p"]] = linha["n"]
        }
        p.pendentes = try Fila.tamanho(db)
        p.cursor = try Estado.ler(db, "cursor")
        return p
    }
}
