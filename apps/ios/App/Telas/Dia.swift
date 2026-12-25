import AnotaKit
import SwiftUI

private let clara = Color.hex(0xF1F0EC)
private let apagadaNoEscuro = Color.hex(0xA9A8A2)

struct CartaoAgora: View {
    @Environment(Loja.self) private var loja
    @Environment(\.paleta) private var p

    var body: some View {
        TimelineView(.periodic(from: .now, by: loja.cronometro == nil ? 30 : 1)) { ctx in
            let c = loja.contexto(), fim = c.agora >= ContextoDoDia.fimDoDia && loja.plano.guardado?.closedAt == nil
            VStack(spacing: 6) {
                Button { loja.folhaDia = loja.cronometro != nil ? .cronometro : fim ? .fechar : .agora(nil) } label: {
                    HStack(spacing: 12) {
                        VStack(alignment: .leading, spacing: 4) {
                            Text(loja.cronometro != nil ? "em andamento" : fim ? "fim do dia" : "e agora?").rotulo(p, cor: p.noAcento.opacity(0.85), tamanho: 10.5)
                            Text(titulo(fim)).font(Fonte.sans(19, .medium)).tracking(-0.4).lineLimit(2).multilineTextAlignment(.leading)
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                        if let crono = loja.cronometro { Text(minutosESegundos(crono.resta(ctx.date))).font(Fonte.sans(28, .light)).monospacedDigit() } else { Image(systemName: "arrow.up.right").font(.system(size: 17)) }
                    }
                    .foregroundStyle(p.noAcento).padding(16).frame(minHeight: 84)
                    .background(p.acento, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
                }
                .buttonStyle(Mola(escala: 0.97))
                .accessibilityIdentifier("abrir-agora")

                Button { loja.folhaDia = .plano } label: {
                    HStack {
                        Text("Seu dia").font(Fonte.sans(15, .medium))
                        Spacer()
                        Text(loja.aceito ? "\(loja.doDia.filter { d in loja.plano.feitas.contains { $0.id == d.id } }.count) de \(loja.doDia.count)" : "escolher").rotulo(p, cor: p.dim, tamanho: 10)
                        Image(systemName: "arrow.up.right").font(.system(size: 13))
                    }
                    .foregroundStyle(p.texto).padding(.horizontal, 16).frame(minHeight: 48).cartao(p)
                }
                .buttonStyle(Mola(escala: 0.97))
                .accessibilityIdentifier("abrir-plano")
            }
        }
    }

    private func titulo(_ fim: Bool) -> String {
        if let c = loja.cronometro { return c.titulo }
        if fim { return "Fechar o dia" }
        guard let t = loja.sugestao else { return "Nada que caiba agora" }
        return t.tarefa.title
    }
}

struct DiaFolha: View {
    @Environment(Loja.self) private var loja

    var body: some View {
        ZStack(alignment: .bottom) {
            Group {
                switch loja.folhaDia {
                case .plano: PlanoTela()
                case .agora(let id): AgoraTela(id: id)
                case .cronometro: CronometroTela()
                case .fechar: FecharDiaTela()
                case .saida(let id, let quebrar): if let t = loja.plano[id] { SaidaTela(t: t, quebrando: quebrar) } else { AgoraTela(id: nil) }
                case .decisao(let id): if let t = loja.plano[id] { DecisaoTela(t: t) } else { AgoraTela(id: nil) }
                case .rotina(let id): if let t = loja.plano[id] { RotinaTela(t: t) } else { AgoraTela(id: nil) }
                case nil: Color.clear
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
            .padding(.bottom, loja.aviso == nil ? 0 : 58)
            if let aviso = loja.aviso { AvisoBarra(aviso: aviso).padding(.horizontal, 14).padding(.bottom, 6).transition(.move(edge: .bottom).combined(with: .opacity)) }
        }
        .animation(.smooth(duration: 0.3), value: loja.folhaDia)
    }
}

private struct TopoDia: View {
    @Environment(\.paleta) private var p
    let rotulo: String
    let titulo: String
    var texto = ""

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(rotulo).rotulo(p, tamanho: 10.5)
            Text(titulo).font(Fonte.sans(38, .medium)).tracking(-1.5).foregroundStyle(p.texto).minimumScaleFactor(0.7).lineLimit(3).accessibilityAddTraits(.isHeader)
            if !texto.isEmpty { Text(texto).font(Fonte.sans(16)).foregroundStyle(p.dim) }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.top, 34)
    }
}

private struct PilulaNoEscuro: ButtonStyle {
    @Environment(\.isEnabled) private var ligada

    func makeBody(configuration: Configuration) -> some View {
        configuration.label.font(Fonte.sans(15, .medium)).foregroundStyle(clara)
            .frame(maxWidth: .infinity, minHeight: 52)
            .overlay(Capsule().strokeBorder(clara.opacity(0.5), lineWidth: 1.5))
            .contentShape(Capsule())
            .opacity(ligada ? 1 : 0.4)
            .scaleEffect(configuration.isPressed ? 0.95 : 1)
    }
}

private struct BotaoMiudo: View {
    let texto: String
    let cor: Color
    let acao: () -> Void

    var body: some View {
        Button(action: acao) {
            Text(texto.uppercased()).font(Fonte.mono(11, .medium)).underline().foregroundStyle(cor).padding(.leading, 10).frame(minHeight: 44).contentShape(Rectangle())
        }
        .buttonStyle(.plain)
    }
}

private func diaEHora(_ minuto: Int) -> String { "\(diasSemanaLongo[partesLocais(agoraMs(), offsetLocal()).diaSemana]) · \(horaCurta(minuto))" }

struct PlanoTela: View {
    @Environment(Loja.self) private var loja
    @Environment(\.paleta) private var p

    var body: some View {
        let dia = loja.doDia, c = loja.contexto()
        let abertas = dia.compactMap { loja.plano[$0.id] }
        VStack(spacing: 0) {
            ScrollView {
                VStack(alignment: .leading, spacing: 0) {
                    TopoDia(rotulo: diaEHora(c.agora), titulo: "Seu dia", texto: resumo(abertas, dia))
                    Regua(dia: dia, agora: c.agora).padding(.top, 22)
                    agenda
                    VStack(spacing: 0) {
                        ForEach(dia) { d in linha(d) }
                    }
                    .padding(.top, 10)
                }
                .padding(.horizontal, 22)
            }
            .scrollIndicators(.hidden)
            Button(loja.aceito ? "Plano aceito" : "Aceitar o plano") { loja.aceitarPlano() }
                .buttonStyle(Pilula(cor: p.acento)).disabled(loja.aceito || abertas.isEmpty).opacity(loja.aceito || abertas.isEmpty ? 0.45 : 1)
                .accessibilityIdentifier("plano-aceitar")
                .padding(.horizontal, 18).padding(.vertical, 12)
        }
    }

    @ViewBuilder private var agenda: some View {
        if loja.agenda.podePedir {
            Button { loja.pedirAgenda() } label: {
                HStack(spacing: 12) {
                    Image(systemName: "calendar").font(.system(size: 17))
                    VStack(alignment: .leading, spacing: 2) {
                        Text("Usar minha agenda").font(Fonte.sans(15, .medium))
                        Text("Para achar tempo livre. Nada sai do iPhone.").font(Fonte.sans(12.5)).foregroundStyle(p.dim)
                    }
                    Spacer()
                }
                .foregroundStyle(p.texto).padding(14).cartao(p)
            }
            .buttonStyle(Mola(escala: 0.97)).padding(.top, 16).accessibilityIdentifier("plano-agenda")
        } else if loja.agenda.negada {
            Text("Sem acesso à agenda. Para usar, libere em Ajustes, Privacidade, Calendários.").font(Fonte.sans(12.5)).foregroundStyle(p.dim).padding(.top, 14)
        }
    }

    private func resumo(_ abertas: [TarefaDoPlano], _ dia: [Encaixe]) -> String {
        if dia.isEmpty { return loja.contexto().agora >= ContextoDoDia.fimDoDia ? "Por hoje chega. Amanhã tem outro plano." : "Nada para encaixar agora." }
        if abertas.isEmpty { return "Plano cumprido." }
        let min = abertas.reduce(0) { $0 + $1.item.minutes }
        return "\(abertas.count == 1 ? "Uma coisa" : "\(abertas.count) coisas"), \(min) min no total. O resto espera."
    }

    @ViewBuilder private func linha(_ d: Encaixe) -> some View {
        let t = loja.plano[d.id], feita = loja.plano.feitas.first { $0.id == d.id }
        HStack(alignment: .firstTextBaseline, spacing: 12) {
            Text(feita != nil ? "✓" : d.em < 0 ? "–" : horaCurta(d.em)).font(Fonte.mono(12)).foregroundStyle(p.dim).frame(width: 48, alignment: .leading)
            Button { abrir(t) } label: {
                VStack(alignment: .leading, spacing: 3) {
                    Text(t?.tarefa.title ?? feita?.title ?? "").font(Fonte.sans(17, .medium)).strikethrough(feita != nil).foregroundStyle(feita == nil ? p.texto : p.apagado).multilineTextAlignment(.leading)
                    if let t { Text(loja.motivos(t).prefix(2).joined(separator: ". ") + ".").font(Fonte.sans(13)).foregroundStyle(p.dim) }
                }
                .frame(maxWidth: .infinity, alignment: .leading).contentShape(Rectangle())
            }
            .buttonStyle(.plain).disabled(t == nil)
            if let t { BotaoMiudo(texto: "trocar", cor: p.dim) { loja.trocar(t.id) }.accessibilityLabel("Trocar \(t.tarefa.title)") }
        }
        .padding(.vertical, 12)
        .overlay(alignment: .bottom) { Rectangle().fill(p.linha).frame(height: 1) }
        .accessibilityElement(children: .contain).accessibilityIdentifier("plano-item")
    }

    private func abrir(_ t: TarefaDoPlano?) {
        guard let t else { return }
        loja.folhaDia = !t.detalhe.steps.isEmpty ? .rotina(t.id) : t.detalhe.kind == .decidir ? .decisao(t.id) : .agora(t.id)
    }
}

private struct Regua: View {
    @Environment(Loja.self) private var loja
    @Environment(\.paleta) private var p
    let dia: [Encaixe]
    let agora: Int

    var body: some View {
        VStack(spacing: 6) {
            GeometryReader { g in
                let w = g.size.width
                ZStack(alignment: .leading) {
                    RoundedRectangle(cornerRadius: 8).fill(p.papel2)
                    ForEach(loja.compromissos) { e in bloco(e.intervalo.de, e.intervalo.ate, w, p.linha2) }
                    ForEach(dia.filter { $0.em >= 0 && loja.plano[$0.id] != nil }) { d in bloco(d.em, d.em + max(12, loja.plano[d.id]?.item.minutes ?? 25), w, p.acento) }
                    Rectangle().fill(p.texto).frame(width: 2).offset(x: x(agora, w))
                }
            }
            .frame(height: 34).clipShape(RoundedRectangle(cornerRadius: 8))
            HStack { Text("7h"); Spacer(); Text("12h"); Spacer(); Text("17h"); Spacer(); Text("21h30") }.rotulo(p, tamanho: 9.5)
        }
        .accessibilityElement().accessibilityLabel("\(loja.compromissos.count) compromissos na agenda de hoje")
    }

    private func x(_ m: Int, _ w: CGFloat) -> CGFloat { min(w - 2, max(0, CGFloat(m - 420) / 870 * w)) }
    @ViewBuilder private func bloco(_ de: Int, _ ate: Int, _ w: CGFloat, _ cor: Color) -> some View {
        if ate > 420, de < 1290 { Rectangle().fill(cor).frame(width: max(3, x(ate, w) - x(de, w))).offset(x: x(de, w)) }
    }
}

struct AgoraTela: View {
    @Environment(Loja.self) private var loja
    @Environment(\.paleta) private var p
    let id: Tarefa.ID?
    @State private var escolhida: Int?

    var body: some View {
        let c = loja.contexto(), folga = c.folga(), t = loja.plano[id] ?? loja.sugestao, fim = c.agora >= ContextoDoDia.fimDoDia
        VStack(alignment: .leading, spacing: 0) {
            TopoDia(rotulo: fim ? "\(horaCurta(c.agora)) · fim do dia" : folga.minutos == 0 ? "\(horaCurta(c.agora)) · em compromisso" : "\(horaCurta(c.agora)) · livre até \(horaCurta(folga.ate))", titulo: "E agora?")
            VStack(alignment: .leading, spacing: 10) {
                if let t {
                    Text(t.tarefa.title).font(Fonte.sans(27, .medium)).tracking(-0.9).foregroundStyle(p.texto).accessibilityIdentifier("agora-titulo")
                    if !t.chamada.isEmpty { Text(t.chamada).font(Fonte.serifa(23)).foregroundStyle(p.texto) }
                    Text(porque(t, folga.ate)).font(Fonte.sans(14.5)).foregroundStyle(p.dim)
                } else {
                    Text(fim ? "Por hoje chega." : "Nada que caiba agora.").font(Fonte.sans(27, .medium)).tracking(-0.9).foregroundStyle(p.texto)
                    Text(fim ? "Feche o dia e vá descansar." : "Aproveite a folga. A próxima aparece depois.").font(Fonte.sans(15)).foregroundStyle(p.dim)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading).padding(20).cartao(p, raio: 24).padding(.top, 22)
            .id(t?.id).transition(.opacity)
            Spacer(minLength: 16)
            if let t { pe(t, folga.minutos) } else if fim { Button("Fechar o dia") { loja.folhaDia = .fechar }.buttonStyle(Pilula(cheia: true)) }
        }
        .padding(.horizontal, 20).padding(.bottom, 12)
        .onChange(of: t?.id) { escolhida = nil }
    }

    private func porque(_ t: TarefaDoPlano, _ ate: Int) -> String {
        let evento = loja.compromissos.first { $0.intervalo.de == ate }.map { " Cabe antes: \($0.titulo), às \(horaCurta(ate))." } ?? ""
        return loja.motivos(t).joined(separator: ". ") + "." + evento
    }

    @ViewBuilder private func pe(_ t: TarefaDoPlano, _ livre: Int) -> some View {
        let decidir = t.detalhe.kind == .decidir
        let minutos = escolhida ?? (t.item.minutes <= 10 ? 10 : t.item.minutes <= 25 ? 25 : 45)
        VStack(spacing: 10) {
            if !decidir { Segmento(opcoes: [(10, "10 min"), (25, "25 min"), (45, "45 min")], atual: minutos, prefixo: "minutos") { escolhida = $0 } }
            if !decidir, livre > 0, minutos > livre { Text("Você tem só \(livre) min livres.").font(Fonte.sans(13)).foregroundStyle(p.dim) }
            Button(decidir ? "Decidir agora" : "Começar") { if decidir { loja.folhaDia = .decisao(t.id) } else { loja.comecar(t, minutos: minutos) } }
                .buttonStyle(Pilula(cor: p.acento)).accessibilityIdentifier("agora-comecar")
            HStack(spacing: 8) {
                Button("Não agora") { loja.agoraNao(t) }.buttonStyle(Pilula()).accessibilityIdentifier("agora-nao")
                if t.detalhe.steps.isEmpty { Button("Quebrar") { loja.folhaDia = .saida(t.id, quebrar: true) }.buttonStyle(Pilula()).accessibilityIdentifier("agora-quebrar") } else { Button("Ver passos") { loja.folhaDia = .rotina(t.id) }.buttonStyle(Pilula()).accessibilityIdentifier("agora-passos") }
            }
        }
    }
}

struct CronometroTela: View {
    @Environment(Loja.self) private var loja
    @Environment(\.paleta) private var p

    var body: some View {
        if let c = loja.cronometro {
            let t = loja.plano[c.id], sessao = t?.detalhe.kind == .sessao, temPasso = t?.detalhe.steps.isEmpty == false, pedaco = !temPasso && t?.detalhe.nextStep.isEmpty == false
            TimelineView(.periodic(from: .now, by: 1)) { ctx in
                let resta = c.resta(ctx.date)
                VStack(spacing: 0) {
                    VStack(alignment: .leading, spacing: 8) {
                        Text(sessao ? "sessão" : temPasso ? "rotina" : "tarefa").rotulo(p, cor: apagadaNoEscuro, tamanho: 10.5)
                        Text(c.titulo).font(Fonte.sans(27, .medium)).tracking(-0.9).foregroundStyle(clara).lineLimit(3)
                        Text(resta == 0 ? (sessao ? "Terminar a sessão já conta." : "Quer mais 5 minutos ou terminou?") : c.passo.isEmpty ? "Só isto, até o tempo acabar." : c.passo).font(Fonte.serifa(21)).foregroundStyle(apagadaNoEscuro)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading).padding(.top, 34)
                    Spacer(minLength: 12)
                    ZStack {
                        AnelDePontos(fracao: Double(resta) / Double(max(1, c.total)))
                        VStack(spacing: 4) {
                            Text(minutosESegundos(resta)).font(Fonte.sans(62, .light)).tracking(-2.5).monospacedDigit().foregroundStyle(clara).accessibilityIdentifier("crono-tempo")
                            Text(resta == 0 ? "acabou" : c.pausadoCom != nil ? "em pausa" : "de \(c.total / 60) min").rotulo(p, cor: apagadaNoEscuro, tamanho: 10.5)
                        }
                    }
                    .frame(maxWidth: 270, maxHeight: 270).aspectRatio(1, contentMode: .fit)
                    Spacer(minLength: 12)
                    VStack(spacing: 10) {
                        Button(sessao ? "Terminei a sessão" : temPasso || pedaco ? "Terminei este passo" : "Terminei") { loja.terminar(tudo: false) }
                            .buttonStyle(Pilula(cor: p.acento)).accessibilityIdentifier("crono-terminei")
                        HStack(spacing: 8) {
                            Button(c.pausadoCom == nil ? "Pausar" : "Continuar") { loja.pausar() }.buttonStyle(PilulaNoEscuro()).disabled(resta == 0).accessibilityIdentifier("crono-pausar")
                            Button("+5 min") { loja.maisCinco() }.buttonStyle(PilulaNoEscuro()).accessibilityIdentifier("crono-mais")
                        }
                        HStack(spacing: 24) {
                            if sessao || pedaco || temPasso { BotaoMiudo(texto: "concluir tudo", cor: apagadaNoEscuro) { loja.terminar(tudo: true) }.accessibilityIdentifier("crono-tudo") }
                            BotaoMiudo(texto: "parar", cor: apagadaNoEscuro) { loja.mudarCronometro(nil); loja.folhaDia = .agora(nil) }.accessibilityIdentifier("crono-parar")
                        }
                    }
                }
                .padding(.horizontal, 20).padding(.bottom, 8)
            }
            .sensoryFeedback(.success, trigger: c.resta() == 0)
        } else {
            AgoraTela(id: nil).background(p.fundo)
        }
    }
}

private struct AnelDePontos: View {
    @Environment(\.paleta) private var p
    let fracao: Double

    var body: some View {
        Canvas { g, t in
            let c = CGPoint(x: t.width / 2, y: t.height / 2), raio = min(t.width, t.height) / 2 - 6, acesos = Int((fracao * 60).rounded(.up))
            for i in 0..<60 {
                let a = Double(i) / 60 * 2 * .pi - .pi / 2, r: CGFloat = i % 5 == 0 ? 4.4 : 2.9
                g.fill(Path(ellipseIn: CGRect(x: c.x + cos(a) * raio - r, y: c.y + sin(a) * raio - r, width: r * 2, height: r * 2)), with: .color(i < acesos ? p.acento : clara.opacity(0.18)))
            }
        }
        .accessibilityHidden(true)
    }
}

struct SaidaTela: View {
    @Environment(Loja.self) private var loja
    @Environment(\.paleta) private var p
    let t: TarefaDoPlano
    @State var quebrando: Bool
    @State private var passo = ""
    @FocusState private var foco: Bool

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            if !quebrando {
                HStack(alignment: .lastTextBaseline, spacing: 12) {
                    Text("\(t.detalhe.postponed)").font(Fonte.sans(150, .ultraLight)).foregroundStyle(clara).padding(.vertical, -22)
                    Text(t.detalhe.postponed == 1 ? "vez\nadiada" : "vezes\nadiada").font(Fonte.sans(18)).foregroundStyle(apagadaNoEscuro)
                }
                .accessibilityElement(children: .combine).padding(.top, 44)
            }
            Spacer(minLength: 20)
            VStack(alignment: .leading, spacing: 10) {
                if quebrando {
                    Text("Qual é o primeiro passo de 10 minutos?").font(Fonte.sans(25, .medium)).tracking(-0.8).foregroundStyle(p.texto)
                    Text(t.tarefa.title).font(Fonte.sans(14.5)).foregroundStyle(p.dim)
                    TextField("", text: $passo, prompt: Text("abrir o arquivo e ler").foregroundStyle(p.apagado))
                        .font(Fonte.sans(17)).foregroundStyle(p.texto).focused($foco).submitLabel(.done).onSubmit(usar)
                        .padding(14).background(p.papel2, in: RoundedRectangle(cornerRadius: 14, style: .continuous)).accessibilityIdentifier("saida-passo")
                    Button("Usar este passo", action: usar).buttonStyle(Pilula(cor: p.acento)).disabled(vazio).opacity(vazio ? 0.45 : 1).accessibilityIdentifier("saida-usar")
                    Button("Voltar") { loja.folhaDia = .agora(t.id) }.buttonStyle(Pilula())
                } else {
                    Text(t.tarefa.title).font(Fonte.sans(25, .medium)).tracking(-0.8).foregroundStyle(p.texto).accessibilityIdentifier("saida-titulo")
                    Text("Adiar de novo não vai resolver. O que faz mais sentido?").font(Fonte.sans(14.5)).foregroundStyle(p.dim)
                    opcao("Fazer só um pedaço", "Um passo de 10 minutos", "saida-quebrar") { withAnimation(.smooth) { quebrando = true }; foco = true }
                    opcao("Marcar um horário", "\(loja.proximoHorario.texto), e ele avisa na hora", "saida-marcar") { loja.marcarHorario(t) }
                    opcao("Transformar em decisão", "Sim, não ou rever em um dia certo", "saida-decidir") { loja.virarDecisao(t) }
                    opcao("Desistir dela", "Sai da lista, sem culpa", "saida-desistir") { loja.desistir(t) }
                }
            }
            .padding(20).background(p.fundo, in: RoundedRectangle(cornerRadius: 28, style: .continuous))
        }
        .padding(.horizontal, 10).padding(.bottom, 10)
        .onAppear { passo = t.detalhe.nextStep; if quebrando { foco = true } }
    }

    private var vazio: Bool { passo.trimmingCharacters(in: .whitespaces).isEmpty }
    private func usar() { if !vazio { loja.quebrar(t, passo) } }

    private func opcao(_ titulo: String, _ texto: String, _ id: String, _ acao: @escaping () -> Void) -> some View {
        Button(action: acao) {
            VStack(alignment: .leading, spacing: 2) {
                Text(titulo).font(Fonte.sans(16, .medium)).foregroundStyle(p.texto)
                Text(texto).font(Fonte.sans(13)).foregroundStyle(p.dim)
            }
            .frame(maxWidth: .infinity, minHeight: 58, alignment: .leading).padding(.horizontal, 14).cartao(p, raio: 14)
        }
        .buttonStyle(Mola(escala: 0.97)).accessibilityIdentifier(id)
    }
}

struct DecisaoTela: View {
    @Environment(Loja.self) private var loja
    @Environment(\.paleta) private var p
    let t: TarefaDoPlano
    @State private var valor = 200

    var body: some View {
        let compra = t.tarefa.title.lowercased().hasPrefix("comprar")
        VStack(alignment: .leading, spacing: 0) {
            TopoDia(rotulo: "decidir · 5 min", titulo: t.tarefa.title, texto: "Isto não é tarefa, é uma decisão. Escolha uma e tire da cabeça.")
            if compra {
                VStack(alignment: .leading, spacing: 8) {
                    Text("até quanto").rotulo(p, tamanho: 10.5)
                    HStack {
                        Button { valor = max(50, valor - 50) } label: { Image(systemName: "minus").frame(width: 48, height: 48).overlay(Circle().strokeBorder(p.texto, lineWidth: 1.5)) }.accessibilityLabel("Menos 50 reais")
                        Text("R$ \(valor)").font(Fonte.sans(48, .light)).tracking(-2).monospacedDigit().contentTransition(.numericText(value: Double(valor))).frame(maxWidth: .infinity).accessibilityIdentifier("decisao-valor")
                        Button { valor += 50 } label: { Image(systemName: "plus").frame(width: 48, height: 48).overlay(Circle().strokeBorder(p.texto, lineWidth: 1.5)) }.accessibilityLabel("Mais 50 reais")
                    }
                    .foregroundStyle(p.texto).buttonStyle(Mola()).animation(.smooth(duration: 0.2), value: valor)
                    if !loja.dinheiro.contas.isEmpty { cabe }
                }
                .padding(20).cartao(p, raio: 24).padding(.top, 22)
            }
            Spacer(minLength: 16)
            VStack(spacing: 10) {
                Button(compra ? "Comprar até R$ \(valor)" : "Sim, vou fazer") { if compra { loja.comprarAte(t, reais: valor) } else { loja.decidirFazer(t) } }
                    .buttonStyle(Pilula(cor: p.acento)).accessibilityIdentifier("decisao-sim")
                HStack(spacing: 8) {
                    Button(compra ? "Não comprar" : "Não fazer") { loja.desistir(t, compra ? "decidido: não comprar" : "decidido: não fazer") }.buttonStyle(Pilula()).accessibilityIdentifier("decisao-nao")
                    Button("Rever dia 5") { loja.reverDiaCinco(t) }.buttonStyle(Pilula()).accessibilityIdentifier("decisao-rever")
                }
            }
        }
        .padding(.horizontal, 20).padding(.bottom, 12)
    }

    private var cabe: some View {
        let sobra = loja.dinheiro.prever(hoje: loja.diaAtual()).saldoCents, depois = sobra - valor * 100
        return VStack(alignment: .leading, spacing: 8) {
            Tracos(fracao: sobra > 0 ? min(1, Double(valor * 100) / Double(sobra)) : 1)
            Text(depois >= 0 ? "Cabe no mês. Pela previsão sobram \(reais(sobra)); comprando, \(reais(depois))." : "Não cabe: passa \(reais(-depois)) do saldo previsto para o fim do mês.")
                .font(Fonte.sans(14)).foregroundStyle(p.dim).accessibilityIdentifier("decisao-cabe")
        }
        .padding(.top, 8)
    }
}

struct RotinaTela: View {
    @Environment(Loja.self) private var loja
    @Environment(\.paleta) private var p
    let t: TarefaDoPlano

    var body: some View {
        let passos = t.detalhe.steps, atual = t.item.pronta ? t.detalhe.step + 1 : t.detalhe.step
        VStack(alignment: .leading, spacing: 0) {
            TopoDia(rotulo: t.tarefa.recurrence == nil ? "em passos" : "rotina", titulo: t.tarefa.title, texto: dica(passos, atual))
            VStack(spacing: 0) {
                ForEach(Array(passos.enumerated()), id: \.offset) { i, passo in
                    HStack(spacing: 14) {
                        Text(i < atual ? "✓" : "\(i + 1)").font(Fonte.mono(13, .medium)).foregroundStyle(i == atual ? p.noAcento : p.texto)
                            .frame(width: 32, height: 32).background(i == atual ? p.acento : i < atual ? p.chip : .clear, in: Circle()).overlay(Circle().strokeBorder(i == atual ? p.acento : p.linha2, lineWidth: 1.5))
                        VStack(alignment: .leading, spacing: 2) {
                            Text(passo.title).font(Fonte.sans(17, .medium)).foregroundStyle(i < atual ? p.apagado : p.texto)
                            Text(passo.wait ? "O app espera por você" : "Você faz").font(Fonte.sans(13)).foregroundStyle(p.dim)
                        }
                        Spacer()
                        Text("\(passo.minutes) min").font(Fonte.mono(12)).foregroundStyle(p.dim)
                    }
                    .padding(.vertical, 13).accessibilityElement(children: .combine)
                    .overlay(alignment: .bottom) { Rectangle().fill(p.linha).frame(height: 1) }
                }
            }
            .padding(.top, 20)
            Spacer(minLength: 16)
            Button(t.esperaAte != nil ? "Já acabou" : "Fiz: \(t.passo?.title.lowercased() ?? "concluir")") { loja.avancarRotina(t) }
                .buttonStyle(Pilula(cor: p.acento)).accessibilityIdentifier("rotina-ok")
        }
        .padding(.horizontal, 20).padding(.bottom, 12)
    }

    private func dica(_ passos: [Passo], _ atual: Int) -> String {
        if let fim = t.esperaAte {
            let l = partesLocais(fim, offsetLocal())
            return "Pode ir. Aviso às \(horaCurta(l.hora * 60 + l.minuto))."
        }
        return atual >= passos.count - 1 ? "É o último passo." : "Agora são só \(t.item.minutes) minutos."
    }
}

struct FecharDiaTela: View {
    @Environment(Loja.self) private var loja
    @Environment(\.paleta) private var p
    @State private var destinos: [Tarefa.ID: DestinoDoDia] = [:]

    var body: some View {
        let feitas = loja.plano.feitas, sobras = loja.sobras, fechado = loja.plano.guardado?.closedAt != nil
        VStack(spacing: 0) {
            ScrollView {
                VStack(alignment: .leading, spacing: 0) {
                    TopoDia(rotulo: diaEHora(loja.contexto().agora), titulo: "Fechar o dia", texto: fechado ? "" : resumo(feitas.count, sobras.count))
                    if fechado {
                        Text("Dia fechado.\nBoa noite.").font(Fonte.serifa(34)).foregroundStyle(p.texto).padding(.top, 40).accessibilityIdentifier("dia-fechado")
                    } else {
                        ForEach(feitas) { t in
                            Text(t.title).font(Fonte.sans(16)).strikethrough().foregroundStyle(p.apagado).frame(maxWidth: .infinity, alignment: .leading).padding(.vertical, 9)
                        }
                        .padding(.top, 8)
                        ForEach(sobras) { t in
                            VStack(alignment: .leading, spacing: 9) {
                                Text(t.tarefa.title).font(Fonte.sans(17, .medium)).foregroundStyle(p.texto)
                                Segmento(opcoes: [(DestinoDoDia.amanha, "amanhã"), t.tarefa.recurrence == nil ? (.tirar, "tirar da lista") : (.deixar, "deixar")], atual: destinos[t.id] ?? .amanha, prefixo: "destino-\(t.tarefa.title)") { destinos[t.id] = $0 }
                            }
                            .padding(.vertical, 13).overlay(alignment: .bottom) { Rectangle().fill(p.linha).frame(height: 1) }
                        }
                    }
                }
                .padding(.horizontal, 22)
            }
            .scrollIndicators(.hidden)
            if !fechado {
                Button("Fechar o dia") { loja.fecharDia(Dictionary(uniqueKeysWithValues: sobras.map { ($0.id, destinos[$0.id] ?? .amanha) })) }
                    .buttonStyle(Pilula(cheia: true)).accessibilityIdentifier("dia-fechar").padding(.horizontal, 18).padding(.vertical, 12)
            }
        }
    }

    private func resumo(_ feitas: Int, _ sobras: Int) -> String {
        "\(feitas) feita\(feitas == 1 ? "" : "s"). " + (sobras == 0 ? "Não sobrou nada." : sobras == 1 ? "Decida o que fazer com a que sobrou." : "Decida o que fazer com as \(sobras) que sobraram.")
    }
}

struct CamposDoPlano: View {
    @Environment(Loja.self) private var loja
    @Environment(\.paleta) private var p
    let t: Tarefa
    @State private var d: Detalhe?
    @State private var passos: [Passo] = []

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            if let d {
                Campo(rotulo: "leva") {
                    FluxoChips { ForEach([5, 10, 25, 45], id: \.self) { m in Chip(texto: "\(m) min", ligado: d.minutes == m, id: "leva-\(m)") { mudar { $0.minutes = $0.minutes == m ? nil : m } } } }
                }
                Campo(rotulo: "lugar") {
                    FluxoChips { ForEach([(Lugar.trabalho, "trabalho"), (.casa, "casa"), (.qualquer, "qualquer")], id: \.0) { v, nome in Chip(texto: nome, ligado: d.place == v, id: "lugar-\(nome)") { mudar { $0.place = $0.place == v ? nil : v } } } }
                }
                Campo(rotulo: "tipo", centro: true) {
                    Segmento(opcoes: [(TipoDeTarefa.fazer, "fazer"), (.sessao, "sessão"), (.decidir, "decidir")], atual: d.kind, prefixo: "tipo") { v in mudar { $0.kind = v } }
                }
                Campo(rotulo: "passos") { editor }
            }
        }
        .onAppear { let lido = loja.detalhe(t); d = lido; passos = lido.steps }
        .onDisappear(perform: gravarPassos)
    }

    private var editor: some View {
        VStack(alignment: .leading, spacing: 6) {
            ForEach(passos.indices, id: \.self) { i in
                HStack(spacing: 6) {
                    TextField("passo", text: Binding(get: { i < passos.count ? passos[i].title : "" }, set: { if i < passos.count { passos[i].title = String($0.prefix(200)) } }))
                        .font(Fonte.sans(14)).foregroundStyle(p.texto).padding(.horizontal, 10).frame(minHeight: 36).background(p.papel2, in: RoundedRectangle(cornerRadius: 9)).accessibilityIdentifier("passo-\(i)")
                    Chip(texto: "\(passos[i].minutes) min", id: "passo-min-\(i)", rotulo: "Duração do passo, \(passos[i].minutes) minutos") { passos[i].minutes = Self.seguinte(passos[i].minutes) }
                    Chip(texto: "espera", ligado: passos[i].wait, id: "passo-espera-\(i)") { passos[i].wait.toggle() }
                    Button { passos.remove(at: i) } label: { Image(systemName: "xmark").font(.system(size: 11)).foregroundStyle(p.dim).frame(width: 30, height: 36) }.accessibilityLabel("Remover passo")
                }
            }
            FluxoChips {
                if passos.count < 12 { Chip(texto: "+ passo", id: "passo-novo") { passos.append(Passo("", 10)) } }
                if passos.isEmpty, t.title.lowercased().contains("roupa") {
                    Chip(texto: "usar passos da máquina", id: "passos-roupa") { passos = [Passo("Ligar a máquina", 5), Passo("Batendo", 50, espera: true), Passo("Estender", 10)]; gravarPassos() }
                }
            }
        }
    }

    private static func seguinte(_ m: Int) -> Int { let o = [5, 10, 15, 25, 45, 50, 60, 90]; return o.first { $0 > m } ?? 5 }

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
