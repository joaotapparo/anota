import Foundation

private let sementeA: UInt32 = 0x811c_9dc5
private let sementeB: UInt32 = 0x9e37_79b9
private let sementeC: UInt32 = 0x85eb_ca6b

private func escrever48(_ bytes: inout [UInt8], _ inicio: Int, _ valor: UInt64) {
    var resto = valor
    for i in stride(from: inicio + 5, through: inicio, by: -1) {
        bytes[i] = UInt8(resto & 0xff)
        resto >>= 8
    }
}

private func formatar(_ bytes: [UInt8]) -> String {
    let hex = bytes.map { b in
        let s = String(b, radix: 16)
        return s.count == 1 ? "0" + s : s
    }.joined()
    let c = Array(hex)
    return "\(String(c[0..<8]))-\(String(c[8..<12]))-\(String(c[12..<16]))-\(String(c[16..<20]))-\(String(c[20..<32]))"
}

private func fnv1a32(_ texto: String, _ semente: UInt32) -> UInt32 {
    var h = semente
    for b in texto.utf8 {
        h ^= UInt32(b)
        h = h &* 16_777_619
    }
    return h
}

public func uuidv7(_ ms: Int64? = nil) -> String {
    let instante = UInt64(ms ?? agoraMs())
    var r = [UInt8](repeating: 0, count: 10)
    for i in r.indices { r[i] = UInt8.random(in: 0...255) }
    var bytes = [UInt8](repeating: 0, count: 16)
    escrever48(&bytes, 0, instante)
    bytes[6] = 0x70 | (r[0] & 0x0f)
    bytes[7] = r[1]
    bytes[8] = 0x80 | (r[2] & 0x3f)
    for i in 0..<7 { bytes[9 + i] = r[3 + i] }
    return formatar(bytes)
}

public func idOcorrencia(_ seriesId: String, _ idx: Int) -> String {
    let semHifen = Array(seriesId.replacingOccurrences(of: "-", with: ""))
    let tsMs = UInt64(String(semHifen[0..<12]), radix: 16) ?? 0
    let s = "\(seriesId):\(idx)"
    let hA = fnv1a32(s, sementeA), hB = fnv1a32(s, sementeB), hC = fnv1a32(s, sementeC)
    var bytes = [UInt8](repeating: 0, count: 16)
    escrever48(&bytes, 0, tsMs + UInt64(idx))
    bytes[6] = 0x70 | UInt8(hA >> 28)
    bytes[7] = UInt8((hA >> 20) & 0xff)
    bytes[8] = 0x80 | UInt8(hC >> 26)
    bytes[9] = UInt8((hB >> 24) & 0xff)
    bytes[10] = UInt8((hB >> 16) & 0xff)
    bytes[11] = UInt8((hB >> 8) & 0xff)
    bytes[12] = UInt8(hB & 0xff)
    bytes[13] = UInt8(((hC & 0xff_ffff) >> 16) & 0xff)
    bytes[14] = UInt8(((hC & 0xff_ffff) >> 8) & 0xff)
    bytes[15] = UInt8(hC & 0xff)
    return formatar(bytes)
}
