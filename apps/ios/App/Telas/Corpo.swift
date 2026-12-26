import AnotaKit
import SwiftUI

struct CorpoTela: View {
    @Environment(Loja.self) private var loja
    let painel: Painel
    let quadro: Quadro
    @State private var garrafa = PecaGarrafa()

    var body: some View {
        TimelineView(.everyMinute) { _ in
            let a = painel.agua, agora = loja.agoraMinuto, ritmo = max(0, min(1, Double(agora - 360) / 960)), hs = painel.habitos
            Tela { rolou in
                TopoSimples(nome: "água · hoje", mini: "\(litros(a.totalMl)) de \(litros(a.metaMl)) l", rolou: rolou) { EmptyView() }
            } corpo: {
                Numero(texto: litros(a.totalMl), pede: 64, id: "agua-total") {
                    VStack(alignment: .leading, spacing: 3) {
                        Mono("litros")
                        ElosCab(texto: "de \(litros(a.metaMl))", id: "agua-meta") { loja.folha = .meta }
                    }
                }
                falta(a, agora)
                peca(a, ritmo)
                Cab(titulo: "hábitos · \(hs.filter(\.feito).count)/\(hs.count)") { ElosCab(texto: "novo hábito", id: "novo-habito") { loja.folha = .habito(nil) } }
                if hs.isEmpty { Vazio(texto: "nenhum hábito ainda") } else { habitos(hs) }
                if !a.goles.isEmpty {
                    Cab("o que entrou", "\(Int(a.totalMl)) ml")
                    ForEach(a.goles.reversed()) { g in
                        HStack(spacing: 12) {
                            Text(g.hora).font(Fonte.mono(13)).foregroundStyle(Cor.tinta).frame(width: 48, alignment: .leading)
                            Tracinhos(fracao: g.ml / 1000, cor: Cor.azul)
                            Text("\(Int(g.ml)) ml").font(Fonte.mono(13, .medium)).foregroundStyle(Cor.tinta).frame(width: 72, alignment: .trailing)
                            Button { loja.apagarGole(g) } label: { Text("×").font(Fonte.mono(15)).foregroundStyle(Cor.apoio).frame(width: 34, height: 44).contentShape(Rectangle()) }
                                .buttonStyle(.plain).accessibilityLabel("Tirar \(Int(g.ml)) ml das \(g.hora)")
                        }
                        .frame(minHeight: 44).overlay(alignment: .bottom) { Rectangle().fill(Cor.linha).frame(height: 1) }
                    }
                }
                let dif = a.totalMl - ritmo * a.metaMl
                Cab("ritmo do dia", "\(litros(abs(dif))) l \(dif < 0 ? "atrás" : "na frente")", cor: dif < 0 ? Cor.sinalTexto : Cor.tinta)
                Ritmo(agua: a, agora: agora).frame(height: 118).padding(.top, 16)
                HStack { ForEach([6, 10, 14, 18, 22], id: \.self) { h in Mono("\(doisDigitos(h))h", 11); if h < 22 { Spacer() } } }.padding(.top, 6)
                if let h = hs.max(by: { $0.serie < $1.serie }), h.serie > 0 {
                    Fecho(numero: "\(h.serie)", frase: h.serie == 1 ? "dia seguido" : "dias seguidos", detalhe: "\(h.habito.title) · maior série")
                }
            }
        }
    }

    private func falta(_ a: AguaDoDia, _ agora: Int) -> some View {
        let falta = max(0, a.metaMl - a.totalMl), k = Int((falta / 250).rounded(.up)), livre = 22 * 60 - agora
        return Group {
            if falta == 0 {
                Explica(("meta batida", true), (" · o resto é bônus", false))
            } else if livre > 0 {
                Explica((k == 1 ? "falta " : "faltam ", false), (plural(k, "copo", "copos"), true), (" · um a cada ", false), (duracao(max(1, livre / k)), true), (" até 22h", false))
            } else {
                Explica((k == 1 ? "falta " : "faltam ", false), (plural(k, "copo", "copos"), true))
            }
        }
    }

    private func peca(_ a: AguaDoDia, _ ritmo: Double) -> some View {
        var soma = 0.0
        let meta = max(1, a.metaMl)
        let goles = a.goles.suffix(6)
        soma = a.goles.dropLast(goles.count).reduce(0) { $0 + $1.ml }
        let marcas = goles.map { g -> PecaGarrafa.Marca in
            let de = soma / meta
            soma += g.ml
            return .init(de: de, ate: soma / meta, tipo: .gole, rotulo: Rotulo(mono: g.hora, texto: "\(Int(g.ml)) ml"))
        } + [
            .init(de: ritmo, ate: ritmo, tipo: .ritmo, rotulo: Rotulo(mono: "era pra ter", texto: "\(litros(ritmo * meta)) l", tom: .agora)),
            .init(de: 1, ate: 1, tipo: .meta, rotulo: Rotulo(mono: "meta", texto: "\(litros(meta)) l")),
        ]
        return PecaVista(peca: garrafa, rotulos: marcas.map(\.rotulo), altura: 380, descricao: "Garrafa com a água de hoje. Toque para beber 250 ml.")
            .padding(.top, 18)
            .onChange(of: marcas, initial: true) { garrafa.por(a.totalMl / meta, marcas, ritmo: ritmo) }
            .onChange(of: a.totalMl) { antes, depois in if depois > antes { garrafa.respingar() } }
            .onAppear { garrafa.aoBeber = { loja.beber(250) } }
            .accessibilityAction(named: "Beber 250 ml") { loja.beber(250) }
    }

    @ViewBuilder private func habitos(_ hs: [HabitoDoDia]) -> some View {
        Grade {
            ForEach(hs) { h in
                Az(numero: "\(h.serie)", sufixo: h.serie == 1 ? "dia" : "dias", nome: h.habito.title, detalhe: h.feito ? "feito hoje" : h.cabe ? "falta hoje" : "fora do dia", ok: "checkmark", cheio: h.feito, id: "habito-\(h.habito.title)") {
                    loja.alternarHabito(h.habito, feito: h.feito)
                }
            }
        }
        let feitos = hs.reduce(0) { s, h in s + (quadro.habitos[h.id]?.filter { $0 }.count ?? 0) }
        Cab("últimos 7 dias", "\(feitos * 100 / (hs.count * 7))%")
        ForEach(hs) { h in
            let dias = quadro.habitos[h.id] ?? Array(repeating: false, count: 7)
            HStack(spacing: 0) {
                Button { loja.folha = .habito(h.id) } label: { Text(h.habito.title).font(Fonte.sans(13)).foregroundStyle(Cor.tinta).lineLimit(1).frame(width: 98, alignment: .leading).frame(minHeight: 48).contentShape(Rectangle()) }
                    .buttonStyle(.plain).padding(.trailing, 6).accessibilityIdentifier("editar-\(h.habito.title)").accessibilityLabel("Editar \(h.habito.title)")
                ForEach(0..<7, id: \.self) { i in
                    let on = dias[i]
                    Button { if let dia = DiaLocal.somar(loja.diaAtual(), i - 6) { loja.alternarHabito(h.habito, dia: dia, feito: on) } } label: {
                        RoundedRectangle(cornerRadius: 1).fill(on ? Cor.tinta : i == 6 ? .clear : Cor.apagado).strokeBorder(i == 6 && !on ? Cor.sinal : .clear, lineWidth: 1.5)
                            .frame(height: 8).padding(.horizontal, 2).frame(maxWidth: .infinity, minHeight: 48).contentShape(Rectangle())
                    }
                    .buttonStyle(Mola(escala: 1.25)).accessibilityLabel("\(h.habito.title), \(nomeDoDia(i - 6))").accessibilityIdentifier("marca-\(h.habito.title)-\(6 - i)").accessibilityAddTraits(on ? .isSelected : [])
                }
                Mono("\(dias.filter { $0 }.count) de 7", 11).frame(width: 48, alignment: .trailing)
            }
            .overlay(alignment: .bottom) { Rectangle().fill(Cor.linha).frame(height: 1) }
        }
    }
}

private struct Ritmo: View {
    let agua: AguaDoDia
    let agora: Int

    var body: some View {
        Canvas { g, t in
            let W = Double(t.width), H = Double(t.height), meta = max(1, agua.metaMl)
            var x = 0.0
            while x < W {
                let m = 360 + x / W * 960
                if m > Double(agora) { break }
                let f = agua.goles.reduce(0) { $0 + (Double($1.minuto) <= m ? $1.ml : 0) } / meta, h = max(2, min(1, f) * (H - 8))
                g.fill(Path(CGRect(x: x, y: H - h, width: 1.4, height: h)), with: .color(f >= (m - 360) / 960 ? Cor.azul : Cor.tinta))
                x += 4
            }
            var reta = Path()
            reta.move(to: pt(0, H))
            reta.addLine(to: pt(W, 8))
            g.stroke(reta, with: .color(.hex(0x75736C)), style: StrokeStyle(lineWidth: 1, dash: [2, 4]))
            let a = max(8, min(W - 8, Double(agora - 360) / 960 * W))
            g.fill(Path(CGRect(x: a - 1, y: 8, width: 2, height: H - 8)), with: .color(Cor.sinal))
            g.fill(.elipse(a, 10, 8, 8), with: .color(Cor.sinal))
        }
        .accessibilityHidden(true)
    }
}
