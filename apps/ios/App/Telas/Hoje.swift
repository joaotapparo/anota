import AnotaKit
import SwiftUI

struct HojeTela: View {
    @Environment(Loja.self) private var loja
    @Environment(\.paleta) private var p
    let painel: Painel

    var body: some View {
        let h = painel.hoje
        let habitos = painel.habitos.filter(\.cabe)
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                HStack(alignment: .center) {
                    VStack(alignment: .leading, spacing: 2) {
                        Text(saudacao()).rotulo(p, tamanho: 10.5)
                        Text(dataLonga()).font(Fonte.sans(22, .medium)).tracking(-0.7).foregroundStyle(p.texto)
                    }
                    Spacer()
                    HStack(spacing: 6) {
                        Bolha(icone: "magnifyingglass", rotulo: "Buscar", id: "abrir-busca") { loja.buscando = true }
                        Bolha(icone: "calendar", rotulo: "Tarefas de hoje") { loja.vista = .hoje; loja.aba = .tarefas }
                        Bolha(icone: "bell", rotulo: "Ajustes", id: "abrir-ajustes") { loja.ajustes = true }
                    }
                }
                .padding(.horizontal, 22)
                .padding(.top, 10)

                LinhaSync().padding(.horizontal, 22).padding(.top, 8)

                ZStack(alignment: .bottomTrailing) {
                    Espiral(feitas: h.feitas.count, total: max(h.total, 1))
                        .frame(width: 250, height: 250)
                        .offset(x: -64, y: -26)
                        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                    VStack(alignment: .trailing, spacing: 6) {
                        Text(numeral(h.abertas.count)).font(Fonte.sans(150, .ultraLight)).padding(.vertical, -20).foregroundStyle(p.texto)
                            .contentTransition(.numericText(value: Double(h.abertas.count))).monospacedDigit()
                        Text(h.abertas.count == 1 ? "coisa hoje" : "coisas hoje").font(Fonte.sans(17)).foregroundStyle(p.texto)
                    }
                    .padding(.trailing, 22)
                    .padding(.bottom, 6)
                }
                .frame(height: 196)
                .clipped()
                .padding(.top, 6)
                .animation(.smooth, value: h.abertas.count)

                Tracos(fracao: h.total == 0 ? 0 : Double(h.feitas.count) / Double(h.total)).padding(.horizontal, 22).padding(.top, 14)
                HStack {
                    Text(h.atrasadas.isEmpty ? "0" : "\(h.atrasadas.count) atrasada\(h.atrasadas.count == 1 ? "" : "s")")
                        .foregroundStyle(h.atrasadas.isEmpty ? p.apagado : p.acento)
                    Spacer()
                    HStack(spacing: 4) {
                        Text("\(h.feitas.count)/\(h.total)").accessibilityIdentifier("andamento")
                        Text("feitas")
                    }
                }
                .font(Fonte.mono(10.5)).foregroundStyle(p.apagado)
                .padding(.horizontal, 22).padding(.top, 8)

                CartaoAgora().padding(.horizontal, 18).padding(.top, 18)

                HStack {
                    Text("Próximas").font(Fonte.sans(19, .medium)).tracking(-0.4).foregroundStyle(p.texto)
                    Spacer()
                    Button("Tarefas") { loja.vista = .hoje; loja.aba = .tarefas }
                        .font(Fonte.sans(13)).foregroundStyle(p.texto)
                        .padding(.horizontal, 14).padding(.vertical, 7)
                        .overlay(Capsule().strokeBorder(p.texto, lineWidth: 1.5))
                        .buttonStyle(Mola())
                }
                .padding(.horizontal, 22).padding(.top, 18).padding(.bottom, 6)

                VStack(spacing: 0) {
                    if h.total == 0 { Vazio(texto: "nada para hoje. toque no + para anotar") }
                    ForEach(Array(h.abertas.prefix(6))) { t in LinhaProxima(t: t, atrasada: h.atrasadas.contains(t)) }
                    ForEach(Array(h.feitas.prefix(3))) { t in LinhaProxima(t: t, atrasada: false) }
                }
                .padding(.horizontal, 12)

                HStack(spacing: 6) {
                    Ladrilho(icone: "drop", valor: litros(painel.agua.totalMl), legenda: "litros", estilo: .escuro) { loja.aba = .corpo }

                    Ladrilho(icone: "waveform.path.ecg", valor: "\(habitos.filter(\.feito).count)/\(habitos.count)", legenda: "hábitos", estilo: .sinal) { loja.aba = .corpo }
                    Ladrilho(icone: "tray", valor: String(format: "%02d", painel.inbox.count), legenda: "na inbox", estilo: .contorno) { loja.vista = .inbox; loja.aba = .tarefas }
                }
                .padding(.horizontal, 18)
                .padding(.top, 12)

                Button { loja.semanaAberta = true } label: {
                    HStack {
                        Text("Sua semana").font(Fonte.sans(15, .medium))
                        Spacer()
                        Text(Calendar.current.component(.weekday, from: .now) == 1 ? "fechou hoje" : "até agora").rotulo(p, cor: p.dim, tamanho: 10)
                        Image(systemName: "arrow.up.right").font(.system(size: 13))
                    }
                    .foregroundStyle(p.texto).padding(.horizontal, 16).frame(minHeight: 52).cartao(p)
                }
                .buttonStyle(Mola(escala: 0.97))
                .padding(.horizontal, 18).padding(.top, 6)
                .accessibilityIdentifier("abrir-semana")
            }
            .padding(.bottom, 130)
        }
        .scrollIndicators(.hidden)
    }

    private func numeral(_ n: Int) -> AttributedString {
        var texto = AttributedString("\(n)")
        texto[texto.startIndex..<texto.characters.index(before: texto.endIndex)].kern = -12
        return texto
    }

    private func saudacao() -> String {
        let hora = Calendar.current.component(.hour, from: .now)
        return hora < 6 ? "boa madrugada" : hora < 12 ? "bom dia" : hora < 18 ? "boa tarde" : "boa noite"
    }

    private func dataLonga() -> String {
        let c = Calendar.current.dateComponents([.weekday, .day], from: .now)
        let nome = diasSemanaLongo[(c.weekday ?? 1) - 1]
        return "\(nome.prefix(1).uppercased())\(nome.dropFirst()), \(c.day ?? 1)"
    }
}

struct LinhaProxima: View {
    @Environment(Loja.self) private var loja
    @Environment(\.paleta) private var p
    let t: Tarefa
    let atrasada: Bool

    var body: some View {
        HStack(spacing: 10) {
            CaixaRedonda(t: t)
            VStack(alignment: .leading, spacing: 1) {
                Text(t.title).font(Fonte.sans(15)).foregroundStyle(t.feita ? p.apagado : p.texto)
                    .strikethrough(t.feita, color: p.apagado).lineLimit(1)
                if atrasada { Text(quando(t)).rotulo(p, cor: p.acento, tamanho: 10) }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            if let h = horaLocal(t.dueAt), !atrasada { Text(h).font(Fonte.mono(12)).foregroundStyle(p.dim).monospacedDigit() }
        }
        .padding(.horizontal, 10).padding(.vertical, 5)
        .contentShape(Rectangle())
        .onTapGesture { loja.foco = t.id }
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("tarefa")
        .accessibilityValue(t.feita ? "feita" : "aberta")
    }
}

struct CaixaRedonda: View {
    @Environment(Loja.self) private var loja
    @Environment(\.paleta) private var p
    let t: Tarefa

    var body: some View {
        Button { loja.alternar(t) } label: {
            ZStack {
                Circle().fill(t.feita ? p.acento : .clear).frame(width: 22, height: 22)
                    .overlay(Circle().strokeBorder(t.feita ? p.acento : p.texto, lineWidth: 1.5))
                    .scaleEffect(t.feita ? 1.1 : 1)
                Image(systemName: "checkmark").font(.system(size: 10, weight: .bold)).foregroundStyle(.white)
                    .scaleEffect(t.feita ? 1 : 0.2).opacity(t.feita ? 1 : 0)
            }
            .frame(width: 40, height: 40)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .animation(.spring(duration: 0.4, bounce: 0.5), value: t.feita)
        .sensoryFeedback(.success, trigger: t.feita) { _, novo in novo }
        .accessibilityLabel(t.feita ? "Reabrir \(t.title)" : "Concluir \(t.title)")
        .accessibilityIdentifier("caixa")
    }
}

struct Ladrilho: View {
    @Environment(\.paleta) private var p
    enum Estilo { case escuro, sinal, contorno }
    let icone: String
    let valor: String
    let legenda: String
    let estilo: Estilo
    let acao: () -> Void

    var body: some View {
        Button(action: acao) {
            VStack(alignment: .leading, spacing: 2) {
                Image(systemName: icone).font(.system(size: 17))
                Spacer(minLength: 0)
                Text(valor).font(Fonte.sans(24, .medium)).tracking(-1).monospacedDigit().contentTransition(.numericText())
                Text(legenda).font(Fonte.sans(12))
            }
            .foregroundStyle(estilo == .escuro ? p.fundo : estilo == .sinal ? p.noAcento : p.texto)
            .padding(12)
            .frame(maxWidth: .infinity, minHeight: 104, maxHeight: 104, alignment: .leading)
            .background {
                let forma = RoundedRectangle(cornerRadius: 18, style: .continuous)
                switch estilo {
                case .escuro: forma.fill(p.texto)
                case .sinal: forma.fill(p.acento)
                case .contorno: forma.strokeBorder(p.texto, lineWidth: 1.5)
                }
            }
        }
        .buttonStyle(Mola(escala: 0.94))
        .accessibilityElement(children: .combine)
    }
}

struct Espiral: View {
    @Environment(\.paleta) private var p
    let feitas: Int
    let total: Int

    var body: some View {
        TimelineView(.animation) { ctx in
            let t = ctx.date.timeIntervalSinceReferenceDate
            Canvas { g, tamanho in
                let c = CGPoint(x: tamanho.width / 2, y: tamanho.height / 2)
                let n = 90, acesos = Int(Double(n) * Double(feitas) / Double(total))
                for i in 0..<n {
                    let f = Double(i) / Double(n)
                    let ang = f * .pi * 7 + t * 0.25
                    let raio = 8 + f * Double(tamanho.width) * 0.46
                    let x = c.x + CGFloat(cos(ang) * raio), y = c.y + CGFloat(sin(ang) * raio)
                    let r = CGFloat(1 + f * 2.2)
                    let aceso = i >= n - acesos
                    g.fill(Path(ellipseIn: CGRect(x: x - r, y: y - r, width: r * 2, height: r * 2)),
                           with: .color(aceso ? p.acento : p.texto.opacity(0.14 + f * 0.25)))
                }
            }
        }
        .accessibilityHidden(true)
    }
}
