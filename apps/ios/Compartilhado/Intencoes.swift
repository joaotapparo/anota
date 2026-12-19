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

struct AlternarHabito: AppIntent {
    static let title: LocalizedStringResource = "Marcar hábito"
    static let isDiscoverable = false

    @Parameter(title: "Hábito") var id: String
    @Parameter(title: "Dia") var dia: String

    init() {}
    init(id: String, dia: String) {
        self.id = id
        self.dia = dia
    }

    func perform() async throws -> some IntentResult {
        let repo = Repositorio(banco: try Compartilhado.banco())
        let feito = try await repo.habitosDoDia(dia, offsetMin: offsetLocal()).first { $0.id == id }?.feito == true
        if feito {
            try await repo.desmarcar(id, dia: dia)
        } else {
            try await repo.marcar(id, dia: dia)
        }
        WidgetCenter.shared.reloadAllTimelines()
        return .result()
    }
}
