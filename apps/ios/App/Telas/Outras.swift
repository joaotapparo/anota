import AnotaKit
import SwiftUI

struct BotaoConsole: ButtonStyle {
    @Environment(\.paleta) private var p
    var principal = false
    var cor: Color?

    func makeBody(configuration: Configuration) -> some View {
        let fundo = cor ?? (principal ? p.acento : Color.clear)
        configuration.label
            .font(Fonte.mono(11.5, .medium)).tracking(1.4).textCase(.uppercase)
            .foregroundStyle(principal || cor != nil ? p.noAcento : p.texto)
            .frame(maxWidth: .infinity, minHeight: 48)
            .background(fundo)
            .overlay(Rectangle().stroke(principal || cor != nil ? fundo : p.texto, lineWidth: 1))
            .scaleEffect(configuration.isPressed ? 0.97 : 1)
            .animation(.spring(duration: 0.25), value: configuration.isPressed)
    }
}

struct FocoTela: View {
    @Environment(Loja.self) private var loja
    @Environment(\.paleta) private var p
    @Environment(\.dismiss) private var fechar
    let t: Tarefa
    @State private var titulo = ""
    @State private var notas = ""

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                Button { fechar() } label: { Label("voltar", systemImage: "chevron.left") }
                    .rotulo(p, cor: p.acento, tamanho: 11).padding(.vertical, 12)
                HStack(spacing: 8) {
                    Rectangle().fill(p.acento).frame(width: 7, height: 7)
                    Text([loja.nomeDaArea(t.areaId) ?? "inbox", quando(t), t.recurrence == nil ? nil : "repete"].compactMap { $0 }.joined(separator: " · "))
                        .rotulo(p, cor: p.acento)
                }
                .padding(.top, 22)
                Rectangle().fill(p.acento).frame(width: 110, height: 1).padding(.vertical, 14)
                TextField("título", text: $titulo, axis: .vertical)
                    .font(Fonte.display(38)).tracking(-1.2).foregroundStyle(p.texto).frame(minHeight: 110, alignment: .top)
                    .accessibilityIdentifier("foco-titulo")
                TextField("sem nota · toque para escrever", text: $notas, axis: .vertical)
                    .font(Fonte.mono(12.5)).foregroundStyle(p.dim).lineSpacing(5).padding(.vertical, 16)
                campos
                VStack(spacing: 8) {
                    Button(t.feita ? "reabrir" : "concluir") { loja.alternar(t); fechar() }.buttonStyle(BotaoConsole(principal: !t.feita))
                        .accessibilityIdentifier("foco-concluir")
                    HStack(spacing: 8) {
                        Button("→ amanhã") { loja.adiar(t); fechar() }.buttonStyle(BotaoConsole()).disabled(t.feita)
                        Button(t.pinned ? "desafixar" : "fixar no hoje") { loja.fixar(t) }.buttonStyle(BotaoConsole())
                    }
                    HStack(spacing: 6) {
                        ForEach(loja.painel.areas) { a in
                            Button(a.codigo) { loja.mover(t, para: a) }
                                .buttonStyle(BotaoConsole(cor: t.areaId == a.id ? p.texto : nil))
                                .accessibilityLabel("Mover para \(a.name)")
                        }
                    }
                    Button("apagar", role: .destructive) { loja.excluir(t); fechar() }.buttonStyle(BotaoConsole(cor: p.perigo)).padding(.top, 16)
                }
                .padding(.top, 18)
            }
            .padding(.horizontal, 20)
            .padding(.bottom, 40)
        }
        .background(alignment: .topTrailing) {
            Text(String(format: "%02d", (loja.painel.hoje.abertas.firstIndex { $0.id == t.id } ?? 0) + 1))
                .font(Fonte.display(220)).tracking(-14).foregroundStyle(p.linha2.opacity(0.45))
                .offset(x: 30, y: 40).accessibilityHidden(true)
        }
        .background(p.fundo)
        .onAppear { titulo = t.title; notas = t.notes }
        .onDisappear { loja.salvarNotas(t, titulo: titulo, notas: notas) }
    }

    private var campos: some View {
        let linhas: [(String, String)] = [
            ("área", loja.nomeDaArea(t.areaId) ?? "—"),
            ("projeto", loja.painel.projetos.first { $0.id == t.projectId }?.name ?? "—"),
            ("vence", quando(t)),
            ("repete", t.recurrence.map(descreverRecorrencia) ?? "não"),
        ]
        return Grid(horizontalSpacing: 0, verticalSpacing: 0) {
            ForEach(0..<2) { r in
                GridRow {
                    ForEach(0..<2) { c in
                        let (rot, valor) = linhas[r * 2 + c]
                        VStack(alignment: .leading, spacing: 3) {
                            Text(rot).rotulo(p, tamanho: 9)
                            Text(valor).font(Fonte.mono(12.5, .medium)).foregroundStyle(p.texto).lineLimit(1)
                        }
                        .frame(maxWidth: .infinity, alignment: .leading).padding(12)
                        .overlay(Rectangle().stroke(p.linha, lineWidth: 0.5))
                    }
                }
            }
        }
        .overlay(Rectangle().stroke(p.linha, lineWidth: 1))
    }
}

func descreverRecorrencia(_ r: String) -> String {
    switch lerRecorrencia(r) {
    case .diaria: "todo dia"
    case .semanal(let d): "toda \(["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"][d])"
    case .mensal(let d): "todo dia \(d)"
    case nil: r
    }
}

struct AreasTela: View {
    @Environment(Loja.self) private var loja
    @Environment(\.paleta) private var p
    @State private var aberta: Area?

    var body: some View {
        let painel = loja.painel
        let maximo = max(1, painel.abertasPorArea.values.max() ?? 1)
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                LinhaSync()
                Sobrelinha(texto: "\(painel.areas.count) áreas · \(painel.projetos.count) projeto\(painel.projetos.count == 1 ? "" : "s")").padding(.top, 4)
                TituloGrande(texto: "áreas").padding(.top, 6).padding(.bottom, 14)
                ForEach(Array(painel.areas.enumerated()), id: \.element.id) { i, a in
                    let n = painel.abertasPorArea[a.id] ?? 0
                    Button { aberta = a } label: {
                        HStack(spacing: 12) {
                            Text(a.codigo).font(Fonte.mono(12, .bold)).frame(width: 40, height: 40)
                                .foregroundStyle(i == 0 ? p.noAcento : p.texto)
                                .background(i == 0 ? p.acento : .clear).overlay(Rectangle().stroke(i == 0 ? p.acento : p.linha2))
                            VStack(alignment: .leading, spacing: 8) {
                                Text(a.name).font(Fonte.display(22, .regular)).foregroundStyle(p.texto)
                                GeometryReader { g in
                                    Rectangle().fill(p.linha).overlay(alignment: .leading) { Rectangle().fill(p.acento).frame(width: g.size.width * CGFloat(n) / CGFloat(maximo)) }
                                }
                                .frame(height: 3)
                            }
                            Text(String(format: "%02d", n)).font(Fonte.display(34)).foregroundStyle(p.texto).monospacedDigit()
                                .contentTransition(.numericText()).accessibilityIdentifier("conta-\(a.name)")
                        }
                        .frame(height: 70)
                        .overlay(alignment: .bottom) { Rectangle().fill(p.linha).frame(height: 1) }
                    }
                    .buttonStyle(.plain)
                }
                ForEach(painel.projetos) { pr in
                    VStack(alignment: .leading, spacing: 0) {
                        Text("projeto · meta").rotulo(p, cor: p.acento, tamanho: 9.5)
                        Text(pr.name).font(Fonte.display(34)).foregroundStyle(p.texto).padding(.vertical, 10)
                        Segmentos(feitas: painel.projetoFeitas[pr.id] ?? 0, total: painel.projetoTotal[pr.id] ?? 0, altura: 6)
                        Text("\(painel.projetoFeitas[pr.id] ?? 0)/\(painel.projetoTotal[pr.id] ?? 0) feitas").rotulo(p).padding(.top, 10)
                    }
                    .padding(16)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .overlay(Rectangle().stroke(p.linha2))
                    .padding(.top, 22)
                }
            }
            .padding(.horizontal, 20)
            .padding(.bottom, 140)
        }
        .sheet(item: $aberta) { a in
            AreaTela(area: a).environment(loja).environment(\.paleta, p).presentationBackground(p.fundo)
        }
    }
}

struct AreaTela: View {
    @Environment(Loja.self) private var loja
    @Environment(\.paleta) private var p
    let area: Area

    var body: some View {
        let ts = loja.daArea(area)
        ListaConsole {
            VStack(alignment: .leading, spacing: 0) {
                Sobrelinha(texto: "área · \(String(format: "%02d", ts.count)) abertas").padding(.top, 24)
                TituloGrande(texto: area.name.lowercased()).padding(.vertical, 8)
            }
        } conteudo: {
            if ts.isEmpty { Vazio(texto: "nada por aqui · tudo em ordem") }
            ForEach(ts) { t in
                LinhaTarefa(t: t, mostrarArea: false).modifier(EstiloLinha())
                    .swipeActions(edge: .leading, allowsFullSwipe: true) {
                        Button { loja.alternar(t) } label: { Label("concluir", systemImage: "checkmark") }.tint(p.ok)
                    }
            }
        }
        .id(loja.painel.abertasPorArea[area.id] ?? 0)
    }
}

struct AjustesTela: View {
    @Environment(Loja.self) private var loja
    @Environment(\.paleta) private var p

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                LinhaSync()
                Sobrelinha(texto: "app · v0.1").padding(.top, 4)
                TituloGrande(texto: "ajustes").padding(.top, 6).padding(.bottom, 18)
                grupo("servidor") {
                    linha("url") { Text(loja.conexao?.url.host() ?? "—").foregroundStyle(p.dim) }
                    linha("token") {
                        HStack(spacing: 8) {
                            Text("•••• " + String(loja.conexao?.token.suffix(4) ?? "")).foregroundStyle(p.dim)
                            Text("keychain").font(Fonte.mono(9, .bold)).tracking(1.4).textCase(.uppercase).foregroundStyle(p.ok)
                                .padding(.horizontal, 6).padding(.vertical, 2).overlay(Rectangle().stroke(p.ok))
                        }
                    }
                }
                grupo("sync") {
                    linha("na fila") { Text(String(format: "%02d", loja.painel.pendentes)).foregroundStyle(loja.painel.pendentes > 0 ? p.perigo : p.dim).accessibilityIdentifier("fila") }
                    Button { loja.sincronizarAgora() } label: {
                        Text("sincronizar agora").frame(maxWidth: .infinity, alignment: .leading)
                    }
                    .padding(.horizontal, 14).frame(minHeight: 52).foregroundStyle(p.acento)
                    .accessibilityIdentifier("sincronizar")
                }
                grupo("lembretes") {
                    @Bindable var l = loja
                    Toggle("resumo do dia · 09:00", isOn: $l.resumoDiario).accessibilityIdentifier("lembrete-resumo")
                        .font(Fonte.mono(12.5)).foregroundStyle(p.texto).tint(p.acento).padding(.horizontal, 14).frame(minHeight: 52)
                        .overlay(alignment: .bottom) { Rectangle().fill(p.linha).frame(height: 1) }
                    Toggle("no horário da tarefa", isOn: $l.noHorario).accessibilityIdentifier("lembrete-horario")
                        .font(Fonte.mono(12.5)).foregroundStyle(p.texto).tint(p.acento).padding(.horizontal, 14).frame(minHeight: 52)
                }
                grupo("paleta") {
                    HStack(spacing: 10) {
                        ForEach(Paleta.todas) { pl in
                            Button { loja.trocarPaleta(pl) } label: {
                                Rectangle().fill(LinearGradient(stops: [.init(color: pl.acento, location: 0.58), .init(color: pl.fundo, location: 0.58)], startPoint: .topLeading, endPoint: .bottomTrailing))
                                    .frame(width: 36, height: 36)
                                    .overlay(Rectangle().stroke(pl.id == p.id ? p.texto : p.linha2, lineWidth: pl.id == p.id ? 2 : 1).padding(pl.id == p.id ? -3 : 0))
                            }
                            .accessibilityLabel("Paleta \(pl.nome)")
                        }
                    }
                    .padding(14)
                }
                Button("sair") { loja.sair() }.buttonStyle(BotaoConsole(cor: p.perigo)).padding(.top, 8).accessibilityIdentifier("sair")
            }
            .padding(.horizontal, 20)
            .padding(.bottom, 140)
        }
    }

    private func grupo<C: View>(_ titulo: String, @ViewBuilder _ c: () -> C) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(titulo).rotulo(p, tamanho: 9.5)
            VStack(spacing: 0) { c() }.background(p.painel).overlay(Rectangle().stroke(p.linha))
        }
        .padding(.bottom, 22)
    }

    private func linha<C: View>(_ rotulo: String, @ViewBuilder _ c: () -> C) -> some View {
        HStack { Text(rotulo).foregroundStyle(p.texto); Spacer(); c() }
            .font(Fonte.mono(12.5)).padding(.horizontal, 14).frame(minHeight: 52)
            .overlay(alignment: .bottom) { Rectangle().fill(p.linha).frame(height: 1) }
    }
}

struct AcessoTela: View {
    @Environment(Loja.self) private var loja
    @Environment(\.paleta) private var p
    @State private var url = UserDefaults.standard.string(forKey: "anota.url") ?? "http://localhost:8787"
    @State private var token = ""
    @State private var erro = ""
    @State private var ocupado = false

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Spacer()
            HStack(spacing: 10) {
                Rectangle().fill(p.acento).frame(width: 10, height: 10)
                Text("ANOTA").font(Fonte.mono(13, .bold)).tracking(2.2).foregroundStyle(p.texto)
            }
            TituloGrande(texto: "acesso").padding(.vertical, 18)
            Text("Endereço do servidor e token da API. O token fica no Keychain deste iPhone.")
                .font(Fonte.mono(12.5)).foregroundStyle(p.dim).lineSpacing(5).padding(.bottom, 22)
            campo("servidor", texto: $url, seguro: false).keyboardType(.URL).accessibilityIdentifier("acesso-url")
            campo("token", texto: $token, seguro: true).accessibilityIdentifier("acesso-token")
            Button(ocupado ? "conectando…" : "entrar") { entrar() }
                .buttonStyle(BotaoConsole(principal: true)).disabled(ocupado || token.isEmpty).padding(.top, 14)
                .accessibilityIdentifier("acesso-entrar")
            Text(erro).font(Fonte.mono(11)).foregroundStyle(p.perigo).padding(.top, 12).accessibilityIdentifier("acesso-erro")
            Spacer()
            Spacer()
        }
        .padding(.horizontal, 24)
    }

    private func campo(_ rotulo: String, texto: Binding<String>, seguro: Bool) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(rotulo).rotulo(p, tamanho: 9.5)
            Group {
                if seguro { SecureField("", text: texto) } else { TextField("", text: texto) }
            }
            .font(Fonte.mono(14)).foregroundStyle(p.texto).textInputAutocapitalization(.never).autocorrectionDisabled()
            .padding(.horizontal, 14).frame(height: 50).background(p.painel).overlay(Rectangle().stroke(p.linha2))
        }
        .padding(.bottom, 12)
    }

    private func entrar() {
        guard let endereco = URL(string: url.trimmingCharacters(in: .whitespaces)) else { erro = "endereço inválido"; return }
        ocupado = true
        erro = ""
        Task {
            if let falha = await loja.conectar(url: endereco, token: token.trimmingCharacters(in: .whitespaces)) { erro = falha }
            ocupado = false
        }
    }
}
