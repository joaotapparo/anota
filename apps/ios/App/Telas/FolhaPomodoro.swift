import AnotaKit
import SwiftUI

struct FolhaPomodoro: View {
    @Environment(Loja.self) private var loja
    @Environment(\.tom) private var tom
    @State private var peca = PecaPomodoro()

    var body: some View {
        let p = loja.pomodoro
        VStack(alignment: .leading, spacing: 0) {
            FTopo(texto: "pomodoro")
            HStack(alignment: .center, spacing: 18) {
                PecaVista(peca: peca, rotulos: [], altura: 208, descricao: p.areia(agoraMs()) == nil ? "Tomate com \(p.focosDoCiclo) de \(Pomodoro.rodadas) partes cheias" : "Ampulheta com a areia que falta do foco")
                    .frame(width: 146)
                VStack(alignment: .leading, spacing: 0) {
                    Mono("\(p.fase.rawValue) · \(p.rodada) de \(Pomodoro.rodadas)").accessibilityIdentifier("pomodoro-fase")
                    TimelineView(.periodic(from: .now, by: 0.5)) { _ in
                        let texto = minutosESegundos(p.segundos(agoraMs()))
                        Text(justo: texto, -4).font(Fonte.sans(66, .ultraLight)).monospacedDigit().foregroundStyle(p.correndo && p.fase == .foco ? tom.alerta : tom.texto)
                            .lineLimit(1).minimumScaleFactor(0.6).contentTransition(.numericText()).animation(.smooth(duration: 0.25), value: texto)
                            .accessibilityLabel(texto).accessibilityIdentifier("pomodoro-tempo")
                    }
                    Text(p.fase == .pausa ? "levante, beba água" : p.correndo ? "só isto, até acabar" : p.inteiro ? "uma coisa por vez" : "parado no meio").font(Fonte.serifa(22)).foregroundStyle(tom.texto)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            .padding(.vertical, 14)
            Regua()
            escolha(p)
            Regua()
            if p.inteiro {
                HStack(spacing: 8) { ForEach(Pomodoro.ritmos, id: \.self) { r in Op(texto: "\(r) + \(r / 5)", ligado: p.ritmo == r, id: "ritmo-\(r)") { loja.mudarPomodoro(p.noRitmo(r)) } } }.padding(.top, 14)
            }
            FPe {
                if !p.inteiro { Botao(texto: "Parar", id: "pomodoro-parar") { loja.mudarPomodoro(p.parar()) } }
                Botao(texto: p.fase == .pausa ? "Voltar ao foco" : p.correndo ? "Pausar" : p.inteiro ? "Começar" : "Continuar", cheio: true, id: "pomodoro-agir") { loja.focar() }
            }
            Mono("\(plural(p.feitos, "feito", "feitos")) hoje", 11).padding(.top, 14).accessibilityIdentifier("pomodoro-feitos")
        }
        .onChange(of: p, initial: true) { peca.momento = p; peca.tinta = TintaDaPeca(cheio: tom.texto, fundo: tom.fundo) }
        .sensoryFeedback(.impact, trigger: p.fase)
        .sensoryFeedback(.selection, trigger: p.correndo)
    }

    private func escolha(_ p: Pomodoro) -> some View {
        Menu {
            Button("nenhuma tarefa") { escolher(nil) }
            ForEach(loja.paraFocar) { t in Button(t.title) { escolher(t) } }
        } label: {
            HStack(spacing: 14) {
                Mono("em")
                Text(p.titulo.isEmpty ? "nenhuma tarefa" : p.titulo).font(Fonte.sans(15)).foregroundStyle(tom.texto).lineLimit(1).frame(maxWidth: .infinity, alignment: .leading)
                Image(systemName: "chevron.up.chevron.down").font(.system(size: 12)).foregroundStyle(tom.texto)
            }
            .frame(minHeight: 50).contentShape(Rectangle())
        }
        .accessibilityLabel("Tarefa do foco: \(p.titulo.isEmpty ? "nenhuma" : p.titulo)").accessibilityIdentifier("pomodoro-tarefa")
    }

    private func escolher(_ t: Tarefa?) {
        var p = loja.pomodoro
        p.tarefa = t?.id
        p.titulo = t?.title ?? ""
        loja.mudarPomodoro(p)
    }
}

struct FaixaPomodoro: View {
    @Environment(Loja.self) private var loja
    @State private var peca = PecaTomate()

    var body: some View {
        let p = loja.pomodoro
        Button { loja.folha = .pomodoro } label: {
            HStack(spacing: 20) {
                PecaVista(peca: peca, rotulos: [], altura: 118, descricao: "").frame(width: 126).allowsHitTesting(false).accessibilityHidden(true)
                VStack(alignment: .leading, spacing: 6) {
                    Mono("pomodoro · \(plural(p.feitos, "feito", "feitos")) hoje", 11).lineLimit(1).minimumScaleFactor(0.8)
                    TimelineView(.periodic(from: .now, by: 0.5)) { _ in
                        Text(justo: minutosESegundos(p.segundos(agoraMs())), -3.4).font(Fonte.sans(56, .ultraLight)).monospacedDigit().foregroundStyle(p.correndo && p.fase == .foco ? Cor.sinalTexto : Cor.tinta).lineLimit(1)
                    }
                    Text("\(p.fase == .pausa ? "pausa" : p.inteiro ? "começar um foco" : p.titulo.isEmpty ? "foco" : p.titulo) →").font(Fonte.sans(15)).foregroundStyle(Cor.tinta).lineLimit(1)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(Mola(escala: 0.98)).padding(.top, 34)
        .accessibilityLabel("Abrir o pomodoro").accessibilityIdentifier("pomodoro-faixa")
        .onChange(of: p.focosDoCiclo, initial: true) { peca.focos = p.focosDoCiclo }
    }
}

struct RedondoPomodoro: View {
    @Environment(Loja.self) private var loja

    var body: some View {
        let p = loja.pomodoro
        if p.inteiro {
            Redondo(icone: "timer", rotulo: "Pomodoro", id: "abrir-pomodoro") { loja.folha = .pomodoro }
        } else {
            TimelineView(.periodic(from: .now, by: 0.5)) { _ in
                Redondo(texto: minutosESegundos(p.segundos(agoraMs())), tamanho: 12, perigo: p.correndo && p.fase == .foco, rotulo: "Pomodoro, \(p.fase.rawValue)", id: "abrir-pomodoro") { loja.folha = .pomodoro }
            }
        }
    }
}
