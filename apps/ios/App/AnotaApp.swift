import AnotaKit
import SwiftUI

@main
struct AnotaApp: App {
    @State private var loja = Loja()
    @Environment(\.scenePhase) private var fase

    var body: some Scene {
        WindowGroup {
            Raiz().environment(loja).onOpenURL { loja.abrir($0) }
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
