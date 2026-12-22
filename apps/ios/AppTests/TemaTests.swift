import Testing
import UIKit
@testable import Anota

struct TemaTests {
    @Test("as famílias do design estão registradas no app")
    func fontes() {
        for familia in ["Geist", "Geist Mono", "Doto", "Instrument Serif"] {
            #expect(!UIFont.fontNames(forFamilyName: familia).isEmpty, "\(familia)")
        }
        #expect(UIFont(name: "InstrumentSerif-Italic", size: 12) != nil)
    }

    @Test("uma paleta só, cereja sobre papel")
    func paletas() {
        #expect(Paleta.todas.count == 1)
        #expect(Paleta.padrao.id == "cereja")
        #expect(Paleta.com(id: "mare").id == "cereja")
        #expect(!Paleta.padrao.escura)
    }
}
