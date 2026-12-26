import Foundation
import GRDB
import Testing
@testable import AnotaKit

final class ServidorFalso: Transporte, @unchecked Sendable {
    private let trava = NSLock()
    var online = true
    var schema = versaoSchema
    var lancamentos: [String: Lancamento] = [:]
    var contas: [String: Conta] = [:]
    var orcamentos: [String: Orcamento] = [:]
    var ajustes: [String: Ajuste] = [:]
    var recorrentes: [String: Recorrente] = [:]
    var categorias: [String: Categoria] = [:]
    var compras: [String: ItemCompra] = [:]
    var geracoes = 0
    var gerarFalha = false
    var registros: [String: Registro] = [:]
    var metas: [String: RegistroMeta] = [:]
    var habitos: [String: Habito] = [:]
    var checks: [String: HabitoCheck] = [:]
    var token = "segredo"
    var agora: Int64 = doIso("2026-12-17T15:00:00.000Z")!
    var tarefas: [String: Tarefa] = [:]
    var areas: [String: Area] = [:]
    var pushes = 0

    func com<T>(_ f: () throws -> T) rethrows -> T { trava.lock(); defer { trava.unlock() }; return try f() }

    func enviar(_ pedido: URLRequest) async throws -> (Data, HTTPURLResponse) {
        try com {
            guard online else { throw URLError(.notConnectedToInternet) }
            let url = pedido.url!
            func resposta(_ status: Int, _ corpo: Data) -> (Data, HTTPURLResponse) {
                (corpo, HTTPURLResponse(url: url, statusCode: status, httpVersion: nil, headerFields: nil)!)
            }
            guard pedido.value(forHTTPHeaderField: "Authorization") == "Bearer \(token)" else { return resposta(401, Data(#"{"erro":"nao_autorizado"}"#.utf8)) }
            let consulta = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems ?? []
            switch (pedido.httpMethod ?? "GET", url.path) {
            case ("GET", "/v1/meta"):
                return resposta(200, Data(#"{"schema":\#(schema),"agora":"\#(paraIso(agora))"}"#.utf8))
            case ("GET", "/v1/sync"):
                let since = consulta.first { $0.name == "since" }?.value
                let corpo: [String: Any] = [
                    "cursor": paraIso(agora - 5000),
                    "areas": try areas.values.filter { since == nil || $0.updatedAt >= since! }.map(json),
                    "projects": [],
                    "tasks": try tarefas.values.filter { since == nil || $0.updatedAt >= since! }.map(json),
                    "habits": try habitos.values.filter { since == nil || $0.updatedAt >= since! }.map(json),
                    "habit_checks": try checks.values.filter { since == nil || $0.updatedAt >= since! }.map(json),
                    "registros": try registros.values.filter { since == nil || $0.updatedAt >= since! }.map(json),
                    "registro_metas": try metas.values.filter { since == nil || $0.updatedAt >= since! }.map(json),
                    "accounts": try contas.values.filter { since == nil || $0.updatedAt >= since! }.map(json),
                    "categories": try categorias.values.filter { since == nil || $0.updatedAt >= since! }.map(json),
                    "transactions": try lancamentos.values.filter { since == nil || $0.updatedAt >= since! }.map(json),
                    "budgets": try orcamentos.values.filter { since == nil || $0.updatedAt >= since! }.map(json),
                    "recurring_transactions": try recorrentes.values.filter { since == nil || $0.updatedAt >= since! }.map(json),
                    "balance_adjustments": try ajustes.values.filter { since == nil || $0.updatedAt >= since! }.map(json),
                ]
                return resposta(200, try JSONSerialization.data(withJSONObject: corpo))
            case ("GET", "/v1/financas/resumo"):
                if gerarFalha { return resposta(500, Data(#"{"erro":"erro_interno"}"#.utf8)) }
                geracoes += 1
                return resposta(200, Data(#"{"gerados":0}"#.utf8))
            case ("POST", "/v1/sync"):
                pushes += 1
                let bruto = try JSONSerialization.jsonObject(with: pedido.httpBody!) as! [String: Any]
                for t in bruto["tasks"] as? [[String: Any]] ?? [] where t.count != 16 { return resposta(400, Data(#"{"erro":"corpo_invalido"}"#.utf8)) }
                for h in bruto["habits"] as? [[String: Any]] ?? [] where h.count != 9 { return resposta(400, Data(#"{"erro":"corpo_invalido"}"#.utf8)) }
                for c in bruto["habit_checks"] as? [[String: Any]] ?? [] where c.count != 6 { return resposta(400, Data(#"{"erro":"corpo_invalido"}"#.utf8)) }
                for r in bruto["registros"] as? [[String: Any]] ?? [] where r.count != 10 { return resposta(400, Data(#"{"erro":"corpo_invalido"}"#.utf8)) }
                for m in bruto["registro_metas"] as? [[String: Any]] ?? [] where m.count != 6 { return resposta(400, Data(#"{"erro":"corpo_invalido"}"#.utf8)) }
                for (chave, campos) in [("accounts", 7), ("categories", 8), ("transactions", 17), ("budgets", 6), ("recurring_transactions", 18), ("balance_adjustments", 8), ("shopping_items", 8)] {
                    for item in bruto[chave] as? [[String: Any]] ?? [] where item.count != campos { return resposta(400, Data(#"{"erro":"corpo_invalido"}"#.utf8)) }
                }
                let tz = Int(consulta.first { $0.name == "tz" }?.value ?? "-180")!
                let lote = try JSONDecoder().decode(PushRecebido.self, from: pedido.httpBody!)
                for t in lote.tasks where tarefas[t.id].map({ t.updatedAt > $0.updatedAt }) ?? true { tarefas[t.id] = t }
                for h in lote.habits where habitos[h.id].map({ h.updatedAt > $0.updatedAt }) ?? true { habitos[h.id] = h }
                for c in lote.habit_checks where checks[c.id].map({ c.updatedAt > $0.updatedAt }) ?? true { checks[c.id] = c }
                for r in lote.registros where registros[r.id].map({ r.updatedAt > $0.updatedAt }) ?? true { registros[r.id] = r }
                for m in lote.registro_metas {
                    if var atual = metas.values.first(where: { $0.kind == m.kind }) {
                        if m.updatedAt > atual.updatedAt { atual.goal = m.goal; atual.updatedAt = m.updatedAt; atual.deletedAt = m.deletedAt; metas[atual.id] = atual }
                    } else {
                        metas[m.id] = m
                    }
                }
                for l in lote.transactions where lancamentos[l.id].map({ l.updatedAt > $0.updatedAt }) ?? true { lancamentos[l.id] = l }
                for a in lote.balance_adjustments where ajustes[a.id].map({ a.updatedAt > $0.updatedAt }) ?? true { ajustes[a.id] = a }
                for c in lote.accounts where contas[c.id].map({ c.updatedAt > $0.updatedAt }) ?? true { contas[c.id] = c }
                for c in lote.categories where categorias[c.id].map({ c.updatedAt > $0.updatedAt }) ?? true { categorias[c.id] = c }
                for i in lote.shopping_items where compras[i.id].map({ i.updatedAt > $0.updatedAt }) ?? true { compras[i.id] = i }
                for r in lote.recurring_transactions where recorrentes[r.id].map({ r.updatedAt > $0.updatedAt }) ?? true { recorrentes[r.id] = r }
                for m in lote.budgets {
                    if var atual = orcamentos.values.first(where: { $0.categoryId == m.categoryId }) {
                        if m.updatedAt > atual.updatedAt { atual.monthlyLimitCents = m.monthlyLimitCents; atual.updatedAt = m.updatedAt; atual.deletedAt = m.deletedAt; orcamentos[atual.id] = atual }
                    } else {
                        orcamentos[m.id] = m
                    }
                }
                for t in lote.tasks {
                    if let p = proximaOcorrencia(t, agora: agora, offset: tz), tarefas[p.id] == nil { tarefas[p.id] = p }
                }
                return resposta(200, Data(#"{"tasks":\#(lote.tasks.count)}"#.utf8))
            default:
                return resposta(404, Data(#"{"erro":"nao_encontrado"}"#.utf8))
            }
        }
    }

    private func json<T: Encodable>(_ v: T) throws -> Any { try JSONSerialization.jsonObject(with: JSONEncoder().encode(v)) }
    struct PushRecebido: Decodable { let tasks: [Tarefa]; let habits: [Habito]; let habit_checks: [HabitoCheck]; let registros: [Registro]; let registro_metas: [RegistroMeta]; let transactions: [Lancamento]; let budgets: [Orcamento]; let balance_adjustments: [Ajuste]; let accounts: [Conta]; let categories: [Categoria]; let recurring_transactions: [Recorrente]; let shopping_items: [ItemCompra] }

    func criarNoServidor(_ t: Tarefa) { com { tarefas[t.id] = t } }
}

final class RelogioFalso: @unchecked Sendable {
    var ms: Int64 = doIso("2026-12-17T15:00:00.000Z")!
    var relogio: Relogio { Relogio(agora: { [unowned self] in ms }, offset: { -180 }) }
}

struct Ambiente {
    let banco: Banco
    let repo: Repositorio
    let servidor: ServidorFalso
    let sync: SyncEngine
    let tempo: RelogioFalso

    init() throws {
        banco = try Banco.emMemoria()
        tempo = RelogioFalso()
        repo = Repositorio(banco: banco, relogio: tempo.relogio)
        servidor = ServidorFalso()
        sync = SyncEngine(banco: banco, transporte: servidor, relogio: tempo.relogio) {
            Conexao(url: URL(string: "http://anota.local")!, token: "segredo")
        }
    }

    func pendentes() async throws -> Int { try await banco.escritor.read { try Fila.tamanho($0) } }
    func tarefa(_ id: String) async throws -> Tarefa? { try await banco.escritor.read { try Tarefa.fetchOne($0, key: id) } }
    func hoje() async throws -> Hoje { let ms = tempo.ms; return try await banco.escritor.read { try Vistas.hoje($0, agora: ms, offset: -180) } }
}

private func recorrente(_ id: String = "01a283df-9e00-7000-8000-000000000006", due: String = "2026-12-17T12:00:00.000Z") -> Tarefa {
    Tarefa(id: id, title: "Revisão semanal", notes: "", areaId: nil, projectId: nil, inbox: false, pinned: false, dueAt: due,
           recurrence: "weekly:SUN", seriesId: id, seriesIdx: 0, status: "open", completedAt: nil,
           createdAt: "2026-12-17T12:00:00.000Z", updatedAt: "2026-12-17T12:00:00.000Z", deletedAt: nil)
}

@Suite("Repositório")
struct RepositorioTests {
    @Test("captura usa o parser: hoje vai para o hoje, outra data fica na inbox")
    func captura() async throws {
        let a = try Ambiente()
        let hoje = try await a.repo.capturar("ligar para o banco hoje 15h")
        let depois = try await a.repo.capturar("comprar café amanhã 9h")
        #expect(!hoje.inbox && hoje.dueAt == "2026-12-17T18:00:00.000Z")
        #expect(depois.inbox && depois.dueAt == "2026-12-18T12:00:00.000Z")
        #expect(try await a.hoje().hoje.map(\.id) == [hoje.id])
        #expect(try await a.pendentes() == 2)
    }

    @Test("captura vazia é recusada")
    func vazia() async throws {
        let a = try Ambiente()
        await #expect(throws: ErroRepositorio.tituloVazio) { try await a.repo.capturar("   ") }
    }

    @Test("updated_at é monotônico mesmo com o relógio parado")
    func monotonico() async throws {
        let a = try Ambiente()
        let t = try await a.repo.capturar("pagar conta hoje")
        let f = try await a.repo.fixar(t.id, true)
        let g = try await a.repo.fixar(t.id, false)
        #expect(t.updatedAt < f.updatedAt && f.updatedAt < g.updatedAt)
    }

    @Test("concluir recorrente offline cria a próxima com o mesmo id que o servidor criaria")
    func recorrenteOffline() async throws {
        let a = try Ambiente()
        try await a.banco.escritor.write { try recorrente().save($0) }
        try await a.repo.concluir("01a283df-9e00-7000-8000-000000000006")
        let proxima = try #require(try await a.tarefa(idOcorrencia("01a283df-9e00-7000-8000-000000000006", 1)))
        #expect(proxima.dueAt == "2026-12-20T12:00:00.000Z")
        #expect(proxima.seriesIdx == 1 && !proxima.feita)
        try await a.repo.reabrir("01a283df-9e00-7000-8000-000000000006")
        try await a.repo.concluir("01a283df-9e00-7000-8000-000000000006")
        let serie = try await a.banco.escritor.read { try Int.fetchOne($0, sql: "SELECT COUNT(*) FROM tasks WHERE series_id IS NOT NULL")! }
        #expect(serie == 2)
    }

    @Test("adiar manda para amanhã e tira do hoje")
    func adiar() async throws {
        let a = try Ambiente()
        let t = try await a.repo.capturar("treino hoje 18h")
        try await a.repo.adiar(t.id)
        #expect(try await a.tarefa(t.id)?.dueAt == "2026-12-18T03:00:00.000Z")
        #expect(try await a.hoje().abertas.isEmpty)
    }

    @Test("triagem tira de sem área e conta na área")
    func triagem() async throws {
        let a = try Ambiente()
        let t = try await a.repo.capturar("ler artigo")
        try await a.repo.mover(t.id, area: "01a283df-9e00-7000-8000-000000000002")
        let ms = a.tempo.ms
        let painel = try await a.banco.escritor.read { try Vistas.painel($0, agora: ms, offset: -180) }
        #expect(try await a.tarefa(t.id)?.semArea == false)
        #expect(painel.abertasPorArea["01a283df-9e00-7000-8000-000000000002"] == 1)
    }

    @Test("atrasadas vêm separadas e concluídas de hoje aparecem no fim")
    func gruposDoHoje() async throws {
        let a = try Ambiente()
        try await a.banco.escritor.write { try recorrente(due: "2026-12-15T12:00:00.000Z").save($0) }
        let t = try await a.repo.capturar("reunião hoje 15h")
        let u = try await a.repo.capturar("café hoje 10h")
        try await a.repo.concluir(u.id)
        let h = try await a.hoje()
        #expect(h.atrasadas.map(\.title) == ["Revisão semanal"])
        #expect(h.hoje.map(\.id) == [t.id])
        #expect(h.feitas.map(\.id) == [u.id])
    }
}

@Suite("Sync")
struct SyncTests {
    @Test("captura offline fica na fila e sobe quando a rede volta")
    func offlineDepoisOnline() async throws {
        let a = try Ambiente()
        a.servidor.online = false
        let t = try await a.repo.capturar("comprar pão amanhã 9h")
        await #expect(throws: ErroSync.semRede) { try await a.sync.sincronizar() }
        #expect(try await a.pendentes() == 1)
        a.servidor.online = true
        let r = try await a.sync.sincronizar()
        #expect(r.enviadas == 1)
        #expect(try await a.pendentes() == 0)
        #expect(a.servidor.com { a.servidor.tarefas[t.id]?.title } == "comprar pão")
    }

    @Test("o pull traz o que o servidor tem e guarda o cursor")
    func pull() async throws {
        let a = try Ambiente()
        a.servidor.criarNoServidor(recorrente())
        let r = try await a.sync.sincronizar()
        #expect(r.recebidas == 1)
        #expect(try await a.tarefa("01a283df-9e00-7000-8000-000000000006") != nil)
        #expect(try await a.banco.escritor.read { try Estado.ler($0, "cursor") } == "2026-12-17T14:59:55.000Z")
    }

    @Test("recorrente concluída offline não duplica quando o servidor também gera a próxima")
    func recorrenteConverge() async throws {
        let a = try Ambiente()
        a.servidor.criarNoServidor(recorrente())
        try await a.sync.sincronizar()
        a.servidor.online = false
        try await a.repo.concluir("01a283df-9e00-7000-8000-000000000006")
        a.servidor.online = true
        try await a.sync.sincronizar()
        try await a.sync.sincronizar()
        let local = try await a.banco.escritor.read { try Int.fetchOne($0, sql: "SELECT COUNT(*) FROM tasks")! }
        #expect(local == 2)
        #expect(a.servidor.com { a.servidor.tarefas.count } == 2)
    }

    @Test("LWW: a edição local mais nova não é trocada por uma remota mais velha")
    func lww() async throws {
        let a = try Ambiente()
        a.servidor.criarNoServidor(recorrente())
        try await a.sync.sincronizar()
        a.servidor.online = false
        a.tempo.ms += 60_000
        try await a.repo.editar("01a283df-9e00-7000-8000-000000000006", titulo: "Revisão do mês")
        a.servidor.com {
            var velha = a.servidor.tarefas["01a283df-9e00-7000-8000-000000000006"]!
            velha.title = "edição antiga"
            velha.updatedAt = "2026-12-17T14:00:00.000Z"
            a.servidor.tarefas[velha.id] = velha
        }
        a.servidor.online = true
        try await a.sync.sincronizar()
        #expect(try await a.tarefa("01a283df-9e00-7000-8000-000000000006")?.title == "Revisão do mês")
        #expect(a.servidor.com { a.servidor.tarefas["01a283df-9e00-7000-8000-000000000006"]?.title } == "Revisão do mês")
    }

    @Test("LWW: uma edição remota mais nova chega pelo pull")
    func remotaNova() async throws {
        let a = try Ambiente()
        a.servidor.criarNoServidor(recorrente())
        try await a.sync.sincronizar()
        a.servidor.com {
            var nova = a.servidor.tarefas["01a283df-9e00-7000-8000-000000000006"]!
            nova.title = "mudou no web"
            nova.updatedAt = "2026-12-17T15:00:00.000Z"
            a.servidor.tarefas[nova.id] = nova
        }
        try await a.sync.sincronizar()
        #expect(try await a.tarefa("01a283df-9e00-7000-8000-000000000006")?.title == "mudou no web")
    }

    @Test("token recusado não apaga a fila")
    func naoAutorizado() async throws {
        let a = try Ambiente()
        a.servidor.token = "outro"
        try await a.repo.capturar("algo")
        await #expect(throws: ErroSync.naoAutorizado) { try await a.sync.sincronizar() }
        #expect(try await a.pendentes() == 1)
    }

    @Test("schema diferente recusa o sync antes de enviar qualquer coisa")
    func schema() async throws {
        let a = try Ambiente()
        a.servidor.schema = 3
        try await a.repo.capturar("algo")
        await #expect(throws: ErroSync.schemaIncompativel(3)) { try await a.sync.sincronizar() }
        #expect(a.servidor.com { a.servidor.pushes } == 0)
    }

    @Test("o que mudou durante o envio continua na fila")
    func mudouDuranteEnvio() async throws {
        let a = try Ambiente()
        let t = try await a.repo.capturar("rascunho")
        let lote = try await a.banco.escritor.read { try Tarefa.fetchAll($0, keys: try Fila.ids($0, .tarefa)) }
        try await a.repo.editar(t.id, titulo: "versão final")
        try await a.banco.escritor.write { db in for x in lote { try Fila.tirar(db, .tarefa, x.id, seAinda: x.updatedAt) } }
        #expect(try await a.pendentes() == 1)
    }

    @Test("o banco em arquivo reabre sem refazer a migração")
    func reabrir() async throws {
        let caminho = FileManager.default.temporaryDirectory.appending(path: "anota-\(UUID().uuidString)/anota.sqlite")
        do {
            let b = try Banco(caminho: caminho)
            try await Repositorio(banco: b).capturar("persistir")
        }
        let b = try Banco(caminho: caminho)
        #expect(try await b.escritor.read { try Int.fetchOne($0, sql: "SELECT COUNT(*) FROM tasks")! } == 1)
    }
}
