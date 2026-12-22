import AnotaKit
import SwiftUI

struct LinhaHabito: View {
    @Environment(Loja.self) private var loja
    @Environment(\.paleta) private var p
    let linha: HabitoDoDia
    var fora = false

    private var h: Habito { linha.habito }
    private var atenuada: Bool { fora || linha.feito }

    var body: some View {
        HStack(spacing: 12) {
            if fora {
                Rectangle().fill(p.linha2).frame(width: 6, height: 6).padding(.horizontal, 8)
                    .accessibilityHidden(true)
            } else {
                Button { loja.alternarHabito(linha) } label: {
                    ZStack {
                        Rectangle().fill(linha.feito ? p.ok : .clear).frame(width: 22, height: 22)
                            .overlay(Rectangle().stroke(linha.feito ? p.ok : p.texto, lineWidth: 1.5))
                        Image(systemName: "checkmark").font(.system(size: 11, weight: .heavy)).foregroundStyle(p.fundo)
                            .opacity(linha.feito ? 1 : 0).scaleEffect(linha.feito ? 1 : 0.4)
                    }
                    .frame(width: 44, height: 44)
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel("\(linha.feito ? "Desmarcar" : "Marcar") \(h.title)")
                .accessibilityIdentifier("habito-caixa")
            }

            VStack(alignment: .leading, spacing: 3) {
                Text(h.title).font(Fonte.mono(15, linha.feito ? .regular : .medium)).foregroundStyle(atenuada ? p.dim : p.texto)
                    .strikethrough(linha.feito && !fora, color: p.dim).lineLimit(1)
                HStack(spacing: 6) {
                    if linha.serie > 0 && !fora { Text("↑ \(linha.serie)").foregroundStyle(p.acento).monospacedDigit() }
                    Text(Frequencia(h.frequency)?.rotulo ?? h.frequency)
                    if let a = loja.nomeDaArea(h.areaId) { Text(a.lowercased()) }
                    if !h.notes.isEmpty { Image(systemName: "note.text") }
                }
                .font(Fonte.mono(10, .medium))
                .tracking(1)
                .textCase(.uppercase)
                .foregroundStyle(fora ? p.apagado : p.dim)
                .imageScale(.small)
                .lineLimit(1)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .padding(.vertical, 6)
        .padding(.leading, fora ? 10 : -10)
        .contentShape(Rectangle())
        .onTapGesture { loja.focoHabito = h.id }
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("habito")
        .accessibilityValue(fora ? "fora do dia" : linha.feito ? "feito" : "aberto")
    }
}

struct HabitosTela: View {
    @Environment(Loja.self) private var loja
    @Environment(\.paleta) private var p

    var body: some View {
        let todos = loja.painel.habitos
        let deHoje = todos.filter(\.cabe), fora = todos.filter { !$0.cabe }
        let feitas = deHoje.filter(\.feito).count
        ListaConsole {
            VStack(alignment: .leading, spacing: 0) {
                LinhaSync()
                AguaCartao()
                Sobrelinha(texto: "\(todos.count) hábito\(todos.count == 1 ? "" : "s") · \(fora.count) fora do dia").padding(.top, 18)
                    .accessibilityElement(children: .ignore).accessibilityLabel("\(todos.count) hábito\(todos.count == 1 ? "" : "s") · \(fora.count) fora do dia").accessibilityIdentifier("habitos-sobrelinha")
                HStack(alignment: .lastTextBaseline) {
                    TituloGrande(texto: "hábitos")
                    Spacer()
                    Relogio()
                }
                .padding(.top, 6)
                HStack(spacing: 10) {
                    Segmentos(feitas: feitas, total: deHoje.count)
                    Text("\(feitas)/\(deHoje.count)").font(Fonte.mono(10, .medium)).foregroundStyle(p.texto).monospacedDigit()
                        .accessibilityIdentifier("habitos-andamento")
                }
                .padding(.vertical, 14)
            }
        } conteudo: {
            if todos.isEmpty { Vazio(texto: "nenhum hábito · escreva abaixo para criar um") }
            if deHoje.isEmpty && !todos.isEmpty { Vazio(texto: "nada para hoje.") }
            if !deHoje.isEmpty { secao("de hoje", deHoje) }
            if !fora.isEmpty { secao("fora do dia", fora, cor: p.dim, fora: true) }
        }
    }

    private func secao(_ titulo: String, _ hs: [HabitoDoDia], cor: Color? = nil, fora: Bool = false) -> some View {
        Section {
            ForEach(hs) { linha in
                LinhaHabito(linha: linha, fora: fora).modifier(EstiloLinha())
            }
        } header: {
            CabecaGrupo(titulo: titulo, n: hs.count, cor: cor).listRowInsets(EdgeInsets(top: 0, leading: 20, bottom: 0, trailing: 20))
        }
        .listSectionSeparator(.hidden)
    }
}

struct FocoHabito: View {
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

        var selecao: String { areaId ?? "" }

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

    let h: Habito
    @State private var rascunho: Rascunho

    init(h: Habito) {
        self.h = h
        _rascunho = State(initialValue: Rascunho(h))
    }

    private var semanal: [Int] { if case let .semanal(dias) = rascunho.frequencia { return dias }; return [] }
    private var eSemanal: Bool { if case .semanal = rascunho.frequencia { return true }; return false }
    private var eIntervalo: Bool { if case .intervalo = rascunho.frequencia { return true }; return false }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                Button { fechar() } label: { Label("voltar", systemImage: "chevron.left") }
                    .rotulo(p, cor: p.acento, tamanho: 11).padding(.vertical, 12)
                HStack(spacing: 8) {
                    Rectangle().fill(p.acento).frame(width: 7, height: 7)
                    Text("hábito · " + rascunho.final.rotulo).rotulo(p, cor: p.acento)
                }
                .padding(.top, 22)
                Rectangle().fill(p.acento).frame(width: 110, height: 1).padding(.vertical, 14)
                TextField("título", text: Binding(get: { rascunho.titulo }, set: { rascunho.titulo = $0 }), axis: .vertical)
                    .font(Fonte.display(38)).tracking(-1.2).foregroundStyle(p.texto).frame(minHeight: 110, alignment: .top)
                    .accessibilityIdentifier("habito-titulo")
                TextField("sem nota · toque para escrever", text: Binding(get: { rascunho.notas }, set: { rascunho.notas = $0 }), axis: .vertical)
                    .font(Fonte.mono(12.5)).foregroundStyle(p.dim).lineSpacing(5).padding(.vertical, 16)
                    .accessibilityIdentifier("habito-notas")

                Text("frequência").rotulo(p, tamanho: 9).padding(.bottom, 8)
                VStack(alignment: .leading, spacing: 8) {
                    HStack(spacing: 8) {
                        chip("diária", ligado: rascunho.frequencia == .diaria, id: "habito-freq-diaria") { rascunho.frequencia = .diaria }
                        chip("dias da semana", ligado: eSemanal, id: "habito-freq-semanal") { rascunho.frequencia = .semanal([1, 3, 5]) }
                        chip("a cada N dias", ligado: eIntervalo, id: "habito-freq-intervalo") { rascunho.frequencia = .intervalo(max(2, rascunho.intervalo)) }
                    }
                    if eSemanal {
                        HStack(spacing: 6) {
                            ForEach([1, 2, 3, 4, 5, 6, 0], id: \.self) { d in
                                chip(["dom", "seg", "ter", "qua", "qui", "sex", "sáb"][d], ligado: semanal.contains(d), id: "habito-dia-\(d)") { rascunho.alternarDia(d) }
                            }
                        }
                    }
                    if eIntervalo {
                        Stepper(value: Binding(get: { rascunho.intervalo }, set: { rascunho.intervalo = max(2, $0) }), in: 2...999) {
                            Text("a cada \(rascunho.intervalo) dias").font(Fonte.mono(12.5, .medium)).foregroundStyle(p.texto).monospacedDigit()
                        }
                        .accessibilityIdentifier("habito-intervalo")
                    }
                }
                .padding(.bottom, 18)

                Text("área").rotulo(p, tamanho: 9).padding(.bottom, 8)
                Picker("área", selection: Binding(get: { rascunho.selecao }, set: { rascunho.areaId = $0.isEmpty ? nil : $0 })) {
                    Text("sem área").tag("")
                    ForEach(loja.painel.areas) { a in Text(a.name).tag(a.id) }
                }
                .pickerStyle(.menu)
                .font(Fonte.mono(12.5, .medium))
                .foregroundStyle(p.texto)
                .tint(p.texto)
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.horizontal, 14).frame(minHeight: 52)
                .background(p.painel).overlay(Rectangle().stroke(p.linha2))
                .accessibilityIdentifier("habito-area")

                VStack(spacing: 8) {
                    Button("salvar") { salvar() }.buttonStyle(BotaoConsole(principal: true))
                        .accessibilityIdentifier("habito-salvar")
                    Button(h.archived ? "reabrir hábito" : "arquivar") { loja.arquivarHabito(h); fechar() }.buttonStyle(BotaoConsole())
                        .accessibilityIdentifier("habito-arquivar")
                    Button("excluir", role: .destructive) { loja.excluirHabito(h); fechar() }.buttonStyle(BotaoConsole(cor: p.perigo))
                        .accessibilityIdentifier("habito-excluir")
                }
                .padding(.top, 18)
            }
            .padding(.horizontal, 20)
            .padding(.bottom, 40)
        }
        .background(p.fundo)
        .onDisappear { loja.salvarHabito(h, titulo: rascunho.titulo, notas: rascunho.notas, frequencia: rascunho.final, areaId: rascunho.areaId) }
    }

    private func salvar() {
        loja.salvarHabito(h, titulo: rascunho.titulo, notas: rascunho.notas, frequencia: rascunho.final, areaId: rascunho.areaId)
        fechar()
    }

    private func chip(_ texto: String, ligado: Bool, id: String, _ acao: @escaping () -> Void) -> some View {
        Button(action: acao) {
            Text(texto)
                .font(Fonte.mono(10.5, .medium)).tracking(1).textCase(.uppercase)
                .foregroundStyle(ligado ? p.noAcento : p.texto)
                .padding(.horizontal, 12).frame(minHeight: 36)
                .background(ligado ? p.acento : .clear)
                .overlay(Rectangle().stroke(ligado ? p.acento : p.linha2))
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(ligado ? .isSelected : [])
        .accessibilityIdentifier(id)
    }
}
