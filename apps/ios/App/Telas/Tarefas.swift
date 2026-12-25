import AnotaKit
import SwiftUI

struct TarefasTela: View {
    @Environment(Loja.self) private var loja
    @Environment(\.paleta) private var p
    let painel: Painel
    let v: Vista

    var body: some View {
        VStack(spacing: 0) {
            Topo(kicker: "tarefas · \(nome(v).lowercased())", titulo: titulo(v)) {
                NumeroGrande(valor: abertas(v), legenda: v == .inbox ? "sem área" : v == .areas ? "áreas" : v == .compras ? "na lista" : "abertas")
                    .accessibilityIdentifier("tarefas-numero")
            }
            Vistas(painel: painel, vista: v)
            Group {
                switch v {
                case .hoje: ListaHoje(h: painel.hoje)
                case .inbox: ListaInbox(itens: painel.inbox)
                case .areas: GradeAreas(painel: painel)
                case .compras: ListaCompras(itens: loja.dinheiro.compras)
                case .area(let id): ListaSimples(tarefas: loja.area(id).map(loja.daArea) ?? [], vazio: "nada por aqui. tudo em ordem.")
                case .projeto(let id): ListaSimples(tarefas: loja.doProjeto(id), vazio: "projeto sem tarefas abertas.")
                }
            }
            .frame(maxHeight: .infinity)
            .transition(.opacity)
            .id(v)
        }
        .animation(.smooth(duration: 0.3), value: v)
    }

    private func nome(_ v: Vista) -> String {
        switch v {
        case .hoje: "Hoje"
        case .inbox: "Inbox"
        case .areas: "Áreas"
        case .compras: "Compras"
        case .area(let id): loja.nomeDaArea(id) ?? "Área"
        case .projeto(let id): painel.projetos.first { $0.id == id }?.name ?? "Projeto"
        }
    }

    private func titulo(_ v: Vista) -> String {
        switch v {
        case .inbox: "Triagem"
        case .areas: "Onde está tudo"
        case .compras: "Lista de compras"
        default: nome(v)
        }
    }

    private func abertas(_ v: Vista) -> Int {
        switch v {
        case .hoje: painel.hoje.abertas.count
        case .inbox: painel.inbox.count
        case .areas: painel.areas.count
        case .compras: loja.dinheiro.compras.filter { $0.checkedAt == nil }.count
        case .area(let id): painel.abertasPorArea[id] ?? 0
        case .projeto(let id): (painel.projetoTotal[id] ?? 0) - (painel.projetoFeitas[id] ?? 0)
        }
    }
}

private struct Vistas: View {
    @Environment(Loja.self) private var loja
    @Environment(\.paleta) private var p
    let painel: Painel
    let vista: Vista

    var body: some View {
        ScrollViewReader { rolar in
            ScrollView(.horizontal) {
                HStack(spacing: 6) {
                    botao(.hoje, "Hoje", painel.hoje.abertas.count)
                    botao(.inbox, "Inbox", painel.inbox.count)
                    botao(.compras, "Lista", loja.dinheiro.compras.filter { $0.checkedAt == nil }.count)
                    botao(.areas, "Áreas", nil)
                    ForEach(painel.areas) { a in botao(.area(a.id), a.name, painel.abertasPorArea[a.id] ?? 0) }
                    ForEach(painel.projetos) { pr in botao(.projeto(pr.id), pr.name, (painel.projetoTotal[pr.id] ?? 0) - (painel.projetoFeitas[pr.id] ?? 0)) }
                }
                .padding(.horizontal, 22)
                .padding(.vertical, 4)
            }
            .scrollIndicators(.hidden)
            .onChange(of: vista) { _, nova in withAnimation(.smooth) { rolar.scrollTo(nova, anchor: .center) } }
        }
        .padding(.top, 14)
        .padding(.bottom, 4)
    }

    private func botao(_ v: Vista, _ nome: String, _ n: Int?) -> some View {
        let ativa = vista == v
        return Button { loja.vista = v } label: {
            HStack(spacing: 7) {
                Text(nome).font(Fonte.sans(13, .medium))
                if let n { Text(String(format: "%02d", n)).font(Fonte.mono(11)).foregroundStyle(ativa ? Color.hex(0x9A9891) : p.apagado) }
            }
            .foregroundStyle(ativa ? p.fundo : p.texto)
            .padding(.horizontal, 12).frame(height: 34)
            .background(ativa ? p.texto : .clear, in: Capsule())
            .overlay(Capsule().strokeBorder(ativa ? p.texto : p.texto.opacity(0.16), lineWidth: 1.5))
        }
        .buttonStyle(Mola(escala: 0.92))
        .id(v)
        .animation(.smooth(duration: 0.3), value: ativa)
        .accessibilityAddTraits(ativa ? .isSelected : [])
        .accessibilityIdentifier("vista-\(nome)")
    }
}

struct LinhaTarefa: View {
    @Environment(Loja.self) private var loja
    @Environment(\.paleta) private var p
    let t: Tarefa
    var atrasada = false

    var body: some View {
        HStack(spacing: 8) {
            CaixaRedonda(t: t)
            VStack(alignment: .leading, spacing: 2) {
                Text(t.title).font(Fonte.sans(15)).foregroundStyle(t.feita ? p.apagado : p.texto)
                    .strikethrough(t.feita, color: p.apagado).lineLimit(1)
                meta
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            Text(loja.area(t.areaId)?.codigo ?? "IN").font(Fonte.mono(10.5, .medium)).foregroundStyle(p.texto)
                .frame(minWidth: 30, minHeight: 22).padding(.horizontal, 4)
                .background(Color.hex(0xDEDCD5), in: RoundedRectangle(cornerRadius: 6, style: .continuous))
        }
        .padding(.vertical, 4)
        .padding(.trailing, 10)
        .contentShape(Rectangle())
        .onTapGesture { loja.foco = t.id }
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("tarefa")
        .accessibilityValue(t.feita ? "feita" : "aberta")
    }

    @ViewBuilder
    private var meta: some View {
        let partes: [(String, Bool)] = [
            atrasada ? (quando(t), true) : nil,
            horaLocal(t.dueAt).flatMap { atrasada ? nil : ($0, false) },
            !atrasada && horaLocal(t.dueAt) == nil && t.dueAt != nil ? (quando(t), false) : nil,
            t.recurrence != nil ? ("↻ repete", false) : nil,
            t.pinned ? ("fixada", false) : nil,
            t.notes.isEmpty ? nil : ("nota", false),
        ].compactMap { $0 }
        if !partes.isEmpty {
            HStack(spacing: 6) {
                ForEach(Array(partes.enumerated()), id: \.offset) { _, parte in
                    Text(parte.0).foregroundStyle(parte.1 ? p.acento : p.apagado)
                }
            }
            .font(Fonte.mono(10.5)).textCase(.uppercase).lineLimit(1)
        }
    }
}

private struct EstiloLinha: ViewModifier {
    func body(content: Content) -> some View {
        content
            .listRowBackground(Color.clear)
            .listRowInsets(EdgeInsets(top: 0, leading: 12, bottom: 0, trailing: 12))
            .listRowSeparator(.hidden)
    }
}

private struct ListaBase<Conteudo: View>: View {
    @ViewBuilder var conteudo: Conteudo

    var body: some View {
        List {
            conteudo
            Color.clear.frame(height: 130).listRowBackground(Color.clear).listRowSeparator(.hidden)
        }
        .listStyle(.plain)
        .scrollContentBackground(.hidden)
        .scrollIndicators(.hidden)
        .environment(\.defaultMinListRowHeight, 0)
    }
}

private struct Deslizar: ViewModifier {
    @Environment(Loja.self) private var loja
    @Environment(\.paleta) private var p
    let t: Tarefa

    func body(content: Content) -> some View {
        content
            .swipeActions(edge: .leading, allowsFullSwipe: true) {
                Button { loja.alternar(t) } label: { Label(t.feita ? "reabrir" : "concluir", systemImage: t.feita ? "arrow.uturn.backward" : "checkmark") }.tint(p.acento)
            }
            .swipeActions(edge: .trailing, allowsFullSwipe: true) {
                if !t.feita { Button { loja.adiar(t) } label: { Label("adiar", systemImage: "arrow.right") }.tint(p.texto) }
            }
    }
}

private enum Linha: Identifiable {
    case vazio(String)
    case cabeca(String, Int, Bool)
    case tarefa(Tarefa, Bool)

    var id: String {
        switch self {
        case .vazio(let texto): "vazio-\(texto)"
        case .cabeca(let titulo, _, _): "cabeca-\(titulo)"
        case .tarefa(let t, _): t.id
        }
    }
}

private struct Linhas: View {
    @Environment(\.paleta) private var p
    let linhas: [Linha]

    var body: some View {
        ListaBase {
            ForEach(linhas) { l in
                switch l {
                case .vazio(let texto): Vazio(texto: texto).modifier(EstiloLinha())
                case .cabeca(let titulo, let n, let quente): CabecaGrupo(titulo: titulo, n: n, cor: quente ? p.acento : nil).modifier(EstiloLinha())
                case .tarefa(let t, let atrasada): LinhaTarefa(t: t, atrasada: atrasada).modifier(EstiloLinha()).modifier(Deslizar(t: t))
                }
            }
        }
    }
}

private struct ListaHoje: View {
    let h: Hoje

    var body: some View {
        var linhas: [Linha] = []
        if h.total == 0 { linhas.append(.vazio("nada para hoje.")) }
        for (titulo, ts, atrasada) in [("atrasadas", h.atrasadas, true), ("hoje", h.hoje, false), ("concluídas", h.feitas, false)] where !ts.isEmpty {
            linhas.append(.cabeca(titulo, ts.count, atrasada))
            linhas += ts.map { .tarefa($0, atrasada) }
        }
        if h.total > 0 && h.abertas.isEmpty { linhas.append(.vazio("tudo feito.")) }
        return Linhas(linhas: linhas)
    }
}

private struct ListaSimples: View {
    let tarefas: [Tarefa]
    let vazio: String

    var body: some View {
        Linhas(linhas: tarefas.isEmpty ? [.vazio(vazio)] : tarefas.map { .tarefa($0, false) })
    }
}

private struct ListaInbox: View {
    @Environment(\.paleta) private var p
    let itens: [Tarefa]

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 8) {
                (Text("Um toque no código manda a tarefa para a área. ") + Text("Zerar a inbox").font(Fonte.serifa(16)).foregroundStyle(p.texto) + Text(" é o objetivo."))
                    .font(Fonte.sans(13.5)).foregroundStyle(p.dim).lineSpacing(2)
                    .padding(.horizontal, 8).padding(.bottom, 4)
                if itens.isEmpty {
                    VStack(spacing: 6) {
                        Text("00").font(Fonte.ponto(96)).foregroundStyle(p.acento)
                        Text("inbox zerada.").font(Fonte.serifa(24)).foregroundStyle(p.texto)
                    }
                    .frame(maxWidth: .infinity)
                    .padding(.top, 40)
                    .transition(.scale(scale: 0.8).combined(with: .opacity))
                }
                ForEach(itens) { t in CartaoInbox(t: t).transition(.asymmetric(insertion: .move(edge: .top).combined(with: .opacity), removal: .move(edge: .trailing).combined(with: .opacity))) }
            }
            .padding(.horizontal, 14)
            .padding(.top, 10)
            .padding(.bottom, 130)
            .animation(.spring(duration: 0.5, bounce: 0.25), value: itens.map(\.id))
        }
        .scrollIndicators(.hidden)
    }
}

private struct CartaoInbox: View {
    @Environment(Loja.self) private var loja
    @Environment(\.paleta) private var p
    let t: Tarefa

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack(alignment: .top, spacing: 4) {
                Text(t.title).font(Fonte.sans(15)).foregroundStyle(p.texto).frame(maxWidth: .infinity, alignment: .leading)
                    .contentShape(Rectangle())
                    .onTapGesture { loja.foco = t.id }
                if let d = t.dueAt { Text(quando(dueAt: d, pinned: false)).rotulo(p, tamanho: 10) }
            }
            HStack(spacing: 5) {
                ForEach(loja.painel.areas) { a in
                    Button { loja.mover(t, para: a) } label: {
                        Text(a.codigo).font(Fonte.mono(11, .medium)).foregroundStyle(p.texto)
                            .frame(maxWidth: .infinity, minHeight: 30)
                            .background(Color.hex(0xE3E1DA), in: RoundedRectangle(cornerRadius: 9, style: .continuous))
                    }
                    .buttonStyle(Mola(escala: 0.88))
                    .accessibilityLabel("Mover para \(a.name)")
                }
                Button { loja.alternar(t) } label: {
                    Image(systemName: "checkmark").font(.system(size: 12, weight: .semibold)).foregroundStyle(p.texto)
                        .frame(width: 38, height: 30)
                        .overlay(RoundedRectangle(cornerRadius: 9, style: .continuous).strokeBorder(p.texto.opacity(0.2), lineWidth: 1.5))
                }
                .buttonStyle(Mola(escala: 0.88))
                .accessibilityLabel("Concluir \(t.title)")
            }
        }
        .padding(.horizontal, 12).padding(.top, 12).padding(.bottom, 10)
        .cartao(p)
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("tarefa")
    }
}

private struct GradeAreas: View {
    @Environment(\.paleta) private var p
    let painel: Painel

    var body: some View {
        ScrollView {
            VStack(spacing: 10) {
                LazyVGrid(columns: [GridItem(.flexible(), spacing: 8), GridItem(.flexible(), spacing: 8)], spacing: 8) {
                    ForEach(Array(painel.areas.enumerated()), id: \.element.id) { i, a in CartaoArea(area: a, abertas: painel.abertasPorArea[a.id] ?? 0, quente: i == 0) }
                }
                ForEach(painel.projetos) { pr in CartaoProjeto(projeto: pr, feitas: painel.projetoFeitas[pr.id] ?? 0, total: painel.projetoTotal[pr.id] ?? 0) }
                if painel.areas.isEmpty { Vazio(texto: "nenhuma área ainda.") }
            }
            .padding(.horizontal, 16)
            .padding(.top, 14)
            .padding(.bottom, 130)
        }
        .scrollIndicators(.hidden)
    }
}

private struct CartaoArea: View {
    @Environment(Loja.self) private var loja
    @Environment(\.paleta) private var p
    let area: Area
    let abertas: Int
    let quente: Bool

    var body: some View {
        let tinta = quente ? p.noAcento : p.texto
        Button { loja.vista = .area(area.id) } label: {
            VStack(alignment: .leading, spacing: 0) {
                Text(area.codigo).font(Fonte.ponto(22)).tracking(0.9)
                Spacer(minLength: 0)
                Text(String(format: "%02d", abertas)).font(Fonte.sans(52, .ultraLight)).tracking(-3).monospacedDigit()
                    .contentTransition(.numericText(value: Double(abertas)))
                    .accessibilityIdentifier("conta-\(area.name)")
                Text(area.name).font(Fonte.sans(13)).opacity(0.8).lineLimit(1)
                HStack(spacing: 2) {
                    ForEach(0..<12, id: \.self) { k in
                        RoundedRectangle(cornerRadius: 1).fill(tinta.opacity(k < min(12, abertas) ? 1 : 0.18)).frame(height: 3)
                    }
                }
                .padding(.top, 8)
            }
            .foregroundStyle(tinta)
            .padding(14)
            .frame(maxWidth: .infinity, minHeight: 150, maxHeight: 150, alignment: .leading)
            .background {
                if quente { RoundedRectangle(cornerRadius: 20, style: .continuous).fill(p.acento) } else { RoundedRectangle(cornerRadius: 20, style: .continuous).fill(p.painel) }
            }
            .overlay(RoundedRectangle(cornerRadius: 20, style: .continuous).strokeBorder(.black.opacity(quente ? 0 : 0.05)))
        }
        .buttonStyle(Mola(escala: 0.95))
        .accessibilityLabel("\(area.name), \(abertas) abertas")
    }
}

private struct CartaoProjeto: View {
    @Environment(Loja.self) private var loja
    @Environment(\.paleta) private var p
    let projeto: Projeto
    let feitas: Int
    let total: Int

    var body: some View {
        let f = total == 0 ? 0 : Double(feitas) / Double(total)
        Button { loja.vista = .projeto(projeto.id) } label: {
            HStack(spacing: 14) {
                ZStack {
                    Anel(fracao: f, cor: p.acento, espessura: 5).frame(width: 52, height: 52)
                    Text("\(Int((f * 100).rounded()))%").font(Fonte.mono(12, .medium))
                }
                .frame(width: 64, height: 64)
                VStack(alignment: .leading, spacing: 2) {
                    Text("projeto").rotulo(p, cor: Color.hex(0x8D8C86), tamanho: 10)
                    Text(projeto.name).font(Fonte.sans(18, .medium)).lineLimit(1)
                    Text("\(feitas) de \(total) feitas\(loja.nomeDaArea(projeto.areaId).map { " · \($0.lowercased())" } ?? "")").font(Fonte.mono(11)).foregroundStyle(Color.hex(0xBDBCB6))
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                Image(systemName: "arrow.up.right").font(.system(size: 15, weight: .medium)).foregroundStyle(Color.hex(0x111111))
                    .frame(width: 40, height: 40).background(p.claroConsole, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
            }
            .padding(14)
            .console(20)
        }
        .buttonStyle(Mola(escala: 0.97))
    }
}
