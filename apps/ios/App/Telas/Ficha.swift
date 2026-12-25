import AnotaKit
import SwiftUI

struct FichaTarefa: View {
    @Environment(Loja.self) private var loja
    @Environment(\.paleta) private var p
    @Environment(\.dismiss) private var fechar
    let t: Tarefa
    @State private var titulo = ""
    @State private var notas = ""
    @State private var calendario = false

    private enum Quando: String, CaseIterable { case hoje, amanha = "amanhã", semana = "+7 dias", sem = "sem data" }
    private enum Repete: String { case nao = "não", diaria = "diária", semanal, mensal }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                HStack {
                    Text(cabecalho).rotulo(p, cor: p.acento, tamanho: 10.5).lineLimit(1)
                    Spacer()
                    if t.feita { Text("concluída").rotulo(p, tamanho: 10.5) }
                }
                .padding(.top, 26)

                TextField("título", text: $titulo, axis: .vertical)
                    .font(Fonte.sans(28, .medium)).tracking(-1).foregroundStyle(p.texto)
                    .padding(.top, 10).padding(.bottom, 6)
                    .accessibilityIdentifier("foco-titulo")

                TextField("", text: $notas, prompt: Text("+ adicionar nota").foregroundStyle(p.apagado), axis: .vertical)
                    .font(Fonte.sans(13.5)).foregroundStyle(p.dim).lineSpacing(3)
                    .padding(.horizontal, 12).padding(.vertical, 10).frame(minHeight: 40, alignment: .topLeading)
                    .background(p.papel2, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                    .accessibilityIdentifier("foco-notas")

                Campo(rotulo: "quando") {
                    FluxoChips {
                        ForEach(Quando.allCases, id: \.self) { q in
                            Chip(texto: q.rawValue, ligado: quandoAtual == q, id: "quando-\(q.rawValue)") { escolher(q) }
                        }
                        Button { withAnimation(.spring(duration: 0.45, bounce: 0.25)) { calendario.toggle() } } label: {
                            Label(rotuloData, systemImage: "calendar").font(Fonte.mono(11, .medium)).textCase(.uppercase).foregroundStyle(p.texto)
                                .padding(.horizontal, 10).frame(minHeight: 30)
                                .overlay(RoundedRectangle(cornerRadius: 8, style: .continuous).strokeBorder(p.texto, lineWidth: 1.5))
                        }
                        .buttonStyle(.plain)
                        .accessibilityIdentifier("quando-calendario")
                    }
                }
                if calendario {
                    DatePicker("data", selection: Binding(get: { dataAtual }, set: { loja.agendar(t, dueAt: paraIso(Int64($0.timeIntervalSince1970 * 1000))) }), displayedComponents: [.date, .hourAndMinute])
                        .datePickerStyle(.graphical)
                        .labelsHidden()
                        .tint(p.acento)
                        .environment(\.locale, Locale(identifier: "pt_BR"))
                        .padding(8)
                        .background(p.texto, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                        .environment(\.colorScheme, .dark)
                        .padding(.top, 10)
                        .transition(.scale(scale: 0.95, anchor: .top).combined(with: .opacity))
                }

                Campo(rotulo: "onde") {
                    FluxoChips {
                        ForEach(loja.painel.areas) { a in
                            Chip(texto: a.codigo, ligado: t.areaId == a.id, id: "onde-\(a.codigo)", rotulo: "Mover para \(a.name)") { if t.areaId != a.id { loja.mover(t, para: a) } }
                        }
                        Chip(texto: "inbox", ligado: t.areaId == nil && t.inbox, id: "onde-inbox") { if !(t.areaId == nil && t.inbox) { loja.paraInbox(t) } }
                    }
                }

                Campo(rotulo: "repete", centro: true) {
                    Segmento(opcoes: [(Repete.nao, "não"), (.diaria, "diária"), (.semanal, "semanal"), (.mensal, "mensal")], atual: repeteAtual, prefixo: "repete") { r in repetir(r) }
                }

                Campo(rotulo: "fixar", centro: true) {
                    Toggle(isOn: Binding(get: { t.pinned }, set: { _ in loja.fixar(t) })) { Text("no hoje").font(Fonte.sans(14)).foregroundStyle(p.dim) }
                        .toggleStyle(Interruptor()).accessibilityIdentifier("foco-fixar")
                }

                CamposDoPlano(t: t)

                HStack(spacing: 8) {
                    Button(t.feita ? "Reabrir" : "Concluir") { loja.alternar(t); fechar() }
                        .buttonStyle(Pilula(cheia: true))
                        .accessibilityIdentifier("foco-concluir")
                    Button("Adiar → amanhã") { loja.adiar(t); fechar() }
                        .buttonStyle(Pilula())
                        .disabled(t.feita)
                        .accessibilityIdentifier("foco-adiar")
                }
                .padding(.top, 18)

                HStack {
                    Text("criada \(criada)").rotulo(p, tamanho: 10)
                    Spacer()
                    Button("excluir") { loja.excluir(t); fechar() }
                        .font(Fonte.mono(10, .medium)).textCase(.uppercase).underline().foregroundStyle(p.perigo)
                        .accessibilityIdentifier("foco-excluir")
                }
                .padding(.top, 16)
            }
            .padding(.horizontal, 20)
            .padding(.bottom, 30)
        }
        .scrollIndicators(.hidden)
        .onAppear { titulo = t.title; notas = t.notes }
        .onDisappear { loja.salvarNotas(t, titulo: titulo, notas: notas) }
        .animation(.smooth(duration: 0.3), value: t)
    }

    private var cabecalho: String {
        [loja.nomeDaArea(t.areaId)?.lowercased() ?? "inbox", quando(t)].joined(separator: " · ")
    }

    private var criada: String {
        guard let ms = doIso(t.createdAt) else { return "" }
        let d = partesLocais(ms, offsetLocal())
        return String(format: "%02d/%02d", d.dia, d.mes)
    }

    private var dueMs: Int64? { t.dueAt.flatMap(doIso) }

    private var quandoAtual: Quando? {
        guard let ms = dueMs else { return t.pinned ? .hoje : .sem }
        let off = offsetLocal()
        let dias = Int((inicioDoDiaLocal(ms, off) - inicioDoDiaLocal(agoraMs(), off)) / msDia)
        return dias <= 0 ? .hoje : dias == 1 ? .amanha : dias == 7 ? .semana : nil
    }

    private var dataAtual: Date {
        Date(timeIntervalSince1970: Double(dueMs ?? inicioDoDiaLocal(agoraMs(), offsetLocal())) / 1000)
    }

    private var rotuloData: String {
        guard let ms = dueMs else { return "data" }
        let d = partesLocais(ms, offsetLocal())
        return String(format: "%02d/%02d", d.dia, d.mes) + (horaLocal(t.dueAt).map { " · \($0)" } ?? "")
    }

    private var repeteAtual: Repete {
        switch t.recurrence.flatMap(lerRecorrencia) {
        case .diaria: .diaria
        case .semanal: .semanal
        case .mensal: .mensal
        case nil: .nao
        }
    }

    private func escolher(_ q: Quando) {
        let off = offsetLocal()
        guard q != .sem else { loja.agendar(t, dueAt: nil); return }
        let base = inicioDoDiaLocal(agoraMs(), off)
        let dias = q == .hoje ? 0 : q == .amanha ? 1 : 7
        let deslocamento = dueMs.map { $0 - inicioDoDiaLocal($0, off) } ?? 0
        loja.agendar(t, dueAt: paraIso(somaDias(base, dias, off) + deslocamento))
    }

    private func repetir(_ r: Repete) {
        let ms = dueMs ?? agoraMs()
        let d = partesLocais(ms, offsetLocal())
        let regra: String? = switch r {
        case .nao: nil
        case .diaria: "daily"
        case .semanal: "weekly:\(["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"][d.diaSemana])"
        case .mensal: "monthly:\(d.dia)"
        }
        loja.repetir(t, regra)
    }
}

struct FluxoChips: Layout {
    var espaco: CGFloat = 5

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let largura = proposal.width ?? .infinity
        var x: CGFloat = 0, y: CGFloat = 0, linha: CGFloat = 0, maior: CGFloat = 0
        for s in subviews {
            let t = s.sizeThatFits(.unspecified)
            if x > 0 && x + t.width > largura { x = 0; y += linha + espaco; linha = 0 }
            x += t.width + espaco
            maior = max(maior, x - espaco)
            linha = max(linha, t.height)
        }
        return CGSize(width: proposal.width ?? maior, height: y + linha)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        var x = bounds.minX, y = bounds.minY, linha: CGFloat = 0
        for s in subviews {
            let t = s.sizeThatFits(.unspecified)
            if x > bounds.minX && x + t.width > bounds.maxX { x = bounds.minX; y += linha + espaco; linha = 0 }
            s.place(at: CGPoint(x: x, y: y), proposal: .unspecified)
            x += t.width + espaco
            linha = max(linha, t.height)
        }
    }
}
