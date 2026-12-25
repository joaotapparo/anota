import Foundation
import GRDB

public struct Conexao: Equatable, Sendable {
    public var url: URL
    public var token: String

    public init(url: URL, token: String) {
        self.url = url
        self.token = token
    }
}

public protocol Transporte: Sendable {
    func enviar(_ pedido: URLRequest) async throws -> (Data, HTTPURLResponse)
}

public struct TransporteRede: Transporte {
    let sessao: URLSession

    public init(sessao: URLSession = .shared) { self.sessao = sessao }

    public func enviar(_ pedido: URLRequest) async throws -> (Data, HTTPURLResponse) {
        let (dados, resposta) = try await sessao.data(for: pedido)
        guard let http = resposta as? HTTPURLResponse else { throw URLError(.badServerResponse) }
        return (dados, http)
    }
}

public enum ErroSync: Error, Equatable {
    case semConexao
    case naoAutorizado
    case schemaIncompativel(Int)
    case servidor(Int, String)
    case semRede
}

public struct ResultadoSync: Equatable, Sendable {
    public var enviadas: Int
    public var recebidas: Int
}

struct Meta: Decodable { let schema: Int }
struct Pull: Decodable {
    let cursor: String
    let areas: [Area]
    let projects: [Projeto]
    let tasks: [Tarefa]
    let habits: [Habito]
    let habit_checks: [HabitoCheck]
    let registros: [Registro]
    let registro_metas: [RegistroMeta]
    let accounts: [Conta]
    let categories: [Categoria]
    let transactions: [Lancamento]
    let budgets: [Orcamento]
    let recurring_transactions: [Recorrente]
    let balance_adjustments: [Ajuste]
    let shopping_items: [ItemCompra]
    let task_details: [Detalhe]
    let day_plans: [PlanoDoDia]

    enum CodingKeys: String, CodingKey { case cursor, areas, projects, tasks, habits, habit_checks, registros, registro_metas, accounts, categories, transactions, budgets, recurring_transactions, balance_adjustments, shopping_items, task_details, day_plans }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        cursor = try c.decode(String.self, forKey: .cursor)
        areas = try c.decode([Area].self, forKey: .areas)
        projects = try c.decode([Projeto].self, forKey: .projects)
        tasks = try c.decode([Tarefa].self, forKey: .tasks)
        habits = try c.decodeIfPresent([Habito].self, forKey: .habits) ?? []
        habit_checks = try c.decodeIfPresent([HabitoCheck].self, forKey: .habit_checks) ?? []
        registros = try c.decodeIfPresent([Registro].self, forKey: .registros) ?? []
        registro_metas = try c.decodeIfPresent([RegistroMeta].self, forKey: .registro_metas) ?? []
        accounts = try c.decodeIfPresent([Conta].self, forKey: .accounts) ?? []
        categories = try c.decodeIfPresent([Categoria].self, forKey: .categories) ?? []
        transactions = try c.decodeIfPresent([Lancamento].self, forKey: .transactions) ?? []
        budgets = try c.decodeIfPresent([Orcamento].self, forKey: .budgets) ?? []
        recurring_transactions = try c.decodeIfPresent([Recorrente].self, forKey: .recurring_transactions) ?? []
        balance_adjustments = try c.decodeIfPresent([Ajuste].self, forKey: .balance_adjustments) ?? []
        shopping_items = try c.decodeIfPresent([ItemCompra].self, forKey: .shopping_items) ?? []
        task_details = try c.decodeIfPresent([Detalhe].self, forKey: .task_details) ?? []
        day_plans = try c.decodeIfPresent([PlanoDoDia].self, forKey: .day_plans) ?? []
    }
}
struct Push: Encodable {
    let areas: [Area]; let projects: [Projeto]; let tasks: [Tarefa]; let habits: [Habito]; let habit_checks: [HabitoCheck]; let registros: [Registro]; let registro_metas: [RegistroMeta]
    let accounts: [Conta]; let categories: [Categoria]; let transactions: [Lancamento]; let budgets: [Orcamento]; let recurring_transactions: [Recorrente]; let balance_adjustments: [Ajuste]; let shopping_items: [ItemCompra]
    let task_details: [Detalhe]; let day_plans: [PlanoDoDia]

    var total: Int {
        areas.count + projects.count + tasks.count + habits.count + habit_checks.count + registros.count + registro_metas.count
            + accounts.count + categories.count + transactions.count + budgets.count + recurring_transactions.count + balance_adjustments.count + shopping_items.count + task_details.count + day_plans.count
    }
}
struct Falha: Decodable { let erro: String }

public actor SyncEngine {
    let banco: Banco
    let transporte: any Transporte
    let conexao: @Sendable () -> Conexao?
    let relogio: Relogio

    public init(banco: Banco, transporte: any Transporte = TransporteRede(), relogio: Relogio = .sistema, conexao: @escaping @Sendable () -> Conexao?) {
        self.banco = banco
        self.transporte = transporte
        self.conexao = conexao
        self.relogio = relogio
    }

    private func pedir(_ caminho: String, metodo: String = "GET", corpo: Data? = nil, consulta: [URLQueryItem] = []) async throws -> Data {
        guard let c = conexao() else { throw ErroSync.semConexao }
        var partes = URLComponents(url: c.url.appending(path: caminho), resolvingAgainstBaseURL: false)
        if !consulta.isEmpty { partes?.queryItems = consulta }
        guard let url = partes?.url else { throw ErroSync.semConexao }
        var pedido = URLRequest(url: url, timeoutInterval: 20)
        pedido.httpMethod = metodo
        pedido.setValue("Bearer \(c.token)", forHTTPHeaderField: "Authorization")
        if let corpo {
            pedido.httpBody = corpo
            pedido.setValue("application/json", forHTTPHeaderField: "Content-Type")
        }
        let dados: Data, resposta: HTTPURLResponse
        do {
            (dados, resposta) = try await transporte.enviar(pedido)
        } catch {
            throw ErroSync.semRede
        }
        if resposta.statusCode == 401 { throw ErroSync.naoAutorizado }
        guard (200..<300).contains(resposta.statusCode) else {
            throw ErroSync.servidor(resposta.statusCode, (try? JSONDecoder().decode(Falha.self, from: dados))?.erro ?? "erro_interno")
        }
        return dados
    }

    public func verificar() async throws {
        let meta = try JSONDecoder().decode(Meta.self, from: try await pedir("v1/meta"))
        if meta.schema != versaoSchema { throw ErroSync.schemaIncompativel(meta.schema) }
    }

    @discardableResult
    public func sincronizar() async throws -> ResultadoSync {
        try await verificar()
        let enviadas = try await empurrar()
        try? await gerarRecorrentes()
        let recebidas = try await puxar()
        return ResultadoSync(enviadas: enviadas, recebidas: recebidas)
    }

    func gerarRecorrentes() async throws {
        guard try await banco.escritor.read({ db in try Estado.ler(db, "gerar-recorrentes") }) == "1" else { return }
        let faltaEnviar = try await banco.escritor.read { db in try !Fila.ids(db, .recorrente).isEmpty }
        _ = try await pedir("v1/financas/resumo", consulta: [URLQueryItem(name: "tz", value: String(relogio.offset()))])
        if !faltaEnviar { try await banco.escritor.write { db in try Estado.gravar(db, "gerar-recorrentes", "0") } }
    }

    func empurrar() async throws -> Int {
        let lote = try await banco.escritor.read { db in
            Push(
                areas: try Area.fetchAll(db, keys: try Fila.ids(db, .area)),
                projects: try Projeto.fetchAll(db, keys: try Fila.ids(db, .projeto)),
                tasks: try Tarefa.fetchAll(db, keys: try Fila.ids(db, .tarefa)),
                habits: try Habito.fetchAll(db, keys: try Fila.ids(db, .habito)),
                habit_checks: try HabitoCheck.fetchAll(db, keys: try Fila.ids(db, .habitoCheck)),
                registros: try Registro.fetchAll(db, keys: try Fila.ids(db, .registro)),
                registro_metas: try RegistroMeta.fetchAll(db, keys: try Fila.ids(db, .registroMeta)),
                accounts: try Conta.fetchAll(db, keys: try Fila.ids(db, .conta)),
                categories: try Categoria.fetchAll(db, keys: try Fila.ids(db, .categoria)),
                transactions: try Lancamento.fetchAll(db, keys: try Fila.ids(db, .lancamento)),
                budgets: try Orcamento.fetchAll(db, keys: try Fila.ids(db, .orcamento)),
                recurring_transactions: try Recorrente.fetchAll(db, keys: try Fila.ids(db, .recorrente)),
                balance_adjustments: try Ajuste.fetchAll(db, keys: try Fila.ids(db, .ajuste)),
                shopping_items: try ItemCompra.fetchAll(db, keys: try Fila.ids(db, .compra)),
                task_details: try Detalhe.fetchAll(db, keys: try Fila.ids(db, .detalhe)),
                day_plans: try PlanoDoDia.fetchAll(db, keys: try Fila.ids(db, .plano))
            )
        }
        let total = lote.total
        if total == 0 { return 0 }
        _ = try await pedir("v1/sync", metodo: "POST", corpo: try JSONEncoder().encode(lote), consulta: [URLQueryItem(name: "tz", value: String(relogio.offset()))])
        try await banco.escritor.write { db in
            for a in lote.areas { try Fila.tirar(db, .area, a.id, seAinda: a.updatedAt) }
            for p in lote.projects { try Fila.tirar(db, .projeto, p.id, seAinda: p.updatedAt) }
            for t in lote.tasks { try Fila.tirar(db, .tarefa, t.id, seAinda: t.updatedAt) }
            for h in lote.habits { try Fila.tirar(db, .habito, h.id, seAinda: h.updatedAt) }
            for c in lote.habit_checks { try Fila.tirar(db, .habitoCheck, c.id, seAinda: c.updatedAt) }
            for r in lote.registros { try Fila.tirar(db, .registro, r.id, seAinda: r.updatedAt) }
            for m in lote.registro_metas { try Fila.tirar(db, .registroMeta, m.id, seAinda: m.updatedAt) }
            for x in lote.accounts { try Fila.tirar(db, .conta, x.id, seAinda: x.updatedAt) }
            for x in lote.categories { try Fila.tirar(db, .categoria, x.id, seAinda: x.updatedAt) }
            for x in lote.transactions { try Fila.tirar(db, .lancamento, x.id, seAinda: x.updatedAt) }
            for x in lote.budgets { try Fila.tirar(db, .orcamento, x.id, seAinda: x.updatedAt) }
            for x in lote.recurring_transactions { try Fila.tirar(db, .recorrente, x.id, seAinda: x.updatedAt) }
            for x in lote.balance_adjustments { try Fila.tirar(db, .ajuste, x.id, seAinda: x.updatedAt) }
            for x in lote.shopping_items { try Fila.tirar(db, .compra, x.id, seAinda: x.updatedAt) }
            for x in lote.task_details { try Fila.tirar(db, .detalhe, x.id, seAinda: x.updatedAt) }
            for x in lote.day_plans { try Fila.tirar(db, .plano, x.id, seAinda: x.updatedAt) }
        }
        return total
    }

    func puxar() async throws -> Int {
        let cursor = try await banco.escritor.read { db in try Estado.ler(db, "cursor") }
        let dados = try await pedir("v1/sync", consulta: cursor.map { [URLQueryItem(name: "since", value: $0)] } ?? [])
        let pull = try JSONDecoder().decode(Pull.self, from: dados)
        return try await banco.escritor.write { db in
            var aplicadas = 0
            for a in pull.areas where try Area.fetchOne(db, key: a.id).map({ a.updatedAt > $0.updatedAt }) ?? true {
                try a.save(db); aplicadas += 1
            }
            for p in pull.projects where try Projeto.fetchOne(db, key: p.id).map({ p.updatedAt > $0.updatedAt }) ?? true {
                try p.save(db); aplicadas += 1
            }
            for t in pull.tasks where try Tarefa.fetchOne(db, key: t.id).map({ t.updatedAt > $0.updatedAt }) ?? true {
                try t.save(db); aplicadas += 1
            }
            for h in pull.habits where try Habito.fetchOne(db, key: h.id).map({ h.updatedAt > $0.updatedAt }) ?? true {
                try h.save(db); aplicadas += 1
            }
            for c in pull.habit_checks where try HabitoCheck.fetchOne(db, key: c.id).map({ c.updatedAt > $0.updatedAt }) ?? true {
                try c.save(db); aplicadas += 1
            }
            for r in pull.registros where try Registro.fetchOne(db, key: r.id).map({ r.updatedAt > $0.updatedAt }) ?? true {
                try r.save(db); aplicadas += 1
            }
            for m in pull.registro_metas where try RegistroMeta.fetchOne(db, key: m.id).map({ m.updatedAt > $0.updatedAt }) ?? true {
                for outra in try RegistroMeta.fetchAll(db, sql: "SELECT * FROM registro_metas WHERE kind = ? AND id != ?", arguments: [m.kind, m.id]) {
                    try outra.delete(db)
                    try db.execute(sql: "DELETE FROM pendentes WHERE tipo = ? AND id = ?", arguments: [Tipo.registroMeta.rawValue, outra.id])
                }
                try m.save(db); aplicadas += 1
            }
            aplicadas += try Self.aplicar(db, pull.accounts)
            aplicadas += try Self.aplicar(db, pull.categories)
            aplicadas += try Self.aplicar(db, pull.transactions)
            aplicadas += try Self.aplicar(db, pull.recurring_transactions)
            aplicadas += try Self.aplicar(db, pull.balance_adjustments)
            aplicadas += try Self.aplicar(db, pull.shopping_items)
            aplicadas += try Self.aplicar(db, pull.task_details)
            for m in pull.day_plans where try PlanoDoDia.fetchOne(db, key: m.id).map({ m.updatedAt > $0.updatedAt }) ?? true {
                for outro in try PlanoDoDia.fetchAll(db, sql: "SELECT * FROM day_plans WHERE day = ? AND id != ?", arguments: [m.day, m.id]) {
                    try outro.delete(db)
                    try db.execute(sql: "DELETE FROM pendentes WHERE tipo = ? AND id = ?", arguments: [Tipo.plano.rawValue, outro.id])
                }
                try m.save(db); aplicadas += 1
            }
            for m in pull.budgets where try Orcamento.fetchOne(db, key: m.id).map({ m.updatedAt > $0.updatedAt }) ?? true {
                for outra in try Orcamento.fetchAll(db, sql: "SELECT * FROM budgets WHERE category_id = ? AND id != ?", arguments: [m.categoryId, m.id]) {
                    try outra.delete(db)
                    try db.execute(sql: "DELETE FROM pendentes WHERE tipo = ? AND id = ?", arguments: [Tipo.orcamento.rawValue, outra.id])
                }
                try m.save(db); aplicadas += 1
            }
            try Estado.gravar(db, "cursor", pull.cursor)
            return aplicadas
        }
    }

    private nonisolated static func aplicar<T: PersistableRecord & FetchableRecord & Identifiable & Sincronizavel>(_ db: Database, _ itens: [T]) throws -> Int where T.ID == String {
        var n = 0
        for item in itens where try T.fetchOne(db, key: item.id).map({ item.updatedAt > $0.updatedAt }) ?? true {
            try item.save(db)
            n += 1
        }
        return n
    }
}

protocol Sincronizavel { var updatedAt: String { get } }
extension Conta: Sincronizavel {}
extension Categoria: Sincronizavel {}
extension Lancamento: Sincronizavel {}
extension Recorrente: Sincronizavel {}
extension Ajuste: Sincronizavel {}
extension ItemCompra: Sincronizavel {}
