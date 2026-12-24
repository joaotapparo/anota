import AnotaKit
import SwiftUI

struct Estrela: View {
    var claro: Color = .hex(0xF2F1EC)
    var escuro: Color = .hex(0x8D8C86)
    var balanco = true

    private static let bracos: [(CGFloat, CGFloat, CGFloat)] = [(0, -1, 0.8), (1, 0, 0.7), (0, 1, 1.0), (-1, 0, 0.7)]

    var body: some View {
        TimelineView(.animation(paused: !balanco)) { ctx in
            let t = ctx.date.timeIntervalSinceReferenceDate
            Canvas { g, tamanho in
                let escala = min(tamanho.width, tamanho.height) / 2.2 * 0.86
                g.translateBy(x: tamanho.width / 2, y: tamanho.height / 2 - 0.1 * escala / 0.86)
                g.rotate(by: .radians(balanco ? sin(t * 1.25) * 0.035 : 0))
                g.scaleBy(x: escala, y: escala)
                let r = 0.16 / 2.squareRoot()
                for (k, b) in Self.bracos.enumerated() {
                    let (dx, dy, l) = b
                    let pe = CGPoint(x: dy, y: -dx), pd = CGPoint(x: -dy, y: dx)
                    let ie = CGPoint(x: (dx + pe.x) * r, y: (dy + pe.y) * r), id = CGPoint(x: (dx + pd.x) * r, y: (dy + pd.y) * r)
                    let qe = CGPoint(x: dx * l * 0.26 + pe.x * 0.19, y: dy * l * 0.26 + pe.y * 0.19)
                    let qd = CGPoint(x: dx * l * 0.26 + pd.x * 0.19, y: dy * l * 0.26 + pd.y * 0.19)
                    let ponta = CGPoint(x: dx * l, y: dy * l)
                    var esquerda = Path(), direita = Path()
                    esquerda.move(to: .zero); esquerda.addLine(to: ie); esquerda.addQuadCurve(to: ponta, control: qe); esquerda.closeSubpath()
                    direita.move(to: .zero); direita.addLine(to: ponta); direita.addQuadCurve(to: id, control: qd); direita.closeSubpath()
                    g.fill(esquerda, with: .color(k % 2 == 0 ? claro : escuro))
                    g.fill(direita, with: .color(k % 2 == 1 ? claro : escuro))
                }
            }
        }
        .accessibilityHidden(true)
    }
}

struct MaterialConsole: ViewModifier {
    var raio: CGFloat = 18

    func body(content: Content) -> some View {
        content
            .background {
                RoundedRectangle(cornerRadius: raio, style: .continuous).fill(Color.hex(0x0F0F0F).opacity(0.94))
                    .overlay {
                        Canvas { g, tamanho in
                            var y: CGFloat = 0
                            while y < tamanho.height {
                                var x: CGFloat = (Int(y / 2) % 2 == 0) ? 0 : 2
                                while x < tamanho.width { g.fill(Path(CGRect(x: x, y: y, width: 2, height: 2)), with: .color(.white.opacity(0.045))); x += 4 }
                                y += 2
                            }
                        }
                        .clipShape(RoundedRectangle(cornerRadius: raio, style: .continuous))
                        .drawingGroup()
                    }
                    .background(.ultraThinMaterial, in: RoundedRectangle(cornerRadius: raio, style: .continuous))
                    .overlay(RoundedRectangle(cornerRadius: raio, style: .continuous).strokeBorder(.white.opacity(0.07)))
                    .shadow(color: .black.opacity(0.35), radius: 22, y: 14)
            }
            .foregroundStyle(Color.hex(0xF1F0EC))
            .environment(\.colorScheme, .dark)
    }
}

extension View {
    func console(_ raio: CGFloat = 18) -> some View { modifier(MaterialConsole(raio: raio)) }

    func cartao(_ p: Paleta, raio: CGFloat = 18) -> some View {
        background(p.painel, in: RoundedRectangle(cornerRadius: raio, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: raio, style: .continuous).strokeBorder(.black.opacity(0.05)))
    }
}

struct Interruptor: ToggleStyle {
    @Environment(\.paleta) private var p

    func makeBody(configuration: Configuration) -> some View {
        Button { configuration.isOn.toggle() } label: {
            HStack(spacing: 12) {
                configuration.label.frame(maxWidth: .infinity, alignment: .leading)
                Capsule().fill(configuration.isOn ? p.acento : Color.hex(0xCFCCC5)).frame(width: 48, height: 28)
                    .overlay(alignment: configuration.isOn ? .trailing : .leading) {
                        Circle().fill(.white).frame(width: 22, height: 22).padding(3).shadow(color: .black.opacity(0.2), radius: 3, y: 2)
                    }
                    .animation(.spring(duration: 0.45, bounce: 0.35), value: configuration.isOn)
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityValue(configuration.isOn ? "1" : "0")
        .accessibilityAddTraits(configuration.isOn ? .isSelected : [])
    }
}

struct Pilula: ButtonStyle {
    @Environment(\.paleta) private var p
    var cheia = false
    var cor: Color?

    func makeBody(configuration: Configuration) -> some View {
        let fundo = cor ?? (cheia ? p.texto : .clear)
        configuration.label
            .font(Fonte.sans(15, .medium))
            .foregroundStyle(cor != nil ? p.noAcento : cheia ? p.fundo : p.texto)
            .frame(maxWidth: .infinity, minHeight: 52)
            .background(fundo, in: Capsule())
            .overlay(Capsule().strokeBorder(cor ?? p.texto, lineWidth: 1.5))
            .scaleEffect(configuration.isPressed ? 0.95 : 1)
            .animation(.spring(duration: 0.35, bounce: 0.4), value: configuration.isPressed)
    }
}

struct Chip: View {
    @Environment(\.paleta) private var p
    let texto: String
    var ligado = false
    var id: String?
    var rotulo: String?
    let acao: () -> Void

    var body: some View {
        Button(action: acao) {
            Text(texto).font(Fonte.mono(11, .medium)).textCase(.uppercase)
                .foregroundStyle(ligado ? p.fundo : p.texto)
                .padding(.horizontal, 10).frame(minHeight: 30)
                .background(ligado ? p.texto : p.chip, in: RoundedRectangle(cornerRadius: 8, style: .continuous))
        }
        .buttonStyle(.plain)
        .animation(.smooth(duration: 0.25), value: ligado)
        .accessibilityLabel(rotulo ?? texto)
        .accessibilityAddTraits(ligado ? .isSelected : [])
        .accessibilityIdentifier(id ?? "chip-\(texto)")
    }
}

struct Segmento<Valor: Hashable>: View {
    @Environment(\.paleta) private var p
    let opcoes: [(Valor, String)]
    let atual: Valor
    var prefixo = "seg"
    var escuro = false
    let escolher: (Valor) -> Void
    @Namespace private var marca

    var body: some View {
        HStack(spacing: 0) {
            ForEach(opcoes, id: \.0) { valor, nome in
                let on = valor == atual
                Button { escolher(valor) } label: {
                    Text(nome).font(Fonte.mono(10.5, .medium)).textCase(.uppercase).lineLimit(1).minimumScaleFactor(0.8)
                        .foregroundStyle(escuro ? (on ? Color.hex(0x111111) : Color.hex(0xA9A8A2)) : on ? p.fundo : p.dim)
                        .frame(maxWidth: .infinity, minHeight: 28)
                        .background {
                            if on { RoundedRectangle(cornerRadius: 7, style: .continuous).fill(escuro ? p.claroConsole : p.texto).matchedGeometryEffect(id: "marca", in: marca) }
                        }
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(on ? .isSelected : [])
                .accessibilityIdentifier("\(prefixo)-\(nome)")
            }
        }
        .padding(3)
        .background(escuro ? Color.white.opacity(0.1) : p.chip, in: RoundedRectangle(cornerRadius: 10, style: .continuous))
        .animation(.spring(duration: 0.35, bounce: 0.2), value: atual)
    }
}

struct Campo<C: View>: View {
    @Environment(\.paleta) private var p
    let rotulo: String
    var centro = false
    @ViewBuilder var conteudo: C

    var body: some View {
        HStack(alignment: centro ? .center : .top, spacing: 8) {
            Text(rotulo).rotulo(p, tamanho: 10).frame(width: 78, alignment: .leading).padding(.top, centro ? 0 : 8)
            conteudo.frame(maxWidth: .infinity, alignment: .leading)
        }
        .padding(.top, 12)
    }
}

struct Tracos: View {
    @Environment(\.paleta) private var p
    let fracao: Double
    var n = 30
    var cor: Color?

    var body: some View {
        HStack(spacing: 3) {
            ForEach(0..<n, id: \.self) { i in
                RoundedRectangle(cornerRadius: 1).fill(Double(i) < (fracao * Double(n)).rounded() ? (cor ?? p.acento) : Color.hex(0xC9C6BF)).frame(height: 3)
            }
        }
        .animation(.smooth(duration: 0.5), value: fracao)
        .accessibilityHidden(true)
    }
}

struct Topo<Direita: View>: View {
    @Environment(\.paleta) private var p
    let kicker: String
    let titulo: String
    @ViewBuilder var direita: Direita

    var body: some View {
        HStack(alignment: .bottom) {
            VStack(alignment: .leading, spacing: 2) {
                Text(kicker).rotulo(p, tamanho: 10.5).lineLimit(1)
                Text(titulo).font(Fonte.sans(26, .medium)).tracking(-0.9).foregroundStyle(p.texto).lineLimit(1)
                    .accessibilityAddTraits(.isHeader)
            }
            Spacer(minLength: 8)
            direita
        }
        .padding(.horizontal, 22)
        .padding(.top, 8)
    }
}

struct NumeroGrande: View {
    @Environment(\.paleta) private var p
    let valor: Int
    let legenda: String
    var tamanho: CGFloat = 64

    var body: some View {
        VStack(alignment: .trailing, spacing: 4) {
            Text("\(valor)").font(Fonte.sans(tamanho, .ultraLight)).tracking(-tamanho * 0.07).foregroundStyle(p.texto)
                .contentTransition(.numericText(value: Double(valor))).monospacedDigit()
            Text(legenda).rotulo(p, tamanho: 10.5)
        }
        .animation(.smooth, value: valor)
    }
}

struct Bolha: View {
    @Environment(\.paleta) private var p
    let icone: String
    let rotulo: String
    var id: String?
    let acao: () -> Void

    var body: some View {
        Button(action: acao) {
            Image(systemName: icone).font(.system(size: 16, weight: .regular)).foregroundStyle(p.texto)
                .frame(width: 42, height: 42)
                .background(.white.opacity(0.6), in: Circle())
                .overlay(Circle().strokeBorder(.black.opacity(0.06)))
        }
        .buttonStyle(Mola())
        .accessibilityLabel(rotulo)
        .accessibilityIdentifier(id ?? rotulo)
    }
}

struct Mola: ButtonStyle {
    var escala: CGFloat = 0.9

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .scaleEffect(configuration.isPressed ? escala : 1)
            .animation(.spring(duration: 0.35, bounce: 0.45), value: configuration.isPressed)
    }
}

struct CabecaGrupo: View {
    @Environment(\.paleta) private var p
    let titulo: String
    let n: Int
    var cor: Color?

    var body: some View {
        HStack(spacing: 10) {
            Text(titulo).rotulo(p, cor: cor, tamanho: 10.5)
            Rectangle().fill(p.linha).frame(height: 1)
            Text(String(format: "%02d", n)).rotulo(p, cor: cor, tamanho: 10.5).monospacedDigit()
        }
        .padding(.horizontal, 10)
        .padding(.top, 14)
        .padding(.bottom, 4)
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(.isHeader)
    }
}

struct Vazio: View {
    @Environment(\.paleta) private var p
    let texto: String

    var body: some View {
        Text(texto).font(Fonte.serifa(20)).foregroundStyle(p.dim)
            .frame(maxWidth: .infinity, alignment: .center)
            .padding(.vertical, 28)
    }
}

struct LinhaSync: View {
    @Environment(Loja.self) private var loja
    @Environment(\.paleta) private var p
    var claro = false

    var body: some View {
        TimelineView(.periodic(from: .now, by: 5)) { ctx in
            let (texto, cor) = descricao(ctx.date)
            HStack(spacing: 7) {
                Circle().fill(cor).frame(width: 7, height: 7).shadow(color: cor, radius: 4)
                Text(texto).rotulo(p, cor: claro ? Color.hex(0xF1F0EC) : p.apagado, tamanho: 10).contentTransition(.opacity)
            }
            .accessibilityElement(children: .combine)
            .accessibilityIdentifier("sync")
        }
    }

    func descricao(_ agora: Date) -> (String, Color) {
        let fila = loja.painel.pendentes
        let verde = Color.hex(0x3CCB7F)
        switch loja.sync {
        case .offline: return ("offline · \(String(format: "%02d", fila)) na fila", p.acento)
        case .recusado: return ("token recusado", p.acento)
        case .erro(let codigo): return ("erro · \(codigo)", p.acento)
        case .sincronizando: return ("sincronizando", Color.hex(0xF5A623))
        case .nunca: return (fila > 0 ? "\(String(format: "%02d", fila)) na fila" : "local", p.apagado)
        case .ok(let quando):
            if fila > 0 { return ("\(String(format: "%02d", fila)) na fila", Color.hex(0xF5A623)) }
            let s = Int(agora.timeIntervalSince(quando))
            return ("sincronizado · \(s < 5 ? "agora" : s < 60 ? "há \(s) s" : "há \(s / 60) min")", verde)
        }
    }
}

struct Anel: View {
    let fracao: Double
    var cor: Color
    var espessura: CGFloat = 2.4

    var body: some View {
        ZStack {
            Circle().stroke(.primary.opacity(0.25), lineWidth: espessura)
            Circle().trim(from: 0, to: max(0, min(1, fracao))).stroke(cor, style: StrokeStyle(lineWidth: espessura, lineCap: .round)).rotationEffect(.degrees(-90))
        }
        .animation(.smooth(duration: 0.6), value: fracao)
    }
}

let diasSemanaCurto = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"]
let diasSemanaLongo = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"]
