import AnotaKit
import AppIntents
import WidgetKit

struct ConcluirTarefa: AppIntent {
    static let title: LocalizedStringResource = "Concluir tarefa"
    static let isDiscoverable = false

    @Parameter(title: "Tarefa") var id: String

    init() {}
    init(id: String) { self.id = id }

    func perform() async throws -> some IntentResult {
        try await Repositorio(banco: Compartilhado.banco()).concluir(id)
        WidgetCenter.shared.reloadAllTimelines()
        return .result()
    }
}
