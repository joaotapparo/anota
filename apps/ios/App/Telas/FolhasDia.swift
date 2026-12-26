import AnotaKit
import SwiftUI

private struct AbasDia: View {
    @Environment(Loja.self) private var loja
    let atual: Int

    var body: some View {
        HStack(spacing: 8) {
            Op(texto: "e agora?", ligado: atual == 0, id: "dia-aba-agora") { loja.folha = .agora(nil) }
            Op(texto: "seu dia", ligado: atual == 1, id: "dia-aba-plano") { loja.folha = .plano }
            Op(texto: "fechar o dia", ligado: atual == 2, id: "dia-aba-fechar") { loja.folha = .fechar }
        }
        .padding(.top, 16).padding(.bottom, 4)
    }
}

struct FolhaAgora: View {
    @Environment(Loja.self) private var loja
    let id: Tarefa.ID?
    @State private var escolhida: Int?

    var body: some View {
        let c = loja.contexto(), folga = c.folga(), t = loja.plano[id] ?? loja.sugestao, fim = c.agora >= ContextoDoDia.fimDoDia
        VStack(alignment: .leading, spacing: 0) {
            FTopo(texto: "plano do dia")
            AbasDia(atual: 0)
            Mono("\(horaCheia(c.agora)) · \(fim ? "fim do dia" : folga.minutos == 0 ? "em compromisso" : "livre até \(horaCheia(folga.ate))")").padding(.top, 14)
            if let t {
                FTitulo(texto: t.tarefa.title, id: "agora-titulo").padding(.top, -10)
                if !t.chamada.isEmpty { Text(t.chamada).font(Fonte.serifa(24)).foregroundStyle(Cor.papelClaro).padding(.top, 8) }
                FTexto(porque(t, folga.ate))
                pe(t, folga.minutos)
            } else {
                Vazio(texto: fim ? "por hoje chega" : "nada que caiba agora")
                FTexto(fim ? "Feche o dia e vá descansar." : "Aproveite a folga. A próxima aparece depois.").padding(.top, -20)
                FPe { Botao(texto: fim ? "Fechar o dia" : "Ver seu dia", cheio: true) { loja.folha = fim ? .fechar : .plano } }
            }
        }
        .animation(.smooth(duration: 0.3), value: t?.id)
        .onChange(of: t?.id) { escolhida = nil }
    }

    private func porque(_ t: TarefaDoPlano, _ ate: Int) -> String {
        let evento = loja.compromissos.first { $0.intervalo.de == ate }.map { " Cabe antes: \($0.titulo), às \(horaCheia(ate))." } ?? ""
        return loja.motivos(t).joined(separator: ". ") + "." + evento
    }

    @ViewBuilder private func pe(_ t: TarefaDoPlano, _ livre: Int) -> some View {
        let decidir = t.detalhe.kind == .decidir, minutos = escolhida ?? (t.item.minutes <= 10 ? 10 : t.item.minutes <= 25 ? 25 : 45)
        if !decidir {
            HStack(spacing: 8) { ForEach([10, 25, 45], id: \.self) { m in Op(texto: "\(m) min", ligado: minutos == m, id: "minutos-\(m)") { escolhida = m } } }.padding(.top, 10)
            if livre > 0, minutos > livre { Mono("você tem só \(livre) min livres", 11).padding(.top, 10) }
        }
        FPe { Pil(texto: decidir ? "Decidir agora" : "Começar", icone: decidir ? "arrow.right" : "play.fill", nota: decidir ? "" : "\(minutos) min", id: "agora-comecar") { if decidir { loja.folha = .decisao(t.id) } else { loja.comecar(t.tarefa, minutos: minutos) } } }
        HStack(spacing: 10) {
            Botao(texto: "Não agora", id: "agora-nao") { loja.agoraNao(t) }
            if t.detalhe.steps.isEmpty { Botao(texto: "Quebrar", id: "agora-quebrar") { loja.folha = .saida(t.id, quebrar: true) } } else { Botao(texto: "Ver passos", id: "agora-passos") { loja.folha = .rotina(t.id) } }
        }
        .padding(.top, 10)
    }
}

struct FolhaPlano: View {
    @Environment(Loja.self) private var loja
    private struct Item: Identifiable { var id: String; var em: Int; var encaixe: Encaixe?; var evento: Compromisso? }

    var body: some View {
        let dia = loja.doDia, agora = loja.agoraMinuto, abertas = dia.compactMap { loja.plano[$0.id] }
        let itens = (dia.map { Item(id: $0.id, em: $0.em < 0 ? -1 : $0.em, encaixe: $0) } + loja.compromissos.filter { $0.intervalo.ate > agora }.map { Item(id: $0.id, em: $0.intervalo.de, evento: $0) }).sorted { $0.em < $1.em }
        VStack(alignment: .leading, spacing: 0) {
            FTopo(texto: "plano do dia")
            AbasDia(atual: 1)
            FTexto(resumo(abertas, dia, agora))
            ForEach(itens) { i in if let e = i.encaixe { linha(e) } else if let c = i.evento { evento(c) } }
            if loja.agenda.podePedir {
                FLinha(titulo: "Usar minha agenda", nota: "Para achar tempo livre. Nada sai do iPhone") { EmptyView() } depois: { Op(texto: "permitir", id: "plano-agenda") { loja.pedirAgenda() } }
            }
            FPe {
                Pil(texto: loja.aceito ? "Plano aceito" : "Aceitar o plano", icone: "checkmark", id: "plano-aceitar", ligada: !loja.aceito && !abertas.isEmpty) {
                    loja.aceitarPlano()
                    loja.proximaId = abertas.first?.id
                }
            }
        }
    }

    private func resumo(_ abertas: [TarefaDoPlano], _ dia: [Encaixe], _ agora: Int) -> String {
        if dia.isEmpty { return agora >= ContextoDoDia.fimDoDia ? "Por hoje chega. Amanhã tem outro plano." : "Nada para encaixar agora." }
        if abertas.isEmpty { return "Plano cumprido." }
        return "\(abertas.count == 1 ? "Uma coisa" : "\(abertas.count) coisas"), \(duracao(abertas.reduce(0) { $0 + $1.item.minutes })) no total. O resto espera."
    }

    private func evento(_ c: Compromisso) -> some View {
        FLinha(titulo: c.titulo, nota: "até \(horaCheia(c.intervalo.ate))", fraca: true) { Mono(horaCheia(c.intervalo.de)).frame(width: 54, alignment: .leading) } depois: { Mono("agenda", 11) }
    }

    private func linha(_ d: Encaixe) -> some View {
        let t = loja.plano[d.id], feita = loja.plano.feitas.first { $0.id == d.id }
        return HStack(spacing: 0) {
            Button { if let t { loja.folha = !t.detalhe.steps.isEmpty ? .rotina(t.id) : t.detalhe.kind == .decidir ? .decisao(t.id) : .agora(t.id) } } label: {
                FLinha(titulo: t?.tarefa.title ?? feita?.title ?? "", nota: t.map { loja.motivos($0).prefix(2).joined(separator: ". ") + "." } ?? "", riscada: feita != nil) {
                    Mono(feita != nil ? "feita" : d.em < 0 ? "–" : horaCheia(d.em), cor: Cor.papelClaro, peso: .medium).frame(width: 54, alignment: .leading)
                } depois: { EmptyView() }
            }
            .buttonStyle(.plain).disabled(t == nil).accessibilityIdentifier("plano-abrir-\(t?.tarefa.title ?? "")")
            if let t { Op(texto: "trocar", rotulo: "Trocar \(t.tarefa.title)") { loja.trocar(t.id) } }
        }
        .overlay(alignment: .bottom) { Regua() }
        .accessibilityElement(children: .contain).accessibilityIdentifier("plano-item")
    }
}

struct FolhaFechar: View {
    @Environment(Loja.self) private var loja
    @State private var destinos: [Tarefa.ID: DestinoDoDia] = [:]

    var body: some View {
        let h = loja.painel.hoje, sobras = loja.sobras, fechado = loja.plano.guardado?.closedAt != nil
        VStack(alignment: .leading, spacing: 0) {
            FTopo(texto: "plano do dia")
            AbasDia(atual: 2)
            HStack(alignment: .lastTextBaseline, spacing: 12) {
                FNumero(texto: "\(h.feitas.count)")
                Mono("de \(h.total) feitas")
            }
            if fechado {
                Text("dia fechado, boa noite").font(Fonte.serifa(28)).foregroundStyle(Cor.papelClaro).padding(.vertical, 24).accessibilityIdentifier("dia-fechado")
                FPe { Botao(texto: "Fechar", cheio: true) { loja.folha = nil } }
            } else {
                FTexto(sobras.isEmpty ? "Não sobrou nada." : sobras.count == 1 ? "Decida o que fazer com a que sobrou." : "Decida o que fazer com as \(sobras.count) que sobraram.")
                ForEach(sobras) { t in
                    let fim: DestinoDoDia = t.tarefa.recurrence == nil ? .tirar : .deixar, atual = destinos[t.id] ?? .amanha
                    FLinha(titulo: t.tarefa.title, nota: t.tarefa.atrasada ? "atrasada desde \(nomeDoDia(diasAte(t.tarefa)))" : duracao(t.item.minutes), alerta: t.tarefa.atrasada) { EmptyView() } depois: {
                        HStack(spacing: 6) {
                            Op(texto: "amanhã", ligado: atual == .amanha, id: "destino-\(t.tarefa.title)-amanhã") { destinos[t.id] = .amanha }
                            Op(texto: fim == .tirar ? "largar" : "deixar", ligado: atual == fim, id: "destino-\(t.tarefa.title)-largar") { destinos[t.id] = fim }
                        }
                    }
                }
                FPe { Botao(texto: "Fechar o dia", cheio: true, id: "dia-fechar") { loja.fecharDia(Dictionary(uniqueKeysWithValues: sobras.map { ($0.id, destinos[$0.id] ?? .amanha) })) } }
            }
        }
    }
}

struct FolhaSaida: View {
    @Environment(Loja.self) private var loja
    @Environment(\.tom) private var tom
    let t: TarefaDoPlano
    let quebrando: Bool
    @State private var passo = ""
    @FocusState private var foco: Bool

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            if quebrando {
                FTopo(texto: "quebrar em passos")
                FTitulo(texto: t.tarefa.title)
                FTexto("Qual é o primeiro passo de 10 minutos?")
                TextField("", text: $passo, prompt: Text("abrir o arquivo e ler").foregroundStyle(tom.apoio)).font(Fonte.sans(17)).foregroundStyle(tom.texto).focused($foco).submitLabel(.done).onSubmit(usar)
                    .frame(minHeight: 48).overlay(alignment: .bottom) { Regua() }.accessibilityIdentifier("saida-passo")
                FPe { Pil(texto: "Usar este passo", icone: "checkmark", nota: "10 min", id: "saida-usar", ligada: !vazio, acao: usar) }
            } else {
                FTopo(texto: "adiada \(plural(t.detalhe.postponed, "vez", "vezes"))")
                FTitulo(texto: t.tarefa.title, id: "saida-titulo")
                FTexto("Adiar de novo não vai resolver. O que faz mais sentido?")
                opcao("quebrar", "Fazer só um pedaço", "Um passo de 10 minutos já conta") { loja.folha = .saida(t.id, quebrar: true) }
                opcao("marcar", "Marcar um horário", "\(loja.proximoHorario.texto), com aviso na hora") { loja.marcarHorario(t) }
                opcao("decidir", "Transformar em decisão", "Sim, não ou rever em um dia certo") { loja.virarDecisao(t) }
                opcao("desistir", "Desistir dela", "Sai da lista, sem culpa") { loja.desistir(t) }
            }
        }
        .onAppear { passo = t.detalhe.nextStep; if quebrando { foco = true } }
        .onChange(of: quebrando) { _, q in foco = q }
    }

    private var vazio: Bool { passo.trimmingCharacters(in: .whitespaces).isEmpty }
    private func usar() { if !vazio { foco = false; loja.quebrar(t, passo) } }

    private func opcao(_ k: String, _ titulo: String, _ nota: String, _ acao: @escaping () -> Void) -> some View {
        Button(action: acao) { FLinha(titulo: titulo, nota: nota) { Mono(k).frame(width: 68, alignment: .leading) } depois: { EmptyView() } }.buttonStyle(.plain).accessibilityIdentifier("saida-\(k)")
    }
}

struct FolhaDecisao: View {
    @Environment(Loja.self) private var loja
    let t: TarefaDoPlano
    @State private var valor = 200

    var body: some View {
        let compra = t.tarefa.title.lowercased().hasPrefix("comprar")
        VStack(alignment: .leading, spacing: 0) {
            FTopo(texto: "decidir · 5 min")
            FTitulo(texto: t.tarefa.title)
            FTexto("Isto não é tarefa, é uma decisão. Escolha uma e tire da cabeça.")
            if compra {
                HStack(alignment: .center, spacing: 10) {
                    FNumero(texto: "\(valor)", id: "decisao-valor")
                    Mono("reais,\nno máximo")
                    Spacer()
                    Redondo(texto: "−50", rotulo: "Menos 50 reais") { valor = max(50, valor - 50) }
                    Redondo(texto: "+50", rotulo: "Mais 50 reais") { valor += 50 }
                }
                if !loja.dinheiro.contas.isEmpty { cabe }
            }
            FPe { Pil(texto: compra ? "Comprar até R$ \(valor)" : "Sim, vou fazer", icone: "checkmark", id: "decisao-sim") { if compra { loja.comprarAte(t, reais: valor) } else { loja.decidirFazer(t) } } }
            HStack(spacing: 10) {
                Botao(texto: compra ? "Não comprar" : "Não fazer", id: "decisao-nao") { loja.desistir(t, compra ? "decidido: não comprar" : "decidido: não fazer") }
                Botao(texto: "Rever dia 5", id: "decisao-rever") { loja.reverDiaCinco(t) }
            }
            .padding(.top, 10)
        }
    }

    private var cabe: some View {
        let sobra = loja.dinheiro.prever(hoje: loja.diaAtual()).saldoCents, depois = sobra - valor * 100
        return VStack(alignment: .leading, spacing: 0) {
            Tracinhos(fracao: sobra > 0 ? Double(valor * 100) / Double(sobra) : 1, n: 28, cor: depois < 0 ? Tom.escuro.alerta : nil).padding(.top, 8)
            FTexto(depois >= 0 ? "Cabe no mês. Pela previsão sobram \(comReais(sobra)); comprando, \(comReais(depois))." : "Não cabe: passa \(comReais(-depois)) do saldo previsto para o fim do mês.").accessibilityIdentifier("decisao-cabe")
        }
    }
}

struct FolhaRotina: View {
    @Environment(Loja.self) private var loja
    let t: TarefaDoPlano

    var body: some View {
        let passos = t.detalhe.steps, atual = t.item.pronta ? t.detalhe.step + 1 : t.detalhe.step
        VStack(alignment: .leading, spacing: 0) {
            FTopo(texto: t.tarefa.recurrence == nil ? "em passos" : "rotina")
            FTitulo(texto: t.tarefa.title)
            FTexto(dica(passos, atual))
            ForEach(Array(passos.enumerated()), id: \.offset) { i, passo in
                FLinha(titulo: passo.title, nota: passo.wait ? "O app espera por você" : "Você faz", riscada: i < atual) {
                    Mono("passo \(i + 1)", cor: i == atual ? Cor.papelClaro : nil, peso: i == atual ? .medium : .regular).frame(width: 68, alignment: .leading)
                } depois: { Mono("\(passo.minutes) min") }
                .accessibilityElement(children: .combine)
            }
            FPe { Pil(texto: t.esperaAte != nil ? "Já acabou" : "Fiz: \(t.passo?.title.lowercased() ?? "concluir")", icone: "checkmark", id: "rotina-ok") { loja.avancarRotina(t) } }
        }
    }

    private func dica(_ passos: [Passo], _ atual: Int) -> String {
        if let fim = t.esperaAte {
            let l = partesLocais(fim, offsetLocal())
            return "Pode ir. Aviso às \(horaCheia(l.hora * 60 + l.minuto))."
        }
        return atual >= passos.count - 1 ? "É o último passo." : "Agora são só \(t.item.minutes) minutos."
    }
}
