import Foundation
import GRDB

public enum GrupoAbertas: Int, CaseIterable, Comparable, Sendable {
    case atrasadas, hoje, proximas, semData

    public var nome: String { ["atrasadas", "hoje", "próximas", "sem data"][rawValue] }
    public static func < (a: Self, b: Self) -> Bool { a.rawValue < b.rawValue }
}

public extension Tarefa {
    var semArea: Bool { areaId == nil && projectId == nil }
}

public struct Quadro: Equatable, Sendable {
    public var dia = ""
    public var todas: [Tarefa] = []
    public var feitasHoje: [Tarefa] = []
    public var semana: [String: [Tarefa]] = [:]
    public var minutos: [String: Int] = [:]
    public var feitasPorDia: [Int] = Array(repeating: 0, count: 14)
    public var habitos: [String: [Bool]] = [:]
    public init() {}

    public func leva(_ t: Tarefa) -> Int { minutos[t.idDoDetalhe] ?? 25 }
    public func levam(_ ts: [Tarefa]) -> Int { ts.reduce(0) { $0 + leva($1) } }

    public func grupo(_ t: Tarefa, offset: Int) -> GrupoAbertas {
        let vence = t.dueAt.flatMap(doIso).map { DiaLocal.de($0, offsetMin: offset) }
        if let vence, vence < dia { return .atrasadas }
        if t.pinned || vence == dia { return .hoje }
        return vence == nil ? .semData : .proximas
    }

    public func abertas(projetos: Set<String>, offset: Int) -> [Tarefa] {
        todas.filter { t in t.projectId.map { !projetos.contains($0) } ?? true || grupo(t, offset: offset) <= .hoje }
    }

    public func doProjeto(_ id: String) -> [Tarefa] { todas.filter { $0.projectId == id } }

    public func grupos(_ ts: [Tarefa], offset: Int) -> [(GrupoAbertas, [Tarefa])] {
        let por = Dictionary(grouping: ts) { grupo($0, offset: offset) }
        return GrupoAbertas.allCases.compactMap { g in por[g].map { (g, g == .semData ? $0.reversed() : $0) } }
    }
}

public extension Vistas {
    static func quadro(_ db: Database, agora: Int64, offset: Int) throws -> Quadro {
        var q = Quadro()
        q.dia = DiaLocal.de(agora, offsetMin: offset)
        q.todas = try Tarefa.fetchAll(db, sql: "SELECT * FROM tasks WHERE deleted_at IS NULL AND status = 'open' ORDER BY due_at IS NULL, due_at, created_at, id")
        q.feitasHoje = try Tarefa.fetchAll(db, sql: "SELECT * FROM tasks WHERE deleted_at IS NULL AND status = 'done' AND completed_at >= ? ORDER BY completed_at DESC", arguments: [paraIso(inicioDoDiaLocal(agora, offset))])
        let diaSemana = ((DiaLocal.numero(q.dia) ?? 0) + 4) % 7
        let segunda = somaDias(inicioDoDiaLocal(agora, offset), -((diaSemana + 6) % 7), offset)
        for t in try Tarefa.fetchAll(db, sql: "SELECT * FROM tasks WHERE deleted_at IS NULL AND due_at >= ? AND due_at < ? ORDER BY status = 'done', due_at, created_at, id", arguments: [paraIso(segunda), paraIso(somaDias(segunda, 7, offset))]) {
            guard let ms = t.dueAt.flatMap(doIso) else { continue }
            q.semana[DiaLocal.de(ms, offsetMin: offset), default: []].append(t)
        }
        for d in try Detalhe.fetchAll(db, sql: "SELECT * FROM task_details WHERE deleted_at IS NULL") {
            q.minutos[d.id] = d.steps.isEmpty ? d.minutes ?? (d.kind == .decidir ? 5 : d.kind == .sessao ? 45 : 25) : d.steps.reduce(0) { $0 + $1.minutes }
        }
        let desde = DiaLocal.somar(q.dia, -13) ?? q.dia
        for iso in try String.fetchAll(db, sql: "SELECT completed_at FROM tasks WHERE deleted_at IS NULL AND status = 'done' AND completed_at >= ?", arguments: [paraIso(somaDias(inicioDoDiaLocal(agora, offset), -13, offset))]) {
            guard let ms = doIso(iso), let i = diasEntre(desde, DiaLocal.de(ms, offsetMin: offset)), (0..<14).contains(i) else { continue }
            q.feitasPorDia[i] += 1
        }
        let semana = DiaLocal.somar(q.dia, -6) ?? q.dia
        for linha in try Row.fetchAll(db, sql: "SELECT habit_id, day FROM habit_checks WHERE deleted_at IS NULL AND day >= ? AND day <= ?", arguments: [semana, q.dia]) {
            guard let i = diasEntre(semana, linha["day"]), (0..<7).contains(i) else { continue }
            q.habitos[linha["habit_id"], default: Array(repeating: false, count: 7)][i] = true
        }
        return q
    }
}

public struct DiaFuturo: Equatable, Sendable {
    public var dia: String
    public var saldoCents: Int
    public var itens: [Previsto]
    public var entra: Bool { itens.contains { $0.recorrente.kind == .entrada } }
}

public struct Livre: Equatable, Sendable {
    public var cents: Int
    public var dia: String
    public var dias: Int
}

public func livreAte(_ serie: [DiaFuturo]) -> Livre {
    let entrada = serie.indices.first { $0 > 0 && serie[$0].entra }
    let dias = entrada ?? max(0, serie.count - 1)
    let antes = serie.prefix(max(1, entrada ?? serie.count))
    return Livre(cents: antes.map(\.saldoCents).min() ?? 0, dia: dias < serie.count ? serie[dias].dia : "", dias: dias)
}

public struct DiaDoMes: Equatable, Sendable, Identifiable {
    public enum Tipo: Sendable { case hoje, entra, vem, saiu, nada }
    public var dia: Int
    public var data: String
    public var cents: Int
    public var positivo: Bool
    public var tipo: Tipo
    public var id: String { data }
}

public extension DadosDinheiro {
    func futuro(hoje: String, saldo: Int, dias: Int = 35) -> [DiaFuturo] {
        let feitos = Set(lancamentos.compactMap { l in l.recurringId.map { "\($0)|\(l.recurringPeriod ?? "")" } })
        let ate = DiaLocal.somar(hoje, dias - 1) ?? hoje
        var porDia: [String: [Previsto]] = [:]
        for p in recorrentes.flatMap({ vencimentos($0, de: $0.asTask ? hoje.mes + "-01" : hoje, ate: ate) }) where !feitos.contains(p.id) {
            porDia[max(p.vencimento, hoje), default: []].append(p)
        }
        var corre = saldo
        return (0..<dias).compactMap { DiaLocal.somar(hoje, $0) }.map { dia in
            let itens = porDia[dia] ?? []
            corre += itens.reduce(0) { $0 + ($1.recorrente.kind == .entrada ? $1.recorrente.amountCents : -$1.recorrente.amountCents) }
            return DiaFuturo(dia: dia, saldoCents: corre, itens: itens)
        }
    }

    func diasDoMes(_ mes: String, serie: [DiaFuturo], hoje: String) -> [DiaDoMes] {
        guard let total = DiaLocal.partes(fimDoMes(mes + "-01"))?.dia else { return [] }
        var saiu: [String: Int] = [:], entrou: [String: Int] = [:]
        for l in lancamentos where l.day.hasPrefix(mes) {
            if l.kind == .entrada { entrou[l.day, default: 0] += l.amountCents } else if l.reimbursableBy == nil { saiu[l.day, default: 0] += l.amountCents }
        }
        return (1...total).map { d in
            let data = "\(mes)-\(String(format: "%02d", d))", depois = data > hoje
            let vem = depois ? (serie.first { $0.dia == data }?.itens ?? []).reduce(0) { $0 + ($1.recorrente.kind == .entrada ? $1.recorrente.amountCents : -$1.recorrente.amountCents) } : 0
            let s = depois ? 0 : saiu[data] ?? 0, e = depois ? 0 : entrou[data] ?? 0
            let positivo = depois ? vem > 0 : e > s, v = depois ? abs(vem) : max(s, e)
            return DiaDoMes(dia: d, data: data, cents: v, positivo: positivo, tipo: data == hoje ? .hoje : v == 0 ? .nada : positivo ? .entra : depois ? .vem : .saiu)
        }
    }

    func gastosPorMes(ate mes: String, quantos: Int = 6) -> [Par] {
        (0..<quantos).map { i in
            let m = Mes.somar(mes, i - quantos + 1)
            return Par(atual: lancamentos.reduce(0) { $0 + ($1.day.hasPrefix(m) && $1.kind == .saida && $1.reimbursableBy == nil ? $1.amountCents : 0) }, anterior: 0)
        }
    }

    var quemDeve: [(nome: String, cents: Int)] {
        Dictionary(grouping: aReceber) { $0.reimbursableBy ?? "" }.map { ($0.key, $0.value.reduce(0) { $0 + $1.amountCents }) }.sorted { ($1.cents, $0.nome) < ($0.cents, $1.nome) }
    }
}

public extension Recorrente {
    var custoMensal: Int { frequency == "weekly" ? Int((Double(amountCents) * 52 / 12).rounded()) : frequency == "yearly" ? Int((Double(amountCents) / 12).rounded()) : amountCents }

    func diaNoMes(hoje: String) -> Int {
        guard frequency == "weekly" else { return min(dayOfMonth ?? 1, DiaLocal.partes(fimDoMes(hoje))?.dia ?? 31) }
        let n = ((DiaLocal.numero(hoje) ?? 0) + 4) % 7, alvo = ((dayOfWeek ?? 0) + 6) % 7 - (n + 6) % 7
        return DiaLocal.partes(DiaLocal.somar(hoje, alvo) ?? hoje)?.dia ?? 1
    }
}

public enum LeituraDeCaptura: Equatable, Sendable { case tarefa(Captura, area: String?), gasto(GastoFalado) }

public func lerCaptura(_ texto: String, agoraMs: Int64, offsetMin: Int, dinheiro: DadosDinheiro, areas: [Area]) -> LeituraDeCaptura? {
    var frase = texto.trimmingCharacters(in: .whitespacesAndNewlines), area: String?
    if let m = frase.firstMatch(of: #/(?:^|\s)#(\S+)/#), let a = areas.first(where: { paraBusca($0.name).lowercased().hasPrefix(paraBusca(String(m.1)).lowercased()) }) {
        area = a.id
        frase.replaceSubrange(m.range, with: " ")
        frase = frase.split(whereSeparator: \.isWhitespace).joined(separator: " ")
    }
    guard !frase.isEmpty else { return nil }
    let c = analisarCaptura(frase, agoraMs: agoraMs, offsetMin: offsetMin)
    let contas = dinheiro.contas.filter { !$0.archived }
    let futura = (c.dueAt.flatMap(doIso) ?? 0) > agoraMs
    let pareceDinheiro = frase.contains(#/r\$|\breais?\b|\bcontos?\b|\bpila\b|\d,\d{2}(?!\d)/#.ignoresCase()), aFazer = paraBusca(frase).lowercased().contains(#/^[a-z]{2,}[aei]r\b/#)
    if area == nil, !contas.isEmpty, !futura, pareceDinheiro, !aFazer,
       let g = lerGasto(frase, categorias: dinheiro.categorias.map { ($0.id, $0.name) }, contas: contas.map { ($0.id, $0.name) }, hoje: DiaLocal.de(agoraMs, offsetMin: offsetMin)) {
        return .gasto(g)
    }
    return .tarefa(c, area: area)
}
