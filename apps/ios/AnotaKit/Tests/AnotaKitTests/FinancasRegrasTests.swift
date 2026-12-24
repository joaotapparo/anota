import Foundation
import GRDB
import Testing
@testable import AnotaKit

@Suite("Regras de finanças")
struct FinancasRegrasTests {
    @Test("recorrente nova não lança retroativo: começa no período seguinte se o dia já passou")
    func inicio() {
        let hoje = "2026-12-24"
        #expect(Regra(frequencia: .mensal, diaDoMes: 5).inicio(hoje: hoje) == "2027-01-01")
        #expect(Regra(frequencia: .mensal, diaDoMes: 24).inicio(hoje: hoje) == hoje)
        #expect(Regra(frequencia: .mensal, diaDoMes: 31).inicio(hoje: "2027-02-28") == "2027-02-28")
        #expect(Regra(frequencia: .semanal, diaDaSemana: 1).inicio(hoje: hoje) == "2026-12-28")
        #expect(Regra(frequencia: .semanal, diaDaSemana: 4).inicio(hoje: hoje) == hoje)
        #expect(Regra(frequencia: .semanal, diaDaSemana: 0).inicio(hoje: hoje) == hoje)
        #expect(Regra(frequencia: .anual, diaDoMes: 2, mes: 12).inicio(hoje: hoje) == "2027-01-01")
        #expect(Regra(frequencia: .anual, diaDoMes: 2, mes: 3).inicio(hoje: hoje) == hoje)
    }

    @Test("meses, dias e textos")
    func textos() {
        #expect(Mes.somar("2026-12", 1) == "2027-01")
        #expect(Mes.somar("2026-01", -1) == "2025-12")
        #expect(Mes.nome("2026-12") == "dezembro")
        #expect(["2026-12-24", "2026-12-23", "2026-12-25", "2026-12-05", "2025-12-05"].map { rotuloDoDia($0, hoje: "2026-12-24") } == ["hoje", "ontem", "amanhã", "05/12", "05/12/25"])
        #expect(Regra(frequencia: .semanal, diaDaSemana: 1).texto == "toda segunda")
        #expect(Regra(frequencia: .semanal, diaDaSemana: 6).texto == "todo sábado")
        #expect(Regra(frequencia: .anual, diaDoMes: 3, mes: 2).texto == "todo ano · 03/02")
    }

    @Test("porcentagem das metas: a categoria estourada não passa do próprio limite")
    func metas() {
        func gasto(_ g: Int, _ l: Int) -> GastoCategoria { GastoCategoria(categoria: nil, gastoCents: g, limiteCents: l) }
        #expect(MesFinanceiro(metas: [gasto(12000, 10000), gasto(5000, 10000)]).metasPct == 75)
        #expect(MesFinanceiro().metasPct == nil)
    }

    @Test("criar conta, categoria e lançar sem rede; o extrato agrupa por dia e filtra por conta")
    func offline() async throws {
        let a = try Ambiente()
        let conta = try await a.repo.criarConta("Conta"), vale = try await a.repo.criarConta("Vale")
        #expect(vale.sort == 1)
        let c = try await a.repo.criarCategoria("Mercado")
        let l = try await a.repo.lancar(conta: conta.id, categoria: c.id, tipo: .saida, centavos: 1000, descricao: "feira", dia: "2026-12-16")
        try await a.repo.lancar(conta: vale.id, categoria: nil, tipo: .entrada, centavos: 500, descricao: "vale", dia: "2026-12-16")
        let copia = try await a.repo.duplicarLancamento(l.id)
        #expect(copia.day == "2026-12-17" && copia.id != l.id)
        let m = try await a.banco.escritor.read { try DadosDinheiro.ler($0) }.mes("2026-12")
        #expect(m.dias(conta: nil).map { [$0.dia, String($0.somaCents)] } == [["2026-12-17", "-1000"], ["2026-12-16", "-500"]])
        #expect(m.dias(conta: vale.id).count == 1)
        #expect(m.gasto(c.id) == 2000)
        try await a.sync.sincronizar()
        #expect(try await a.pendentes() == 0)
        #expect(a.servidor.com { a.servidor.contas.count } == 2)
        #expect(a.servidor.com { a.servidor.geracoes } == 0)
    }

    @Test("a recorrente chega ao servidor e ele é chamado para gerar, tentando de novo se falhar")
    func recorrentes() async throws {
        let a = try Ambiente()
        let conta = try await a.repo.criarConta("Conta")
        let r = try await a.repo.criarRecorrente(descricao: "aluguel", centavos: 150000, tipo: .saida, conta: conta.id, categoria: nil, regra: Regra(diaDoMes: 5))
        #expect(r.startDay == "2027-01-01")
        a.servidor.com { a.servidor.gerarFalha = true }
        try await a.sync.sincronizar()
        #expect(try await a.pendentes() == 0)
        a.servidor.com { a.servidor.gerarFalha = false }
        try await a.sync.sincronizar()
        try await a.sync.sincronizar()
        #expect(a.servidor.com { a.servidor.geracoes } == 1)

        let semanal = try await a.repo.editarRecorrente(r.id, descricao: "aula", centavos: 9000, tipo: .saida, conta: conta.id, categoria: nil, regra: Regra(frequencia: .semanal, diaDaSemana: 4))
        #expect(semanal.dayOfMonth == nil && semanal.dayOfWeek == 4 && semanal.startDay == "2026-12-17")
        let mesma = try await a.repo.editarRecorrente(r.id, descricao: "aula de canto", centavos: 9000, tipo: .saida, conta: conta.id, categoria: nil, regra: Regra(semanal))
        #expect(mesma.startDay == semanal.startDay)
        #expect(try await a.repo.ativarRecorrente(r.id, false).active == false)
        #expect(try await a.repo.excluirRecorrente(r.id).deletedAt != nil)
        #expect(try await a.repo.restaurarRecorrente(r.id).deletedAt == nil)
        try await a.sync.sincronizar()
        #expect(a.servidor.com { a.servidor.recorrentes[r.id]?.description } == "aula de canto")
    }

    @Test("excluir o ajuste devolve o saldo anterior")
    func ajuste() async throws {
        let a = try Ambiente()
        let conta = try await a.repo.criarConta("Conta")
        let j = try await a.repo.conciliar(conta: conta.id, saldoReal: -2500)
        #expect(try await a.repo.mesFinanceiro("2026-12").saldoTotalCents == -2500)
        try await a.repo.excluirAjuste(j.id)
        #expect(try await a.repo.mesFinanceiro("2026-12").saldoTotalCents == 0)
    }
}
