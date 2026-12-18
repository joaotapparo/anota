import Foundation
import Testing
@testable import AnotaKit

@Suite("Contrato com o servidor")
struct ContratoTests {
    @Test("o push manda null explícito nos campos vazios, como o esquema estrito do servidor exige (regressão)")
    func nulosExplicitos() async throws {
        let a = try Ambiente()
        let t = try await a.repo.capturar("ligar para o banco")
        let tarefa = try JSONSerialization.jsonObject(with: JSONEncoder().encode(t)) as! [String: Any]
        let campos = ["id", "title", "notes", "area_id", "project_id", "inbox", "pinned", "due_at", "recurrence", "series_id", "series_idx", "status", "completed_at", "created_at", "updated_at", "deleted_at"]
        #expect(Set(tarefa.keys) == Set(campos))
        #expect(tarefa["due_at"] is NSNull)
        let area = Area(id: "01a283df-9e00-7000-8000-000000000001", name: "Trabalho", sort: 1, createdAt: "2026-12-17T12:00:00.000Z", updatedAt: "2026-12-17T12:00:00.000Z", deletedAt: nil)
        #expect((try JSONSerialization.jsonObject(with: JSONEncoder().encode(area)) as! [String: Any])["deleted_at"] is NSNull)
        let projeto = Projeto(id: "01a283df-9e00-7000-8000-000000000005", name: "Metas", areaId: nil, notes: "", archived: false, createdAt: "2026-12-17T12:00:00.000Z", updatedAt: "2026-12-17T12:00:00.000Z", deletedAt: nil)
        let pj = try JSONSerialization.jsonObject(with: JSONEncoder().encode(projeto)) as! [String: Any]
        #expect(pj["area_id"] is NSNull && pj["deleted_at"] is NSNull)
    }
}
