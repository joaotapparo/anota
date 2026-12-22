import AnotaKit
import SwiftUI

struct AguaCartao: View {
    @Environment(Loja.self) private var loja
    @Environment(\.paleta) private var p
    private let metas: [Double] = [1500, 2000, 2500, 3000]

    var body: some View {
        let a = loja.painel.agua
        VStack(alignment: .leading, spacing: 0) {
            HStack {
                Text("água · hoje").rotulo(p)
                Spacer()
                Text("\(Int((a.fracao * 100).rounded()))% da meta").rotulo(p, cor: a.fracao >= 1 ? p.ok : p.dim)
            }
            HStack(alignment: .lastTextBaseline, spacing: 10) {
                Text(litros(a.totalMl))
                    .font(Fonte.display(76)).tracking(-3.4).foregroundStyle(p.texto).monospacedDigit()
                    .contentTransition(.numericText(value: a.totalMl))
                    .accessibilityIdentifier("agua-total")
                VStack(alignment: .leading, spacing: 2) {
                    Text("litros").rotulo(p)
                    Text("de \(litros(a.metaMl))").rotulo(p)
                }
                Spacer()
            }
            .padding(.top, 4)
            Tracejado(fracao: a.fracao).frame(height: 4).padding(.top, 8)
            Ritmo(porHora: a.porHora).frame(height: 54).padding(.top, 18)
            HStack {
                numero("\(a.goles.count)", "copos")
                numero(a.ultimo?.hora ?? "--:--", "último")
                numero("\(a.serie)", "dias série")
                numero(litros(a.metaMl).replacingOccurrences(of: "0$", with: "", options: .regularExpression), "meta")
            }
            .padding(.top, 14)
            HStack(spacing: 8) {
                Button { loja.beber(copoMl) } label: {
                    Text("+ 250 ml").font(Fonte.mono(15, .medium)).frame(maxWidth: .infinity).frame(height: 50)
                        .foregroundStyle(p.noAcento).background(p.acento, in: Capsule())
                }
                .accessibilityLabel("Beber 250 ml")
                .accessibilityIdentifier("agua-beber")
                botaoRedondo(500)
                botaoRedondo(150)
            }
            .buttonStyle(.plain)
            .padding(.top, 16)
            if !a.goles.isEmpty {
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 6) {
                        ForEach(a.goles.reversed()) { g in
                            Button { loja.apagarGole(g) } label: {
                                HStack(spacing: 6) {
                                    Text(g.hora).foregroundStyle(p.texto)
                                    Text("\(Int(g.ml)) ml")
                                    Image(systemName: "xmark").font(.system(size: 8, weight: .bold))
                                }
                                .font(Fonte.mono(11, .medium)).foregroundStyle(p.dim)
                                .padding(.horizontal, 10).frame(height: 30)
                                .overlay(Capsule().stroke(p.linha2, lineWidth: 1))
                            }
                            .buttonStyle(.plain)
                            .accessibilityLabel("Apagar \(Int(g.ml)) ml das \(g.hora)")
                        }
                    }
                }
                .padding(.top, 12)
            }
            HStack(spacing: 6) {
                Text("meta").rotulo(p)
                ForEach(metas, id: \.self) { m in
                    let ativa = abs(a.metaMl - m) < 1
                    Button { loja.definirMetaAgua(m) } label: {
                        Text(String(format: "%.1f", m / 1000).replacingOccurrences(of: ".", with: ","))
                            .font(Fonte.mono(11, .medium)).padding(.horizontal, 10).frame(height: 26)
                            .foregroundStyle(ativa ? p.fundo : p.dim)
                            .background(ativa ? p.texto : p.painel, in: RoundedRectangle(cornerRadius: 6))
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel("Meta de \(String(format: "%.1f", m / 1000)) litros")
                    .accessibilityAddTraits(ativa ? .isSelected : [])
                }
                Spacer()
            }
            .padding(.top, 12)
        }
        .padding(.top, 14)
        .padding(.bottom, 22)
        .overlay(alignment: .bottom) { Rectangle().fill(p.linha).frame(height: 1) }
        .sensoryFeedback(.impact(weight: .light), trigger: a.goles.count)
        .animation(.smooth, value: a)
    }

    private func numero(_ valor: String, _ legenda: String) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(valor).font(Fonte.display(24, .regular)).foregroundStyle(p.texto).monospacedDigit()
            Text(legenda).rotulo(p, tamanho: 9)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private func botaoRedondo(_ ml: Double) -> some View {
        Button { loja.beber(ml) } label: {
            Text("+\(Int(ml))").font(Fonte.mono(13, .medium)).foregroundStyle(p.texto)
                .frame(width: 50, height: 50).overlay(Circle().stroke(p.linha2, lineWidth: 1))
        }
        .accessibilityLabel("Beber \(Int(ml)) ml")
    }
}

private struct Tracejado: View {
    @Environment(\.paleta) private var p
    let fracao: Double
    private let n = 30

    var body: some View {
        HStack(spacing: 3) {
            ForEach(0..<n, id: \.self) { i in
                Capsule().fill(Double(i) < fracao * Double(n) ? p.acento : p.linha2)
            }
        }
        .accessibilityHidden(true)
    }
}

private struct Ritmo: View {
    @Environment(\.paleta) private var p
    let porHora: [Double]

    var body: some View {
        let horas = Array(porHora[6...23])
        let maior = max(horas.max() ?? 0, 1)
        let agora = Calendar.current.component(.hour, from: .now)
        VStack(spacing: 4) {
            HStack(alignment: .bottom, spacing: 3) {
                ForEach(Array(horas.enumerated()), id: \.offset) { i, ml in
                    RoundedRectangle(cornerRadius: 1.5)
                        .fill(ml > 0 ? p.acento : (i + 6 == agora ? p.texto.opacity(0.5) : p.linha))
                        .frame(height: ml > 0 ? max(6, 40 * ml / maior) : (i + 6 == agora ? 40 : 3))
                }
            }
            .frame(maxHeight: .infinity, alignment: .bottom)
            HStack {
                ForEach(["06", "10", "14", "18", "23"], id: \.self) { h in
                    Text("\(h):00").font(Fonte.mono(8)).foregroundStyle(p.apagado)
                    if h != "23" { Spacer() }
                }
            }
        }
        .accessibilityHidden(true)
    }
}
