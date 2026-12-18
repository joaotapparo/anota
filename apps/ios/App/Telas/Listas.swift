import AnotaKit
import SwiftUI

struct LinhaTarefa: View {
    @Environment(Loja.self) private var loja
    @Environment(\.paleta) private var p
    let t: Tarefa
    var mostrarArea = true
    var atrasada = false
    @State private var glitch = false

    var body: some View {
        HStack(spacing: 12) {
            Button { concluir() } label: {
                ZStack {
                    Rectangle().fill(t.feita ? p.ok : .clear).frame(width: 22, height: 22)
                        .overlay(Rectangle().stroke(t.feita ? p.ok : p.texto, lineWidth: 1.5))
                    Image(systemName: "checkmark").font(.system(size: 11, weight: .heavy)).foregroundStyle(p.fundo)
                        .opacity(t.feita ? 1 : 0).scaleEffect(t.feita ? 1 : 0.4)
                }
                .frame(width: 44, height: 44)
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel(t.feita ? "Reabrir \(t.title)" : "Concluir \(t.title)")
            .accessibilityIdentifier("caixa")

            VStack(alignment: .leading, spacing: 3) {
                Text(t.title).font(Fonte.mono(15, t.feita ? .regular : .medium)).foregroundStyle(t.feita ? p.dim : p.texto)
                    .strikethrough(t.feita, color: p.dim).lineLimit(1)
                    .offset(x: glitch ? 3 : 0)
                    .shadow(color: glitch ? p.perigo : .clear, radius: 0, x: -2)
                meta
            }
            .frame(maxWidth: .infinity, alignment: .leading)

            if let h = horaLocal(t.dueAt), !atrasada {
                Text(h).font(Fonte.mono(12, .medium)).foregroundStyle(t.feita ? p.apagado : p.texto).monospacedDigit()
            } else if t.pinned && !t.feita {
                Text("—").font(Fonte.mono(12)).foregroundStyle(p.dim)
            }
        }
        .padding(.vertical, 6)
        .padding(.leading, -10)
        .contentShape(Rectangle())
        .onTapGesture { loja.foco = t.id }
        .sensoryFeedback(.success, trigger: t.feita) { _, novo in novo }
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("tarefa")
        .accessibilityValue(t.feita ? "feita" : "aberta")
    }

    private var meta: some View {
        HStack(spacing: 6) {
            if atrasada { Text("\(quando(t)) · atrasada").foregroundStyle(p.perigo) }
            if mostrarArea, let a = loja.nomeDaArea(t.areaId) { Text(String(a.uppercased().prefix(2))) }
            if t.inbox && t.areaId == nil { Text("sem área") }
            if t.recurrence != nil { Image(systemName: "repeat") }
            if !t.notes.isEmpty { Image(systemName: "note.text") }
        }
        .font(Fonte.mono(10, .medium))
        .tracking(1)
        .textCase(.uppercase)
        .foregroundStyle(p.dim)
        .imageScale(.small)
    }

    private func concluir() {
        guard !t.feita else { loja.alternar(t); return }
        withAnimation(.linear(duration: 0.08).repeatCount(3, autoreverses: true)) { glitch = true }
        Task {
            try? await Task.sleep(for: .milliseconds(240))
            glitch = false
            loja.alternar(t)
        }
    }
}

struct EstiloLinha: ViewModifier {
    @Environment(\.paleta) private var p

    func body(content: Content) -> some View {
        content
            .listRowBackground(p.fundo)
            .listRowInsets(EdgeInsets(top: 0, leading: 20, bottom: 0, trailing: 20))
            .listRowSeparatorTint(p.linha)
    }
}

struct ListaConsole<Cabeca: View, Conteudo: View>: View {
    @Environment(\.paleta) private var p
    @ViewBuilder var cabeca: Cabeca
    @ViewBuilder var conteudo: Conteudo

    var body: some View {
        List {
            cabeca
                .listRowBackground(Color.clear)
                .listRowInsets(EdgeInsets(top: 0, leading: 20, bottom: 0, trailing: 20))
                .listRowSeparator(.hidden)
            conteudo
            Color.clear.frame(height: 150).listRowBackground(Color.clear).listRowSeparator(.hidden)
        }
        .listStyle(.plain)
        .scrollContentBackground(.hidden)
        .environment(\.defaultMinListRowHeight, 0)
    }
}

struct Vazio: View {
    @Environment(\.paleta) private var p
    let texto: String

    var body: some View {
        HStack(spacing: 10) {
            CursorBloco(largura: 8, altura: 12)
            Text(texto).rotulo(p, tamanho: 11)
        }
        .padding(.vertical, 22)
        .listRowBackground(Color.clear)
        .listRowSeparator(.hidden)
    }
}

struct HojeTela: View {
    @Environment(Loja.self) private var loja
    @Environment(\.paleta) private var p

    var body: some View {
        let h = loja.painel.hoje
        ListaConsole {
            VStack(alignment: .leading, spacing: 0) {
                LinhaSync()
                Sobrelinha(texto: sobrelinha(h)).padding(.top, 4)
                HStack(alignment: .lastTextBaseline) {
                    TituloGrande(texto: "hoje")
                    Spacer()
                    Relogio()
                }
                .padding(.top, 6)
                HStack(spacing: 10) {
                    Segmentos(feitas: h.feitas.count, total: h.total)
                    Text("\(h.feitas.count)/\(h.total)").font(Fonte.mono(10, .medium)).foregroundStyle(p.texto).monospacedDigit()
                        .accessibilityIdentifier("andamento")
                }
                .padding(.vertical, 14)
            }
        } conteudo: {
            if h.total == 0 { Vazio(texto: "nada para hoje · capture algo") }
            if !h.atrasadas.isEmpty { secao("atrasadas", h.atrasadas, cor: p.perigo, atrasada: true) }
            if !h.hoje.isEmpty { secao("hoje", h.hoje) }
            if !h.feitas.isEmpty { secao("concluídas", h.feitas, cor: p.dim) }
            if h.total > 0 && h.abertas.isEmpty { Vazio(texto: "tudo feito.") }
        }
    }

    @ViewBuilder
    private func secao(_ titulo: String, _ ts: [Tarefa], cor: Color? = nil, atrasada: Bool = false) -> some View {
        Section {
            ForEach(ts) { t in
                LinhaTarefa(t: t, atrasada: atrasada)
                    .modifier(EstiloLinha())
                    .swipeActions(edge: .leading, allowsFullSwipe: true) {
                        Button { loja.alternar(t) } label: { Label(t.feita ? "reabrir" : "concluir", systemImage: t.feita ? "arrow.uturn.backward" : "checkmark") }.tint(p.ok)
                    }
                    .swipeActions(edge: .trailing, allowsFullSwipe: true) {
                        if !t.feita {
                            Button { loja.adiar(t) } label: { Label("amanhã", systemImage: "arrow.right") }.tint(p.acento)
                        }
                    }
            }
        } header: {
            CabecaGrupo(titulo: titulo, n: ts.count, cor: cor).listRowInsets(EdgeInsets(top: 0, leading: 20, bottom: 0, trailing: 20))
        }
        .listSectionSeparator(.hidden)
    }

    private func sobrelinha(_ h: Hoje) -> String {
        let hora = Calendar.current.component(.hour, from: .now)
        let saudacao = hora < 6 ? "boa madrugada" : hora < 12 ? "bom dia" : hora < 18 ? "boa tarde" : "boa noite"
        let data = Date.now.formatted(.dateTime.day(.twoDigits).month(.twoDigits))
        return [saudacao, data, h.atrasadas.isEmpty ? nil : String(format: "%02d atrasadas", h.atrasadas.count)].compactMap { $0 }.joined(separator: " · ")
    }
}

struct Relogio: View {
    @Environment(\.paleta) private var p

    var body: some View {
        TimelineView(.periodic(from: .now, by: 1)) { ctx in
            let c = Calendar.current.dateComponents([.hour, .minute, .second], from: ctx.date)
            HStack(alignment: .lastTextBaseline, spacing: 1) {
                Text(String(format: "%02d:%02d", c.hour ?? 0, c.minute ?? 0)).font(Fonte.display(30)).foregroundStyle(p.texto)
                Text(String(format: "%02d", c.second ?? 0)).font(Fonte.display(13)).foregroundStyle(p.acento)
            }
            .monospacedDigit()
            .contentTransition(.numericText(countsDown: false))
            .animation(.smooth(duration: 0.4), value: c.second)
        }
        .padding(.bottom, 6)
        .accessibilityHidden(true)
    }
}

struct InboxTela: View {
    @Environment(Loja.self) private var loja
    @Environment(\.paleta) private var p

    var body: some View {
        let itens = loja.painel.inbox
        ListaConsole {
            VStack(alignment: .leading, spacing: 0) {
                LinhaSync()
                Sobrelinha(texto: "sem área · \(String(format: "%02d", itens.count)) itens").padding(.top, 4)
                TituloGrande(texto: "inbox").padding(.top, 6)
                Label("arraste para triar", systemImage: "arrow.left").rotulo(p, cor: p.apagado).padding(.vertical, 12)
            }
        } conteudo: {
            if itens.isEmpty { Vazio(texto: "inbox zerada · tudo triado") }
            Section {
                ForEach(itens) { t in
                    LinhaTarefa(t: t, mostrarArea: false)
                        .modifier(EstiloLinha())
                        .swipeActions(edge: .trailing, allowsFullSwipe: false) {
                            ForEach(loja.painel.areas.reversed()) { a in
                                Button { loja.mover(t, para: a) } label: { Text(a.codigo) }
                                    .tint(a.id == loja.painel.areas.first?.id ? p.acento : p.linha2)
                                    .accessibilityLabel("Mover para \(a.name)")
                            }
                        }
                        .swipeActions(edge: .leading, allowsFullSwipe: true) {
                            Button { loja.alternar(t) } label: { Label("concluir", systemImage: "checkmark") }.tint(p.ok)
                        }
                }
            } header: {
                if !itens.isEmpty { CabecaGrupo(titulo: "inbox", n: itens.count).listRowInsets(EdgeInsets(top: 0, leading: 20, bottom: 0, trailing: 20)) }
            }
            .listSectionSeparator(.hidden)
        }
    }
}
