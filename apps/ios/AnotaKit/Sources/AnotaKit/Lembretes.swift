import Foundation

public struct Lembrete: Equatable, Sendable {
    public let id: String
    public let quando: Int64
    public let titulo: String
    public let corpo: String
}

public enum Lembretes {
    public static let horaDoResumo = 9

    public static func planejar(_ tarefas: [Tarefa], agora: Int64, offset: Int, resumoDiario: Bool, noHorario: Bool, dias: Int = 7, limite: Int = 60) -> [Lembrete] {
        let abertas = tarefas.filter { $0.status == "open" && $0.deletedAt == nil }
        var saida: [Lembrete] = []
        if noHorario {
            for t in abertas {
                guard let iso = t.dueAt, let ms = doIso(iso), ms > agora, let hora = horaDe(ms, offset) else { continue }
                saida.append(Lembrete(id: "tarefa-\(t.id)", quando: ms, titulo: t.title, corpo: "hoje · \(hora)"))
            }
        }
        if resumoDiario {
            let ordenadas = abertas.sorted { ($0.dueAt ?? "~", $0.createdAt) < ($1.dueAt ?? "~", $1.createdAt) }
            for d in 0..<dias {
                let dia = somaDias(inicioDoDiaLocal(agora, offset), d, offset)
                let quando = dia + Int64(horaDoResumo) * 3_600_000
                guard quando > agora else { continue }
                let fim = paraIso(fimDoDiaLocal(dia, offset))
                let doDia = ordenadas.filter { $0.pinned || ($0.dueAt.map { $0 < fim } ?? false) }
                guard !doDia.isEmpty else { continue }
                let p = partesLocais(dia, offset)
                let n = doDia.count
                let corpo = doDia.prefix(3).map { t in
                    t.dueAt.flatMap(doIso).flatMap { ms in ms >= dia ? horaDe(ms, offset) : nil }.map { "\(t.title) \($0)" } ?? t.title
                }.joined(separator: " · ")
                saida.append(Lembrete(
                    id: String(format: "resumo-%04d-%02d-%02d", p.ano, p.mes, p.dia),
                    quando: quando,
                    titulo: String(format: "hoje · %02d %@", n, n == 1 ? "tarefa" : "tarefas"),
                    corpo: corpo
                ))
            }
        }
        return Array(saida.sorted { ($0.quando, $0.id) < ($1.quando, $1.id) }.prefix(limite))
    }

    static func horaDe(_ ms: Int64, _ offset: Int) -> String? {
        let p = partesLocais(ms, offset)
        guard p.hora != 0 || p.minuto != 0 else { return nil }
        return String(format: "%02d:%02d", p.hora, p.minuto)
    }
}
