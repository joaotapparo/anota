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

public extension Lembretes {
    static let horaDaConta = 19
    static let metaPerto = 80

    static func planejarContas(_ d: DadosDinheiro, agora: Int64, offset: Int, dias: Int = 35) -> [Lembrete] {
        let hoje = DiaLocal.de(agora, offsetMin: offset)
        guard let de = DiaLocal.somar(hoje, 1), let ate = DiaLocal.somar(hoje, dias) else { return [] }
        let feitos = Set(d.lancamentos.compactMap { l in l.recurringId.map { "\($0)|\(l.recurringPeriod ?? "")" } })
        let itens = d.recorrentes.filter { $0.kind == .saida }.flatMap { vencimentos($0, de: de, ate: ate) }.filter { !feitos.contains($0.id) }
        return Dictionary(grouping: itens, by: \.vencimento).compactMap { dia, contas in
            guard let n = DiaLocal.numero(dia), let p = DiaLocal.partes(dia) else { return nil }
            let quando = Int64(n - 1) * msDia - Int64(offset) * 60_000 + Int64(horaDaConta) * 3_600_000
            guard quando > agora else { return nil }
            let total = contas.reduce(0) { $0 + $1.recorrente.amountCents }
            let valor = "\(contas.contains(where: \.recorrente.variable) ? "cerca de " : "")R$ \(reais(total))"
            let nomes = contas.map(\.recorrente.description).sorted().joined(separator: " · ")
            return Lembrete(id: String(format: "conta-%04d-%02d-%02d", p.ano, p.mes, p.dia), quando: quando, titulo: contas.count == 1 ? "vence amanhã · \(nomes)" : "\(contas.count) contas vencem amanhã", corpo: contas.count == 1 ? valor : "\(nomes) · \(valor)")
        }
        .sorted { $0.quando < $1.quando }
    }

    static func metasEmAlerta(_ d: DadosDinheiro, mes: String, avisados: Set<String>) -> [Lembrete] {
        d.mes(mes).metas.compactMap { g in
            guard let c = g.categoria, let limite = g.limiteCents, limite > 0 else { return nil }
            let pct = g.gastoCents * 100 / limite
            guard pct >= metaPerto else { return nil }
            let estourou = g.gastoCents > limite
            let id = "meta-\(c.id)-\(mes)-\(estourou ? 100 : metaPerto)"
            guard !avisados.contains(id) else { return nil }
            let nome = c.name.lowercased()
            return estourou
                ? Lembrete(id: id, quando: 0, titulo: "meta de \(nome) estourou", corpo: "passou R$ \(reais(g.gastoCents - limite)) do limite de R$ \(reais(limite))")
                : Lembrete(id: id, quando: 0, titulo: "meta de \(nome) em \(pct)%", corpo: "sobram R$ \(reais(limite - g.gastoCents)) até o fim do mês")
        }
    }

    static func validade(_ fim: Int64, agora: Int64) -> [Lembrete] {
        [(Int64(2), "o Anota expira em 2 dias"), (1, "o Anota expira amanhã")].compactMap { dias, titulo in
            let quando = fim - dias * msDia
            return quando > agora ? Lembrete(id: "validade-\(dias)", quando: quando, titulo: titulo, corpo: "reinstale pelo Mac para o app continuar abrindo") : nil
        }
    }

    static func lerValidade(perfil: Data) -> Int64? {
        guard let inicio = perfil.range(of: Data("<?xml".utf8)), let fim = perfil.range(of: Data("</plist>".utf8)), inicio.lowerBound < fim.upperBound,
              let plist = try? PropertyListSerialization.propertyList(from: perfil[inicio.lowerBound..<fim.upperBound], format: nil) as? [String: Any],
              let data = plist["ExpirationDate"] as? Date else { return nil }
        return Int64(data.timeIntervalSince1970 * 1000)
    }
}
