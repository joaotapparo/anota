import Foundation
import GRDB

public struct Previsto: Equatable, Sendable, Identifiable {
    public var recorrente: Recorrente
    public var periodo: String
    public var vencimento: String
    public var id: String { "\(recorrente.id)|\(periodo)" }
}

public struct Previsao: Equatable, Sendable {
    public var ate = ""
    public var itens: [Previsto] = []
    public var entradasCents = 0
    public var saidasCents = 0
    public var saldoCents = 0
    public init() {}
}

public struct Par: Equatable, Sendable {
    public var atual: Int
    public var anterior: Int
    public init(atual: Int = 0, anterior: Int = 0) {
        self.atual = atual
        self.anterior = anterior
    }
    public var diferenca: Int { atual - anterior }
}

public struct ComparacaoCategoria: Equatable, Sendable, Identifiable {
    public var categoria: String?
    public var par: Par
    public var id: String { categoria ?? "sem-categoria" }
}

public struct Comparacao: Equatable, Sendable {
    public var total = Par()
    public var ateODia: Int?
    public var categorias: [ComparacaoCategoria] = []
    public init() {}
}

public struct ResumoDaSemana: Equatable, Sendable {
    public var de = ""
    public var ate = ""
    public var tarefas = Par()
    public var habitos = Par()
    public var agua = Par()
    public var gastos = Par()
    public var maiorCategoria: String?
    public var maiorCents = 0
    public init() {}
}

public extension Regra {
    func periodo(em dia: String) -> (periodo: String, vencimento: String)? {
        guard let p = DiaLocal.partes(dia), let n = DiaLocal.numero(dia) else { return nil }
        if frequencia == .semanal {
            guard let segunda = DiaLocal.somar(dia, -(((n + 4) % 7 + 6) % 7)), let vence = DiaLocal.somar(segunda, (diaDaSemana + 6) % 7) else { return nil }
            return (segunda, vence)
        }
        if frequencia == .anual && mes != p.mes { return nil }
        let vence = String(format: "%04d-%02d-%02d", p.ano, p.mes, min(diaDoMes, diasNoMes(p.ano, p.mes)))
        return (frequencia == .anual ? String(p.ano) : String(dia.prefix(7)), vence)
    }
}

public func vencimentos(_ r: Recorrente, de: String, ate: String) -> [Previsto] {
    guard r.active, r.deletedAt == nil else { return [] }
    let regra = Regra(r)
    var saida: [Previsto] = [], dia = de
    while dia <= ate {
        if let p = regra.periodo(em: dia), !saida.contains(where: { $0.periodo == p.periodo }),
           p.vencimento >= de, p.vencimento <= ate, p.vencimento >= r.startDay, r.endDay.map({ p.vencimento <= $0 }) ?? true {
            saida.append(Previsto(recorrente: r, periodo: p.periodo, vencimento: p.vencimento))
        }
        guard let proximo = DiaLocal.somar(dia, 1) else { break }
        dia = proximo
    }
    return saida
}

public func fimDoMes(_ dia: String) -> String {
    guard let p = DiaLocal.partes(dia) else { return dia }
    return String(format: "%04d-%02d-%02d", p.ano, p.mes, diasNoMes(p.ano, p.mes))
}

public extension DadosDinheiro {
    func prever(hoje: String) -> Previsao {
        var p = Previsao()
        p.ate = fimDoMes(hoje)
        let feitos = Set(lancamentos.compactMap { l in l.recurringId.map { "\($0)|\(l.recurringPeriod ?? "")" } })
        p.itens = recorrentes
            .flatMap { vencimentos($0, de: $0.asTask ? hoje.mes + "-01" : hoje, ate: p.ate) }
            .filter { !feitos.contains($0.id) }
            .sorted { ($0.vencimento, $0.recorrente.id) < ($1.vencimento, $1.recorrente.id) }
        for i in p.itens {
            if i.recorrente.kind == .entrada { p.entradasCents += i.recorrente.amountCents } else { p.saidasCents += i.recorrente.amountCents }
        }
        p.saldoCents = mes(hoje.mes).saldoTotalCents + p.entradasCents - p.saidasCents
        return p
    }

    func comparar(mes: String, hoje: String) -> Comparacao {
        var c = Comparacao()
        let limite = hoje.mes == mes && hoje != fimDoMes(hoje) ? String(hoje.suffix(2)) : "31"
        let antes = Mes.somar(mes, -1)
        var somas: [String?: Par] = [:]
        for l in lancamentos where l.kind == .saida && l.reimbursableBy == nil && String(l.day.suffix(2)) <= limite {
            if l.day.mes == mes { somas[l.categoryId, default: Par()].atual += l.amountCents }
            if l.day.mes == antes { somas[l.categoryId, default: Par()].anterior += l.amountCents }
        }
        c.categorias = somas.map { ComparacaoCategoria(categoria: $0.key, par: $0.value) }
            .sorted { (-abs($0.par.diferenca), $0.id) < (-abs($1.par.diferenca), $1.id) }
        c.total = Par(atual: c.categorias.reduce(0) { $0 + $1.par.atual }, anterior: c.categorias.reduce(0) { $0 + $1.par.anterior })
        c.ateODia = limite == "31" ? nil : Int(limite)
        return c
    }

    var aReceber: [Lancamento] {
        lancamentos.filter { $0.reembolsavel && $0.reimbursedOn == nil }.sorted { ($0.day, $0.id) > ($1.day, $1.id) }
    }

    var devedores: [String] {
        var vistos: [String] = []
        for l in lancamentos.sorted(by: { $0.day > $1.day }) { if let d = l.reimbursableBy, !vistos.contains(d) { vistos.append(d) } }
        return vistos
    }
}

public extension Vistas {
    static func semana(_ db: Database, hoje: String, offset: Int) throws -> ResumoDaSemana {
        var r = ResumoDaSemana()
        guard let n = DiaLocal.numero(hoje) else { return r }
        let passados = ((n + 4) % 7 + 6) % 7
        guard let de = DiaLocal.somar(hoje, -passados), let deAntes = DiaLocal.somar(de, -7), let ateAntes = DiaLocal.somar(hoje, -7) else { return r }
        r.de = de
        r.ate = hoje
        func par(_ sql: String) throws -> Par {
            func total(_ a: String, _ b: String) throws -> Int { Int((try Double.fetchOne(db, sql: sql, arguments: [a, b]) ?? 0).rounded()) }
            return Par(atual: try total(de, hoje), anterior: try total(deAntes, ateAntes))
        }
        func contar(_ a: String, _ b: String) throws -> Int {
            try String.fetchAll(db, sql: "SELECT completed_at FROM tasks WHERE deleted_at IS NULL AND status = 'done' AND completed_at IS NOT NULL")
                .compactMap(doIso).map { DiaLocal.de($0, offsetMin: offset) }.filter { $0 >= a && $0 <= b }.count
        }
        r.tarefas = Par(atual: try contar(de, hoje), anterior: try contar(deAntes, ateAntes))
        r.habitos = try par("SELECT COUNT(*) FROM habit_checks WHERE deleted_at IS NULL AND day >= ? AND day <= ?")
        let agua = try par("SELECT SUM(value) FROM registros WHERE deleted_at IS NULL AND kind = 'agua' AND day >= ? AND day <= ?")
        func media(_ v: Int) -> Int { Int((Double(v) / Double(passados + 1)).rounded()) }
        r.agua = Par(atual: media(agua.atual), anterior: media(agua.anterior))
        r.gastos = try par("SELECT SUM(amount_cents) FROM transactions WHERE deleted_at IS NULL AND kind = 'expense' AND reimbursable_by IS NULL AND day >= ? AND day <= ?")
        if let maior = try Row.fetchOne(db, sql: """
            SELECT category_id AS c, SUM(amount_cents) AS n FROM transactions
            WHERE deleted_at IS NULL AND kind = 'expense' AND reimbursable_by IS NULL AND category_id IS NOT NULL AND day >= ? AND day <= ?
            GROUP BY category_id ORDER BY n DESC, c LIMIT 1
            """, arguments: [de, hoje]) {
            r.maiorCategoria = maior["c"]
            r.maiorCents = maior["n"]
        }
        return r
    }

    static func buscar(_ db: Database, _ busca: String, limite: Int = 30) throws -> Achados {
        var a = Achados()
        guard busca.contains(where: { !$0.isWhitespace }) else { return a }
        a.tarefas = Array(try Tarefa.fetchAll(db, sql: "SELECT * FROM tasks WHERE deleted_at IS NULL ORDER BY status = 'done', COALESCE(completed_at, due_at, created_at) DESC").filter { combina("\($0.title) \($0.notes)", busca) }.prefix(limite))
        a.habitos = Array(try Habito.fetchAll(db, sql: "SELECT * FROM habits WHERE deleted_at IS NULL AND archived = 0 ORDER BY title").filter { combina("\($0.title) \($0.notes)", busca) }.prefix(limite))
        a.compras = Array(try ItemCompra.fetchAll(db, sql: "SELECT * FROM shopping_items WHERE deleted_at IS NULL AND closed_at IS NULL ORDER BY created_at").filter { combina($0.title, busca) }.prefix(limite))
        let nomes = Dictionary(uniqueKeysWithValues: try Categoria.fetchAll(db).map { ($0.id, $0.name) })
        a.lancamentos = Array(try Lancamento.fetchAll(db, sql: "SELECT * FROM transactions WHERE deleted_at IS NULL ORDER BY day DESC, created_at DESC")
            .filter { combina("\($0.description) \($0.notes) \($0.categoryId.flatMap { nomes[$0] } ?? "") \($0.reimbursableBy ?? "")", busca) }.prefix(limite))
        return a
    }
}

public struct Achados: Equatable, Sendable {
    public var tarefas: [Tarefa] = []
    public var habitos: [Habito] = []
    public var compras: [ItemCompra] = []
    public var lancamentos: [Lancamento] = []
    public var vazio: Bool { tarefas.isEmpty && habitos.isEmpty && compras.isEmpty && lancamentos.isEmpty }
    public init() {}
}

public func paraBusca(_ texto: String) -> String { texto.folding(options: [.diacriticInsensitive, .caseInsensitive], locale: nil) }

public func combina(_ texto: String, _ busca: String) -> Bool {
    let alvo = paraBusca(texto), termos = paraBusca(busca).split(whereSeparator: \.isWhitespace)
    return !termos.isEmpty && termos.allSatisfy { alvo.contains($0) }
}

public struct GastoFalado: Equatable, Sendable {
    public var kind: TipoLancamento
    public var amountCents: Int
    public var description: String
    public var categoryId: String?
    public var accountId: String?
    public var day: String
}

public func lerGasto(_ frase: String, categorias: [(id: String, nome: String)], contas: [(id: String, nome: String)], hoje: String) -> GastoFalado? {
    let valor = #/(?:r\$\s*)?(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?(?:\s*(?:reais|real|contos|conto|pila))?(?:\s+e\s+(\d{1,2})(?:\s+centavos)?)?/#.ignoresCase()
    let sobra = #/^(?:(?:gastei|paguei|comprei|lancar|lançar|lanca|lança|recebi|ganhei|entrou|foi|foram|de|do|da|no|na|nos|nas|com|em|por|pelo|pela|um|uma|o|a)\s+)+/#.ignoresCase()
    let ponta = #/\s+(?:de|do|da|no|na|com|em|por)$/#.ignoresCase()
    func normal(_ t: String) -> String { " " + paraBusca(t).split { !$0.isLetter && !$0.isNumber }.joined(separator: " ") + " " }
    func contem(_ t: String, _ nome: String) -> Bool { normal(t).contains(normal(nome)) }
    func sem(_ t: String, _ palavra: String) -> String {
        guard let r = t.range(of: palavra, options: [.caseInsensitive, .diacriticInsensitive]) else { return t }
        return t.replacingCharacters(in: r, with: " ")
    }
    func limpar(_ t: String) -> String {
        let junto = t.split(whereSeparator: \.isWhitespace).joined(separator: " ") + " "
        return junto.replacing(sobra, with: "").trimmingCharacters(in: .whitespaces).replacing(ponta, with: "").trimmingCharacters(in: .whitespaces)
    }

    var texto = frase.precomposedStringWithCanonicalMapping.trimmingCharacters(in: .whitespacesAndNewlines)
    guard let m = texto.firstMatch(of: valor), let inteiro = Int(m.1.replacing(".", with: "")), inteiro <= 1_000_000_00 else { return nil }
    let centavos = m.2.map { Int(String($0).padding(toLength: 2, withPad: "0", startingAt: 0)) ?? 0 } ?? m.3.flatMap { Int($0) } ?? 0
    let total = inteiro * 100 + centavos
    guard total > 0 else { return nil }
    let tipo: TipoLancamento = ["recebi", "ganhei", "entrou"].contains { contem(texto, $0) } ? .entrada : .saida
    texto.replaceSubrange(m.range, with: " ")
    var dia = hoje
    for (palavra, passo) in [("anteontem", -2), ("ontem", -1), ("hoje", 0)] where contem(texto, palavra) {
        dia = DiaLocal.somar(hoje, passo) ?? hoje
        texto = sem(texto, palavra)
        break
    }
    func maior(_ lista: [(id: String, nome: String)]) -> (id: String, nome: String)? { lista.filter { contem(texto, $0.nome) }.max { $0.nome.count < $1.nome.count } }
    let conta = contas.count > 1 ? maior(contas) : nil
    if let conta { texto = sem(texto, conta.nome) }
    let categoria = maior(categorias)
    var descricao = limpar(texto)
    if let categoria {
        let resto = limpar(sem(texto, categoria.nome))
        descricao = resto.isEmpty ? categoria.nome.lowercased() : resto
    }
    if descricao.isEmpty { descricao = tipo == .saida ? "gasto" : "entrada" }
    return GastoFalado(kind: tipo, amountCents: total, description: String(descricao.prefix(500)), categoryId: categoria?.id, accountId: conta?.id, day: dia)
}

public extension DadosDinheiro {
    func contaHabitual(_ categoria: String?) -> String? {
        let vivas = contas.filter { !$0.archived }, ids = Set(vivas.map(\.id))
        let recentes = lancamentos.filter { $0.kind == .saida && ids.contains($0.accountId) }.sorted { ($0.day, $0.createdAt) > ($1.day, $1.createdAt) }
        return (recentes.first { $0.categoryId == categoria } ?? recentes.first)?.accountId ?? vivas.first?.id
    }

    func categoriasUsadas(_ limite: Int) -> [Categoria] {
        var usos: [String: Int] = [:]
        for l in lancamentos where l.kind == .saida { if let c = l.categoryId { usos[c, default: 0] += 1 } }
        return Array(categorias.sorted { (usos[$0.id] ?? 0, $1.name) > (usos[$1.id] ?? 0, $0.name) }.prefix(limite))
    }
}

public enum ErroGasto: Error { case semValor, semConta }

public extension Repositorio {
    func lancarFrase(_ frase: String) async throws -> (lancamento: Lancamento, dados: DadosDinheiro) {
        let dados = try await banco.escritor.read { try DadosDinheiro.ler($0) }
        let vivas = dados.contas.filter { !$0.archived }, hoje = DiaLocal.de(relogio.agora(), offsetMin: relogio.offset())
        guard let g = lerGasto(frase, categorias: dados.categorias.map { ($0.id, $0.name) }, contas: vivas.map { ($0.id, $0.name) }, hoje: hoje) else { throw ErroGasto.semValor }
        guard let conta = g.accountId ?? dados.contaHabitual(g.categoryId) else { throw ErroGasto.semConta }
        return (try await lancar(conta: conta, categoria: g.categoryId, tipo: g.kind, centavos: g.amountCents, descricao: g.description, dia: g.day), dados)
    }
}
