import SwiftUI
import Testing
import UIKit
@testable import Anota

struct TemaTests {
    @Test("as famílias do design estão registradas no app")
    func fontes() {
        for familia in ["Geist", "Geist Mono", "Instrument Serif"] {
            #expect(!UIFont.fontNames(forFamilyName: familia).isEmpty, "\(familia)")
        }
        #expect(UIFont(name: "InstrumentSerif-Italic", size: 12) != nil)
    }

    @Test("papel, tinta e um só sinal, com o par escuro das folhas")
    func cores() {
        #expect(Tom.claro.fundo == Cor.papel)
        #expect(Tom.escuro.fundo == Color.hex(0x161616))
        #expect(Tom.naFolha(noite: true).fundo == Color.hex(0x282723))
        #expect(Cor.sinal == Color.hex(0xF5103F))
    }

    @Test("o papel escurece com o sistema e todo texto pequeno tem contraste de 4,5", arguments: [UIUserInterfaceStyle.light, .dark])
    func contraste(estilo: UIUserInterfaceStyle) {
        #expect((luz(Cor.papel, estilo) < 0.05) == (estilo == .dark))
        for cor in [Cor.tinta, Cor.apoio, Cor.sinalTexto, Cor.azulTexto] { #expect(razao(cor, Cor.papel, estilo) >= 4.5) }
        for cor in [Cor.papelClaro, Tom.escuro.apoio, Tom.escuro.alerta, Tom.escuro.entra] { #expect(razao(cor, Cor.flutua, estilo) >= 4.5) }
        #expect(razao(Cor.notaPilula, Cor.tinta, estilo) >= 4.5)
    }

    private func luz(_ cor: Color, _ estilo: UIUserInterfaceStyle) -> Double {
        var r = CGFloat.zero, g = CGFloat.zero, b = CGFloat.zero
        UIColor(cor).resolvedColor(with: UITraitCollection(userInterfaceStyle: estilo)).getRed(&r, green: &g, blue: &b, alpha: nil)
        let l = [r, g, b].map { $0 <= 0.03928 ? $0 / 12.92 : pow(($0 + 0.055) / 1.055, 2.4) }
        return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2]
    }

    private func razao(_ a: Color, _ b: Color, _ estilo: UIUserInterfaceStyle) -> Double {
        let x = luz(a, estilo), y = luz(b, estilo)
        return (max(x, y) + 0.05) / (min(x, y) + 0.05)
    }
}
