import AnotaKit
import SwiftUI

struct CorpoTela: View {
    @Environment(Loja.self) private var loja
    @Environment(\.paleta) private var p
    let painel: Painel

    var body: some View {
        let todos = painel.habitos
        let deHoje = todos.filter(\.cabe), fora = todos.filter { !$0.cabe }
        let feitas = deHoje.filter(\.feito).count
        let resumo = "\(todos.count) hábito\(todos.count == 1 ? "" : "s") · \(fora.count) fora do dia"
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                Topo(kicker: "corpo · \(diasSemanaLongo[Calendar.current.component(.weekday, from: .now) - 1])", titulo: "Corpo") {
                    Bolha(icone: "chart.bar", rotulo: "Água em detalhe", id: "agua-detalhe") { loja.aguaAberta = true }
                }
                AguaFaixa().padding(.horizontal, 16).padding(.top, 14)
                Semana(semana: painel.aguaSemana, agua: painel.agua).padding(.horizontal, 16).padding(.top, 12)

                HStack(alignment: .lastTextBaseline) {
                    Text("Hábitos").font(Fonte.sans(19, .medium)).tracking(-0.4).foregroundStyle(p.texto)
                    Spacer()
                    HStack(spacing: 4) {
                        Text("\(feitas)/\(deHoje.count)").accessibilityIdentifier("habitos-andamento")
                        Text("hoje")
                    }
                    .font(Fonte.mono(10.5)).textCase(.uppercase).foregroundStyle(p.apagado)
                }
                .padding(.horizontal, 22).padding(.top, 18)
                Text(resumo).rotulo(p, tamanho: 10)
                    .padding(.horizontal, 22).padding(.top, 2).padding(.bottom, 6)
                    .accessibilityElement(children: .ignore).accessibilityLabel(resumo).accessibilityIdentifier("habitos-sobrelinha")

                VStack(spacing: 0) {
                    if todos.isEmpty { Vazio(texto: "nenhum hábito. toque no + para criar.") }
                    if deHoje.isEmpty && !todos.isEmpty { Vazio(texto: "nada para hoje.") }
                    ForEach(deHoje) { h in LinhaHabito(linha: h) }
                    if !fora.isEmpty {
                        CabecaGrupo(titulo: "fora do dia", n: fora.count)
                        ForEach(fora) { h in LinhaHabito(linha: h, fora: true) }
                    }
                }
                .padding(.horizontal, 12)
                .animation(.smooth, value: todos)
            }
            .padding(.bottom, 130)
        }
        .scrollIndicators(.hidden)
    }
}

private struct Semana: View {
    @Environment(\.paleta) private var p
    let semana: [AguaDia]
    let agua: AguaDoDia

    var body: some View {
        let meta = max(agua.metaMl, 1)
        HStack(spacing: 4) {
            ForEach(Array(semana.enumerated()), id: \.element.dia) { i, d in
                let hoje = i == semana.count - 1
                let partes = DiaLocal.partes(d.dia)
                let ds = DiaLocal.numero(d.dia).map { ($0 + 4) % 7 } ?? 0
                VStack(spacing: 5) {
                    Text(diasSemanaCurto[ds]).font(Fonte.mono(10)).textCase(.uppercase).foregroundStyle(hoje ? Color.hex(0x9A9891) : p.apagado)
                    Text("\(partes?.dia ?? 0)").font(Fonte.sans(16, .medium)).foregroundStyle(hoje ? p.fundo : p.texto)
                    Anel(fracao: (hoje ? agua.totalMl : d.ml) / meta, cor: p.acento).frame(width: 18, height: 18)
                        .foregroundStyle(hoje ? p.fundo : p.texto)
                }
                .frame(maxWidth: .infinity)
                .padding(.vertical, 8)
                .background(hoje ? p.texto : .clear, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("água nos últimos sete dias")
    }
}

struct LinhaHabito: View {
    @Environment(Loja.self) private var loja
    @Environment(\.paleta) private var p
    let linha: HabitoDoDia
    var fora = false

    private var h: Habito { linha.habito }

    var body: some View {
        HStack(spacing: 10) {
            Button { if !fora { loja.alternarHabito(linha) } } label: {
                ZStack {
                    RoundedRectangle(cornerRadius: 9, style: .continuous).fill(linha.feito ? p.acento : .clear).frame(width: 30, height: 30)
                        .overlay(RoundedRectangle(cornerRadius: 9, style: .continuous).strokeBorder(linha.feito ? p.acento : p.texto, lineWidth: 1.5))
                    Image(systemName: "checkmark").font(.system(size: 13, weight: .bold)).foregroundStyle(.white)
                        .scaleEffect(linha.feito ? 1 : 0.2).opacity(linha.feito ? 1 : 0)
                }
                .rotationEffect(.degrees(linha.feito ? -6 : 0))
                .frame(width: 40, height: 44)
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .disabled(fora)
            .animation(.spring(duration: 0.45, bounce: 0.5), value: linha.feito)
            .sensoryFeedback(.success, trigger: linha.feito) { _, novo in novo }
            .accessibilityLabel("\(linha.feito ? "Desmarcar" : "Marcar") \(h.title)")
            .accessibilityIdentifier("habito-caixa")

            VStack(alignment: .leading, spacing: 1) {
                Text(h.title).font(Fonte.sans(15)).foregroundStyle(linha.feito ? p.apagado : p.texto).lineLimit(1)
                Text(([Frequencia(h.frequency)?.rotulo ?? h.frequency] + [loja.nomeDaArea(h.areaId)?.lowercased()].compactMap { $0 }).joined(separator: " · "))
                    .font(Fonte.mono(10.5)).textCase(.uppercase).foregroundStyle(p.apagado).lineLimit(1)
            }
            .frame(maxWidth: .infinity, alignment: .leading)

            Text(String(format: "%02d", linha.serie)).font(Fonte.ponto(18)).foregroundStyle(linha.feito ? p.acento : p.apagado)
                .contentTransition(.numericText(value: Double(linha.serie)))
                .accessibilityLabel("série de \(linha.serie)")
        }
        .padding(.horizontal, 10).padding(.vertical, 3)
        .opacity(fora ? 0.45 : 1)
        .contentShape(Rectangle())
        .onTapGesture { loja.focoHabito = h.id }
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("habito")
        .accessibilityValue(fora ? "fora do dia" : linha.feito ? "feito" : "aberto")
    }
}

struct FichaHabito: View {
    @Environment(Loja.self) private var loja
    @Environment(\.paleta) private var p
    @Environment(\.dismiss) private var fechar

    @Observable
    final class Rascunho {
        var titulo = ""
        var notas = ""
        var frequencia: Frequencia = .diaria
        var intervalo = 2
        var areaId: String?

        init(_ h: Habito) {
            titulo = h.title
            notas = h.notes
            frequencia = Frequencia(h.frequency) ?? .diaria
            if case let .intervalo(n) = frequencia { intervalo = max(2, n) }
            areaId = h.areaId
        }

        func alternarDia(_ d: Int) {
            guard case let .semanal(dias) = frequencia else { frequencia = .semanal([d]); return }
            let novo = dias.contains(d) ? dias.filter { $0 != d } : dias + [d]
            frequencia = novo.isEmpty ? .diaria : .semanal(novo)
        }

        var final: Frequencia {
            if case .intervalo = frequencia { return .intervalo(max(2, intervalo)) }
            return frequencia
        }
    }

    private enum Tipo: Hashable { case diaria, semanal, intervalo }

    let h: Habito
    @State private var rascunho: Rascunho

    init(h: Habito) {
        self.h = h
        _rascunho = State(initialValue: Rascunho(h))
    }

    private var tipo: Tipo {
        switch rascunho.frequencia {
        case .semanal: .semanal
        case .intervalo: .intervalo
        default: .diaria
        }
    }

    private var semanal: [Int] { if case let .semanal(dias) = rascunho.frequencia { return dias }; return [] }

    var body: some View {
        let linha = loja.painel.habitos.first { $0.id == h.id }
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                VStack(alignment: .leading, spacing: 10) {
                    Text(String(format: "%02d", linha?.serie ?? 0)).font(Fonte.ponto(120)).foregroundStyle(p.acento)
                        .shadow(color: p.acento.opacity(0.45), radius: 18)
                        .contentTransition(.numericText(value: Double(linha?.serie ?? 0)))
                        .accessibilityIdentifier("habito-serie")
                    Text("dias seguidos").rotulo(p, cor: Color.hex(0xBDBCB6), tamanho: 11)
                }
                .padding(.horizontal, 24)
                .padding(.top, 34)
                .padding(.bottom, 26)

                VStack(alignment: .leading, spacing: 0) {
                    HStack {
                        Text("\(rascunho.final.rotulo) · \(loja.nomeDaArea(rascunho.areaId)?.lowercased() ?? "sem área")").rotulo(p, cor: p.acento, tamanho: 10.5)
                        Spacer()
                        Text("hábito").rotulo(p, tamanho: 10.5)
                    }
                    .padding(.top, 22)

                    TextField("título", text: Binding(get: { rascunho.titulo }, set: { rascunho.titulo = $0 }), axis: .vertical)
                        .font(Fonte.sans(28, .medium)).tracking(-1).foregroundStyle(p.texto).padding(.top, 10)
                        .accessibilityIdentifier("habito-titulo")
                    TextField("", text: Binding(get: { rascunho.notas }, set: { rascunho.notas = $0 }), prompt: Text("+ adicionar nota").foregroundStyle(p.apagado), axis: .vertical)
                        .font(Fonte.sans(13.5)).foregroundStyle(p.dim)
                        .padding(.horizontal, 12).padding(.vertical, 10).frame(minHeight: 40, alignment: .topLeading)
                        .background(p.papel2, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                        .padding(.top, 8)
                        .accessibilityIdentifier("habito-notas")

                    Campo(rotulo: "frequência", centro: true) {
                        Segmento(opcoes: [(Tipo.diaria, "todo dia"), (.semanal, "semana"), (.intervalo, "intervalo")], atual: tipo, prefixo: "habito-freq") { novo in
                            switch novo {
                            case .diaria: rascunho.frequencia = .diaria
                            case .semanal: rascunho.frequencia = .semanal([1, 3, 5])
                            case .intervalo: rascunho.frequencia = .intervalo(max(2, rascunho.intervalo))
                            }
                        }
                    }
                    if tipo == .semanal {
                        HStack(spacing: 4) {
                            ForEach([1, 2, 3, 4, 5, 6, 0], id: \.self) { d in
                                let on = semanal.contains(d)
                                Button { rascunho.alternarDia(d) } label: {
                                    Text(diasSemanaCurto[d]).font(Fonte.mono(10, .medium)).textCase(.uppercase)
                                        .foregroundStyle(on ? p.noAcento : p.texto)
                                        .frame(maxWidth: .infinity, minHeight: 30)
                                        .background(on ? p.acento : p.chip, in: RoundedRectangle(cornerRadius: 8, style: .continuous))
                                }
                                .buttonStyle(.plain)
                                .accessibilityAddTraits(on ? .isSelected : [])
                                .accessibilityIdentifier("habito-dia-\(d)")
                            }
                        }
                        .padding(.leading, 86).padding(.top, 8)
                        .transition(.opacity.combined(with: .move(edge: .top)))
                    }
                    if tipo == .intervalo {
                        HStack(spacing: 10) {
                            passo("−", -1)
                            Text("\(rascunho.intervalo)").font(Fonte.ponto(26)).foregroundStyle(p.texto).frame(minWidth: 28)
                                .contentTransition(.numericText(value: Double(rascunho.intervalo)))
                            passo("+", 1)
                            Text("dias").font(Fonte.sans(14)).foregroundStyle(p.dim)
                        }
                        .padding(.leading, 86).padding(.top, 8)
                        .accessibilityElement(children: .contain)
                        .accessibilityIdentifier("habito-intervalo")
                        .transition(.opacity.combined(with: .move(edge: .top)))
                    }

                    Campo(rotulo: "onde") {
                        FluxoChips {
                            ForEach(loja.painel.areas) { a in
                                Chip(texto: a.codigo, ligado: rascunho.areaId == a.id, id: "habito-area-\(a.codigo)", rotulo: a.name) { rascunho.areaId = a.id }
                            }
                            Chip(texto: "sem área", ligado: rascunho.areaId == nil, id: "habito-area-nenhuma") { rascunho.areaId = nil }
                        }
                    }

                    Text("últimas 10 semanas").rotulo(p, tamanho: 10).padding(.top, 18).padding(.bottom, 6)
                    Mapa(dias: Set(loja.historico(h, dias: 70)), feitoHoje: linha?.feito ?? false)

                    HStack {
                        Text("criado \(criado)").rotulo(p, tamanho: 10)
                        Spacer()
                        Button(h.archived ? "reabrir" : "arquivar") { loja.arquivarHabito(h); fechar() }
                            .font(Fonte.mono(10, .medium)).textCase(.uppercase).underline().foregroundStyle(p.dim)
                            .accessibilityIdentifier("habito-arquivar")
                        Button("excluir") { loja.excluirHabito(h); fechar() }
                            .font(Fonte.mono(10, .medium)).textCase(.uppercase).underline().foregroundStyle(p.perigo)
                            .padding(.leading, 14)
                            .accessibilityIdentifier("habito-excluir")
                    }
                    .padding(.top, 16)
                }
                .padding(.horizontal, 20)
                .padding(.bottom, 40)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(p.fundo, in: UnevenRoundedRectangle(topLeadingRadius: 38, topTrailingRadius: 38, style: .continuous))
                .animation(.spring(duration: 0.4, bounce: 0.2), value: tipo)
            }
        }
        .scrollIndicators(.hidden)
        .background(alignment: .bottom) { p.fundo.frame(height: 300) }
        .onDisappear { loja.salvarHabito(h, titulo: rascunho.titulo, notas: rascunho.notas, frequencia: rascunho.final, areaId: rascunho.areaId) }
    }

    private var criado: String {
        guard let ms = doIso(h.createdAt) else { return "" }
        let d = partesLocais(ms, offsetLocal())
        return String(format: "%02d/%02d", d.dia, d.mes)
    }

    private func passo(_ texto: String, _ delta: Int) -> some View {
        Button { rascunho.intervalo = max(2, min(999, rascunho.intervalo + delta)) } label: {
            Text(texto).font(Fonte.sans(16)).foregroundStyle(p.texto)
                .frame(width: 30, height: 30).background(p.chip, in: RoundedRectangle(cornerRadius: 8, style: .continuous))
        }
        .buttonStyle(Mola())
        .accessibilityLabel(delta > 0 ? "Aumentar intervalo" : "Diminuir intervalo")
    }
}

private struct Mapa: View {
    @Environment(\.paleta) private var p
    let dias: Set<String>
    let feitoHoje: Bool

    var body: some View {
        let hoje = DiaLocal.de(agoraMs(), offsetMin: offsetLocal())
        let lista = (0..<70).reversed().compactMap { DiaLocal.somar(hoje, -$0) }
        HStack(alignment: .top, spacing: 3) {
            ForEach(0..<10, id: \.self) { semana in
                VStack(spacing: 3) {
                    ForEach(0..<7, id: \.self) { d in
                        let i = semana * 7 + d
                        let dia = i < lista.count ? lista[i] : ""
                        let ehHoje = dia == hoje
                        let on = ehHoje ? feitoHoje : dias.contains(dia)
                        RoundedRectangle(cornerRadius: 3, style: .continuous).fill(on ? p.acento : Color.hex(0xDEDCD5)).frame(height: 12)
                            .overlay(RoundedRectangle(cornerRadius: 3, style: .continuous).strokeBorder(ehHoje ? p.texto : .clear, lineWidth: 1.5))
                    }
                }
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(dias.count) dias marcados nas últimas 10 semanas")
    }
}
