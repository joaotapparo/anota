import Foundation

public struct Captura: Equatable, Sendable {
    public var title: String
    public var dueAt: String?
    public var inbox: Bool
    public var comHora: Bool
    public var expressao: NSRange?
}

private let expressaoDias = "(?:hoje|amanh[ãa]|depois de amanh[ãa]|domingo|(?:segunda|ter[çc]a|quarta|quinta|sexta)(?:-feira)?|s[áa]bado)"
private let expressaoHora = "(?:[àa]s\\s+)?(\\d{1,2})(?::(\\d{2})|h(\\d{2})?)?"
private let reData = try! NSRegularExpression(pattern: "(?:^|\\s)(\(expressaoDias))(?:\\s+\(expressaoHora))?$", options: [.caseInsensitive])
private let reHoraSozinha = try! NSRegularExpression(pattern: "(?:^|\\s)(?:[àa]s\\s+)?(\\d{1,2})h(\\d{2})?$", options: [.caseInsensitive])
private let rePrefixo = try! NSRegularExpression(pattern: "^(?:anota|>)\\s+", options: [.caseInsensitive])
private let reAspas = try! NSRegularExpression(pattern: "^[\"“”']+|[\"“”']+$")

private let diaDaSemana = ["domingo": 0, "segunda": 1, "terca": 2, "quarta": 3, "quinta": 4, "sexta": 5, "sabado": 6]

private func semAcento(_ texto: String) -> String {
    texto.decomposedStringWithCanonicalMapping.unicodeScalars.filter { !(0x300...0x36f).contains($0.value) }.map(String.init).joined()
}

private func aparar(_ texto: String) -> String {
    texto.trimmingCharacters(in: .whitespacesAndNewlines)
}

private func trocar(_ re: NSRegularExpression, _ texto: String) -> String {
    re.stringByReplacingMatches(in: texto, range: NSRange(texto.startIndex..., in: texto), withTemplate: "")
}

public func normalizarCaptura(_ texto: String) -> String {
    aparar(trocar(reAspas, trocar(rePrefixo, aparar(texto))))
}

private func resolverDeslocamento(_ nome: String, _ diaSemanaHoje: Int) -> Int? {
    let chave = semAcento(nome.lowercased())
    if chave == "hoje" { return 0 }
    if chave == "amanha" { return 1 }
    if chave == "depois de amanha" { return 2 }
    guard let alvo = diaDaSemana[chave] ?? diaDaSemana[chave.replacingOccurrences(of: "-feira", with: "")] else { return nil }
    let diferenca = (alvo - diaSemanaHoje + 7) % 7
    return diferenca == 0 ? 7 : diferenca
}

private func formatar(_ baseMs: Int64, _ hora: Int?, _ minuto: Int, _ offsetMin: Int) -> String {
    guard let hora else { return paraIso(baseMs) }
    let p = partesLocais(baseMs, offsetMin)
    return paraIso(localParaMs(ano: p.ano, mes: p.mes, dia: p.dia, hora: hora, minuto: minuto, offsetMin: offsetMin))
}

private func grupo(_ m: NSTextCheckingResult, _ i: Int, _ texto: NSString) -> String? {
    let r = m.range(at: i)
    return r.location == NSNotFound ? nil : texto.substring(with: r)
}

private func inicioDoCasamento(_ m: NSTextCheckingResult, _ texto: NSString) -> Int {
    let inteiro = texto.substring(with: m.range)
    let apagado = inteiro.drop { $0.isWhitespace }
    return m.range.location + (inteiro as NSString).length - (String(apagado) as NSString).length
}

public func analisarCaptura(_ texto: String, agoraMs: Int64, offsetMin: Int) -> Captura {
    let normalizado = normalizarCaptura(texto)
    let ns = normalizado as NSString
    let semData = Captura(title: normalizado, dueAt: nil, inbox: true, comHora: false, expressao: nil)
    let partes = partesLocais(agoraMs, offsetMin)
    let inicioHoje = inicioDoDiaLocal(agoraMs, offsetMin)
    let tudo = NSRange(location: 0, length: ns.length)

    if let m = reData.firstMatch(in: normalizado, range: tudo) {
        guard let nome = grupo(m, 1, ns) else { return semData }
        let title = aparar(ns.substring(to: m.range.location))
        if title.isEmpty { return semData }
        let hora = grupo(m, 2, ns).flatMap { Int($0) }
        let minuto = Int(grupo(m, 3, ns) ?? grupo(m, 4, ns) ?? "0") ?? 0
        if let hora, hora > 23 || minuto > 59 { return semData }
        guard let deslocamento = resolverDeslocamento(nome, partes.diaSemana) else { return semData }
        let base = somaDias(inicioHoje, deslocamento, offsetMin)
        let inicio = inicioDoCasamento(m, ns)
        return Captura(
            title: title, dueAt: formatar(base, hora, minuto, offsetMin), inbox: deslocamento != 0,
            comHora: hora != nil, expressao: NSRange(location: inicio, length: ns.length - inicio)
        )
    }

    if let m = reHoraSozinha.firstMatch(in: normalizado, range: tudo) {
        guard let horaTexto = grupo(m, 1, ns), let hora = Int(horaTexto) else { return semData }
        let title = aparar(ns.substring(to: m.range.location))
        if title.isEmpty { return semData }
        let minuto = Int(grupo(m, 2, ns) ?? "0") ?? 0
        if hora > 23 || minuto > 59 { return semData }
        let inicio = inicioDoCasamento(m, ns)
        return Captura(
            title: title, dueAt: formatar(inicioHoje, hora, minuto, offsetMin), inbox: false,
            comHora: true, expressao: NSRange(location: inicio, length: ns.length - inicio)
        )
    }

    return semData
}
