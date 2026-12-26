import AnotaKit
import SwiftUI

struct TarefasTela: View {
    @Environment(Loja.self) private var loja
    let painel: Painel
    let quadro: Quadro
    let v: Vista
    @State private var engrenagens = PecaEngrenagens()
    @State private var tempo: Int?

    var body: some View {
        let compras = loja.dinheiro.compras
        Tela { _ in
            TopoAbas(itens: Vista.allCases.map { ($0, $0.rawValue, "\(quantas($0))") }, atual: v, prefixo: "vista") { nova in
                loja.area = nil
                tempo = nil
                withAnimation(.smooth(duration: 0.3)) { loja.vista = nova }
            }
        } corpo: {
            if v == .compras { ComprasCorpo(itens: compras) } else { lista }
        }
        .id(v)
    }

    private func quantas(_ x: Vista) -> Int { x == .compras ? loja.dinheiro.compras.filter { $0.checkedAt == nil }.count : base(x).count }

    private func base(_ x: Vista) -> [Tarefa] {
        switch x {
        case .hoje: painel.hoje.abertas
        case .proximos: quadro.proximas(offset: offsetLocal())
        case .inbox: painel.inbox
        case .todas: quadro.todas
        case .compras: []
        }
    }

    private func daArea(_ ts: [Tarefa]) -> [Tarefa] { loja.area == nil ? ts : ts.filter { $0.areaId == loja.area } }

    @ViewBuilder private var lista: some View {
        let l = daArea(base(v)), feitas = daArea(painel.hoje.feitas), atrasadas = painel.hoje.atrasadas.count, total = quadro.levam(l)
        Numero(texto: doisDigitos(l.count), pede: 100, id: "tarefas-numero") {
            VStack(alignment: .leading, spacing: 2) {
                Mono([.hoje: "abertas\npara hoje", .proximos: "marcadas\npara depois", .inbox: "notas\nsem lugar", .todas: "abertas\nao todo"][v] ?? "")
                if v == .hoje, atrasadas > 0 { Mono(plural(atrasadas, "atrasada", "atrasadas"), cor: Cor.sinalTexto) }
            }
        }
        if let nome = loja.nomeDaArea(loja.area) {
            Explica(("só ", false), (nome, true), (" · toque de novo para ver tudo", false))
        } else if v == .hoje {
            Explica(("levam ", false), (duracao(total), true), (" · \(feitas.count) de \(painel.hoje.total) feitas", false))
        } else {
            Explica(("levam ", false), (duracao(total), true))
        }
        if v != .inbox { areas }
        if l.isEmpty { Vazio(texto: v == .inbox ? "nada esperando lugar" : v == .proximos ? "nada marcado para depois" : "tudo feito por aqui") }
        ForEach(grupos(l), id: \.0) { nome, ts in
            Cab(nome, duracao(quadro.levam(ts)))
            ForEach(ts) { t in
                LinhaTarefa(t: t, nota: nota(t), alerta: v == .hoje && t.atrasada)
                if v == .inbox { triagem(t) }
            }
        }
        if v == .hoje {
            if !feitas.isEmpty {
                Cab("concluídas", "\(feitas.count)")
                ForEach(feitas) { LinhaTarefa(t: $0, nota: nota($0)) }
            }
            seTiver(l, total)
            semana
        }
    }

    @ViewBuilder private var areas: some View {
        let todas = v == .hoje ? painel.hoje.abertas + painel.hoje.feitas : base(v)
        let itens = painel.areas.compactMap { a -> PecaEngrenagens.Item? in
            let l = todas.filter { $0.areaId == a.id }, ab = l.filter { !$0.feita }
            return l.isEmpty ? nil : PecaEngrenagens.Item(id: a.id, nome: a.name, abertas: ab.count, total: l.count, atraso: ab.contains(where: \.atrasada), ativa: loja.area == a.id)
        }.sorted { $0.abertas > $1.abertas }.prefix(3)
        if !itens.isEmpty {
            PecaVista(peca: engrenagens, rotulos: itens.map(PecaEngrenagens.rotulo), altura: 300, descricao: "Uma engrenagem por área. Toque para filtrar.")
                .padding(.top, 18)
                .onChange(of: Array(itens), initial: true) { engrenagens.por(Array(itens)) }
                .onChange(of: loja.giros) { engrenagens.pulsar() }
                .onAppear { engrenagens.aoTocarRotulo = { id in withAnimation(.smooth(duration: 0.35)) { loja.area = loja.area == id ? nil : id } } }
        }
    }

    private func grupos(_ l: [Tarefa]) -> [(String, [Tarefa])] {
        let g: [(String, [Tarefa])] = switch v {
        case .hoje: [("atrasadas", l.filter(\.atrasada)), ("hoje", l.filter { !$0.atrasada })]
        case .todas: painel.areas.map { a in (a.name.lowercased(), l.filter { $0.areaId == a.id }) } + [("inbox", l.filter { $0.areaId == nil })]
        case .inbox: [("para dar um lugar", l)]
        default: [("por data", l)]
        }
        return g.filter { !$0.1.isEmpty }
    }

    private func nota(_ t: Tarefa) -> String {
        if v == .hoje { return t.atrasada ? nomeDoDia(diasAte(t)) : minutoDe(t).map(horaCheia) ?? duracao(quadro.leva(t)) }
        if t.dueAt == nil { return duracao(quadro.leva(t)) }
        return [nomeDoDia(diasAte(t)), minutoDe(t).map(horaCheia)].compactMap { $0 }.joined(separator: " ")
    }

    private func triagem(_ t: Tarefa) -> some View {
        Trilho {
            ForEach(painel.areas) { a in Op(texto: a.name, id: "triar-\(a.name)", rotulo: "Mover \(t.title) para \(a.name)") { loja.mover(t, para: a) } }
            Op(texto: "compras", rotulo: "Mover \(t.title) para compras") { loja.moverParaCompras(t) }
        }
        .padding(.vertical, 9).overlay(alignment: .bottom) { Rectangle().fill(Cor.linha).frame(height: 1) }
    }

    private func cabem(_ l: [Tarefa], _ m: Int) -> [Tarefa] {
        var resta = m
        return l.sorted { quadro.leva($0) < quadro.leva($1) }.filter { t in
            let k = quadro.leva(t)
            guard k <= resta else { return false }
            resta -= k
            return true
        }
    }

    @ViewBuilder private func seTiver(_ l: [Tarefa], _ total: Int) -> some View {
        if !l.isEmpty {
            Cab("se eu tiver")
            Grade {
                ForEach([15, 30, 60], id: \.self) { m in
                    let s = cabem(l, m)
                    Az(numero: m < 60 ? "\(m)" : "1", sufixo: m < 60 ? "min" : "h", nome: s.isEmpty ? "não cabe nada" : s.count == 1 ? "cabe 1" : "cabem \(s.count)", detalhe: s.first?.title ?? "pegue mais tempo", ok: "arrow.right", cheio: tempo == m, id: "tempo-\(m)") {
                        guard let t = s.first else { return }
                        tempo = m
                        loja.folha = .agora(t.id)
                    }
                }
                Az(numero: duracao(total).replacingOccurrences(of: " min", with: ""), sufixo: total < 60 ? "min" : "", nome: "tudo que falta", detalhe: "sem limite", ok: "arrow.right") { loja.folha = .agora(nil) }
            }
        }
    }

    @ViewBuilder private var semana: some View {
        let f = quadro.feitasPorDia, sete = Array(f.suffix(7)), antes = f.prefix(7).reduce(0, +), agora = sete.reduce(0, +), maior = Double(max(1, sete.max() ?? 1))
        let hoje = partesLocais(agoraMs(), offsetLocal()).diaSemana
        if agora + antes > 0 {
            Cab("feitas por dia")
            Hastes(itens: sete.indices.map { ("\(sete[$0])", diasSemanaCurto[(hoje + $0 + 1) % 7], Double(sete[$0]) / maior) }, atual: 6)
            Fecho(numero: "\(agora)", frase: "feitas em 7 dias", detalhe: agora == antes ? "igual aos 7 anteriores" : "\(abs(agora - antes)) a \(agora > antes ? "mais" : "menos") que nos 7 anteriores")
        }
    }
}

struct ComprasCorpo: View {
    @Environment(Loja.self) private var loja
    let itens: [ItemCompra]
    @State private var cesta = PecaCesta()

    var body: some View {
        let falta = itens.filter { $0.checkedAt == nil }, pegos = itens.filter { $0.checkedAt != nil }
        let peca = itens.map { PecaCesta.Item(id: $0.id, nome: $0.title, quantidade: $0.quantity, pego: $0.checkedAt != nil) }
        Numero(texto: doisDigitos(falta.count), pede: 100, id: "compras-numero") { Mono("\(falta.count == 1 ? "item" : "itens")\npara pegar\n\(pegos.count) na cesta") }
        if itens.isEmpty {
            Vazio(texto: "lista vazia, por enquanto")
        } else {
            PecaVista(peca: cesta, rotulos: peca.filter { !$0.pego }.map(PecaCesta.rotulo), altura: 430, descricao: "Cesta de compras").padding(.top, 18)
                .onChange(of: peca, initial: true) { cesta.por(peca) }
                .onAppear { cesta.aoTocarRotulo = { id in if let i = loja.dinheiro.compras.first(where: { $0.id == id }) { loja.marcarCompra(i) } } }
            Cab("falta pegar", "\(falta.count)")
            if falta.isEmpty { Vazio(texto: "tudo na cesta") }
            ForEach(falta, content: linha)
            if !pegos.isEmpty {
                Cab("na cesta", "\(pegos.count)")
                ForEach(pegos, content: linha)
            }
        }
    }

    private func linha(_ i: ItemCompra) -> some View {
        let pego = i.checkedAt != nil
        return HStack(spacing: 0) {
            Button { loja.marcarCompra(i) } label: {
                HStack(spacing: 0) {
                    Bolinha(feita: pego).frame(width: 44, height: 48)
                    Text(i.title).font(Fonte.sans(15)).foregroundStyle(pego ? Cor.apoio : Cor.tinta).strikethrough(pego).lineLimit(1).frame(maxWidth: .infinity, alignment: .leading)
                    Mono(i.quantity, 11).lineLimit(1)
                }
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain).padding(.leading, -11)
            .accessibilityLabel("\(i.title)\(i.quantity.isEmpty ? "" : ", \(i.quantity)")").accessibilityIdentifier("compra-\(i.title)").accessibilityAddTraits(pego ? .isSelected : [])
            Button { loja.excluirCompra(i) } label: { Text("×").font(Fonte.mono(15)).foregroundStyle(Cor.apoio).frame(width: 44, height: 48).contentShape(Rectangle()) }
                .buttonStyle(.plain).padding(.trailing, -12).accessibilityLabel("Tirar \(i.title)")
        }
        .overlay(alignment: .bottom) { Rectangle().fill(Cor.linha).frame(height: 1) }
    }
}
