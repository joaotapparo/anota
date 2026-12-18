import SwiftUI

struct Paleta: Identifiable, Equatable {
    let id: String
    let nome: String
    let fundo: Color
    let painel: Color
    let linha: Color
    let linha2: Color
    let texto: Color
    let dim: Color
    let apagado: Color
    let acento: Color
    let noAcento: Color
    let ok: Color
    let perigo: Color
    let escura: Bool

    var realce: Color { acento.opacity(0.16) }

    static let todas: [Paleta] = [
        Paleta(id: "carbono", nome: "carbono", fundo: .hex(0x0B0B0C), painel: .hex(0x121214), linha: .hex(0x222224), linha2: .hex(0x3C3C3F), texto: .hex(0xECEBE6), dim: .hex(0x8C8B86), apagado: .hex(0x55544F), acento: .hex(0xFF5B1C), noAcento: .hex(0x0B0B0C), ok: .hex(0x62D987), perigo: .hex(0xFF4D4D), escura: true),
        Paleta(id: "sinal", nome: "sinal", fundo: .hex(0x0B0B0C), painel: .hex(0x121214), linha: .hex(0x242226), linha2: .hex(0x3E3A40), texto: .hex(0xF2ECEE), dim: .hex(0x948E92), apagado: .hex(0x5A5559), acento: .hex(0xE4002B), noAcento: .hex(0xFFFFFF), ok: .hex(0x3DDC84), perigo: .hex(0xFFB020), escura: true),
        Paleta(id: "navy", nome: "navy", fundo: .hex(0x081426), painel: .hex(0x0C1C35), linha: .hex(0x1B2C4A), linha2: .hex(0x2C4370), texto: .hex(0xEAF0FA), dim: .hex(0x8FA3C4), apagado: .hex(0x55688A), acento: .hex(0x4D9FFF), noAcento: .hex(0x061224), ok: .hex(0x4ADE80), perigo: .hex(0xFF6B6B), escura: true),
        Paleta(id: "mare", nome: "maré", fundo: .hex(0x081426), painel: .hex(0x0C1C35), linha: .hex(0x1B2C4A), linha2: .hex(0x2C4370), texto: .hex(0xEAF0FA), dim: .hex(0x8FA3C4), apagado: .hex(0x55688A), acento: .hex(0xE4002B), noAcento: .hex(0xFFFFFF), ok: .hex(0x4ADE80), perigo: .hex(0xFFB020), escura: true),
        Paleta(id: "terminal", nome: "terminal", fundo: .hex(0x090E0B), painel: .hex(0x0E1511), linha: .hex(0x1B2620), linha2: .hex(0x2C3C32), texto: .hex(0xDDF2E3), dim: .hex(0x7E9687), apagado: .hex(0x4C5F53), acento: .hex(0xB6FF6E), noAcento: .hex(0x090E0B), ok: .hex(0x6FE3A5), perigo: .hex(0xFF5A4E), escura: true),
        Paleta(id: "papel", nome: "papel", fundo: .hex(0xECEBE6), painel: .hex(0xF4F3EF), linha: .hex(0xD3D2CB), linha2: .hex(0xB3B2AB), texto: .hex(0x141414), dim: .hex(0x6C6B66), apagado: .hex(0xA5A49E), acento: .hex(0xFF5A1F), noAcento: .hex(0x141414), ok: .hex(0x1E8E4E), perigo: .hex(0xD8322A), escura: false),
    ]

    static let padrao = todas[3]
    static func com(id: String) -> Paleta { todas.first { $0.id == id } ?? padrao }
}

extension Color {
    static func hex(_ v: UInt32) -> Color {
        Color(red: Double((v >> 16) & 0xff) / 255, green: Double((v >> 8) & 0xff) / 255, blue: Double(v & 0xff) / 255)
    }
}

enum Fonte {
    static func mono(_ tamanho: CGFloat, _ peso: Font.Weight = .regular) -> Font {
        let nome = switch peso {
        case .bold, .heavy, .black, .semibold: "JetBrainsMono-Bold"
        case .medium: "JetBrainsMono-Medium"
        default: "JetBrainsMono-Regular"
        }
        return .custom(nome, size: tamanho, relativeTo: .body)
    }

    static func display(_ tamanho: CGFloat, _ peso: Font.Weight = .light) -> Font {
        .custom(peso == .light ? "SpaceGrotesk-Light" : "SpaceGrotesk-Regular", size: tamanho, relativeTo: .largeTitle)
    }
}

private struct ChavePaleta: EnvironmentKey {
    static let defaultValue = Paleta.padrao
}

extension EnvironmentValues {
    var paleta: Paleta {
        get { self[ChavePaleta.self] }
        set { self[ChavePaleta.self] = newValue }
    }
}

extension View {
    func rotulo(_ p: Paleta, cor: Color? = nil, tamanho: CGFloat = 10) -> some View {
        font(Fonte.mono(tamanho, .medium)).tracking(tamanho * 0.16).textCase(.uppercase).foregroundStyle(cor ?? p.dim)
    }
}
