import AnotaKit
import SwiftUI

struct LinhaTarefa: View {
    @Environment(Loja.self) private var loja
    let t: Tarefa
    let nota: String
    var alerta = false

    var body: some View {
        Linha(titulo: t.title, feita: t.feita, marca: "\(t.feita ? "Reabrir" : "Concluir") \(t.title)") { loja.alternar(t) } abrir: { loja.folha = .tarefa(t.id) } direita: {
            Mono(nota, 11, cor: alerta ? Cor.sinalTexto : Cor.apoio)
        }
        .modifier(PuxarLados(esquerda: t.feita ? "reabrir" : "concluir", direita: diasAte(t) == 1 ? "hoje" : "amanhã") { loja.alternar(t) } aoEsquerda: { puxar() })
        .accessibilityElement(children: .contain).accessibilityIdentifier("tarefa")
        .accessibilityAction(named: "Adiar para amanhã") { loja.adiar(t) }
        .transition(.opacity)
    }

    private func puxar() {
        if t.feita { loja.alternar(t) } else if diasAte(t) == 1 { loja.agendarDia(t, 0) } else { loja.adiar(t) }
    }
}

struct LinhaGasto: View {
    @Environment(Loja.self) private var loja
    let l: Lancamento

    var body: some View {
        Button { loja.folha = .gasto(l.id) } label: {
            HStack(spacing: 10) {
                Text(l.description).font(Fonte.sans(15)).foregroundStyle(Cor.tinta).lineLimit(1).frame(maxWidth: .infinity, alignment: .leading)
                Mono(l.reimbursableBy.map { l.reimbursedOn == nil ? "\($0) deve" : "\($0) devolveu" } ?? (l.categoryId == nil ? "" : loja.dinheiro.nomeDaCategoria(l.categoryId)), 11).lineLimit(1)
                Text(reais(l.sinal, sinal: true)).font(Fonte.mono(13, .medium)).foregroundStyle(l.sinal > 0 ? Cor.azulTexto : Cor.tinta).fixedSize()
            }
            .frame(minHeight: 48).contentShape(Rectangle())
            .overlay(alignment: .bottom) { Rectangle().fill(Cor.linha).frame(height: 1) }
        }
        .buttonStyle(.plain).accessibilityIdentifier("lancamento-\(l.description)")
    }
}

struct InicioTela: View {
    @Environment(Loja.self) private var loja
    let painel: Painel
    @State private var dna = PecaDna()
    @State private var sel = 0

    var body: some View {
        TimelineView(.everyMinute) { _ in
            let agora = loja.agoraMinuto, p = loja.proxima, c = loja.cronometro
            Tela { rolou in
                TopoSimples(nome: carimbo, mini: c.map { "agora · \($0.titulo)" } ?? p.map { "\(minutoDe($0).map(horaCheia) ?? "agora") · \($0.title)" } ?? "tudo feito", rolou: rolou) {
                    Icone(nome: "slider.horizontal.3", rotulo: "Ajustes", id: "abrir-ajustes") { loja.folha = .ajustes }
                }
            } corpo: {
                if let c { andamento(c) } else { cabeca(p, agora) }
                dia(agora)
                semana.padding(.top, 24)
                Frase(frase).padding(.top, 30)
                if sel == 0 {
                    HStack(spacing: 18) {
                        ElosCab(texto: "seu dia", id: "abrir-plano") { loja.folha = .plano }
                        ElosCab(texto: "fechar o dia", id: "abrir-fechar") { loja.folha = .fechar }
                        ElosCab(texto: "sua semana", id: "abrir-semana") { loja.folha = .semana }
                    }
                    .padding(.top, 14).padding(.bottom, 8)
                }
                ForEach(tarefas) { t in LinhaTarefa(t: t, nota: nota(t), alerta: t.atrasada) }
                if sel == 0 { hoje }
            }
            .id(c?.id ?? "")
        }
    }

    private var carimbo: String {
        let l = partesLocais(agoraMs(), offsetLocal())
        return "\(diasSemanaLongo[l.diaSemana]) \(String(format: "%02d.%02d", l.dia, l.mes)) · \(String(format: "%02d:%02d", l.hora, l.minuto))"
    }

    private var habitos: [HabitoDoDia] { painel.habitos.filter { $0.cabe || $0.feito } }

    @ViewBuilder private func cabeca(_ p: Tarefa?, _ agora: Int) -> some View {
        let hora = p.flatMap(minutoDe), falta = hora.map { $0 - agora }, ehHoje = p.flatMap(diasAte) == 0
        Numero(texto: p == nil ? "0" : hora.map(horaCheia) ?? duracao(loja.quadro.leva(p!)).replacingOccurrences(of: " min", with: ""), pede: 76) {
            Mono(p == nil ? "coisas\nabertas" : hora == nil ? "minutos\nsem hora" : ehHoje && falta! >= 0 ? "próxima\nem \(duracao(falta!))" : "era\npra ser")
        }
        if let p {
            Button { loja.folha = .tarefa(p.id) } label: {
                Text(p.title).font(Fonte.sans(24, .medium)).tracking(-0.7).foregroundStyle(Cor.tinta).multilineTextAlignment(.leading).frame(maxWidth: .infinity, alignment: .leading)
            }
            .buttonStyle(.plain).padding(.top, 20).contentTransition(.opacity).accessibilityIdentifier("proxima-titulo")
        } else {
            Vazio(texto: "tudo feito por hoje")
        }
    }

    private func andamento(_ c: Cronometro) -> some View {
        TimelineView(.periodic(from: .now, by: 1)) { ctx in
            let resta = c.resta(ctx.date), d = loja.plano[c.id]?.detalhe, partes = d.map { $0.kind == .sessao || !$0.steps.isEmpty || !$0.nextStep.isEmpty } ?? false
            VStack(alignment: .leading, spacing: 0) {
                Numero(texto: minutosESegundos(resta), cor: Cor.sinal, pede: 90, id: "crono-tempo") {
                    Mono(resta == 0 ? "o tempo\nacabou" : c.pausadoCom != nil ? "em pausa" : "só isto\naté acabar")
                }
                Text(c.titulo).font(Fonte.sans(24, .medium)).tracking(-0.7).foregroundStyle(Cor.tinta).padding(.top, 20)
                if !c.passo.isEmpty { Text(c.passo).font(Fonte.sans(15)).foregroundStyle(Cor.apoio).padding(.top, 4).accessibilityIdentifier("crono-passo") }
                Tracinhos(fracao: 1 - Double(resta) / Double(max(1, c.total)), n: 28, cor: Cor.sinal).padding(.top, 16)
                HStack(spacing: 18) {
                    if partes { ElosCab(texto: "concluir tudo", id: "crono-tudo") { loja.terminar(tudo: true) } }
                    ElosCab(texto: "parar", id: "crono-parar") { loja.mudarCronometro(nil) }
                }
                .padding(.top, 16)
            }
        }
    }

    private func dia(_ agora: Int) -> some View {
        let f: (Int) -> Double = { max(0, min(1, Double($0 - 360) / 960)) }
        let base = (sel == 0 ? painel.hoje.abertas : daSemana(sel).filter { !$0.feita }).filter { minutoDe($0) != nil }.prefix(7)
        let itens = PecaDna.montar(base.map { t in
            let m = minutoDe(t)!
            return PecaDna.Item(f: f(m), fim: f(m + max(40, loja.quadro.leva(t))), rotulo: Rotulo(id: t.id, mono: horaCheia(m), texto: t.title))
        }, agora: sel == 0 ? f(agora) : nil)
        return PecaVista(peca: dna, rotulos: itens.map(\.rotulo), altura: 300, descricao: "Seu dia das 6h às 22h. Toque para anotar numa hora.")
            .padding(.top, 18)
            .onChange(of: itens, initial: true) { dna.por(itens, agora: sel == 0 ? f(agora) : sel < 0 ? 1 : nil) }
            .onChange(of: loja.giros) { dna.pulsar() }
            .onAppear {
                dna.aoTocarRotulo = { loja.folha = .tarefa($0) }
                dna.aoTocarHora = { loja.folha = .captura(" \(horaCheia($0))", compra: false) }
            }
    }

    private func dataDe(_ o: Int) -> String { DiaLocal.somar(loja.diaAtual(), o) ?? "" }
    private func daSemana(_ o: Int) -> [Tarefa] { o == 0 ? painel.hoje.abertas + painel.hoje.feitas : loja.quadro.semana[dataDe(o)] ?? [] }
    private var tarefas: [Tarefa] { daSemana(sel) }

    private var semana: some View {
        let l = partesLocais(agoraMs(), offsetLocal()), seg = -((l.diaSemana + 6) % 7)
        return HStack(spacing: 0) {
            ForEach(0..<7, id: \.self) { i in
                let o = seg + i, on = o == sel, data = dataDe(o), ts = daSemana(o).prefix(7)
                let gasto = o > 0 ? 0 : loja.dinheiro.lancamentos.reduce(0) { $0 + ($1.day == data && $1.kind == .saida && $1.reimbursableBy == nil ? $1.amountCents : 0) }
                Button { withAnimation(.smooth(duration: 0.35)) { sel = o } } label: {
                    VStack(spacing: 5) {
                        Mono(diasSemanaCurto[(i + 1) % 7], 11, cor: o == 0 ? (on ? Tom.escuro.alerta : Cor.sinalTexto) : on ? Tom.escuro.apoio : Cor.apoio)
                        Text("\(DiaLocal.partes(data)?.dia ?? 0)").font(Fonte.sans(22)).tracking(-0.7).foregroundStyle(on ? Cor.papelClaro : Cor.tinta)
                        VStack(spacing: 3) {
                            ForEach(ts) { t in
                                RoundedRectangle(cornerRadius: 1).fill(t.feita ? (on ? .hex(0x6B6A65) : Cor.apagado) : t.atrasada ? Cor.sinal : on ? Cor.papelClaro : Cor.tinta).frame(width: 17, height: 4)
                            }
                        }
                        Spacer(minLength: 0)
                        if gasto > 0 { Mono("−\(inteiros(gasto))", 11, cor: on ? Tom.escuro.apoio : Cor.apoio).lineLimit(1).minimumScaleFactor(0.8) }
                    }
                    .padding(.vertical, 10).frame(maxWidth: .infinity, minHeight: 116)
                    .background(on ? Cor.flutua : .clear, in: RoundedRectangle(cornerRadius: 22)).contentShape(Rectangle())
                }
                .buttonStyle(.plain).accessibilityLabel("\(nomeDoDia(o)), \(plural(ts.count, "tarefa", "tarefas"))").accessibilityAddTraits(on ? .isSelected : []).accessibilityIdentifier("dia-\(o)")
            }
        }
        .padding(.horizontal, -6)
    }

    private var frase: String {
        if sel != 0 { return "\(nomeDoDia(sel)), \(tarefas.isEmpty ? "nada marcado" : tarefas.count == 1 ? "uma coisa" : "\(tarefas.count) coisas")" }
        let n = painel.hoje.abertas.count + habitos.filter { !$0.feito }.count
        return n == 0 ? "tudo feito por hoje" : n == 1 ? "hoje falta uma coisa" : "hoje faltam \(n) coisas"
    }

    private func nota(_ t: Tarefa) -> String {
        if t.atrasada { return "atrasada · \(nomeDoDia(diasAte(t)))" }
        return [minutoDe(t).map(horaCheia), loja.lugar(t)].compactMap { $0 }.joined(separator: " · ")
    }

    @ViewBuilder private var hoje: some View {
        let hs = habitos, feitosH = hs.filter(\.feito).count, h = painel.hoje, agua = painel.agua
        let dia = loja.diaAtual(), d = loja.dinheiro, m = d.mes(dia.mes), serie = d.futuro(hoje: dia, saldo: m.saldoTotalCents), livre = livreAte(serie)
        ForEach(hs) { x in
            Linha(titulo: x.habito.title, feita: x.feito, marca: "\(x.feito ? "Desmarcar" : "Marcar") \(x.habito.title)", idMarca: "habito-caixa") { loja.alternarHabito(x.habito, feito: x.feito) } abrir: { loja.folha = .habito(x.id) } direita: {
                Mono("hábito · \(plural(x.serie, "dia", "dias"))", 11)
            }
            .overlay(alignment: .bottom) { Rectangle().fill(Cor.linha).frame(height: 1) }
        }
        Cab(titulo: "até agora") { Mono("\(h.feitas.count + feitosH) de \(h.total + hs.count)", 13, cor: Cor.tinta, peso: .medium).accessibilityIdentifier("andamento") }
        elo("tarefas", h.total == 0 ? 0 : Double(h.feitas.count) / Double(h.total), "\(h.feitas.count) de \(h.total)") { loja.vista = .abertas; loja.aba = .tarefas }
        elo("água", agua.fracao, "\(litros(agua.totalMl)) l", Cor.azul) { loja.aba = .corpo }
        elo("hábitos", hs.isEmpty ? 0 : Double(feitosH) / Double(hs.count), "\(feitosH) de \(hs.count)") { loja.aba = .corpo }
        if !d.contas.isEmpty {
            elo("livre", Double(livre.cents) / Double(max(1, m.saldoTotalCents)), comReais(livre.cents), livre.cents < 0 ? Cor.sinal : Cor.azul) { loja.secao = .previsao; loja.aba = .dinheiro }
        }
        let soltas = loja.quadro.todas.filter(\.semArea).count
        elo("sem área", Double(soltas) / 10, plural(soltas, "tarefa", "tarefas"), id: "inicio-sem-area") { loja.vista = .abertas; loja.area = semAreaId; loja.aba = .tarefas }
        let perto = m.metas.filter { ($0.limiteCents ?? 0) > 0 && Double($0.gastoCents) / Double($0.limiteCents!) >= 0.9 }
        if !perto.isEmpty {
            Cab("de olho")
            ForEach(perto) { g in
                Button { loja.secao = .gastos; loja.aba = .dinheiro } label: {
                    HStack {
                        Text(g.categoria?.name.lowercased() ?? "").font(Fonte.sans(13)).foregroundStyle(Cor.tinta)
                        Spacer()
                        Text("\(g.gastoCents * 100 / g.limiteCents!)% da meta").font(Fonte.mono(13, .medium)).foregroundStyle(Cor.sinalTexto)
                    }
                    .frame(minHeight: 44).contentShape(Rectangle()).overlay(alignment: .bottom) { Rectangle().fill(Cor.linha).frame(height: 1) }
                }
                .buttonStyle(.plain)
            }
        }
        let hojeDinheiro = d.lancamentos.filter { $0.day == dia }
        if !hojeDinheiro.isEmpty {
            Cab("gastou e recebeu")
            ForEach(hojeDinheiro) { LinhaGasto(l: $0) }
        }
    }

    private func elo(_ nome: String, _ f: Double, _ valor: String, _ cor: Color = Cor.tinta, id: String = "", _ ir: @escaping () -> Void) -> some View {
        Button(action: ir) { Barrinha(nome: nome, fracao: f, valor: valor, cor: cor) }.buttonStyle(.plain).accessibilityIdentifier(id)
    }
}
