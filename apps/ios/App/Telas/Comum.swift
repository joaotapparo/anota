import AnotaKit
import SwiftUI
import UIKit

let diasSemanaCurto = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"]
let diasSemanaLongo = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"]

func duracao(_ m: Int) -> String { m < 60 ? "\(m) min" : "\(m / 60)h" + (m % 60 == 0 ? "" : String(format: "%02d", m % 60)) }
func horaCheia(_ m: Int) -> String { String(format: "%02d:%02d", m / 60, m % 60) }
func doisDigitos(_ n: Int) -> String { String(format: "%02d", n) }
func comReais(_ c: Int) -> String { "\(c < 0 ? "−" : "")R$ \(reais(abs(c)))" }
func valorDaRegra(_ r: Recorrente) -> String { "\(r.variable ? "~" : "")\(reais(r.kind == .entrada ? r.amountCents : -r.amountCents, sinal: true))" }
func inteiros(_ c: Int) -> String { String(reais(abs(c)).dropLast(3)) }
func inteirosComSinal(_ c: Int) -> String { "\(c < 0 ? "−" : "")\(inteiros(c))" }
func semSimbolo(_ c: Int) -> String { "\(c < 0 ? "−" : "")\(reais(abs(c)))" }
func plural(_ n: Int, _ um: String, _ varios: String) -> String { "\(n) \(n == 1 ? um : varios)" }

func minutoDe(_ t: Tarefa) -> Int? {
    guard let ms = t.dueAt.flatMap(doIso) else { return nil }
    let p = partesLocais(ms, offsetLocal())
    return p.hora == 0 && p.minuto == 0 ? nil : p.hora * 60 + p.minuto
}

func diasAte(_ t: Tarefa) -> Int? {
    guard let ms = t.dueAt.flatMap(doIso) else { return nil }
    let off = offsetLocal()
    return Int((inicioDoDiaLocal(ms, off) - inicioDoDiaLocal(agoraMs(), off)) / msDia)
}

func nomeDoDia(_ o: Int?) -> String {
    guard let o else { return "sem data" }
    if o == 0 { return "hoje" }
    if o == 1 { return "amanhã" }
    let off = offsetLocal(), p = partesLocais(somaDias(inicioDoDiaLocal(agoraMs(), off), o, off), off)
    if o < 0, o > -7 { return diasSemanaCurto[p.diaSemana] }
    return "\(p.dia) \(["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"][p.mes - 1])"
}

extension Tarefa {
    var atrasada: Bool { !feita && (diasAte(self) ?? 0) < 0 }
}

struct Mola: ButtonStyle {
    var escala = 0.95
    var giro = 0.0

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .scaleEffect(configuration.isPressed ? escala : 1)
            .rotationEffect(.degrees(configuration.isPressed ? giro : 0))
            .animation(.spring(duration: 0.4, bounce: 0.45), value: configuration.isPressed)
    }
}

struct Icone: View {
    let nome: String
    let rotulo: String
    var id = ""
    let acao: () -> Void

    var body: some View {
        Button(action: acao) {
            Image(systemName: nome).font(.system(size: 18, weight: .regular)).foregroundStyle(Cor.tinta).frame(width: 44, height: 44).contentShape(Rectangle())
        }
        .buttonStyle(Mola(escala: 0.86)).accessibilityLabel(rotulo).accessibilityIdentifier(id)
    }
}

struct Tela<T: View, C: View>: View {
    @Environment(Loja.self) private var loja
    @ViewBuilder let topo: (Bool) -> T
    @ViewBuilder let corpo: () -> C
    @State private var rolou = false
    @State private var ultimo = 0.0
    @State private var chegou = Movimento.semAnimacao

    var body: some View {
        VStack(spacing: 0) {
            topo(rolou)
            ScrollView {
                VStack(alignment: .leading, spacing: 0) { corpo() }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.horizontal, 20).padding(.bottom, 190)
                    .opacity(chegou ? 1 : 0).offset(y: chegou ? 0 : 20)
            }
            .scrollIndicators(.hidden)
            .onScrollGeometryChange(for: [Double].self) { g in [g.contentOffset.y.rounded(), (g.contentSize.height - g.containerSize.height).rounded()] } action: { _, n in
                let y = n[0], fim = n[1] - 30
                if (y > 150) != rolou { withAnimation(.timingCurve(0.7, 0, 0.2, 1, duration: 0.45)) { rolou = y > 150 } }
                guard abs(y - ultimo) > 8 else { return }
                let some = y > ultimo && y > 60 && y < fim
                ultimo = y
                if some != loja.recolhida { withAnimation(.timingCurve(0.22, 1, 0.36, 1, duration: 0.5)) { loja.recolhida = some } }
            }
        }
        .background(Cor.papel)
        .onAppear {
            loja.recolhida = false
            withAnimation(.timingCurve(0.22, 1, 0.36, 1, duration: 0.7)) { chegou = true }
        }
    }
}

struct TopoSimples<E: View>: View {
    @Environment(Loja.self) private var loja
    let nome: String
    let mini: String
    let rolou: Bool
    var id = ""
    @ViewBuilder var extra: () -> E

    var body: some View {
        HStack(spacing: 4) {
            VStack(alignment: .leading, spacing: 0) {
                Mono(nome).lineLimit(1).frame(height: 40).accessibilityIdentifier(id)
                Mono(mini, cor: Cor.tinta).lineLimit(1).frame(height: 40).accessibilityHidden(!rolou)
            }
            .offset(y: rolou ? -40 : 0)
            .frame(height: 40, alignment: .top).clipped()
            .frame(maxWidth: .infinity, alignment: .leading)
            extra()
            Icone(nome: "magnifyingglass", rotulo: "Buscar", id: "abrir-busca") { loja.folha = .busca }.padding(.trailing, -11)
        }
        .padding(.horizontal, 20).padding(.top, 8)
    }
}

struct TopoAbas<V: Hashable>: View {
    @Environment(Loja.self) private var loja
    let itens: [(V, String, String)]
    let atual: V
    let prefixo: String
    let escolher: (V) -> Void

    var body: some View {
        ZStack(alignment: .bottom) {
            Rectangle().fill(Cor.tinta).frame(height: 1).padding(.bottom, 5)
            HStack(spacing: 0) {
                ScrollViewReader { r in
                    ScrollView(.horizontal) {
                        HStack(spacing: 22) {
                            ForEach(itens, id: \.0) { v, nome, n in
                                let on = v == atual
                                Button { escolher(v) } label: {
                                    HStack(spacing: 6) {
                                        Mono(nome, cor: on ? Cor.tinta : Cor.apoio, peso: on ? .medium : .regular)
                                        Text(n).font(Fonte.mono(11)).foregroundStyle(Cor.apoio).contentTransition(.numericText())
                                    }
                                    .frame(height: 44).padding(.bottom, 5).contentShape(Rectangle())
                                    .overlay(alignment: .bottomLeading) { if on { Circle().fill(Cor.sinal).frame(width: 9, height: 9).padding(.bottom, 1).transition(.scale) } }
                                }
                                .buttonStyle(.plain).fixedSize().id(v)
                                .accessibilityLabel("\(nome), \(n)").accessibilityIdentifier("\(prefixo)-\(nome)").accessibilityAddTraits(on ? .isSelected : [])
                            }
                        }
                        .padding(.horizontal, 20)
                    }
                    .scrollIndicators(.hidden)
                    .onChange(of: atual, initial: true) { withAnimation(.smooth) { r.scrollTo(atual, anchor: .center) } }
                }
                Icone(nome: "magnifyingglass", rotulo: "Buscar", id: "abrir-busca") { loja.folha = .busca }.padding(.trailing, 9).padding(.bottom, 5)
            }
        }
        .padding(.top, 8)
        .animation(.spring(duration: 0.4, bounce: 0.4), value: atual)
    }
}

struct Numero<U: View>: View {
    let texto: String
    var cor = Cor.tinta
    var pede = 90.0
    var id = ""
    var rotulo: String?
    @ViewBuilder let unidade: () -> U
    @State private var largura = 353.0

    private var tamanho: Double {
        var f = 116.0
        while f > 52, Double(Fonte.largura(texto, f)) + (texto.count < 6 || f <= 72 ? pede + 10 : 0) > largura { f -= 3 }
        return f
    }

    var body: some View {
        let f = tamanho, junto = Double(Fonte.largura(texto, f)) + pede + 10 <= largura + 2
        let arranjo = junto ? AnyLayout(HStackLayout(alignment: .bottom, spacing: 10)) : AnyLayout(VStackLayout(alignment: .leading, spacing: 10))
        arranjo {
            Text(justo: texto, -f * 0.08).font(Fonte.sans(f, .ultraLight)).monospacedDigit().lineLimit(1).fixedSize()
                .foregroundStyle(cor).frame(height: f * 0.78).padding(.leading, -f * 0.05)
                .contentTransition(.numericText()).animation(.smooth(duration: 0.4), value: texto)
                .accessibilityLabel(rotulo ?? texto).accessibilityIdentifier(id).accessibilityAddTraits(.updatesFrequently)
            unidade().padding(.bottom, -3)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .onGeometryChange(for: Double.self) { $0.size.width } action: { largura = $0 }
        .padding(.top, 14)
    }
}

struct Explica: View {
    let partes: [(String, Bool)]
    init(_ partes: (String, Bool)...) { self.partes = partes }

    var body: some View {
        partes.reduce(Text("")) { t, p in Text("\(t)\(Text(p.0).font(Fonte.mono(12, p.1 ? .medium : .regular)).foregroundStyle(p.1 ? Cor.tinta : Cor.apoio))") }
            .tracking(0.48).textCase(.uppercase).lineSpacing(3).padding(.top, 14)
    }
}

struct Cab<D: View>: View {
    let titulo: String
    @ViewBuilder let direita: () -> D

    var body: some View {
        VStack(spacing: 7) {
            HStack(alignment: .firstTextBaseline, spacing: 12) {
                Mono(titulo).accessibilityAddTraits(.isHeader)
                Spacer(minLength: 0)
                direita()
            }
            Rectangle().fill(Cor.tinta).frame(height: 1)
        }
        .padding(.top, 28)
    }
}

extension Cab where D == Mono {
    init(_ titulo: String, _ valor: String = "", cor: Color = Cor.tinta) {
        self.init(titulo: titulo) { Mono(valor, 13, cor: cor, peso: .medium) }
    }
}

struct ElosCab: View {
    let texto: String
    var id = ""
    let acao: () -> Void

    var body: some View {
        Button(action: acao) {
            Mono(texto, cor: Cor.tinta).padding(.bottom, 1).overlay(alignment: .bottom) { Rectangle().fill(Cor.tinta).frame(height: 1) }
                .contentShape(Rectangle().inset(by: -12))
        }
        .buttonStyle(.plain).accessibilityIdentifier(id)
    }
}

struct Frase: View {
    @Environment(\.tom) private var tom
    let texto: String
    init(_ texto: String) { self.texto = texto }
    var body: some View { Text(texto).font(Fonte.serifa(28)).foregroundStyle(tom.texto) }
}

struct Vazio: View {
    let texto: String
    var body: some View { Frase(texto).padding(.vertical, 26) }
}

struct Fecho: View {
    let numero: String
    let frase: String
    let detalhe: String

    var body: some View {
        VStack(alignment: .leading, spacing: 18) {
            Rectangle().fill(Cor.tinta).frame(height: 1)
            HStack(alignment: .bottom, spacing: 12) {
                Text(justo: numero, -5.3).font(Fonte.sans(76, .ultraLight)).monospacedDigit().foregroundStyle(Cor.tinta).lineLimit(1).fixedSize().frame(height: 61).padding(.leading, -4).contentTransition(.numericText())
                VStack(alignment: .leading, spacing: 4) {
                    Frase(frase)
                    Mono(detalhe, 11).lineLimit(2)
                }
            }
        }
        .padding(.top, 34).accessibilityElement(children: .combine)
    }
}

struct Regua: View {
    @Environment(\.tom) private var tom
    var body: some View { Rectangle().fill(tom.linha).frame(height: 1) }
}

struct Bolinha: View {
    let feita: Bool
    var tamanho = 21.0
    @Environment(\.tom) private var tom

    var body: some View {
        Circle().fill(feita ? tom.texto : .clear).strokeBorder(tom.texto, lineWidth: 1.5).frame(width: tamanho, height: tamanho)
            .overlay {
                Path { p in p.move(to: pt(0, 4)); p.addLine(to: pt(3.4, 7.4)); p.addLine(to: pt(10, 0.6)) }
                    .trim(from: 0, to: feita ? 1 : 0).stroke(tom.fundo, style: StrokeStyle(lineWidth: 1.6, lineCap: .round, lineJoin: .round)).frame(width: 10, height: 8)
                    .animation(.easeOut(duration: 0.3).delay(0.1), value: feita)
            }
            .animation(.easeOut(duration: 0.3), value: feita)
    }
}

struct Linha<D: View>: View {
    let titulo: String
    let feita: Bool
    let marca: String
    var idMarca = "caixa"
    var valor: String?
    let marcar: () -> Void
    let abrir: () -> Void
    @ViewBuilder let direita: () -> D

    var body: some View {
        HStack(spacing: 0) {
            Button(action: marcar) { Bolinha(feita: feita).frame(width: 44, height: 48).contentShape(Rectangle()) }
                .buttonStyle(Mola(escala: 0.8)).padding(.leading, -11).accessibilityLabel(marca).accessibilityIdentifier(idMarca)
            Button(action: abrir) {
                HStack(spacing: 10) {
                    Text(titulo).font(Fonte.sans(15)).foregroundStyle(feita ? Cor.apoio : Cor.tinta).strikethrough(feita).lineLimit(1).frame(maxWidth: .infinity, alignment: .leading)
                    direita().fixedSize()
                }
                .frame(minHeight: 48).contentShape(Rectangle())
            }
            .buttonStyle(.plain).accessibilityIdentifier("abrir-\(titulo)")
        }
        .background(Cor.papel)
    }
}

struct PuxarLados: ViewModifier {
    let esquerda: String
    let direita: String
    let aoDireita: () -> Void
    let aoEsquerda: () -> Void
    @State private var dx = 0.0
    @State private var armado = false

    func body(content: Content) -> some View {
        content.offset(x: dx)
            .background {
                if dx != 0 {
                    HStack { Mono(esquerda, cor: Cor.papelClaro, peso: .medium); Spacer(); Mono(direita, cor: Cor.papelClaro, peso: .medium) }
                        .padding(.horizontal, 16).frame(maxHeight: .infinity).background(Cor.tinta)
                }
            }
            .clipped()
            .overlay(alignment: .bottom) { Rectangle().fill(Cor.linha).frame(height: 1) }
            .gesture(ArrastoLateral(mudou: { x in
                dx = (x < 0 ? -1 : 1) * min(150, abs(x) * 0.9)
                if (abs(x) > 84) != armado { armado.toggle() }
            }, soltou: { x in
                guard abs(x) > 84 else { withAnimation(.smooth(duration: 0.4)) { dx = 0 }; return }
                withAnimation(.easeOut(duration: 0.23)) { dx = x < 0 ? -500 : 500 } completion: {
                    if x > 0 { aoDireita() } else { aoEsquerda() }
                    dx = 0
                    armado = false
                }
            }))
            .sensoryFeedback(.impact(weight: .medium), trigger: armado) { _, n in n }
    }
}

struct ArrastoLateral: UIGestureRecognizerRepresentable {
    let mudou: (Double) -> Void
    let soltou: (Double) -> Void

    final class Coordenador: NSObject, UIGestureRecognizerDelegate {
        func gestureRecognizerShouldBegin(_ g: UIGestureRecognizer) -> Bool {
            guard let p = g as? UIPanGestureRecognizer else { return false }
            let v = p.velocity(in: p.view)
            return abs(v.x) > abs(v.y) * 1.4
        }
        func gestureRecognizer(_ g: UIGestureRecognizer, shouldBeRequiredToFailBy outro: UIGestureRecognizer) -> Bool { outro.view is UIScrollView }
    }

    func makeCoordinator(converter: CoordinateSpaceConverter) -> Coordenador { Coordenador() }
    func makeUIGestureRecognizer(context: Context) -> UIPanGestureRecognizer {
        let g = UIPanGestureRecognizer()
        g.delegate = context.coordinator
        return g
    }

    func handleUIGestureRecognizerAction(_ g: UIPanGestureRecognizer, context: Context) {
        let x = g.translation(in: g.view).x
        switch g.state {
        case .changed: mudou(x)
        case .ended: soltou(x)
        case .cancelled, .failed: soltou(0)
        default: break
        }
    }
}

struct ArrastoVertical: UIGestureRecognizerRepresentable {
    let ate: Double
    let mudou: (Double) -> Void
    let soltou: (Double) -> Void

    final class Coordenador: NSObject, UIGestureRecognizerDelegate {
        var ate = 0.0
        func gestureRecognizerShouldBegin(_ g: UIGestureRecognizer) -> Bool {
            guard let p = g as? UIPanGestureRecognizer else { return false }
            let v = p.velocity(in: p.view)
            return abs(v.y) > abs(v.x) && p.location(in: p.view).x < ate
        }
        func gestureRecognizer(_ g: UIGestureRecognizer, shouldBeRequiredToFailBy outro: UIGestureRecognizer) -> Bool { outro.view is UIScrollView }
    }

    func makeCoordinator(converter: CoordinateSpaceConverter) -> Coordenador { Coordenador() }
    func makeUIGestureRecognizer(context: Context) -> UIPanGestureRecognizer {
        let g = UIPanGestureRecognizer()
        context.coordinator.ate = ate
        g.delegate = context.coordinator
        return g
    }

    func handleUIGestureRecognizerAction(_ g: UIPanGestureRecognizer, context: Context) {
        switch g.state {
        case .changed: mudou(g.translation(in: g.view).y)
        case .ended, .cancelled, .failed: soltou(g.velocity(in: g.view).y)
        default: break
        }
    }
}

struct Az: View {
    let numero: String
    var sufixo = ""
    let nome: String
    let detalhe: String
    var icone: String?
    var ok: String?
    var cheio = false
    var baixo = false
    var id = ""
    let acao: () -> Void
    @State private var toque = CGPoint(x: 120, y: 24)

    var body: some View {
        Button(action: acao) {
            VStack(alignment: .leading, spacing: 0) {
                HStack(alignment: .top) {
                    if let icone { Image(systemName: icone).font(.system(size: 20, weight: .light)).frame(height: 26) }
                    Spacer(minLength: 0)
                    if let ok {
                        Image(systemName: ok).font(.system(size: 11, weight: .medium)).foregroundStyle(cheio ? Cor.tinta : Cor.tinta).frame(width: 26, height: 26)
                            .background(cheio ? Cor.papelClaro : .clear, in: Circle()).overlay(Circle().strokeBorder(cheio ? Cor.papelClaro : Cor.tinta, lineWidth: 1.5)).padding(.trailing, -2).padding(.top, -2).accessibilityHidden(true)
                    }
                }
                Spacer(minLength: baixo ? 0 : 8)
                HStack(alignment: .firstTextBaseline, spacing: 3) {
                    Text(numero).font(Fonte.sans(baixo ? 26 : 34, .medium)).tracking(baixo ? -1.1 : -1.5).contentTransition(.numericText())
                    if !sufixo.isEmpty { Text(sufixo).font(Fonte.sans(14)) }
                }
                .lineLimit(1).minimumScaleFactor(0.6)
                Text(nome).font(Fonte.sans(14)).lineLimit(1).padding(.top, 4)
                Mono(detalhe, 11, cor: cheio ? Tom.escuro.apoio : Cor.apoio).lineLimit(1).padding(.top, 2)
            }
            .foregroundStyle(cheio ? Cor.papelClaro : Cor.tinta)
            .padding(15).frame(maxWidth: .infinity, minHeight: baixo ? 98 : 138, alignment: .leading)
            .background { Circle().fill(Cor.tinta).frame(width: cheio ? 720 : 0, height: cheio ? 720 : 0).position(toque) }
            .clipShape(RoundedRectangle(cornerRadius: 22))
            .overlay(RoundedRectangle(cornerRadius: 22).strokeBorder(Cor.tinta, lineWidth: 1.5))
            .contentShape(RoundedRectangle(cornerRadius: 22))
            .animation(.timingCurve(0.7, 0, 0.2, 1, duration: 0.6), value: cheio)
        }
        .buttonStyle(Mola(escala: 0.96, giro: -0.8))
        .simultaneousGesture(SpatialTapGesture().onEnded { toque = $0.location })
        .accessibilityElement(children: .combine).accessibilityIdentifier(id).accessibilityAddTraits(cheio ? [.isButton, .isSelected] : .isButton)
    }
}

struct Grade<C: View>: View {
    @ViewBuilder let conteudo: () -> C
    var body: some View { LazyVGrid(columns: [GridItem(.flexible(), spacing: 8), GridItem(.flexible())], spacing: 8, content: conteudo).padding(.top, 16) }
}

struct Trilho<C: View>: View {
    var espaco = 8.0
    @ViewBuilder let conteudo: () -> C

    var body: some View {
        ScrollView(.horizontal) { HStack(spacing: espaco, content: conteudo).padding(.horizontal, 20).padding(.vertical, 3) }
            .scrollIndicators(.hidden).padding(.horizontal, -20)
    }
}

struct Op: View {
    @Environment(\.tom) private var tom
    let texto: String
    var ligado = false
    var id = ""
    var rotulo: String?
    var altura = 36.0
    let acao: () -> Void

    var body: some View {
        Button(action: acao) {
            Text(texto).font(Fonte.mono(altura < 36 ? 11 : 12, .medium)).textCase(.uppercase).lineLimit(1)
                .foregroundStyle(ligado ? tom.fundo : tom.texto)
                .padding(.horizontal, altura < 36 ? 11 : 13).frame(height: altura)
                .background(ligado ? tom.texto : .clear, in: Capsule())
                .overlay(Capsule().strokeBorder(ligado ? tom.texto : tom.borda, lineWidth: 1.5))
                .contentShape(Rectangle().inset(by: -4))
        }
        .buttonStyle(Mola(escala: 0.93)).fixedSize()
        .animation(.easeOut(duration: 0.2), value: ligado)
        .accessibilityLabel(rotulo ?? texto).accessibilityIdentifier(id).accessibilityAddTraits(ligado ? .isSelected : [])
    }
}

struct Chave: ToggleStyle {
    @Environment(\.tom) private var tom

    func makeBody(configuration: Configuration) -> some View {
        Button { configuration.isOn.toggle() } label: {
            HStack(spacing: 10) {
                configuration.label
                Capsule().fill(configuration.isOn ? tom.texto : tom.apagado).frame(width: 38, height: 22)
                    .overlay(alignment: configuration.isOn ? .trailing : .leading) { Circle().fill(configuration.isOn ? tom.fundo : Cor.papelClaro).frame(width: 16, height: 16).padding(3) }
                    .animation(.spring(duration: 0.4, bounce: 0.4), value: configuration.isOn)
            }
            .frame(minHeight: 48).contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityRepresentation { Toggle(isOn: configuration.$isOn) { configuration.label } }
    }
}

struct Barrinha: View {
    let nome: String
    let fracao: Double
    let valor: String
    var cor = Cor.tinta
    var corValor = Cor.tinta
    var n = 20
    var largura = 92.0
    var extra: String?
    var corExtra = Cor.apoio

    var body: some View {
        HStack(spacing: 12) {
            Text(nome).font(Fonte.sans(13)).foregroundStyle(Cor.tinta).lineLimit(1).frame(width: largura, alignment: .leading)
            Tracinhos(fracao: fracao, n: n, cor: cor)
            Text(valor).font(Fonte.mono(13, .medium)).foregroundStyle(corValor).lineLimit(1).fixedSize().frame(minWidth: extra == nil ? 0 : 78, alignment: .trailing)
            if let extra { Mono(extra, 11, cor: corExtra).lineLimit(1).frame(width: 38, alignment: .trailing) }
        }
        .frame(minHeight: 44).contentShape(Rectangle())
        .overlay(alignment: .bottom) { Rectangle().fill(Cor.linha).frame(height: 1) }
        .accessibilityElement(children: .ignore).accessibilityLabel("\(nome), \(valor)\(extra.map { ", \($0)" } ?? "")")
    }
}

struct Hastes: View {
    let itens: [(valor: String, nome: String, f: Double)]
    let atual: Int
    @State private var subiu = Movimento.semAnimacao

    var body: some View {
        HStack(alignment: .bottom, spacing: 8) {
            ForEach(itens.indices, id: \.self) { i in
                let cor = i == atual ? Cor.sinal : Cor.tinta, texto = i == atual ? Cor.sinalTexto : Cor.apoio
                VStack(spacing: 4) {
                    Mono(itens[i].valor, 11, cor: texto).lineLimit(1).fixedSize()
                    Canvas { g, t in
                        var p = Path(), x = 0.7
                        while x < t.width { p.move(to: pt(x, 0)); p.addLine(to: pt(x, t.height)); x += 4 }
                        g.stroke(p, with: .color(cor), lineWidth: 1.4)
                    }
                    .frame(height: max(2, 78 * (subiu ? itens[i].f : 0)))
                    .animation(.spring(duration: 0.9, bounce: 0.35).delay(Double(i) * 0.06), value: subiu)
                    Mono(itens[i].nome, 11, cor: texto).lineLimit(1).fixedSize()
                }
                .frame(maxWidth: .infinity).accessibilityElement(children: .ignore).accessibilityLabel("\(itens[i].nome), \(itens[i].valor)")
            }
        }
        .frame(height: 122, alignment: .bottom).padding(.top, 16)
        .onScrollVisibilityChange(threshold: 0.4) { if $0 { subiu = true } }
    }
}

struct Pil: View {
    @Environment(\.tom) private var tom
    let texto: String
    let icone: String
    var nota = ""
    var azul = false
    var id = ""
    var ligada = true
    let acao: () -> Void

    var body: some View {
        Button(action: acao) {
            HStack(spacing: 12) {
                Image(systemName: icone).font(.system(size: 15, weight: .medium)).foregroundStyle(azul ? .white : tom.texto).frame(width: 40, height: 40)
                    .background(azul ? Cor.azul : tom.fundo, in: Circle())
                Text(texto).font(Fonte.sans(17, .medium)).lineLimit(1).minimumScaleFactor(0.8).frame(maxWidth: .infinity, alignment: .leading)
                if !nota.isEmpty { ViewThatFits(in: .horizontal) { Mono(nota, 11, cor: tom.fundo == Cor.tinta ? Cor.apoio : Tom.escuro.apoio).lineLimit(1); Color.clear.frame(width: 0, height: 0) } }
            }
            .foregroundStyle(tom.fundo).padding(.leading, 8).padding(.trailing, 18).frame(height: 56).background(tom.texto, in: Capsule()).contentShape(Capsule())
        }
        .buttonStyle(Mola()).disabled(!ligada).opacity(ligada ? 1 : 0.4)
        .accessibilityLabel(texto).accessibilityIdentifier(id)
    }
}

struct Redondo: View {
    @Environment(\.tom) private var tom
    var icone: String?
    var texto = ""
    var tamanho = 13.0
    var perigo = false
    let rotulo: String
    var id = ""
    let acao: () -> Void

    var body: some View {
        Button(action: acao) {
            Group {
                if let icone { Image(systemName: icone).font(.system(size: 17)) } else { Text(texto).font(Fonte.mono(tamanho, .medium)).multilineTextAlignment(.center) }
            }
            .foregroundStyle(perigo ? tom.alerta : tom.texto).frame(width: 56, height: 56)
            .overlay(Circle().strokeBorder(perigo ? tom.alerta : tom.borda, lineWidth: 1.5)).contentShape(Circle())
        }
        .buttonStyle(Mola()).accessibilityLabel(rotulo).accessibilityIdentifier(id)
    }
}

struct Botao: View {
    @Environment(\.tom) private var tom
    let texto: String
    var cheio = false
    var perigo = false
    var id = ""
    var ligado = true
    let acao: () -> Void

    var body: some View {
        Button(action: acao) {
            Text(texto).font(Fonte.sans(15, .medium)).lineLimit(1).minimumScaleFactor(0.8).foregroundStyle(perigo ? tom.alerta : cheio ? tom.fundo : tom.texto)
                .padding(.horizontal, 12).frame(maxWidth: .infinity, minHeight: 52)
                .background(cheio ? tom.texto : .clear, in: Capsule())
                .overlay(Capsule().strokeBorder(perigo ? tom.alerta : cheio ? tom.texto : tom.borda, lineWidth: 1.5)).contentShape(Capsule())
        }
        .buttonStyle(Mola(escala: 0.96)).disabled(!ligado).opacity(ligado ? 1 : 0.4).accessibilityIdentifier(id)
    }
}

struct FluxoChips: Layout {
    var espaco: CGFloat = 8

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let largura = proposal.width ?? .infinity
        var x: CGFloat = 0, y: CGFloat = 0, linha: CGFloat = 0, maior: CGFloat = 0
        for s in subviews {
            let t = s.sizeThatFits(.unspecified)
            if x > 0 && x + t.width > largura { x = 0; y += linha + espaco; linha = 0 }
            x += t.width + espaco
            maior = max(maior, x - espaco)
            linha = max(linha, t.height)
        }
        return CGSize(width: proposal.width ?? maior, height: y + linha)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        var x = bounds.minX, y = bounds.minY, linha: CGFloat = 0
        for s in subviews {
            let t = s.sizeThatFits(.unspecified)
            if x > bounds.minX && x + t.width > bounds.maxX { x = bounds.minX; y += linha + espaco; linha = 0 }
            s.place(at: CGPoint(x: x, y: y), proposal: .unspecified)
            x += t.width + espaco
            linha = max(linha, t.height)
        }
    }
}
