import AnotaKit
import SwiftUI

@main
struct AnotaApp: App {
    @State private var loja = Loja()
    @Environment(\.scenePhase) private var fase
    private let semAnimacao = ProcessInfo.processInfo.arguments.contains("-anota-sem-animacao")

    init() {
        if semAnimacao { UIView.setAnimationsEnabled(false) }
    }

    var body: some Scene {
        WindowGroup {
            Raiz().environment(loja).onAppear { loja.vestir() }.onOpenURL { loja.abrir($0) }
                .transaction { if semAnimacao { $0.disablesAnimations = true; $0.animation = nil } }
        }
        .onChange(of: fase) { _, nova in
            if nova == .active {
                Compartilhado.retomar()
                loja.voltouAoApp()
            } else if nova == .background {
                Compartilhado.suspender()
            }
        }
    }
}
