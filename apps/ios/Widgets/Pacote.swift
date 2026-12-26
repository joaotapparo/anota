import AppIntents
import SwiftUI
import WidgetKit

@main
struct AnotaWidgets: WidgetBundle {
    var body: some Widget {
        HojeWidget()
        FocoWidget()
        AguaWidget()
        HabitosWidget()
        GastoWidget()
        BloqueioWidget()
        InboxWidget()
        CronometroVivo()
        AnotarControle()
        FocoControle()
    }
}

struct AnotarControle: ControlWidget {
    var body: some ControlWidgetConfiguration {
        StaticControlConfiguration(kind: "controle-anotar") { ControlWidgetButton(action: AbrirAnotar()) { Label("Anotar", systemImage: "plus") } }
            .displayName("Anotar").description("Abre o Anota pronto para escrever.")
    }
}

struct FocoControle: ControlWidget {
    var body: some ControlWidgetConfiguration {
        StaticControlConfiguration(kind: "controle-foco") { ControlWidgetButton(action: MudarTempo(.focar)) { Label("Foco", systemImage: "hourglass") } }
            .displayName("Foco").description("Começa ou pausa um pomodoro.")
    }
}
