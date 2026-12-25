import AnotaKit
import SwiftUI

struct Raiz: View {
    @Environment(Loja.self) private var loja

    var body: some View {
        ZStack {
            (loja.conexao == nil ? Color.hex(0x0B0B0B) : loja.paleta.fundo).ignoresSafeArea()
            if loja.conexao == nil { AcessoTela().transition(.opacity) } else { Console().transition(.opacity) }
        }
        .environment(\.paleta, loja.paleta)
        .preferredColorScheme(loja.conexao == nil || loja.aba == .dinheiro ? .dark : .light)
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
                    case .hoje: HojeTela(painel: loja.painel)
                    case .tarefas: TarefasTela(painel: loja.painel, v: loja.vista)
                    case .corpo: CorpoTela(painel: loja.painel)
                    case .dinheiro: DinheiroTela(m: loja.mesFinanceiro, dados: loja.dinheiro)
                    }
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .transition(.opacity.combined(with: .offset(y: 8)))
            .id(loja.aba)
            .ignoresSafeArea(.keyboard)

            if loja.capturando {
                Color.black.opacity(0.18).ignoresSafeArea()
                    .onTapGesture { withAnimation(.spring(duration: 0.45)) { loja.capturando = false } }
                    .transition(.opacity)
            }

            VStack(spacing: 10) {
                if let aviso = loja.aviso, !loja.capturando, loja.folhaDia == nil { AvisoBarra(aviso: aviso).transition(.move(edge: .bottom).combined(with: .opacity)) }
                if loja.capturando { CapturaFolha(modo: loja.aba == .corpo ? .habito : loja.aba == .tarefas && loja.vista == .compras ? .compra : .tarefa).transition(.opacity.combined(with: .offset(y: 24))) }
                BarraAbas()
            }
            .padding(.horizontal, 12)
            .padding(.bottom, 4)
        }
        .sheet(item: Binding(get: { loja.habito(loja.focoHabito) }, set: { loja.focoHabito = $0?.id })) { h in
            FichaHabito(h: h).environment(loja).environment(\.paleta, p)
                .presentationBackground(Color.hex(0x0B0B0B)).presentationDragIndicator(.visible).presentationCornerRadius(38)
        }
        .sheet(item: Binding(get: { loja.tarefa(loja.foco) }, set: { loja.foco = $0?.id })) { t in
            FichaTarefa(t: t).environment(loja).environment(\.paleta, p)
                .presentationBackground(p.fundo).presentationDragIndicator(.visible).presentationCornerRadius(38)
        }
        .sheet(isPresented: $loja.ajustes) {
            AjustesTela().environment(loja).environment(\.paleta, p)
                .presentationBackground(p.fundo).presentationDragIndicator(.visible).presentationCornerRadius(38)
        }
        .sheet(isPresented: $loja.aguaAberta) {
            AguaTela().environment(loja).environment(\.paleta, p)
                .presentationBackground(p.fundo).presentationDragIndicator(.visible).presentationCornerRadius(38)
        }
        .sheet(isPresented: Binding(get: { loja.folhaDia != nil }, set: { if !$0 { loja.folhaDia = nil } })) {
            DiaFolha().environment(loja).environment(\.paleta, p)
                .presentationBackground(loja.folhaDia?.escura == true ? Color.hex(0x0B0B0B) : p.fundo).presentationDragIndicator(.visible).presentationCornerRadius(38)
        }
        .sheet(isPresented: $loja.buscando) {
            BuscaTela().environment(loja).environment(\.paleta, p)
                .presentationBackground(p.fundo).presentationDragIndicator(.visible).presentationCornerRadius(38)
        }
        .sheet(isPresented: $loja.semanaAberta) {
            SemanaTela(r: loja.semana()).environment(loja).environment(\.paleta, p)
                .presentationBackground(p.fundo).presentationDragIndicator(.visible).presentationCornerRadius(38)
        }
        .sheet(item: $loja.folha) { folha in
            Group {
                switch folha {
                case .lancar(let categoria): LancarTela(categoria: categoria)
                case .ficha(let id): FichaLancamento(id: id)
                case .metas(let vista): MetasTela(vista: vista)
                }
            }
            .environment(loja).environment(\.paleta, p)
            .presentationBackground(folha.escura ? Color.hex(0x0B0B0B) : p.fundo).presentationDragIndicator(.visible).presentationCornerRadius(38)
        }
        .animation(.smooth(duration: 0.3), value: loja.aba)
    }
}

struct BarraAbas: View {
    @Environment(Loja.self) private var loja
    @Environment(\.paleta) private var p
    @Namespace private var barra

    var body: some View {
        HStack(spacing: 8) {
            HStack(spacing: 0) {
                item(.hoje, "Hoje", "house")
                item(.tarefas, "Tarefas", "checkmark", bolha: loja.painel.inbox.count, bolhaId: "bolha-inbox")
                item(.corpo, "Corpo", "drop", bolha: loja.painel.habitos.filter { $0.cabe && !$0.feito }.count, bolhaId: "bolha-habitos")
                item(.dinheiro, "Dinheiro", "circle")
            }
            .padding(6)
            .frame(height: 70)
            .console()

            Button {
                if loja.aba == .dinheiro {
                    if !loja.dinheiro.contas.isEmpty { loja.folha = .lancar() }
                    return
                }
                withAnimation(.spring(duration: 0.5, bounce: 0.3)) { loja.capturando.toggle() }
            } label: {
                Text("+").font(Fonte.sans(36, .light)).foregroundStyle(p.noAcento)
                    .frame(width: 66, height: 66)
                    .background(p.acento, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
                    .shadow(color: p.acento.opacity(0.55), radius: 14, y: 10)
                    .rotationEffect(.degrees(loja.capturando ? 45 : 0))
            }
            .buttonStyle(Mola(escala: 0.9))
            .accessibilityLabel(loja.capturando ? "Fechar captura" : (loja.aba == .corpo ? "Novo hábito" : loja.aba == .dinheiro ? "Lançar" : "Anotar"))
            .accessibilityIdentifier("anotar")
        }
    }

    private func item(_ aba: Aba, _ rotulo: String, _ icone: String, bolha: Int = 0, bolhaId: String = "") -> some View {
        let ativa = loja.aba == aba
        return Button {
            loja.capturando = false
            loja.aba = aba
        } label: {
            VStack(spacing: 3) {
                Image(systemName: icone).font(.system(size: 17, weight: .regular)).accessibilityHidden(true)
                    .overlay(alignment: .topTrailing) {
                        if bolha > 0 {
                            Text(String(format: "%02d", bolha)).font(Fonte.mono(8.5, .bold)).foregroundStyle(p.noAcento)
                                .fixedSize()
                                .padding(.horizontal, 4).frame(minHeight: 14).background(p.acento, in: Capsule())
                                .offset(x: 14, y: -6)
                                .contentTransition(.numericText()).accessibilityIdentifier(bolhaId)
                        }
                    }
                Text(rotulo).font(Fonte.sans(10.5))
            }
            .foregroundStyle(ativa ? Color.hex(0x111111) : p.claroConsole)
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background {
                if ativa { RoundedRectangle(cornerRadius: 12, style: .continuous).fill(p.claroConsole).matchedGeometryEffect(id: "aba", in: barra) }
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(Mola())
        .animation(.spring(duration: 0.45, bounce: 0.25), value: loja.aba)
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
            Circle().fill(p.acento).frame(width: 7, height: 7)
            Text(aviso.texto).font(Fonte.mono(11.5, .medium)).textCase(.uppercase).lineLimit(1)
            Spacer(minLength: 4)
            if let desfazer = aviso.desfazer {
                Button("desfazer") { desfazer(); loja.aviso = nil }
                    .font(Fonte.mono(11.5, .medium)).foregroundStyle(Color.hex(0x111111))
                    .padding(.horizontal, 12).frame(height: 34)
                    .background(p.claroConsole, in: RoundedRectangle(cornerRadius: 8, style: .continuous))
                    .accessibilityIdentifier("desfazer")
            }
        }
        .padding(.leading, 14).padding(.trailing, 6).frame(minHeight: 46)
        .console(14)
        .task(id: aviso.id) {
            guard (try? await Task.sleep(for: .seconds(4))) != nil else { return }
            if loja.aviso?.id == aviso.id { withAnimation(.smooth) { loja.aviso = nil } }
        }
    }
}

struct CapturaFolha: View {
    enum Modo {
        case tarefa, habito, compra
        var titulo: String { switch self { case .tarefa: "anota ›"; case .habito: "novo hábito ›"; case .compra: "na lista ›" } }
        var exemplo: String { switch self { case .tarefa: "ligar para o síndico amanhã 9h"; case .habito: "meditar 10 min"; case .compra: "leite, 2 kg de arroz, café" } }
        var rotulo: String { switch self { case .tarefa: "Capturar tarefa"; case .habito: "Criar hábito"; case .compra: "Pôr na lista de compras" } }
    }
    @Environment(Loja.self) private var loja
    @Environment(\.paleta) private var p
    var modo = Modo.tarefa
    @State private var texto = ""
    @FocusState private var focado: Bool

    var body: some View {
        let c = texto.isEmpty || modo != .tarefa ? nil : analisarCaptura(texto, agoraMs: agoraMs(), offsetMin: offsetLocal())
        VStack(alignment: .leading, spacing: 8) {
            Text(modo.titulo).font(Fonte.mono(11, .medium)).foregroundStyle(p.acento)
            ZStack(alignment: .leading) {
                Text(espelho(c)).font(Fonte.sans(22)).tracking(-0.4).lineLimit(2).allowsHitTesting(false)
                TextField("", text: $texto, prompt: Text(modo.exemplo).foregroundStyle(Color.white.opacity(0.3)), axis: .vertical)
                    .font(Fonte.sans(22)).tracking(-0.4).foregroundStyle(.clear).tint(p.acento)
                    .lineLimit(1...2)
                    .focused($focado).submitLabel(.done).autocorrectionDisabled().textContentType(nil)
                    .onChange(of: texto) { _, novo in if novo.contains("\n") { texto = novo.replacingOccurrences(of: "\n", with: ""); enviar() } }
                    .accessibilityIdentifier("captura")
                    .accessibilityLabel(modo.rotulo)
            }
            HStack(spacing: 8) {
                if let r = c.flatMap(rotuloData) {
                    Text(r).font(Fonte.mono(10, .medium)).textCase(.uppercase).foregroundStyle(.white)
                        .padding(.horizontal, 7).padding(.vertical, 3).background(p.acento, in: RoundedRectangle(cornerRadius: 5))
                        .accessibilityIdentifier("captura-leitura")
                }
                Text(destino(c)).font(Fonte.mono(10, .medium)).textCase(.uppercase).foregroundStyle(Color.hex(0xA9A8A2))
                Spacer()
            }
            .animation(.smooth(duration: 0.25), value: c?.dueAt)
        }
        .padding(18)
        .frame(maxWidth: .infinity, alignment: .leading)
        .console()
        .onAppear { focado = true }
    }

    private func espelho(_ c: Captura?) -> AttributedString {
        var a = AttributedString(texto)
        a.foregroundColor = Color.hex(0xF1F0EC)
        guard let r = c?.expressao, let faixa = Range(r, in: texto), let inicio = AttributedString.Index(faixa.lowerBound, within: a),
              let fim = AttributedString.Index(faixa.upperBound, within: a) else { return a }
        a[inicio..<fim].foregroundColor = p.acento
        return a
    }

    private func rotuloData(_ c: Captura) -> String? {
        c.dueAt.map { quando(dueAt: $0, pinned: false) }
    }

    private func destino(_ c: Captura?) -> String {
        if modo == .habito { return "todo dia · edite na ficha" }
        if modo == .compra { return texto.isEmpty ? "separe por vírgula" : { $0 == 1 ? "1 item" : "\($0) itens" }(lerItens(texto).count) }
        guard let c else { return "enter para anotar" }
        return c.inbox ? "vai para a inbox" : "entra no seu hoje"
    }

    private func enviar() {
        let bruto = texto.trimmingCharacters(in: .whitespaces)
        guard !bruto.isEmpty else { return }
        Task {
            if modo == .compra {
                let n = await loja.anotarCompras(bruto)
                guard n > 0 else { return }
                loja.avisar("✓", n == 1 ? "1 item na lista" : "\(n) itens na lista")
            } else if modo == .habito {
                guard await loja.criarHabito(bruto) else { return }
                loja.avisar("✓", "hábito criado")
            } else {
                guard let t = await loja.capturar(bruto) else { return }
                loja.avisar("✓", t.inbox ? "capturada · inbox" : "capturada · hoje\(horaLocal(t.dueAt).map { " · \($0)" } ?? "")")
            }
            texto = ""
            focado = false
            try? await Task.sleep(for: .milliseconds(120))
            withAnimation(.spring(duration: 0.45, bounce: 0.2)) { loja.capturando = false }
        }
    }
}
