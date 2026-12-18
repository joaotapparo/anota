import AnotaKit
import SwiftUI

struct Grade: View {
    @Environment(\.paleta) private var p

    var body: some View {
        Canvas { ctx, tamanho in
            var caminho = Path()
            stride(from: 0, through: tamanho.width, by: 32).forEach { x in caminho.move(to: CGPoint(x: x, y: 0)); caminho.addLine(to: CGPoint(x: x, y: tamanho.height)) }
            stride(from: 0, through: tamanho.height, by: 32).forEach { y in caminho.move(to: CGPoint(x: 0, y: y)); caminho.addLine(to: CGPoint(x: tamanho.width, y: y)) }
            ctx.stroke(caminho, with: .color(p.dim.opacity(0.06)), lineWidth: 1)
        }
        .ignoresSafeArea()
        .allowsHitTesting(false)
    }
}

struct CursorBloco: View {
    @Environment(\.paleta) private var p
    @State private var aceso = true
    var largura: CGFloat = 22
    var altura: CGFloat = 40

    var body: some View {
        Rectangle().fill(p.acento).frame(width: largura, height: altura).opacity(aceso ? 1 : 0.2)
            .onAppear { withAnimation(.linear(duration: 0.01).delay(0.53).repeatForever(autoreverses: true)) { aceso = false } }
            .accessibilityHidden(true)
    }
}

struct Sobrelinha: View {
    @Environment(\.paleta) private var p
    let texto: String

    var body: some View {
        HStack(spacing: 10) {
            Rectangle().fill(p.acento).frame(width: 20, height: 1)
            Text(texto).rotulo(p).lineLimit(1)
        }
    }
}

struct TituloGrande: View {
    @Environment(\.paleta) private var p
    let texto: String

    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: 6) {
            Text(texto).font(Fonte.display(58)).tracking(-2.6).foregroundStyle(p.texto).lineLimit(1).minimumScaleFactor(0.6)
            CursorBloco(largura: 23, altura: 42)
        }
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(.isHeader)
    }
}

struct LinhaSync: View {
    @Environment(Loja.self) private var loja
    @Environment(\.paleta) private var p

    var body: some View {
        TimelineView(.periodic(from: .now, by: 5)) { ctx in
            let (texto, cor) = descricao(ctx.date)
            HStack(spacing: 8) {
                Rectangle().fill(cor).frame(width: 6, height: 6)
                    .overlay(Rectangle().stroke(cor, lineWidth: 1).scaleEffect(1.8).opacity(0.4))
                Text(texto).rotulo(p, cor: cor == p.ok ? p.dim : cor, tamanho: 9.5).contentTransition(.opacity)
                if loja.painel.pendentes > 0 {
                    HStack(spacing: 3) {
                        ForEach(0..<min(loja.painel.pendentes, 12), id: \.self) { _ in Rectangle().fill(p.perigo).frame(width: 5, height: 5).transition(.scale) }
                    }
                }
                Spacer()
                Text(loja.ilha ?? "são paulo").rotulo(p, cor: loja.ilha == nil ? p.apagado : p.acento, tamanho: 9.5).contentTransition(.opacity)
            }
            .frame(height: 30)
            .animation(.smooth, value: loja.ilha)
            .accessibilityElement(children: .combine)
            .accessibilityIdentifier("sync")
        }
    }

    private func descricao(_ agora: Date) -> (String, Color) {
        let fila = loja.painel.pendentes
        switch loja.sync {
        case .offline: return ("offline · \(String(format: "%02d", fila)) na fila", p.perigo)
        case .recusado: return ("token recusado", p.perigo)
        case .erro(let codigo): return ("erro · \(codigo)", p.perigo)
        case .sincronizando: return ("sincronizando", p.dim)
        case .nunca: return (fila > 0 ? "\(String(format: "%02d", fila)) na fila" : "local", p.dim)
        case .ok(let quando):
            if fila > 0 { return ("\(String(format: "%02d", fila)) na fila", p.dim) }
            let s = Int(agora.timeIntervalSince(quando))
            return ("sync ok · \(s < 5 ? "agora" : s < 60 ? "há \(s)s" : "há \(s / 60)min")", p.ok)
        }
    }
}

struct Segmentos: View {
    @Environment(\.paleta) private var p
    let feitas: Int
    let total: Int
    var altura: CGFloat = 4

    var body: some View {
        HStack(spacing: 3) {
            ForEach(0..<max(total, 1), id: \.self) { i in
                Rectangle().fill(i < feitas ? p.acento : p.linha).frame(height: altura)
            }
        }
        .animation(.smooth(duration: 0.5), value: feitas)
        .accessibilityElement()
        .accessibilityLabel("\(feitas) de \(total) feitas")
    }
}

struct CabecaGrupo: View {
    @Environment(\.paleta) private var p
    let titulo: String
    let n: Int
    var cor: Color?

    var body: some View {
        HStack(alignment: .lastTextBaseline, spacing: 8) {
            Text("##").font(Fonte.mono(10.5, .bold)).foregroundStyle(cor ?? p.acento)
            Text(titulo).rotulo(p, cor: cor ?? p.texto, tamanho: 10.5)
            Rectangle().fill(.clear).frame(height: 1).overlay(Line().stroke(p.linha2, style: StrokeStyle(lineWidth: 1, dash: [1, 2]))).frame(maxWidth: .infinity)
            Text(String(format: "%02d", n)).font(Fonte.mono(10.5, .medium)).foregroundStyle(p.dim).monospacedDigit()
        }
        .padding(.top, 14)
        .padding(.bottom, 4)
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(.isHeader)
    }
}

struct Line: Shape {
    func path(in r: CGRect) -> Path { Path { $0.move(to: CGPoint(x: 0, y: r.midY)); $0.addLine(to: CGPoint(x: r.maxX, y: r.midY)) } }
}

func horaLocal(_ iso: String?) -> String? {
    guard let iso, let ms = doIso(iso) else { return nil }
    let p = partesLocais(ms, offsetLocal())
    if p.hora == 0 && p.minuto == 0 { return nil }
    return String(format: "%02d:%02d", p.hora, p.minuto)
}

func quando(_ t: Tarefa) -> String { quando(dueAt: t.dueAt, pinned: t.pinned) }

func quando(dueAt: String?, pinned: Bool) -> String {
    guard let iso = dueAt, let ms = doIso(iso) else { return pinned ? "hoje" : "sem data" }
    let agora = agoraMs(), off = offsetLocal()
    let dias = Int((inicioDoDiaLocal(ms, off) - inicioDoDiaLocal(agora, off)) / msDia)
    let hora = horaLocal(iso).map { " · \($0)" } ?? ""
    switch dias {
    case 0: return "hoje\(hora)"
    case 1: return "amanhã\(hora)"
    case -1: return "ontem"
    case ..<(-1): return "há \(-dias) dias"
    default:
        let semana = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"][partesLocais(ms, off).diaSemana]
        return "\(semana) \(String(format: "%02d", partesLocais(ms, off).dia))\(hora)"
    }
}
