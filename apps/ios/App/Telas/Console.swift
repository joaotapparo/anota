import AnotaKit
import SwiftUI

struct Raiz: View {
    @Environment(Loja.self) private var loja
    @Environment(\.scenePhase) private var fase

    var body: some View {
        ZStack {
            Cor.papel.ignoresSafeArea()
            if loja.conexao == nil { AcessoTela().transition(.opacity) } else { Console().transition(.opacity) }
        }
        .tint(Cor.tinta)
        .animation(.smooth, value: loja.conexao == nil)
    }
}

struct Console: View {
    @Environment(Loja.self) private var loja

    var body: some View {
        ZStack(alignment: .bottom) {
            Group {
                if loja.vitrine {
                    Vitrine()
                } else {
                    switch loja.aba {
                    case .hoje: InicioTela(painel: loja.painel)
                    case .tarefas: TarefasTela(painel: loja.painel, quadro: loja.quadro, v: loja.vista)
                    case .corpo: CorpoTela(painel: loja.painel, quadro: loja.quadro)
                    case .dinheiro: DinheiroTela(dados: loja.dinheiro, m: loja.mesFinanceiro)
                    }
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            Pe()
            if loja.abrindo { Abertura().transition(.identity) }
        }
        .ignoresSafeArea(.keyboard)
        .overlay(alignment: .top) {
            if let aviso = loja.aviso, loja.folha == nil { AvisoBarra(aviso: aviso).padding(.top, 6).transition(.move(edge: .top).combined(with: .offset(y: -80))) }
        }
        .sheet(isPresented: Binding(get: { loja.folha != nil }, set: { if !$0 { loja.folha = nil } })) { FolhaRaiz() }
    }
}

struct AvisoBarra: View {
    @Environment(Loja.self) private var loja
    @Environment(\.tom) private var tom
    let aviso: Aviso
    private var fundo: Color { tom.folha ? tom.texto : Cor.flutua }
    private var letra: Color { tom.folha ? tom.fundo : Cor.papelClaro }

    var body: some View {
        HStack(spacing: 10) {
            Circle().fill(aviso.azul ? (tom.folha ? Cor.azul : Tom.escuro.entra) : letra).frame(width: 8, height: 8)
            Mono(aviso.texto, cor: letra).lineLimit(1)
            if let desfazer = aviso.desfazer {
                Button { desfazer(); withAnimation(.smooth) { loja.aviso = nil } } label: {
                    Mono("desfazer", cor: fundo, peso: .medium).padding(.horizontal, 13).frame(height: 32).background(letra, in: Capsule()).contentShape(Rectangle().inset(by: -6))
                }
                .buttonStyle(Mola()).fixedSize().accessibilityIdentifier("desfazer")
            }
        }
        .padding(.leading, 16).padding(.trailing, aviso.desfazer == nil ? 16 : 6).frame(height: 44)
        .background(fundo, in: Capsule()).padding(.horizontal, 12)
        .accessibilityElement(children: .contain).accessibilityIdentifier("aviso")
        .task(id: aviso.id) {
            guard (try? await Task.sleep(for: .seconds(aviso.desfazer == nil ? 3 : 6))) != nil else { return }
            if loja.aviso?.id == aviso.id { withAnimation(.smooth) { loja.aviso = nil } }
        }
    }
}

struct Pe: View {
    @Environment(Loja.self) private var loja

    var body: some View {
        VStack(spacing: 0) {
            if !loja.recolhida {
                HStack(spacing: 10) { acoes }
                    .padding(.top, 10).padding(.bottom, 12).frame(height: 78)
                    .overlay(alignment: .top) { Rectangle().fill(Cor.linha).frame(height: 1) }
                    .transition(.move(edge: .bottom).combined(with: .opacity))
            }
            VStack(spacing: 0) {
                if loja.sync == .offline || (loja.sync == .recusado) {
                    Mono(loja.sync == .recusado ? "token recusado · entre de novo" : "sem rede · \(loja.painel.pendentes == 0 ? "nada na fila" : "\(loja.painel.pendentes) para enviar")", 11, cor: Cor.tinta)
                        .frame(maxWidth: .infinity, alignment: .leading).padding(.vertical, 6).accessibilityIdentifier("sync")
                }
                BarraAbas()
            }
            .background(Cor.papel)
        }
        .padding(.horizontal, 20)
        .clipped()
        .background(Cor.papel.ignoresSafeArea(edges: .bottom))
    }

    @ViewBuilder private var acoes: some View {
        switch loja.aba {
        case .hoje: inicio
        case .tarefas:
            if loja.vista == .compras {
                let n = loja.dinheiro.compras.filter { $0.checkedAt != nil }.count
                Pil(texto: "Fechar compra", icone: "checkmark", nota: "\(n) na cesta", id: "compra-fechar", ligada: n > 0) { loja.folha = .fecharCompra }
                Redondo(icone: "plus", rotulo: "Pôr um item", id: "compra-mais") { loja.folha = .captura("", compra: true) }
            } else {
                Pil(texto: "E agora?", icone: "arrow.right", nota: loja.painel.hoje.abertas.isEmpty ? "" : "\(loja.painel.hoje.abertas.count) esperando", id: "abrir-agora") { loja.folha = fimDoDia ? .fechar : .agora(nil) }
                Redondo(texto: "seu\ndia", rotulo: "Seu dia", id: "abrir-plano-redondo") { loja.folha = .plano }
            }
        case .corpo:
            Pil(texto: "250 ml", icone: "drop", azul: true, id: "agua-beber") { loja.beber(250) }
            Redondo(texto: "+500", rotulo: "Beber 500 ml") { loja.beber(500) }
            Redondo(texto: "+150", rotulo: "Beber 150 ml") { loja.beber(150) }
        case .dinheiro:
            if loja.secao == .fixas {
                Pil(texto: "Nova conta fixa", icone: "plus", id: "nova-recorrente", ligada: !loja.dinheiro.contas.isEmpty) { loja.folha = .fixa(nil) }
            } else {
                Pil(texto: "Lançar", icone: "plus", id: "lancar", ligada: !loja.dinheiro.contas.isEmpty) { loja.folha = .lancar(categoria: nil) }
                if !loja.dinheiro.contas.isEmpty { Redondo(texto: "saldo", tamanho: 12, rotulo: "Ajustar saldo", id: "ajustar-saldo") { loja.folha = .saldo(nil) } }
            }
        }
    }

    private var fimDoDia: Bool { loja.agoraMinuto >= ContextoDoDia.fimDoDia && loja.plano.guardado?.closedAt == nil }

    @ViewBuilder private var inicio: some View {
        if let c = loja.cronometro {
            Pil(texto: "Terminei", icone: "checkmark", id: "crono-terminei") { loja.terminar(tudo: false) }
            Redondo(icone: c.pausadoCom == nil ? "pause" : "play", rotulo: c.pausadoCom == nil ? "Pausar" : "Continuar", id: "crono-pausar") { loja.pausar() }
            Redondo(texto: "+5", rotulo: "Mais 5 minutos", id: "crono-mais") { loja.maisCinco() }
        } else if let t = loja.proxima {
            Pil(texto: "Concluir", icone: "checkmark", nota: loja.nomeDaArea(t.areaId)?.lowercased() ?? (t.inbox ? "inbox" : ""), id: "concluir-proxima") { loja.alternar(t) }
            Redondo(icone: "play", rotulo: "Começar o cronômetro", id: "comecar-proxima") { loja.comecar(t) }
            Redondo(icone: "arrow.clockwise", rotulo: "Trocar a próxima", id: "trocar-proxima") { loja.trocarProxima() }
        } else {
            Pil(texto: "Fechar o dia", icone: "checkmark", id: "fechar-dia") { loja.folha = .fechar }
        }
    }
}

@MainActor
final class MotorDaBarra {
    private var cheio: [Aba: Elastico] = [:]
    private var fase: [Aba: Double] = [:]
    private var giro = Elastico(), ultimo: Double?
    var voltas = 0
    var fora = false

    func quadro(_ g: GraphicsContext, _ t: CGSize, _ quando: Date, ativa: Aba) {
        let s = quando.timeIntervalSinceReferenceDate, dt = min(0.05, max(0, s - (ultimo ?? s))), parado = Movimento.parado
        ultimo = s
        let p = Pena(g), col = t.width / 5
        giro.alvo = Double(voltas) * .pi * 2 + (parado ? 0.3 : sin(s * 0.55) * 0.34)
        giro.passo(dt, 40, 9)
        if !fora { DesenhoEstrela.desenhar(p, col * 2.5, 31, 24, giro.v) }
        for (a, k) in [(Aba.hoje, 0.5), (.tarefas, 1.5), (.corpo, 3.5), (.dinheiro, 4.5)] {
            var c = cheio[a] ?? Elastico()
            c.alvo = a == ativa ? 1 : 0
            c.passo(dt, 60, 13)
            cheio[a] = c
            if a == ativa, !parado { fase[a, default: 0] += dt }
            let f = max(0, min(1, c.v)), z = fase[a] ?? 0
            p.mover(col * k, 33, escala: 0.92) {
                Miniatura.desenhar(a, p, Cor.papel, Cor.fraco, z)
                if f > 0.01 { p.recortar(Path(CGRect(x: -30, y: 26 - 52 * f, width: 60, height: 52 * f))) { Miniatura.desenhar(a, p, Cor.peca, Cor.papel, z) } }
            }
        }
        p.descarregar()
    }
}

struct BarraAbas: View {
    @Environment(Loja.self) private var loja
    @State private var motor = MotorDaBarra()

    var body: some View {
        let ativa = loja.aba
        ZStack {
            TimelineView(.animation(minimumInterval: 1.0 / 40, paused: Movimento.parado)) { ctx in
                Canvas { g, t in motor.quadro(g, t, ctx.date, ativa: ativa) }
            }
            .allowsHitTesting(false).accessibilityHidden(true)
            HStack(spacing: 0) {
                item(.hoje, "Início")
                item(.tarefas, "Tarefas")
                coluna("Anotar", forte: true, linha: true) { loja.folha = .captura("", compra: false); motor.voltas += 1 }.accessibilityIdentifier("anotar")
                item(.corpo, "Corpo")
                item(.dinheiro, "Dinheiro")
            }
        }
        .frame(height: 78)
        .overlay(alignment: .top) { Rectangle().fill(Cor.tinta).frame(height: 1) }
        .onChange(of: loja.giros) { motor.voltas += 1 }
        .onChange(of: loja.abrindo, initial: true) { motor.fora = loja.abrindo }
        .sensoryFeedback(.selection, trigger: loja.aba)
    }

    private func item(_ a: Aba, _ nome: String) -> some View {
        coluna(nome, forte: loja.aba == a, linha: a != .hoje) {
            loja.area = nil
            withAnimation(.smooth(duration: 0.3)) { loja.recolhida = false }
            loja.aba = a
        }
        .accessibilityIdentifier("aba-\(a.rawValue)").accessibilityAddTraits(loja.aba == a ? .isSelected : [])
    }

    private func coluna(_ nome: String, forte: Bool, linha: Bool, _ acao: @escaping () -> Void) -> some View {
        Button(action: acao) {
            Text(nome).font(Fonte.sans(12, forte ? .medium : .regular)).foregroundStyle(forte ? Cor.tinta : Cor.apoio)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottom).padding(.bottom, 5).contentShape(Rectangle())
                .overlay(alignment: .leading) { if linha { Rectangle().fill(Cor.linha).frame(width: 1) } }
        }
        .buttonStyle(.plain)
    }
}
