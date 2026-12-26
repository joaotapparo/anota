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
        #expect(Tom.escuro.fundo == Cor.tinta)
        #expect(Cor.sinal == Color.hex(0xF5103F))
    }
}
