import SwiftUI

struct Elastico {
    var v = 0.0
    var d = 0.0
    var alvo = 0.0

    init(_ alvo: Double = 0) { self.alvo = alvo }

    mutating func passo(_ dt: Double, _ k: Double = 40, _ a: Double = 7) {
        if Movimento.parado { v = alvo; d = 0; return }
        d += ((alvo - v) * k - d * a) * dt
        v += d * dt
    }
}

@MainActor
enum Movimento {
    static let semAnimacao = ProcessInfo.processInfo.arguments.contains("-anota-sem-animacao")
    static let emWidget = Bundle.main.bundlePath.hasSuffix(".appex")
    nonisolated static var parado: Bool { MainActor.assumeIsolated { semAnimacao || emWidget || UIAccessibility.isReduceMotionEnabled } }
}

extension Path {
    mutating func arco(_ cx: Double, _ cy: Double, _ rx: Double, _ ry: Double, _ de: Double, _ ate: Double, anti: Bool = false) {
        if isEmpty { move(to: pt(cx + cos(de) * rx, cy + sin(de) * ry)) }
        let t = CGAffineTransform(translationX: cx, y: cy).scaledBy(x: max(rx, 0.01), y: max(ry, 0.01))
        addArc(center: .zero, radius: 1, startAngle: .radians(de), endAngle: .radians(ate), clockwise: anti, transform: t)
    }

    static func elipse(_ cx: Double, _ cy: Double, _ rx: Double, _ ry: Double) -> Path {
        Path(ellipseIn: CGRect(x: cx - abs(rx), y: cy - abs(ry), width: abs(rx) * 2, height: abs(ry) * 2))
    }

    static func meia(_ cx: Double, _ cy: Double, _ rx: Double, _ ry: Double) -> Path {
        var p = Path()
        p.arco(cx, cy, rx, ry, 0, .pi)
        return p
    }

    static func poligono(_ ps: [CGPoint]) -> Path {
        var p = Path()
        p.addLines(ps)
        p.closeSubpath()
        return p
    }

    static func aberta(_ ps: [CGPoint]) -> Path {
        var p = Path()
        p.addLines(ps)
        return p
    }
}

func pt(_ x: Double, _ y: Double) -> CGPoint { CGPoint(x: x, y: y) }

@MainActor
final class Pena {
    private var g: GraphicsContext
    private var lote = Path()
    private var tem = false
    var cor = Cor.peca { willSet { if newValue != cor { descarregar() } } }
    var larg = 1.0 { willSet { if newValue != larg { descarregar() } } }
    var alfa = 1.0 { willSet { if newValue != alfa { descarregar() } } }
    var traco: [CGFloat] = [] { willSet { if newValue != traco { descarregar() } } }

    init(_ g: GraphicsContext) { self.g = g }

    func descarregar() {
        guard tem else { return }
        g.stroke(lote, with: .color(alfa == 1 ? cor : cor.opacity(max(0, alfa))), style: StrokeStyle(lineWidth: larg, lineJoin: .round, dash: traco))
        lote = Path()
        tem = false
    }

    func estilo(_ cor: Color, _ larg: Double, _ alfa: Double = 1) { self.cor = cor; self.larg = larg; self.alfa = alfa }

    func linha(_ a: CGPoint, _ b: CGPoint) {
        lote.move(to: a)
        lote.addLine(to: b)
        tem = true
    }

    func linha(_ x1: Double, _ y1: Double, _ x2: Double, _ y2: Double) { linha(pt(x1, y1), pt(x2, y2)) }

    func tracar(_ p: Path) {
        lote.addPath(p)
        tem = true
    }

    func encher(_ p: Path, _ cor: Color) {
        descarregar()
        g.fill(p, with: .color(alfa == 1 ? cor : cor.opacity(max(0, alfa))))
    }

    func area(_ ps: [CGPoint], _ cor: Color) { encher(.poligono(ps), cor) }

    func ponto(_ x: Double, _ y: Double, _ r: Double, _ cor: Color) { encher(.elipse(x, y, r, r), cor) }

    func recortar(_ p: Path, _ corpo: () -> Void) {
        descarregar()
        let antes = g
        g.clip(to: p)
        corpo()
        descarregar()
        g = antes
    }

    func mover(_ x: Double, _ y: Double, escala: Double, giro: Double = 0, _ corpo: () -> Void) {
        descarregar()
        let antes = g
        g.translateBy(x: x, y: y)
        if giro != 0 { g.rotate(by: .radians(giro)) }
        g.scaleBy(x: escala, y: escala)
        corpo()
        descarregar()
        g = antes
    }

    func texto(_ s: String, _ x: Double, _ y: Double, _ fonte: Font, _ cor: Color, ancora: UnitPoint = .leading, halo: Bool = false) {
        descarregar()
        if halo {
            let t = g.resolve(Text(s).font(fonte).foregroundStyle(Cor.papel))
            for (dx, dy) in [(-2.5, 0.0), (2.5, 0), (0, -2.5), (0, 2.5), (-2, -2), (2, 2), (-2, 2), (2, -2)] { g.draw(t, at: pt(x + dx, y + dy), anchor: ancora) }
        }
        g.draw(Text(s).font(fonte).foregroundStyle(cor), at: pt(x, y), anchor: ancora)
    }

    func simbolo(_ id: Int, _ x: Double, _ y: Double) -> CGRect {
        descarregar()
        guard let s = g.resolveSymbol(id: id) else { return .zero }
        g.draw(s, at: pt(x, y), anchor: .leading)
        return CGRect(x: x, y: y - s.size.height / 2, width: s.size.width, height: s.size.height)
    }

    func chamada(_ x: Double, _ y: Double, _ xm: Double, _ xf: Double, _ yf: Double, cor: Color = Cor.peca, larg: Double = 1) {
        estilo(cor, larg)
        tracar(.aberta([pt(x, y), pt(max(x, xm), y), pt(xf, yf)]))
    }
}

func espalhar(_ ys: [Double], _ min: Double, _ de: Double, _ ate: Double) -> [Double] {
    let ordem = ys.indices.sorted { ys[$0] == ys[$1] ? $0 < $1 : ys[$0] < ys[$1] }
    var r = ys
    var anterior = de - min
    for i in ordem { r[i] = Swift.max(ys[i], anterior + min); anterior = r[i] }
    var teto = ate
    for i in ordem.reversed() { r[i] = Swift.min(r[i], teto); teto = r[i] - min }
    return r
}

struct Rotulo: Equatable {
    enum Tom { case normal, agora, riscado }
    var id = ""
    var mono = ""
    var texto = ""
    var tom = Tom.normal
    var nomeEmCima = false
    var emLinha = false
    var umaLinha = false
}

@MainActor
class Peca {
    var rotulos: [Rotulo] = []
    var xRotulos: Double { 208 }
    var caixas: [Int: CGRect] = [:]
    var aoTocarRotulo: (String) -> Void = { _ in }
    private var ultimo: Double?

    func desenhar(_ p: Pena, _ W: Double, _ H: Double, _ dt: Double, _ s: Double) {}
    func tocar(_ q: CGPoint, _ tamanho: CGSize) {}

    final func quadro(_ g: GraphicsContext, _ t: CGSize, _ quando: Date) {
        let agora = quando.timeIntervalSinceReferenceDate
        let dt = min(0.04, max(0, agora - (ultimo ?? agora)))
        ultimo = agora
        let p = Pena(g)
        desenhar(p, t.width, t.height, dt, Movimento.parado ? 0 : agora.truncatingRemainder(dividingBy: 10000))
        p.descarregar()
    }

    final func toque(_ q: CGPoint, _ t: CGSize) {
        if let i = caixas.first(where: { $0.value.insetBy(dx: -10, dy: -9).contains(q) })?.key, i < rotulos.count, !rotulos[i].id.isEmpty { aoTocarRotulo(rotulos[i].id); return }
        tocar(q, t)
    }

    final func rotular(_ p: Pena, _ i: Int, _ y: Double) { caixas[i] = p.simbolo(i, xRotulos, y) }
}

struct PecaVista: View {
    let peca: Peca
    let rotulos: [Rotulo]
    let altura: Double
    let descricao: String
    @Environment(\.colorScheme) private var esquema
    @State private var visivel = true
    @State private var pulso = 0

    var body: some View {
        GeometryReader { geo in
            TimelineView(.animation(paused: !visivel || Movimento.parado)) { ctx in
                Canvas { [esquema] g, t in
                    _ = esquema
                    peca.quadro(g, t, ctx.date)
                } symbols: {
                    ForEach(Array(rotulos.enumerated()), id: \.offset) { i, r in
                        VistaRotulo(r: r).frame(maxWidth: max(10, geo.size.width - peca.xRotulos), alignment: .leading).fixedSize(horizontal: false, vertical: true).tag(i)
                    }
                }
            }
            .contentShape(Rectangle())
            .gesture(SpatialTapGesture().onEnded { peca.toque($0.location, geo.size); pulso += 1 })
        }
        .frame(height: altura)
        .sensoryFeedback(.selection, trigger: pulso)
        .onScrollVisibilityChange(threshold: 0.01) { visivel = $0 }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(descricao)
        .accessibilityChildren {
            ForEach(Array(rotulos.enumerated()), id: \.offset) { _, r in
                if r.id.isEmpty { Text("\(r.texto) \(r.mono)") } else { Button("\(r.texto) \(r.mono)") { peca.aoTocarRotulo(r.id) } }
            }
        }
    }
}

private struct VistaRotulo: View {
    let r: Rotulo

    var body: some View {
        let nome = Text(r.texto).font(r.emLinha ? Fonte.mono(13, .medium) : Fonte.sans(13)).foregroundStyle(r.tom == .riscado ? Cor.apoio : Cor.tinta)
            .strikethrough(r.tom == .riscado).lineLimit(r.umaLinha || r.emLinha ? 1 : 2)
        let mono = Text(r.mono).font(Fonte.mono(11, r.tom == .agora ? .medium : .regular)).tracking(0.44).textCase(.uppercase)
            .foregroundStyle(r.tom == .agora ? Cor.sinalTexto : Cor.apoio).lineLimit(1)
        if r.emLinha {
            HStack(alignment: .firstTextBaseline, spacing: 8) { mono; nome }
        } else {
            VStack(alignment: .leading, spacing: 0) {
                if r.nomeEmCima { nome; if !r.mono.isEmpty { mono } } else { if !r.mono.isEmpty { mono }; if !r.texto.isEmpty { nome } }
            }
        }
    }
}
