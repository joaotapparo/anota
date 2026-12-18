import AnotaKit
import AppIntents
import SwiftUI
import WidgetKit

struct AnotarTarefa: AppIntent {
    static let title: LocalizedStringResource = "Anotar tarefa"
    static let description = IntentDescription("Captura uma tarefa no Anota. Datas como \"amanhã 9h\" são entendidas.")

    @Parameter(title: "Tarefa", requestValueDialog: "O que anotar?")
    var texto: String

    static var parameterSummary: some ParameterSummary { Summary("Anotar \(\.$texto)") }

    func perform() async throws -> some IntentResult & ProvidesDialog & ShowsSnippetView {
        let banco = try Compartilhado.banco()
        let t = try await Repositorio(banco: banco).capturar(texto)
        WidgetCenter.shared.reloadAllTimelines()
        await sincronizarRapido(banco)
        let destino = t.inbox ? "na inbox" : "em hoje"
        return .result(dialog: "Anotado \(destino): \(t.title).", view: CartaoSiri(t: t))
    }

    private func sincronizarRapido(_ banco: Banco) async {
        guard let texto = UserDefaults.standard.string(forKey: "anota.url"), let url = URL(string: texto), let token = Keychain.ler("token") else { return }
        let motor = SyncEngine(banco: banco) { Conexao(url: url, token: token) }
        await withTaskGroup(of: Void.self) { grupo in
            grupo.addTask { _ = try? await motor.sincronizar() }
            grupo.addTask { try? await Task.sleep(for: .seconds(4)) }
            await grupo.next()
            grupo.cancelAll()
        }
    }
}

struct CartaoSiri: View {
    let t: Tarefa

    var body: some View {
        let p = Paleta.com(id: Compartilhado.preferencias.string(forKey: "anota.paleta") ?? Paleta.padrao.id)
        HStack(alignment: .top, spacing: 12) {
            Text("✓").font(Fonte.mono(16, .bold)).foregroundStyle(p.noAcento).frame(width: 30, height: 30).background(p.acento)
            VStack(alignment: .leading, spacing: 4) {
                Text("anotado · \(t.inbox ? "inbox" : "hoje")").rotulo(p, tamanho: 9)
                Text(t.title).font(Fonte.mono(15, .medium)).foregroundStyle(p.texto)
                if t.dueAt != nil { Text(quando(t)).font(Fonte.mono(11)).foregroundStyle(p.acento) }
            }
            Spacer(minLength: 0)
        }
        .padding(16)
        .background(p.fundo)
    }
}

struct AtalhosAnota: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(
            intent: AnotarTarefa(),
            phrases: [
                "Anotar no \(.applicationName)",
                "Anota no \(.applicationName)",
                "Nova tarefa no \(.applicationName)",
                "\(.applicationName), anota",
            ],
            shortTitle: "Anotar tarefa",
            systemImageName: "square.and.pencil"
        )
    }
}
