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
        let agora = Date.now, ms = Int64(agora.timeIntervalSince1970 * 1000)
        let meiaNoite = Date(timeIntervalSince1970: Double(fimDoDiaLocal(ms, offsetLocal()) + 1) / 1000), primeira = ler(agora)
        let passos = (0..<12).map { agora.addingTimeInterval(Double($0) * 600) }.filter { $0 < meiaNoite }
        var entradas = passos.map { Entrada(date: $0, resumo: primeira.resumo) }
        if entradas.count < 12 { entradas.append(ler(meiaNoite)) }
        completion(Timeline(entries: entradas, policy: .after(agora.addingTimeInterval(110 * 60))))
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
        r.agua = AguaDoDia(totalMl: 1250)
        r.habitos = [("ler 20 min", true, 12), ("treinar", false, 4), ("alongar", true, 3), ("estudar inglês", false, 8)].enumerated().map { i, h in
            HabitoDoDia(habito: Habito(id: "exemplo-h\(i)", title: h.0, notes: "", areaId: nil, frequency: "daily", archived: false, createdAt: paraIso(agora), updatedAt: paraIso(agora), deletedAt: nil), feito: h.1, serie: h.2, cabe: true)
        }
        r.gastoCents = 184_000
        r.limiteCents = 320_000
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

extension Entrada {
    var minuto: Int { let p = partesLocais(Int64(date.timeIntervalSince1970 * 1000), offsetLocal()); return p.hora * 60 + p.minuto }
    var fracaoDoDia: Double { Self.fracao(minuto) }
    var giro: Double { Double(minuto) * 0.05 }
    var proxima: Tarefa? { resumo.abertas.first { momento($0).map { $0 > date } == true } ?? resumo.abertas.first }
    var horas: [Double] {
        resumo.abertas.compactMap { t in
            guard horaLocal(t.dueAt) != nil, let ms = t.dueAt.flatMap(doIso) else { return nil }
            let p = partesLocais(ms, offsetLocal())
            return Self.fracao(p.hora * 60 + p.minuto)
        }
    }

    static func fracao(_ m: Int) -> Double { max(0, min(1, Double(m - 360) / 960)) }
    func momento(_ t: Tarefa) -> Date? { horaLocal(t.dueAt) == nil ? nil : t.dueAt.flatMap(doIso).map { Date(timeIntervalSince1970: Double($0) / 1000) } }
}

struct Falta: View {
    let e: Entrada
    let t: Tarefa
    var tamanho = 11.0
    var cor: Color?

    var body: some View {
        if let m = e.momento(t), m > e.date, m.timeIntervalSince(e.date) < 86400 {
            HStack(spacing: 4) {
                Text("em").font(Fonte.mono(tamanho)).foregroundStyle(cor ?? Cor.apoio)
                Text(.currentDate, format: .offset(to: m, allowedFields: [.hour, .minute], maxFieldCount: 2, sign: .never))
                    .font(Fonte.mono(tamanho)).foregroundStyle(cor ?? Cor.apoio).environment(\.locale, Locale(identifier: "pt_BR"))
            }
            .lineLimit(1).minimumScaleFactor(0.8)
        } else {
            Mono(quando(t), tamanho, cor: cor).lineLimit(1)
        }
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
                HStack(alignment: .top, spacing: 13) {
                    numero(r).frame(width: 76)
                    dna(34)
                    lista(r, 4)
                }
            case .systemLarge:
                HStack(alignment: .top, spacing: 20) {
                    dna(74)
                    VStack(alignment: .leading, spacing: 0) {
                        numero(r).frame(height: 112)
                        lista(r, 6).padding(.top, 16)
                        Spacer(minLength: 0)
                        Mono("sem área · \(r.semArea == 1 ? "1 tarefa" : "\(r.semArea) tarefas")", 11)
                    }
                }
            default:
                HStack(alignment: .top, spacing: 10) {
                    VStack(alignment: .leading, spacing: 0) {
                        Mono("hoje", 11)
                        NumeroWidget(texto: dois(r.abertas.count)).padding(.top, 8)
                        Spacer(minLength: 0)
                        if let t = e.proxima {
                            Text(t.title).font(Fonte.sans(13, .medium)).foregroundStyle(Cor.tinta).lineLimit(2).lineSpacing(-1).id(t.id).transition(.push(from: .bottom))
                            Falta(e: e, t: t).padding(.top, 3)
                        } else {
                            Text("tudo feito").font(Fonte.serifa(20)).foregroundStyle(Cor.tinta).transition(.push(from: .bottom))
                        }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    dna(34)
                }
            }
        }
        .containerBackground(Cor.papel, for: .widget)
        .widgetURL(URL(string: "anota://hoje"))
    }

    private func dna(_ largura: Double) -> some View {
        GeometryReader { g in DnaMini(ocupados: e.horas.map { $0...min(1, $0 + 0.05) }, agora: e.fracaoDoDia, giro: e.giro, tamanho: g.size) }.frame(width: largura).padding(.trailing, 4)
    }

    private func numero(_ r: Resumo) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            Mono("hoje", 11)
            NumeroWidget(texto: dois(r.abertas.count)).padding(.top, 8)
            Spacer(minLength: 0)
            Tracinhos(fracao: r.total == 0 ? 0 : Double(r.feitas) / Double(r.total), n: 12)
            Mono("\(r.feitas) de \(r.total) feitas", 11).lineLimit(1).minimumScaleFactor(0.7).contentTransition(.numericText()).padding(.top, 9)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private func lista(_ r: Resumo, _ n: Int) -> some View {
        VStack(alignment: .leading, spacing: 3) {
            if r.abertas.isEmpty { Text("tudo feito por hoje").font(Fonte.serifa(20)).foregroundStyle(Cor.tinta) }
            ForEach(r.abertas.prefix(n)) { LinhaWidget(t: $0).transition(.asymmetric(insertion: .push(from: .bottom), removal: .push(from: .leading))) }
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

struct AnelWidget<C: View>: View {
    let fracao: Double
    @ViewBuilder let centro: () -> C

    var body: some View {
        ZStack {
            Circle().stroke(style: StrokeStyle(lineWidth: 5, dash: [1.5, 3.2])).opacity(0.35)
            Circle().trim(from: 0, to: max(0, min(1, fracao))).stroke(style: StrokeStyle(lineWidth: 5, dash: [1.5, 3.2])).rotationEffect(.degrees(-90)).widgetAccentable()
                .animation(.spring(duration: 0.8), value: fracao)
            centro()
        }
        .padding(3)
    }
}

private struct FaixaDoDia: View {
    let e: Entrada

    var body: some View {
        let agora = Int((e.fracaoDoDia * 40).rounded()), marcas = Set(e.horas.map { Int(($0 * 40).rounded()) })
        HStack(alignment: .bottom, spacing: 0) {
            ForEach(0..<41, id: \.self) { i in
                Capsule().frame(width: i == agora ? 3 : 1.5, height: i == agora ? 13 : marcas.contains(i) ? 9 : 4).opacity(i == agora || marcas.contains(i) ? 1 : i < agora ? 0.3 : 0.6)
                if i < 40 { Spacer(minLength: 0) }
            }
        }
        .frame(height: 13, alignment: .bottom).widgetAccentable().accessibilityHidden(true)
    }
}

struct BloqueioVista: View {
    @Environment(\.widgetFamily) private var familiaDoSistema
    let e: Entrada
    var familiaFixa: WidgetFamily? = nil
    private var familia: WidgetFamily { familiaFixa ?? familiaDoSistema }

    var body: some View {
        let r = e.resumo, prox = e.proxima
        Group {
            switch familia {
            case .accessoryCircular:
                AnelWidget(fracao: r.total == 0 ? 0 : Double(r.feitas) / Double(r.total)) { Bloquinho(valor: "\(r.abertas.count)", nome: "hoje") }
            case .accessoryInline:
                Text("\(r.abertas.count) para hoje\(horaLocal(prox?.dueAt).map { " · \($0)" } ?? "")")
            default:
                VStack(alignment: .leading, spacing: 2) {
                    if let prox { Falta(e: e, t: prox, cor: .primary) } else { Mono("hoje", 11, cor: .primary) }
                    Text(prox?.title ?? "tudo feito").font(Fonte.sans(15, .medium)).lineLimit(1)
                    Spacer(minLength: 2)
                    FaixaDoDia(e: e)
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
            HStack {
                Mono("hábitos", 11)
                Spacer(minLength: 4)
                Mono("\(feitos) de \(hs.count)", 11, cor: Cor.tinta).contentTransition(.numericText())
            }
            .lineLimit(1)
            Spacer(minLength: 0)
            if hs.isEmpty {
                Text("nenhum hábito hoje").font(Fonte.serifa(20)).foregroundStyle(Cor.tinta)
            } else if familia == .systemMedium {
                HStack(alignment: .top, spacing: 8) {
                    ForEach(hs.prefix(5)) { h in
                        botao(h) {
                            VStack(spacing: 6) {
                                FichaHabito(h: h, lado: 60)
                                nome(h).multilineTextAlignment(.center).lineLimit(2).frame(height: 32, alignment: .top)
                            }
                        }
                        .frame(maxWidth: .infinity)
                    }
                }
            } else {
                ForEach(hs.prefix(3)) { h in
                    botao(h) {
                        HStack(spacing: 8) {
                            FichaHabito(h: h, lado: 35)
                            nome(h).lineLimit(1)
                            Spacer(minLength: 0)
                        }
                    }
                }
            }
            if familia == .systemMedium { Spacer(minLength: 0) }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .containerBackground(Cor.papel, for: .widget)
        .widgetURL(URL(string: "anota://habitos"))
    }

    private var dia: String { DiaLocal.de(Int64(e.date.timeIntervalSince1970 * 1000), offsetMin: offsetLocal()) }

    private func nome(_ h: HabitoDoDia) -> some View { Text(h.habito.title).font(Fonte.sans(13)).foregroundStyle(h.feito ? Cor.apoio : Cor.tinta) }

    private func botao<C: View>(_ h: HabitoDoDia, @ViewBuilder _ c: () -> C) -> some View {
        Button(intent: AlternarHabito(id: h.id, dia: dia)) { c().contentShape(Rectangle()) }
            .buttonStyle(.plain).accessibilityLabel("\(h.feito ? "Desmarcar" : "Marcar") \(h.habito.title)").accessibilityIdentifier("widget-habito-caixa-\(h.id)")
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
                HStack(alignment: .top, spacing: 14) {
                    numeros(r)
                    pilha(r, 58)
                    VStack(spacing: 0) {
                        ForEach(r.categorias.prefix(3)) { c in Link(destination: destino(c)) { botao(c.name) } }
                        Link(destination: urlLancar) { botao("lançar") }
                    }
                    .frame(width: 112)
                }
                .environment(\.tom, .escuro).containerBackground(Cor.flutua, for: .widget)
            default:
                HStack(alignment: .bottom, spacing: 8) { numeros(r); pilha(r, 50) }.environment(\.tom, .escuro).containerBackground(Cor.flutua, for: .widget)
            }
        }
        .widgetURL(urlLancar)
    }

    private func pilha(_ r: Resumo, _ largura: Double) -> some View {
        GeometryReader { g in MoedasMini(fracao: r.limiteCents > 0 ? Double(r.gastoCents) / Double(r.limiteCents) : r.gastoCents > 0 ? 0.5 : 0, tamanho: g.size) }.frame(width: largura)
    }

    private func numeros(_ r: Resumo) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            Mono(Mes.nome(Mes.de(DiaLocal.de(agoraMs(), offsetMin: offsetLocal()))), 11, cor: Tom.escuro.apoio)
            NumeroWidget(texto: String(reais(r.gastoCents).dropLast(3))).padding(.top, 8).privacySensitive()
            Spacer(minLength: 0)
            Mono(r.limiteCents == 0 ? "lançar +" : "de \(reais(r.limiteCents).dropLast(3))\nlançar +", 11, cor: Tom.escuro.apoio).lineLimit(2).minimumScaleFactor(0.8).padding(.top, 9)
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

struct GarrafaVista: View {
    @Environment(\.widgetFamily) private var familiaDoSistema
    let e: Entrada
    var familiaFixa: WidgetFamily? = nil
    private var familia: WidgetFamily { familiaFixa ?? familiaDoSistema }

    var body: some View {
        let a = e.resumo.agua
        Group {
            if familia == .accessoryCircular {
                AnelWidget(fracao: a.fracao) { Bloquinho(valor: litros(a.totalMl), nome: "litros") }.containerBackground(.clear, for: .widget)
            } else {
                HStack(alignment: .top, spacing: 8) {
                    VStack(alignment: .leading, spacing: 0) {
                        Mono("água", 11)
                        NumeroWidget(texto: litros(a.totalMl)).padding(.top, 8)
                        Mono("de \(litros(a.metaMl)) l", 11).lineLimit(1).fixedSize().padding(.top, 6)
                        Spacer(minLength: 0)
                        Button(intent: BeberAgua(ml: 250)) {
                            Text("+250").font(Fonte.mono(13, .medium)).lineLimit(1).fixedSize().padding(.horizontal, 13).modifier(Pilula(fundo: Cor.azul, letra: .white))
                        }
                        .buttonStyle(.plain).accessibilityLabel("Beber 250 ml").accessibilityIdentifier("widget-beber")
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    GeometryReader { g in GarrafaMini(nivel: a.metaMl > 0 ? a.totalMl / a.metaMl : 0, ritmo: e.fracaoDoDia, tamanho: g.size) }.frame(width: 54).padding(.trailing, 3)
                }
                .containerBackground(Cor.papel, for: .widget)
            }
        }
        .widgetURL(URL(string: "anota://corpo"))
    }
}

struct AguaWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "agua", provider: Provedor()) { GarrafaVista(e: $0) }
            .configurationDisplayName("Água")
            .description("A garrafa de hoje. Toque em +250 e a água sobe.")
            .supportedFamilies([.systemSmall, .accessoryCircular])
    }
}
