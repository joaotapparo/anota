import Foundation
import GRDB

private let mesesLongos = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"]
private let semanaLonga = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"]

public enum Mes {
    public static func de(_ dia: String) -> String { String(dia.prefix(7)) }

    public static func nome(_ mes: String) -> String {
        guard let n = Int(mes.dropFirst(5).prefix(2)), (1...12).contains(n) else { return "" }
        return mesesLongos[n - 1]
    }

    public static func somar(_ mes: String, _ passo: Int) -> String {
        guard let ano = Int(mes.prefix(4)), let n = Int(mes.dropFirst(5).prefix(2)) else { return mes }
        let total = ano * 12 + n - 1 + passo
        return String(format: "%04d-%02d", total / 12, total % 12 + 1)
    }
}

public extension String {
    var mes: String { Mes.de(self) }
}

public func rotuloDoDia(_ dia: String, hoje: String) -> String {
    if dia == hoje { return "hoje" }
    if dia == DiaLocal.somar(hoje, -1) { return "ontem" }
    if dia == DiaLocal.somar(hoje, 1) { return "amanhã" }
    guard let p = DiaLocal.partes(dia) else { return dia }
    let curto = String(format: "%02d/%02d", p.dia, p.mes)
    return dia.prefix(4) == hoje.prefix(4) ? curto : curto + String(format: "/%02d", p.ano % 100)
}

public struct Regra: Equatable, Sendable {
    public enum Frequencia: String, CaseIterable, Sendable { case mensal = "monthly", semanal = "weekly", anual = "yearly" }
    public var frequencia: Frequencia
    public var diaDoMes: Int
    public var diaDaSemana: Int
    public var mes: Int

    public init(frequencia: Frequencia = .mensal, diaDoMes: Int = 1, diaDaSemana: Int = 1, mes: Int = 1) {
        self.frequencia = frequencia
        self.diaDoMes = diaDoMes
        self.diaDaSemana = diaDaSemana
        self.mes = mes
    }

    public init(_ r: Recorrente) {
        self.init(frequencia: Frequencia(rawValue: r.frequency) ?? .mensal, diaDoMes: r.dayOfMonth ?? 1, diaDaSemana: r.dayOfWeek ?? 1, mes: r.month ?? 1)
    }

    public var texto: String {
        switch frequencia {
        case .mensal: "todo dia \(diaDoMes)"
        case .semanal: "\(diaDaSemana == 0 || diaDaSemana == 6 ? "todo" : "toda") \(semanaLonga[diaDaSemana % 7])"
        case .anual: "todo ano · \(String(format: "%02d/%02d", diaDoMes, mes))"
        }
    }

    public func inicio(hoje: String) -> String {
        guard let p = DiaLocal.partes(hoje), let numero = DiaLocal.numero(hoje) else { return hoje }
        if frequencia == .semanal {
            let semana = ((numero + 4) % 7 + 6) % 7
            let alvo = (diaDaSemana + 6) % 7
            return alvo >= semana ? hoje : DiaLocal.somar(hoje, 7 - semana) ?? hoje
        }
        if frequencia == .anual && mes != p.mes { return hoje }
        return min(diaDoMes, diasNoMes(p.ano, p.mes)) >= p.dia ? hoje : Mes.somar(Mes.de(hoje), 1) + "-01"
    }

    func aplicar(_ r: inout Recorrente) {
        r.frequency = frequencia.rawValue
        r.dayOfMonth = frequencia == .semanal ? nil : diaDoMes
        r.dayOfWeek = frequencia == .semanal ? diaDaSemana : nil
        r.month = frequencia == .anual ? mes : nil
    }
}

public struct DadosDinheiro: Equatable, Sendable {
    public var contas: [Conta] = []
    public var categorias: [Categoria] = []
    public var lancamentos: [Lancamento] = []
    public var ajustes: [Ajuste] = []
    public var metas: [Orcamento] = []
    public var recorrentes: [Recorrente] = []
    public var compras: [ItemCompra] = []

    public init() {}

    public static func ler(_ db: Database) throws -> DadosDinheiro {
        var d = DadosDinheiro()
        d.contas = try Conta.fetchAll(db, sql: "SELECT * FROM accounts WHERE deleted_at IS NULL ORDER BY sort, name, id")
        d.categorias = try Categoria.fetchAll(db, sql: "SELECT * FROM categories WHERE deleted_at IS NULL ORDER BY sort, name, id")
        d.lancamentos = try Lancamento.fetchAll(db, sql: "SELECT * FROM transactions WHERE deleted_at IS NULL")
        d.ajustes = try Ajuste.fetchAll(db, sql: "SELECT * FROM balance_adjustments WHERE deleted_at IS NULL")
        d.metas = try Orcamento.fetchAll(db, sql: "SELECT * FROM budgets WHERE deleted_at IS NULL")
        d.recorrentes = try Recorrente.fetchAll(db, sql: "SELECT * FROM recurring_transactions WHERE deleted_at IS NULL ORDER BY description, id")
        d.compras = try ItemCompra.fetchAll(db, sql: "SELECT * FROM shopping_items WHERE deleted_at IS NULL AND closed_at IS NULL ORDER BY checked_at IS NOT NULL, created_at, id")
        return d
    }

    public func mes(_ mes: String) -> MesFinanceiro {
        FinancasVista.mes(mes, contas: contas, categorias: categorias, lancamentos: lancamentos, ajustes: ajustes, metas: metas)
    }

    public func nomeDaConta(_ id: String) -> String { contas.first { $0.id == id }?.name ?? "conta" }
    public func nomeDaCategoria(_ id: String?) -> String { categorias.first { $0.id == id }?.name ?? "sem categoria" }
}

public extension MesFinanceiro {
    var metasPct: Int? {
        let limite = metas.reduce(0) { $0 + ($1.limiteCents ?? 0) }
        guard limite > 0 else { return nil }
        let usado = metas.reduce(0) { $0 + min($1.gastoCents, $1.limiteCents ?? 0) }
        return Int((Double(usado) / Double(limite) * 100).rounded())
    }

    func gasto(_ categoria: String) -> Int { categorias.first { $0.categoria?.id == categoria }?.gastoCents ?? 0 }

    func dias(conta: String?) -> [DiaDoExtrato] {
        var dias: [DiaDoExtrato] = []
        for l in lancamentos where conta == nil || l.accountId == conta {
            if dias.last?.dia == l.day { dias[dias.count - 1].lancamentos.append(l) } else { dias.append(DiaDoExtrato(dia: l.day, lancamentos: [l])) }
        }
        return dias
    }
}

public struct DiaDoExtrato: Equatable, Sendable, Identifiable {
    public var dia: String
    public var lancamentos: [Lancamento]
    public var id: String { dia }
    public var somaCents: Int { lancamentos.reduce(0) { $0 + $1.sinal } }
}

public extension Repositorio {
    @discardableResult
    func criarConta(_ nome: String) async throws -> Conta {
        let agora = relogio.agora(), instante = paraIso(agora)
        return try await banco.escritor.write { db in
            let sort = try Int.fetchOne(db, sql: "SELECT COALESCE(MAX(sort) + 1, 0) FROM accounts WHERE deleted_at IS NULL") ?? 0
            let c = Conta(id: uuidv7(agora), name: nome, sort: sort, createdAt: instante, updatedAt: instante)
            try c.save(db)
            try Fila.marcar(db, .conta, c.id, c.updatedAt)
            return c
        }
    }

    @discardableResult
    func criarCategoria(_ nome: String) async throws -> Categoria {
        let agora = relogio.agora(), instante = paraIso(agora)
        return try await banco.escritor.write { db in
            let sort = try Int.fetchOne(db, sql: "SELECT COALESCE(MAX(sort) + 1, 0) FROM categories WHERE deleted_at IS NULL") ?? 0
            let c = Categoria(id: uuidv7(agora), name: nome, sort: sort, createdAt: instante, updatedAt: instante)
            try c.save(db)
            try Fila.marcar(db, .categoria, c.id, c.updatedAt)
            return c
        }
    }

    @discardableResult
    func duplicarLancamento(_ id: String) async throws -> Lancamento {
        let agora = relogio.agora(), instante = paraIso(agora), hoje = DiaLocal.de(agora, offsetMin: relogio.offset())
        return try await banco.escritor.write { db in
            guard let l = try Lancamento.fetchOne(db, key: id), l.deletedAt == nil else { throw ErroRepositorio.naoEncontrada }
            let c = Lancamento(id: uuidv7(agora), accountId: l.accountId, categoryId: l.categoryId, kind: l.kind, amountCents: l.amountCents, description: l.description, notes: l.notes, day: hoje, reimbursableBy: l.reimbursableBy, createdAt: instante, updatedAt: instante)
            try c.save(db)
            try Fila.marcar(db, .lancamento, c.id, c.updatedAt)
            return c
        }
    }

    @discardableResult
    func criarRecorrente(descricao: String, centavos: Int, tipo: TipoLancamento, conta: String, categoria: String?, regra: Regra, comoTarefa: Bool = false, varia: Bool = false) async throws -> Recorrente {
        let agora = relogio.agora(), instante = paraIso(agora), hoje = DiaLocal.de(agora, offsetMin: relogio.offset())
        var r = Recorrente(id: uuidv7(agora), description: descricao, amountCents: centavos, kind: tipo, accountId: conta, categoryId: categoria, frequency: "monthly", dayOfMonth: nil, dayOfWeek: nil, month: nil, startDay: regra.inicio(hoje: hoje), endDay: nil, active: true, asTask: comoTarefa, variable: varia, createdAt: instante, updatedAt: instante, deletedAt: nil)
        regra.aplicar(&r)
        let nova = r
        try await banco.escritor.write { db in try salvar(db, nova) }
        return nova
    }

    @discardableResult
    func editarRecorrente(_ id: String, descricao: String, centavos: Int, tipo: TipoLancamento, conta: String, categoria: String?, regra: Regra, comoTarefa: Bool = false, varia: Bool = false) async throws -> Recorrente {
        let hoje = DiaLocal.de(relogio.agora(), offsetMin: relogio.offset())
        return try await mudarRecorrente(id) { r in
            let mudou = Regra(r) != regra
            r.description = descricao
            r.amountCents = centavos
            r.kind = tipo
            r.accountId = conta
            r.categoryId = categoria
            r.asTask = comoTarefa
            r.variable = varia
            regra.aplicar(&r)
            if mudou { r.startDay = regra.inicio(hoje: hoje) }
        }
    }

    @discardableResult
    func ativarRecorrente(_ id: String, _ ativa: Bool) async throws -> Recorrente {
        let hoje = DiaLocal.de(relogio.agora(), offsetMin: relogio.offset())
        return try await mudarRecorrente(id) { r in
            if ativa && !r.active { r.startDay = Regra(r).inicio(hoje: hoje) }
            r.active = ativa
        }
    }

    @discardableResult
    func excluirRecorrente(_ id: String) async throws -> Recorrente {
        try await mudarRecorrente(id, apagar: true) { _ in }
    }

    @discardableResult
    func restaurarRecorrente(_ id: String) async throws -> Recorrente {
        try await mudarRecorrente(id, apagar: false) { _ in }
    }

    @discardableResult
    func excluirAjuste(_ id: String) async throws -> Ajuste {
        try await banco.escritor.write { db in
            guard var a = try Ajuste.fetchOne(db, key: id), a.deletedAt == nil else { throw ErroRepositorio.naoEncontrada }
            a.updatedAt = carimbo(depoisDe: a.updatedAt)
            a.deletedAt = a.updatedAt
            try a.save(db)
            try Fila.marcar(db, .ajuste, a.id, a.updatedAt)
            return a
        }
    }

    private func mudarRecorrente(_ id: String, apagar: Bool? = nil, _ mudar: @Sendable (inout Recorrente) -> Void) async throws -> Recorrente {
        try await banco.escritor.write { db in
            guard var r = try Recorrente.fetchOne(db, key: id), r.deletedAt == nil || apagar == false else { throw ErroRepositorio.naoEncontrada }
            mudar(&r)
            r.updatedAt = carimbo(depoisDe: r.updatedAt)
            if let apagar { r.deletedAt = apagar ? r.updatedAt : nil }
            try salvar(db, r)
            return r
        }
    }

    private func salvar(_ db: Database, _ r: Recorrente) throws {
        try r.save(db)
        try Fila.marcar(db, .recorrente, r.id, r.updatedAt)
        try Estado.gravar(db, "gerar-recorrentes", "1")
    }
}

public let valorEstimado = "valor estimado"

public struct ContaVariavel: Hashable, Sendable {
    public var tarefa: Tarefa
    public var nome: String
    public var estimativa: Int
    public var ultimo: Int?
    public var sugestao: Int
}

public extension Repositorio {
    func contaVariavel(_ tarefa: String) async throws -> ContaVariavel? {
        try await banco.escritor.read { db in
            guard let t = try Tarefa.fetchOne(db, key: tarefa), !t.feita,
                  let d = try Detalhe.fetchOne(db, key: t.idDoDetalhe), let conta = d.billId,
                  let r = try Recorrente.fetchOne(db, key: conta), r.deletedAt == nil, r.variable else { return nil }
            let ultimo = try Int.fetchOne(db, sql: "SELECT amount_cents FROM transactions WHERE deleted_at IS NULL AND recurring_id = ? AND notes != ? ORDER BY recurring_period DESC LIMIT 1", arguments: [conta, valorEstimado])
            return ContaVariavel(tarefa: t, nome: r.description, estimativa: r.amountCents, ultimo: ultimo, sugestao: d.paidCents ?? ultimo ?? r.amountCents)
        }
    }

    @discardableResult
    func pagar(_ c: ContaVariavel, centavos: Int?) async throws -> Tarefa {
        try await mudarDetalhe(c.tarefa.id) { $0.paidCents = centavos }
        return try await concluir(c.tarefa.id)
    }
}
