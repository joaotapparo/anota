import Foundation
import GRDB

public struct Passo: Codable, Hashable, Sendable {
    public var title: String
    public var minutes: Int
    public var wait: Bool

    public init(_ title: String, _ minutes: Int, espera: Bool = false) {
        self.title = title
        self.minutes = minutes
        wait = espera
    }
}

public enum TipoDeTarefa: String, Codable, Sendable, CaseIterable { case fazer = "do", sessao = "session", decidir = "decide" }
public enum Lugar: String, Codable, Sendable, CaseIterable { case trabalho = "work", casa = "home", qualquer = "any" }

public struct Detalhe: Codable, Hashable, Sendable, Identifiable, FetchableRecord, PersistableRecord {
    public static let databaseTableName = "task_details"
    public var id: String
    public var minutes: Int?
    public var kind = TipoDeTarefa.fazer
    public var place: Lugar?
    public var nextStep = ""
    public var steps: [Passo] = []
    public var occurrence: String?
    public var step = 0
    public var waitUntil: String?
    public var postponed = 0
    public var postponedOn: String?
    public var hiddenUntil: String?
    public var sessions = 0
    public var billId: String?
    public var paidCents: Int?
    public var createdAt: String
    public var updatedAt: String
    public var deletedAt: String?

    enum CodingKeys: String, CodingKey, ColumnExpression {
        case id, minutes, kind, place, steps, occurrence, step, postponed, sessions
        case nextStep = "next_step", waitUntil = "wait_until", postponedOn = "postponed_on", hiddenUntil = "hidden_until", billId = "bill_id", paidCents = "paid_cents"
        case createdAt = "created_at", updatedAt = "updated_at", deletedAt = "deleted_at"
    }

    public init(id: String, em instante: String) {
        self.id = id
        createdAt = instante
        updatedAt = instante
    }

    public func encode(to encoder: Encoder) throws {
        var c = encoder.container(keyedBy: CodingKeys.self)
        try c.encode(id, forKey: .id)
        try c.encode(minutes, forKey: .minutes)
        try c.encode(kind, forKey: .kind)
        try c.encode(place, forKey: .place)
        try c.encode(nextStep, forKey: .nextStep)
        try c.encode(steps, forKey: .steps)
        try c.encode(occurrence, forKey: .occurrence)
        try c.encode(step, forKey: .step)
        try c.encode(waitUntil, forKey: .waitUntil)
        try c.encode(postponed, forKey: .postponed)
        try c.encode(postponedOn, forKey: .postponedOn)
        try c.encode(hiddenUntil, forKey: .hiddenUntil)
        try c.encode(sessions, forKey: .sessions)
        try c.encode(billId, forKey: .billId)
        try c.encode(paidCents, forKey: .paidCents)
        try c.encode(createdAt, forKey: .createdAt)
        try c.encode(updatedAt, forKey: .updatedAt)
        try c.encode(deletedAt, forKey: .deletedAt)
    }
}

public struct PlanoDoDia: Codable, Hashable, Sendable, Identifiable, FetchableRecord, PersistableRecord {
    public static let databaseTableName = "day_plans"
    public var id: String
    public var day: String
    public var taskIds: [String]
    public var acceptedAt: String?
    public var closedAt: String?
    public var createdAt: String
    public var updatedAt: String
    public var deletedAt: String?

    enum CodingKeys: String, CodingKey, ColumnExpression {
        case id, day
        case taskIds = "task_ids", acceptedAt = "accepted_at", closedAt = "closed_at"
        case createdAt = "created_at", updatedAt = "updated_at", deletedAt = "deleted_at"
    }

    public func encode(to encoder: Encoder) throws {
        var c = encoder.container(keyedBy: CodingKeys.self)
        try c.encode(id, forKey: .id)
        try c.encode(day, forKey: .day)
        try c.encode(taskIds, forKey: .taskIds)
        try c.encode(acceptedAt, forKey: .acceptedAt)
        try c.encode(closedAt, forKey: .closedAt)
        try c.encode(createdAt, forKey: .createdAt)
        try c.encode(updatedAt, forKey: .updatedAt)
        try c.encode(deletedAt, forKey: .deletedAt)
    }
}

extension Detalhe: Sincronizavel {}
extension PlanoDoDia: Sincronizavel {}

public struct ItemDoPlano: Equatable, Sendable, Identifiable {
    public var id: String
    public var minutes = 25
    public var place = Lugar.qualquer
    public var atraso: Int?
    public var hora: Int?
    public var fixada = false
    public var repete = false
    public var adiada = 0
    public var idade = 0
    public var escondida = false
    public var pronta = false

    public init(id: String) { self.id = id }

    public var pontos: Int {
        let prazo = atraso.map { 100 + min($0, 10) } ?? 0
        let rotina = repete && (atraso ?? 0) > 0 ? 18 : 0
        return (pronta ? 300 : 0) + prazo + (fixada ? 40 : 0) + rotina + min(adiada, 10) * 7 + min(idade, 30) / 3 - minutes / 10
    }
}

public struct Intervalo: Hashable, Sendable {
    public var de: Int
    public var ate: Int
    public init(_ de: Int, _ ate: Int) { self.de = de; self.ate = ate }
}

public struct Encaixe: Hashable, Sendable, Identifiable {
    public var id: String
    public var em: Int
    public init(id: String, em: Int) { self.id = id; self.em = em }
}

public struct ContextoDoDia: Equatable, Sendable {
    public static let trabalho = Intervalo(480, 1020)
    public static let comecoLivre = 540, fimDoDia = 1290
    public var agora: Int
    public var util: Bool
    public var eventos: [Intervalo]

    public init(agora: Int, util: Bool, eventos: [Intervalo] = []) {
        self.agora = agora
        self.util = util
        self.eventos = eventos
    }

    func trabalhando(_ m: Int) -> Bool { util && m >= Self.trabalho.de && m < Self.trabalho.ate }

    func pode(_ t: ItemDoPlano, _ m: Int) -> Bool {
        trabalhando(m) ? t.place == .trabalho || (t.place == .qualquer && t.minutes <= 10) : t.place != .trabalho || t.atraso != nil
    }

    public func livres() -> [Intervalo] {
        let trechos = util ? [Self.trabalho, Intervalo(Self.trabalho.ate + 15, Self.fimDoDia)] : [Intervalo(Self.comecoLivre, Self.fimDoDia)]
        return trechos.flatMap { trecho in
            var saida: [Intervalo] = [], de = max(trecho.de, agora)
            for e in eventos.sorted(by: { $0.de < $1.de }) where e.ate > de && e.de < trecho.ate {
                if e.de > de { saida.append(Intervalo(de, e.de)) }
                de = max(de, e.ate)
            }
            if de < trecho.ate { saida.append(Intervalo(de, trecho.ate)) }
            return saida
        }
    }

    private static func antes(_ a: ItemDoPlano, _ b: ItemDoPlano) -> Bool { a.pontos == b.pontos ? a.id < b.id : a.pontos > b.pontos }

    public func planejar(_ itens: [ItemDoPlano]) -> [Encaixe] {
        var blocos = livres(), plano: [Encaixe] = []
        for t in itens.filter({ !$0.escondida }).sorted(by: Self.antes) {
            if plano.count == 3 { break }
            if let hora = t.hora {
                plano.append(Encaixe(id: t.id, em: max(hora, agora)))
                continue
            }
            guard let i = blocos.firstIndex(where: { $0.ate - $0.de >= t.minutes && pode(t, $0.de) }) else { continue }
            plano.append(Encaixe(id: t.id, em: blocos[i].de))
            blocos[i].de = min(blocos[i].ate, blocos[i].de + t.minutes + 10)
        }
        return plano.sorted { ($0.em, $0.id) < ($1.em, $1.id) }
    }

    public func folga() -> (minutos: Int, ate: Int) {
        if eventos.contains(where: { $0.de <= agora && agora < $0.ate }) { return (0, agora) }
        let limite = trabalhando(agora) ? Self.trabalho.ate : Self.fimDoDia
        let ate = eventos.map(\.de).filter { $0 > agora && $0 < limite }.min() ?? limite
        return (max(0, ate - agora), ate)
    }

    public func eAgora(_ itens: [ItemDoPlano], plano: [String] = []) -> String? {
        let minutos = folga().minutos
        return itens
            .filter { !$0.escondida && $0.minutes <= minutos && ($0.pronta || pode($0, agora)) && ($0.hora ?? 0) <= agora + 15 }
            .sorted { a, b in
                if a.pronta != b.pronta { return a.pronta }
                let x = plano.contains(a.id), y = plano.contains(b.id)
                return x == y ? Self.antes(a, b) : x
            }
            .first?.id
    }
}

public struct TarefaDoPlano: Equatable, Sendable, Identifiable {
    public var tarefa: Tarefa
    public var detalhe: Detalhe
    public var item: ItemDoPlano
    public var passo: Passo?
    public var esperaAte: Int64?
    public var id: String { tarefa.id }

    public var chamada: String { passo?.title ?? detalhe.nextStep }
    public var travada: Bool { detalhe.postponed >= 3 }
}

public struct DadosDoPlano: Equatable, Sendable {
    public var dia = ""
    public var tarefas: [TarefaDoPlano] = []
    public var feitas: [Tarefa] = []
    public var guardado: PlanoDoDia?
    public var sessoes = 0
    public init() {}

    public subscript(_ id: String?) -> TarefaDoPlano? { tarefas.first { $0.id == id } }
}

public extension Tarefa {
    var idDoDetalhe: String { seriesId ?? id }
}

func detalheVivo(_ d: Detalhe?, _ t: Tarefa) -> Detalhe {
    guard var d else { return Detalhe(id: t.idDoDetalhe, em: t.updatedAt) }
    if t.seriesId != nil, d.occurrence != t.id {
        d.step = 0
        d.waitUntil = nil
        d.postponed = 0
        d.postponedOn = nil
        d.hiddenUntil = nil
    }
    d.occurrence = t.seriesId == nil ? nil : t.id
    return d
}

func montar(_ t: Tarefa, _ guardado: Detalhe?, area: String?, agora: Int64, offset: Int) -> TarefaDoPlano? {
    let d = detalheVivo(guardado, t), hoje = inicioDoDiaLocal(agora, offset)
    var item = ItemDoPlano(id: t.id), passo: Passo?, espera: Int64?
    if let due = t.dueAt.flatMap(doIso) {
        let dia = inicioDoDiaLocal(due, offset)
        guard dia <= hoje else { return nil }
        item.atraso = Int((hoje - dia) / msDia)
        if dia == hoje, due != dia { item.hora = Int((due - dia) / msMinuto) }
    }
    if d.step < d.steps.count {
        passo = d.steps[d.step]
        if passo?.wait == true {
            let fim = d.waitUntil.flatMap(doIso) ?? agora
            if fim > agora { espera = fim } else {
                passo = d.step + 1 < d.steps.count ? d.steps[d.step + 1] : nil
                item.pronta = true
            }
        }
    }
    item.minutes = espera == nil ? passo?.minutes ?? d.minutes ?? (d.kind == .decidir ? 5 : d.kind == .sessao ? 45 : 25) : 1
    item.place = d.place ?? (area?.trimmingCharacters(in: .whitespaces).lowercased().split(separator: " ").first == "trabalho" ? .trabalho : .qualquer)
    item.fixada = t.pinned
    item.repete = t.recurrence != nil
    item.adiada = d.postponed
    item.idade = doIso(t.createdAt).map { max(0, Int((agora - $0) / msDia)) } ?? 0
    item.escondida = espera != nil || (d.hiddenUntil.flatMap(doIso) ?? 0) > agora
    return TarefaDoPlano(tarefa: t, detalhe: d, item: item, passo: passo, esperaAte: espera)
}

public extension Vistas {
    static func detalhe(_ db: Database, _ t: Tarefa) throws -> Detalhe { detalheVivo(try Detalhe.fetchOne(db, key: t.idDoDetalhe), t) }

    static func plano(_ db: Database, agora: Int64, offset: Int) throws -> DadosDoPlano {
        var p = DadosDoPlano()
        p.dia = DiaLocal.de(agora, offsetMin: offset)
        let areas = Dictionary(uniqueKeysWithValues: try Area.fetchAll(db, sql: "SELECT * FROM areas WHERE deleted_at IS NULL").map { ($0.id, $0.name) })
        let deProjeto = Dictionary(uniqueKeysWithValues: try Projeto.fetchAll(db, sql: "SELECT * FROM projects WHERE deleted_at IS NULL").map { ($0.id, $0.areaId) })
        let detalhes = Dictionary(uniqueKeysWithValues: try Detalhe.fetchAll(db, sql: "SELECT * FROM task_details WHERE deleted_at IS NULL").map { ($0.id, $0) })
        p.tarefas = try Tarefa.fetchAll(db, sql: "SELECT * FROM tasks WHERE deleted_at IS NULL AND status = 'open' ORDER BY created_at, id").compactMap { t in
            let area = t.areaId ?? t.projectId.flatMap { deProjeto[$0] ?? nil }
            return montar(t, detalhes[t.idDoDetalhe], area: area.flatMap { areas[$0] }, agora: agora, offset: offset)
        }
        p.feitas = try Tarefa.fetchAll(db, sql: "SELECT * FROM tasks WHERE deleted_at IS NULL AND status = 'done' AND completed_at >= ? ORDER BY completed_at", arguments: [paraIso(inicioDoDiaLocal(agora, offset))])
        p.guardado = try PlanoDoDia.fetchOne(db, sql: "SELECT * FROM day_plans WHERE deleted_at IS NULL AND day = ?", arguments: [p.dia])
        return p
    }
}

public enum DestinoDoDia: Sendable { case amanha, tirar, deixar }

public extension Repositorio {
    @discardableResult
    func mudarDetalhe(_ id: String, _ mudar: @escaping @Sendable (inout Detalhe) -> Void) async throws -> Detalhe {
        try await banco.escritor.write { db in try mudarDetalhe(db, id, mudar) }
    }

    private func mudarDetalhe(_ db: Database, _ id: String, _ mudar: (inout Detalhe) -> Void) throws -> Detalhe {
        guard let t = try Tarefa.fetchOne(db, key: id) else { throw ErroRepositorio.naoEncontrada }
        let atual = try Detalhe.fetchOne(db, key: t.idDoDetalhe)
        var d = detalheVivo(atual, t)
        d.deletedAt = nil
        mudar(&d)
        d.updatedAt = carimbo(depoisDe: atual?.updatedAt)
        if atual == nil { d.createdAt = d.updatedAt }
        try d.save(db)
        try Fila.marcar(db, .detalhe, d.id, d.updatedAt)
        return d
    }

    func restaurarDetalhe(_ anterior: Detalhe) async throws {
        try await banco.escritor.write { db in
            var d = anterior
            d.updatedAt = carimbo(depoisDe: try Detalhe.fetchOne(db, key: anterior.id)?.updatedAt)
            try d.save(db)
            try Fila.marcar(db, .detalhe, d.id, d.updatedAt)
        }
    }

    @discardableResult
    func contarAdiada(_ id: String, esconderPor minutos: Int = 0) async throws -> Detalhe {
        let agora = relogio.agora(), dia = DiaLocal.de(agora, offsetMin: relogio.offset())
        return try await mudarDetalhe(id) { d in
            if d.postponedOn != dia { d.postponed += 1 }
            d.postponedOn = dia
            if minutos > 0 { d.hiddenUntil = paraIso(agora + Int64(minutos) * msMinuto) }
        }
    }

    @discardableResult
    func quebrar(_ id: String, passo: String) async throws -> Detalhe {
        let limpo = passo.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !limpo.isEmpty else { throw ErroRepositorio.tituloVazio }
        return try await mudarDetalhe(id) { d in
            d.nextStep = String(limpo.prefix(500))
            d.minutes = 10
            d.zerarAdiamentos()
        }
    }

    func destravar(_ id: String) async throws { try await mudarDetalhe(id) { $0.zerarAdiamentos() } }

    @discardableResult
    func fecharPedaco(_ id: String) async throws -> Detalhe {
        let depois = paraIso(relogio.agora() + 60 * msMinuto)
        return try await mudarDetalhe(id) { d in
            d.nextStep = ""
            d.minutes = nil
            d.zerarAdiamentos()
            d.hiddenUntil = depois
        }
    }

    @discardableResult
    func virarDecisao(_ id: String) async throws -> Detalhe {
        try await mudarDetalhe(id) { d in
            d.kind = .decidir
            d.minutes = 5
            d.zerarAdiamentos()
        }
    }

    @discardableResult
    func fecharSessao(_ id: String) async throws -> Detalhe {
        let amanha = paraIso(somaDias(inicioDoDiaLocal(relogio.agora(), relogio.offset()), 1, relogio.offset()))
        return try await mudarDetalhe(id) { d in
            d.sessions += 1
            d.zerarAdiamentos()
            d.hiddenUntil = amanha
        }
    }

    @discardableResult
    func avancarPasso(_ id: String) async throws -> Bool {
        let agora = relogio.agora()
        let d = try await mudarDetalhe(id) { d in
            if d.step < d.steps.count, d.steps[d.step].wait { d.step += 1 }
            d.step = min(d.steps.count, d.step + 1)
            d.zerarAdiamentos()
            d.waitUntil = d.step < d.steps.count && d.steps[d.step].wait ? paraIso(agora + Int64(d.steps[d.step].minutes) * msMinuto) : nil
        }
        guard d.step >= d.steps.count else { return false }
        try await concluir(id)
        return true
    }

    @discardableResult
    func guardarPlano(_ dia: String, _ mudar: @escaping @Sendable (inout PlanoDoDia, String) -> Void) async throws -> PlanoDoDia {
        try await banco.escritor.write { db in
            let atual = try PlanoDoDia.fetchOne(db, sql: "SELECT * FROM day_plans WHERE day = ?", arguments: [dia])
            let instante = carimbo(depoisDe: atual?.updatedAt)
            var p = atual ?? PlanoDoDia(id: uuidv7(relogio.agora()), day: dia, taskIds: [], createdAt: instante, updatedAt: instante)
            p.updatedAt = instante
            p.deletedAt = nil
            mudar(&p, instante)
            try p.save(db)
            try Fila.marcar(db, .plano, p.id, p.updatedAt)
            return p
        }
    }

    func fecharDia(_ dia: String, _ destinos: [String: DestinoDoDia]) async throws {
        for (id, destino) in destinos {
            switch destino {
            case .amanha:
                try await contarAdiada(id)
                try await adiar(id)
            case .tirar: try await excluir(id)
            case .deixar: continue
            }
        }
        try await guardarPlano(dia) { p, instante in p.closedAt = instante }
    }
}

extension Detalhe {
    mutating func zerarAdiamentos() {
        postponed = 0
        postponedOn = nil
        hiddenUntil = nil
    }
}

public extension Lembretes {
    static func planejarDia(_ d: DadosDoPlano, agora: Int64, offset: Int, sugerir: (Int) -> String?) -> [Lembrete] {
        let inicio = inicioDoDiaLocal(agora, offset)
        var saida: [Lembrete] = []
        func por(_ dia: Int, _ id: String, _ minuto: Int, _ titulo: String, _ corpo: String) {
            let base = somaDias(inicio, dia, offset), quando = base + Int64(minuto) * msMinuto
            if quando > agora { saida.append(Lembrete(id: "plano-\(id)-\(DiaLocal.de(base, offsetMin: offset))", quando: quando, titulo: titulo, corpo: corpo)) }
        }
        for dia in 0..<7 {
            let semana = partesLocais(somaDias(inicio, dia, offset), offset).diaSemana
            func sugestao(_ m: Int) -> String? { dia == 0 ? sugerir(m) : nil }
            if dia > 0 || d.guardado?.acceptedAt == nil { por(dia, "manha", 465, "seu dia está pronto", sugestao(480).map { "começa por: \($0)" } ?? "abra e escolha até 3 coisas") }
            if dia >= 2 { continue }
            if (1...5).contains(semana) { por(dia, "tarde", 1035, "trabalho encerrado", sugestao(1035).map { "agora: \($0)" } ?? "veja a próxima, uma só") }
            if dia == 0, d.guardado?.closedAt != nil { continue }
            por(dia, "fechar", 1290, "vamos fechar o dia?", "leva menos de 1 minuto")
        }
        if d.feitas.isEmpty, let sugestao = sugerir(690) { por(0, "empurrao", 690, "ainda dá para começar", "\(sugestao). só 10 minutos.") }
        for t in d.tarefas {
            if let fim = t.esperaAte, fim > agora { saida.append(Lembrete(id: "plano-espera-\(t.id)", quando: fim, titulo: "\(t.passo?.title.lowercased() ?? "espera") acabou", corpo: "\(t.tarefa.title): falta \(t.detalhe.steps.dropFirst(t.detalhe.step + 1).first?.title.lowercased() ?? "concluir")")) }
        }
        return saida.sorted { $0.quando < $1.quando }
    }
}
