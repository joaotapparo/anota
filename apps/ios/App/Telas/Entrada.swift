import AnotaKit
import SwiftUI

struct AcessoTela: View {
    @Environment(Loja.self) private var loja
    @State private var url = UserDefaults.standard.string(forKey: "anota.url") ?? "https://"
    @State private var token = ""
    @State private var erro = ""
    @State private var ocupado = false

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                Text(justo: "anota", -9.3).font(Fonte.sans(116, .ultraLight)).foregroundStyle(Cor.tinta).lineLimit(1).fixedSize().frame(height: 93).padding(.leading, -6).padding(.top, 40).accessibilityAddTraits(.isHeader)
                Frase("seu dia, num lugar só").padding(.top, 22)
                Prancheta().frame(height: 300)
                Mono("servidor").padding(.top, 8)
                TextField("", text: $url).font(Fonte.mono(13)).foregroundStyle(Cor.tinta).keyboardType(.URL).textContentType(.URL).textInputAutocapitalization(.never).autocorrectionDisabled()
                    .frame(minHeight: 44).overlay(alignment: .bottom) { Rectangle().fill(Cor.linha).frame(height: 1) }.accessibilityIdentifier("acesso-url").accessibilityLabel("Endereço do servidor")
                Mono("seu token").padding(.top, 20).padding(.bottom, 12)
                CampoCapsula(valido: !ocupado, id: "acesso-entrar", rotulo: ocupado ? "Conectando" : "Entrar", acao: entrar) {
                    SecureField("", text: $token, prompt: Text("cole o token").foregroundStyle(Cor.apoio)).textInputAutocapitalization(.never).autocorrectionDisabled().submitLabel(.go).onSubmit(entrar).accessibilityIdentifier("acesso-token")
                }
                Mono(erro.isEmpty ? (ocupado ? "conectando" : "fica guardado neste iphone") : erro, 11, cor: erro.isEmpty ? Cor.apoio : Cor.sinalTexto).padding(.top, 14).accessibilityLabel(erro.isEmpty ? "fica guardado neste iPhone" : erro).accessibilityIdentifier("acesso-erro")
            }
            .padding(.horizontal, 20).padding(.bottom, 40)
        }
        .scrollIndicators(.hidden).scrollBounceBehavior(.basedOnSize).scrollDismissesKeyboard(.interactively)
    }

    private func entrar() {
        let limpo = token.trimmingCharacters(in: .whitespaces)
        guard !ocupado else { return }
        guard !limpo.isEmpty else { erro = "cole o token para entrar"; return }
        guard let endereco = URL(string: url.trimmingCharacters(in: .whitespaces)), endereco.host() != nil else { erro = "endereço inválido"; return }
        ocupado = true
        erro = ""
        token = ""
        Task {
            if let falha = await loja.conectar(url: endereco, token: limpo) { erro = falha; token = limpo }
            ocupado = false
        }
    }
}

@MainActor
private final class MotorAbertura {
    var inicio: Double?
    var voo: Double?
    var acabou = false
}

struct Abertura: View {
    @Environment(Loja.self) private var loja
    @State private var motor = MotorAbertura()
    @State private var partiu = false
    @State private var mostra = 0

    private var chamadas: [(String, String, String, Bool)] {
        var l: [(String, String, String, Bool)] = []
        if let t = loja.proxima { l.append(("tarefas", t.title, t.atrasada ? "atrasada" : minutoDe(t).map(horaCheia) ?? duracao(loja.quadro.leva(t)), t.atrasada)) } else { l.append(("tarefas", "tudo feito", "por hoje", false)) }
        l.append(("corpo", "\(litros(loja.painel.agua.totalMl)) l", "de \(litros(loja.painel.agua.metaMl))", false))
        if !loja.dinheiro.contas.isEmpty { l.append(("dinheiro", inteirosComSinal(loja.mesFinanceiro.saldoTotalCents), "reais em conta", loja.mesFinanceiro.saldoTotalCents < 0)) }
        return l
    }

    private var faltam: Int { loja.painel.hoje.abertas.count + loja.painel.habitos.filter { $0.cabe && !$0.feito }.count }

    var body: some View {
        GeometryReader { geo in
            let topo = Double(geo.safeAreaInsets.top), baixo = Double(geo.safeAreaInsets.bottom), W = Double(geo.size.width), H = Double(geo.size.height) + topo + baixo, cx = W * 0.4, cy = H * 0.36, esc = min(H * 0.3, W * 0.36), xr = cx + esc * 0.8, ys = [cy - esc * 0.86, cy, cy + esc * 0.8]
            let hora = partesLocais(agoraMs(), offsetLocal())
            ZStack(alignment: .topLeading) {
                Cor.papel.opacity(partiu ? 0 : 1).animation(.easeOut(duration: 0.45).delay(0.12), value: partiu)
                TimelineView(.animation) { ctx in
                    Canvas { g, t in desenhar(g, W, H, cx, cy, esc, xr, ys, baixo: baixo, ctx.date.timeIntervalSinceReferenceDate) }
                }
                Group {
                    Mono("\(diasSemanaLongo[hora.diaSemana]) \(String(format: "%02d.%02d", hora.dia, hora.mes)) · \(horaCheia(hora.hora * 60 + hora.minuto))").offset(x: 20, y: topo + 18)
                    ForEach(Array(chamadas.enumerated()), id: \.offset) { i, c in
                        VStack(alignment: .leading, spacing: 1) {
                            Mono(c.0, 11)
                            Text(c.1).font(Fonte.sans(17, .medium)).tracking(-0.3).foregroundStyle(Cor.tinta).lineLimit(3)
                            Text(c.2).font(Fonte.sans(13)).foregroundStyle(c.3 ? Cor.sinalTexto : Cor.apoio)
                        }
                        .frame(width: max(60, W - xr - 26), alignment: .leading)
                        .opacity(mostra > i + 1 ? 1 : 0).offset(x: xr + 10 - (mostra > i + 1 ? 0 : 8), y: ys[i] - 8)
                    }
                    HStack(alignment: .bottom, spacing: 12) {
                        Text(justo: mostra > 0 ? "\(faltam)" : "0", -8).font(Fonte.sans(116, .ultraLight)).monospacedDigit().foregroundStyle(Cor.tinta).fixedSize().frame(height: 93).contentTransition(.numericText(value: Double(mostra > 0 ? faltam : 0)))
                        Mono(faltam == 1 ? "coisa\npara hoje" : "coisas\npara hoje")
                    }
                    .offset(x: 14, y: cy + esc * 1.62)
                    Text(hora.hora < 12 ? "bom dia" : hora.hora < 18 ? "boa tarde" : "boa noite").font(Fonte.serifa(34)).foregroundStyle(Cor.tinta).offset(x: 20, y: H - 116)
                    Mono("toque para pular", 11).frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottomTrailing).padding(.trailing, 20).padding(.bottom, 30)
                }
                .opacity(partiu ? 0 : 1).animation(.easeOut(duration: 0.22), value: partiu)
            }
            .frame(width: W, height: H).offset(y: -topo)
        }
        .contentShape(Rectangle()).onTapGesture { partir() }
        .accessibilityElement(children: .ignore).accessibilityLabel("Abrindo o Anota. \(plural(faltam, "coisa", "coisas")) para hoje.").accessibilityAddTraits(.isButton)
        .task {
            withAnimation(.smooth(duration: 1.2).delay(0.2)) { mostra = 1 }
            for i in 0..<3 {
                try? await Task.sleep(for: .milliseconds(i == 0 ? 1450 : 160))
                withAnimation(.spring(duration: 0.5, bounce: 0.3)) { mostra = i + 2 }
            }
            try? await Task.sleep(for: .milliseconds(950))
            partir()
        }
    }

    private func partir() {
        guard !partiu else { return }
        partiu = true
        motor.voo = Date.now.timeIntervalSinceReferenceDate
        Task {
            try? await Task.sleep(for: .milliseconds(820))
            loja.abrindo = false
        }
    }

    private func desenhar(_ g: GraphicsContext, _ W: Double, _ H: Double, _ cx: Double, _ cy: Double, _ esc: Double, _ xr: Double, _ ys: [Double], baixo: Double, _ agora: Double) {
        let ini = motor.inicio ?? agora
        motor.inicio = ini
        func faixa(_ t: Double, _ a: Double, _ b: Double) -> Double { max(0, min(1, (t - a) / (b - a))) }
        func suave(_ x: Double) -> Double { x * x * (3 - 2 * x) }
        func freia(_ x: Double) -> Double { 1 - pow(1 - x, 3) }
        let t = agora - ini, voo = motor.voo.map { agora - $0 }, some = voo.map { 1 - faixa($0, 0, 0.28) } ?? 1, v = voo.map { suave(faixa($0, 0.04, 0.8)) } ?? 0
        let p = Pena(g)
        if some > 0 {
            let k = freia(faixa(t, 0, 0.6))
            p.estilo(Cor.apagado, 1, some)
            p.traco = [5, 5]
            p.linha(cx, cy - esc * 0.95 * k, cx, cy + esc * 1.12 * k)
            p.linha(cx - esc * 0.9 * k, cy, cx + esc * 0.9 * k, cy)
            p.traco = []
            for (i, r) in [0.72, 0.8, 1].enumerated() {
                var a = Path()
                a.arco(cx, cy, r * esc, r * esc, -.pi / 2, -.pi / 2 + .pi * 2 * suave(faixa(t, 0.05 + Double(i) * 0.1, 0.75 + Double(i) * 0.1)))
                p.tracar(a)
            }
            let y = H - 56.5
            p.estilo(Cor.tinta, 1, some)
            p.linha(20, y, 20 + (W - 40) * freia(faixa(t, 0, 0.7)), y)
            p.ponto(20 + (W - 40) * freia(faixa(t, 0, 2.4)), y, 5, Cor.sinal)
        }
        let lx = W / 2, ly = H - baixo - 78 + 31, X = cx + (lx - cx) * v, Y = cy + (ly - cy) * v - sin(v * .pi) * 26, E = esc * pow(24 / esc, v), ry = 0.2 + sin(t * 0.9) * 0.14 + v * .pi * 2
        p.alfa = 1
        let pontas = DesenhoEstrela.desenhar(p, X, Y, E, ry, traca: faixa(t, 0.25, 1.15), risca: faixa(t, 0.85, 1.6), enche: faixa(t, 1.15, 1.85), n: E > 120 ? 22 : E > 60 ? 14 : 8, grossura: 1.1 + 0.5 * (1 - v))
        if voo == nil {
            for i in 0..<chamadas.count {
                let f = freia(faixa(t, 1.2 + Double(i) * 0.16, 1.6 + Double(i) * 0.16))
                guard f > 0 else { continue }
                let P = pontas[i], m = pt(P.x + abs(ys[i] - P.y) * 0.8 + 8, ys[i])
                p.estilo(Cor.tinta, 1)
                p.tracar(Path { q in q.addLines([P, m, pt(xr, ys[i])]) }.trimmedPath(from: 0, to: f))
                p.ponto(P.x, P.y, 2.5, Cor.tinta)
            }
        }
        p.descarregar()
    }
}
