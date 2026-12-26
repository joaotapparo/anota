import Foundation
import Testing
@testable import AnotaKit

private let hoje = "2026-12-26", minuto: Int64 = 60_000, t: Int64 = 1_000_000

@Suite("Pomodoro")
struct PomodoroTests {
    private let novo = Pomodoro(dia: hoje)

    @Test("conta o foco, pausa sem perder tempo e continua de onde parou")
    func contagem() {
        let p = novo.comecar(t)
        #expect(p.falta(t + 10 * minuto) == 15 * minuto)
        let parado = p.pausar(t + 10 * minuto)
        #expect(parado.falta(t + 90 * minuto) == 15 * minuto)
        #expect(parado.comecar(t + 90 * minuto).fim == t + 105 * minuto)
    }

    @Test("no fim do foco conta um feito e a pausa começa sozinha")
    func fimDoFoco() {
        let correndo = novo.comecar(t), p = correndo.avancar(t + 26 * minuto, hoje: hoje)
        #expect(p.fase == .pausa && p.feitos == 1 && p.rodada == 1 && p.fim == t + 30 * minuto)
        #expect(correndo.fimDaPausa == p.fim)
    }

    @Test("no fim da pausa espera você começar, mesmo depois de horas fora")
    func fimDaPausa() {
        let p = novo.comecar(t).avancar(t + 600 * minuto, hoje: hoje)
        #expect(p.inteiro && p.feitos == 1 && p.rodada == 2 && p.fim == nil)
    }

    @Test("a quarta pausa é longa, e depois dela o ciclo recomeça")
    func pausaLonga() {
        var quarta = novo
        quarta.rodada = 4
        quarta = quarta.comecar(t)
        #expect(novo.minutosDePausa == 5 && quarta.minutosDePausa == 15 && novo.noRitmo(50).minutosDePausa == 10)
        #expect(quarta.avancar(t + 39 * minuto, hoje: hoje).fim == t + 40 * minuto)
        let depois = quarta.avancar(t + 40 * minuto, hoje: hoje)
        #expect(depois.fase == .foco && depois.rodada == 1 && depois.focosDoCiclo == 0)
    }

    @Test("parar recomeça a mesma rodada sem contar, e os feitos são do dia")
    func pararEVirarODia() {
        var p = novo
        p.rodada = 3
        p.feitos = 2
        let parado = p.comecar(t).parar()
        #expect(parado.rodada == 3 && parado.feitos == 2 && parado.inteiro)
        #expect(p.avancar(t, hoje: "2026-12-27").feitos == 0)
        #expect(p.avancar(t, hoje: hoje) == p)
    }

    @Test("a ampulheta só existe com um foco começado, e o tomate enche um quarto por foco")
    func desenhos() {
        #expect(novo.areia(t) == nil)
        let p = novo.comecar(t)
        #expect(abs(p.areia(t + 10 * minuto)! - 0.6) < 0.001)
        #expect(p.pausar(t + 10 * minuto).areia(t + 60 * minuto) != nil)
        let pausa = p.avancar(t + 26 * minuto, hoje: hoje)
        #expect(pausa.areia(t + 26 * minuto) == nil && pausa.focosDoCiclo == 1 && p.focosDoCiclo == 0)
    }

    @Test("o que está guardado e não faz sentido vira um novo")
    func leitura() throws {
        let p = novo.noRitmo(50).comecar(t)
        #expect(Pomodoro.ler(try JSONEncoder().encode(p), hoje: hoje) == p)
        var ruim = p
        ruim.rodada = 9
        for dados in [nil, Data("{".utf8), try JSONEncoder().encode(ruim)] { #expect(Pomodoro.ler(dados, hoje: hoje) == novo) }
    }
}
