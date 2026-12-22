import AnotaKit
import SwiftUI

func descreverRecorrencia(_ r: String) -> String {
    switch lerRecorrencia(r) {
    case .diaria: "todo dia"
    case .semanal(let d): "toda \(diasSemanaLongo[d])"
    case .mensal(let d): "todo dia \(d)"
    case nil: r
    }
}

struct AjustesTela: View {
    @Environment(Loja.self) private var loja
    @Environment(\.paleta) private var p
    @Environment(\.dismiss) private var fechar

    var body: some View {
        @Bindable var l = loja
        ScrollView {
            VStack(spacing: 0) {
                HStack {
                    Button { fechar() } label: { Image(systemName: "arrow.left").font(.system(size: 19)).frame(width: 40, height: 40) }
                        .accessibilityLabel("Voltar")
                    Spacer()
                    Text("Ajustes").font(Fonte.sans(19, .medium))
                    Spacer()
                    Color.clear.frame(width: 40, height: 40)
                }
                .foregroundStyle(p.texto)
                .padding(.horizontal, 4)
                .padding(.top, 18)

                CartaoSync().padding(.top, 12)

                grupo("lembretes") {
                    Toggle(isOn: $l.resumoDiario) { item("Resumo das 9h", "o que vence hoje, numa notificação") }
                        .toggleStyle(Interruptor()).accessibilityIdentifier("lembrete-resumo")
                        .padding(.vertical, 10)
                    Divider().overlay(p.linha)
                    Toggle(isOn: $l.noHorario) { item("No horário", "avisa na hora de cada tarefa com hora") }
                        .toggleStyle(Interruptor()).accessibilityIdentifier("lembrete-horario")
                        .padding(.vertical, 10)
                }

                grupo("conta") {
                    HStack {
                        item("Servidor", loja.conexao?.url.host() ?? "—", mono: true)
                        Text("ok").font(Fonte.mono(10, .medium)).textCase(.uppercase).foregroundStyle(p.ok)
                            .padding(.horizontal, 8).padding(.vertical, 4).background(p.ok.opacity(0.12), in: RoundedRectangle(cornerRadius: 6))
                    }
                    .padding(.vertical, 10)
                    Divider().overlay(p.linha)
                    HStack {
                        item("Token", "•••• \(loja.conexao?.token.suffix(4) ?? "") · guardado no keychain", mono: true)
                    }
                    .padding(.vertical, 10)
                }

                Button { loja.sair() } label: {
                    Text("Sair deste iPhone").font(Fonte.sans(15, .medium)).foregroundStyle(p.perigo)
                        .frame(maxWidth: .infinity, minHeight: 48)
                        .cartao(p, raio: 14)
                }
                .buttonStyle(Mola(escala: 0.97))
                .padding(.top, 16)
                .accessibilityIdentifier("sair")

                VStack(spacing: 6) {
                    Estrela(claro: p.texto, escuro: p.apagado).frame(width: 38, height: 38)
                    Text("anota · rodada 12").rotulo(p, tamanho: 10)
                }
                .padding(.top, 20)
            }
            .padding(.horizontal, 14)
            .padding(.bottom, 40)
        }
        .scrollIndicators(.hidden)
    }

    private func grupo<C: View>(_ titulo: String, @ViewBuilder _ c: () -> C) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(titulo).rotulo(p, tamanho: 10).padding(.top, 10).padding(.bottom, 2)
            c()
        }
        .padding(.horizontal, 14).padding(.vertical, 4)
        .cartao(p)
        .padding(.top, 16)
    }

    private func item(_ titulo: String, _ detalhe: String, mono: Bool = false) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(titulo).font(Fonte.sans(15, .medium)).foregroundStyle(p.texto)
            Text(detalhe).font(mono ? Fonte.mono(10) : Fonte.sans(12)).foregroundStyle(p.apagado).lineLimit(1)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

private struct CartaoSync: View {
    @Environment(Loja.self) private var loja
    @Environment(\.paleta) private var p

    var body: some View {
        TimelineView(.periodic(from: .now, by: 1)) { ctx in
            let fila = loja.painel.pendentes
            VStack(alignment: .leading, spacing: 0) {
                HStack {
                    LinhaSync(claro: true)
                    Spacer()
                    Button("sincronizar") { loja.sincronizarAgora() }
                        .font(Fonte.mono(10.5, .medium)).textCase(.uppercase).foregroundStyle(Color.hex(0x111111))
                        .padding(.horizontal, 10).padding(.vertical, 7)
                        .background(p.claroConsole, in: RoundedRectangle(cornerRadius: 7, style: .continuous))
                        .accessibilityIdentifier("sincronizar")
                }
                Text(ha(ctx.date)).font(Fonte.sans(40, .light)).tracking(-2).padding(.top, 14).contentTransition(.numericText())
                HStack(spacing: 4) {
                    Text(String(format: "%02d", fila)).accessibilityIdentifier("fila")
                    Text("na fila · são paulo · \(offsetLocal() >= 0 ? "+" : "-")\(String(format: "%02d:%02d", abs(offsetLocal()) / 60, abs(offsetLocal()) % 60))")
                }
                .font(Fonte.mono(10)).textCase(.uppercase).foregroundStyle(fila > 0 ? p.acento : Color.hex(0x8D8C86))
                Barras(sincronizando: loja.sync == .sincronizando).frame(height: 30).padding(.top, 12)
            }
            .padding(14)
            .console()
        }
    }

    private func ha(_ agora: Date) -> String {
        switch loja.sync {
        case .ok(let quando):
            let s = Int(agora.timeIntervalSince(quando))
            return s < 60 ? "há \(s) s" : s < 3600 ? "há \(s / 60) min" : "há \(s / 3600) h"
        case .sincronizando: return "agora"
        case .offline: return "offline"
        case .recusado: return "recusado"
        case .erro: return "com erro"
        case .nunca: return "nunca"
        }
    }
}

private struct Barras: View {
    let sincronizando: Bool

    var body: some View {
        TimelineView(.animation(paused: !sincronizando)) { ctx in
            let t = ctx.date.timeIntervalSinceReferenceDate
            HStack(alignment: .bottom, spacing: 2) {
                ForEach(0..<40, id: \.self) { k in
                    let base = 0.2 + Double((k * 37) % 80) / 100
                    let h = sincronizando ? 0.25 + 0.75 * abs(sin(t * 4 + Double(k) * 0.4)) : base
                    RoundedRectangle(cornerRadius: 1).fill(k > 33 || sincronizando ? Color.hex(0xE9E8E2) : Color.hex(0x3A3A38))
                        .frame(maxHeight: .infinity, alignment: .bottom)
                        .scaleEffect(y: h, anchor: .bottom)
                }
            }
        }
        .accessibilityHidden(true)
    }
}

struct AcessoTela: View {
    @Environment(Loja.self) private var loja
    @Environment(\.paleta) private var p
    @State private var url = UserDefaults.standard.string(forKey: "anota.url") ?? "http://localhost:8787"
    @State private var token = ""
    @State private var erro = ""
    @State private var ocupado = false
    @State private var treme = 0

    var body: some View {
        ZStack {
            Chiado().opacity(0.16).ignoresSafeArea()
            VStack(spacing: 0) {
                VStack(spacing: 10) {
                    Estrela().frame(width: 120, height: 120)
                        .shadow(color: .white.opacity(0.25), radius: 20)
                    Text("ANOTA").font(Fonte.ponto(58)).tracking(2.3).foregroundStyle(.white).shadow(color: .white.opacity(0.25), radius: 12)
                    Text("o canal do seu dia").font(Fonte.serifa(20)).foregroundStyle(Color.hex(0xBDBDB4))
                }
                .padding(.top, 30)
                Spacer(minLength: 20)
                VStack(alignment: .leading, spacing: 10) {
                    campo("servidor", texto: $url, seguro: false).keyboardType(.URL).accessibilityIdentifier("acesso-url")
                    campo("token", texto: $token, seguro: true).accessibilityIdentifier("acesso-token")
                    Text(erro).font(Fonte.mono(10.5)).textCase(.uppercase).foregroundStyle(Color.hex(0xFF7B6B)).frame(minHeight: 14)
                        .accessibilityIdentifier("acesso-erro")
                    Button(ocupado ? "Conectando…" : "Entrar") { entrar() }
                        .buttonStyle(Pilula(cor: p.acento))
                        .disabled(ocupado)
                        .accessibilityIdentifier("acesso-entrar")
                }
                .padding(16)
                .console()
                .modifier(Tremor(vezes: CGFloat(treme)))
                .animation(.linear(duration: 0.45), value: treme)
                Text("o token fica só no keychain deste iphone").font(Fonte.mono(10)).textCase(.uppercase).foregroundStyle(Color.hex(0x6F6E69))
                    .padding(.top, 16).padding(.bottom, 8)
            }
            .padding(.horizontal, 14)
        }
    }

    private func campo(_ rotulo: String, texto: Binding<String>, seguro: Bool) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(rotulo).font(Fonte.mono(10)).textCase(.uppercase).foregroundStyle(Color.hex(0x8D8C86))
            Group {
                if seguro {
                    SecureField("", text: texto, prompt: Text("cole o token").foregroundStyle(Color.white.opacity(0.3)))
                } else {
                    TextField("", text: texto).textContentType(.URL)
                }
            }
            .font(Fonte.mono(14)).foregroundStyle(Color.hex(0xF1F0EA)).textInputAutocapitalization(.never).autocorrectionDisabled()
            .padding(.horizontal, 12).frame(height: 44)
            .background(.white.opacity(0.08), in: RoundedRectangle(cornerRadius: 10, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: 10, style: .continuous).strokeBorder(.white.opacity(0.1)))
        }
    }

    private func entrar() {
        let limpo = token.trimmingCharacters(in: .whitespaces)
        guard !limpo.isEmpty else { erro = "cole o token para entrar"; treme += 1; return }
        guard let endereco = URL(string: url.trimmingCharacters(in: .whitespaces)) else { erro = "endereço inválido"; treme += 1; return }
        ocupado = true
        erro = ""
        token = ""
        Task {
            if let falha = await loja.conectar(url: endereco, token: limpo) { erro = falha; token = limpo; treme += 1 }
            ocupado = false
        }
    }
}

private struct Tremor: GeometryEffect {
    var vezes: CGFloat
    var animatableData: CGFloat {
        get { vezes }
        set { vezes = newValue }
    }

    func effectValue(size: CGSize) -> ProjectionTransform {
        ProjectionTransform(CGAffineTransform(translationX: 8 * sin(vezes * .pi * 4), y: 0))
    }
}

private struct Chiado: View {
    var body: some View {
        TimelineView(.periodic(from: .now, by: 1.0 / 12)) { ctx in
            let semente = UInt64(ctx.date.timeIntervalSinceReferenceDate * 12)
            Canvas { g, tamanho in
                var gerador = Gerador(estado: semente &* 6364136223846793005 &+ 1442695040888963407)
                let passo: CGFloat = 4
                var y: CGFloat = 0
                while y < tamanho.height {
                    var x: CGFloat = 0
                    while x < tamanho.width {
                        let v = Double(gerador.proximo() % 255) / 255
                        g.fill(Path(CGRect(x: x, y: y, width: passo, height: passo)), with: .color(.white.opacity(v * 0.9)))
                        x += passo
                    }
                    y += passo
                }
            }
            .drawingGroup()
        }
        .accessibilityHidden(true)
        .allowsHitTesting(false)
    }
}

private struct Gerador {
    var estado: UInt64

    mutating func proximo() -> UInt64 {
        estado ^= estado << 13
        estado ^= estado >> 7
        estado ^= estado << 17
        return estado
    }
}

struct DinheiroTela: View {
    @Environment(\.paleta) private var p

    var body: some View {
        ZStack {
            Color.hex(0x0B0B0B).ignoresSafeArea()
            VStack(alignment: .leading, spacing: 0) {
                Text("dezembro ›").font(Fonte.mono(11)).textCase(.uppercase).foregroundStyle(Color.hex(0x8D8C86))
                HStack(alignment: .firstTextBaseline, spacing: 6) {
                    Text("R$").font(Fonte.sans(22)).foregroundStyle(Color.hex(0x8D8C86))
                    Text("0,00").font(Fonte.sans(64, .ultraLight)).tracking(-4).foregroundStyle(.white.opacity(0.25))
                }
                .padding(.top, 14)
                Spacer()
                VStack(alignment: .leading, spacing: 8) {
                    Text("em breve").font(Fonte.ponto(44)).foregroundStyle(p.acento).shadow(color: p.acento.opacity(0.4), radius: 14)
                    Text("lançamentos, saldo por conta e metas por categoria chegam na próxima rodada.")
                        .font(Fonte.serifa(22)).foregroundStyle(Color.hex(0xBDBDB4))
                }
                .padding(.bottom, 150)
            }
            .padding(.horizontal, 24)
            .padding(.top, 20)
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .preferredColorScheme(.dark)
    }
}
