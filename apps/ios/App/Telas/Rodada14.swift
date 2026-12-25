import AnotaKit
import SwiftUI

func comReais(_ centavos: Int) -> String { "\(centavos < 0 ? "−" : "")R$ \(reais(abs(centavos)))" }

struct AnaliseVista: View {
    @Environment(\.paleta) private var p
    let dados: DadosDinheiro
    let mes: String
    let hoje: String

    var body: some View {
        let previsao = dados.prever(hoje: hoje), c = dados.comparar(mes: mes, hoje: hoje)
        let maior = max(1, c.categorias.map { max($0.par.atual, $0.par.anterior) }.max() ?? 1)
        VStack(alignment: .leading, spacing: 0) {
            Text("previsão para \(rotuloDoDia(previsao.ate, hoje: hoje))").rotulo(p, cor: p.dim)
            Text(comReais(previsao.saldoCents)).font(Fonte.sans(38, .light)).tracking(-1.8).monospacedDigit().lineLimit(1).minimumScaleFactor(0.5)
                .foregroundStyle(previsao.saldoCents < 0 ? p.acento : p.texto).padding(.top, 2)
                .accessibilityIdentifier("previsao-saldo")
            Text(previsao.itens.isEmpty ? "Nenhuma recorrente por cair este mês." : "Saldo de hoje, \(reais(previsao.entradasCents, sinal: true)) e \(reais(-previsao.saidasCents)).")
                .font(Fonte.sans(13)).foregroundStyle(p.dim).padding(.bottom, previsao.itens.isEmpty ? 0 : 6)
            ForEach(previsao.itens) { i in
                HStack(spacing: 10) {
                    Text(i.vencimento < hoje ? "atrasada" : rotuloDoDia(i.vencimento, hoje: hoje)).font(Fonte.mono(10.5)).foregroundStyle(i.vencimento < hoje ? p.acento : p.dim).frame(width: 62, alignment: .leading)
                    Text(i.recorrente.description).font(Fonte.sans(15)).foregroundStyle(p.texto).lineLimit(1)
                    Spacer(minLength: 4)
                    Text(reais(i.recorrente.kind == .entrada ? i.recorrente.amountCents : -i.recorrente.amountCents, sinal: true)).font(Fonte.sans(14, .medium)).monospacedDigit()
                        .foregroundStyle(i.recorrente.kind == .entrada ? p.ok : p.texto).fixedSize()
                }
                .padding(.vertical, 8)
                .overlay(alignment: .top) { Rectangle().fill(p.linha).frame(height: 1) }
            }
        }
        .padding(14).frame(maxWidth: .infinity, alignment: .leading).cartao(p)

        VStack(alignment: .leading, spacing: 0) {
            Text("\(Mes.nome(mes)) contra \(Mes.nome(Mes.somar(mes, -1)))\(c.ateODia.map { " · até o dia \($0)" } ?? "")").rotulo(p, cor: p.dim)
            if c.categorias.isEmpty {
                Text("Sem gastos nos dois meses.").font(Fonte.sans(14)).foregroundStyle(p.dim).padding(.top, 8)
            } else {
                Text(reais(c.total.diferenca, sinal: true)).font(Fonte.sans(30, .light)).tracking(-1.2).monospacedDigit().foregroundStyle(p.texto).padding(.top, 2)
                    .accessibilityIdentifier("comparacao-total")
                Text("\(reais(c.total.atual)) agora, \(reais(c.total.anterior)) antes").font(Fonte.sans(13)).foregroundStyle(p.dim).padding(.bottom, 6)
            }
            ForEach(c.categorias) { x in
                let d = x.par.diferenca
                VStack(alignment: .leading, spacing: 5) {
                    HStack {
                        Text(dados.nomeDaCategoria(x.categoria).lowercased()).font(Fonte.sans(15, .medium)).foregroundStyle(p.texto).lineLimit(1)
                        Spacer(minLength: 4)
                        Text(d == 0 ? "igual" : "\(d > 0 ? "↑" : "↓") \(reais(abs(d)))").font(Fonte.mono(11, .medium)).foregroundStyle(d > 0 ? p.acento : d < 0 ? p.ok : p.dim)
                    }
                    barra(x.par.atual, maior, p.texto)
                    barra(x.par.anterior, maior, p.linha2)
                    Text("\(reais(x.par.atual)) · antes \(reais(x.par.anterior))").font(Fonte.mono(10)).foregroundStyle(p.dim)
                }
                .padding(.vertical, 10)
                .overlay(alignment: .top) { Rectangle().fill(p.linha).frame(height: 1) }
                .accessibilityElement(children: .combine)
            }
        }
        .padding(14).frame(maxWidth: .infinity, alignment: .leading).cartao(p)
    }

    private func barra(_ valor: Int, _ maior: Int, _ cor: Color) -> some View {
        GeometryReader { g in Capsule().fill(cor).frame(width: max(2, g.size.width * Double(valor) / Double(maior))) }.frame(height: 5).accessibilityHidden(true)
    }
}

struct SemanaTela: View {
    @Environment(Loja.self) private var loja
    @Environment(\.paleta) private var p
    @Environment(\.dismiss) private var fechar
    let r: ResumoDaSemana

    var body: some View {
        let hoje = loja.diaAtual()
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                Text("\(rotuloDoDia(r.de, hoje: hoje)) a \(rotuloDoDia(r.ate, hoje: hoje))").rotulo(p, tamanho: 10.5).padding(.top, 34)
                Text("Sua semana").font(Fonte.sans(34, .medium)).tracking(-1.4).foregroundStyle(p.texto).accessibilityAddTraits(.isHeader)
                Text("Contra os mesmos dias da semana passada.").font(Fonte.sans(14)).foregroundStyle(p.dim).padding(.top, 2).padding(.bottom, 14)
                linha("tarefas feitas", "\(r.tarefas.atual)", r.tarefas, id: "tarefas") { "\($0)" }
                linha("hábitos cumpridos", "\(r.habitos.atual)", r.habitos, id: "habitos") { "\($0)" }
                linha("água por dia", "\(litros(Double(r.agua.atual))) l", r.agua, id: "agua") { "\(litros(Double($0))) l" }
                linha("gastos", "R$ \(reais(r.gastos.atual))", r.gastos, id: "gastos") { "R$ \(reais($0))" }
                if r.maiorCategoria != nil {
                    Text("Mais em \(loja.dinheiro.nomeDaCategoria(r.maiorCategoria).lowercased()): R$ \(reais(r.maiorCents)).").font(Fonte.sans(14)).foregroundStyle(p.dim).padding(.top, 12)
                }
                Button("Fechar") { fechar() }.buttonStyle(Pilula(cheia: true)).padding(.top, 24).accessibilityIdentifier("semana-fechar")
            }
            .padding(.horizontal, 22).padding(.bottom, 40)
        }
        .scrollIndicators(.hidden)
    }

    private func linha(_ nome: String, _ valor: String, _ par: Par, id: String, _ fmt: (Int) -> String) -> some View {
        let d = par.diferenca
        return HStack(alignment: .firstTextBaseline) {
            VStack(alignment: .leading, spacing: 3) {
                Text(nome).rotulo(p, cor: p.dim)
                Text(valor).font(Fonte.sans(38, .light)).tracking(-1.8).foregroundStyle(p.texto).monospacedDigit().lineLimit(1).minimumScaleFactor(0.5).accessibilityIdentifier("semana-\(id)")
            }
            Spacer(minLength: 8)
            Text(d == 0 ? "igual" : "\(fmt(abs(d))) a \(d > 0 ? "mais" : "menos")").font(Fonte.mono(11)).foregroundStyle(p.dim)
        }
        .padding(.vertical, 12)
        .overlay(alignment: .top) { Rectangle().fill(p.linha).frame(height: 1) }
    }
}

struct BuscaTela: View {
    @Environment(Loja.self) private var loja
    @Environment(\.paleta) private var p
    @Environment(\.dismiss) private var fechar
    @State private var texto = ""
    @State private var achados = Achados()
    @FocusState private var focado: Bool

    var body: some View {
        let hoje = loja.diaAtual()
        VStack(spacing: 0) {
            HStack(spacing: 10) {
                Image(systemName: "magnifyingglass").foregroundStyle(p.dim).accessibilityHidden(true)
                TextField("", text: $texto, prompt: Text("tarefa, gasto, hábito ou item").foregroundStyle(p.dim))
                    .font(Fonte.sans(17)).foregroundStyle(p.texto).focused($focado).submitLabel(.search).autocorrectionDisabled()
                    .accessibilityIdentifier("busca").accessibilityLabel("Buscar")
                if !texto.isEmpty {
                    Button { texto = "" } label: { Image(systemName: "xmark.circle.fill").foregroundStyle(p.apagado).frame(width: 34, height: 44) }.accessibilityLabel("Limpar busca")
                }
            }
            .padding(.leading, 14).padding(.trailing, 6).frame(minHeight: 50)
            .background(p.papel2, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
            .padding(.horizontal, 18).padding(.top, 30).padding(.bottom, 8)
            ScrollView {
                VStack(alignment: .leading, spacing: 0) {
                    if texto.allSatisfy(\.isWhitespace) {
                        Vazio(texto: "procure em tudo o que você anotou.")
                    } else if achados.vazio {
                        Vazio(texto: "nada com esse nome.")
                    }
                    grupo("tarefas", achados.tarefas) { t in
                        linha(t.title, t.feita ? "feita" : quando(t), id: "achado-tarefa") { ir { loja.foco = t.id } }
                    }
                    grupo("hábitos", achados.habitos) { h in
                        linha(h.title, "hábito", id: "achado-habito") { ir { loja.focoHabito = h.id } }
                    }
                    grupo("compras", achados.compras) { i in
                        linha(i.title, i.quantity.isEmpty ? "na lista" : i.quantity, id: "achado-compra") { ir { loja.aba = .tarefas; loja.vista = .compras } }
                    }
                    grupo("dinheiro", achados.lancamentos) { l in
                        linha(l.description, "\(loja.dinheiro.nomeDaCategoria(l.categoryId).lowercased()) · \(rotuloDoDia(l.day, hoje: hoje))", valor: reais(l.sinal, sinal: true), id: "achado-gasto") {
                            ir { loja.folha = .ficha(l.id) }
                        }
                    }
                }
                .padding(.horizontal, 12).padding(.bottom, 40)
            }
            .scrollIndicators(.hidden).scrollDismissesKeyboard(.immediately)
        }
        .onAppear { focado = true }
        .onChange(of: texto) { _, novo in achados = loja.buscar(novo) }
    }

    private func ir(_ destino: @escaping () -> Void) {
        fechar()
        Task {
            try? await Task.sleep(for: .milliseconds(450))
            destino()
        }
    }

    @ViewBuilder private func grupo<T: Identifiable, C: View>(_ nome: String, _ itens: [T], @ViewBuilder _ c: @escaping (T) -> C) -> some View {
        if !itens.isEmpty {
            CabecaGrupo(titulo: nome, n: itens.count)
            ForEach(itens) { c($0) }
        }
    }

    private func linha(_ titulo: String, _ nota: String, valor: String? = nil, id: String, _ acao: @escaping () -> Void) -> some View {
        Button(action: acao) {
            HStack {
                VStack(alignment: .leading, spacing: 2) {
                    Text(titulo).font(Fonte.sans(16)).foregroundStyle(p.texto).lineLimit(1)
                    Text(nota).font(Fonte.mono(10.5)).foregroundStyle(p.dim).lineLimit(1)
                }
                Spacer(minLength: 6)
                if let valor { Text(valor).font(Fonte.sans(15, .medium)).foregroundStyle(p.texto).monospacedDigit().fixedSize() }
            }
            .padding(.horizontal, 10).frame(minHeight: 50).contentShape(Rectangle())
        }
        .buttonStyle(.plain).accessibilityIdentifier(id)
    }
}

struct ListaCompras: View {
    @Environment(Loja.self) private var loja
    @Environment(\.paleta) private var p
    let itens: [ItemCompra]
    @State private var fechando = false

    var body: some View {
        let pegos = itens.filter { $0.checkedAt != nil }.count
        List {
            if itens.isEmpty { Vazio(texto: "lista vazia. toque no + para anotar.").linhaCompra() }
            ForEach(itens) { i in
                let pego = i.checkedAt != nil
                Button { loja.marcarCompra(i) } label: {
                    HStack(spacing: 12) {
                        RoundedRectangle(cornerRadius: 7, style: .continuous).fill(pego ? p.texto : .clear).strokeBorder(p.texto, lineWidth: 1.5).frame(width: 24, height: 24)
                            .overlay { if pego { Image(systemName: "checkmark").font(.system(size: 11, weight: .bold)).foregroundStyle(p.fundo) } }
                        Text(i.title).font(Fonte.sans(17)).foregroundStyle(pego ? p.apagado : p.texto).strikethrough(pego, color: p.apagado)
                        Spacer(minLength: 4)
                        if !i.quantity.isEmpty { Text(i.quantity).font(Fonte.mono(12)).foregroundStyle(p.dim) }
                    }
                    .padding(.horizontal, 10).frame(minHeight: 48).contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .linhaCompra()
                .accessibilityLabel("\(i.title)\(i.quantity.isEmpty ? "" : ", \(i.quantity)")").accessibilityIdentifier("compra-\(i.title)").accessibilityAddTraits(pego ? .isSelected : [])
                .swipeActions(edge: .trailing, allowsFullSwipe: true) { Button("tirar", role: .destructive) { loja.excluirCompra(i) }.tint(p.acento) }
            }
            if pegos > 0 {
                Button("Fechar compra · \(pegos == 1 ? "1 item" : "\(pegos) itens")") { fechando = true }
                    .buttonStyle(Pilula(cheia: true)).padding(.top, 14).padding(.horizontal, 10).linhaCompra().accessibilityIdentifier("compra-fechar")
            }
            Color.clear.frame(height: 130).linhaCompra()
        }
        .listStyle(.plain).scrollContentBackground(.hidden).scrollIndicators(.hidden).environment(\.defaultMinListRowHeight, 0)
        .sheet(isPresented: $fechando) {
            FecharCompra(restantes: itens.count - pegos).environment(loja).environment(\.paleta, p)
                .presentationBackground(p.fundo).presentationDragIndicator(.visible).presentationCornerRadius(38)
        }
    }
}

private extension View {
    func linhaCompra() -> some View {
        listRowBackground(Color.clear).listRowInsets(EdgeInsets(top: 0, leading: 12, bottom: 0, trailing: 12)).listRowSeparator(.hidden)
    }
}

private struct FecharCompra: View {
    @Environment(Loja.self) private var loja
    @Environment(\.paleta) private var p
    @Environment(\.dismiss) private var fechar
    let restantes: Int
    @State private var centavos = 0
    @State private var categoria: String?
    @State private var conta: String?

    var body: some View {
        VStack(spacing: 0) {
            Text("total da compra").rotulo(p, cor: p.dim, tamanho: 11).padding(.top, 28)
            Text(reais(centavos)).font(Fonte.sans(56, .light)).tracking(-3).monospacedDigit().lineLimit(1).minimumScaleFactor(0.5)
                .foregroundStyle(centavos == 0 ? p.apagado : p.texto).padding(.top, 8).accessibilityIdentifier("compra-total")
            if restantes > 0 { Text(restantes == 1 ? "1 item continua na lista" : "\(restantes) itens continuam na lista").font(Fonte.mono(11)).foregroundStyle(p.dim).padding(.top, 4) }
            ScrollView {
                VStack(spacing: 0) {
                    if conta == nil {
                        Text("Crie uma conta em Dinheiro para lançar o total.").font(Fonte.sans(14)).foregroundStyle(p.dim).padding(.top, 14)
                    } else {
                        Campo(rotulo: "categoria") {
                            FluxoChips {
                                ForEach(loja.dinheiro.categorias) { c in Chip(texto: c.name, ligado: c.id == categoria, id: "compra-categoria-\(c.name)") { categoria = c.id } }
                                Chip(texto: "nenhuma", ligado: categoria == nil, id: "compra-categoria-nenhuma") { categoria = nil }
                            }
                        }
                        Campo(rotulo: "conta") {
                            FluxoChips { ForEach(loja.dinheiro.contas.filter { !$0.archived }) { c in Chip(texto: c.name, ligado: c.id == conta, id: "compra-conta-\(c.name)") { conta = c.id } } }
                        }
                    }
                }
            }
            .scrollIndicators(.hidden)
            if conta != nil { Teclado(centavos: $centavos) }
            Button(centavos > 0 ? "Fechar e lançar" : "Só fechar") {
                loja.fecharCompras(centavos: centavos, conta: conta, categoria: categoria)
                fechar()
            }
            .buttonStyle(Pilula(cor: p.acento)).padding(.top, 10).accessibilityIdentifier("compra-gravar")
        }
        .padding(.horizontal, 20).padding(.bottom, 12)
        .onAppear {
            categoria = loja.dinheiro.categorias.first { combina($0.name, "mercado") }?.id
            conta = loja.dinheiro.contaHabitual(categoria)
        }
    }
}
