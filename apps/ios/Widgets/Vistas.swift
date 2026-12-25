import AnotaKit
import AppIntents
import SwiftUI
import WidgetKit

struct Entrada: TimelineEntry {
    let date: Date
    let resumo: Resumo
    let paleta: Paleta
}

struct Provedor: TimelineProvider {
    func placeholder(in context: Context) -> Entrada { Entrada(date: .now, resumo: Provedor.exemplo, paleta: .padrao) }

    func getSnapshot(in context: Context, completion: @escaping (Entrada) -> Void) {
        completion(context.isPreview ? placeholder(in: context) : ler(.now))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<Entrada>) -> Void) {
        let agora = Date.now
        let ms = Int64(agora.timeIntervalSince1970 * 1000)
        let meiaNoite = Date(timeIntervalSince1970: Double(fimDoDiaLocal(ms, offsetLocal()) + 1) / 1000)
        let entrada = ler(agora)
        let proximaHora = entrada.resumo.abertas.compactMap { $0.dueAt.flatMap(doIso) }.filter { $0 > ms }.min()
            .map { Date(timeIntervalSince1970: Double($0) / 1000) }
        let depois = [meiaNoite, proximaHora, agora.addingTimeInterval(30 * 60)].compactMap { $0 }.min()!
        completion(Timeline(entries: [entrada], policy: .after(depois)))
    }

    private func ler(_ data: Date) -> Entrada {
        let ms = Int64(data.timeIntervalSince1970 * 1000), off = offsetLocal()
        let resumo = (try? Compartilhado.banco().escritor.read { try Vistas.resumo($0, agora: ms, offset: off) }) ?? Resumo()
        let paleta = Paleta.com(id: Compartilhado.preferencias.string(forKey: "anota.paleta") ?? Paleta.padrao.id)
        return Entrada(date: data, resumo: resumo, paleta: paleta)
    }

    static var exemplo: Resumo {
        var r = Resumo()
        let agora = agoraMs()
        r.abertas = ["Fechar proposta", "Treino de força", "Lição 4 do curso"].enumerated().map { i, titulo in
            Tarefa(id: "exemplo-\(i)", title: titulo, notes: "", areaId: nil, projectId: nil, inbox: false, pinned: false,
                   dueAt: paraIso(inicioDoDiaLocal(agora, offsetLocal()) + Int64(14 + i * 3) * 3_600_000), recurrence: nil,
                   seriesId: nil, seriesIdx: nil, status: "open", completedAt: nil, createdAt: paraIso(agora), updatedAt: paraIso(agora), deletedAt: nil)
        }
        r.feitas = 2
        r.total = 5
        r.inbox = 4
        return r
    }
}

struct SegmentosWidget: View {
    let feitas: Int
    let total: Int
    let p: Paleta

    var body: some View {
        HStack(spacing: 3) {
            ForEach(0..<max(total, 1), id: \.self) { i in
                Rectangle().fill(i < feitas ? p.acento : p.linha2).frame(height: 3)
            }
        }
    }
}

struct RotuloWidget: View {
    let texto: String
    var direita: String? = nil
    let p: Paleta

    var body: some View {
        HStack(spacing: 5) {
            Rectangle().fill(p.acento).frame(width: 6, height: 6)
            Text(texto)
            Spacer(minLength: 0)
            if let direita { Text(direita).foregroundStyle(p.texto) }
        }
        .rotulo(p, tamanho: 9)
    }
}

func dois(_ n: Int) -> String { String(format: "%02d", n) }

struct LinhaWidget: View {
    let t: Tarefa
    let p: Paleta

    var body: some View {
        let atrasada = (t.dueAt.flatMap(doIso) ?? .max) < inicioDoDiaLocal(agoraMs(), offsetLocal())
        HStack(spacing: 8) {
            Button(intent: ConcluirTarefa(id: t.id)) {
                Rectangle().strokeBorder(p.linha2, lineWidth: 1.5).frame(width: 16, height: 16)
            }
            .buttonStyle(.plain)
            .accessibilityLabel("Concluir \(t.title)")
            Text(t.title).font(Fonte.mono(12)).foregroundStyle(p.texto).lineLimit(1)
            Spacer(minLength: 4)
            Text(horaLocal(t.dueAt) ?? (atrasada ? "atrasada" : ""))
                .font(Fonte.mono(10, .medium)).foregroundStyle(atrasada ? p.perigo : p.dim)
        }
    }
}

struct HojeVista: View {
    @Environment(\.widgetFamily) private var familiaDoSistema
    let e: Entrada
    var familiaFixa: WidgetFamily? = nil
    private var familia: WidgetFamily { familiaFixa ?? familiaDoSistema }

    var body: some View {
        let p = e.paleta, r = e.resumo
        Group {
            switch familia {
            case .systemMedium: medio(p, r)
            case .systemLarge: grande(p, r)
            default: pequeno(p, r)
            }
        }
        .containerBackground(p.fundo, for: .widget)
        .widgetURL(URL(string: "anota://hoje"))
    }

    private func pequeno(_ p: Paleta, _ r: Resumo) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            RotuloWidget(texto: "hoje", direita: "\(r.feitas)/\(r.total)", p: p)
            Text(dois(r.abertas.count)).font(Fonte.display(52)).foregroundStyle(p.texto).contentTransition(.numericText())
            SegmentosWidget(feitas: r.feitas, total: r.total, p: p)
            Spacer(minLength: 0)
            if let prox = r.abertas.first {
                Text(quando(prox)).rotulo(p, cor: p.acento, tamanho: 8)
                Text(prox.title).font(Fonte.mono(11)).foregroundStyle(p.texto).lineLimit(2)
            } else {
                Text("tudo feito.").font(Fonte.mono(11)).foregroundStyle(p.dim)
            }
        }
    }

    private func medio(_ p: Paleta, _ r: Resumo) -> some View {
        HStack(alignment: .top, spacing: 14) {
            VStack(alignment: .leading, spacing: 6) {
                RotuloWidget(texto: "hoje", p: p)
                Text(dois(r.abertas.count)).font(Fonte.display(52)).foregroundStyle(p.texto).contentTransition(.numericText())
                SegmentosWidget(feitas: r.feitas, total: r.total, p: p)
                Spacer(minLength: 0)
            }
            .frame(width: 84)
            VStack(alignment: .leading, spacing: 9) {
                if r.abertas.isEmpty { Text("tudo feito.").rotulo(p) }
                ForEach(r.abertas.prefix(4)) { LinhaWidget(t: $0, p: p) }
                Spacer(minLength: 0)
            }
        }
    }

    private func grande(_ p: Paleta, _ r: Resumo) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            RotuloWidget(texto: "anota · hoje", direita: "\(r.feitas)/\(r.total)", p: p)
            HStack(alignment: .firstTextBaseline) {
                HStack(spacing: 4) {
                    Text("hoje").font(Fonte.display(40)).foregroundStyle(p.texto)
                    Rectangle().fill(p.acento).frame(width: 14, height: 30)
                }
                Spacer()
                Text(e.date, style: .time).font(Fonte.display(22)).foregroundStyle(p.texto)
            }
            SegmentosWidget(feitas: r.feitas, total: r.total, p: p)
            VStack(alignment: .leading, spacing: 11) {
                if r.abertas.isEmpty { Text("tudo feito.").rotulo(p) }
                ForEach(r.abertas.prefix(7)) { LinhaWidget(t: $0, p: p) }
            }
            .padding(.top, 4)
            Spacer(minLength: 0)
            HStack {
                Text("inbox · \(dois(r.inbox))")
                Spacer()
                Text("toque para abrir")
            }
            .rotulo(p, cor: p.apagado, tamanho: 8)
        }
    }
}

struct HojeWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "hoje", provider: Provedor()) { HojeVista(e: $0) }
            .configurationDisplayName("Hoje")
            .description("O que falta hoje. Toque na caixa para concluir.")
            .supportedFamilies([.systemSmall, .systemMedium, .systemLarge])
    }
}

struct BloqueioVista: View {
    @Environment(\.widgetFamily) private var familiaDoSistema
    let e: Entrada
    var familiaFixa: WidgetFamily? = nil
    private var familia: WidgetFamily { familiaFixa ?? familiaDoSistema }

    var body: some View {
        let r = e.resumo, prox = r.abertas.first
        Group {
            switch familia {
            case .accessoryCircular:
                Gauge(value: Double(r.feitas), in: 0...Double(max(r.total, 1))) {
                    Text("hoje")
                } currentValueLabel: {
                    Text("\(r.feitas)/\(r.total)").font(Fonte.mono(12, .bold))
                }
                .gaugeStyle(.accessoryCircularCapacity)
            case .accessoryInline:
                Text("\(dois(r.abertas.count)) abertas\(horaLocal(prox?.dueAt).map { " · \($0)" } ?? "")")
            default:
                VStack(alignment: .leading, spacing: 2) {
                    Text(prox.map { "próxima · \(quando($0))" } ?? "hoje").font(Fonte.mono(10, .medium)).textCase(.uppercase).widgetAccentable()
                    Text(prox?.title ?? "tudo feito.").font(Fonte.mono(13)).lineLimit(2)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
        }
        .containerBackground(.clear, for: .widget)
        .widgetURL(URL(string: "anota://hoje"))
    }
}

struct BloqueioWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "bloqueio", provider: Provedor()) { BloqueioVista(e: $0) }
            .configurationDisplayName("Próxima tarefa")
            .description("Progresso de hoje e a próxima tarefa na tela bloqueada.")
            .supportedFamilies([.accessoryCircular, .accessoryRectangular, .accessoryInline])
    }
}

struct InboxVista: View {
    let e: Entrada

    var body: some View {
        VStack(spacing: 0) {
            Text(dois(e.resumo.inbox)).font(Fonte.mono(18, .bold))
            Text("inbox").font(Fonte.mono(9, .medium)).textCase(.uppercase)
        }
        .containerBackground(.clear, for: .widget)
        .widgetURL(URL(string: "anota://inbox"))
    }
}

struct InboxWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "inbox", provider: Provedor()) { InboxVista(e: $0) }
            .configurationDisplayName("Inbox")
            .description("Quantas capturas esperam triagem.")
            .supportedFamilies([.accessoryCircular])
    }
}

struct HabitosVista: View {
    @Environment(\.widgetFamily) private var familiaDoSistema
    let e: Entrada
    var familiaFixa: WidgetFamily? = nil
    private var familia: WidgetFamily { familiaFixa ?? familiaDoSistema }

    var body: some View {
        let p = e.paleta, hs = e.resumo.habitos, feitas = hs.filter(\.feito).count
        Group {
            switch familia {
            case .systemMedium: medio(p, hs, feitas)
            default: pequeno(p, hs, feitas)
            }
        }
        .containerBackground(p.fundo, for: .widget)
        .widgetURL(URL(string: "anota://habitos"))
    }

    private func pequeno(_ p: Paleta, _ hs: [HabitoDoDia], _ feitas: Int) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            RotuloWidget(texto: "hábitos", direita: "\(feitas)/\(hs.count)", p: p)
            if hs.isEmpty { Spacer(minLength: 0); vazio(p); Spacer(minLength: 0) }
            ForEach(hs.prefix(3)) { LinhaHabitoWidget(h: $0, p: p) }
            Spacer(minLength: 0)
        }
    }

    private func medio(_ p: Paleta, _ hs: [HabitoDoDia], _ feitas: Int) -> some View {
        VStack(alignment: .leading, spacing: 9) {
            RotuloWidget(texto: "anota · hábitos", direita: "\(feitas)/\(hs.count)", p: p)
            SegmentosWidget(feitas: feitas, total: hs.count, p: p)
            if hs.isEmpty { vazio(p) }
            ForEach(hs.prefix(6)) { LinhaHabitoWidget(h: $0, p: p) }
            Spacer(minLength: 0)
        }
    }

    private func vazio(_ p: Paleta) -> some View {
        Text("nenhum hábito hoje.").font(Fonte.mono(11)).foregroundStyle(p.dim)
    }
}

struct LinhaHabitoWidget: View {
    let h: HabitoDoDia
    let p: Paleta
    private var dia: String { DiaLocal.de(agoraMs(), offsetMin: offsetLocal()) }

    var body: some View {
        HStack(spacing: 8) {
            Button(intent: AlternarHabito(id: h.id, dia: dia)) {
                ZStack {
                    Rectangle().fill(h.feito ? p.ok : .clear).frame(width: 16, height: 16)
                        .overlay(Rectangle().stroke(h.feito ? p.ok : p.linha2, lineWidth: 1.5))
                    Image(systemName: "checkmark").font(.system(size: 9, weight: .heavy)).foregroundStyle(p.fundo).opacity(h.feito ? 1 : 0)
                }
                .frame(width: 24, height: 24)
            }
            .buttonStyle(.plain)
            .accessibilityLabel("\(h.feito ? "Desmarcar" : "Marcar") \(h.habito.title)")
            .accessibilityIdentifier("widget-habito-caixa-\(h.id)")
            Text(h.habito.title).font(Fonte.mono(12)).foregroundStyle(h.feito ? p.dim : p.texto).lineLimit(1)
            Spacer(minLength: 4)
            if h.serie > 0 {
                Text("↑ \(h.serie)").font(Fonte.mono(10, .medium)).foregroundStyle(p.acento).monospacedDigit()
            }
        }
    }
}

struct HabitosWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "habitos", provider: Provedor()) { HabitosVista(e: $0) }
            .configurationDisplayName("Hábitos")
            .description("Os hábitos de hoje. Toque na caixa para marcar.")
            .supportedFamilies([.systemSmall, .systemMedium])
    }
}

private let urlLancar = URL(string: "anota://lancar")!

struct GastoVista: View {
    @Environment(\.widgetFamily) private var familiaDoSistema
    let e: Entrada
    var familiaFixa: WidgetFamily? = nil
    private var familia: WidgetFamily { familiaFixa ?? familiaDoSistema }

    var body: some View {
        let p = e.paleta, r = e.resumo
        Group {
            switch familia {
            case .accessoryCircular:
                VStack(spacing: 0) {
                    Text("+").font(Fonte.sans(26, .light))
                    Text("gasto").font(Fonte.mono(9, .medium)).textCase(.uppercase)
                }
                .containerBackground(.clear, for: .widget)
            case .systemMedium:
                HStack(alignment: .top, spacing: 14) {
                    numeros(p, r)
                    VStack(spacing: 6) {
                        ForEach(r.categorias.prefix(3)) { c in
                            Link(destination: destino(c)) { botao(c.name, p, cheio: false) }
                        }
                        Link(destination: urlLancar) { botao("lançar", p, cheio: true) }
                    }
                    .frame(width: 138)
                }
                .containerBackground(p.fundo, for: .widget)
            default:
                VStack(alignment: .leading, spacing: 8) {
                    numeros(p, r)
                    botao("lançar", p, cheio: true)
                }
                .containerBackground(p.fundo, for: .widget)
            }
        }
        .widgetURL(urlLancar)
    }

    private func numeros(_ p: Paleta, _ r: Resumo) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            RotuloWidget(texto: "gasto no mês", p: p)
            Text(reais(r.gastoCents)).font(Fonte.display(30)).tracking(-1.2).foregroundStyle(p.texto).monospacedDigit().lineLimit(1).minimumScaleFactor(0.5)
            if let pct = r.metasPct { Text("\(pct)% das metas").rotulo(p, cor: pct >= 100 ? p.acento : p.dim, tamanho: 9) }
            Spacer(minLength: 0)
        }
        .privacySensitive()
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private func destino(_ c: Categoria) -> URL { urlLancar.appending(queryItems: [URLQueryItem(name: "categoria", value: c.id)]) }

    private func botao(_ texto: String, _ p: Paleta, cheio: Bool) -> some View {
        HStack {
            Text(texto.lowercased()).lineLimit(1)
            Spacer(minLength: 4)
            Text("+")
        }
        .font(Fonte.mono(11, .medium)).foregroundStyle(cheio ? p.noAcento : p.texto)
        .padding(.horizontal, 10).frame(maxWidth: .infinity, minHeight: 27)
        .background(cheio ? p.acento : p.chip, in: RoundedRectangle(cornerRadius: 8, style: .continuous))
    }
}

struct GastoWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "gasto", provider: Provedor()) { GastoVista(e: $0) }
            .configurationDisplayName("Lançar gasto")
            .description("O gasto do mês e um toque para lançar, já na categoria.")
            .supportedFamilies([.systemSmall, .systemMedium, .accessoryCircular])
    }
}
