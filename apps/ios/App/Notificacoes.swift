import AnotaKit
import Foundation
import UserNotifications

final class Apresentador: NSObject, UNUserNotificationCenterDelegate {
    func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification) async -> UNNotificationPresentationOptions {
        [.banner, .sound, .list]
    }
}

enum Notificacoes {
    static func pedirPermissao() async -> Bool {
        (try? await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound])) ?? false
    }

    static func reagendar(_ banco: Banco, resumoDiario: Bool, noHorario: Bool) async {
        let centro = UNUserNotificationCenter.current()
        let ajustes = await centro.notificationSettings()
        guard ajustes.authorizationStatus == .authorized || ajustes.authorizationStatus == .provisional else { return }
        let tarefas = (try? await banco.escritor.read { try Vistas.comData($0) }) ?? []
        let plano = Lembretes.planejar(tarefas, agora: agoraMs(), offset: offsetLocal(), resumoDiario: resumoDiario, noHorario: noHorario)
        let pendentes = await centro.pendingNotificationRequests().map(\.identifier)
        let novos = Set(plano.map(\.id))
        centro.removePendingNotificationRequests(withIdentifiers: pendentes.filter { !novos.contains($0) })
        for l in plano {
            let conteudo = UNMutableNotificationContent()
            conteudo.title = l.titulo
            conteudo.body = l.corpo
            conteudo.sound = .default
            conteudo.threadIdentifier = l.id.hasPrefix("resumo") ? "resumo" : "tarefas"
            let data = Date(timeIntervalSince1970: Double(l.quando) / 1000)
            let partes = Calendar.current.dateComponents([.year, .month, .day, .hour, .minute], from: data)
            try? await centro.add(UNNotificationRequest(identifier: l.id, content: conteudo, trigger: UNCalendarNotificationTrigger(dateMatching: partes, repeats: false)))
        }
    }
}
