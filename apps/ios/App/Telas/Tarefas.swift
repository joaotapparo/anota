import AnotaKit
import SwiftUI

struct TarefasTela: View {
    @Environment(Loja.self) private var loja
    let painel: Painel
    let quadro: Quadro
    let v: Vista
    @State private var engrenagens = PecaEngrenagens()

    @State private var mostraTudo = false

    private let limiteSemData = 10
    private var projetos: Set<String> { Set(painel.projetos.map(\.id)) }
    private var abas: [(Vista, String)] { [(.abertas, "abertas")] + painel.projetos.map { (.projeto($0.id), $0.name.lowercased()) } + [(.compras, "compras")] }

    var body: some View {
        let compras = loja.dinheiro.compras
        Tela { _ in
            TopoAbas(itens: abas.map { ($0.0, $0.1, "\(quantas($0.0))") }, atual: v, prefixo: "vista") { nova in
                loja.area = nil
                mostraTudo = false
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
        case .abertas: quadro.abertas(projetos: projetos, offset: offsetLocal())
        case .projeto(let id): quadro.doProjeto(id)
        case .compras: []
        }
    }

    private var feitas: [Tarefa] {
        guard case .projeto(let id) = v else { return quadro.feitasHoje }
        return quadro.feitasHoje.filter { $0.projectId == id }
    }

    private func daArea(_ ts: [Tarefa]) -> [Tarefa] {
        switch loja.area {
        case nil: ts
        case semAreaId: ts.filter(\.semArea)
        case let area?: ts.filter { $0.areaId == area }
        }
    }

    @ViewBuilder private var lista: some View {
        let l = daArea(base(v)), feitas = daArea(feitas), grupos = quadro.grupos(l, offset: offsetLocal()), total = quadro.levam(l)
        let atrasadas = grupos.first { $0.0 == .atrasadas }?.1.count ?? 0
        Numero(texto: doisDigitos(l.count), pede: 100, id: "tarefas-numero") {
            VStack(alignment: .leading, spacing: 2) {
                Mono("\(l.count == 1 ? "aberta" : "abertas")\n\(v == .abertas ? "ao todo" : "no projeto")")
                if atrasadas > 0 { Mono(plural(atrasadas, "atrasada", "atrasadas"), cor: Cor.sinalTexto) }
            }
        }
        if let nome = loja.area == semAreaId ? "sem área" : loja.nomeDaArea(loja.area) {
            Button { withAnimation(.smooth(duration: 0.35)) { loja.area = nil } } label: { Explica(("só ", false), (nome, true), (" · toque para ver tudo", false)).contentShape(Rectangle()) }
                .buttonStyle(.plain).accessibilityIdentifier("tirar-filtro")
        } else {
            Explica(("levam ", false), (duracao(total), true), (feitas.isEmpty ? "" : " · \(plural(feitas.count, "feita", "feitas")) hoje", false))
        }
        areas
        if l.isEmpty { Vazio(texto: "tudo feito por aqui") }
        ForEach(grupos, id: \.0) { g, ts in
            let curto = g == .semData && !mostraTudo && ts.count > limiteSemData
            Cab(g.nome, duracao(quadro.levam(ts)))
            ForEach(curto ? Array(ts.prefix(limiteSemData)) : ts) { t in
                LinhaTarefa(t: t, nota: nota(t, g), alerta: g == .atrasadas)
                if t.semArea { triagem(t) }
            }
            if curto {
                Button { withAnimation(.smooth(duration: 0.35)) { mostraTudo = true } } label: {
                    Mono("+ mostrar mais \(ts.count - limiteSemData)").frame(maxWidth: .infinity, minHeight: 48, alignment: .leading).contentShape(Rectangle())
                }
                .buttonStyle(.plain).accessibilityIdentifier("mostrar-mais")
            }
        }
        if !feitas.isEmpty {
            Cab("concluídas", "\(feitas.count)")
            ForEach(feitas) { LinhaTarefa(t: $0, nota: duracao(quadro.leva($0))) }
        }
        if v == .abertas {
            FaixaPomodoro()
            semana
        }
    }

    @ViewBuilder private var areas: some View {
        let todas = base(v) + feitas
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

    private func nota(_ t: Tarefa, _ g: GrupoAbertas) -> String {
        switch g {
        case .atrasadas: nomeDoDia(diasAte(t))
        case .hoje: minutoDe(t).map(horaCheia) ?? duracao(quadro.leva(t))
        case .proximas: [nomeDoDia(diasAte(t)), minutoDe(t).map(horaCheia)].compactMap { $0 }.joined(separator: " ")
        case .semData: duracao(quadro.leva(t))
        }
    }

    private func triagem(_ t: Tarefa) -> some View {
        Trilho {
            ForEach(painel.areas) { a in Op(texto: a.name, id: "triar-\(a.name)", rotulo: "Mover \(t.title) para \(a.name)") { loja.mover(t, para: a) } }
            Op(texto: "compras", rotulo: "Mover \(t.title) para compras") { loja.moverParaCompras(t) }
        }
        .padding(.vertical, 9).overlay(alignment: .bottom) { Rectangle().fill(Cor.linha).frame(height: 1) }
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
