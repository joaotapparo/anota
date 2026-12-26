import Foundation
import Testing
@testable import AnotaKit

private let ts = "2026-01-01T00:00:00.000Z"

private func fixa(_ id: String, dia: Int, tipo: TipoLancamento = .saida, centavos: Int, tarefa: Bool = false, frequencia: String = "monthly") -> Recorrente {
    Recorrente(id: id, description: id, amountCents: centavos, kind: tipo, accountId: "c", categoryId: nil, frequency: frequencia, dayOfMonth: frequencia == "weekly" ? nil : dia, dayOfWeek: frequencia == "weekly" ? dia : nil, month: nil, startDay: "2026-01-01", endDay: nil, active: true, asTask: tarefa, createdAt: ts, updatedAt: ts, deletedAt: nil)
}

private func lanc(_ dia: String, _ centavos: Int, tipo: TipoLancamento = .saida, devedor: String? = nil) -> Lancamento {
    Lancamento(id: uuidv7(doIso(ts)!), accountId: "c", categoryId: nil, kind: tipo, amountCents: centavos, description: "x", day: dia, reimbursableBy: devedor, createdAt: ts, updatedAt: ts)
}

@Suite("Quadro")
struct QuadroTests {
    @Test("próximas são só as que vencem depois de hoje, e a duração vem do detalhe")
    func proximas() async throws {
        let a = try Ambiente(), off = a.repo.relogio.offset()
        let hoje = try await a.repo.capturar("um hoje"), amanha = try await a.repo.capturar("dois amanhã 9h"), solta = try await a.repo.capturar("três")
        try await a.repo.mudarDetalhe(amanha.id) { $0.minutes = 10 }
        let feita = try await a.repo.capturar("quatro hoje")
        try await a.repo.concluir(feita.id)
        let ms = a.tempo.ms
        let q = try await a.banco.escritor.read { try Vistas.quadro($0, agora: ms, offset: off) }
        #expect(Set(q.todas.map(\.id)) == [hoje.id, amanha.id, solta.id])
        #expect(q.grupos(q.todas, offset: off).map(\.0) == [.hoje, .proximas, .semData])
        #expect(q.grupos(q.todas, offset: off).map { $0.1.map(\.id) } == [[hoje.id], [amanha.id], [solta.id]])
        #expect(q.feitasHoje.map(\.id) == [feita.id])
        #expect(q.leva(amanha) == 10 && q.leva(solta) == 25 && q.levam(q.todas) == 60)
        #expect(q.feitasPorDia.last == 1 && q.feitasPorDia.reduce(0, +) == 1)
        #expect(q.semana[q.dia]?.map(\.id) == [hoje.id, feita.id])
    }

    @Test("tarefa de projeto só entra em abertas quando é para hoje, está atrasada ou o projeto não tem aba")
    func abertas() {
        func t(_ id: String, _ due: String?, projeto: String? = nil, fixa: Bool = false) -> Tarefa {
            Tarefa(id: id, title: id, notes: "", areaId: nil, projectId: projeto, inbox: false, pinned: fixa, dueAt: due, recurrence: nil, seriesId: nil, seriesIdx: nil, status: "open", completedAt: nil, createdAt: ts, updatedAt: ts, deletedAt: nil)
        }
        var q = Quadro()
        q.dia = "2026-12-18"
        let ontem = "2026-12-17T12:00:00.000Z", hoje = "2026-12-18T12:00:00.000Z", depois = "2026-12-20T12:00:00.000Z"
        q.todas = [t("atrasada fixa", ontem, fixa: true), t("meta hoje", hoje, projeto: "p"), t("meta depois", depois, projeto: "p"), t("fixa", depois, fixa: true), t("antiga", nil), t("nova", nil), t("meta solta", nil, projeto: "p"), t("órfã", nil, projeto: "arquivado")]
        let l = q.abertas(projetos: ["p"], offset: -180)
        #expect(q.grupos(l, offset: -180).map { $0.1.map(\.id) } == [["atrasada fixa"], ["meta hoje", "fixa"], ["órfã", "nova", "antiga"]])
        #expect(q.doProjeto("p").count == 3)
        #expect(l.filter(\.semArea).count == 4)
    }

    @Test("duplicar cria outra tarefa aberta, sem repetição e com id novo")
    func duplicar() async throws {
        let a = try Ambiente(), t = try await a.repo.capturar("regar plantas amanhã 9h")
        try await a.repo.repetir(t.id, "daily")
        let c = try await a.repo.duplicar(t.id)
        #expect(c.id != t.id && c.title == t.title && c.dueAt == t.dueAt && c.recurrence == nil && c.seriesId == nil && !c.feita)
        #expect(try await a.pendentes() == 2)
    }

    @Test("os últimos sete dias do hábito terminam em hoje")
    func habitos() async throws {
        let a = try Ambiente(), off = a.repo.relogio.offset(), ms = a.tempo.ms, hoje = DiaLocal.de(ms, offsetMin: off)
        let h = try await a.repo.criarHabito(titulo: "correr")
        try await a.repo.marcar(h.id, dia: hoje)
        try await a.repo.marcar(h.id, dia: DiaLocal.somar(hoje, -6)!)
        try await a.repo.marcar(h.id, dia: DiaLocal.somar(hoje, -7)!)
        let q = try await a.banco.escritor.read { try Vistas.quadro($0, agora: ms, offset: off) }
        #expect(q.habitos[h.id] == [true, false, false, false, false, false, true])
    }

    @Test("a previsão anda dia a dia e para na próxima entrada")
    func futuro() {
        var d = DadosDinheiro()
        d.recorrentes = [fixa("salário", dia: 5, tipo: .entrada, centavos: 5000), fixa("aluguel", dia: 28, centavos: 3000), fixa("luz", dia: 10, centavos: 500, tarefa: true)]
        let s = d.futuro(hoje: "2026-12-18", saldo: 2000)
        #expect(s.count == 35)
        #expect(s[0].saldoCents == 1500 && s[0].itens.map(\.recorrente.id) == ["luz"])
        #expect(s[10].saldoCents == -1500)
        #expect(livreAte(s) == Livre(cents: -1500, dia: "2027-01-05", dias: 18))
        #expect(livreAte(DadosDinheiro().futuro(hoje: "2026-12-18", saldo: 700)) == Livre(cents: 700, dia: "2027-01-21", dias: 34))
    }

    @Test("o tambor separa o que saiu, o que entrou e o que vem, sem contar o que vão devolver")
    func diasDoMes() {
        var d = DadosDinheiro()
        d.recorrentes = [fixa("aluguel", dia: 28, centavos: 3000)]
        d.lancamentos = [lanc("2026-12-02", 400), lanc("2026-12-03", 900, tipo: .entrada), lanc("2026-12-04", 100, devedor: "Fulana"), lanc("2026-11-30", 50)]
        let dias = d.diasDoMes("2026-12", serie: d.futuro(hoje: "2026-12-18", saldo: 0), hoje: "2026-12-18")
        #expect(dias.count == 31)
        #expect([1, 2, 3, 17, 27].map { dias[$0].tipo } == [.saiu, .entra, .nada, .hoje, .vem])
        #expect(dias[27].cents == 3000 && !dias[27].positivo)
        #expect(d.gastosPorMes(ate: "2026-12", quantos: 2).map(\.atual) == [50, 400])
        #expect(d.quemDeve.map(\.nome) == ["Fulana"])
    }

    @Test("custo por mês e dia no mês de cada regra")
    func regras() {
        #expect(fixa("a", dia: 1, centavos: 1200, frequencia: "weekly").custoMensal == 5200)
        #expect(fixa("a", dia: 1, centavos: 1200, frequencia: "yearly").custoMensal == 100)
        #expect(fixa("a", dia: 31, centavos: 1).diaNoMes(hoje: "2026-02-10") == 28)
        #expect(fixa("a", dia: 1, centavos: 1, frequencia: "weekly").diaNoMes(hoje: "2026-12-18") == 14)
    }

    @Test("a captura separa gasto de tarefa e entende a área com #")
    func captura() {
        let agora = doIso("2026-12-18T17:20:00.000Z")!
        var d = DadosDinheiro()
        let area = Area(id: "p", name: "Pessoal", sort: 0, createdAt: ts, updatedAt: ts, deletedAt: nil)
        func ler(_ s: String) -> LeituraDeCaptura? { lerCaptura(s, agoraMs: agora, offsetMin: -180, dinheiro: d, areas: [area]) }
        if case .tarefa = ler("mercado 45,90") {} else { Issue.record("sem conta não há gasto") }
        d.contas = [Conta(id: "c", name: "Conta", createdAt: ts, updatedAt: ts)]
        if case .gasto(let g) = ler("mercado 45,90") { #expect(g.amountCents == 4590) } else { Issue.record("era gasto") }
        if case .tarefa(let c, let a) = ler("dentista amanhã 9h #pes") { #expect(c.title == "dentista" && a == "p") } else { Issue.record("era tarefa") }
        if case .tarefa = ler("pagar 45,90 da luz") {} else { Issue.record("verbo é tarefa") }
        if case .tarefa(let c, let a) = ler("comprar 2 pães") { #expect(c.inbox && a == nil) } else { Issue.record("era tarefa") }
        #expect(ler("  ") == nil)
    }
}
