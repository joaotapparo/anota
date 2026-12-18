import Testing
import UIKit
@testable import Anota

struct TemaTests {
    @Test("as fontes do design estão registradas no app")
    func fontes() {
        for nome in ["JetBrainsMono-Regular", "JetBrainsMono-Medium", "JetBrainsMono-Bold", "SpaceGrotesk-Light", "SpaceGrotesk-Regular"] {
            #expect(UIFont(name: nome, size: 12) != nil, "\(nome)")
        }
    }

    @Test("seis paletas, maré por padrão")
    func paletas() {
        #expect(Paleta.todas.count == 6)
        #expect(Paleta.padrao.id == "mare")
        #expect(Paleta.com(id: "nao-existe").id == "mare")
    }
}
