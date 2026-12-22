import CoreText
import SwiftUI
import UIKit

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
    var papel2: Color { .hex(0xE2E0DA) }
    var chip: Color { .hex(0xE0DED7) }
    var selecao: Color { .hex(0xE1DFD8) }
    var console: Color { .hex(0x0F0F0F) }
    var noConsole: Color { .hex(0xF1F0EC) }
    var claroConsole: Color { .hex(0xE9E8E2) }

    static let todas: [Paleta] = [
        Paleta(id: "cereja", nome: "cereja", fundo: .hex(0xECEBE6), painel: .hex(0xF5F4F0), linha: .hex(0xD3D0C9), linha2: .hex(0xB3B2AB), texto: .hex(0x161616), dim: .hex(0x5B5A55), apagado: .hex(0x9A9891), acento: .hex(0xF5103F), noAcento: .hex(0xFFFFFF), ok: .hex(0x138A4A), perigo: .hex(0xD8322A), escura: false),
    ]

    static let padrao = todas[0]
    static func com(id: String) -> Paleta { todas.first { $0.id == id } ?? padrao }
}

extension Color {
    static func hex(_ v: UInt32) -> Color {
        Color(red: Double((v >> 16) & 0xff) / 255, green: Double((v >> 8) & 0xff) / 255, blue: Double(v & 0xff) / 255)
    }
}

enum Fonte {
    private static func variavel(_ familia: String, _ tamanho: CGFloat, _ peso: CGFloat) -> Font {
        let eixo = UIFontDescriptor.AttributeName(rawValue: kCTFontVariationAttribute as String)
        let d = UIFontDescriptor(fontAttributes: [.family: familia]).addingAttributes([eixo: [0x7767_6874: peso]])
        return Font(UIFont(descriptor: d, size: tamanho))
    }

    private static func numero(_ peso: Font.Weight) -> CGFloat {
        switch peso {
        case .ultraLight: 200
        case .thin: 250
        case .light: 300
        case .medium: 500
        case .semibold: 600
        case .bold: 700
        case .heavy: 800
        case .black: 900
        default: 400
        }
    }

    static func sans(_ tamanho: CGFloat, _ peso: Font.Weight = .regular) -> Font { variavel("Geist", tamanho, numero(peso)) }
    static func mono(_ tamanho: CGFloat, _ peso: Font.Weight = .regular) -> Font { variavel("Geist Mono", tamanho, numero(peso)) }
    static func display(_ tamanho: CGFloat, _ peso: Font.Weight = .light) -> Font { variavel("Geist", tamanho, numero(peso)) }
    static func ponto(_ tamanho: CGFloat) -> Font { variavel("Doto", tamanho, 900) }
    static func serifa(_ tamanho: CGFloat) -> Font { .custom("InstrumentSerif-Italic", size: tamanho) }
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
        font(Fonte.mono(tamanho, .medium)).tracking(tamanho * 0.04).textCase(.uppercase).foregroundStyle(cor ?? p.apagado)
    }
}
