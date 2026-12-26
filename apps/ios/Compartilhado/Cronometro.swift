import ActivityKit
import AnotaKit
import Foundation

struct CronometroAtributos: ActivityAttributes {
    struct ContentState: Codable, Hashable {
        var inicio: Date
        var fim: Date
        var pausadoCom: Int?
        var rodada: Int?
        var depois: Date?

        func naPausa(_ venceu: Bool) -> Bool { rodada != nil && (depois == nil ? pausadoCom == nil : venceu) }
        func acabou(_ venceu: Bool) -> Bool { venceu && depois == nil }
        func trecho(_ venceu: Bool) -> ClosedRange<Date> { if venceu, let depois { fim...max(fim, depois) } else { inicio...max(inicio, fim) } }

        func situacao(_ venceu: Bool) -> String {
            guard let rodada else { return pausadoCom != nil ? "em pausa" : venceu ? "o tempo acabou" : "só isto, até acabar" }
            if pausadoCom != nil { return "foco parado · \(rodada) de \(Pomodoro.rodadas)" }
            return acabou(venceu) ? "a pausa acabou" : "\(naPausa(venceu) ? "pausa" : "foco") · \(rodada) de \(Pomodoro.rodadas)"
        }
    }

    var titulo: String
}

func minutosESegundos(_ s: Int) -> String { String(format: "%02d:%02d", max(0, s) / 60, max(0, s) % 60) }
func minutosVivos(_ s: Int) -> String { "\(max(0, s) / 60):" + String(format: "%02d", max(0, s) % 60) }
