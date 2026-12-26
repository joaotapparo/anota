import ActivityKit
import AnotaKit
import Foundation
import UserNotifications
import WidgetKit

struct Reflexo: Sendable {
    struct Aviso: Sendable { var id: String; var titulo: String; var corpo: String; var quando: Date }
    static let ids = ["crono-fim", "crono-foco", "crono-pausa"]
    var titulo: String
    var estado: CronometroAtributos.ContentState
    var vence: Date?
    var avisos: [Aviso] = []
}

private func data(_ ms: Int64) -> Date { Date(timeIntervalSince1970: Double(ms) / 1000) }

extension Loja {
    static func lerPomodoro() -> Pomodoro {
        let hoje = DiaLocal.de(agoraMs(), offsetMin: offsetLocal()), args = ProcessInfo.processInfo.arguments
        guard let i = args.firstIndex(of: "-anota-pomodoro"), i + 1 < args.count else { return .ler(Compartilhado.preferencias.data(forKey: Pomodoro.chave) ?? UserDefaults.standard.data(forKey: Pomodoro.chave), hoje: hoje) }
        let n = args[i + 1].split(separator: ",").compactMap { Int64($0) }
        var p = Pomodoro(dia: hoje)
        guard n.count == 4 else { return p }
        p.fase = n[0] == 0 ? .foco : .pausa
        p.rodada = Int(n[1])
        p.feitos = p.focosDoCiclo
        p.resta = n[2] * 1000
        return n[3] == 1 ? p.comecar(agoraMs()) : p
    }

    var paraFocar: [Tarefa] { quadro.abertas(projetos: Set(painel.projetos.map(\.id)), offset: offsetLocal()).filter { !$0.feita } }

    func mudarPomodoro(_ p: Pomodoro) {
        pomodoro = p
        Compartilhado.preferencias.set(try? JSONEncoder().encode(p), forKey: Pomodoro.chave)
        WidgetCenter.shared.reloadTimelines(ofKind: "foco")
        if p.correndo, cronometro != nil { cronometro = nil; Cronometro.gravar(nil) }
        refletirTempo()
        armarPomodoro()
    }

    func andarPomodoro() {
        let novo = pomodoro.avancar(agoraMs(), hoje: diaAtual())
        if novo != pomodoro { mudarPomodoro(novo) } else { armarPomodoro() }
    }

    func focar() {
        let agora = agoraMs()
        if pomodoro.correndo, pomodoro.fase == .foco { return mudarPomodoro(pomodoro.pausar(agora)) }
        mudarPomodoro((pomodoro.fase == .pausa ? pomodoro.proximoFoco() : pomodoro).comecar(agora))
    }

    func controlar(_ acao: AcaoDoTempo) async {
        andarPomodoro()
        switch acao {
        case .focar: focar()
        case .parar: mudarPomodoro(pomodoro.parar())
        case .pausar: pausar()
        case .mais: maisCinco()
        }
        await filaDoReflexo?.value
    }

    private func armarPomodoro() {
        despertador?.cancel()
        guard let fim = pomodoro.fim else { return }
        despertador = Task { [weak self] in
            try? await Task.sleep(for: .milliseconds(max(0, fim - agoraMs()) + 600))
            guard !Task.isCancelled else { return }
            self?.andarPomodoro()
        }
    }

    func refletirTempo() {
        let r = reflexo, manter: Set<String> = pomodoro.fase == .pausa ? ["crono-foco"] : pomodoro.inteiro ? ["crono-pausa"] : [], antes = filaDoReflexo
        filaDoReflexo = Task {
            await antes?.value
            await Self.refletir(r, manter: manter)
        }
    }

    private var reflexo: Reflexo? {
        if let c = cronometro {
            let resta = c.resta(), corre = c.pausadoCom == nil
            let aviso = Reflexo.Aviso(id: "crono-fim", titulo: "o tempo acabou", corpo: "\(c.titulo). Terminou ou quer mais 5 minutos?", quando: c.fim)
            return Reflexo(titulo: c.titulo, estado: .init(inicio: c.fim - Double(c.total), fim: c.fim, pausadoCom: c.pausadoCom), vence: corre ? c.fim : nil, avisos: corre && resta > 0 ? [aviso] : [])
        }
        let p = pomodoro, agora = agoraMs()
        guard !p.inteiro else { return nil }
        let fim = data(p.fim ?? agora + p.resta), foco = p.fase == .foco
        let estado = CronometroAtributos.ContentState(inicio: fim - Double(p.duracao) / 1000, fim: fim, pausadoCom: p.correndo ? nil : p.segundos(agora), rodada: p.rodada, depois: foco ? p.fimDaPausa.map(data) : nil)
        var avisos: [Reflexo.Aviso] = []
        if foco, let f = p.fim { avisos.append(.init(id: "crono-foco", titulo: "foco feito", corpo: "Pausa de \(p.minutosDePausa) minutos. Levante, beba água.", quando: data(f))) }
        if let f = p.fimDaPausa { avisos.append(.init(id: "crono-pausa", titulo: "a pausa acabou", corpo: "Quando quiser, comece o foco \(p.rodada % Pomodoro.rodadas + 1) de \(Pomodoro.rodadas).", quando: data(f))) }
        return Reflexo(titulo: p.titulo.isEmpty ? "pomodoro" : p.titulo, estado: estado, vence: p.correndo ? fim : nil, avisos: avisos)
    }

    private nonisolated static func refletir(_ r: Reflexo?, manter: Set<String>) async {
        let centro = UNUserNotificationCenter.current()
        centro.removePendingNotificationRequests(withIdentifiers: Reflexo.ids)
        centro.removeDeliveredNotifications(withIdentifiers: Reflexo.ids.filter { !manter.contains($0) })
        guard let r else {
            for a in Activity<CronometroAtributos>.activities { await a.end(nil, dismissalPolicy: .immediate) }
            return
        }
        let conteudo = ActivityContent(state: r.estado, staleDate: r.vence)
        if let viva = Activity<CronometroAtributos>.activities.first(where: { $0.attributes.titulo == r.titulo && $0.activityState != .ended && $0.activityState != .dismissed }) {
            await viva.update(conteudo)
        } else {
            for a in Activity<CronometroAtributos>.activities { await a.end(nil, dismissalPolicy: .immediate) }
            _ = try? Activity.request(attributes: CronometroAtributos(titulo: r.titulo), content: conteudo)
        }
        for a in r.avisos {
            let resta = a.quando.timeIntervalSinceNow
            guard resta > 0 else { continue }
            let aviso = UNMutableNotificationContent()
            aviso.title = a.titulo
            aviso.body = a.corpo
            aviso.sound = .default
            aviso.interruptionLevel = .timeSensitive
            try? await centro.add(UNNotificationRequest(identifier: a.id, content: aviso, trigger: UNTimeIntervalNotificationTrigger(timeInterval: resta, repeats: false)))
        }
    }
}
