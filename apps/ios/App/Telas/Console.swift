import AnotaKit
import SwiftUI

struct Raiz: View {
    @Environment(Loja.self) private var loja

    var body: some View {
        ZStack {
            loja.paleta.fundo.ignoresSafeArea()
            Grade()
            if loja.conexao == nil { AcessoTela().transition(.opacity) } else { Console().transition(.opacity) }
        }
        .environment(\.paleta, loja.paleta)
        .preferredColorScheme(loja.paleta.escura ? .dark : .light)
        .tint(loja.paleta.acento)
        .animation(.smooth, value: loja.conexao == nil)
    }
}

struct Console: View {
    @Environment(Loja.self) private var loja
    @Environment(\.paleta) private var p

    var body: some View {
        @Bindable var loja = loja
        ZStack(alignment: .bottom) {
            Group {
                if loja.vitrine {
                    Vitrine()
                } else {
                    switch loja.aba {
                    case .hoje: HojeTela()
                    case .habitos: HabitosTela()
                    case .inbox: InboxTela()
                    case .areas: AreasTela()
                    case .ajustes: AjustesTela()
                    }
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .transition(.opacity.combined(with: .offset(y: 8)))
            .id(loja.aba)

            VStack(spacing: 10) {
                if let aviso = loja.aviso { AvisoBarra(aviso: aviso).transition(.move(edge: .bottom).combined(with: .opacity)) }
                if loja.aba == .hoje || loja.aba == .habitos || loja.aba == .inbox { CapturaBarra(habitos: loja.aba == .habitos) }
                BarraAbas()
            }
            .background(alignment: .bottom) {
                LinearGradient(colors: [p.fundo.opacity(0), p.fundo], startPoint: .top, endPoint: .init(x: 0.5, y: 0.25)).ignoresSafeArea()
            }
        }
        .sheet(item: Binding(get: { loja.habito(loja.focoHabito) }, set: { loja.focoHabito = $0?.id })) { h in
            FocoHabito(h: h).environment(loja).environment(\.paleta, p).presentationBackground(p.fundo).presentationDragIndicator(.visible)
        }
        .animation(.smooth(duration: 0.3), value: loja.aba)
        .sheet(item: Binding(get: { loja.tarefa(loja.foco) }, set: { loja.foco = $0?.id })) { t in
            FocoTela(t: t).environment(loja).environment(\.paleta, p).presentationBackground(p.fundo).presentationDragIndicator(.visible)
        }
    }
}

struct BarraAbas: View {
    @Environment(Loja.self) private var loja
    @Environment(\.paleta) private var p
    @Namespace private var barra

    var body: some View {
        HStack(spacing: 0) {
            item(.hoje, "hoje", "calendar")
            item(.habitos, "hábitos", "repeat", bolha: loja.painel.habitos.filter { $0.cabe && !$0.feito }.count, bolhaId: "bolha-habitos")
            item(.inbox, "inbox", "tray", bolha: loja.painel.inbox.count)
            item(.areas, "áreas", "square.grid.2x2")
            item(.ajustes, "ajustes", "slider.horizontal.3")
        }
        .frame(height: 52)
        .overlay(alignment: .top) { Rectangle().fill(p.linha).frame(height: 1) }
        .background(p.fundo)
    }

    private func item(_ aba: Aba, _ rotulo: String, _ icone: String, bolha: Int = 0, bolhaId: String = "bolha-inbox") -> some View {
        let ativa = loja.aba == aba
        return Button { loja.aba = aba } label: {
            VStack(spacing: 5) {
                Image(systemName: icone).font(.system(size: 16, weight: .regular))
                    .overlay(alignment: .topTrailing) {
                        if bolha > 0 {
                            Text(String(format: "%02d", bolha)).font(Fonte.mono(8.5, .bold)).foregroundStyle(p.noAcento)
                                .padding(.horizontal, 3).frame(minWidth: 16, minHeight: 14).background(p.acento).offset(x: 14, y: -7)
                                .contentTransition(.numericText()).accessibilityIdentifier(bolhaId)
                        }
                    }
                Text(rotulo).rotulo(p, cor: ativa ? p.texto : p.dim, tamanho: 9.5)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .overlay(alignment: .top) {
                if ativa { Rectangle().fill(p.acento).frame(width: 44, height: 2).matchedGeometryEffect(id: "barra", in: barra) }
            }
            .foregroundStyle(ativa ? p.texto : p.dim)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .animation(.spring(duration: 0.4), value: loja.aba)
        .accessibilityLabel(rotulo)
        .accessibilityIdentifier("aba-\(aba.rawValue)")
        .accessibilityAddTraits(ativa ? .isSelected : [])
    }
}

struct AvisoBarra: View {
    @Environment(Loja.self) private var loja
    @Environment(\.paleta) private var p
    let aviso: Aviso

    var body: some View {
        HStack(spacing: 10) {
            Text(aviso.sinal).font(Fonte.mono(12, .bold)).foregroundStyle(p.acento)
            Text(aviso.texto).font(Fonte.mono(11, .medium)).tracking(0.9).textCase(.uppercase).foregroundStyle(p.fundo)
            Spacer()
            if let desfazer = aviso.desfazer {
                Button("desfazer") { desfazer(); loja.aviso = nil }
                    .font(Fonte.mono(10, .medium)).tracking(1).textCase(.uppercase).foregroundStyle(p.fundo)
                    .padding(.horizontal, 12).frame(height: 32).overlay(Rectangle().stroke(p.fundo))
                    .accessibilityIdentifier("desfazer")
            }
        }
        .padding(.leading, 14).padding(.trailing, 6).frame(height: 44)
        .background(p.texto)
        .padding(.horizontal, 14)
        .task(id: aviso.id) {
            try? await Task.sleep(for: .seconds(4))
            if loja.aviso?.id == aviso.id { withAnimation(.smooth) { loja.aviso = nil } }
        }
    }
}

struct CapturaBarra: View {
    @Environment(Loja.self) private var loja
    @Environment(\.paleta) private var p
    var habitos = false
    @State private var texto = ""
    @State private var confirmacao: String?
    @State private var ok = false
    @FocusState private var focado: Bool

    var body: some View {
        let c = texto.isEmpty || habitos ? nil : analisarCaptura(texto, agoraMs: agoraMs(), offsetMin: offsetLocal())
        HStack(spacing: 10) {
            Text(">").font(Fonte.mono(14, .bold)).foregroundStyle(p.acento)
            ZStack(alignment: .leading) {
                Text(espelho(c)).font(Fonte.mono(14, .medium)).lineLimit(1).allowsHitTesting(false)
                TextField("", text: $texto, prompt: Text(habitos ? "novo hábito" : "anota \"…\"").foregroundStyle(p.dim))
                    .font(Fonte.mono(14, .medium)).foregroundStyle(.clear).tint(p.acento)
                    .focused($focado).submitLabel(.done).autocorrectionDisabled()
                    .onSubmit { enviar() }
                    .onChange(of: texto) { confirmacao = nil }
                    .accessibilityIdentifier("captura")
                    .accessibilityLabel(habitos ? "Criar hábito" : "Capturar tarefa")
            }
            if let rotulo = confirmacao ?? c.flatMap(rotuloData) {
                Text(rotulo).font(Fonte.mono(9.5, .bold)).tracking(1.1).textCase(.uppercase)
                    .foregroundStyle(confirmacao == nil ? p.acento : p.ok).lineLimit(1).fixedSize()
                    .transition(.move(edge: .bottom).combined(with: .opacity))
                    .accessibilityIdentifier("captura-leitura")
            }
        }
        .padding(.horizontal, 14).frame(height: 50)
        .background(p.painel)
        .overlay(Rectangle().stroke(focado ? p.acento : p.linha2))
        .overlay(alignment: .bottom) {
            Rectangle().fill(ok ? p.ok : p.acento).frame(height: 2).scaleEffect(x: focado || ok ? 1 : 0, anchor: .leading)
                .animation(.smooth(duration: 0.5), value: focado)
        }
        .padding(.horizontal, 14)
        .animation(.smooth(duration: 0.25), value: confirmacao)
        .sensoryFeedback(.success, trigger: ok) { _, novo in novo }
    }

    private func espelho(_ c: Captura?) -> AttributedString {
        var a = AttributedString(texto)
        a.foregroundColor = p.texto
        guard let r = c?.expressao, let faixa = Range(r, in: texto), let inicio = AttributedString.Index(faixa.lowerBound, within: a),
              let fim = AttributedString.Index(faixa.upperBound, within: a) else { return a }
        a[inicio..<fim].backgroundColor = p.acento
        a[inicio..<fim].foregroundColor = p.noAcento
        return a
    }

    private func rotuloData(_ c: Captura) -> String? {
        c.dueAt == nil ? nil : quando(dueAt: c.dueAt, pinned: false)
    }

    private func enviar() {
        let bruto = texto.trimmingCharacters(in: .whitespaces)
        guard !bruto.isEmpty else { focado = false; return }
        Task {
            if habitos {
                guard await loja.criarHabito(bruto) else { return }
                texto = ""
                confirmacao = "✓ hábito"
            } else {
                guard let t = await loja.capturar(bruto) else { return }
                texto = ""
                confirmacao = t.inbox ? "✓ inbox" : "✓ hoje\(horaLocal(t.dueAt).map { " · \($0)" } ?? "")"
            }
            ok = true
            focado = true
            try? await Task.sleep(for: .milliseconds(700))
            ok = false
        }
    }
}
