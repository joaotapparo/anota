public enum RegraRecorrencia: Equatable, Sendable {
    case diaria
    case semanal(dia: Int)
    case mensal(dia: Int)
}

private let diasSemana = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"]

public func lerRecorrencia(_ valor: String) -> RegraRecorrencia? {
    if valor == "daily" { return .diaria }
    if valor.hasPrefix("weekly:"), let dia = diasSemana.firstIndex(of: String(valor.dropFirst(7))) { return .semanal(dia: dia) }
    if valor.hasPrefix("monthly:") {
        let resto = valor.dropFirst(8)
        if !resto.isEmpty, resto.allSatisfy(\.isASCII), resto.allSatisfy(\.isNumber), let dia = Int(resto), (1...31).contains(dia) {
            return .mensal(dia: dia)
        }
    }
    return nil
}

public func proximoVencimento(_ regra: RegraRecorrencia, _ baseMs: Int64, _ offsetMin: Int) -> Int64 {
    switch regra {
    case .diaria:
        return somaDias(baseMs, 1, offsetMin)
    case .semanal(let dia):
        let hoje = partesLocais(baseMs, offsetMin).diaSemana
        let avanco = (dia - hoje + 7) % 7
        return somaDias(baseMs, avanco == 0 ? 7 : avanco, offsetMin)
    case .mensal(let dia):
        return somaMeses(baseMs, 1, diaAlvo: dia, offsetMin)
    }
}
