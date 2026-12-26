import Foundation
import Testing
@testable import Anota

struct CronometroTests {
    private let t = Date(timeIntervalSince1970: 1_000_000)

    @Test("na tela bloqueada, o foco vencido vira pausa sem o app abrir")
    func focoViraPausa() {
        let e = CronometroAtributos.ContentState(inicio: t, fim: t + 1500, rodada: 2, depois: t + 1800)
        #expect(e.situacao(false) == "foco · 2 de 4" && e.situacao(true) == "pausa · 2 de 4")
        #expect(e.trecho(false) == t...(t + 1500) && e.trecho(true) == (t + 1500)...(t + 1800))
        #expect(!e.naPausa(false) && e.naPausa(true) && !e.acabou(true))
    }

    @Test("a pausa vencida e o foco parado dizem o que são")
    func pausaEParado() {
        let pausa = CronometroAtributos.ContentState(inicio: t, fim: t + 300, rodada: 2)
        #expect(pausa.situacao(false) == "pausa · 2 de 4" && pausa.situacao(true) == "a pausa acabou" && pausa.acabou(true))
        let parado = CronometroAtributos.ContentState(inicio: t, fim: t + 1500, pausadoCom: 600, rodada: 1)
        #expect(parado.situacao(false) == "foco parado · 1 de 4" && !parado.naPausa(false))
    }

    @Test("o cronômetro do plano continua como era")
    func cronometro() {
        let e = CronometroAtributos.ContentState(inicio: t, fim: t + 600)
        #expect(e.situacao(false) == "só isto, até acabar" && e.situacao(true) == "o tempo acabou" && !e.naPausa(false) && e.acabou(true))
    }
}
