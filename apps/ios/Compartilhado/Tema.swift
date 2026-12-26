import CoreText
import SwiftUI
import UIKit

enum Cor {
    static let papel = Color.par(0xE7E4DE, 0x151513)
    static let tinta = Color.par(0x161616, 0xE7E4DE)
    static let peca = Color.par(0x161616, 0xD2CFC7)
    static let flutua = Color.par(0x161616, 0x282723)
    static let apoio = Color.par(0x5B5A55, 0xA5A299)
    static let linha = Color.par(0x161616, 0xE7E4DE, 0.14, 0.16)
    static let apagado = Color.par(0xC8C5BE, 0x403E39)
    static let contorno = Color.par(0xB9B5AD, 0x5E5B54)
    static let fraco = Color.par(0xAAA69C, 0x6D6A62)
    static let sinal = Color.hex(0xF5103F)
    static let sinalTexto = Color.par(0xC70C33, 0xFF5C78)
    static let azul = Color.hex(0x3D63FF)
    static let azulTexto = Color.par(0x2747D8, 0x8FA6FF)
    static let papelClaro = Color.hex(0xECEBE6)
    static let notaPilula = Color.par(0xA3A29B, 0x5B5A55)
}

struct Tom {
    let fundo: Color
    let texto: Color
    let apoio: Color
    let linha: Color
    let borda: Color
    let apagado: Color
    let alerta: Color
    let entra: Color
    var folha = false

    static let claro = Tom(fundo: Cor.papel, texto: Cor.tinta, apoio: Cor.apoio, linha: Cor.linha, borda: Cor.tinta, apagado: Cor.apagado, alerta: Cor.sinalTexto, entra: Cor.azulTexto)
    static let escuro = naFolha(noite: false)

    static func naFolha(noite: Bool) -> Tom {
        Tom(fundo: .hex(noite ? 0x282723 : 0x161616), texto: Cor.papelClaro, apoio: .hex(0xA3A29B), linha: Cor.papelClaro.opacity(0.18), borda: .hex(0x6B6A65), apagado: .hex(noite ? 0x5B5953 : 0x4A4945), alerta: .hex(0xFF5C78), entra: .hex(0x8FA6FF), folha: true)
    }
}

enum Aparencia: String, CaseIterable {
    case auto, clara, escura

    var nome: String { self == .auto ? "automática" : rawValue }
    var estilo: UIUserInterfaceStyle { self == .auto ? .unspecified : self == .clara ? .light : .dark }
}

extension Color {
    static func hex(_ v: UInt32) -> Color {
        Color(red: Double((v >> 16) & 0xff) / 255, green: Double((v >> 8) & 0xff) / 255, blue: Double(v & 0xff) / 255)
    }

    static func par(_ claro: UInt32, _ escuro: UInt32, _ forcaClara: Double = 1, _ forcaEscura: Double = 1) -> Color {
        let dia = UIColor(hex(claro).opacity(forcaClara)), noite = UIColor(hex(escuro).opacity(forcaEscura))
        return Color(uiColor: UIColor { $0.userInterfaceStyle == .dark ? noite : dia })
    }
}

enum Fonte {
    private static func variavel(_ familia: String, _ tamanho: CGFloat, _ peso: CGFloat) -> UIFont {
        let eixo = UIFontDescriptor.AttributeName(rawValue: kCTFontVariationAttribute as String)
        let d = UIFontDescriptor(fontAttributes: [.family: familia]).addingAttributes([eixo: [0x7767_6874: peso]])
        return UIFont(descriptor: d, size: tamanho)
    }

    private static func numero(_ peso: Font.Weight) -> CGFloat {
        switch peso {
        case .ultraLight: 200
        case .light: 300
        case .medium: 500
        case .semibold: 600
        case .bold: 700
        default: 400
        }
    }

    static func sans(_ tamanho: CGFloat, _ peso: Font.Weight = .regular) -> Font { Font(variavel("Geist", tamanho, numero(peso))) }
    static func mono(_ tamanho: CGFloat, _ peso: Font.Weight = .regular) -> Font { Font(variavel("Geist Mono", tamanho, numero(peso))) }
    static func serifa(_ tamanho: CGFloat) -> Font { .custom("InstrumentSerif-Italic", size: tamanho) }

    static func largura(_ texto: String, _ tamanho: CGFloat) -> CGFloat {
        let digito = NSAttributedString(string: "0", attributes: [.font: variavel("Geist", tamanho, 200)]).size().width
        return texto.reduce(0) { soma, c in
            soma + (c.isNumber ? digito : NSAttributedString(string: String(c), attributes: [.font: variavel("Geist", tamanho, 200)]).size().width) - tamanho * 0.08
        }
    }
}

private struct ChaveTom: EnvironmentKey {
    static let defaultValue = Tom.claro
}

extension EnvironmentValues {
    var tom: Tom {
        get { self[ChaveTom.self] }
        set { self[ChaveTom.self] = newValue }
    }
}

extension Text {
    init(justo texto: String, _ espaco: CGFloat) {
        var a = AttributedString(texto)
        if texto.count > 1 { a[a.startIndex..<a.index(beforeCharacter: a.endIndex)].tracking = espaco }
        self.init(a)
    }
}

struct Mono: View {
    @Environment(\.tom) private var tom
    let texto: String
    var cor: Color?
    var tamanho: CGFloat = 12
    var peso: Font.Weight = .regular

    init(_ texto: String, _ tamanho: CGFloat = 12, cor: Color? = nil, peso: Font.Weight = .regular) {
        self.texto = texto
        self.tamanho = tamanho
        self.cor = cor
        self.peso = peso
    }

    var body: some View {
        Text(texto).font(Fonte.mono(tamanho, peso)).tracking(tamanho * 0.04).textCase(.uppercase).foregroundStyle(cor ?? tom.apoio)
    }
}

struct Tracinhos: View {
    @Environment(\.tom) private var tom
    let fracao: Double
    var n = 16
    var cor: Color?

    var body: some View {
        let acesos = Int((max(0, min(1, fracao)) * Double(n)).rounded())
        HStack(spacing: 3) {
            ForEach(0..<n, id: \.self) { i in
                RoundedRectangle(cornerRadius: 1).fill(i < acesos ? cor ?? tom.texto : tom.apagado).frame(height: 4)
                    .animation(.easeOut(duration: 0.3).delay(Double(i) * 0.018), value: acesos)
            }
        }
        .accessibilityHidden(true)
    }
}
