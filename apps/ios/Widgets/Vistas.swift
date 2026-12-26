import AnotaKit
import AppIntents
import SwiftUI
import WidgetKit

struct Entrada: TimelineEntry {
    let date: Date
    let resumo: Resumo
}

struct Provedor: TimelineProvider {
    func placeholder(in context: Context) -> Entrada { Entrada(date: .now, resumo: Provedor.exemplo) }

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
        return Entrada(date: data, resumo: resumo)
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
        r.semArea = 4
        return r
    }
}

func dois(_ n: Int) -> String { String(format: "%02d", n) }

private struct NumeroWidget: View {
    @Environment(\.tom) private var tom
    let texto: String

    var body: some View {
        Text(justo: texto, -3).font(Fonte.sans(62, .ultraLight)).monospacedDigit().foregroundStyle(tom.texto).lineLimit(1).minimumScaleFactor(0.5)
            .frame(height: 50).padding(.leading, -3).contentTransition(.numericText())
    }
}

private struct CaixaWidget: View {
    let feita: Bool

    var body: some View {
        Circle().fill(feita ? Cor.tinta : .clear).strokeBorder(Cor.tinta, lineWidth: 1.5).frame(width: 16, height: 16)
            .overlay { if feita { Image(systemName: "checkmark").font(.system(size: 8, weight: .bold)).foregroundStyle(Cor.papel) } }
            .frame(width: 26, height: 27, alignment: .leading).contentShape(Rectangle())
    }
}

struct LinhaWidget: View {
    let t: Tarefa

    var body: some View {
        let atrasada = (t.dueAt.flatMap(doIso) ?? .max) < inicioDoDiaLocal(agoraMs(), offsetLocal())
        HStack(spacing: 0) {
            Button(intent: ConcluirTarefa(id: t.id)) { CaixaWidget(feita: false) }.buttonStyle(.plain).accessibilityLabel("Concluir \(t.title)")
            Text(t.title).font(Fonte.sans(13)).foregroundStyle(Cor.tinta).lineLimit(1)
            Spacer(minLength: 6)
            Mono(atrasada ? quando(t) : horaLocal(t.dueAt) ?? "", 11, cor: atrasada ? Cor.sinalTexto : Cor.apoio).lineLimit(1).fixedSize()
        }
        .frame(height: 27)
    }
}

struct HojeVista: View {
    @Environment(\.widgetFamily) private var familiaDoSistema
    let e: Entrada
    var familiaFixa: WidgetFamily? = nil
    private var familia: WidgetFamily { familiaFixa ?? familiaDoSistema }

    var body: some View {
        let r = e.resumo
        Group {
            switch familia {
            case .systemMedium:
                HStack(alignment: .top, spacing: 14) {
                    numero(r).frame(width: 104)
                    lista(r, 4)
                }
            case .systemLarge:
                VStack(alignment: .leading, spacing: 10) {
                    numero(r).frame(height: 118)
                    lista(r, 7)
                    Spacer(minLength: 0)
                    Mono("sem área · \(r.semArea == 1 ? "1 tarefa" : "\(r.semArea) tarefas")", 11)
                }
            default: numero(r)
            }
        }
        .containerBackground(Cor.papel, for: .widget)
        .widgetURL(URL(string: "anota://hoje"))
    }

    private func numero(_ r: Resumo) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            Mono("hoje", 11)
            NumeroWidget(texto: dois(r.abertas.count)).padding(.top, 8)
            Spacer(minLength: 0)
            Tracinhos(fracao: r.total == 0 ? 0 : Double(r.feitas) / Double(r.total), n: 12)
            Mono("\(r.feitas) de \(r.total) feitas", 11).lineLimit(1).padding(.top, 9)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private func lista(_ r: Resumo, _ n: Int) -> some View {
        VStack(alignment: .leading, spacing: 3) {
            if r.abertas.isEmpty { Text("tudo feito por hoje").font(Fonte.serifa(20)).foregroundStyle(Cor.tinta) }
            ForEach(r.abertas.prefix(n)) { LinhaWidget(t: $0) }
        }
        .frame(maxWidth: .infinity, maxHeight: familia == .systemMedium ? .infinity : nil, alignment: .leading)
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

private struct Bloquinho: View {
    let valor: String
    let nome: String

    var body: some View {
        VStack(spacing: 0) {
            Text(valor).font(Fonte.sans(21, .medium)).tracking(-0.8).lineLimit(1).minimumScaleFactor(0.6)
            Text(nome).font(Fonte.mono(11)).textCase(.uppercase)
        }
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
                ZStack {
                    if familiaFixa == nil { AccessoryWidgetBackground() }
                    Bloquinho(valor: "\(r.abertas.count)", nome: "hoje")
                }
            case .accessoryInline:
                Text("\(r.abertas.count) para hoje\(horaLocal(prox?.dueAt).map { " · \($0)" } ?? "")")
            default:
                VStack(alignment: .leading, spacing: 2) {
                    Text(prox.map { horaLocal($0.dueAt) ?? quando($0) } ?? "hoje").font(Fonte.mono(11)).textCase(.uppercase).widgetAccentable()
                    Text(prox?.title ?? "tudo feito").font(Fonte.sans(15, .medium)).lineLimit(2)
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
            .description("O que falta hoje e a próxima tarefa, na tela bloqueada.")
            .supportedFamilies([.accessoryCircular, .accessoryRectangular, .accessoryInline])
    }
}

struct InboxVista: View {
    let e: Entrada

    var body: some View {
        Bloquinho(valor: "\(e.resumo.semArea)", nome: "s/ área")
            .containerBackground(.clear, for: .widget)
            .widgetURL(URL(string: "anota://inbox"))
    }
}

struct InboxWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "inbox", provider: Provedor()) { InboxVista(e: $0) }
            .configurationDisplayName("Sem área")
            .description("Quantas tarefas ainda não têm área.")
            .supportedFamilies([.accessoryCircular])
    }
}

struct HabitosVista: View {
    @Environment(\.widgetFamily) private var familiaDoSistema
    let e: Entrada
    var familiaFixa: WidgetFamily? = nil
    private var familia: WidgetFamily { familiaFixa ?? familiaDoSistema }

    var body: some View {
        let hs = e.resumo.habitos, feitos = hs.filter(\.feito).count
        VStack(alignment: .leading, spacing: 0) {
            Mono("hábitos · \(feitos) de \(hs.count)", 11).lineLimit(1)
            Spacer(minLength: 0)
            if hs.isEmpty { Text("nenhum hábito hoje").font(Fonte.serifa(20)).foregroundStyle(Cor.tinta) }
            ForEach(hs.prefix(familia == .systemMedium ? 4 : 3)) { LinhaHabitoWidget(h: $0) }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .containerBackground(Cor.papel, for: .widget)
        .widgetURL(URL(string: "anota://habitos"))
    }
}

struct LinhaHabitoWidget: View {
    let h: HabitoDoDia
    private var dia: String { DiaLocal.de(agoraMs(), offsetMin: offsetLocal()) }

    var body: some View {
        HStack(spacing: 0) {
            Button(intent: AlternarHabito(id: h.id, dia: dia)) { CaixaWidget(feita: h.feito) }
                .buttonStyle(.plain).accessibilityLabel("\(h.feito ? "Desmarcar" : "Marcar") \(h.habito.title)").accessibilityIdentifier("widget-habito-caixa-\(h.id)")
            Text(h.habito.title).font(Fonte.sans(13)).foregroundStyle(h.feito ? Cor.apoio : Cor.tinta).strikethrough(h.feito).lineLimit(1)
            Spacer(minLength: 4)
            if h.serie > 0 { Mono("\(h.serie)", 11) }
        }
        .frame(height: 27)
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
        let r = e.resumo
        Group {
            switch familia {
            case .accessoryCircular:
                Bloquinho(valor: "+", nome: "gasto").containerBackground(.clear, for: .widget)
            case .systemMedium:
                HStack(alignment: .top, spacing: 16) {
                    numeros(r)
                    VStack(spacing: 0) {
                        ForEach(r.categorias.prefix(3)) { c in Link(destination: destino(c)) { botao(c.name) } }
                        Link(destination: urlLancar) { botao("lançar") }
                    }
                    .frame(width: 138)
                }
                .environment(\.tom, .escuro).containerBackground(Cor.flutua, for: .widget)
            default:
                numeros(r).environment(\.tom, .escuro).containerBackground(Cor.flutua, for: .widget)
            }
        }
        .widgetURL(urlLancar)
    }

    private func numeros(_ r: Resumo) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            Mono(Mes.nome(Mes.de(DiaLocal.de(agoraMs(), offsetMin: offsetLocal()))), 11, cor: Tom.escuro.apoio)
            NumeroWidget(texto: String(reais(r.gastoCents).dropLast(3))).padding(.top, 8).privacySensitive()
            Spacer(minLength: 0)
            Tracinhos(fracao: r.limiteCents == 0 ? 0 : Double(r.gastoCents) / Double(r.limiteCents), n: 14, cor: r.limiteCents > 0 && r.gastoCents * 10 >= r.limiteCents * 9 ? Tom.escuro.alerta : nil)
            Mono(r.limiteCents == 0 ? "lançar +" : "de \(reais(r.limiteCents).dropLast(3)) · lançar +", 11, cor: Tom.escuro.apoio).lineLimit(1).minimumScaleFactor(0.8).padding(.top, 9)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private func destino(_ c: Categoria) -> URL { urlLancar.appending(queryItems: [URLQueryItem(name: "categoria", value: c.id)]) }

    private func botao(_ texto: String) -> some View {
        HStack {
            Text(texto.lowercased()).font(Fonte.sans(13)).lineLimit(1)
            Spacer(minLength: 4)
            Text("+").font(Fonte.mono(15))
        }
        .foregroundStyle(Cor.papelClaro).frame(maxWidth: .infinity, minHeight: 31).contentShape(Rectangle())
        .overlay(alignment: .bottom) { Rectangle().fill(Tom.escuro.linha).frame(height: 1) }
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
