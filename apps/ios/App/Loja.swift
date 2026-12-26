import AnotaKit
import Foundation
import GRDB
import Network
import Observation
import SwiftUI
import UserNotifications
import WidgetKit

enum EstadoSync: Equatable {
    case nunca
    case sincronizando
    case ok(Date)
    case offline
    case recusado
    case erro(String)
}

struct Aviso: Identifiable {
    let id = UUID()
    let sinal: String
    let texto: String
    var azul = false
    let desfazer: (() -> Void)?
}

enum Aba: String, CaseIterable {
    case hoje, tarefas, corpo, dinheiro
}

enum Vista: Hashable {
    case abertas, projeto(Projeto.ID), compras
}

let semAreaId = "sem"

enum Secao: String, CaseIterable {
    case extrato, gastos = "para onde vai", previsao = "previsão", receber = "a receber", fixas = "contas fixas"
}

enum Folha: Hashable {
    case tarefa(Tarefa.ID), habito(Habito.ID?), captura(String, compra: Bool), busca, meta, semana, ajustes
    case lancar(categoria: String?), gasto(Lancamento.ID), saldo(String?), fixa(String?), limite(String), fecharCompra, quantoVeio(ContaVariavel)
    case pomodoro, plano, fechar, agora(Tarefa.ID?), saida(Tarefa.ID, quebrar: Bool), decisao(Tarefa.ID), rotina(Tarefa.ID)
}

@MainActor
@Observable
final class Loja {
    private(set) var painel = Painel()
    private(set) var sync: EstadoSync = .nunca
    private(set) var conexao: Conexao?
    var aba: Aba = .hoje
    var vista: Vista = .abertas
    var secao: Secao = .extrato
    var area: Area.ID?
    var proximaId: Tarefa.ID?
    var folha: Folha?
    var recolhida = false
    var abrindo = false
    private(set) var giros = 0
    private(set) var quadro = Quadro()
    private(set) var dinheiro = DadosDinheiro()
    private(set) var mesFinanceiro = MesFinanceiro()
    var mes = DiaLocal.de(agoraMs(), offsetMin: offsetLocal()).mes { didSet { mesFinanceiro = dinheiro.mes(mes) } }
    var plano = DadosDoPlano()
    var compromissos: [Compromisso] = []
    var foraDoPlano: Set<Tarefa.ID> = []
    var cronometro = Cronometro.ler()
    var pomodoro = Loja.lerPomodoro()
    @ObservationIgnored var despertador: Task<Void, Never>?
    @ObservationIgnored var filaDoReflexo: Task<Void, Never>?
    let agenda = Agenda()
    var aviso: Aviso?
    let vitrine = ProcessInfo.processInfo.arguments.contains("-anota-vitrine")
    var avisosDinheiro: Bool { didSet { UserDefaults.standard.set(avisosDinheiro, forKey: "anota.avisos-dinheiro"); aoMudarLembretes() } }
    var avisosPlano: Bool { didSet { UserDefaults.standard.set(avisosPlano, forKey: "anota.avisos-plano"); aoMudarLembretes() } }
    var resumoDiario: Bool { didSet { UserDefaults.standard.set(resumoDiario, forKey: "anota.resumo"); aoMudarLembretes() } }
    var aparencia = Aparencia(rawValue: UserDefaults.standard.string(forKey: "anota.aparencia") ?? "") ?? .auto {
        didSet { UserDefaults.standard.set(aparencia.rawValue, forKey: "anota.aparencia"); vestir() }
    }
    var noHorario: Bool { didSet { UserDefaults.standard.set(noHorario, forKey: "anota.no-horario"); aoMudarLembretes() } }

    let repo: Repositorio
    let banco: Banco
    private let motor: SyncEngine
    private var observacao: Task<Void, Never>?
    private var observacaoDinheiro: Task<Void, Never>?
    private var observacaoPlano: Task<Void, Never>?
    private var observacaoQuadro: Task<Void, Never>?
    private var laco: Task<Void, Never>?
    private var adiado: Task<Void, Never>?
    private var diaObservado: Int64 = 0
    private let rede = NWPathMonitor()
    private let caixaConexao: CaixaConexao
    private var refletir: Task<Void, Never>?
    private var abrirLancar: String??
    private let apresentador = Apresentador()

    func vestir() {
        for case let cena as UIWindowScene in UIApplication.shared.connectedScenes {
            for janela in cena.windows { janela.overrideUserInterfaceStyle = aparencia.estilo }
        }
    }

    init() {
        let argumentos = ProcessInfo.processInfo.arguments
        let pasta = URL.applicationSupportDirectory
        if argumentos.contains("-anota-limpar") {
            try? FileManager.default.removeItem(at: pasta)
            for sufixo in ["", "-wal", "-shm"] { try? FileManager.default.removeItem(atPath: Compartilhado.caminhoBanco.path + sufixo) }
            Keychain.gravar("token", nil)
            UserDefaults.standard.removeObject(forKey: "anota.url")
            UserDefaults.standard.removeObject(forKey: "anota.aparencia")
            aparencia = .auto
            Cronometro.gravar(nil)
            cronometro = nil
            Compartilhado.preferencias.removeObject(forKey: Pomodoro.chave)
            pomodoro = Loja.lerPomodoro()
        }
        if let i = argumentos.firstIndex(of: "-anota-url"), i + 1 < argumentos.count { UserDefaults.standard.set(argumentos[i + 1], forKey: "anota.url") }
        if let i = argumentos.firstIndex(of: "-anota-token"), i + 1 < argumentos.count { Keychain.gravar("token", argumentos[i + 1]) }

        if let i = argumentos.firstIndex(of: "-anota-aba"), i + 1 < argumentos.count, let a = Aba(rawValue: argumentos[i + 1]) { aba = a }
        try? Compartilhado.migrarBancoAntigo(de: pasta.appending(path: "anota.sqlite"), para: Compartilhado.caminhoBanco)
        banco = (try? Compartilhado.banco()) ?? (try! Banco.emMemoria())
        repo = Repositorio(banco: banco)
        resumoDiario = UserDefaults.standard.object(forKey: "anota.resumo") as? Bool ?? true
        noHorario = UserDefaults.standard.object(forKey: "anota.no-horario") as? Bool ?? true
        avisosDinheiro = UserDefaults.standard.object(forKey: "anota.avisos-dinheiro") as? Bool ?? true
        avisosPlano = UserDefaults.standard.object(forKey: "anota.avisos-plano") as? Bool ?? true
        let lida = Loja.lerConexao()
        conexao = lida
        abrindo = lida != nil && !Movimento.parado && !vitrine
        caixaConexao = CaixaConexao(lida)
        let caixa = caixaConexao
        motor = SyncEngine(banco: banco) { caixa.valor }
        UNUserNotificationCenter.current().delegate = apresentador
        apresentador.aoAbrir = { [weak self] in self?.abrir($0) }
        observar()
        iniciar()
        Controle.abrir = { [weak self] in self?.abrir(URL(string: "anota://\($0)")!) }
        Controle.tempo = { [weak self] acao in await self?.controlar(acao) }
        if pomodoro.inteiro { andarPomodoro(); refletirTempo() } else { mudarPomodoro(pomodoro.avancar(agoraMs(), hoje: diaAtual())) }
    }

    private static func lerConexao() -> Conexao? {
        guard let texto = UserDefaults.standard.string(forKey: "anota.url"), let url = URL(string: texto), let token = Keychain.ler("token"), !token.isEmpty else { return nil }
        return Conexao(url: url, token: token)
    }

    func conectar(url: URL, token: String) async -> String? {
        let anterior = conexao
        caixaConexao.valor = Conexao(url: url, token: token)
        do {
            try await motor.verificar()
        } catch {
            caixaConexao.valor = anterior
            return switch error as? ErroSync {
            case .naoAutorizado: "token recusado pelo servidor"
            case .schemaIncompativel(let v): "servidor com schema \(v); atualize o app"
            default: "o servidor não respondeu"
            }
        }
        UserDefaults.standard.set(url.absoluteString, forKey: "anota.url")
        Keychain.gravar("token", token)
        conexao = Conexao(url: url, token: token)
        sincronizarAgora()
        Task { if await Notificacoes.pedirPermissao() { aoMudarLembretes() } }
        return nil
    }

    func sair() {
        Keychain.gravar("token", nil)
        caixaConexao.valor = nil
        conexao = nil
        sync = .nunca
        folha = nil
        area = nil
        proximaId = nil
        aviso = nil
        mudarPomodoro(Pomodoro(dia: diaAtual()))
        mudarCronometro(nil)
    }

    func abrir(_ url: URL) {
        folha = nil
        abrindo = false
        switch url.host() ?? "" {
        case "inbox": aba = .tarefas; vista = .abertas; area = semAreaId
        case "habitos", "corpo": aba = .corpo
        case "tarefas": aba = .tarefas
        case "dinheiro": aba = .dinheiro
        case "plano": aba = .hoje; folha = .plano
        case "agora": aba = .hoje; folha = .agora(nil)
        case "fechar": aba = .hoje; folha = .fechar
        case "cronometro": aba = .hoje; folha = cronometro == nil ? .agora(nil) : nil
        case "anotar": folha = .captura("", compra: false)
        case "pomodoro": aba = .tarefas; folha = .pomodoro
        case "compras": aba = .tarefas; vista = .compras
        case "lancar":
            aba = .dinheiro
            secao = .extrato
            let categoria = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems?.first { $0.name == "categoria" }?.value
            if dinheiro.contas.isEmpty { abrirLancar = .some(categoria) } else { folha = .lancar(categoria: categoria) }
        default: aba = .hoje
        }
    }

    private func aoMudarLembretes() {
        let banco = banco, resumo = resumoDiario, hora = noHorario, dinheiro = avisosDinheiro
        let doPlano = avisosPlano ? Lembretes.planejarDia(plano, agora: agoraMs(), offset: offsetLocal()) { minuto in
            let c = contexto(em: minuto)
            return plano[c.eAgora(plano.tarefas.map(\.item))].map { $0.chamada.isEmpty ? $0.tarefa.title : $0.chamada }
        } : []
        Task { await Notificacoes.reagendar(banco, resumoDiario: resumo && doPlano.isEmpty, noHorario: hora, dinheiro: dinheiro, extras: doPlano) }
    }

    private func refletirFora() {
        refletir?.cancel()
        refletir = Task {
            try? await Task.sleep(for: .seconds(1))
            guard !Task.isCancelled else { return }
            WidgetCenter.shared.reloadAllTimelines()
            aoMudarLembretes()
        }
    }

    private func observar() {
        observacao?.cancel()
        let agora = agoraMs(), offset = offsetLocal()
        diaObservado = inicioDoDiaLocal(agora, offset)
        let obs = ValueObservation.tracking { db in try Vistas.painel(db, agora: agora, offset: offset) }
        let escritor = banco.escritor
        observacao = Task { [weak self] in
            do {
                for try await p in obs.values(in: escritor) {
                    guard let self else { return }
                    let mudou = p != self.painel
                    withAnimation(.smooth(duration: 0.45)) { self.painel = p }
                    if mudou { self.refletirFora() }
                }
            } catch {}
        }
        observarQuadro()
        observarDinheiro()
        observarPlano()
        lerAgenda()
    }

    private func observarQuadro() {
        observacaoQuadro?.cancel()
        let agora = agoraMs(), offset = offsetLocal()
        let obs = ValueObservation.tracking { db in try Vistas.quadro(db, agora: agora, offset: offset) }.removeDuplicates()
        let escritor = banco.escritor
        observacaoQuadro = Task { [weak self] in
            do {
                for try await q in obs.values(in: escritor) { withAnimation(.smooth(duration: 0.45)) { self?.quadro = q } }
            } catch {}
        }
    }

    private func observarPlano() {
        observacaoPlano?.cancel()
        let obs = ValueObservation.tracking { db in try Vistas.plano(db, agora: agoraMs(), offset: offsetLocal()) }
        let escritor = banco.escritor
        observacaoPlano = Task { [weak self] in
            do {
                for try await p in obs.values(in: escritor) { self?.receber(p) }
            } catch {}
        }
    }

    private func receber(_ p: DadosDoPlano) {
        guard p != plano else { return }
        if p.dia != plano.dia { foraDoPlano = [] }
        withAnimation(.smooth(duration: 0.45)) { plano = p }
        refletirFora()
    }

    func lerAgenda() {
        let novos = agenda.hoje()
        if novos != compromissos { compromissos = novos }
    }

    private func observarDinheiro() {
        observacaoDinheiro?.cancel()
        let obs = ValueObservation.tracking { db in try DadosDinheiro.ler(db) }.removeDuplicates()
        let escritor = banco.escritor
        observacaoDinheiro = Task { [weak self] in
            do {
                for try await d in obs.values(in: escritor) {
                    guard let self else { return }
                    withAnimation(.smooth(duration: 0.45)) {
                        self.dinheiro = d
                        self.mesFinanceiro = d.mes(self.mes)
                    }
                    if let categoria = self.abrirLancar, !d.contas.isEmpty {
                        self.abrirLancar = nil
                        self.folha = .lancar(categoria: categoria)
                    }
                    self.refletirFora()
                }
            } catch {}
        }
    }

    private func iniciar() {
        rede.pathUpdateHandler = { [weak self] caminho in
            guard caminho.status == .satisfied else { return }
            Task { @MainActor in self?.sincronizarAgora() }
        }
        rede.start(queue: .global(qos: .utility))
        laco = Task { [weak self] in
            while !Task.isCancelled {
                guard let self else { return }
                if inicioDoDiaLocal(agoraMs(), offsetLocal()) != self.diaObservado { self.observar() }
                if let p = try? await self.banco.escritor.read({ try Vistas.plano($0, agora: agoraMs(), offset: offsetLocal()) }) { self.receber(p) }
                self.lerAgenda()
                self.sincronizarAgora()
                try? await Task.sleep(for: .seconds(30))
            }
        }
    }

    func voltouAoApp() {
        andarPomodoro()
        observar()
        sincronizarAgora()
    }

    func sincronizarAgora() {
        guard conexao != nil, sync != .sincronizando else { return }
        adiado?.cancel()
        Task {
            sync = .sincronizando
            do {
                try await motor.sincronizar()
                sync = .ok(Date())
            } catch let e as ErroSync {
                sync = switch e {
                case .semRede: .offline
                case .naoAutorizado: .recusado
                case .schemaIncompativel(let v): .erro("schema \(v)")
                case .servidor(_, let codigo): .erro(codigo)
                case .semConexao: .nunca
                }
            } catch {
                sync = .erro("resposta inválida")
            }
        }
    }

    private func sincronizarEmBreve() {
        adiado?.cancel()
        adiado = Task {
            try? await Task.sleep(for: .milliseconds(700))
            guard !Task.isCancelled else { return }
            sincronizarAgora()
        }
    }

    func avisar(_ sinal: String, _ texto: String, azul: Bool = false, desfazer: (() -> Void)? = nil) {
        withAnimation(.spring(duration: 0.5, bounce: 0.3)) { aviso = Aviso(sinal: sinal, texto: texto, azul: azul, desfazer: desfazer) }
    }

    func agir(_ acao: @escaping () async throws -> Void) {
        Task {
            do {
                try await acao()
                giros += 1
                sincronizarEmBreve()
            } catch {
                avisar("×", "não deu certo")
            }
        }
    }

    func capturar(_ texto: String, area: String? = nil) async -> Tarefa? {
        guard let t = try? await repo.capturar(texto) else { return nil }
        if let area { try? await repo.mover(t.id, area: area) }
        giros += 1
        sincronizarEmBreve()
        return t
    }

    func duplicar(_ t: Tarefa) {
        agir { [self] in
            let c = try await repo.duplicar(t.id)
            avisar("+", "duplicada") { [weak self] in self?.agir { [weak self] in _ = try await self?.repo.excluir(c.id) } }
        }
    }

    func moverParaCompras(_ t: Tarefa) {
        agir { [self] in
            let itens = try await repo.anotarCompras(t.title)
            guard !itens.isEmpty else { return }
            try await repo.excluir(t.id)
            avisar("→", "foi para compras") { [weak self] in
                self?.agir { [weak self] in
                    for i in itens { try await self?.repo.excluirCompra(i.id) }
                    try await self?.repo.restaurar(t)
                }
            }
        }
    }

    func alternar(_ t: Tarefa) {
        let anterior = t
        agir { [self] in
            if t.feita {
                try await repo.reabrir(t.id)
                avisar("↩", "reaberta: \(curto(t.title))") { [weak self] in self?.agir { try await self?.repo.restaurar(anterior) } }
                return
            }
            if let conta = try await repo.contaVariavel(t.id) {
                folha = .quantoVeio(conta)
                return
            }
            try await repo.concluir(t.id)
            if folha == .tarefa(t.id) { folha = nil }
            avisar("✓", "feito: \(curto(t.title))") { [weak self] in self?.agir { try await self?.repo.restaurar(anterior) } }
        }
    }

    func pagar(_ c: ContaVariavel, centavos: Int?) {
        folha = nil
        agir { [self] in
            try await repo.pagar(c, centavos: centavos)
            avisar("✓", "\(curto(c.nome)) · \(centavos.map { "R$ \(reais($0))" } ?? "valor estimado")") { [weak self] in self?.agir { try await self?.repo.restaurar(c.tarefa) } }
        }
    }

    func diaAtual() -> String { DiaLocal.de(agoraMs(), offsetMin: offsetLocal()) }

    func alternarHabito(_ h: Habito, dia: String? = nil, feito: Bool) {
        let dia = dia ?? diaAtual()
        agir { [self] in
            if feito { try await repo.desmarcar(h.id, dia: dia) } else { try await repo.marcar(h.id, dia: dia) }
            avisar("✓", "\(feito ? "desfeito" : "feito"): \(curto(h.title.lowercased()))") { [weak self] in
                self?.agir { [weak self] in
                    if feito { _ = try await self?.repo.marcar(h.id, dia: dia) } else { _ = try await self?.repo.desmarcar(h.id, dia: dia) }
                }
            }
        }
    }

    func beber(_ ml: Double) {
        agir { [self] in
            let r = try await repo.beber(ml)
            avisar("+", "bebeu \(Int(ml)) ml", azul: true) { [weak self] in
                self?.agir { [weak self] in _ = try await self?.repo.apagarGole(r.id) }
            }
        }
    }

    func apagarGole(_ gole: Gole) {
        agir { [self] in
            try await repo.apagarGole(gole.id)
            avisar("×", "\(Int(gole.ml)) ml apagados") { [weak self] in
                self?.agir { [weak self] in _ = try await self?.repo.restaurarGole(gole.id) }
            }
        }
    }

    func definirMetaAgua(_ ml: Double) {
        agir { [self] in
            try await repo.definirMetaAgua(ml)
            avisar("→", "meta de água · \(litros(ml)) l")
        }
    }

    func criarHabito(_ texto: String, notas: String = "", frequencia: Frequencia = .diaria, areaId: String? = nil) async -> Bool {
        let limpo = texto.trimmingCharacters(in: .whitespaces)
            .replacingOccurrences(of: #"^(anota|>)\s+"#, with: "", options: .regularExpression)
            .trimmingCharacters(in: CharacterSet(charactersIn: "\"“”'"))
            .trimmingCharacters(in: .whitespaces)
        guard (try? await repo.criarHabito(titulo: limpo, frequencia: frequencia, areaId: areaId, notas: notas)) != nil else { return false }
        sincronizarEmBreve()
        return true
    }

    func salvarHabito(_ h: Habito, titulo: String, notas: String, frequencia: Frequencia, areaId: String?) {
        let titulo = titulo.trimmingCharacters(in: .whitespaces)
        guard !titulo.isEmpty, titulo != h.title || notas != h.notes || frequencia.texto != h.frequency || areaId != h.areaId else { return }
        agir { [self] in try await repo.editarHabito(h.id, titulo: titulo, notas: notas, frequencia: frequencia, areaId: .some(areaId)) }
    }

    func arquivarHabito(_ h: Habito) {
        agir { [self] in
            let novo = try await repo.editarHabito(h.id, arquivar: !h.archived)
            avisar(novo.archived ? "×" : "↩", novo.archived ? "hábito arquivado" : "hábito reaberto") { [weak self] in
                self?.agir { try await self?.repo.editarHabito(h.id, arquivar: h.archived) }
            }
        }
    }

    func excluirHabito(_ h: Habito) {
        agir { [self] in
            try await repo.excluirHabito(h.id)
            if folha == .habito(h.id) { folha = nil }
            avisar("×", "hábito apagado")
        }
    }

    func habito(_ id: Habito.ID?) -> Habito? {
        guard let id else { return nil }
        return (painel.habitos.first { $0.id == id })?.habito
            ?? (try? banco.escritor.read { try Habito.fetchOne($0, key: id) })
    }

    func adiar(_ t: Tarefa) {
        let anterior = t
        agir { [self] in
            let antes = detalhe(t)
            let d = try await repo.contarAdiada(t.id)
            if folha == .tarefa(t.id) { folha = nil }
            if d.postponed >= 3 {
                folha = .saida(t.id, quebrar: false)
                return
            }
            try await repo.adiar(t.id)
            avisar("→", "adiada para amanhã") { [weak self] in
                self?.agir { [weak self] in
                    try await self?.repo.restaurar(anterior)
                    try await self?.repo.restaurarDetalhe(antes)
                }
            }
        }
    }

    func mover(_ t: Tarefa, para area: Area) {
        let anterior = t
        agir { [self] in
            try await repo.mover(t.id, area: area.id)
            avisar("→", "movida para \(area.name.lowercased())") { [weak self] in self?.agir { try await self?.repo.restaurar(anterior) } }
        }
    }

    func tirarArea(_ t: Tarefa) {
        let anterior = t
        agir { [self] in
            try await repo.mover(t.id, area: nil)
            avisar("→", "ficou sem área") { [weak self] in self?.agir { try await self?.repo.restaurar(anterior) } }
        }
    }

    func agendar(_ t: Tarefa, dueAt: String?) {
        agir { [self] in try await repo.agendar(t.id, dueAt: dueAt) }
    }

    func repetir(_ t: Tarefa, _ regra: String?) {
        agir { [self] in try await repo.repetir(t.id, regra) }
    }

    func fixar(_ t: Tarefa) {
        agir { [self] in try await repo.fixar(t.id, !t.pinned) }
    }

    func excluir(_ t: Tarefa) {
        let anterior = t
        agir { [self] in
            try await repo.excluir(t.id)
            if folha == .tarefa(t.id) { folha = nil }
            avisar("×", "tarefa apagada") { [weak self] in self?.agir { try await self?.repo.restaurar(anterior) } }
        }
    }

    func salvarNotas(_ t: Tarefa, titulo: String, notas: String) {
        guard titulo != t.title || notas != t.notes else { return }
        agir { [self] in try await repo.editar(t.id, titulo: titulo, notas: notas) }
    }

    func lugar(_ t: Tarefa) -> String? {
        t.semArea ? "sem área" : (nomeDaArea(t.areaId) ?? painel.projetos.first { $0.id == t.projectId }?.name)?.lowercased()
    }

    func tarefa(_ id: Tarefa.ID?) -> Tarefa? {
        guard let id else { return nil }
        return (painel.hoje.abertas + painel.hoje.feitas + quadro.todas).first { $0.id == id }
            ?? (try? banco.escritor.read { try Tarefa.fetchOne($0, key: id) })
    }

    func buscar(_ texto: String) -> Achados { (try? banco.escritor.read { try Vistas.buscar($0, texto, limite: 12) }) ?? Achados() }

    func semana() -> ResumoDaSemana {
        let dia = diaAtual()
        return (try? banco.escritor.read { try Vistas.semana($0, hoje: dia, offset: offsetLocal()) }) ?? ResumoDaSemana()
    }

    func historico(_ h: Habito, dias: Int) -> [String] {
        let dia = diaAtual()
        return (try? banco.escritor.read { try Vistas.historicoHabito($0, h.id, ate: dia, dias: dias) }) ?? []
    }

    func area(_ id: String?) -> Area? {
        guard let id else { return nil }
        return painel.areas.first { $0.id == id }
    }

    func nomeDaArea(_ id: String?) -> String? {
        guard let id else { return nil }
        return painel.areas.first { $0.id == id }?.name
    }
}

func curto(_ s: String) -> String { s.count > 19 ? "\(s.prefix(18).trimmingCharacters(in: .whitespaces))…" : s }

final class CaixaConexao: @unchecked Sendable {
    private let trava = NSLock()
    private var atual: Conexao?

    init(_ valor: Conexao?) { atual = valor }

    var valor: Conexao? {
        get { trava.lock(); defer { trava.unlock() }; return atual }
        set { trava.lock(); atual = newValue; trava.unlock() }
    }
}

extension Loja {
    func agendarDia(_ t: Tarefa, _ dias: Int?) {
        let off = offsetLocal(), anterior = t
        guard let dias else {
            agir { [self] in
                try await repo.agendar(t.id, dueAt: nil)
                avisar("→", "\(curto(t.title)) → sem data") { [weak self] in self?.agir { try await self?.repo.restaurar(anterior) } }
            }
            return
        }
        let resto = t.dueAt.flatMap(doIso).map { $0 - inicioDoDiaLocal($0, off) } ?? 0, iso = paraIso(somaDias(inicioDoDiaLocal(agoraMs(), off), dias, off) + resto)
        agir { [self] in
            try await repo.agendar(t.id, dueAt: iso)
            avisar("→", "\(curto(t.title)) → \(nomeDoDia(dias))") { [weak self] in self?.agir { try await self?.repo.restaurar(anterior) } }
        }
    }
}
