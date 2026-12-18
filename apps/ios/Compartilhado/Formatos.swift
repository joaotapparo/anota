import AnotaKit
import Foundation

func horaLocal(_ iso: String?) -> String? {
    guard let iso, let ms = doIso(iso) else { return nil }
    let p = partesLocais(ms, offsetLocal())
    if p.hora == 0 && p.minuto == 0 { return nil }
    return String(format: "%02d:%02d", p.hora, p.minuto)
}

func quando(_ t: Tarefa) -> String { quando(dueAt: t.dueAt, pinned: t.pinned) }

func quando(dueAt: String?, pinned: Bool) -> String {
    guard let iso = dueAt, let ms = doIso(iso) else { return pinned ? "hoje" : "sem data" }
    let agora = agoraMs(), off = offsetLocal()
    let dias = Int((inicioDoDiaLocal(ms, off) - inicioDoDiaLocal(agora, off)) / msDia)
    let hora = horaLocal(iso).map { " · \($0)" } ?? ""
    switch dias {
    case 0: return "hoje\(hora)"
    case 1: return "amanhã\(hora)"
    case -1: return "ontem"
    case ..<(-1): return "há \(-dias) dias"
    default:
        let semana = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"][partesLocais(ms, off).diaSemana]
        return "\(semana) \(String(format: "%02d", partesLocais(ms, off).dia))\(hora)"
    }
}
