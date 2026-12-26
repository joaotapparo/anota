import ActivityKit
import AnotaKit
import AppIntents
import SwiftUI
import WidgetKit

struct CronometroVivo: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: CronometroAtributos.self) { c in
            TempoBloqueado(titulo: c.attributes.titulo, s: c.state, venceu: c.isStale)
                .activityBackgroundTint(Cor.flutua).activitySystemActionForegroundColor(Cor.papelClaro)
                .widgetURL(c.state.destino)
        } dynamicIsland: { c in
            let s = c.state, venceu = c.isStale
            return DynamicIsland {
                DynamicIslandExpandedRegion(.leading) { PecaDoTempo(s: s, venceu: venceu, tamanho: CGSize(width: 62, height: 84), fundo: .black).padding(.leading, 4) }
                DynamicIslandExpandedRegion(.trailing) { BotoesDoTempo(s: s, venceu: venceu, lado: 40).padding(.trailing, 4) }
                DynamicIslandExpandedRegion(.center) {
                    VStack(alignment: .leading, spacing: 0) {
                        Mono(s.situacao(venceu), 11, cor: Tom.escuro.apoio).lineLimit(1)
                        TempoVivo(s: s, venceu: venceu).font(Fonte.sans(44, .ultraLight)).tracking(-2.4)
                        Text(c.attributes.titulo).font(Fonte.sans(13, .medium)).foregroundStyle(Cor.papelClaro).lineLimit(1)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
            } compactLeading: {
                PecaDoTempo(s: s, venceu: venceu, tamanho: CGSize(width: 20, height: 24), fundo: .black)
            } compactTrailing: {
                TempoVivo(s: s, venceu: venceu).font(Fonte.mono(13, .medium)).frame(width: 44)
            } minimal: {
                PecaDoTempo(s: s, venceu: venceu, tamanho: CGSize(width: 20, height: 24), fundo: .black)
            }
            .widgetURL(s.destino).keylineTint(s.cor(venceu))
        }
    }
}

extension CronometroAtributos.ContentState {
    var destino: URL? { URL(string: rodada == nil ? "anota://cronometro" : "anota://pomodoro") }
    func cor(_ venceu: Bool) -> Color { naPausa(venceu) ? Cor.papelClaro : Tom.escuro.alerta }
    func areia(_ venceu: Bool) -> Double? { acabou(venceu) ? 0 : pausadoCom.map { max(0, min(1, Double($0) / max(1, fim.timeIntervalSince(inicio)))) } }
}

private struct PecaDoTempo: View {
    let s: CronometroAtributos.ContentState
    let venceu: Bool
    let tamanho: CGSize
    let fundo: Color

    var body: some View {
        let tinta = TintaDaPeca(cheio: Cor.papelClaro, fundo: fundo)
        ZStack {
            if s.naPausa(venceu) {
                TomateMini(focos: s.rodada ?? 0, tinta: tinta).transition(.scale(scale: 0.3).combined(with: .opacity))
            } else {
                AmpulhetaViva(trecho: s.trecho(venceu), parada: s.areia(venceu), tamanho: tamanho, tinta: tinta).transition(.scale(scale: 0.3).combined(with: .opacity))
            }
        }
        .frame(width: tamanho.width, height: tamanho.height)
    }
}

private struct TempoVivo: View {
    let s: CronometroAtributos.ContentState
    let venceu: Bool

    var body: some View {
        Group {
            if let resta = s.pausadoCom { Text(minutosVivos(resta)) } else if s.acabou(venceu) { Text("0:00") } else { Text(timerInterval: s.trecho(venceu), countsDown: true, showsHours: s.trecho(venceu).upperBound.timeIntervalSince(s.trecho(venceu).lowerBound) > 3600) }
        }
        .monospacedDigit().contentTransition(.numericText()).foregroundStyle(s.cor(venceu)).lineLimit(1).minimumScaleFactor(0.6)
    }
}

private struct BotoesDoTempo: View {
    let s: CronometroAtributos.ContentState
    let venceu: Bool
    let lado: Double

    var body: some View {
        let anda = s.pausadoCom == nil && !s.naPausa(venceu) && !s.acabou(venceu)
        VStack(spacing: 8) {
            if s.rodada != nil || !s.acabou(venceu) {
                botao(s.rodada == nil ? .pausar : .focar, anda ? "Pausar" : "Continuar", cheio: true) { Image(systemName: anda ? "pause.fill" : "play.fill").contentTransition(.symbolEffect(.replace)) }
            }
            if s.rodada == nil {
                botao(.mais, "Mais 5 minutos", cheio: false) { Text("+5").font(Fonte.mono(13, .medium)) }
            } else {
                botao(.parar, "Parar", cheio: false) { Image(systemName: "stop.fill") }
            }
        }
    }

    private func botao<C: View>(_ acao: AcaoDoTempo, _ nome: String, cheio: Bool, @ViewBuilder _ c: () -> C) -> some View {
        Button(intent: MudarTempo(acao)) {
            c().font(.system(size: 13)).foregroundStyle(cheio ? Color.hex(0x161616) : Cor.papelClaro).frame(width: lado, height: lado)
                .background(cheio ? Cor.papelClaro : .clear, in: Circle()).overlay(Circle().strokeBorder(cheio ? .clear : Tom.escuro.borda, lineWidth: 1.5))
        }
        .buttonStyle(.plain).accessibilityLabel(nome)
    }
}

private struct TempoBloqueado: View {
    let titulo: String
    let s: CronometroAtributos.ContentState
    let venceu: Bool

    var body: some View {
        HStack(spacing: 16) {
            PecaDoTempo(s: s, venceu: venceu, tamanho: CGSize(width: 88, height: 112), fundo: Cor.flutua)
            VStack(alignment: .leading, spacing: 4) {
                Mono(s.situacao(venceu), 11, cor: Tom.escuro.apoio).lineLimit(1)
                TempoVivo(s: s, venceu: venceu).font(Fonte.sans(60, .ultraLight)).tracking(-3.4).fixedSize(horizontal: false, vertical: true).frame(height: 50)
                Text(titulo).font(Fonte.sans(15, .medium)).foregroundStyle(Cor.papelClaro).lineLimit(1)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            BotoesDoTempo(s: s, venceu: venceu, lado: 46)
        }
        .padding(16).environment(\.tom, .escuro)
    }
}
