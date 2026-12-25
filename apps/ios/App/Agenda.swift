import AnotaKit
import EventKit
import Foundation

struct Compromisso: Equatable, Identifiable {
    var intervalo: Intervalo
    var titulo: String
    var id: String { "\(intervalo.de)-\(intervalo.ate)-\(titulo)" }
}

@MainActor
final class Agenda {
    private let loja = EKEventStore()

    var podePedir: Bool { EKEventStore.authorizationStatus(for: .event) == .notDetermined }
    var negada: Bool { [.denied, .restricted, .writeOnly].contains(EKEventStore.authorizationStatus(for: .event)) }

    func pedir() async -> Bool { (try? await loja.requestFullAccessToEvents()) ?? false }

    func hoje() -> [Compromisso] {
        guard EKEventStore.authorizationStatus(for: .event) == .fullAccess else { return [] }
        let inicio = Calendar.current.startOfDay(for: .now)
        guard let fim = Calendar.current.date(byAdding: .day, value: 1, to: inicio) else { return [] }
        return loja.events(matching: loja.predicateForEvents(withStart: inicio, end: fim, calendars: nil))
            .filter { !$0.isAllDay && $0.status != .canceled && $0.availability != .free && !recusei($0) }
            .compactMap { e in
                let de = max(0, Int(e.startDate.timeIntervalSince(inicio) / 60)), ate = min(1440, Int(e.endDate.timeIntervalSince(inicio) / 60))
                return ate > de ? Compromisso(intervalo: Intervalo(de, ate), titulo: e.title ?? "compromisso") : nil
            }
            .sorted { $0.intervalo.de < $1.intervalo.de }
    }

    private func recusei(_ e: EKEvent) -> Bool { e.attendees?.contains { $0.isCurrentUser && $0.participantStatus == .declined } ?? false }
}
