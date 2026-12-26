import ActivityKit
import AppIntents
import SwiftUI
import WidgetKit

struct CronometroVivo: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: CronometroAtributos.self) { c in
            VStack(spacing: 14) {
                HStack(alignment: .bottom, spacing: 10) {
                    VStack(alignment: .leading, spacing: 2) {
                        Mono(situacao(c.state, c.isStale), 11)
                        Text(c.attributes.titulo).font(Fonte.sans(17, .medium)).foregroundStyle(Cor.papelClaro).lineLimit(2)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    tempo(c.state, c.isStale).font(Fonte.sans(54, .ultraLight)).monospacedDigit().tracking(-3).foregroundStyle(Tom.escuro.alerta).lineLimit(1).minimumScaleFactor(0.6).frame(width: 148, height: 46, alignment: .trailing)
                }
                barra(c.state, c.isStale)
            }
            .padding(16)
            .environment(\.tom, .escuro)
            .activityBackgroundTint(Cor.flutua)
            .activitySystemActionForegroundColor(Cor.papelClaro)
            .widgetURL(URL(string: "anota://cronometro"))
        } dynamicIsland: { c in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) { Text(c.attributes.titulo).font(Fonte.sans(15, .medium)).lineLimit(2).padding(.leading, 6) }
                DynamicIslandExpandedRegion(.trailing) { tempo(c.state, c.isStale).font(Fonte.sans(30, .light)).monospacedDigit().foregroundStyle(Tom.escuro.alerta).frame(width: 92, alignment: .trailing) }
                DynamicIslandExpandedRegion(.bottom) { barra(c.state, c.isStale).padding(.horizontal, 6) }
            } compactLeading: {
                Image(systemName: "play").foregroundStyle(Tom.escuro.alerta)
            } compactTrailing: {
                tempo(c.state, c.isStale).font(Fonte.mono(13, .medium)).monospacedDigit().foregroundStyle(Tom.escuro.alerta).frame(width: 46)
            } minimal: {
                Image(systemName: "play").foregroundStyle(Tom.escuro.alerta)
            }
            .widgetURL(URL(string: "anota://cronometro"))
        }
    }

    private func situacao(_ s: CronometroAtributos.ContentState, _ acabou: Bool) -> String { s.pausadoCom != nil ? "em pausa" : acabou ? "o tempo acabou" : "só isto, até acabar" }

    @ViewBuilder private func tempo(_ s: CronometroAtributos.ContentState, _ acabou: Bool) -> some View {
        if let resta = s.pausadoCom { Text(minutosESegundos(resta)) } else if acabou { Text("00:00") } else { Text(timerInterval: s.inicio...s.fim, countsDown: true).multilineTextAlignment(.trailing) }
    }

    @ViewBuilder private func barra(_ s: CronometroAtributos.ContentState, _ acabou: Bool) -> some View {
        if let resta = s.pausadoCom {
            ProgressView(value: min(1, 1 - Double(resta) / max(1, s.fim.timeIntervalSince(s.inicio)))).tint(Tom.escuro.alerta)
        } else if acabou {
            ProgressView(value: 1).tint(Tom.escuro.alerta)
        } else {
            ProgressView(timerInterval: s.inicio...s.fim, countsDown: false) { EmptyView() } currentValueLabel: { EmptyView() }.tint(Tom.escuro.alerta)
        }
    }
}
