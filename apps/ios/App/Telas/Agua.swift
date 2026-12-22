import AnotaKit
import SwiftUI

struct Onda: View {
    let nivel: Double
    let cor: Color
    var amplitude: CGFloat = 4
    @State private var de = 0.0
    @State private var para = 0.0
    @State private var inicio = Date.distantPast

    var body: some View {
        TimelineView(.animation) { ctx in
            let s = ctx.date.timeIntervalSinceReferenceDate
            let k = min(1, max(0, ctx.date.timeIntervalSince(inicio) / 1.2))
            let atual = de + (para - de) * (1 - exp(-6 * k) * cos(9 * k))
            Canvas { g, tamanho in
                let y0 = tamanho.height * (1 - CGFloat(atual))
                var c = Path()
                c.move(to: CGPoint(x: 0, y: tamanho.height))
                var x: CGFloat = 0
                while x <= tamanho.width {
                    let y = y0 + sin(x / 28 + CGFloat(s) * 2.2) * amplitude + sin(x / 13 - CGFloat(s) * 3) * amplitude * 0.4
                    c.addLine(to: CGPoint(x: x, y: y))
                    x += 4
                }
                c.addLine(to: CGPoint(x: tamanho.width, y: tamanho.height))
                c.closeSubpath()
                g.fill(c, with: .color(cor))
            }
        }
        .onAppear { de = 0; para = nivel; inicio = .now }
        .onChange(of: nivel) { _, novo in
            let k = min(1, max(0, Date.now.timeIntervalSince(inicio) / 1.2))
            de = de + (para - de) * (1 - exp(-6 * k) * cos(9 * k))
            para = novo
            inicio = .now
        }
        .accessibilityHidden(true)
    }
}

struct AguaFaixa: View {
    @Environment(Loja.self) private var loja
    @Environment(\.paleta) private var p
    var body: some View {
        let a = loja.painel.agua
        ZStack(alignment: .bottomLeading) {
            Color.hex(0xDCD9D2)
            Onda(nivel: a.fracao, cor: p.acento)
            HStack(alignment: .bottom) {
                VStack(alignment: .leading, spacing: 0) {
                    Text("água").rotulo(p, cor: p.texto, tamanho: 10.5)
                    Text(litros(a.totalMl)).font(Fonte.sans(56, .light)).tracking(-3.9).foregroundStyle(p.texto).monospacedDigit()
                        .contentTransition(.numericText(value: a.totalMl))
                        .accessibilityIdentifier("agua-total")
                    Text("de \(litros(a.metaMl)) l · \(Int((a.fracao * 100).rounded()))%").font(Fonte.sans(13)).foregroundStyle(p.texto).padding(.top, 4)
                }
                Spacer()
                Button { loja.beber(copoMl) } label: {
                    Text("+250").font(Fonte.mono(14, .medium)).foregroundStyle(p.fundo)
                        .frame(width: 64, height: 64).background(p.texto, in: Circle())
                }
                .buttonStyle(Mola(escala: 0.85))
                .accessibilityLabel("Beber 250 ml")
                .accessibilityIdentifier("agua-beber")
            }
            .padding(.horizontal, 16).padding(.vertical, 14)
        }
        .frame(height: 132)
        .clipShape(RoundedRectangle(cornerRadius: 22, style: .continuous))
        .contentShape(RoundedRectangle(cornerRadius: 22, style: .continuous))
        .onTapGesture { loja.aguaAberta = true }
        .sensoryFeedback(.impact(weight: .light), trigger: a.goles.count)
        .animation(.smooth, value: a.totalMl)
    }
}

struct AguaTela: View {
    @Environment(Loja.self) private var loja
    @Environment(\.paleta) private var p
    @Environment(\.dismiss) private var fechar
    private let metas: [Double] = [1500, 2000, 2500, 3000]

    var body: some View {
        let a = loja.painel.agua
        let nivel = max(0.06, a.fracao)
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                ZStack(alignment: .bottomLeading) {
                    p.acento.opacity(0.14)
                    Onda(nivel: nivel, cor: p.acento, amplitude: 7)
                    VStack(alignment: .leading, spacing: 0) {
                        HStack {
                            Button { fechar() } label: { Image(systemName: "arrow.left").font(.system(size: 18)) }
                                .accessibilityLabel("Voltar")
                            Spacer()
                            Text("Água").font(Fonte.sans(19, .medium))
                            Spacer()
                            Color.clear.frame(width: 18, height: 18)
                        }
                        .foregroundStyle(p.texto)
                        .padding(.top, 22)
                        Spacer()
                        HStack(alignment: .lastTextBaseline, spacing: 10) {
                            Text(litros(a.totalMl)).font(Fonte.sans(96, .ultraLight)).tracking(-7).monospacedDigit()
                                .contentTransition(.numericText(value: a.totalMl))
                                .accessibilityIdentifier("agua-total-detalhe")
                            Text("litros\nde \(litros(a.metaMl))").font(Fonte.sans(15)).lineSpacing(2)
                        }
                        .foregroundStyle(nivel > 0.35 ? p.noAcento : p.texto)
                    }
                    .padding(.horizontal, 22).padding(.bottom, 22)
                }
                .frame(height: 340)

                VStack(alignment: .leading, spacing: 0) {
                    HStack(alignment: .lastTextBaseline, spacing: 4) {
                        Label("Ritmo", systemImage: "drop").font(Fonte.sans(17, .medium)).foregroundStyle(p.texto)
                        Spacer()
                        Text("\(Int((a.fracao * 100).rounded()))").font(Fonte.sans(28, .light)).foregroundStyle(p.texto).monospacedDigit()
                        Text("% da meta").font(Fonte.sans(12)).foregroundStyle(p.dim)
                    }
                    Ritmo(porHora: a.porHora).frame(height: 110).padding(.top, 14)
                    HStack {
                        numero("\(a.goles.count)", "copos")
                        numero(a.ultimo?.hora ?? "--:--", "último")
                        numero("\(a.serie)", "dias série")
                        numero(String(format: "%.1f", a.metaMl / 1000).replacingOccurrences(of: ".", with: ","), "meta")
                    }
                    .padding(.top, 16)

                    HStack(spacing: 8) {
                        Button { loja.beber(copoMl) } label: {
                            Text("+ 250 ml").font(Fonte.sans(16, .medium)).foregroundStyle(p.noAcento)
                                .frame(maxWidth: .infinity, minHeight: 56).background(p.acento, in: Capsule())
                        }
                        .buttonStyle(Mola(escala: 0.96))
                        .accessibilityLabel("Beber 250 ml")
                        .accessibilityIdentifier("agua-beber-detalhe")
                        redondo(500)
                        redondo(150)
                    }
                    .padding(.top, 18)

                    if !a.goles.isEmpty {
                        Text("goles de hoje").rotulo(p, tamanho: 10).padding(.top, 18).padding(.bottom, 6)
                        FluxoChips(espaco: 6) {
                            ForEach(a.goles.reversed()) { g in
                                Button { loja.apagarGole(g) } label: {
                                    HStack(spacing: 6) {
                                        Text(g.hora).foregroundStyle(p.texto)
                                        Text("\(Int(g.ml)) ml").foregroundStyle(p.dim)
                                        Image(systemName: "xmark").font(.system(size: 8, weight: .bold)).foregroundStyle(p.apagado)
                                    }
                                    .font(Fonte.mono(11, .medium))
                                    .padding(.horizontal, 10).frame(height: 30)
                                    .background(p.chip, in: Capsule())
                                }
                                .buttonStyle(.plain)
                                .accessibilityLabel("Apagar \(Int(g.ml)) ml das \(g.hora)")
                            }
                        }
                    }

                    Campo(rotulo: "meta", centro: true) {
                        HStack(spacing: 5) {
                            ForEach(metas, id: \.self) { m in
                                let ativa = abs(a.metaMl - m) < 1
                                Chip(texto: String(format: "%.1f", m / 1000).replacingOccurrences(of: ".", with: ",") + " l", ligado: ativa, id: "meta-\(Int(m))", rotulo: "Meta de \(String(format: "%.1f", m / 1000)) litros") { loja.definirMetaAgua(m) }
                            }
                        }
                    }
                    .padding(.top, 6)
                }
                .padding(.horizontal, 22).padding(.top, 20).padding(.bottom, 40)
            }
        }
        .scrollIndicators(.hidden)
        .sensoryFeedback(.impact(weight: .light), trigger: a.goles.count)
        .animation(.smooth, value: a)
    }

    private func numero(_ valor: String, _ legenda: String) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(valor).font(Fonte.sans(22)).foregroundStyle(p.texto).monospacedDigit()
            Text(legenda).font(Fonte.sans(12)).foregroundStyle(p.dim)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private func redondo(_ ml: Double) -> some View {
        Button { loja.beber(ml) } label: {
            Text("+\(Int(ml))").font(Fonte.mono(13, .medium)).foregroundStyle(p.texto)
                .frame(width: 56, height: 56).overlay(Circle().strokeBorder(p.texto, lineWidth: 1.5))
        }
        .buttonStyle(Mola())
        .accessibilityLabel("Beber \(Int(ml)) ml")
    }
}

private struct Ritmo: View {
    @Environment(\.paleta) private var p
    let porHora: [Double]

    var body: some View {
        let horas = Array(porHora[6...23])
        let maior = max(horas.max() ?? 0, 1)
        let agora = Calendar.current.component(.hour, from: .now)
        VStack(spacing: 6) {
            HStack(alignment: .bottom, spacing: 4) {
                ForEach(Array(horas.enumerated()), id: \.offset) { i, ml in
                    RoundedRectangle(cornerRadius: 3, style: .continuous)
                        .fill(ml > 0 ? p.acento : (i + 6 == agora ? p.texto.opacity(0.55) : Color.hex(0xD3D0C9)))
                        .frame(height: ml > 0 ? max(8, 92 * ml / maior) : (i + 6 == agora ? 92 : 4))
                }
            }
            .frame(maxHeight: .infinity, alignment: .bottom)
            HStack {
                ForEach(["06", "10", "14", "18", "22"], id: \.self) { h in
                    Text("\(h):00").font(Fonte.mono(9)).foregroundStyle(p.apagado)
                    if h != "22" { Spacer() }
                }
            }
        }
        .accessibilityHidden(true)
    }
}
