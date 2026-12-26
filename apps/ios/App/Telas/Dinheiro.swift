import AnotaKit
import SwiftUI

struct DinheiroTela: View {
    @Environment(Loja.self) private var loja
    let dados: DadosDinheiro
    let m: MesFinanceiro

    var body: some View {
        if dados.contas.isEmpty {
            PrimeiraConta()
        } else {
            let hoje = loja.diaAtual(), atual = dados.mes(hoje.mes), serie = dados.futuro(hoje: hoje, saldo: atual.saldoTotalCents), livre = livreAte(serie), s = loja.secao
            ScrollViewReader { rolagem in
                Tela { _ in
                    TopoAbas(itens: abas(atual, livre), atual: s, prefixo: "secao") { nova in withAnimation(.smooth(duration: 0.3)) { loja.secao = nova } }
                } corpo: {
                    switch s {
                    case .extrato: Extrato(dados: dados, m: m, hoje: hoje, serie: serie, livre: livre) { dia in withAnimation(.smooth) { rolagem.scrollTo("d-\(dia)", anchor: .center) } }
                    case .gastos: ParaOndeVai(dados: dados, m: m, hoje: hoje)
                    case .previsao: PrevisaoVista(dados: dados, saldo: atual.saldoTotalCents, hoje: hoje)
                    case .receber: Receber(dados: dados, hoje: hoje)
                    case .fixas: Fixas(dados: dados, hoje: hoje)
                    }
                }
                .id(s)
            }
        }
    }

    private func abas(_ atual: MesFinanceiro, _ livre: Livre) -> [(Secao, String, String)] {
        let q: [Secao: String] = [.extrato: "\(m.lancamentos.count)", .gastos: atual.metasPct.map { "\($0)%" } ?? "", .previsao: dataCurta(livre.dia), .receber: "\(dados.aReceber.count)", .fixas: "\(dados.recorrentes.count)"]
        return Secao.allCases.map { ($0, $0.rawValue, q[$0] ?? "") }
    }
}

func dataCurta(_ dia: String) -> String {
    guard let p = DiaLocal.partes(dia) else { return "" }
    return "\(p.dia) \(["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"][p.mes - 1])"
}

private struct Grande: View {
    let cents: Int
    let nota: String
    var cor = Cor.tinta
    var id = ""

    var body: some View {
        Numero(texto: inteirosComSinal(cents), cor: cor, pede: 118, id: id, rotulo: semSimbolo(cents)) { Mono(",\(doisDigitos(abs(cents) % 100)) reais\n\(nota)") }
    }
}

private struct Extrato: View {
    @Environment(Loja.self) private var loja
    let dados: DadosDinheiro
    let m: MesFinanceiro
    let hoje: String
    let serie: [DiaFuturo]
    let livre: Livre
    let irPara: (String) -> Void
    @State private var tambor = PecaTambor()
    @State private var filtro = "tudo"
    @State private var conta: String?
    @State private var nomeando = false
    @State private var nome = ""

    var body: some View {
        let mes = loja.mes, ehAtual = mes == hoje.mes
        let l = m.lancamentos.filter { x in (conta == nil || x.accountId == conta) && (filtro == "tudo" || (filtro == "saídas" ? x.kind == .saida : filtro == "entradas" ? x.kind == .entrada : x.reimbursableBy != nil && x.reimbursedOn == nil)) }
        let grupos = Dictionary(grouping: l, by: \.day).sorted { $0.key > $1.key }
        Grande(cents: m.saldoTotalCents, nota: m.contas.count == 1 ? "na conta" : "nas \(m.contas.count) contas", id: "dinheiro-saldo")
        Explica((livre.cents < 0 ? "vai faltar " : "sobram ", false), (comReais(abs(livre.cents)), true), (" até \(dataCurta(livre.dia))", false))
        roda(mes, ehAtual)
        Trilho {
            ForEach(m.contas) { s in
                Az(numero: semSimbolo(s.saldoCents), nome: s.conta.name, detalhe: conta == s.id ? "só esta" : "filtrar", cheio: conta == s.id, baixo: true, id: "conta-\(s.conta.name)") { conta = conta == s.id ? nil : s.id }.frame(width: 142)
            }
            Az(numero: "+", nome: "nova conta", detalhe: "criar", baixo: true, id: "nova-conta") { nomeando = true }.frame(width: 142)
        }
        .padding(.top, 13)
        Trilho { ForEach(["tudo", "saídas", "entradas", "me devem"], id: \.self) { f in Op(texto: f, ligado: filtro == f, id: "filtro-\(f)") { filtro = f } } }.padding(.top, 17)
        if filtro == "tudo", conta == nil, ehAtual { proximos }
        ForEach(grupos, id: \.key) { dia, ls in
            Cab(rotuloDoDia(dia, hoje: hoje), reais(ls.reduce(0) { $0 + $1.sinal }, sinal: true)).id("d-\(dia)")
            ForEach(ls) { LinhaGasto(l: $0) }
        }
        if l.isEmpty { Vazio(texto: filtro == "tudo" && conta == nil ? "nada em \(Mes.nome(mes))" : "nada com esse filtro") }
        HStack(spacing: 18) {
            ElosCab(texto: "ver \(Mes.nome(Mes.somar(mes, -1)))", id: "mes-anterior") { loja.mes = Mes.somar(mes, -1) }
            if !ehAtual { ElosCab(texto: "voltar para \(Mes.nome(hoje.mes))", id: "mes-atual") { loja.mes = hoje.mes } }
        }
        .padding(.top, 26)
        .alert("Nova conta", isPresented: $nomeando) {
            TextField("nome", text: $nome)
            Button("Cancelar", role: .cancel) { nome = "" }
            Button("Criar") { loja.criarConta(nome); nome = "" }
        }
    }

    private func roda(_ mes: String, _ ehAtual: Bool) -> some View {
        let dias = dados.diasDoMes(mes, serie: serie, hoje: hoje).map { d in
            PecaTambor.Dia(dia: d.dia, valor: min(d.cents, 60000), tipo: [.hoje: .hoje, .entra: .entra, .vem: .vem, .saiu: .saiu, .nada: .nada][d.tipo]!, rotulo: d.cents == 0 ? "" : "\(d.positivo ? "+" : "−")\(inteiros(d.cents))")
        }
        return PecaVista(peca: tambor, rotulos: [], altura: 300, descricao: "Tambor de \(Mes.nome(mes)), um gomo por dia. Arraste para girar.")
            .gesture(ArrastoVertical(ate: 140) { tambor.arrastar($0) } soltou: { tambor.soltar($0 * 0.1) })
            .padding(.top, 18)
            .onChange(of: dias, initial: true) { tambor.por(dias, foco: ehAtual ? (DiaLocal.partes(hoje)?.dia ?? 1) - 1 : 0) }
            .onChange(of: mes, initial: true) {
                tambor.aoParar = { d in
                    let alvo = "\(mes)-\(doisDigitos(d))"
                    if let dia = Set(m.lancamentos.map(\.day)).filter({ $0 <= alvo }).max() { irPara(dia) }
                }
            }
    }

    @ViewBuilder private var proximos: some View {
        let vem = serie.prefix(15).flatMap(\.itens)
        if !vem.isEmpty {
            Cab("nos próximos dias")
            ForEach(vem) { p in
                let r = p.recorrente
                Button { loja.folha = .fixa(r.id) } label: {
                    HStack(spacing: 10) {
                        Text(r.description).font(Fonte.sans(15)).foregroundStyle(Cor.tinta).lineLimit(1).frame(maxWidth: .infinity, alignment: .leading)
                        Mono("\(p.vencimento < hoje ? "atrasada" : rotuloDoDia(p.vencimento, hoje: hoje)) · \(r.asTask ? "tarefa" : "sozinha")", 11, cor: p.vencimento < hoje ? Cor.sinalTexto : Cor.apoio).lineLimit(1)
                        Text(reais(r.kind == .entrada ? r.amountCents : -r.amountCents, sinal: true)).font(Fonte.mono(13, .medium)).foregroundStyle(r.kind == .entrada ? Cor.azulTexto : Cor.tinta).fixedSize()
                    }
                    .frame(minHeight: 48).contentShape(Rectangle()).overlay(alignment: .bottom) { Rectangle().fill(Cor.linha).frame(height: 1) }
                }
                .buttonStyle(.plain)
            }
        }
    }
}

private struct ParaOndeVai: View {
    @Environment(Loja.self) private var loja
    let dados: DadosDinheiro
    let m: MesFinanceiro
    let hoje: String
    @State private var moedas = PecaMoedas()
    @State private var corte: [String: Double] = [:]
    @State private var nomeando = false
    @State private var nome = ""

    private func alerta(_ g: GastoCategoria) -> Bool { (g.limiteCents ?? 0) > 0 && Double(g.gastoCents) >= Double(g.limiteCents!) * 0.9 }

    var body: some View {
        let cs = m.categorias.filter { $0.gastoCents > 0 }.sorted { $0.gastoCents > $1.gastoCents }, total = max(1, m.saidasCents), comp = dados.comparar(mes: m.mes, hoje: hoje)
        let antes = Mes.nome(Mes.somar(m.mes, -1))
        Grande(cents: m.saidasCents, nota: "gastos em\n\(Mes.nome(m.mes))", id: "dinheiro-gasto")
        if let c = cs.first {
            Explica(("mais em ", false), (nomeDe(c), true), (" · \(c.gastoCents * 100 / total)% de tudo que saiu", false))
            pilha(cs, total)
            Cab(titulo: comp.ateODia.map { "contra \(antes), até o dia \($0)" } ?? "contra \(antes)") { Mono(reais(comp.total.diferenca, sinal: true), 13, cor: Cor.tinta, peso: .medium).accessibilityIdentifier("comparacao-total") }
            ForEach(cs) { g in
                let par = comp.categorias.first { $0.categoria == g.categoria?.id }?.par
                Barrinha(nome: nomeDe(g), fracao: Double(g.gastoCents) / Double(c.gastoCents), valor: reais(g.gastoCents), cor: alerta(g) ? Cor.sinal : Cor.tinta, n: 16, largura: 88, extra: variacao(par))
            }
            Cab("se eu cortar")
            Grade {
                ForEach(cs.prefix(4)) { g in
                    let k = corte[g.id] ?? 0
                    Az(numero: inteiros(Int(Double(g.gastoCents) * (1 - k))), nome: nomeDe(g), detalhe: k > 0 ? "menos \(Int(k * 100))%" : "sem corte", icone: "scissors", ok: k > 0 ? "checkmark" : "arrow.right", cheio: k > 0) {
                        withAnimation(.smooth(duration: 0.35)) { corte[g.id] = k >= 0.5 ? 0 : k > 0 ? 0.5 : 0.2 }
                    }
                }
            }
        } else {
            Vazio(texto: "nada saiu este mês")
        }
        metas
        meses
        let economia = cs.reduce(0) { $0 + Int(Double($1.gastoCents) * (corte[$1.id] ?? 0)) }
        if !cs.isEmpty { Fecho(numero: inteiros(economia * 12), frase: "reais a mais em um ano", detalhe: economia > 0 ? "\(comReais(economia)) por mês" : "escolha um corte acima") }
    }

    private func nomeDe(_ g: GastoCategoria) -> String { g.categoria?.name.lowercased() ?? "sem categoria" }

    private func variacao(_ p: Par?) -> String {
        guard let p, p.anterior > 0 else { return "novo" }
        let v = Int((Double(p.diferenca) / Double(p.anterior) * 100).rounded())
        return v == 0 ? "0%" : abs(v) > 199 ? (v > 0 ? "+++" : "−−") : "\(v > 0 ? "+" : "−")\(abs(v))%"
    }

    private func pilha(_ cs: [GastoCategoria], _ total: Int) -> some View {
        let itens = cs.prefix(7).map { g in PecaMoedas.Item(nome: nomeDe(g), f: Double(g.gastoCents) * (1 - (corte[g.id] ?? 0)) / Double(total), alerta: alerta(g)) }
        return PecaVista(peca: moedas, rotulos: itens.map(PecaMoedas.rotulo), altura: 340, descricao: "Uma moeda por categoria, com a espessura do gasto").padding(.top, 18)
            .onChange(of: Array(itens), initial: true) { moedas.por(Array(itens)) }
    }

    @ViewBuilder private var metas: some View {
        Cab(titulo: "metas · limite por mês") {
            HStack(spacing: 12) {
                if let pct = m.metasPct { Mono("\(pct)%", 13, cor: Cor.tinta, peso: .medium).accessibilityIdentifier("dinheiro-pct") }
                ElosCab(texto: "nova categoria", id: "nova-categoria") { nomeando = true }
            }
        }
        .alert("Nova categoria", isPresented: $nomeando) {
            TextField("nome", text: $nome)
            Button("Cancelar", role: .cancel) { nome = "" }
            Button("Criar") { loja.criarCategoria(nome); nome = "" }
        }
        ForEach(dados.categorias) { c in
            let limite = dados.metas.first { $0.categoryId == c.id }?.monthlyLimitCents, gasto = m.gasto(c.id), f = limite.map { Double(gasto) / Double(max(1, $0)) } ?? 0
            HStack(spacing: 12) {
                Button { loja.folha = .limite(c.id) } label: { Text(c.name.lowercased()).font(Fonte.sans(13)).foregroundStyle(Cor.tinta).lineLimit(1).frame(width: 84, alignment: .leading).frame(minHeight: 44).contentShape(Rectangle()) }
                    .buttonStyle(.plain).accessibilityLabel("Limite de \(c.name)").accessibilityIdentifier("limite-\(c.name)")
                Tracinhos(fracao: f, cor: f >= 0.9 ? Cor.sinal : Cor.tinta)
                HStack(spacing: 0) {
                    passo("−", "Menos 50 reais em \(c.name)") { loja.definirMeta(c, max(0, (limite ?? 0) - 5000)) }.disabled(limite == nil).opacity(limite == nil ? 0.3 : 1)
                    Text(limite.map(inteiros) ?? "—").font(Fonte.mono(13, .medium)).foregroundStyle(f >= 0.9 ? Cor.sinalTexto : Cor.tinta).lineLimit(1).frame(minWidth: 58)
                        .accessibilityLabel(limite.map { "\(reais(gasto)) de \(reais($0))" } ?? "sem meta").accessibilityIdentifier("meta-texto-\(c.name)")
                    passo("+", "Mais 50 reais em \(c.name)") { loja.definirMeta(c, (limite ?? 0) + 5000) }
                }
            }
            .overlay(alignment: .bottom) { Rectangle().fill(Cor.linha).frame(height: 1) }
        }
        if dados.categorias.isEmpty { Vazio(texto: "crie uma categoria para pôr meta") }
    }

    private func passo(_ t: String, _ rotulo: String, _ acao: @escaping () -> Void) -> some View {
        Button(action: acao) { Text(t).font(Fonte.mono(18)).foregroundStyle(Cor.tinta).frame(width: 36, height: 44).contentShape(Rectangle()) }.buttonStyle(Mola()).accessibilityLabel(rotulo)
    }

    @ViewBuilder private var meses: some View {
        let g = dados.gastosPorMes(ate: m.mes).map(\.atual), maior = Double(max(1, g.max() ?? 1))
        if g.dropLast().contains(where: { $0 > 0 }) {
            Cab("gastos por mês")
            Hastes(itens: g.indices.map { i in (inteiros(g[i]), String(Mes.nome(Mes.somar(m.mes, i - g.count + 1)).prefix(3)), Double(g[i]) / maior) }, atual: g.count - 1)
        }
    }
}

private struct PrevisaoVista: View {
    @Environment(Loja.self) private var loja
    let dados: DadosDinheiro
    let saldo: Int
    let hoje: String
    @State private var relevo = PecaRelevo()
    @State private var sim = 0

    var body: some View {
        let s = dados.futuro(hoje: hoje, saldo: saldo - sim), l = livreAte(s), fim = fimDoMes(hoje), noFim = s.first { $0.dia == fim }?.saldoCents ?? l.cents
        let menor = s.prefix(max(1, l.dias)).firstIndex { $0.saldoCents == l.cents }
        let ds = s.enumerated().map { i, d in PecaRelevo.Dia(v: Double(d.saldoCents), menor: i == menor, evento: !d.itens.isEmpty, entra: d.entra) }
        Grande(cents: l.cents, nota: "\(l.cents < 0 ? "vai faltar" : "o menor")\naté \(dataCurta(l.dia))", cor: l.cents < 0 ? Cor.sinal : Cor.tinta, id: "previsao-saldo")
        Explica(("\(dataCurta(fim)): ", false), (comReais(noFim), true), (sim > 0 ? " · com \(comReais(sim)) a menos" : "", false))
        PecaVista(peca: relevo, rotulos: [], altura: 270, descricao: "Saldo nos próximos 35 dias").padding(.top, 18)
            .onChange(of: ds, initial: true) { relevo.por(ds) }
        HStack { ForEach([0, 7, 14, 21, 28], id: \.self) { o in Mono(nomeDoDia(o), 11); if o < 28 { Spacer() } } }.padding(.top, 6)
        Cab(titulo: "e se eu gastar") { Mono(comReais(sim)) }
        FluxoChips {
            ForEach([5000, 20000, 50000, 100_000], id: \.self) { v in Op(texto: "+\(v / 100)") { withAnimation(.smooth) { sim += v } } }
            if sim > 0 { Op(texto: "zerar", ligado: true) { withAnimation(.smooth) { sim = 0 } } }
        }
        .padding(.top, 16)
        Cab("o que vem")
        let vem = s.flatMap { d in d.itens.map { (d, $0) } }
        if vem.isEmpty { Vazio(texto: "nenhuma conta fixa por vir") }
        ForEach(vem, id: \.1.id) { d, i in
            HStack(spacing: 10) {
                Mono(i.vencimento < hoje ? "atrasada" : dataCurta(d.dia), 11, cor: i.vencimento < hoje ? Cor.sinalTexto : Cor.apoio).lineLimit(1).frame(width: 58, alignment: .leading)
                Text(i.recorrente.description).font(Fonte.sans(13)).foregroundStyle(Cor.tinta).lineLimit(1).frame(maxWidth: .infinity, alignment: .leading)
                Text(reais(i.recorrente.kind == .entrada ? i.recorrente.amountCents : -i.recorrente.amountCents, sinal: true)).font(Fonte.mono(13, .medium)).foregroundStyle(i.recorrente.kind == .entrada ? Cor.azulTexto : Cor.tinta).fixedSize()
                Mono("fica \(inteirosComSinal(d.saldoCents))", 11, cor: d.saldoCents < 0 ? Cor.sinalTexto : Cor.apoio).lineLimit(1).frame(width: 88, alignment: .trailing)
            }
            .frame(minHeight: 44).overlay(alignment: .bottom) { Rectangle().fill(Cor.linha).frame(height: 1) }
        }
    }
}

private struct Receber: View {
    @Environment(Loja.self) private var loja
    let dados: DadosDinheiro
    let hoje: String
    @State private var placas = PecaPlacas()

    var body: some View {
        let q = dados.quemDeve, abertos = dados.aReceber, total = abertos.reduce(0) { $0 + $1.amountCents }
        Grande(cents: total, nota: "para voltar\nde \(plural(q.count, "pessoa", "pessoas"))", id: "receber-total")
        if q.isEmpty {
            Vazio(texto: "ninguém te deve nada").padding(.top, 14)
        } else {
            let itens = q.prefix(5).map { PecaPlacas.Item(nome: $0.nome, valor: Double($0.cents), texto: inteiros($0.cents)) }
            PecaVista(peca: placas, rotulos: itens.map(PecaPlacas.rotulo), altura: 250, descricao: "Uma placa por pessoa que deve").padding(.top, 18)
                .onChange(of: Array(itens), initial: true) { placas.por(Array(itens)) }
            Cab("quem deve", comReais(total))
            ForEach(q, id: \.nome) { p in
                HStack(spacing: 10) {
                    Text(p.nome).font(Fonte.sans(13)).foregroundStyle(Cor.tinta).lineLimit(1).frame(width: 64, alignment: .leading)
                    Tracinhos(fracao: Double(p.cents) / Double(max(1, total)), n: 12, cor: Cor.azul)
                    Text(reais(p.cents)).font(Fonte.mono(13, .medium)).foregroundStyle(Cor.tinta).fixedSize()
                    Op(texto: "devolveu", id: "devolveu-\(p.nome)", rotulo: "\(p.nome) devolveu") { loja.devolveu(p.nome) }
                }
                .frame(minHeight: 48).overlay(alignment: .bottom) { Rectangle().fill(Cor.linha).frame(height: 1) }
            }
            Cab("um por um")
            ForEach(abertos) { l in
                HStack(spacing: 12) {
                    Button { loja.folha = .gasto(l.id) } label: {
                        HStack(spacing: 10) {
                            Text(l.description).font(Fonte.sans(15)).foregroundStyle(Cor.tinta).lineLimit(1).frame(maxWidth: .infinity, alignment: .leading)
                            Mono("\(l.reimbursableBy ?? "") · \(espera(l))", 11).lineLimit(1)
                            Text(reais(l.amountCents)).font(Fonte.mono(13, .medium)).foregroundStyle(Cor.azulTexto).fixedSize()
                        }
                        .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    Op(texto: "recebi", id: "recebi-\(l.description)", rotulo: "Recebi \(l.description)") { loja.receber(l) }
                }
                .frame(minHeight: 48).overlay(alignment: .bottom) { Rectangle().fill(Cor.linha).frame(height: 1) }
            }
            if let velho = abertos.min(by: { $0.day < $1.day }) { Fecho(numero: "\(diasEntre(velho.day, hoje) ?? 0)", frase: "dias de espera", detalhe: "\(velho.description) · o mais antigo") }
        }
    }

    private func espera(_ l: Lancamento) -> String { let n = diasEntre(l.day, hoje) ?? 0; return n == 0 ? "hoje" : "há \(plural(n, "dia", "dias"))" }
}

private struct Fixas: View {
    @Environment(Loja.self) private var loja
    let dados: DadosDinheiro
    let hoje: String
    @State private var canos = PecaCanos()

    var body: some View {
        let rs = dados.recorrentes.sorted { $0.diaNoMes(hoje: hoje) < $1.diaNoMes(hoje: hoje) }, ativas = rs.filter(\.active)
        let entra = ativas.filter { $0.kind == .entrada }.reduce(0) { $0 + $1.custoMensal }, sai = ativas.filter { $0.kind == .saida }.reduce(0) { $0 + $1.custoMensal }
        Grande(cents: sai, nota: "saem\npor mês", id: "fixas-total")
        Explica(entra > 0 ? ("leva ", false) : ("nenhuma entrada fixa ainda", false), (entra > 0 ? "\(sai * 100 / entra)%" : "", true), (entra > 0 ? " do que entra" : "", false))
        let itens = rs.filter { $0.kind == .saida }.sorted { $0.custoMensal > $1.custoMensal }.prefix(9).map { PecaCanos.Item(id: $0.id, nome: $0.description, dia: $0.diaNoMes(hoje: hoje), valor: Double($0.custoMensal), ativa: $0.active) }.sorted { $0.dia < $1.dia }
        if itens.isEmpty {
            Vazio(texto: "nenhuma conta fixa")
        } else {
            let rotulos = PecaCanos.rotulos(itens, entra: entra, livre: entra - sai, inteiros)
            PecaVista(peca: canos, rotulos: rotulos, altura: 470, descricao: "Cano do mês, uma saída por conta").padding(.top, 18)
                .onChange(of: itens, initial: true) { canos.por(itens, rotulos: rotulos, entra: Double(entra), dia: DiaLocal.partes(hoje)?.dia ?? 1) }
                .onChange(of: rotulos) { canos.por(itens, rotulos: rotulos, entra: Double(entra), dia: DiaLocal.partes(hoje)?.dia ?? 1) }
                .onAppear { canos.aoTocarRotulo = { loja.folha = .fixa($0) } }
        }
        if !rs.isEmpty {
            Cab("todo mês")
            ForEach(rs) { r in
                HStack(spacing: 12) {
                    Mono(r.frequency == "weekly" ? diasSemanaCurto[(r.dayOfWeek ?? 0) % 7] : doisDigitos(r.dayOfMonth ?? 1)).frame(width: 28, alignment: .leading)
                    Button { loja.folha = .fixa(r.id) } label: {
                        HStack(spacing: 6) {
                            Text(r.description).font(Fonte.sans(13)).foregroundStyle(r.active ? Cor.tinta : Cor.apoio).strikethrough(!r.active).lineLimit(1)
                            if r.asTask { Mono("tarefa", 11) }
                            if r.frequency == "yearly" { Mono("por ano", 11) }
                            Spacer(minLength: 4)
                            Text(reais(r.kind == .entrada ? r.amountCents : -r.amountCents, sinal: true)).font(Fonte.mono(13, .medium)).foregroundStyle(r.kind == .entrada ? Cor.azulTexto : Cor.tinta).fixedSize()
                        }
                        .frame(minHeight: 48).contentShape(Rectangle())
                    }
                    .buttonStyle(.plain).accessibilityIdentifier("recorrente-\(r.description)")
                    Toggle(isOn: Binding(get: { r.active }, set: { _ in loja.alternar(r) })) { EmptyView() }.toggleStyle(Chave()).fixedSize()
                        .accessibilityLabel("\(r.description) ligada").accessibilityIdentifier("ativa-\(r.description)")
                }
                .overlay(alignment: .bottom) { Rectangle().fill(Cor.linha).frame(height: 1) }
            }
            Fecho(numero: inteirosComSinal(entra - sai), frase: entra >= sai ? "livres por mês" : "faltam por mês", detalhe: "reais, antes do resto")
        }
    }
}

private struct PrimeiraConta: View {
    @Environment(Loja.self) private var loja
    @State private var nome = ""
    @FocusState private var focado: Bool

    var body: some View {
        Tela { rolou in
            TopoSimples(nome: "dinheiro", mini: "", rolou: rolou) { EmptyView() }
        } corpo: {
            Numero(texto: "0", pede: 60) { Mono("contas\ncriadas") }
            Frase("comece por uma conta").padding(.top, 30)
            Text("Lançamentos, metas e saldo ficam ligados a uma conta. Se você já usa o Anota no web, ela chega no próximo sync.").font(Fonte.sans(15)).foregroundStyle(Cor.apoio).lineSpacing(4).padding(.top, 14)
            CampoCapsula(valido: !nome.trimmingCharacters(in: .whitespaces).isEmpty, id: "criar-conta", rotulo: "Criar conta", acao: criar) {
                TextField("", text: $nome, prompt: Text("conta corrente").foregroundStyle(Cor.apoio)).focused($focado).submitLabel(.done).onSubmit(criar).accessibilityIdentifier("primeira-conta")
            }
            .padding(.top, 26)
        }
    }

    private func criar() {
        focado = false
        loja.criarConta(nome)
        nome = ""
    }
}

struct CampoCapsula<C: View>: View {
    var valido = true
    let id: String
    let rotulo: String
    let acao: () -> Void
    @ViewBuilder let campo: () -> C

    var body: some View {
        HStack {
            campo().font(Fonte.sans(17)).foregroundStyle(Cor.tinta)
            Button(action: acao) { Image(systemName: "arrow.right").font(.system(size: 16, weight: .medium)).foregroundStyle(Cor.papel).frame(width: 46, height: 46).background(Cor.tinta, in: Circle()) }
                .buttonStyle(Mola()).opacity(valido ? 1 : 0.4).accessibilityLabel(rotulo).accessibilityIdentifier(id)
        }
        .padding(.leading, 22).padding(.trailing, 6).frame(height: 60).overlay(Capsule().strokeBorder(Cor.tinta, lineWidth: 1.5))
    }
}
