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

struct BeberAgua: AppIntent {
    static let title: LocalizedStringResource = "Beber água"
    static let isDiscoverable = false

    @Parameter(title: "Mililitros") var ml: Int

    init() {}
    init(ml: Int) { self.ml = ml }

    func perform() async throws -> some IntentResult {
        try await Repositorio(banco: Compartilhado.banco()).beber(Double(ml))
        WidgetCenter.shared.reloadAllTimelines()
        return .result()
    }
}

@MainActor
enum Controle {
    static var tempo: ((AcaoDoTempo) async -> Void)?
    static var abrir: ((String) -> Void)?

    static func esperar() async { for _ in 0..<20 where tempo == nil { try? await Task.sleep(for: .milliseconds(100)) } }
}

enum AcaoDoTempo: String { case focar, parar, pausar, mais }

struct MudarTempo: LiveActivityIntent {
    static let title: LocalizedStringResource = "Mudar o tempo"
    static let isDiscoverable = false

    @Parameter(title: "Ação") var acao: String

    init() {}
    init(_ acao: AcaoDoTempo) { self.acao = acao.rawValue }

    @MainActor func perform() async throws -> some IntentResult {
        await Controle.esperar()
        if let acao = AcaoDoTempo(rawValue: acao) { await Controle.tempo?(acao) }
        return .result()
    }
}

struct AbrirAnotar: AppIntent {
    static let title: LocalizedStringResource = "Anotar"
    static let isDiscoverable = false
    static let openAppWhenRun = true

    @MainActor func perform() async throws -> some IntentResult {
        await Controle.esperar()
        Controle.abrir?("anotar")
        return .result()
    }
}
