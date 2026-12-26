import AnotaKit
import SwiftUI

struct FolhaRaiz: View {
    @Environment(Loja.self) private var loja
    @Environment(\.colorScheme) private var esquema
    @State private var altura = 420.0
    private var tom: Tom { .naFolha(noite: esquema == .dark) }

    var body: some View {
        ScrollView {
            Group {
                switch loja.folha {
                case .tarefa(let id): if let t = loja.tarefa(id) { FolhaTarefa(t: t).id(id) }
                case .habito(let id): FolhaHabito(h: loja.habito(id)).id(id)
                case .captura(let texto, let compra): FolhaCaptura(inicial: texto, compra: compra)
                case .busca: FolhaBusca()
                case .meta: FolhaMeta()
                case .semana: FolhaSemana(r: loja.semana())
                case .ajustes: FolhaAjustes()
                case .lancar(let c): FolhaLancar(categoria: c)
                case .gasto(let id): if let l = loja.lancamento(id) { FolhaGasto(l: l).id(id) }
                case .saldo(let id): FolhaSaldo(conta: id)
                case .fixa(let id): FolhaFixa(r: loja.dinheiro.recorrentes.first { $0.id == id }).id(id)
                case .limite(let id): if let c = loja.dinheiro.categorias.first(where: { $0.id == id }) { FolhaLimite(c: c) }
                case .fecharCompra: FolhaFecharCompra()
                case .quantoVeio(let c): FolhaQuantoVeio(c: c)
                case .pomodoro: FolhaPomodoro()
                case .plano: FolhaPlano()
                case .fechar: FolhaFechar()
                case .agora(let id): FolhaAgora(id: id)
                case .saida(let id, let q): if let t = loja.plano[id] { FolhaSaida(t: t, quebrando: q) } else { sumiu }
                case .decisao(let id): if let t = loja.plano[id] { FolhaDecisao(t: t) } else { sumiu }
                case .rotina(let id): if let t = loja.plano[id] { FolhaRotina(t: t) } else { sumiu }
                case nil: Color.clear.frame(height: 1)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.horizontal, 20).padding(.bottom, 14)
            .onGeometryChange(for: Double.self) { $0.size.height } action: { h in if h > 40 { altura = h } }
        }
        .scrollIndicators(.hidden).scrollBounceBehavior(.basedOnSize).scrollDismissesKeyboard(.interactively)
        .safeAreaInset(edge: .bottom, spacing: 0) {
            if let aviso = loja.aviso { AvisoBarra(aviso: aviso).padding(.horizontal, 8).padding(.top, 6).padding(.bottom, 8).frame(maxWidth: .infinity).background(tom.fundo).transition(.opacity) }
        }
        .environment(\.tom, tom).environment(\.colorScheme, .dark).tint(Cor.papelClaro)
        .presentationDetents([.height(altura + (loja.aviso == nil ? 0 : 58))]).presentationDragIndicator(.hidden)
        .presentationBackground(tom.fundo).presentationCornerRadius(22)
    }

    private var sumiu: some View { FTopo(texto: "plano do dia").onAppear { loja.folha = .agora(nil) } }
}

struct FTopo: View {
    @Environment(Loja.self) private var loja
    @Environment(\.tom) private var tom
    let texto: String

    var body: some View {
        VStack(spacing: 0) {
            RoundedRectangle(cornerRadius: 1).fill(Color.hex(0x5B5A55)).frame(width: 38, height: 4).padding(.top, 8).padding(.bottom, 4).accessibilityHidden(true)
            HStack {
                Mono(texto).accessibilityAddTraits(.isHeader)
                Spacer()
                Button { loja.folha = nil } label: { Text("×").font(Fonte.mono(20)).foregroundStyle(tom.texto).frame(width: 44, height: 44).contentShape(Rectangle()) }
                    .buttonStyle(Mola()).padding(.trailing, -14).accessibilityLabel("Fechar").accessibilityIdentifier("folha-fechar")
            }
            Regua()
        }
    }
}

struct FCampo<C: View>: View {
    let nome: String
    @ViewBuilder let conteudo: () -> C

    var body: some View {
        HStack(alignment: .top, spacing: 0) {
            Mono(nome, 11).lineLimit(1).minimumScaleFactor(0.8).frame(width: 72, alignment: .leading).padding(.top, 9)
            FluxoChips(espaco: 7) { conteudo() }.frame(maxWidth: .infinity, alignment: .leading)
        }
        .padding(.vertical, 12).overlay(alignment: .bottom) { Regua() }
    }
}

struct FNumero: View {
    @Environment(\.tom) private var tom
    let texto: String
    var cor: Color?
    var id = ""

    var body: some View {
        Text(justo: texto, -4.5).font(Fonte.sans(76, .ultraLight)).monospacedDigit().foregroundStyle(cor ?? tom.texto).lineLimit(1).minimumScaleFactor(0.5)
            .contentTransition(.numericText()).animation(.smooth(duration: 0.25), value: texto).padding(.top, 14).accessibilityIdentifier(id)
    }
}

struct FTexto: View {
    @Environment(\.tom) private var tom
    let texto: String
    init(_ texto: String) { self.texto = texto }
    var body: some View { Text(texto).font(Fonte.sans(15)).foregroundStyle(tom.texto).lineSpacing(4).padding(.top, 14).padding(.bottom, 8) }
}

struct FTitulo: View {
    @Environment(\.tom) private var tom
    let texto: String
    var id = ""
    var body: some View { Text(texto).font(Fonte.sans(28, .medium)).tracking(-1).foregroundStyle(tom.texto).padding(.top, 18).accessibilityIdentifier(id) }
}

struct FEscrita: View {
    @Environment(\.tom) private var tom
    @Binding var texto: String
    let dica: String
    var id = ""
    var aoTerminar: () -> Void = {}

    var body: some View {
        TextField("", text: $texto, prompt: Text(dica).foregroundStyle(tom.apoio), axis: .vertical)
            .font(Fonte.sans(28, .medium)).tracking(-1).foregroundStyle(tom.texto).lineLimit(1...4).submitLabel(.done).autocorrectionDisabled()
            .padding(.top, 18).accessibilityIdentifier(id)
            .onChange(of: texto) { _, novo in
                guard novo.contains("\n") else { return }
                texto = novo.replacingOccurrences(of: "\n", with: "")
                largarTeclado()
                aoTerminar()
            }
    }
}

@MainActor func largarTeclado() { UIApplication.shared.sendAction(#selector(UIResponder.resignFirstResponder), to: nil, from: nil, for: nil) }

struct FLinha<A: View, B: View>: View {
    @Environment(\.tom) private var tom
    let titulo: String
    var nota = ""
    var alerta = false
    var fraca = false
    var riscada = false
    @ViewBuilder let antes: () -> A
    @ViewBuilder let depois: () -> B

    var body: some View {
        HStack(spacing: 14) {
            antes()
            VStack(alignment: .leading, spacing: 2) {
                Text(titulo).font(Fonte.sans(15, fraca ? .regular : .medium)).foregroundStyle(fraca || riscada ? tom.apoio : tom.texto).strikethrough(riscada).multilineTextAlignment(.leading)
                if !nota.isEmpty { Text(nota).font(Fonte.sans(13)).foregroundStyle(alerta ? tom.alerta : tom.apoio).multilineTextAlignment(.leading) }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            depois()
        }
        .padding(.vertical, 8).frame(minHeight: 56).contentShape(Rectangle()).overlay(alignment: .bottom) { Regua() }
    }
}

struct Teclado: View {
    @Environment(\.tom) private var tom
    @Binding var centavos: Int
    private let teclas = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "00", "0", "⌫"]

    var body: some View {
        VStack(spacing: 0) {
            Regua()
            ForEach(0..<4, id: \.self) { l in
                HStack(spacing: 0) {
                    ForEach(0..<3, id: \.self) { c in
                        let t = teclas[l * 3 + c]
                        Button { tocar(t) } label: {
                            Group { if t == "⌫" { Image(systemName: "delete.left").font(.system(size: 19, weight: .light)) } else { Text(t).font(Fonte.sans(24)) } }
                                .foregroundStyle(tom.texto).frame(maxWidth: .infinity, minHeight: 54).contentShape(Rectangle())
                        }
                        .buttonStyle(Tecla()).accessibilityLabel(t == "⌫" ? "Apagar" : t).accessibilityIdentifier("tecla-\(t)")
                        if c < 2 { Rectangle().fill(tom.linha).frame(width: 1, height: 54) }
                    }
                }
                Regua()
            }
        }
        .padding(.horizontal, -20).padding(.top, 10).sensoryFeedback(.selection, trigger: centavos)
    }

    private struct Tecla: ButtonStyle {
        func makeBody(configuration: Configuration) -> some View { configuration.label.background(configuration.isPressed ? Color.hex(0x33322F) : .clear) }
    }

    private func tocar(_ t: String) {
        if t == "⌫" { centavos /= 10; return }
        let novo = centavos * (t == "00" ? 100 : 10) + (Int(t) ?? 0)
        if novo <= 9_999_999_99 { centavos = novo }
    }
}

struct FPe<C: View>: View {
    @ViewBuilder let conteudo: () -> C
    var body: some View { HStack(spacing: 10, content: conteudo).padding(.top, 18) }
}

struct Calendario: View {
    @Environment(\.tom) private var tom
    let escolhido: String
    let hoje: String
    let escolher: (String) -> Void
    @State private var mes = ""

    var body: some View {
        let m = mes.isEmpty ? (escolhido.isEmpty ? hoje.mes : escolhido.mes) : mes, primeiro = m + "-01", total = DiaLocal.partes(fimDoMes(primeiro))?.dia ?? 30, vazio = ((DiaLocal.numero(primeiro) ?? 0) + 4) % 7
        VStack(spacing: 0) {
            HStack {
                seta("chevron.left", "Mês anterior") { mes = Mes.somar(m, -1) }
                Spacer()
                Mono("\(Mes.nome(m)) \(m.prefix(4))", cor: tom.texto)
                Spacer()
                seta("chevron.right", "Próximo mês") { mes = Mes.somar(m, 1) }
            }
            LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 0), count: 7), spacing: 0) {
                ForEach((0..<7).map { "s\($0)" }, id: \.self) { k in Mono(String(diasSemanaCurto[Int(k.dropFirst()) ?? 0].prefix(1)), 11).frame(height: 28).accessibilityHidden(true) }
                ForEach((0..<vazio).map { "v\($0)" }, id: \.self) { _ in Color.clear.frame(height: 40) }
                ForEach((1...total).map { "\(m)-\(doisDigitos($0))" }, id: \.self) { dia in
                    let on = dia == escolhido
                    Button { escolher(dia) } label: {
                        Text("\(Int(dia.suffix(2)) ?? 0)").font(Fonte.sans(14)).foregroundStyle(on ? tom.fundo : dia == hoje ? tom.alerta : dia < hoje ? tom.apoio : tom.texto)
                            .frame(width: 40, height: 40).background(on ? tom.texto : .clear, in: Circle()).contentShape(Circle())
                    }
                    .buttonStyle(Mola()).accessibilityLabel(rotuloDoDia(dia, hoje: hoje)).accessibilityIdentifier("cal-\(dia)").accessibilityAddTraits(on ? .isSelected : [])
                }
            }
        }
        .padding(.vertical, 8).overlay(alignment: .bottom) { Regua() }
    }

    private func seta(_ icone: String, _ rotulo: String, _ acao: @escaping () -> Void) -> some View {
        Button(action: acao) { Image(systemName: icone).font(.system(size: 14)).foregroundStyle(tom.texto).frame(width: 44, height: 40).contentShape(Rectangle()) }.buttonStyle(Mola()).accessibilityLabel(rotulo)
    }
}

struct FolhaTarefa: View {
    @Environment(Loja.self) private var loja
    @Environment(\.tom) private var tom
    let t: Tarefa
    @State private var titulo = ""
    @State private var notas = ""
    @State private var calendario = false
    @State private var hora = false

    var body: some View {
        let dias = diasAte(t), outro = dias != nil && ![0, 1, 7].contains(dias!)
        VStack(alignment: .leading, spacing: 0) {
            FTopo(texto: "tarefa · \(t.feita ? "feita" : t.atrasada ? "atrasada" : "aberta")")
            FEscrita(texto: $titulo, dica: "título", id: "foco-titulo")
            TextField("", text: $notas, prompt: Text("escreva uma nota").foregroundStyle(tom.apoio), axis: .vertical)
                .font(Fonte.sans(15)).foregroundStyle(tom.texto).lineSpacing(3).padding(.top, 10).padding(.bottom, 14).accessibilityIdentifier("foco-notas")
            Regua()
            FCampo(nome: "quando") {
                chip("hoje", dias == 0 || (dias == nil && t.pinned), "quando-hoje") { loja.agendarDia(t, 0) }
                chip("amanhã", dias == 1, "quando-amanhã") { loja.agendarDia(t, 1) }
                chip("+7 dias", dias == 7, "quando-+7 dias") { loja.agendarDia(t, 7) }
                chip("sem data", dias == nil && !t.pinned, "quando-sem data") { loja.agendarDia(t, nil) }
                chip(outro ? nomeDoDia(dias) : "outro dia", outro || calendario, "quando-calendario") { withAnimation(.smooth(duration: 0.3)) { calendario.toggle() } }
                chip(horaLocal(t.dueAt) ?? "hora", hora || horaLocal(t.dueAt) != nil, "quando-hora") { withAnimation(.smooth(duration: 0.3)) { hora.toggle() } }
            }
            if calendario { Calendario(escolhido: t.dueAt.flatMap(doIso).map { DiaLocal.de($0, offsetMin: offsetLocal()) } ?? "", hoje: loja.diaAtual()) { dia in loja.agendarDia(t, diasEntre(loja.diaAtual(), dia)) } }
            if hora { escolheHora }
            FCampo(nome: "onde") {
                ForEach(loja.painel.areas) { a in chip(a.name, t.areaId == a.id, "onde-\(a.name)", "Mover para \(a.name)") { if t.areaId != a.id { loja.mover(t, para: a) } } }
                chip("sem área", t.semArea, "onde-sem-area") { if !t.semArea { loja.tirarArea(t) } }
            }
            FCampo(nome: "repete") {
                ForEach(["não", "diária", "semanal", "mensal"], id: \.self) { r in chip(r, repete == r, "repete-\(r)") { repetir(r) } }
            }
            FCampo(nome: "fixar") { chip("no hoje", t.pinned, "foco-fixar", "Fixar no hoje") { loja.fixar(t) } }
            CamposDoPlano(t: t)
            FPe {
                Pil(texto: t.feita ? "Reabrir" : "Concluir", icone: "checkmark", id: "foco-concluir") { loja.folha = nil; loja.alternar(t) }
                if !t.feita { Redondo(icone: "play", rotulo: "Começar", id: "foco-comecar") { loja.comecar(t) } }
                Redondo(icone: "doc.on.doc", rotulo: "Duplicar", id: "foco-duplicar") { loja.duplicar(t); loja.folha = nil }
                Redondo(icone: "trash", perigo: true, rotulo: "Excluir", id: "foco-excluir") { loja.excluir(t) }
            }
        }
        .onAppear { titulo = t.title; notas = t.notes }
        .onDisappear { if let atual = loja.tarefa(t.id), atual.deletedAt == nil { loja.salvarNotas(atual, titulo: titulo.trimmingCharacters(in: .whitespaces).isEmpty ? atual.title : titulo, notas: notas) } }
        .animation(.smooth(duration: 0.3), value: t)
    }

    private func chip(_ texto: String, _ on: Bool, _ id: String, _ rotulo: String? = nil, _ acao: @escaping () -> Void) -> Op { Op(texto: texto, ligado: on, id: id, rotulo: rotulo, altura: 34, acao: acao) }

    private var escolheHora: some View {
        let ms = t.dueAt.flatMap(doIso) ?? inicioDoDiaLocal(agoraMs(), offsetLocal()) + 540 * msMinuto
        return HStack {
            DatePicker("hora", selection: Binding(get: { Date(timeIntervalSince1970: Double(ms) / 1000) }, set: { loja.agendar(t, dueAt: paraIso(Int64($0.timeIntervalSince1970 * 1000))) }), displayedComponents: .hourAndMinute)
                .datePickerStyle(.wheel).labelsHidden().environment(\.locale, Locale(identifier: "pt_BR")).frame(height: 130).clipped()
            if horaLocal(t.dueAt) != nil { chip("tirar", false, "quando-tirar-hora") { loja.agendar(t, dueAt: paraIso(inicioDoDiaLocal(ms, offsetLocal()))); hora = false } }
        }
        .padding(.vertical, 4).overlay(alignment: .bottom) { Regua() }
    }

    private var repete: String {
        switch t.recurrence.flatMap(lerRecorrencia) {
        case .diaria: "diária"
        case .semanal: "semanal"
        case .mensal: "mensal"
        case nil: "não"
        }
    }

    private func repetir(_ r: String) {
        let d = partesLocais(t.dueAt.flatMap(doIso) ?? agoraMs(), offsetLocal())
        loja.repetir(t, r == "diária" ? "daily" : r == "semanal" ? "weekly:\(["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"][d.diaSemana])" : r == "mensal" ? "monthly:\(d.dia)" : nil)
    }
}

struct CamposDoPlano: View {
    @Environment(Loja.self) private var loja
    @Environment(\.tom) private var tom
    let t: Tarefa
    @State private var d: Detalhe?
    @State private var passos: [Passo] = []

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            if let d {
                FCampo(nome: "leva") { ForEach([5, 10, 25, 45], id: \.self) { m in Op(texto: "\(m) min", ligado: d.minutes == m, id: "leva-\(m)", altura: 34) { mudar { $0.minutes = $0.minutes == m ? nil : m } } } }
                FCampo(nome: "lugar") { ForEach([(Lugar.trabalho, "trabalho"), (.casa, "casa"), (.qualquer, "qualquer")], id: \.0) { v, nome in Op(texto: nome, ligado: d.place == v, id: "lugar-\(nome)", altura: 34) { mudar { $0.place = $0.place == v ? nil : v } } } }
                FCampo(nome: "tipo") { ForEach([(TipoDeTarefa.fazer, "fazer"), (.sessao, "sessão"), (.decidir, "decidir")], id: \.0) { v, nome in Op(texto: nome, ligado: d.kind == v, id: "tipo-\(nome)", altura: 34) { mudar { $0.kind = v } } } }
                ForEach(passos.indices, id: \.self) { i in
                    HStack(spacing: 6) {
                        TextField("", text: Binding(get: { i < passos.count ? passos[i].title : "" }, set: { if i < passos.count { passos[i].title = String($0.prefix(200)) } }), prompt: Text("passo \(i + 1)").foregroundStyle(tom.apoio))
                            .font(Fonte.sans(15)).foregroundStyle(tom.texto).frame(minHeight: 48).accessibilityIdentifier("passo-\(i)")
                        Op(texto: "\(passos[i].minutes) min", id: "passo-min-\(i)", rotulo: "Duração do passo, \(passos[i].minutes) minutos", altura: 34) { passos[i].minutes = Self.seguinte(passos[i].minutes) }
                        Op(texto: "espera", ligado: passos[i].wait, id: "passo-espera-\(i)", altura: 34) { passos[i].wait.toggle() }
                        Button { passos.remove(at: i) } label: { Text("×").font(Fonte.mono(15)).foregroundStyle(tom.apoio).frame(width: 34, height: 44).contentShape(Rectangle()) }.buttonStyle(.plain).padding(.trailing, -10).accessibilityLabel("Remover passo")
                    }
                    .overlay(alignment: .bottom) { Regua() }
                }
                FCampo(nome: "passos") {
                    if passos.count < 12 { Op(texto: "+ passo", id: "passo-novo", altura: 34) { passos.append(Passo("", 10)) } }
                    if passos.isEmpty, t.title.lowercased().contains("roupa") { Op(texto: "usar passos da máquina", id: "passos-roupa", altura: 34) { passos = [Passo("Ligar a máquina", 5), Passo("Batendo", 50, espera: true), Passo("Estender", 10)]; gravarPassos() } }
                }
            }
        }
        .onAppear { let lido = loja.detalhe(t); d = lido; passos = lido.steps }
        .onDisappear(perform: gravarPassos)
    }

    private static func seguinte(_ m: Int) -> Int { [5, 10, 15, 25, 45, 50, 60, 90].first { $0 > m } ?? 5 }

    private func mudar(_ f: @escaping @Sendable (inout Detalhe) -> Void) {
        d.map { atual in var novo = atual; f(&novo); d = novo }
        loja.mudarDetalhe(t, f)
    }

    private func gravarPassos() {
        let limpos = passos.filter { !$0.title.trimmingCharacters(in: .whitespaces).isEmpty }
        guard let d, limpos != d.steps else { return }
        mudar { $0.steps = limpos; $0.step = 0; $0.waitUntil = nil }
    }
}

struct FolhaCaptura: View {
    @Environment(Loja.self) private var loja
    @Environment(\.tom) private var tom
    let inicial: String
    let compra: Bool
    @State private var texto = ""
    @State private var enviando = false
    @State private var selecao: TextSelection?
    @FocusState private var focado: Bool

    private var lida: LeituraDeCaptura? { compra ? nil : lerCaptura(texto, agoraMs: agoraMs(), offsetMin: offsetLocal(), dinheiro: loja.dinheiro, areas: loja.painel.areas) }

    var body: some View {
        let l = lida, gasto = if case .gasto = l { true } else { false }
        VStack(alignment: .leading, spacing: 0) {
            FTopo(texto: compra ? "pôr na lista de compras" : "anotar tarefa ou gasto")
            TextField("", text: $texto, selection: $selecao, prompt: Text(compra ? "leite, 2 kg de arroz" : "o que anotar?").foregroundStyle(tom.apoio), axis: .vertical)
                .font(Fonte.sans(28, .medium)).tracking(-1).foregroundStyle(tom.texto).lineLimit(1...4).focused($focado).submitLabel(.done).autocorrectionDisabled()
                .padding(.top, 18).accessibilityIdentifier("captura").accessibilityLabel(compra ? "Pôr na lista de compras" : "Anotar")
                .onChange(of: texto) { _, novo in if novo.contains("\n") { texto = novo.replacingOccurrences(of: "\n", with: ""); enviar() } }
            Group {
                if texto.trimmingCharacters(in: .whitespaces).isEmpty {
                    Mono(compra ? "separe os itens por vírgula" : "tente: dentista amanhã 9h #pessoal\nou: mercado 45,90", 11).lineSpacing(3)
                } else {
                    FluxoChips { ForEach(Array(etiquetas(l).enumerated()), id: \.offset) { i, e in etiqueta(e, i == 0 && gasto) } }.accessibilityIdentifier("captura-leitura")
                }
            }
            .frame(maxWidth: .infinity, minHeight: 36, alignment: .topLeading).padding(.top, 14)
            FPe { Pil(texto: compra ? "Pôr na lista" : gasto ? "Lançar" : "Anotar", icone: "plus", id: "captura-ok", ligada: !texto.trimmingCharacters(in: .whitespaces).isEmpty && !enviando, acao: enviar) }
        }
        .onAppear {
            texto = inicial
            focado = true
            if !inicial.isEmpty { Task { try? await Task.sleep(for: .milliseconds(350)); selecao = TextSelection(insertionPoint: texto.startIndex) } }
        }
    }

    private func etiqueta(_ t: String, _ on: Bool) -> some View {
        Mono(t, cor: on ? tom.fundo : tom.texto, peso: .medium).lineLimit(1).padding(.horizontal, 13).frame(height: 36).background(on ? tom.texto : .clear, in: Capsule()).overlay(Capsule().strokeBorder(on ? tom.texto : tom.borda, lineWidth: 1.5))
    }

    private func etiquetas(_ l: LeituraDeCaptura?) -> [String] {
        switch l {
        case .gasto(let g):
            return [g.kind == .saida ? "gasto" : "entrada", comReais(g.amountCents), g.categoryId.map { loja.dinheiro.nomeDaCategoria($0) } ?? "sem categoria", loja.dinheiro.nomeDaConta(conta(g)), rotuloDoDia(g.day, hoje: loja.diaAtual())]
        case .tarefa(let c, let area):
            var e: [String] = []
            if let iso = c.dueAt { e += quando(dueAt: iso, pinned: false).components(separatedBy: " · ") }
            if let area, let nome = loja.nomeDaArea(area) { e.append(nome) }
            if c.dueAt == nil, area == nil { e.append("sem data") }
            return e
        case nil:
            return [plural(lerItens(texto).count, "item", "itens")]
        }
    }

    private func conta(_ g: GastoFalado) -> String { g.accountId ?? loja.dinheiro.contaHabitual(g.categoryId) ?? "" }

    private func enviar() {
        let bruto = texto.trimmingCharacters(in: .whitespaces)
        guard !bruto.isEmpty, !enviando else { return }
        enviando = true
        let leitura = lida
        Task {
            if compra {
                let n = await loja.anotarCompras(bruto)
                if n > 0 { loja.avisar("✓", "na lista: \(plural(n, "item", "itens"))") }
            } else if case .gasto(let g) = leitura {
                loja.lancar(RascunhoLancamento(tipo: g.kind, conta: conta(g), categoria: g.categoryId, centavos: g.amountCents, descricao: g.description), dia: g.day)
            } else {
                var limpo = bruto, area: String?
                if case .tarefa(_, let a?) = leitura { area = a; limpo = bruto.replacing(#/(?:^|\s)#\S+/#, with: "").trimmingCharacters(in: .whitespaces) }
                guard let t = await loja.capturar(limpo, area: area) else { enviando = false; return }
                loja.avisar("✓", "anotado: \(curto(t.title))") { loja.agir { _ = try await loja.repo.excluir(t.id) } }
            }
            focado = false
            loja.folha = nil
        }
    }
}

struct FolhaBusca: View {
    @Environment(Loja.self) private var loja
    @Environment(\.tom) private var tom
    @State private var texto = ""
    @State private var achados = Achados()
    @FocusState private var focado: Bool

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            FTopo(texto: "buscar em tudo")
            TextField("", text: $texto, prompt: Text("tarefa, gasto, hábito").foregroundStyle(tom.apoio)).font(Fonte.sans(28, .medium)).tracking(-1).foregroundStyle(tom.texto)
                .focused($focado).submitLabel(.search).autocorrectionDisabled().padding(.top, 18).accessibilityIdentifier("busca").accessibilityLabel("Buscar")
            VStack(alignment: .leading, spacing: 0) {
                if texto.allSatisfy(\.isWhitespace) { Mono("procure em tudo o que você anotou", 11).padding(.top, 14) } else if achados.vazio { Vazio(texto: "nada com esse nome") }
                ForEach(achados.tarefas.prefix(6)) { t in linha("tarefa", t.title, t.feita ? "feita" : quando(t), "achado-tarefa") { loja.folha = .tarefa(t.id) } }
                ForEach(achados.lancamentos.prefix(6)) { l in linha("gasto", l.description, reais(l.sinal, sinal: true), "achado-gasto") { loja.folha = .gasto(l.id) } }
                ForEach(achados.habitos.prefix(4)) { h in linha("hábito", h.title, "", "achado-habito") { loja.folha = .habito(h.id) } }
                ForEach(achados.compras.prefix(4)) { i in linha("compra", i.title, i.quantity, "achado-compra") { loja.folha = nil; loja.vista = .compras; loja.aba = .tarefas } }
            }
            .frame(maxWidth: .infinity, minHeight: 280, alignment: .topLeading).padding(.top, 12)
        }
        .onAppear { focado = true }
        .onChange(of: texto) { _, novo in achados = loja.buscar(novo) }
    }

    private func linha(_ tipo: String, _ titulo: String, _ nota: String, _ id: String, _ acao: @escaping () -> Void) -> some View {
        Button { focado = false; acao() } label: {
            HStack(spacing: 14) {
                Mono(tipo, 11).frame(width: 54, alignment: .leading)
                Text(titulo).font(Fonte.sans(15)).foregroundStyle(tom.texto).lineLimit(1).frame(maxWidth: .infinity, alignment: .leading)
                Mono(nota, 11).lineLimit(1)
            }
            .frame(minHeight: 48).contentShape(Rectangle()).overlay(alignment: .bottom) { Regua() }
        }
        .buttonStyle(.plain).accessibilityIdentifier(id)
    }
}

struct FolhaMeta: View {
    @Environment(Loja.self) private var loja

    var body: some View {
        let meta = loja.painel.agua.metaMl, opcoes = [1500.0, 2000, 2500, 3000]
        VStack(alignment: .leading, spacing: 0) {
            FTopo(texto: "meta de água")
            FNumero(texto: litros(meta), id: "agua-meta-valor")
            Mono("litros por dia · \(plural(Int((meta / 250).rounded()), "copo", "copos"))")
            FluxoChips {
                ForEach(opcoes, id: \.self) { m in Op(texto: litros(m), ligado: meta == m, id: "meta-\(Int(m))", rotulo: "Meta de \(litros(m)) litros") { loja.definirMetaAgua(m) } }
                Op(texto: "−250", rotulo: "Menos 250 ml na meta") { loja.definirMetaAgua(max(250, meta - 250)) }
                Op(texto: "+250", rotulo: "Mais 250 ml na meta") { loja.definirMetaAgua(min(10000, meta + 250)) }
            }
            .padding(.top, 18).padding(.bottom, 10)
        }
    }
}

struct FolhaHabito: View {
    @Environment(Loja.self) private var loja
    @Environment(\.tom) private var tom
    let h: Habito?
    @State private var titulo = ""
    @State private var notas = ""
    @State private var frequencia = Frequencia.diaria
    @State private var intervalo = 2
    @State private var area: String?
    @State private var pronto = false

    private var semanal: [Int]? { if case .semanal(let d) = frequencia { d } else { nil } }
    private var porIntervalo: Bool { if case .intervalo = frequencia { true } else { false } }

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            FTopo(texto: h == nil ? "novo hábito" : "hábito")
            FEscrita(texto: $titulo, dica: "beber chá, correr", id: "habito-titulo")
            TextField("", text: $notas, prompt: Text("escreva uma nota").foregroundStyle(tom.apoio), axis: .vertical).font(Fonte.sans(15)).foregroundStyle(tom.texto).padding(.top, 10).padding(.bottom, 14).accessibilityIdentifier("habito-notas")
            Regua()
            FCampo(nome: "quando") {
                Op(texto: "todo dia", ligado: frequencia == .diaria, id: "habito-freq-todo dia", altura: 34) { frequencia = .diaria }
                Op(texto: "dias certos", ligado: semanal != nil, id: "habito-freq-semana", altura: 34) { if semanal == nil { frequencia = .semanal([1, 3, 5]) } }
                Op(texto: "a cada x dias", ligado: porIntervalo, id: "habito-freq-intervalo", altura: 34) { frequencia = .intervalo(intervalo) }
            }
            if let dias = semanal {
                FCampo(nome: "dias") { ForEach([1, 2, 3, 4, 5, 6, 0], id: \.self) { d in Op(texto: diasSemanaCurto[d], ligado: dias.contains(d), id: "habito-dia-\(d)", altura: 34) { alternar(d, dias) } } }
            }
            if porIntervalo {
                FCampo(nome: "a cada") {
                    Op(texto: "−", rotulo: "Diminuir intervalo", altura: 34) { intervalo = max(2, intervalo - 1); frequencia = .intervalo(intervalo) }
                    Op(texto: "\(intervalo) dias", ligado: true, id: "habito-intervalo", altura: 34) {}
                    Op(texto: "+", rotulo: "Aumentar intervalo", altura: 34) { intervalo = min(999, intervalo + 1); frequencia = .intervalo(intervalo) }
                }
            }
            FCampo(nome: "onde") {
                ForEach(loja.painel.areas) { a in Op(texto: a.name, ligado: area == a.id, id: "habito-area-\(a.name)", altura: 34) { area = a.id } }
                Op(texto: "sem área", ligado: area == nil, id: "habito-area-nenhuma", altura: 34) { area = nil }
            }
            if let h {
                Mono("últimas 10 semanas", 11).padding(.top, 16).padding(.bottom, 10)
                Mapa(dias: Set(loja.historico(h, dias: 70)), hoje: loja.diaAtual())
            }
            FPe {
                Botao(texto: h == nil ? "Criar hábito" : "Salvar", cheio: true, id: "habito-salvar", ligado: !titulo.trimmingCharacters(in: .whitespaces).isEmpty, acao: salvar)
                if let h {
                    Botao(texto: h.archived ? "Reabrir" : "Arquivar", id: "habito-arquivar") { loja.arquivarHabito(h); loja.folha = nil }
                    Redondo(icone: "trash", perigo: true, rotulo: "Excluir", id: "habito-excluir") { loja.excluirHabito(h) }
                }
            }
        }
        .animation(.smooth(duration: 0.3), value: frequencia)
        .onAppear {
            guard !pronto else { return }
            pronto = true
            guard let h else { return }
            titulo = h.title
            notas = h.notes
            area = h.areaId
            frequencia = Frequencia(h.frequency) ?? .diaria
            if case .intervalo(let n) = frequencia { intervalo = n }
        }
    }

    private func alternar(_ d: Int, _ dias: [Int]) {
        let novo = dias.contains(d) ? dias.filter { $0 != d } : dias + [d]
        frequencia = novo.isEmpty ? .diaria : .semanal(novo)
    }

    private func salvar() {
        if let h {
            loja.salvarHabito(h, titulo: titulo, notas: notas, frequencia: frequencia, areaId: area)
            loja.folha = nil
            return
        }
        let (t, n, f, a) = (titulo, notas, frequencia, area)
        Task {
            guard await loja.criarHabito(t, notas: n, frequencia: f, areaId: a) else { return }
            loja.folha = nil
            loja.avisar("✓", "hábito criado")
        }
    }
}

private struct Mapa: View {
    @Environment(\.tom) private var tom
    let dias: Set<String>
    let hoje: String

    var body: some View {
        let lista = (0..<70).reversed().compactMap { DiaLocal.somar(hoje, -$0) }
        HStack(spacing: 3) {
            ForEach(0..<10, id: \.self) { s in
                VStack(spacing: 3) {
                    ForEach(0..<7, id: \.self) { d in
                        let dia = lista.count > s * 7 + d ? lista[s * 7 + d] : ""
                        RoundedRectangle(cornerRadius: 1).fill(dias.contains(dia) ? tom.texto : tom.apagado).strokeBorder(dia == hoje ? tom.alerta : .clear, lineWidth: 1.5).frame(height: 8)
                    }
                }
            }
        }
        .accessibilityElement(children: .ignore).accessibilityLabel("\(dias.count) dias marcados nas últimas 10 semanas")
    }
}

struct FolhaSemana: View {
    @Environment(Loja.self) private var loja
    @Environment(\.tom) private var tom
    let r: ResumoDaSemana

    var body: some View {
        let hoje = loja.diaAtual()
        VStack(alignment: .leading, spacing: 0) {
            FTopo(texto: "sua semana")
            Mono("\(rotuloDoDia(r.de, hoje: hoje)) a \(rotuloDoDia(r.ate, hoje: hoje)) · contra os mesmos dias da semana passada").lineSpacing(3).padding(.top, 16)
            linha("tarefas feitas", "\(r.tarefas.atual)", r.tarefas, "tarefas") { "\($0)" }
            linha("hábitos cumpridos", "\(r.habitos.atual)", r.habitos, "habitos") { "\($0)" }
            linha("água por dia", "\(litros(Double(r.agua.atual))) l", r.agua, "agua") { "\(litros(Double($0))) l" }
            linha("gastos", inteiros(r.gastos.atual), r.gastos, "gastos", rotulo: "R$ \(reais(r.gastos.atual))") { inteiros($0) }
            if r.maiorCategoria != nil { Mono("mais em \(loja.dinheiro.nomeDaCategoria(r.maiorCategoria)) · \(comReais(r.maiorCents))").padding(.top, 12) }
            FPe { Botao(texto: "Fechar", cheio: true, id: "semana-fechar") { loja.folha = nil } }
        }
    }

    private func linha(_ nome: String, _ valor: String, _ par: Par, _ id: String, rotulo: String? = nil, _ fmt: (Int) -> String) -> some View {
        let d = par.diferenca
        return HStack {
            VStack(alignment: .leading, spacing: 0) {
                Mono(nome)
                Text(justo: valor, -3).font(Fonte.sans(52, .ultraLight)).monospacedDigit().foregroundStyle(tom.texto).lineLimit(1).minimumScaleFactor(0.6).accessibilityLabel(rotulo ?? valor).accessibilityIdentifier("semana-\(id)")
            }
            Spacer(minLength: 8)
            Mono(d == 0 ? "igual" : "\(fmt(abs(d))) a \(d > 0 ? "mais" : "menos")")
        }
        .frame(minHeight: 92).overlay(alignment: .bottom) { Regua() }
    }
}

struct FolhaAjustes: View {
    @Environment(Loja.self) private var loja

    var body: some View {
        @Bindable var l = loja
        VStack(alignment: .leading, spacing: 0) {
            FTopo(texto: "ajustes")
            Mono("aparência").padding(.top, 22)
            HStack(spacing: 7) {
                ForEach(Aparencia.allCases, id: \.self) { a in Op(texto: a.nome, ligado: loja.aparencia == a, id: "aparencia-\(a.rawValue)") { loja.aparencia = a } }
            }
            .padding(.top, 10)
            Mono("lembretes").padding(.top, 26)
            chave("Plano do dia", "7h45, 11h30, 17h15 e 21h30, no máximo", $l.avisosPlano, "lembrete-plano")
            chave("No horário", "Avisa na hora de cada tarefa com hora", $l.noHorario, "lembrete-horario")
            chave("Resumo das 9h", l.avisosPlano ? "Só com o plano do dia desligado" : "O que vence hoje, numa notificação", $l.resumoDiario, "lembrete-resumo")
            chave("Contas e metas", "Na véspera da conta e com 80% da meta", $l.avisosDinheiro, "lembrete-dinheiro")
            if loja.agenda.podePedir {
                FLinha(titulo: "Ler a agenda", nota: "Para achar tempo livre. Nada sai do iPhone") { EmptyView() } depois: { Op(texto: "permitir", id: "plano-agenda") { loja.pedirAgenda() } }
            } else if loja.agenda.negada {
                FLinha(titulo: "Sem acesso à agenda", nota: "Libere em Ajustes, Privacidade, Calendários") { EmptyView() } depois: { EmptyView() }
            }
            Mono("conta").padding(.top, 26)
            TimelineView(.periodic(from: .now, by: 5)) { ctx in
                FLinha(titulo: estado, nota: "") { EmptyView() } depois: { Op(texto: loja.sync == .offline ? "tentar" : "agora", id: "sincronizar", rotulo: "Sincronizar") { loja.sincronizarAgora() } }
                    .overlay(alignment: .bottomLeading) {
                        HStack(spacing: 0) {
                            Mono("\(ha(ctx.date))", 11)
                            Mono(loja.painel.pendentes == 0 ? "nada na fila" : "\(loja.painel.pendentes) para enviar", 11).accessibilityIdentifier("fila")
                        }
                        .padding(.bottom, 6)
                    }
                    .frame(minHeight: 68)
            }
            FLinha(titulo: loja.conexao?.url.host() ?? "sem servidor", nota: "Token •••• \(loja.conexao?.token.suffix(4) ?? "") guardado neste iPhone") { EmptyView() } depois: { EmptyView() }
            if let fim = Notificacoes.validadeDoApp {
                FLinha(titulo: "Este app vale até \(Date(timeIntervalSince1970: Double(fim) / 1000).formatted(.dateTime.day().month(.wide).locale(Locale(identifier: "pt_BR"))))", nota: "Avisa 2 dias antes. Reinstale pelo Mac") { EmptyView() } depois: { EmptyView() }
            }
            FPe { Botao(texto: "Sair deste iPhone", perigo: true, id: "sair") { loja.sair() } }
        }
    }

    private func chave(_ nome: String, _ nota: String, _ valor: Binding<Bool>, _ id: String) -> some View {
        Toggle(isOn: valor) { VStack(alignment: .leading, spacing: 2) { Text(nome).font(Fonte.sans(15, .medium)).foregroundStyle(Cor.papelClaro); Text(nota).font(Fonte.sans(13)).foregroundStyle(Tom.escuro.apoio) }.frame(maxWidth: .infinity, alignment: .leading).multilineTextAlignment(.leading) }
            .toggleStyle(Chave()).padding(.vertical, 6).overlay(alignment: .bottom) { Regua() }.accessibilityIdentifier(id)
    }

    private var estado: String {
        switch loja.sync {
        case .ok: "Sincronizado"
        case .sincronizando: "Sincronizando"
        case .offline: "Sem rede"
        case .recusado: "Token recusado"
        case .erro(let e): "O sync falhou: \(e)"
        case .nunca: "Ainda não sincronizou"
        }
    }

    private func ha(_ agora: Date) -> String {
        guard case .ok(let q) = loja.sync else { return "" }
        let s = Int(agora.timeIntervalSince(q))
        return "\(s < 60 ? "agora há pouco" : s < 3600 ? "há \(s / 60) min" : "há \(s / 3600) h") · "
    }
}
