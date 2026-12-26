import AnotaKit
import Foundation
import UserNotifications

final class Apresentador: NSObject, UNUserNotificationCenterDelegate, @unchecked Sendable {
    @MainActor var aoAbrir: ((URL) -> Void)?

    static func destino(_ id: String) -> URL? {
        let casos = [("plano-manha", "plano"), ("plano-fechar", "fechar"), ("plano-", "agora"), ("crono-fim", "cronometro"), ("crono-", "pomodoro")]
        return casos.first { id.hasPrefix($0.0) }.flatMap { URL(string: "anota://\($0.1)") }
    }

    func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse) async {
        guard let url = Self.destino(response.notification.request.identifier) else { return }
        await MainActor.run { aoAbrir?(url) }
    }

    func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification) async -> UNNotificationPresentationOptions {
        notification.request.content.threadIdentifier == "meta" ? [.list] : [.banner, .sound, .list]
    }
}

enum Notificacoes {
    static func pedirPermissao() async -> Bool {
        (try? await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound])) ?? false
    }

    static let validadeDoApp: Int64? = Bundle.main.url(forResource: "embedded", withExtension: "mobileprovision").flatMap { try? Data(contentsOf: $0) }.flatMap(Lembretes.lerValidade)

    private static func avisarMetas(_ dados: DadosDinheiro, _ centro: UNUserNotificationCenter) async {
        let mes = DiaLocal.de(agoraMs(), offsetMin: offsetLocal()).mes, chave = "anota.metas-avisadas"
        let avisados = Set((UserDefaults.standard.stringArray(forKey: chave) ?? []).filter { $0.contains(mes) })
        let novos = Lembretes.metasEmAlerta(dados, mes: mes, avisados: avisados)
        guard !novos.isEmpty else { return }
        UserDefaults.standard.set(Array(avisados.union(novos.map(\.id))), forKey: chave)
        for l in novos {
            let conteudo = UNMutableNotificationContent()
            conteudo.title = l.titulo
            conteudo.body = l.corpo
            conteudo.sound = .default
            conteudo.threadIdentifier = "meta"
            try? await centro.add(UNNotificationRequest(identifier: l.id, content: conteudo, trigger: nil))
        }
    }

    static func reagendar(_ banco: Banco, resumoDiario: Bool, noHorario: Bool, dinheiro: Bool, extras: [Lembrete]) async {
        let centro = UNUserNotificationCenter.current()
        let ajustes = await centro.notificationSettings()
        guard ajustes.authorizationStatus == .authorized || ajustes.authorizationStatus == .provisional else { return }
        let tarefas = (try? await banco.escritor.read { try Vistas.comData($0) }) ?? []
        var plano = Lembretes.planejar(tarefas, agora: agoraMs(), offset: offsetLocal(), resumoDiario: resumoDiario, noHorario: noHorario)
        plano += extras
        let dados = (try? await banco.escritor.read { try DadosDinheiro.ler($0) }) ?? DadosDinheiro()
        if dinheiro { plano += Lembretes.planejarContas(dados, agora: agoraMs(), offset: offsetLocal()) }
        if let fim = validadeDoApp { plano += Lembretes.validade(fim, agora: agoraMs()) }
        plano = Array(plano.sorted { ($0.id.hasPrefix("validade") ? 0 : $0.quando) < ($1.id.hasPrefix("validade") ? 0 : $1.quando) }.prefix(60))
        if dinheiro { await avisarMetas(dados, centro) }
        let pendentes = await centro.pendingNotificationRequests().map(\.identifier)
        let novos = Set(plano.map(\.id))
        centro.removePendingNotificationRequests(withIdentifiers: pendentes.filter { !novos.contains($0) && !$0.hasPrefix("crono") })
        for l in plano {
            let conteudo = UNMutableNotificationContent()
            conteudo.title = l.titulo
            conteudo.body = l.corpo
            conteudo.sound = .default
            conteudo.threadIdentifier = String(l.id.prefix { $0 != "-" })
            let data = Date(timeIntervalSince1970: Double(l.quando) / 1000)
            let partes = Calendar.current.dateComponents([.year, .month, .day, .hour, .minute], from: data)
            try? await centro.add(UNNotificationRequest(identifier: l.id, content: conteudo, trigger: UNCalendarNotificationTrigger(dateMatching: partes, repeats: false)))
        }
    }
}
