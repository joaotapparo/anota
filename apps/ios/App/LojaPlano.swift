import ActivityKit
import AnotaKit
import Foundation
import SwiftUI
import UserNotifications

struct Cronometro: Codable, Equatable {
    var id: Tarefa.ID
    var titulo: String
    var passo: String
    var total: Int
    var fim: Date
    var pausadoCom: Int?

    func resta(_ agora: Date = .now) -> Int { pausadoCom ?? max(0, Int(fim.timeIntervalSince(agora).rounded(.up))) }

    private static let chave = "anota.cronometro"
    static func ler() -> Cronometro? { UserDefaults.standard.data(forKey: chave).flatMap { try? JSONDecoder().decode(Cronometro.self, from: $0) } }
    static func gravar(_ c: Cronometro?) { UserDefaults.standard.set(c.flatMap { try? JSONEncoder().encode($0) }, forKey: chave) }
}

func horaCurta(_ m: Int) -> String { "\(m / 60)h" + (m % 60 == 0 ? "" : String(format: "%02d", m % 60)) }

extension Loja {
    private static let contextoFixo: (Int, Bool)? = {
        let a = ProcessInfo.processInfo.arguments
        guard let i = a.firstIndex(of: "-anota-contexto"), i + 1 < a.count else { return nil }
        let partes = a[i + 1].split(separator: ",").compactMap { Int($0) }
        return partes.count == 2 ? (partes[0], partes[1] == 1) : nil
    }()

    func contexto(em minuto: Int? = nil) -> ContextoDoDia {
        let l = partesLocais(agoraMs(), offsetLocal())
        let (agora, util) = Self.contextoFixo ?? (l.hora * 60 + l.minuto, (1...5).contains(l.diaSemana))
        return ContextoDoDia(agora: minuto ?? agora, util: util, eventos: compromissos.map(\.intervalo))
    }

    var agoraMinuto: Int { contexto().agora }

    var proxima: Tarefa? {
        let abertas = painel.hoje.abertas
        if let t = abertas.first(where: { $0.id == proximaId }) { return t }
        let agora = agoraMinuto
        let comHora = painel.hoje.hoje.filter { (minutoDe($0) ?? -1) >= agora }.min { (minutoDe($0) ?? 0) < (minutoDe($1) ?? 0) }
        return comHora ?? abertas.first { aceito && plano.guardado?.taskIds.contains($0.id) == true } ?? abertas.first
    }

    func trocarProxima() {
        let l = painel.hoje.abertas
        guard l.count > 1, let i = l.firstIndex(where: { $0.id == proxima?.id }) else { return }
        withAnimation(.smooth(duration: 0.35)) { proximaId = l[(i + 1) % l.count].id }
    }

    var aceito: Bool { plano.guardado?.acceptedAt != nil }

    private var candidatas: [ItemDoPlano] { plano.tarefas.map(\.item).filter { !foraDoPlano.contains($0.id) } }

    var doDia: [Encaixe] {
        guard aceito, let ids = plano.guardado?.taskIds else { return contexto().planejar(candidatas) }
        let horas = Dictionary(uniqueKeysWithValues: contexto().planejar(plano.tarefas.map(\.item).filter { ids.contains($0.id) }).map { ($0.id, $0.em) })
        let feitas = Set(plano.feitas.map(\.id)), vivas = Set(plano.tarefas.map(\.id))
        return ids.filter { feitas.contains($0) || vivas.contains($0) }.map { Encaixe(id: $0, em: horas[$0] ?? -1) }
    }

    var sugestao: TarefaDoPlano? { plano[contexto().eAgora(plano.tarefas.map(\.item), plano: aceito ? plano.guardado?.taskIds ?? [] : doDia.map(\.id))] }

    var sobras: [TarefaDoPlano] {
        let ids = aceito ? plano.guardado?.taskIds ?? [] : []
        let amanha = somaDias(inicioDoDiaLocal(agoraMs(), offsetLocal()), 1, offsetLocal())
        return plano.tarefas.filter { t in (ids.contains(t.id) || t.item.atraso != nil) && (t.detalhe.hiddenUntil.flatMap(doIso) ?? 0) < amanha }
    }

    func motivos(_ t: TarefaDoPlano) -> [String] {
        var m: [String] = []
        if t.item.pronta { m.append("A espera acabou") }
        if let a = t.item.atraso { m.append(a == 0 ? "É para hoje" : a == 1 ? "Era para ontem" : "Atrasada \(a) dias") }
        if t.detalhe.postponed > 1 { m.append("Adiada \(t.detalhe.postponed) vezes") }
        m.append("Leva \(t.item.minutes) min")
        return m
    }

    func pedirAgenda() {
        Task {
            _ = await agenda.pedir()
            lerAgenda()
        }
    }

    func aceitarPlano() {
        let ids = doDia.map(\.id), dia = plano.dia
        guard !ids.isEmpty else { return }
        agir { [self] in
            try await repo.guardarPlano(dia) { p, agora in p.taskIds = ids; p.acceptedAt = agora }
            avisar("✓", "plano aceito") { [weak self] in self?.agir { [weak self] in _ = try await self?.repo.guardarPlano(dia) { p, _ in p.acceptedAt = nil } } }
        }
    }

    func trocar(_ id: Tarefa.ID) {
        let ids = doDia.map(\.id), antes = foraDoPlano, estavaAceito = aceito, dia = plano.dia
        foraDoPlano.insert(id)
        if !plano.tarefas.contains(where: { !foraDoPlano.contains($0.id) && !ids.contains($0.id) && !$0.item.escondida }) { foraDoPlano = [id] }
        if estavaAceito {
            let feitas = ids.filter { i in plano.feitas.contains { $0.id == i } }
            let novos = feitas + contexto().planejar(candidatas).map(\.id).prefix(max(0, 3 - feitas.count))
            agir { [self] in try await repo.guardarPlano(dia) { p, _ in p.taskIds = novos } }
        }
        avisar("→", "trocada") { [weak self] in
            self?.foraDoPlano = antes
            if estavaAceito { self?.agir { [weak self] in _ = try await self?.repo.guardarPlano(dia) { p, _ in p.taskIds = ids } } }
        }
    }

    private func voltarDetalhe(_ d: Detalhe) -> () -> Void {
        { [weak self] in self?.agir { [weak self] in try await self?.repo.restaurarDetalhe(d) } }
    }

    func agoraNao(_ t: TarefaDoPlano) {
        agir { [self] in
            if let i = ProcessInfo.processInfo.arguments.firstIndex(of: "-anota-adiadas"), let n = Int(ProcessInfo.processInfo.arguments[i + 1]) { try await repo.mudarDetalhe(t.id) { $0.postponed = n } }
            let d = try await repo.contarAdiada(t.id, esconderPor: 180)
            if d.postponed >= 3 {
                folha = .saida(t.id, quebrar: false)
            } else {
                folha = .agora(nil)
                avisar("→", "fica para depois", desfazer: voltarDetalhe(t.detalhe))
            }
        }
    }

    func quebrar(_ t: TarefaDoPlano, _ passo: String) {
        agir { [self] in
            try await repo.quebrar(t.id, passo: passo)
            folha = .agora(t.id)
            avisar("✓", "virou 10 minutos", desfazer: voltarDetalhe(t.detalhe))
        }
    }

    var proximoHorario: (texto: String, iso: String) {
        let off = offsetLocal(), inicio = inicioDoDiaLocal(agoraMs(), off), hoje = agoraMs() < inicio + 1050 * msMinuto
        return (hoje ? "Hoje, 18h" : "Amanhã, 18h", paraIso(somaDias(inicio, hoje ? 0 : 1, off) + 1080 * msMinuto))
    }

    func marcarHorario(_ t: TarefaDoPlano) {
        let (texto, iso) = proximoHorario, anterior = t.tarefa
        agir { [self] in
            try await repo.agendar(t.id, dueAt: iso)
            try await repo.destravar(t.id)
            folha = .agora(nil)
            avisar("→", texto.lowercased()) { [weak self] in
                self?.agir { [weak self] in
                    try await self?.repo.restaurar(anterior)
                    try await self?.repo.restaurarDetalhe(t.detalhe)
                }
            }
        }
    }

    func virarDecisao(_ t: TarefaDoPlano) {
        agir { [self] in
            try await repo.virarDecisao(t.id)
            folha = .decisao(t.id)
        }
    }

    func desistir(_ t: TarefaDoPlano, _ texto: String = "saiu da lista") {
        let anterior = t.tarefa
        agir { [self] in
            try await repo.excluir(t.id)
            folha = .agora(nil)
            avisar("×", texto) { [weak self] in self?.agir { [weak self] in try await self?.repo.restaurar(anterior) } }
        }
    }

    func comprarAte(_ t: TarefaDoPlano, reais valor: Int) {
        let anterior = t.tarefa
        let nome = t.tarefa.title.replacing(#/^comprar\s+(?:um|uma|uns|umas|o|a|os|as)?\s*/#.ignoresCase(), with: "")
        agir { [self] in
            let item = try await repo.anotarCompra(nome.isEmpty ? t.tarefa.title : nome, "até R$ \(valor)")
            try await repo.concluir(t.id)
            folha = .agora(nil)
            avisar("✓", "na lista · até R$ \(valor)") { [weak self] in
                self?.agir { [weak self] in
                    try await self?.repo.excluirCompra(item.id)
                    try await self?.repo.restaurar(anterior)
                }
            }
        }
    }

    func decidirFazer(_ t: TarefaDoPlano) {
        agir { [self] in
            try await repo.mudarDetalhe(t.id) { d in d.kind = .fazer; d.minutes = nil }
            folha = .agora(t.id)
            avisar("✓", "decidido: fazer", desfazer: voltarDetalhe(t.detalhe))
        }
    }

    func reverDiaCinco(_ t: TarefaDoPlano) {
        let off = offsetLocal(), l = partesLocais(agoraMs(), off), anterior = t.tarefa
        let iso = paraIso(localParaMs(ano: l.ano, mes: l.dia < 5 ? l.mes : l.mes + 1, dia: 5, offsetMin: off))
        agir { [self] in
            try await repo.agendar(t.id, dueAt: iso)
            try await repo.destravar(t.id)
            folha = .agora(nil)
            avisar("→", "volta no dia 5") { [weak self] in
                self?.agir { [weak self] in
                    try await self?.repo.restaurar(anterior)
                    try await self?.repo.restaurarDetalhe(t.detalhe)
                }
            }
        }
    }

    func avancarRotina(_ t: TarefaDoPlano) {
        let anterior = t.tarefa
        agir { [self] in
            if t.esperaAte != nil {
                try await repo.mudarDetalhe(t.id) { $0.waitUntil = paraIso(agoraMs()) }
                return
            }
            let acabou = try await repo.avancarPasso(t.id)
            folha = acabou ? .agora(nil) : .rotina(t.id)
            avisar("✓", acabou ? "rotina feita" : "passo feito") { [weak self] in
                self?.agir { [weak self] in
                    if acabou { try await self?.repo.restaurar(anterior) }
                    try await self?.repo.restaurarDetalhe(t.detalhe)
                }
            }
        }
    }

    func fecharDia(_ destinos: [Tarefa.ID: DestinoDoDia]) {
        let dia = plano.dia, antes = sobras.filter { destinos[$0.id] != nil }
        agir { [self] in
            try await repo.fecharDia(dia, destinos)
            avisar("✓", "dia fechado") { [weak self] in
                self?.agir { [weak self] in
                    for t in antes {
                        try await self?.repo.restaurar(t.tarefa)
                        try await self?.repo.restaurarDetalhe(t.detalhe)
                    }
                    _ = try await self?.repo.guardarPlano(dia) { p, _ in p.closedAt = nil }
                }
            }
        }
    }

    func comecar(_ t: Tarefa, minutos: Int? = nil) {
        let p = plano[t.id], minutos = minutos ?? p?.item.minutes ?? quadro.leva(t)
        folha = nil
        aba = .hoje
        mudarCronometro(Cronometro(id: t.id, titulo: t.title, passo: p?.chamada ?? "", total: minutos * 60, fim: .now + Double(minutos * 60)))
        guard let t = p, t.item.escondida || t.detalhe.postponed > 0 else { return }
        agir { [self] in try await repo.mudarDetalhe(t.id) { $0.hiddenUntil = nil } }
    }

    func pausar() {
        guard var c = cronometro else { return }
        if let resta = c.pausadoCom { c.fim = .now + Double(resta); c.pausadoCom = nil } else { c.pausadoCom = c.resta() }
        mudarCronometro(c)
    }

    func maisCinco() {
        guard var c = cronometro else { return }
        let resta = c.resta() + 300
        if c.pausadoCom != nil { c.pausadoCom = resta } else { c.fim = .now + Double(resta) }
        c.total = max(c.total, resta)
        mudarCronometro(c)
    }

    func terminar(tudo: Bool) {
        guard let c = cronometro else { return }
        mudarCronometro(nil)
        guard let t = plano[c.id] else {
            if let t = tarefa(c.id), !t.feita { alternar(t) }
            return
        }
        if !tudo, !t.detalhe.steps.isEmpty { return avancarRotina(t) }
        if !tudo, t.detalhe.kind == .sessao || !t.detalhe.nextStep.isEmpty {
            let sessao = t.detalhe.kind == .sessao
            agir { [self] in
                if sessao { try await repo.fecharSessao(t.id) } else { try await repo.fecharPedaco(t.id) }
                avisar("✓", sessao ? "sessão feita · conta" : "pedaço feito", desfazer: voltarDetalhe(t.detalhe))
            }
            return
        }
        if !t.tarefa.feita { alternar(t.tarefa) }
    }

    func mudarCronometro(_ c: Cronometro?) {
        cronometro = c
        Cronometro.gravar(c)
        Task { await Self.refletirCronometro(c) }
    }

    private nonisolated static func refletirCronometro(_ c: Cronometro?) async {
        let centro = UNUserNotificationCenter.current()
        centro.removePendingNotificationRequests(withIdentifiers: ["crono-fim"])
        centro.removeDeliveredNotifications(withIdentifiers: ["crono-fim"])
        guard let c else {
            for a in Activity<CronometroAtributos>.activities { await a.end(nil, dismissalPolicy: .immediate) }
            return
        }
        let estado = CronometroAtributos.ContentState(inicio: c.fim - Double(c.total), fim: c.fim, pausadoCom: c.pausadoCom)
        let conteudo = ActivityContent(state: estado, staleDate: c.pausadoCom == nil ? c.fim : nil)
        if let viva = Activity<CronometroAtributos>.activities.first(where: { $0.attributes.titulo == c.titulo }) {
            await viva.update(conteudo)
        } else {
            for a in Activity<CronometroAtributos>.activities { await a.end(nil, dismissalPolicy: .immediate) }
            _ = try? Activity.request(attributes: CronometroAtributos(titulo: c.titulo), content: conteudo)
        }
        let resta = c.resta()
        guard c.pausadoCom == nil, resta > 0 else { return }
        let aviso = UNMutableNotificationContent()
        aviso.title = "o tempo acabou"
        aviso.body = "\(c.titulo). Terminou ou quer mais 5 minutos?"
        aviso.sound = .default
        aviso.interruptionLevel = .timeSensitive
        try? await centro.add(UNNotificationRequest(identifier: "crono-fim", content: aviso, trigger: UNTimeIntervalNotificationTrigger(timeInterval: Double(resta), repeats: false)))
    }

    func detalhe(_ t: Tarefa) -> Detalhe {
        let d = try? banco.escritor.read { try Vistas.detalhe($0, t) }
        return d ?? Detalhe(id: t.idDoDetalhe, em: t.updatedAt)
    }

    func mudarDetalhe(_ t: Tarefa, _ mudar: @escaping @Sendable (inout Detalhe) -> Void) {
        agir { [self] in try await repo.mudarDetalhe(t.id, mudar) }
    }
}
