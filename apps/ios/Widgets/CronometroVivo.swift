import ActivityKit
import SwiftUI
import WidgetKit

struct CronometroVivo: Widget {
    private let p = Paleta.padrao

    var body: some WidgetConfiguration {
        ActivityConfiguration(for: CronometroAtributos.self) { c in
            VStack(spacing: 12) {
                HStack(alignment: .center, spacing: 12) {
                    VStack(alignment: .leading, spacing: 2) {
                        Text(c.attributes.titulo).font(Fonte.sans(16, .medium)).lineLimit(2)
                        Text(situacao(c.state, c.isStale)).font(Fonte.sans(13)).foregroundStyle(Color.hex(0xA9A8A2))
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    tempo(c.state, c.isStale).font(Fonte.sans(34, .light)).monospacedDigit().frame(width: 104, alignment: .trailing)
                }
                barra(c.state, c.isStale)
            }
            .foregroundStyle(p.noConsole)
            .padding(16)
            .activityBackgroundTint(p.console)
            .activitySystemActionForegroundColor(p.noConsole)
            .widgetURL(URL(string: "anota://cronometro"))
        } dynamicIsland: { c in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) { Text(c.attributes.titulo).font(Fonte.sans(15, .medium)).lineLimit(2).padding(.leading, 6) }
                DynamicIslandExpandedRegion(.trailing) { tempo(c.state, c.isStale).font(Fonte.sans(26, .light)).monospacedDigit().frame(width: 84, alignment: .trailing) }
                DynamicIslandExpandedRegion(.bottom) { barra(c.state, c.isStale).padding(.horizontal, 6) }
            } compactLeading: {
                Image(systemName: "timer").foregroundStyle(p.acento)
            } compactTrailing: {
                tempo(c.state, c.isStale).font(Fonte.mono(12, .medium)).monospacedDigit().frame(width: 44)
            } minimal: {
                Image(systemName: "timer").foregroundStyle(p.acento)
            }
            .widgetURL(URL(string: "anota://cronometro"))
        }
    }

    private func situacao(_ s: CronometroAtributos.ContentState, _ acabou: Bool) -> String { s.pausadoCom != nil ? "Em pausa" : acabou ? "O tempo acabou" : "Em andamento" }

    @ViewBuilder private func tempo(_ s: CronometroAtributos.ContentState, _ acabou: Bool) -> some View {
        if let resta = s.pausadoCom { Text(minutosESegundos(resta)) } else if acabou { Text("00:00") } else { Text(timerInterval: s.inicio...s.fim, countsDown: true).multilineTextAlignment(.trailing) }
    }

    @ViewBuilder private func barra(_ s: CronometroAtributos.ContentState, _ acabou: Bool) -> some View {
        if let resta = s.pausadoCom {
            ProgressView(value: min(1, Double(resta) / max(1, s.fim.timeIntervalSince(s.inicio)))).tint(p.acento)
        } else if acabou {
            ProgressView(value: 0).tint(p.acento)
        } else {
            ProgressView(timerInterval: s.inicio...s.fim, countsDown: true) { EmptyView() } currentValueLabel: { EmptyView() }.tint(p.acento)
        }
    }
}
