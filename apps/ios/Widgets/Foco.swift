import AnotaKit
import AppIntents
import SwiftUI
import WidgetKit

struct EntradaFoco: TimelineEntry {
    let date: Date
    let p: Pomodoro

    var ms: Int64 { Int64(date.timeIntervalSince1970 * 1000) }
    var trecho: ClosedRange<Date> {
        let fim = Date(timeIntervalSince1970: Double(p.fim ?? ms) / 1000)
        return fim.addingTimeInterval(-Double(p.duracao) / 1000)...fim
    }
}

struct ProvedorFoco: TimelineProvider {
    func placeholder(in context: Context) -> EntradaFoco { EntradaFoco(date: .now, p: Pomodoro(dia: "")) }
    func getSnapshot(in context: Context, completion: @escaping (EntradaFoco) -> Void) { completion(Self.entradas().first!) }
    func getTimeline(in context: Context, completion: @escaping (Timeline<EntradaFoco>) -> Void) { completion(Timeline(entries: Self.entradas(), policy: .never)) }

    static func entradas(_ guardado: Pomodoro? = nil, agora: Int64 = agoraMs()) -> [EntradaFoco] {
        let hoje = { (ms: Int64) in DiaLocal.de(ms, offsetMin: offsetLocal()) }
        var p = (guardado ?? .ler(Compartilhado.preferencias.data(forKey: Pomodoro.chave), hoje: hoje(agora))).avancar(agora, hoje: hoje(agora))
        var r = [EntradaFoco(date: Date(timeIntervalSince1970: Double(agora) / 1000), p: p)]
        while let fim = p.fim {
            p = p.avancar(fim, hoje: hoje(fim))
            r.append(EntradaFoco(date: Date(timeIntervalSince1970: Double(fim) / 1000), p: p))
        }
        return r
    }
}

struct FocoVista: View {
    @Environment(\.widgetFamily) private var familiaDoSistema
    let e: EntradaFoco
    var familiaFixa: WidgetFamily? = nil
    private var familia: WidgetFamily { familiaFixa ?? familiaDoSistema }

    var body: some View {
        let p = e.p
        Group {
            if familia == .accessoryCircular { redondo(p).containerBackground(.clear, for: .widget) } else { quadrado(p).containerBackground(Cor.papel, for: .widget) }
        }
        .widgetURL(URL(string: "anota://pomodoro"))
    }

    @ViewBuilder private func redondo(_ p: Pomodoro) -> some View {
        if p.correndo {
            ProgressView(timerInterval: e.trecho, countsDown: true) { EmptyView() } currentValueLabel: { Image(systemName: p.fase == .foco ? "hourglass" : "cup.and.saucer") }.progressViewStyle(.circular).widgetAccentable()
        } else {
            TomateMini(focos: p.focosDoCiclo)
        }
    }

    private func quadrado(_ p: Pomodoro) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            Mono("\(p.fase.rawValue) · \(p.rodada) de \(Pomodoro.rodadas)", 11).lineLimit(1).contentTransition(.numericText())
            HStack(spacing: 8) {
                GeometryReader { g in
                    ZStack {
                        if let areia = p.areia(e.ms) {
                            AmpulhetaViva(trecho: e.trecho, parada: p.correndo ? nil : areia, tamanho: g.size, tinta: .clara).transition(.scale(scale: 0.3).combined(with: .opacity))
                        } else {
                            TomateMini(focos: p.focosDoCiclo, giro: 0.35 + Double(p.feitos)).transition(.scale(scale: 0.3).combined(with: .opacity))
                        }
                    }
                    .frame(width: g.size.width, height: g.size.height)
                }
                .frame(width: 66)
                tempo(p).font(Fonte.sans(30, .light)).monospacedDigit().tracking(-1.6).foregroundStyle(p.correndo && p.fase == .foco ? Cor.sinalTexto : Cor.tinta).lineLimit(1).minimumScaleFactor(0.6)
            }
            .frame(maxHeight: .infinity).padding(.vertical, 4)
            Button(intent: MudarTempo(.focar)) {
                HStack(spacing: 7) {
                    Image(systemName: p.correndo && p.fase == .foco ? "pause.fill" : "play.fill").font(.system(size: 10)).contentTransition(.symbolEffect(.replace))
                    Text(p.fase == .pausa ? "voltar" : p.correndo ? "pausar" : p.inteiro ? "começar" : "continuar").font(Fonte.sans(13, .medium)).lineLimit(1)
                }
                .frame(maxWidth: .infinity).modifier(Pilula(fundo: Cor.tinta, letra: Cor.papel))
            }
            .buttonStyle(.plain).accessibilityIdentifier("widget-foco")
        }
    }

    @ViewBuilder private func tempo(_ p: Pomodoro) -> some View {
        if p.correndo { Text(timerInterval: e.trecho, countsDown: true, showsHours: false) } else { Text(minutosVivos(p.segundos(e.ms))) }
    }
}

struct FocoWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "foco", provider: ProvedorFoco()) { FocoVista(e: $0) }
            .configurationDisplayName("Pomodoro")
            .description("Comece um foco sem abrir o app. A areia desce com o tempo.")
            .supportedFamilies([.systemSmall, .accessoryCircular])
    }
}
