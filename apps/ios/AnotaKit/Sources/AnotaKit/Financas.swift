import Foundation
import GRDB

public struct Conta: Codable, Hashable, Sendable, Identifiable, FetchableRecord, PersistableRecord {
    public static let databaseTableName = "accounts"
    public var id: String
    public var name: String
    public var sort: Int
    public var archived: Bool
    public var createdAt: String
    public var updatedAt: String
    public var deletedAt: String?

    enum CodingKeys: String, CodingKey, ColumnExpression {
        case id, name, sort, archived
        case createdAt = "created_at", updatedAt = "updated_at", deletedAt = "deleted_at"
    }

    public init(id: String, name: String, sort: Int = 0, archived: Bool = false, createdAt: String, updatedAt: String, deletedAt: String? = nil) {
        self.id = id
        self.name = name
        self.sort = sort
        self.archived = archived
        self.createdAt = createdAt
        self.updatedAt = updatedAt
        self.deletedAt = deletedAt
    }

    public func encode(to encoder: Encoder) throws {
        var c = encoder.container(keyedBy: CodingKeys.self)
        try c.encode(id, forKey: .id)
        try c.encode(name, forKey: .name)
        try c.encode(sort, forKey: .sort)
        try c.encode(archived, forKey: .archived)
        try c.encode(createdAt, forKey: .createdAt)
        try c.encode(updatedAt, forKey: .updatedAt)
        try c.encode(deletedAt, forKey: .deletedAt)
    }
}

public struct Categoria: Codable, Hashable, Sendable, Identifiable, FetchableRecord, PersistableRecord {
    public static let databaseTableName = "categories"
    public var id: String
    public var name: String
    public var icon: String?
    public var color: String?
    public var sort: Int
    public var createdAt: String
    public var updatedAt: String
    public var deletedAt: String?

    enum CodingKeys: String, CodingKey, ColumnExpression {
        case id, name, icon, color, sort
        case createdAt = "created_at", updatedAt = "updated_at", deletedAt = "deleted_at"
    }

    public init(id: String, name: String, icon: String? = nil, color: String? = nil, sort: Int = 0, createdAt: String, updatedAt: String, deletedAt: String? = nil) {
        self.id = id
        self.name = name
        self.icon = icon
        self.color = color
        self.sort = sort
        self.createdAt = createdAt
        self.updatedAt = updatedAt
        self.deletedAt = deletedAt
    }

    public func encode(to encoder: Encoder) throws {
        var c = encoder.container(keyedBy: CodingKeys.self)
        try c.encode(id, forKey: .id)
        try c.encode(name, forKey: .name)
        try c.encode(icon, forKey: .icon)
        try c.encode(color, forKey: .color)
        try c.encode(sort, forKey: .sort)
        try c.encode(createdAt, forKey: .createdAt)
        try c.encode(updatedAt, forKey: .updatedAt)
        try c.encode(deletedAt, forKey: .deletedAt)
    }
}

public enum TipoLancamento: String, Codable, Sendable {
    case entrada = "income", saida = "expense"
}

public struct Lancamento: Codable, Hashable, Sendable, Identifiable, FetchableRecord, PersistableRecord {
    public static let databaseTableName = "transactions"
    public var id: String
    public var accountId: String
    public var categoryId: String?
    public var kind: TipoLancamento
    public var amountCents: Int
    public var description: String
    public var notes: String
    public var day: String
    public var source: String
    public var recurringId: String?
    public var recurringPeriod: String?
    public var reimbursableBy: String?
    public var reimbursedOn: String?
    public var cardStatement: String?
    public var createdAt: String
    public var updatedAt: String
    public var deletedAt: String?

    enum CodingKeys: String, CodingKey, ColumnExpression {
        case id, kind, description, notes, day, source
        case accountId = "account_id", categoryId = "category_id", amountCents = "amount_cents"
        case recurringId = "recurring_id", recurringPeriod = "recurring_period"
        case reimbursableBy = "reimbursable_by", reimbursedOn = "reimbursed_on", cardStatement = "card_statement"
        case createdAt = "created_at", updatedAt = "updated_at", deletedAt = "deleted_at"
    }

    public init(id: String, accountId: String, categoryId: String?, kind: TipoLancamento, amountCents: Int, description: String, notes: String = "", day: String, source: String = "manual", recurringId: String? = nil, recurringPeriod: String? = nil, reimbursableBy: String? = nil, reimbursedOn: String? = nil, cardStatement: String? = nil, createdAt: String, updatedAt: String, deletedAt: String? = nil) {
        self.id = id
        self.accountId = accountId
        self.categoryId = categoryId
        self.kind = kind
        self.amountCents = amountCents
        self.description = description
        self.notes = notes
        self.day = day
        self.source = source
        self.recurringId = recurringId
        self.recurringPeriod = recurringPeriod
        self.reimbursableBy = reimbursableBy
        self.reimbursedOn = reimbursedOn
        self.cardStatement = cardStatement
        self.createdAt = createdAt
        self.updatedAt = updatedAt
        self.deletedAt = deletedAt
    }

    public func encode(to encoder: Encoder) throws {
        var c = encoder.container(keyedBy: CodingKeys.self)
        try c.encode(id, forKey: .id)
        try c.encode(accountId, forKey: .accountId)
        try c.encode(categoryId, forKey: .categoryId)
        try c.encode(kind, forKey: .kind)
        try c.encode(amountCents, forKey: .amountCents)
        try c.encode(description, forKey: .description)
        try c.encode(notes, forKey: .notes)
        try c.encode(day, forKey: .day)
        try c.encode(source, forKey: .source)
        try c.encode(recurringId, forKey: .recurringId)
        try c.encode(recurringPeriod, forKey: .recurringPeriod)
        try c.encode(reimbursableBy, forKey: .reimbursableBy)
        try c.encode(reimbursedOn, forKey: .reimbursedOn)
        try c.encode(cardStatement, forKey: .cardStatement)
        try c.encode(createdAt, forKey: .createdAt)
        try c.encode(updatedAt, forKey: .updatedAt)
        try c.encode(deletedAt, forKey: .deletedAt)
    }

    public var reembolsavel: Bool { reimbursableBy != nil }
    public var sinal: Int { kind == .entrada ? amountCents : -amountCents }
}

public struct Orcamento: Codable, Hashable, Sendable, Identifiable, FetchableRecord, PersistableRecord {
    public static let databaseTableName = "budgets"
    public var id: String
    public var categoryId: String
    public var monthlyLimitCents: Int
    public var createdAt: String
    public var updatedAt: String
    public var deletedAt: String?

    enum CodingKeys: String, CodingKey, ColumnExpression {
        case id
        case categoryId = "category_id", monthlyLimitCents = "monthly_limit_cents"
        case createdAt = "created_at", updatedAt = "updated_at", deletedAt = "deleted_at"
    }

    public init(id: String, categoryId: String, monthlyLimitCents: Int, createdAt: String, updatedAt: String, deletedAt: String? = nil) {
        self.id = id
        self.categoryId = categoryId
        self.monthlyLimitCents = monthlyLimitCents
        self.createdAt = createdAt
        self.updatedAt = updatedAt
        self.deletedAt = deletedAt
    }

    public func encode(to encoder: Encoder) throws {
        var c = encoder.container(keyedBy: CodingKeys.self)
        try c.encode(id, forKey: .id)
        try c.encode(categoryId, forKey: .categoryId)
        try c.encode(monthlyLimitCents, forKey: .monthlyLimitCents)
        try c.encode(createdAt, forKey: .createdAt)
        try c.encode(updatedAt, forKey: .updatedAt)
        try c.encode(deletedAt, forKey: .deletedAt)
    }
}

public struct Recorrente: Codable, Hashable, Sendable, Identifiable, FetchableRecord, PersistableRecord {
    public static let databaseTableName = "recurring_transactions"
    public var id: String
    public var description: String
    public var amountCents: Int
    public var kind: TipoLancamento
    public var accountId: String
    public var categoryId: String?
    public var frequency: String
    public var dayOfMonth: Int?
    public var dayOfWeek: Int?
    public var month: Int?
    public var startDay: String
    public var endDay: String?
    public var active: Bool
    public var asTask = false
    public var variable = false
    public var createdAt: String
    public var updatedAt: String
    public var deletedAt: String?

    enum CodingKeys: String, CodingKey, ColumnExpression {
        case id, description, kind, frequency, month, active, variable
        case asTask = "as_task"
        case amountCents = "amount_cents", accountId = "account_id", categoryId = "category_id"
        case dayOfMonth = "day_of_month", dayOfWeek = "day_of_week", startDay = "start_day", endDay = "end_day"
        case createdAt = "created_at", updatedAt = "updated_at", deletedAt = "deleted_at"
    }

    public func encode(to encoder: Encoder) throws {
        var c = encoder.container(keyedBy: CodingKeys.self)
        try c.encode(id, forKey: .id)
        try c.encode(description, forKey: .description)
        try c.encode(amountCents, forKey: .amountCents)
        try c.encode(kind, forKey: .kind)
        try c.encode(accountId, forKey: .accountId)
        try c.encode(categoryId, forKey: .categoryId)
        try c.encode(frequency, forKey: .frequency)
        try c.encode(dayOfMonth, forKey: .dayOfMonth)
        try c.encode(dayOfWeek, forKey: .dayOfWeek)
        try c.encode(month, forKey: .month)
        try c.encode(startDay, forKey: .startDay)
        try c.encode(endDay, forKey: .endDay)
        try c.encode(active, forKey: .active)
        try c.encode(asTask, forKey: .asTask)
        try c.encode(variable, forKey: .variable)
        try c.encode(createdAt, forKey: .createdAt)
        try c.encode(updatedAt, forKey: .updatedAt)
        try c.encode(deletedAt, forKey: .deletedAt)
    }
}

public struct Ajuste: Codable, Hashable, Sendable, Identifiable, FetchableRecord, PersistableRecord {
    public static let databaseTableName = "balance_adjustments"
    public var id: String
    public var accountId: String
    public var day: String
    public var amountCents: Int
    public var note: String
    public var createdAt: String
    public var updatedAt: String
    public var deletedAt: String?

    enum CodingKeys: String, CodingKey, ColumnExpression {
        case id, day, note
        case accountId = "account_id", amountCents = "amount_cents"
        case createdAt = "created_at", updatedAt = "updated_at", deletedAt = "deleted_at"
    }

    public init(id: String, accountId: String, day: String, amountCents: Int, note: String = "", createdAt: String, updatedAt: String, deletedAt: String? = nil) {
        self.id = id
        self.accountId = accountId
        self.day = day
        self.amountCents = amountCents
        self.note = note
        self.createdAt = createdAt
        self.updatedAt = updatedAt
        self.deletedAt = deletedAt
    }

    public func encode(to encoder: Encoder) throws {
        var c = encoder.container(keyedBy: CodingKeys.self)
        try c.encode(id, forKey: .id)
        try c.encode(accountId, forKey: .accountId)
        try c.encode(day, forKey: .day)
        try c.encode(amountCents, forKey: .amountCents)
        try c.encode(note, forKey: .note)
        try c.encode(createdAt, forKey: .createdAt)
        try c.encode(updatedAt, forKey: .updatedAt)
        try c.encode(deletedAt, forKey: .deletedAt)
    }
}

public struct SaldoConta: Equatable, Sendable, Identifiable {
    public var conta: Conta
    public var saldoCents: Int
    public var id: String { conta.id }
}

public struct GastoCategoria: Equatable, Sendable, Identifiable {
    public var categoria: Categoria?
    public var gastoCents: Int
    public var limiteCents: Int?
    public var id: String { categoria?.id ?? "sem-categoria" }

    public init(categoria: Categoria?, gastoCents: Int, limiteCents: Int?) {
        self.categoria = categoria
        self.gastoCents = gastoCents
        self.limiteCents = limiteCents
    }
}

public struct MesFinanceiro: Equatable, Sendable {
    public var mes: String
    public var contas: [SaldoConta]
    public var entradasCents: Int
    public var saidasCents: Int
    public var aReceberCents: Int
    public var categorias: [GastoCategoria]
    public var metas: [GastoCategoria]
    public var lancamentos: [Lancamento]

    public init(mes: String = "", contas: [SaldoConta] = [], entradasCents: Int = 0, saidasCents: Int = 0, aReceberCents: Int = 0, categorias: [GastoCategoria] = [], metas: [GastoCategoria] = [], lancamentos: [Lancamento] = []) {
        self.mes = mes
        self.contas = contas
        self.entradasCents = entradasCents
        self.saidasCents = saidasCents
        self.aReceberCents = aReceberCents
        self.categorias = categorias
        self.metas = metas
        self.lancamentos = lancamentos
    }

    public var saldoTotalCents: Int { contas.reduce(0) { $0 + $1.saldoCents } }
    public var resultadoCents: Int { entradasCents - saidasCents }
}

public enum FinancasVista {
    public static func saldo(conta: String, lancamentos: [Lancamento], ajustes: [Ajuste]) -> Int {
        let vivos = lancamentos.filter { $0.deletedAt == nil && $0.accountId == conta }
        let movimento = vivos.reduce(0) { $0 + $1.sinal }
        let devolvido = vivos.filter { $0.kind == .saida && $0.reimbursedOn != nil }.reduce(0) { $0 + $1.amountCents }
        let ajustado = ajustes.filter { $0.deletedAt == nil && $0.accountId == conta }.reduce(0) { $0 + $1.amountCents }
        return movimento + devolvido + ajustado
    }

    public static func mes(_ mes: String, contas: [Conta], categorias: [Categoria], lancamentos: [Lancamento], ajustes: [Ajuste], metas: [Orcamento]) -> MesFinanceiro {
        let vivos = lancamentos.filter { $0.deletedAt == nil }
        let doMes = vivos.filter { $0.day.hasPrefix(mes) }
        let proprias = doMes.filter { $0.kind == .saida && !$0.reembolsavel }
        var gastos: [String?: Int] = [:]
        for l in proprias { gastos[l.categoryId, default: 0] += l.amountCents }
        let porId = Dictionary(uniqueKeysWithValues: categorias.filter { $0.deletedAt == nil }.map { ($0.id, $0) })
        let metasVivas = metas.filter { $0.deletedAt == nil }
        let limites = Dictionary(metasVivas.map { ($0.categoryId, $0.monthlyLimitCents) }, uniquingKeysWith: { a, _ in a })
        let porCategoria = gastos
            .map { GastoCategoria(categoria: $0.key.flatMap { porId[$0] }, gastoCents: $0.value, limiteCents: $0.key.flatMap { limites[$0] }) }
            .sorted { ($0.gastoCents, $1.id) > ($1.gastoCents, $0.id) }
        let metasDoMes = metasVivas.compactMap { m -> GastoCategoria? in
            guard let c = porId[m.categoryId] else { return nil }
            return GastoCategoria(categoria: c, gastoCents: gastos[m.categoryId] ?? 0, limiteCents: m.monthlyLimitCents)
        }.sorted { ($0.categoria?.sort ?? 0, $0.id) < ($1.categoria?.sort ?? 0, $1.id) }
        return MesFinanceiro(
            mes: mes,
            contas: contas.filter { $0.deletedAt == nil && !$0.archived }.sorted { ($0.sort, $0.name) < ($1.sort, $1.name) }
                .map { SaldoConta(conta: $0, saldoCents: saldo(conta: $0.id, lancamentos: vivos, ajustes: ajustes)) },
            entradasCents: doMes.filter { $0.kind == .entrada }.reduce(0) { $0 + $1.amountCents },
            saidasCents: proprias.reduce(0) { $0 + $1.amountCents },
            aReceberCents: vivos.filter { $0.kind == .saida && $0.reembolsavel && $0.reimbursedOn == nil }.reduce(0) { $0 + $1.amountCents },
            categorias: porCategoria,
            metas: metasDoMes,
            lancamentos: doMes.sorted { ($0.day, $0.createdAt, $0.id) > ($1.day, $1.createdAt, $1.id) }
        )
    }
}

public func reais(_ centavos: Int, sinal: Bool = false) -> String {
    let negativo = centavos < 0
    let abs = Swift.abs(centavos)
    var inteiro = String(abs / 100)
    var partes: [String] = []
    while inteiro.count > 3 {
        partes.insert(String(inteiro.suffix(3)), at: 0)
        inteiro = String(inteiro.dropLast(3))
    }
    partes.insert(inteiro, at: 0)
    let texto = partes.joined(separator: ".") + "," + String(format: "%02d", abs % 100)
    if negativo { return "−" + texto }
    return sinal && centavos > 0 ? "+" + texto : texto
}

public extension Repositorio {
    func mesFinanceiro(_ mes: String) async throws -> MesFinanceiro {
        try await banco.escritor.read { db in try Self.mesFinanceiro(db, mes) }
    }

    static func mesFinanceiro(_ db: Database, _ mes: String) throws -> MesFinanceiro {
        FinancasVista.mes(
            mes,
            contas: try Conta.fetchAll(db, sql: "SELECT * FROM accounts WHERE deleted_at IS NULL"),
            categorias: try Categoria.fetchAll(db, sql: "SELECT * FROM categories WHERE deleted_at IS NULL"),
            lancamentos: try Lancamento.fetchAll(db, sql: "SELECT * FROM transactions WHERE deleted_at IS NULL"),
            ajustes: try Ajuste.fetchAll(db, sql: "SELECT * FROM balance_adjustments WHERE deleted_at IS NULL"),
            metas: try Orcamento.fetchAll(db, sql: "SELECT * FROM budgets WHERE deleted_at IS NULL")
        )
    }

    @discardableResult
    func lancar(conta: String, categoria: String?, tipo: TipoLancamento, centavos: Int, descricao: String, notas: String = "", dia: String? = nil, devedor: String? = nil) async throws -> Lancamento {
        let agora = relogio.agora()
        let instante = paraIso(agora)
        let l = Lancamento(id: uuidv7(agora), accountId: conta, categoryId: categoria, kind: tipo, amountCents: centavos, description: descricao, notes: notas, day: dia ?? DiaLocal.de(agora, offsetMin: relogio.offset()), reimbursableBy: devedor, createdAt: instante, updatedAt: instante)
        try await banco.escritor.write { db in
            try l.save(db)
            try Fila.marcar(db, .lancamento, l.id, l.updatedAt)
        }
        return l
    }

    @discardableResult
    func editarLancamento(_ id: String, _ mudar: @Sendable (inout Lancamento) -> Void) async throws -> Lancamento {
        try await banco.escritor.write { db in
            guard var l = try Lancamento.fetchOne(db, key: id), l.deletedAt == nil else { throw ErroRepositorio.naoEncontrada }
            let antes = l.amountCents
            mudar(&l)
            if l.amountCents != antes, l.notes == valorEstimado { l.notes = "" }
            l.updatedAt = carimbo(depoisDe: l.updatedAt)
            try l.save(db)
            try Fila.marcar(db, .lancamento, l.id, l.updatedAt)
            return l
        }
    }

    @discardableResult
    func excluirLancamento(_ id: String) async throws -> Lancamento {
        try await marcarExclusao(id, excluir: true)
    }

    @discardableResult
    func restaurarLancamento(_ id: String) async throws -> Lancamento {
        try await marcarExclusao(id, excluir: false)
    }

    private func marcarExclusao(_ id: String, excluir: Bool) async throws -> Lancamento {
        try await banco.escritor.write { db in
            guard var l = try Lancamento.fetchOne(db, key: id) else { throw ErroRepositorio.naoEncontrada }
            l.updatedAt = carimbo(depoisDe: l.updatedAt)
            l.deletedAt = excluir ? l.updatedAt : nil
            try l.save(db)
            try Fila.marcar(db, .lancamento, l.id, l.updatedAt)
            return l
        }
    }

    @discardableResult
    func definirMeta(categoria: String, centavos: Int?) async throws -> Orcamento? {
        try await banco.escritor.write { db in
            let agora = paraIso(relogio.agora())
            let existente = try Orcamento.fetchOne(db, sql: "SELECT * FROM budgets WHERE category_id = ? ORDER BY deleted_at IS NOT NULL, updated_at DESC", arguments: [categoria])
            guard var m = existente ?? centavos.map({ Orcamento(id: uuidv7(relogio.agora()), categoryId: categoria, monthlyLimitCents: $0, createdAt: agora, updatedAt: "") }) else { return nil }
            if let centavos { m.monthlyLimitCents = centavos }
            m.updatedAt = carimbo(depoisDe: m.updatedAt.isEmpty ? nil : m.updatedAt)
            m.deletedAt = centavos == nil ? m.updatedAt : nil
            try m.save(db)
            try Fila.marcar(db, .orcamento, m.id, m.updatedAt)
            return m
        }
    }

    @discardableResult
    func conciliar(conta: String, saldoReal: Int, nota: String = "") async throws -> Ajuste {
        try await banco.escritor.write { db in
            let atual = FinancasVista.saldo(
                conta: conta,
                lancamentos: try Lancamento.fetchAll(db, sql: "SELECT * FROM transactions WHERE deleted_at IS NULL AND account_id = ?", arguments: [conta]),
                ajustes: try Ajuste.fetchAll(db, sql: "SELECT * FROM balance_adjustments WHERE deleted_at IS NULL AND account_id = ?", arguments: [conta])
            )
            let agora = relogio.agora()
            let instante = paraIso(agora)
            let a = Ajuste(id: uuidv7(agora), accountId: conta, day: DiaLocal.de(agora, offsetMin: relogio.offset()), amountCents: saldoReal - atual, note: nota, createdAt: instante, updatedAt: instante)
            try a.save(db)
            try Fila.marcar(db, .ajuste, a.id, a.updatedAt)
            return a
        }
    }
}
