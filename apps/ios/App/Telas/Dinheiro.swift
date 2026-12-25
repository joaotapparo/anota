import AnotaKit
import SwiftUI

private let cinza = Color.hex(0xA3A29B)
private let verdeClaro = Color.hex(0x3DDC84)
private let papel = Color.hex(0xFBFBF9)

struct DinheiroTela: View {
    @Environment(Loja.self) private var loja
    @Environment(\.paleta) private var p
    let m: MesFinanceiro
    let dados: DadosDinheiro
    @State private var filtro: String?

    var body: some View {
        ZStack(alignment: .top) {
            Color.hex(0x090909).ignoresSafeArea()
            Fitas().ignoresSafeArea()
            if m.contas.isEmpty { PrimeiraConta() } else { conteudo }
        }
        .foregroundStyle(.white)
    }

    private var conteudo: some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack {
                HStack(spacing: 0) {
                    passo("chevron.left", "Mês anterior", -1)
                    Text(titulo).font(Fonte.mono(11, .medium)).textCase(.uppercase).contentTransition(.opacity).accessibilityIdentifier("dinheiro-mes")
                    passo("chevron.right", "Próximo mês", 1)
                }
                .background(.white.opacity(0.1), in: RoundedRectangle(cornerRadius: 8, style: .continuous))
                Spacer()
                Button { loja.folha = .metas(.metas) } label: {
                    Image(systemName: "gauge.with.needle").font(.system(size: 16)).frame(width: 42, height: 42)
                        .background(.white.opacity(0.1), in: Circle())
                }
                .buttonStyle(Mola())
                .accessibilityLabel("Metas, recorrentes e contas")
                .accessibilityIdentifier("dinheiro-metas")
            }
            .padding(.horizontal, 22).padding(.top, 8)

            VStack(alignment: .leading, spacing: 4) {
                Text(m.contas.count == 1 ? "saldo" : "saldo · todas as contas").rotulo(p, cor: cinza)
                HStack(alignment: .top, spacing: 6) {
                    Text("R$").font(Fonte.sans(20, .medium)).foregroundStyle(Color.hex(0xBDBCB6)).padding(.top, 6)
                    Text(reais(m.saldoTotalCents)).font(Fonte.sans(54, .medium)).tracking(-2.7).monospacedDigit()
                        .lineLimit(1).minimumScaleFactor(0.5)
                        .foregroundStyle(m.saldoTotalCents < 0 ? p.acento : .white)
                        .contentTransition(.numericText(value: Double(m.saldoTotalCents)))
                        .accessibilityIdentifier("dinheiro-saldo")
                }
            }
            .padding(.horizontal, 22).padding(.top, 16)

            ScrollView(.horizontal) {
                HStack(spacing: 6) { ForEach(m.contas) { conta($0) } }.padding(.horizontal, 22)
            }
            .scrollIndicators(.hidden)
            .padding(.top, 12)

            HStack(spacing: 12) {
                Text(reais(m.entradasCents, sinal: true)).foregroundStyle(verdeClaro).accessibilityIdentifier("dinheiro-entradas")
                Text(m.saidasCents == 0 ? "0,00" : reais(-m.saidasCents)).foregroundStyle(Color.hex(0xFF8A9D)).accessibilityIdentifier("dinheiro-saidas")
                Spacer(minLength: 0)
                if let pct = m.metasPct {
                    Button { loja.folha = .metas(.metas) } label: {
                        HStack(spacing: 6) {
                            Anel(fracao: Double(pct) / 100, cor: pct >= 100 ? p.acento : p.claroConsole, espessura: 2.6).frame(width: 18, height: 18)
                            Text("\(pct)%").foregroundStyle(.white).contentTransition(.numericText()).accessibilityIdentifier("dinheiro-pct")
                            Text("metas").foregroundStyle(Color.hex(0xBDBCB6))
                        }
                        .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                }
            }
            .font(Fonte.mono(11.5, .medium)).monospacedDigit().lineLimit(1).minimumScaleFactor(0.7)
            .padding(.horizontal, 22).padding(.top, 14)
            if m.aReceberCents > 0 {
                Button { loja.folha = .metas(.receber) } label: {
                    Text("a receber \(reais(m.aReceberCents)) ›").rotulo(p, cor: cinza, tamanho: 10).underline().padding(.horizontal, 22).padding(.top, 6).contentShape(Rectangle())
                }
                .buttonStyle(.plain).accessibilityIdentifier("dinheiro-receber")
            }
            extrato.padding(.top, 18)
        }
        .animation(.smooth(duration: 0.3), value: filtro)
    }

    private var extrato: some View {
        let dias = m.dias(conta: filtro), hoje = loja.diaAtual()
        return VStack(spacing: 0) {
            HStack {
                Text("Lançamentos").font(Fonte.sans(26, .semibold)).tracking(-1).foregroundStyle(p.texto).accessibilityAddTraits(.isHeader)
                Spacer()
                if let filtro {
                    Chip(texto: "só \(dados.nomeDaConta(filtro)) ×", id: "dinheiro-filtro", rotulo: "Mostrar todas as contas") { self.filtro = nil }
                }
            }
            .padding(.horizontal, 24).padding(.top, 20).padding(.bottom, 4)
            List {
                if dias.isEmpty {
                    Vazio(texto: "nada lançado em \(Mes.nome(m.mes)).").listRowBackground(Color.clear).listRowSeparator(.hidden)
                }
                ForEach(dias) { d in
                    HStack {
                        Text(rotuloDoDia(d.dia, hoje: hoje)).font(Fonte.sans(11, .semibold)).tracking(0.7).textCase(.uppercase).foregroundStyle(Color.hex(0x5F5E59))
                        Spacer()
                        Text(reais(d.somaCents, sinal: true)).font(Fonte.mono(10.5, .medium)).foregroundStyle(Color.hex(0x7C7B75))
                    }
                    .linhaDaFolha(topo: 12)
                    ForEach(d.lancamentos) { l in
                        Button { loja.folha = .ficha(l.id) } label: { LinhaLancamento(l: l, dados: dados) }
                            .buttonStyle(.plain)
                            .linhaDaFolha()
                            .accessibilityIdentifier("lancamento-\(l.description)")
                            .swipeActions(edge: .trailing, allowsFullSwipe: true) {
                                Button("excluir", role: .destructive) { loja.excluir(l) }.tint(p.acento)
                            }
                    }
                }
            }
            .listStyle(.plain)
            .scrollContentBackground(.hidden)
            .environment(\.defaultMinListRowHeight, 10)
            .contentMargins(.bottom, 120, for: .scrollContent)
            .scrollIndicators(.hidden)
        }
        .background(papel, in: UnevenRoundedRectangle(topLeadingRadius: 38, topTrailingRadius: 38, style: .continuous))
        .clipShape(UnevenRoundedRectangle(topLeadingRadius: 38, topTrailingRadius: 38, style: .continuous))
        .environment(\.colorScheme, .light)
        .padding(.horizontal, 6)
        .ignoresSafeArea(edges: .bottom)
    }

    private var titulo: String {
        let ano = m.mes.prefix(4)
        return Mes.nome(m.mes) + (ano == loja.diaAtual().prefix(4) ? "" : " \(ano)")
    }

    private func passo(_ icone: String, _ rotulo: String, _ n: Int) -> some View {
        Button { withAnimation(.smooth(duration: 0.3)) { loja.mes = Mes.somar(loja.mes, n) } } label: {
            Image(systemName: icone).font(.system(size: 11, weight: .semibold)).frame(width: 36, height: 36).contentShape(Rectangle())
        }
        .buttonStyle(Mola())
        .accessibilityLabel(rotulo)
    }

    private func conta(_ s: SaldoConta) -> some View {
        let on = filtro == s.id
        return Button { filtro = on ? nil : s.id } label: {
            VStack(alignment: .leading, spacing: 2) {
                Text(s.conta.name).rotulo(p, cor: on ? p.dim : cinza, tamanho: 9.5).lineLimit(1)
                Text(reais(s.saldoCents)).font(Fonte.sans(16, .medium)).tracking(-0.3).monospacedDigit().foregroundStyle(on ? Color.hex(0x111111) : .white)
                    .contentTransition(.numericText(value: Double(s.saldoCents)))
            }
            .padding(.horizontal, 12).padding(.vertical, 9).frame(minWidth: 130, alignment: .leading)
            .background(on ? p.claroConsole : .white.opacity(0.1), in: RoundedRectangle(cornerRadius: 12, style: .continuous))
        }
        .buttonStyle(Mola(escala: 0.94))
        .accessibilityIdentifier("conta-\(s.conta.name)")
        .accessibilityAddTraits(on ? .isSelected : [])
    }
}

private extension View {
    func linhaDaFolha(topo: CGFloat = 0) -> some View {
        listRowInsets(EdgeInsets(top: topo, leading: 20, bottom: 0, trailing: 20)).listRowBackground(papel).listRowSeparator(.hidden)
    }
}

private struct LinhaLancamento: View {
    let l: Lancamento
    let dados: DadosDinheiro

    var body: some View {
        HStack(spacing: 12) {
            Inicial(l: l, dados: dados, tamanho: 40)
            VStack(alignment: .leading, spacing: 1) {
                Text(l.description).font(Fonte.sans(16, .medium)).foregroundStyle(Color.hex(0x161616)).lineLimit(1)
                Text(detalhe).font(Fonte.sans(13)).foregroundStyle(Color.hex(0x74736D)).lineLimit(1)
            }
            Spacer(minLength: 6)
            Text(reais(l.sinal, sinal: true)).font(Fonte.sans(16, .medium)).monospacedDigit()
                .foregroundStyle(l.kind == .entrada ? Color.hex(0x138A4A) : Color.hex(0x161616)).fixedSize()
        }
        .padding(.vertical, 7)
        .contentShape(Rectangle())
    }

    private var detalhe: String {
        var partes = [dados.nomeDaCategoria(l.categoryId).lowercased(), dados.nomeDaConta(l.accountId).lowercased()]
        if l.recurringId != nil { partes.append("↻") }
        if l.reembolsavel { partes.append(l.reimbursedOn == nil ? "a receber" : "devolvido") }
        return partes.joined(separator: " · ")
    }
}

private struct Inicial: View {
    let l: Lancamento
    let dados: DadosDinheiro
    let tamanho: CGFloat
    var escuro = false

    var body: some View {
        let nome = l.categoryId == nil ? l.description : dados.nomeDaCategoria(l.categoryId)
        let entrada = l.kind == .entrada
        Text(nome.folding(options: .diacriticInsensitive, locale: nil).prefix(1).uppercased())
            .font(Fonte.ponto(tamanho * 0.42))
            .foregroundStyle(entrada ? (escuro ? verdeClaro : Color.hex(0x138A4A)) : escuro ? Color.hex(0xE9E8E2) : Color.hex(0x161616))
            .frame(width: tamanho, height: tamanho)
            .background(entrada ? (escuro ? Color.hex(0x0F2A1B) : Color.hex(0xE2F6EA)) : escuro ? Color.hex(0x1D1D1C) : Color.hex(0xEFEEE9), in: Circle())
            .accessibilityHidden(true)
    }
}

private struct Fitas: View {
    var body: some View {
        ZStack {
            fita.rotationEffect(.degrees(-40)).offset(x: -190, y: -150).opacity(0.42)
            fita.rotationEffect(.degrees(30)).offset(x: 200, y: -90).opacity(0.3)
        }
        .frame(maxWidth: .infinity).frame(height: 400)
        .overlay {
            Canvas { g, t in
                var y: CGFloat = 0
                while y < t.height {
                    var x: CGFloat = 0
                    while x < t.width { g.fill(Path(ellipseIn: CGRect(x: x, y: y, width: 2.4, height: 2.4)), with: .color(.black.opacity(0.6))); x += 4 }
                    y += 4
                }
            }
        }
        .drawingGroup()
        .mask(LinearGradient(colors: [.black, .black, .clear], startPoint: .top, endPoint: .bottom))
        .accessibilityHidden(true)
    }

    private var fita: some View {
        RoundedRectangle(cornerRadius: 40)
            .fill(LinearGradient(colors: [.hex(0xF2F1EC), .hex(0x8A8984), .hex(0x1A1A1A)], startPoint: .top, endPoint: .bottom))
            .frame(width: 220, height: 460).blur(radius: 30)
    }
}

private struct PrimeiraConta: View {
    @Environment(Loja.self) private var loja
    @Environment(\.paleta) private var p
    @State private var nome = ""
    @FocusState private var focado: Bool

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            Text("dinheiro").rotulo(p, cor: cinza, tamanho: 11)
            Text("Crie a primeira conta.").font(Fonte.sans(40, .medium)).tracking(-1.8)
            Text("Lançamentos, metas e saldo ficam ligados a uma conta. Se você já usa o Anota no web, ela chega no próximo sync.")
                .font(Fonte.sans(15)).foregroundStyle(Color.hex(0xBDBDB6))
            HStack(spacing: 8) {
                TextField("", text: $nome, prompt: Text("conta corrente").foregroundStyle(.white.opacity(0.4)))
                    .font(Fonte.sans(17)).focused($focado).submitLabel(.done).onSubmit(criar)
                    .padding(.horizontal, 14).frame(height: 50)
                    .background(.white.opacity(0.1), in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                    .accessibilityIdentifier("primeira-conta")
                Button("criar", action: criar).font(Fonte.mono(12, .medium)).textCase(.uppercase).foregroundStyle(Color.hex(0x111111))
                    .padding(.horizontal, 16).frame(height: 50).background(p.claroConsole, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                    .accessibilityIdentifier("criar-conta")
            }
            .padding(.top, 8)
        }
        .padding(.horizontal, 24).padding(.top, 60)
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private func criar() {
        focado = false
        loja.criarConta(nome)
        nome = ""
    }
}

struct Teclado: View {
    @Environment(\.paleta) private var p
    @Binding var centavos: Int
    private let teclas = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "00", "0", "⌫"]

    var body: some View {
        LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 5), count: 3), spacing: 5) {
            ForEach(teclas, id: \.self) { t in
                Button { tocar(t) } label: {
                    Group { if t == "⌫" { Image(systemName: "delete.left").font(.system(size: 19)) } else { Text(t).font(Fonte.sans(20)) } }
                        .foregroundStyle(p.texto).frame(maxWidth: .infinity, minHeight: 46)
                        .background(p.papel2, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                }
                .buttonStyle(Mola(escala: 0.92))
                .accessibilityLabel(t == "⌫" ? "Apagar" : t)
                .accessibilityIdentifier("tecla-\(t)")
            }
        }
        .sensoryFeedback(.selection, trigger: centavos)
    }

    private func tocar(_ t: String) {
        if t == "⌫" { centavos /= 10; return }
        let novo = centavos * (t == "00" ? 100 : 10) + (Int(t) ?? 0)
        if novo <= 9_999_999_99 { centavos = novo }
    }
}

struct FolhaValor: View {
    @Environment(\.paleta) private var p
    @Environment(\.dismiss) private var fechar
    let titulo: String
    let inicial: Int
    var aceitaNegativo = false
    var leitura: (Int) -> String = { _ in "" }
    let gravar: (Int) -> Void
    @State private var centavos = 0
    @State private var negativo = false

    var body: some View {
        let valor = negativo ? -centavos : centavos
        VStack(spacing: 0) {
            Text(titulo).rotulo(p, cor: p.dim, tamanho: 11).padding(.top, 28)
            Text(reais(valor)).font(Fonte.sans(56, .light)).tracking(-3).monospacedDigit().lineLimit(1).minimumScaleFactor(0.5)
                .foregroundStyle(centavos == 0 ? p.apagado : p.texto).padding(.top, 8)
                .accessibilityIdentifier("valor-digitado")
            Text(leitura(valor)).font(Fonte.mono(11)).foregroundStyle(p.dim).padding(.top, 4).frame(minHeight: 20)
            if aceitaNegativo {
                Segmento(opcoes: [(false, "positivo"), (true, "negativo")], atual: negativo, prefixo: "sinal") { negativo = $0 }.frame(width: 220).padding(.top, 8)
            }
            Spacer(minLength: 12)
            Teclado(centavos: $centavos)
            Button("Gravar") { gravar(valor); fechar() }.buttonStyle(Pilula(cor: p.acento)).padding(.top, 10).accessibilityIdentifier("valor-gravar")
        }
        .padding(.horizontal, 20).padding(.bottom, 12)
        .presentationDetents([.height(aceitaNegativo ? 530 : 480)])
        .presentationBackground(p.fundo).presentationDragIndicator(.visible).presentationCornerRadius(38)
        .onAppear { centavos = abs(inicial); negativo = inicial < 0 }
    }
}

struct LancarTela: View {
    @Environment(Loja.self) private var loja
    @Environment(\.paleta) private var p
    @Environment(\.dismiss) private var fechar
    var recorrente: Recorrente?
    var comRegra = false
    var categoria: String?
    @State private var r = RascunhoLancamento()
    @State private var regra = Regra()
    @State private var dia = ""
    @State private var pronto = false
    @FocusState private var escrevendo: Bool

    var body: some View {
        let hoje = loja.diaAtual()
        VStack(spacing: 0) {
            Segmento(opcoes: [(TipoLancamento.saida, "saída"), (.entrada, "entrada")], atual: r.tipo, prefixo: "tipo", escuro: true) { r.tipo = $0 }
                .frame(width: 210).padding(.top, 28)
            HStack(alignment: .top, spacing: 6) {
                Text("R$").font(Fonte.sans(20, .medium)).foregroundStyle(cinza).padding(.top, 8)
                Text(reais(r.centavos)).font(Fonte.sans(62, .light)).tracking(-3.6).monospacedDigit().lineLimit(1).minimumScaleFactor(0.5)
                    .foregroundStyle(r.centavos == 0 ? Color.hex(0x6B6A64) : .white)
                    .accessibilityIdentifier("lancar-valor")
            }
            .padding(.top, 14).padding(.horizontal, 20)
            leitura.font(Fonte.mono(11)).padding(.top, 6).padding(.bottom, 16).accessibilityIdentifier("lancar-leitura")

            VStack(spacing: 0) {
                ScrollView {
                    VStack(alignment: .leading, spacing: 0) {
                        TextField("", text: $r.descricao, prompt: Text("o que foi?").foregroundStyle(p.dim))
                            .font(Fonte.sans(16)).foregroundStyle(p.texto).focused($escrevendo).submitLabel(.done)
                            .padding(.horizontal, 12).frame(minHeight: 44)
                            .background(p.papel2, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                            .accessibilityIdentifier("lancar-descricao")
                        if !loja.dinheiro.categorias.isEmpty {
                            Campo(rotulo: "categoria") { SeletorCategoria(categorias: loja.dinheiro.categorias, atual: r.categoria) { r.categoria = $0 } }
                        }
                        Campo(rotulo: "conta") { SeletorConta(contas: loja.mesFinanceiro.contas.map(\.conta), atual: r.conta) { r.conta = $0 } }
                        if comRegra { CamposRegra(regra: $regra, comoTarefa: $r.comoTarefa) } else {
                            Campo(rotulo: "quando", centro: true) { SeletorDia(dia: dia, hoje: hoje) { dia = $0 } }
                            if r.tipo == .saida { Campo(rotulo: "devolvem?") { SeletorDevedor(devedores: loja.dinheiro.devedores, atual: r.devedor) { r.devedor = $0 } } }
                        }
                    }
                    .padding(.horizontal, 20).padding(.top, 18).padding(.bottom, 14)
                }
                .scrollIndicators(.hidden)
                .scrollDismissesKeyboard(.immediately)
                VStack(spacing: 10) {
                    Teclado(centavos: $r.centavos)
                    HStack(spacing: 8) {
                        if let recorrente {
                            Button("Excluir") { loja.excluir(recorrente); fechar() }.buttonStyle(Pilula()).accessibilityIdentifier("recorrente-excluir")
                        }
                        Button(comRegra ? "Salvar" : "Lançar", action: enviar)
                            .buttonStyle(Pilula(cor: p.acento)).disabled(r.centavos == 0).opacity(r.centavos == 0 ? 0.4 : 1)
                            .accessibilityIdentifier("lancar-ok")
                    }
                }
                .padding(.horizontal, 20).padding(.bottom, 10)
            }
            .background(p.fundo, in: UnevenRoundedRectangle(topLeadingRadius: 34, topTrailingRadius: 34, style: .continuous))
            .ignoresSafeArea(.container, edges: .bottom)
        }
        .ignoresSafeArea(.keyboard)
        .onAppear(perform: preparar)
    }

    private var leitura: some View {
        if r.centavos == 0 { return Text("digite o valor").foregroundStyle(cinza) }
        if comRegra { return Text(regra.texto).foregroundStyle(cinza) }
        let conta = loja.dinheiro.nomeDaConta(r.conta).lowercased()
        guard r.tipo == .saida, let c = r.categoria, let limite = loja.dinheiro.metas.first(where: { $0.categoryId == c })?.monthlyLimitCents else {
            return Text("\(r.tipo == .saida ? "sai de" : "entra em") \(conta)").foregroundStyle(cinza)
        }
        let m = dia.mes == loja.mesFinanceiro.mes ? loja.mesFinanceiro : loja.dinheiro.mes(dia.mes)
        let resto = limite - m.gasto(c) - r.centavos
        let nome = loja.dinheiro.nomeDaCategoria(c).lowercased()
        return resto >= 0
            ? Text("sobram \(reais(resto)) da meta de \(nome)").foregroundStyle(Color.hex(0xE9E8E2))
            : Text("passa \(reais(-resto)) da meta de \(nome)").foregroundStyle(Color.hex(0xFF5C78))
    }

    private func preparar() {
        guard !pronto else { return }
        pronto = true
        let hoje = loja.diaAtual()
        dia = hoje
        r.conta = loja.mesFinanceiro.contas.first?.id ?? ""
        if let categoria, loja.dinheiro.categorias.contains(where: { $0.id == categoria }) {
            r.categoria = categoria
            r.conta = loja.dinheiro.contaHabitual(categoria) ?? r.conta
        }
        if let p = DiaLocal.partes(hoje) { regra = Regra(diaDoMes: p.dia, mes: p.mes) }
        if let recorrente {
            r = RascunhoLancamento(tipo: recorrente.kind, conta: recorrente.accountId, categoria: recorrente.categoryId, centavos: recorrente.amountCents, descricao: recorrente.description, comoTarefa: recorrente.asTask)
            regra = Regra(recorrente)
        }
    }

    private func enviar() {
        guard r.centavos > 0, !r.conta.isEmpty else { return }
        if comRegra { loja.salvarRecorrente(recorrente, r, regra: regra) } else { loja.lancar(r, dia: dia) }
        fechar()
    }
}

private struct CamposRegra: View {
    @Environment(\.paleta) private var p
    @Binding var regra: Regra
    @Binding var comoTarefa: Bool

    var body: some View {
        Campo(rotulo: "repete", centro: true) {
            Segmento(opcoes: [(Regra.Frequencia.mensal, "mensal"), (.semanal, "semanal"), (.anual, "anual")], atual: regra.frequencia, prefixo: "regra") { regra.frequencia = $0 }
        }
        if regra.frequencia == .semanal {
            Campo(rotulo: "dia") {
                FluxoChips { ForEach(0..<7, id: \.self) { d in Chip(texto: diasSemanaCurto[d], ligado: regra.diaDaSemana == d, id: "regra-dia-\(d)") { regra.diaDaSemana = d } } }
            }
        } else {
            Campo(rotulo: "dia", centro: true) { passo("Dia do mês", $regra.diaDoMes, 1...31) }
        }
        if regra.frequencia == .anual { Campo(rotulo: "mês", centro: true) { passo("Mês", $regra.mes, 1...12) } }
        Campo(rotulo: "no dia", centro: true) {
            Segmento(opcoes: [(false, "entra só"), (true, "vira tarefa")], atual: comoTarefa, prefixo: "modo") { comoTarefa = $0 }
        }
        if comoTarefa {
            Text("A tarefa aparece no Hoje no dia. Concluir lança o valor.").font(Fonte.sans(12.5)).foregroundStyle(p.dim).padding(.top, 8)
        }
    }

    private func passo(_ nome: String, _ valor: Binding<Int>, _ faixa: ClosedRange<Int>) -> some View {
        Stepper(value: valor, in: faixa) {
            Text("\(valor.wrappedValue)").font(Fonte.sans(20, .medium)).foregroundStyle(p.texto).monospacedDigit()
        }
        .environment(\.colorScheme, .light)
        .accessibilityLabel(nome)
    }
}

private struct SeletorCategoria: View {
    let categorias: [Categoria]
    let atual: String?
    let escolher: (String?) -> Void

    var body: some View {
        FluxoChips {
            ForEach(categorias) { c in Chip(texto: c.name, ligado: atual == c.id, id: "categoria-\(c.name)") { escolher(c.id) } }
            Chip(texto: "nenhuma", ligado: atual == nil, id: "categoria-nenhuma") { escolher(nil) }
        }
    }
}

private struct SeletorDevedor: View {
    let devedores: [String]
    let atual: String?
    let escolher: (String?) -> Void
    @State private var nomeando = false
    @State private var nome = ""

    var body: some View {
        let nomes = atual.map { [$0] + devedores.filter { d in d != atual } } ?? devedores
        FluxoChips {
            Chip(texto: "não", ligado: atual == nil, id: "devedor-nenhum") { escolher(nil) }
            ForEach(nomes.prefix(4), id: \.self) { d in Chip(texto: d, ligado: d == atual, id: "devedor-\(d)") { escolher(d) } }
            Chip(texto: "outra pessoa", id: "devedor-outro") { nomeando = true }
        }
        .alert("Quem vai devolver?", isPresented: $nomeando) {
            TextField("nome", text: $nome)
            Button("Cancelar", role: .cancel) { nome = "" }
            Button("Pronto") {
                let limpo = nome.trimmingCharacters(in: .whitespacesAndNewlines)
                if !limpo.isEmpty { escolher(String(limpo.prefix(200))) }
                nome = ""
            }
        }
    }
}

private struct SeletorConta: View {
    let contas: [Conta]
    let atual: String
    let escolher: (String) -> Void

    var body: some View {
        FluxoChips { ForEach(contas) { c in Chip(texto: c.name, ligado: atual == c.id, id: "escolher-\(c.name)") { escolher(c.id) } } }
    }
}

private struct SeletorDia: View {
    @Environment(\.paleta) private var p
    let dia: String
    let hoje: String
    let escolher: (String) -> Void
    @State private var aberto = false

    var body: some View {
        HStack(spacing: 5) {
            let ontem = DiaLocal.somar(hoje, -1) ?? hoje
            Chip(texto: "hoje", ligado: dia == hoje, id: "dia-hoje") { escolher(hoje) }
            Chip(texto: "ontem", ligado: dia == ontem, id: "dia-ontem") { escolher(ontem) }
            let outro = dia != hoje && dia != ontem
            Chip(texto: outro ? rotuloDoDia(dia, hoje: hoje) : "outro dia", ligado: outro, id: "dia-outro") { aberto = true }
                .popover(isPresented: $aberto) {
                    DatePicker("Outro dia", selection: Binding(get: { data }, set: { escolher(texto($0)); aberto = false }), displayedComponents: .date)
                        .datePickerStyle(.graphical).labelsHidden().tint(p.acento).environment(\.locale, Locale(identifier: "pt_BR"))
                        .frame(width: 320, height: 330).padding(8)
                        .environment(\.colorScheme, .light)
                        .presentationBackground(p.fundo)
                        .presentationCompactAdaptation(.popover)
                }
        }
    }

    private var data: Date {
        guard let x = DiaLocal.partes(dia) else { return .now }
        return Calendar(identifier: .gregorian).date(from: DateComponents(year: x.ano, month: x.mes, day: x.dia, hour: 12)) ?? .now
    }

    private func texto(_ d: Date) -> String {
        let c = Calendar(identifier: .gregorian).dateComponents([.year, .month, .day], from: d)
        return String(format: "%04d-%02d-%02d", c.year ?? 2000, c.month ?? 1, c.day ?? 1)
    }
}

struct FichaLancamento: View {
    @Environment(Loja.self) private var loja
    @Environment(\.paleta) private var p
    let id: Lancamento.ID

    var body: some View {
        if let l = loja.lancamento(id) { CorpoFicha(l: l) } else { Color.clear }
    }
}

private struct CorpoFicha: View {
    @Environment(Loja.self) private var loja
    @Environment(\.paleta) private var p
    @Environment(\.dismiss) private var fechar
    let l: Lancamento
    @State private var descricao = ""
    @State private var valor = false
    @State private var saindo = false

    var body: some View {
        let hoje = loja.diaAtual(), dados = loja.dinheiro
        VStack(alignment: .leading, spacing: 0) {
            HStack(spacing: 14) {
                Inicial(l: l, dados: dados, tamanho: 64, escuro: true)
                VStack(alignment: .leading, spacing: 4) {
                    Text("\(l.kind == .entrada ? "entrada" : "saída") · \(dados.nomeDaCategoria(l.categoryId))").rotulo(p, cor: cinza, tamanho: 10.5).lineLimit(1)
                    Text("\(l.kind == .entrada ? "+" : "−")R$ \(reais(l.amountCents))").font(Fonte.sans(38, .light)).tracking(-1.9).monospacedDigit().lineLimit(1).minimumScaleFactor(0.5)
                        .foregroundStyle(l.kind == .entrada ? verdeClaro : Color.hex(0xF1F0EA))
                        .contentTransition(.numericText(value: Double(l.amountCents)))
                        .accessibilityIdentifier("ficha-valor")
                }
            }
            .padding(.horizontal, 24).padding(.top, 34).padding(.bottom, 24)

            ScrollView {
                VStack(alignment: .leading, spacing: 0) {
                    Text("\(dados.nomeDaConta(l.accountId)) · \(rotuloDoDia(l.day, hoje: hoje))").rotulo(p, cor: p.dim, tamanho: 10.5).padding(.top, 22)
                    TextField("descrição", text: $descricao, axis: .vertical)
                        .font(Fonte.sans(28, .medium)).tracking(-1).foregroundStyle(p.texto).padding(.top, 6)
                        .submitLabel(.done)
                        .onChange(of: descricao) { _, novo in
                            guard novo.contains("\n") else { return }
                            descricao = novo.replacingOccurrences(of: "\n", with: "")
                            UIApplication.shared.sendAction(#selector(UIResponder.resignFirstResponder), to: nil, from: nil, for: nil)
                        }
                        .accessibilityIdentifier("ficha-descricao")
                    Campo(rotulo: "valor", centro: true) {
                        HStack {
                            Text(reais(l.amountCents)).font(Fonte.sans(22, .medium)).foregroundStyle(p.texto).monospacedDigit()
                            Spacer()
                            Chip(texto: "mudar", id: "ficha-mudar") { valor = true }
                        }
                    }
                    Campo(rotulo: "categoria") { SeletorCategoria(categorias: dados.categorias, atual: l.categoryId) { c in if c != l.categoryId { loja.mudar(l) { $0.categoryId = c } } } }
                    Campo(rotulo: "conta") {
                        SeletorConta(contas: dados.contas.filter { !$0.archived || $0.id == l.accountId }, atual: l.accountId) { c in
                            if c != l.accountId { loja.mudar(l, "movido para \(dados.nomeDaConta(c))") { $0.accountId = c } }
                        }
                    }
                    Campo(rotulo: "tipo", centro: true) {
                        Segmento(opcoes: [(TipoLancamento.saida, "saída"), (.entrada, "entrada")], atual: l.kind, prefixo: "ficha-tipo") { t in
                            guard t != l.kind else { return }
                            loja.mudar(l) {
                                $0.kind = t
                                if t == .entrada { $0.reimbursableBy = nil; $0.reimbursedOn = nil }
                            }
                        }
                    }
                    Campo(rotulo: "dia", centro: true) {
                        SeletorDia(dia: l.day, hoje: hoje) { d in if d != l.day { loja.mudar(l) { $0.day = d } } }
                    }
                    if let rec = l.recurringId {
                        nota(dados.recorrentes.first { $0.id == rec }.map { "↻ gerado por \($0.description) · \(Regra($0).texto)" } ?? "↻ gerado por uma recorrente excluída")
                    }
                    if l.kind == .saida {
                        Campo(rotulo: "devolvem?") {
                            SeletorDevedor(devedores: dados.devedores, atual: l.reimbursableBy) { quem in
                                guard quem != l.reimbursableBy else { return }
                                loja.mudar(l, quem.map { "a receber de \($0)" } ?? "salvo") {
                                    $0.reimbursableBy = quem
                                    if quem == nil { $0.reimbursedOn = nil }
                                }
                            }
                        }
                    }
                    if let quem = l.reimbursableBy {
                        nota(l.reimbursedOn.map { "devolvido por \(quem) · \(rotuloDoDia($0, hoje: hoje))" } ?? "a receber de \(quem)")
                        if l.reimbursedOn == nil {
                            Button("Recebi") { loja.receber(l) }.buttonStyle(Pilula(cor: p.acento)).padding(.top, 8).accessibilityIdentifier("ficha-recebi")
                        } else {
                            Button("Ainda não recebi") { loja.mudar(l, "voltou a ficar em aberto") { $0.reimbursedOn = nil } }.buttonStyle(Pilula()).padding(.top, 8).accessibilityIdentifier("ficha-nao-recebi")
                        }
                    }
                    if let ms = doIso(l.createdAt) {
                        Text("criado \(rotuloDoDia(DiaLocal.de(ms, offsetMin: offsetLocal()), hoje: hoje))").rotulo(p, cor: p.dim, tamanho: 10).padding(.top, 16)
                    }
                    HStack(spacing: 8) {
                        Button("Duplicar") { sair { loja.duplicar(l) } }.buttonStyle(Pilula(cheia: true)).accessibilityIdentifier("ficha-duplicar")
                        Button("Excluir") { sair { loja.excluir(l) } }.buttonStyle(Pilula()).accessibilityIdentifier("ficha-excluir")
                    }
                    .padding(.top, 22)
                }
                .padding(.horizontal, 20).padding(.bottom, 80)
            }
            .scrollIndicators(.hidden)
            .background(p.fundo, in: UnevenRoundedRectangle(topLeadingRadius: 34, topTrailingRadius: 34, style: .continuous))
            .ignoresSafeArea(.container, edges: .bottom)
        }
        .overlay(alignment: .bottom) { AvisoNaFolha() }
        .animation(.smooth(duration: 0.3), value: l)
        .sheet(isPresented: $valor) {
            FolhaValor(titulo: "valor", inicial: l.amountCents) { v in if v > 0, v != l.amountCents { loja.mudar(l) { $0.amountCents = v } } }
                .environment(\.paleta, p)
        }
        .onAppear { descricao = l.description }
        .onChange(of: l.description) { _, nova in descricao = nova }
        .onDisappear {
            let nova = String(descricao.trimmingCharacters(in: .whitespacesAndNewlines).prefix(500))
            if !saindo, !nova.isEmpty, nova != l.description { loja.mudar(l) { $0.description = nova } }
        }
    }

    private func sair(_ acao: () -> Void) {
        saindo = true
        acao()
        fechar()
    }

    private func nota(_ texto: String) -> some View {
        Text(texto).font(Fonte.mono(11)).foregroundStyle(p.dim)
            .padding(.horizontal, 12).padding(.vertical, 10).frame(maxWidth: .infinity, alignment: .leading)
            .background(p.acento.opacity(0.14), in: RoundedRectangle(cornerRadius: 12, style: .continuous))
            .padding(.top, 14)
    }
}

private struct AvisoNaFolha: View {
    @Environment(Loja.self) private var loja

    var body: some View {
        if let aviso = loja.aviso {
            AvisoBarra(aviso: aviso).padding(.horizontal, 12).padding(.bottom, 8).transition(.move(edge: .bottom).combined(with: .opacity))
        }
    }
}

struct MetasTela: View {
    private enum Folha: Identifiable {
        case limite(GastoCategoria), saldo(SaldoConta), recorrente(Recorrente?)
        var id: String {
            switch self {
            case .limite(let g): "limite-\(g.id)"
            case .saldo(let s): "saldo-\(s.id)"
            case .recorrente(let r): "recorrente-\(r?.id ?? "nova")"
            }
        }
    }

    @Environment(Loja.self) private var loja
    @Environment(\.paleta) private var p
    @Environment(\.dismiss) private var fechar
    @State var vista: FolhaDinheiro.Vista
    @State private var folha: Folha?
    @State private var nomeando = false
    @State private var nome = ""

    var body: some View {
        VStack(spacing: 0) {
            HStack {
                Button { fechar() } label: { Image(systemName: "arrow.left").font(.system(size: 18)).frame(width: 44, height: 44).contentShape(Rectangle()) }.accessibilityLabel("Voltar")
                Spacer()
                Text("Metas e contas").font(Fonte.sans(19, .medium)).accessibilityAddTraits(.isHeader)
                Spacer()
                Color.clear.frame(width: 44, height: 44)
            }
            .foregroundStyle(p.texto).padding(.horizontal, 14).padding(.top, 20)
            ScrollView(.horizontal) { HStack(spacing: 6) {
                ForEach(FolhaDinheiro.Vista.allCases, id: \.self) { v in
                    let on = v == vista
                    Button { vista = v } label: {
                        Text(v.rawValue).font(Fonte.sans(13, .medium)).foregroundStyle(on ? p.fundo : p.texto)
                            .padding(.horizontal, 13).frame(height: 34)
                            .background(on ? p.texto : .clear, in: Capsule())
                            .overlay(Capsule().strokeBorder(on ? p.texto : p.linha2, lineWidth: 1.5))
                    }
                    .buttonStyle(Mola())
                    .accessibilityAddTraits(on ? .isSelected : [])
                    .accessibilityIdentifier("dinheiro-vista-\(v.rawValue)")
                }
            }
            .padding(.horizontal, 22).padding(.vertical, 12) }
            .scrollIndicators(.hidden)
            ScrollView {
                VStack(alignment: .leading, spacing: 8) {
                    switch vista {
                    case .metas: metas
                    case .recorrentes: recorrentes
                    case .contas: contas
                    case .analise: AnaliseVista(dados: loja.dinheiro, mes: loja.mes, hoje: loja.diaAtual())
                    case .receber: receber
                    }
                }
                .padding(.horizontal, 14).padding(.bottom, 80)
            }
            .scrollIndicators(.hidden)
        }
        .overlay(alignment: .bottom) { AvisoNaFolha() }
        .animation(.smooth(duration: 0.3), value: vista)
        .sheet(item: $folha) { f in
            Group {
                switch f {
                case .limite(let g):
                    FolhaValor(titulo: "limite por mês · \(g.categoria?.name ?? "")", inicial: g.limiteCents ?? 0, leitura: { $0 == 0 ? "zero tira a meta" : "gasto no mês: \(reais(g.gastoCents))" }) { v in
                        if let c = g.categoria { loja.definirMeta(c, v) }
                    }
                case .saldo(let s):
                    FolhaValor(titulo: "saldo real · \(s.conta.name)", inicial: 0, aceitaNegativo: true, leitura: { $0 == s.saldoCents ? "o saldo já confere" : "ajuste de \(reais($0 - s.saldoCents, sinal: true))" }) { loja.conciliar(s, real: $0) }
                case .recorrente(let r):
                    LancarTela(recorrente: r, comRegra: true)
                        .presentationBackground(Color.hex(0x0B0B0B)).presentationDragIndicator(.visible).presentationCornerRadius(38)
                }
            }
            .environment(loja).environment(\.paleta, p)
        }
        .alert(vista == .contas ? "Nova conta" : "Nova categoria", isPresented: $nomeando) {
            TextField("nome", text: $nome)
            Button("Cancelar", role: .cancel) { nome = "" }
            Button("Criar") {
                if vista == .contas { loja.criarConta(nome) } else { loja.criarCategoria(nome) }
                nome = ""
            }
        }
    }

    @ViewBuilder private var metas: some View {
        dica("Quanto pode sair por mês em cada categoria.")
        ForEach(loja.dinheiro.categorias) { c in
            let limite = loja.dinheiro.metas.first { $0.categoryId == c.id }?.monthlyLimitCents
            let g = GastoCategoria(categoria: c, gastoCents: loja.mesFinanceiro.gasto(c.id), limiteCents: limite)
            let estourou = limite.map { g.gastoCents > $0 } ?? false
            VStack(alignment: .leading, spacing: 9) {
                HStack(alignment: .firstTextBaseline) {
                    Text(c.name.lowercased()).font(Fonte.sans(15, .medium)).foregroundStyle(p.texto).lineLimit(1)
                    Spacer()
                    Text(limite.map { "\(reais(g.gastoCents)) de \(reais($0))" } ?? "\(reais(g.gastoCents)) · sem meta")
                        .font(Fonte.mono(10.5)).foregroundStyle(estourou ? p.acento : p.dim).monospacedDigit()
                        .accessibilityIdentifier("meta-texto-\(c.name)")
                }
                GeometryReader { geo in
                    Capsule().fill(p.papel2)
                        .overlay(alignment: .leading) {
                            Capsule().fill(estourou ? p.acento : p.texto).frame(width: geo.size.width * min(1, limite.map { Double(g.gastoCents) / Double($0) } ?? 0))
                        }
                }
                .frame(height: 6).opacity(limite == nil ? 0.4 : 1).accessibilityHidden(true)
                HStack(spacing: 8) {
                    Spacer()
                    Chip(texto: "−50", rotulo: "Menos 50 reais em \(c.name)") { loja.definirMeta(c, max(0, (limite ?? 0) - 5000)) }.disabled(limite == nil).opacity(limite == nil ? 0.4 : 1)
                    Button { folha = .limite(g) } label: {
                        Text(limite.map { reais($0) } ?? "definir").font(Fonte.mono(12, .medium)).foregroundStyle(p.texto).underline().monospacedDigit().frame(minWidth: 76, minHeight: 44).contentShape(Rectangle()).padding(.vertical, -7)
                    }
                    .buttonStyle(.plain).accessibilityLabel("Limite de \(c.name)").accessibilityIdentifier("limite-\(c.name)")
                    Chip(texto: "+50", rotulo: "Mais 50 reais em \(c.name)") { loja.definirMeta(c, (limite ?? 0) + 5000) }
                }
            }
            .padding(.horizontal, 14).padding(.vertical, 12).cartao(p)
        }
        nova("+ nova categoria", "nova-categoria") { nomeando = true }
    }

    @ViewBuilder private var recorrentes: some View {
        dica("Entram sozinhas no dia marcado, ou viram tarefa no Hoje.")
        ForEach(loja.dinheiro.recorrentes) { r in
            let regra = Regra(r)
            HStack(spacing: 10) {
                Button { folha = .recorrente(r) } label: {
                    HStack(spacing: 10) {
                        Text(regra.frequencia == .semanal ? diasSemanaCurto[regra.diaDaSemana % 7] : String(format: "%02d", regra.diaDoMes))
                            .font(Fonte.ponto(regra.frequencia == .semanal ? 17 : 24)).textCase(.uppercase).foregroundStyle(p.acento).frame(width: 42)
                        VStack(alignment: .leading, spacing: 1) {
                            Text(r.description).font(Fonte.sans(15, .medium)).foregroundStyle(p.texto).lineLimit(1)
                            Text("\(r.active ? regra.texto : "pausada")\(r.asTask ? " · tarefa" : "") · \(loja.dinheiro.nomeDaConta(r.accountId).lowercased())").font(Fonte.mono(10)).foregroundStyle(p.dim).lineLimit(1)
                        }
                        Spacer(minLength: 4)
                        Text(reais(r.kind == .entrada ? r.amountCents : -r.amountCents, sinal: true)).font(Fonte.sans(14, .medium)).monospacedDigit()
                            .foregroundStyle(r.kind == .entrada ? p.ok : p.texto).fixedSize()
                    }
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain).opacity(r.active ? 1 : 0.55).accessibilityIdentifier("recorrente-\(r.description)")
                Toggle(isOn: Binding(get: { r.active }, set: { _ in loja.alternar(r) })) { EmptyView() }
                    .toggleStyle(Interruptor()).frame(width: 50).accessibilityLabel("\(r.description) ativa").accessibilityIdentifier("ativa-\(r.description)")
            }
            .padding(.horizontal, 12).padding(.vertical, 10).cartao(p)
        }
        nova("+ nova recorrente", "nova-recorrente") { folha = .recorrente(nil) }
    }

    @ViewBuilder private var receber: some View {
        let abertos = loja.dinheiro.aReceber
        dica(abertos.isEmpty ? "Ninguém te deve nada. Marque “devolvem?” num gasto para ele aparecer aqui." : "Gastos que alguém vai devolver. Eles não contam nas metas.")
        ForEach(abertos) { l in
            HStack(spacing: 10) {
                VStack(alignment: .leading, spacing: 2) {
                    Text(l.description).font(Fonte.sans(15, .medium)).foregroundStyle(p.texto).lineLimit(1)
                    Text("\(l.reimbursableBy ?? "") · \(rotuloDoDia(l.day, hoje: loja.diaAtual()))").font(Fonte.mono(10)).foregroundStyle(p.dim).lineLimit(1)
                }
                Spacer(minLength: 4)
                Text(reais(l.amountCents)).font(Fonte.sans(15, .medium)).foregroundStyle(p.texto).monospacedDigit().fixedSize()
                Chip(texto: "recebi", ligado: true, id: "recebi-\(l.description)", rotulo: "Recebi \(l.description)") { loja.receber(l) }
            }
            .padding(.horizontal, 14).padding(.vertical, 12).cartao(p)
        }
    }

    @ViewBuilder private var contas: some View {
        dica("Se o banco mostra outro saldo, informe o real: o Anota grava a diferença como ajuste.")
        ForEach(loja.mesFinanceiro.contas) { s in
            HStack {
                VStack(alignment: .leading, spacing: 3) {
                    Text(s.conta.name).rotulo(p, cor: p.dim).lineLimit(1)
                    Text(comReais(s.saldoCents)).font(Fonte.sans(20, .medium)).foregroundStyle(p.texto).monospacedDigit().contentTransition(.numericText(value: Double(s.saldoCents)))
                        .accessibilityIdentifier("saldo-\(s.conta.name)")
                }
                Spacer()
                Chip(texto: "ajustar", ligado: true, id: "ajustar-\(s.conta.name)", rotulo: "Ajustar saldo de \(s.conta.name)") { folha = .saldo(s) }
            }
            .padding(14).cartao(p)
        }
        nova("+ nova conta", "nova-conta") { nomeando = true }
    }

    private func dica(_ texto: String) -> some View {
        Text(texto).font(Fonte.sans(13.5)).foregroundStyle(p.dim).padding(.horizontal, 8).padding(.vertical, 4)
    }

    private func nova(_ texto: String, _ id: String, _ acao: @escaping () -> Void) -> some View {
        Button(action: acao) {
            Text(texto).font(Fonte.mono(11, .medium)).textCase(.uppercase).foregroundStyle(p.dim).frame(maxWidth: .infinity, minHeight: 46)
                .overlay(RoundedRectangle(cornerRadius: 14, style: .continuous).strokeBorder(p.linha2, style: StrokeStyle(lineWidth: 1.5, dash: [5, 4])))
                .contentShape(Rectangle())
        }
        .buttonStyle(Mola(escala: 0.97)).accessibilityIdentifier(id)
    }
}
