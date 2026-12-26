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
                        Mono(c.state.situacao(c.isStale), 11)
                        Text(c.attributes.titulo).font(Fonte.sans(17, .medium)).foregroundStyle(Cor.papelClaro).lineLimit(2)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    tempo(c.state, c.isStale).font(Fonte.sans(54, .ultraLight)).monospacedDigit().tracking(-3).foregroundStyle(cor(c.state, c.isStale)).lineLimit(1).minimumScaleFactor(0.6).frame(width: 148, height: 46, alignment: .trailing)
                }
                barra(c.state, c.isStale)
            }
            .padding(16)
            .environment(\.tom, .escuro)
            .activityBackgroundTint(Cor.flutua)
            .activitySystemActionForegroundColor(Cor.papelClaro)
            .widgetURL(URL(string: c.state.rodada == nil ? "anota://cronometro" : "anota://pomodoro"))
        } dynamicIsland: { c in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) { Text(c.attributes.titulo).font(Fonte.sans(15, .medium)).lineLimit(2).padding(.leading, 6) }
                DynamicIslandExpandedRegion(.trailing) { tempo(c.state, c.isStale).font(Fonte.sans(30, .light)).monospacedDigit().foregroundStyle(cor(c.state, c.isStale)).frame(width: 92, alignment: .trailing) }
                DynamicIslandExpandedRegion(.bottom) { barra(c.state, c.isStale).padding(.horizontal, 6) }
            } compactLeading: {
                Image(systemName: c.state.rodada == nil ? "play" : "timer").foregroundStyle(cor(c.state, c.isStale))
            } compactTrailing: {
                tempo(c.state, c.isStale).font(Fonte.mono(13, .medium)).monospacedDigit().foregroundStyle(cor(c.state, c.isStale)).frame(width: 46)
            } minimal: {
                Image(systemName: c.state.rodada == nil ? "play" : "timer").foregroundStyle(cor(c.state, c.isStale))
            }
            .widgetURL(URL(string: c.state.rodada == nil ? "anota://cronometro" : "anota://pomodoro"))
        }
    }

    private func cor(_ s: CronometroAtributos.ContentState, _ venceu: Bool) -> Color { s.naPausa(venceu) ? Cor.papelClaro : Tom.escuro.alerta }

    @ViewBuilder private func tempo(_ s: CronometroAtributos.ContentState, _ venceu: Bool) -> some View {
        if let resta = s.pausadoCom { Text(minutosESegundos(resta)) } else if s.acabou(venceu) { Text("00:00") } else { Text(timerInterval: s.trecho(venceu), countsDown: true).multilineTextAlignment(.trailing) }
    }

    @ViewBuilder private func barra(_ s: CronometroAtributos.ContentState, _ venceu: Bool) -> some View {
        if let resta = s.pausadoCom {
            ProgressView(value: max(0, min(1, 1 - Double(resta) / max(1, s.fim.timeIntervalSince(s.inicio))))).tint(cor(s, venceu))
        } else if s.acabou(venceu) {
            ProgressView(value: 1).tint(cor(s, venceu))
        } else {
            ProgressView(timerInterval: s.trecho(venceu), countsDown: false) { EmptyView() } currentValueLabel: { EmptyView() }.tint(cor(s, venceu))
        }
    }
}
