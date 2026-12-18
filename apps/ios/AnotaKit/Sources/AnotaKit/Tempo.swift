import Foundation

public let msMinuto: Int64 = 60_000
public let msDia: Int64 = 86_400_000

public struct PartesLocais: Equatable, Sendable {
    public var ano: Int
    public var mes: Int
    public var dia: Int
    public var hora: Int
    public var minuto: Int
    public var segundo: Int
    public var milis: Int
    public var diaSemana: Int
}

func diasDesdeEpoca(ano: Int, mes: Int, dia: Int) -> Int64 {
    let total = ano * 12 + (mes - 1)
    let a = Int64(total >= 0 ? total / 12 : (total - 11) / 12)
    let m = Int64(total - Int(a) * 12 + 1)
    let y = m <= 2 ? a - 1 : a
    let era = (y >= 0 ? y : y - 399) / 400
    let yoe = y - era * 400
    let mp = (m + 9) % 12
    let doy = (153 * mp + 2) / 5
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy
    return era * 146_097 + doe - 719_468 + Int64(dia - 1)
}

func civilDeDias(_ z0: Int64) -> (ano: Int, mes: Int, dia: Int) {
    let z = z0 + 719_468
    let era = (z >= 0 ? z : z - 146_096) / 146_097
    let doe = z - era * 146_097
    let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146_096) / 365
    let y = yoe + era * 400
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100)
    let mp = (5 * doy + 2) / 153
    let d = doy - (153 * mp + 2) / 5 + 1
    let m = mp < 10 ? mp + 3 : mp - 9
    return (Int(m <= 2 ? y + 1 : y), Int(m), Int(d))
}

private func divPiso(_ a: Int64, _ b: Int64) -> Int64 {
    let q = a / b
    return (a % b != 0 && (a < 0) != (b < 0)) ? q - 1 : q
}

public func partesLocais(_ ms: Int64, _ offsetMin: Int) -> PartesLocais {
    let local = ms + Int64(offsetMin) * msMinuto
    let dias = divPiso(local, msDia)
    let resto = local - dias * msDia
    let (ano, mes, dia) = civilDeDias(dias)
    let diaSemana = Int(((dias % 7) + 11) % 7)
    return PartesLocais(
        ano: ano, mes: mes, dia: dia,
        hora: Int(resto / 3_600_000), minuto: Int(resto / 60_000 % 60), segundo: Int(resto / 1000 % 60), milis: Int(resto % 1000),
        diaSemana: diaSemana
    )
}

public func diasNoMes(_ ano: Int, _ mes: Int) -> Int {
    Int(diasDesdeEpoca(ano: ano, mes: mes + 1, dia: 1) - diasDesdeEpoca(ano: ano, mes: mes, dia: 1))
}

public func dataValida(_ ano: Int, _ mes: Int, _ dia: Int) -> Bool {
    mes >= 1 && mes <= 12 && dia >= 1 && dia <= diasNoMes(ano, mes)
}

public func localParaMs(ano: Int, mes: Int, dia: Int, hora: Int = 0, minuto: Int = 0, segundo: Int = 0, milis: Int = 0, offsetMin: Int) -> Int64 {
    let dias = diasDesdeEpoca(ano: ano, mes: mes, dia: dia)
    let dentro = Int64(hora) * 3_600_000 + Int64(minuto) * 60_000 + Int64(segundo) * 1000 + Int64(milis)
    return dias * msDia + dentro - Int64(offsetMin) * msMinuto
}

public func inicioDoDiaLocal(_ ms: Int64, _ offsetMin: Int) -> Int64 {
    let p = partesLocais(ms, offsetMin)
    return localParaMs(ano: p.ano, mes: p.mes, dia: p.dia, offsetMin: offsetMin)
}

public func fimDoDiaLocal(_ ms: Int64, _ offsetMin: Int) -> Int64 {
    inicioDoDiaLocal(ms, offsetMin) + msDia
}

public func somaDias(_ ms: Int64, _ dias: Int, _ offsetMin: Int) -> Int64 {
    let p = partesLocais(ms, offsetMin)
    return localParaMs(ano: p.ano, mes: p.mes, dia: p.dia + dias, hora: p.hora, minuto: p.minuto, segundo: p.segundo, milis: p.milis, offsetMin: offsetMin)
}

public func somaMeses(_ ms: Int64, _ meses: Int, diaAlvo: Int?, _ offsetMin: Int) -> Int64 {
    let p = partesLocais(ms, offsetMin)
    let total = p.ano * 12 + (p.mes - 1) + meses
    let ano = total >= 0 ? total / 12 : (total - 11) / 12
    let mes = total - ano * 12 + 1
    let dia = min(diaAlvo ?? p.dia, diasNoMes(ano, mes))
    return localParaMs(ano: ano, mes: mes, dia: dia, hora: p.hora, minuto: p.minuto, segundo: p.segundo, milis: p.milis, offsetMin: offsetMin)
}

private func zeros(_ n: Int, _ largura: Int) -> String {
    let s = String(n)
    return String(repeating: "0", count: max(0, largura - s.count)) + s
}

public func paraIso(_ ms: Int64) -> String {
    let p = partesLocais(ms, 0)
    return "\(zeros(p.ano, 4))-\(zeros(p.mes, 2))-\(zeros(p.dia, 2))T\(zeros(p.hora, 2)):\(zeros(p.minuto, 2)):\(zeros(p.segundo, 2)).\(zeros(p.milis, 3))Z"
}

nonisolated(unsafe) private let padraoIso = #/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})\.(\d{3})Z$/#

public func doIso(_ iso: String) -> Int64? {
    guard let m = iso.wholeMatch(of: padraoIso) else { return nil }
    let ano = Int(m.1)!, mes = Int(m.2)!, dia = Int(m.3)!
    let hora = Int(m.4)!, minuto = Int(m.5)!, segundo = Int(m.6)!, milis = Int(m.7)!
    guard dataValida(ano, mes, dia), hora < 24, minuto < 60, segundo < 60 else { return nil }
    let ms = localParaMs(ano: ano, mes: mes, dia: dia, hora: hora, minuto: minuto, segundo: segundo, milis: milis, offsetMin: 0)
    return paraIso(ms) == iso ? ms : nil
}

public func agoraMs() -> Int64 {
    Int64((Date().timeIntervalSince1970 * 1000).rounded(.down))
}

public func offsetLocal(_ fuso: TimeZone = .current, em data: Date = Date()) -> Int {
    fuso.secondsFromGMT(for: data) / 60
}
