import ActivityKit
import Foundation

struct CronometroAtributos: ActivityAttributes {
    struct ContentState: Codable, Hashable {
        var inicio: Date
        var fim: Date
        var pausadoCom: Int?
    }

    var titulo: String
}

func minutosESegundos(_ s: Int) -> String { String(format: "%02d:%02d", max(0, s) / 60, max(0, s) % 60) }
