import Foundation
import GRDB
import Testing
@testable import AnotaKit

@Suite("Plano do dia")
struct PlanoTests {
    struct Fixture: Decodable {
        struct Item: Decodable { let minutes: Int?; let place: String?; let atraso: Int?; let hora: Int?; let repete: Bool?; let adiada: Int?; let escondida: Bool?; let pronta: Bool? }
        struct Caso: Decodable { let nome: String; let itens: [String]; let agora: Int; let util: Bool; let eventos: [[Int]]; let plano: [Par]; let e_agora: String?; let folga: Int }
        struct Par: Decodable, Equatable {
            let id: String, em: Int
            init(from d: Decoder) throws { var c = try d.unkeyedContainer(); id = try c.decode(String.self); em = try c.decode(Int.self) }
            init(_ id: String, _ em: Int) { self.id = id; self.em = em }
        }
        let itens: [String: Item]
        let casos: [Caso]
    }

    @Test("escolhe igual ao servidor em todos os casos da fixture")
    func paridade() throws {
        let url = URL(fileURLWithPath: #filePath).deletingLastPathComponent().appending(path: "../../../../../packages/shared/fixtures/plano.json").standardized
        let f = try JSONDecoder().decode(Fixture.self, from: Data(contentsOf: url))
        for caso in f.casos {
            let itens = caso.itens.map { id in
                var i = ItemDoPlano(id: id)
                let x = f.itens[id]!
                i.minutes = x.minutes ?? 25; i.place = x.place.flatMap(Lugar.init) ?? .qualquer; i.atraso = x.atraso; i.hora = x.hora
                i.repete = x.repete ?? false; i.adiada = x.adiada ?? 0; i.escondida = x.escondida ?? false; i.pronta = x.pronta ?? false
                return i
            }
            let c = ContextoDoDia(agora: caso.agora, util: caso.util, eventos: caso.eventos.map { Intervalo($0[0], $0[1]) })
            #expect(c.planejar(itens).map { Fixture.Par($0.id, $0.em) } == caso.plano, "\(caso.nome)")
            #expect(c.eAgora(itens) == caso.e_agora, "\(caso.nome)")
            #expect(c.folga().minutos == caso.folga, "\(caso.nome)")
        }
    }

    private func plano(_ a: Ambiente) throws -> DadosDoPlano {
        try a.banco.escritor.read { try Vistas.plano($0, agora: a.repo.relogio.agora(), offset: a.repo.relogio.offset()) }
    }

    @Test("adiar conta uma vez por dia, trava na terceira e quebrar destrava")
    func adiar() async throws {
        let a = try Ambiente()
        let t = try await a.repo.capturar("procurar falhas")
        try await a.repo.contarAdiada(t.id, esconderPor: 180)
        let d = try await a.repo.contarAdiada(t.id, esconderPor: 180)
        #expect(d.postponed == 1)
        #expect(try plano(a)[t.id]?.item.escondida == true)
        try await a.repo.mudarDetalhe(t.id) { $0.postponed = 3 }
        #expect(try plano(a)[t.id]?.travada == true)
        try await a.repo.quebrar(t.id, passo: "ler as regras")
        let x = try #require(try plano(a)[t.id])
        #expect(!x.travada && !x.item.escondida && x.item.minutes == 10 && x.chamada == "ler as regras")
    }

    @Test("a rotina espera a máquina, volta pronta e recomeça na semana seguinte com os mesmos passos")
    func rotina() async throws {
        let a = try Ambiente()
        let t = try await a.repo.capturar("lavar a roupa hoje")
        try await a.repo.repetir(t.id, "weekly:SAT")
        try await a.repo.mudarDetalhe(t.id) { $0.steps = [Passo("Ligar a máquina", 5), Passo("Batendo", 50, espera: true), Passo("Estender", 10)]; $0.place = .casa }
        #expect(try plano(a)[t.id]?.chamada == "Ligar a máquina")
        #expect(try await a.repo.avancarPasso(t.id) == false)
        #expect(try plano(a)[t.id]?.esperaAte != nil)
        try await a.repo.mudarDetalhe(t.id) { $0.waitUntil = "2020-01-01T00:00:00.000Z" }
        let pronta = try #require(try plano(a)[t.id])
        #expect(pronta.item.pronta && pronta.chamada == "Estender" && pronta.item.minutes == 10)
        #expect(try await a.repo.avancarPasso(t.id) == true)
        let proxima = try #require(try await a.banco.escritor.read { try Tarefa.fetchOne($0, sql: "SELECT * FROM tasks WHERE status = 'open'") })
        let d = try #require(try await a.banco.escritor.read { try Detalhe.fetchOne($0, key: proxima.idDoDetalhe) })
        let nova = detalheVivo(d, proxima)
        #expect(nova.steps.count == 3 && nova.step == 0 && nova.place == .casa)
    }

    @Test("fechar a sessão conta, deixa a tarefa aberta e some até amanhã")
    func sessao() async throws {
        let a = try Ambiente()
        let t = try await a.repo.capturar("procurar falhas")
        try await a.repo.mudarDetalhe(t.id) { $0.kind = .sessao }
        #expect(try plano(a)[t.id]?.item.minutes == 45)
        #expect(try await a.repo.fecharSessao(t.id).sessions == 1)
        let x = try #require(try plano(a)[t.id])
        #expect(!x.tarefa.feita && x.item.escondida)
    }

    @Test("fechar o dia leva para amanhã ou tira, e marca o plano como fechado")
    func fechar() async throws {
        let a = try Ambiente()
        let fica = try await a.repo.capturar("um hoje"), sai = try await a.repo.capturar("dois hoje")
        let dia = try plano(a).dia
        try await a.repo.guardarPlano(dia) { p, agora in p.taskIds = [fica.id, sai.id]; p.acceptedAt = agora }
        try await a.repo.fecharDia(dia, [fica.id: .amanha, sai.id: .tirar])
        let p = try plano(a)
        #expect(p.tarefas.isEmpty && p.guardado?.closedAt != nil && p.guardado?.taskIds.count == 2)
        #expect(try await a.banco.escritor.read { try Int.fetchOne($0, sql: "SELECT COUNT(*) FROM day_plans") } == 1)
    }

    @Test("no máximo 4 avisos por dia, e só o da manhã depois de dois dias ignorados")
    func avisos() throws {
        let agora = doIso("2026-12-24T09:00:00.000Z")!
        let normal = Lembretes.planejarDia(DadosDoPlano(), sugestao: "x", agora: agora, offset: -180, ignorados: 0)
        let porDia = Dictionary(grouping: normal) { DiaLocal.de($0.quando, offsetMin: -180) }
        #expect(porDia.values.allSatisfy { $0.count <= 4 })
        #expect(porDia["2026-12-24"]?.count == 4)
        #expect(porDia["2026-12-26"]?.count == 2)
        let quieto = Lembretes.planejarDia(DadosDoPlano(), sugestao: "x", agora: agora, offset: -180, ignorados: 2)
        #expect(quieto.count == 7 && quieto.allSatisfy { $0.id.hasPrefix("plano-manha") })
    }
}
