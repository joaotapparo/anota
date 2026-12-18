import SwiftUI

@main
struct AnotaApp: App {
    @State private var loja = Loja()
    @Environment(\.scenePhase) private var fase

    var body: some Scene {
        WindowGroup {
            Raiz().environment(loja)
        }
        .onChange(of: fase) { _, nova in
            if nova == .active { loja.voltouAoApp() }
        }
    }
}
