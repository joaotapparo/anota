import Foundation
import Testing
@testable import AnotaKit

private let fixtures = URL(fileURLWithPath: #filePath)
    .deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent()
    .deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent()
    .appending(path: "packages/shared/fixtures")

private struct CasosCaptura: Decodable {
    struct Caso: Decodable {
        let nome: String
        let texto: String
        let agora: String
        let offset: Int
        let title: String
        let due_at: String?
        let inbox: Bool
    }
    let casos: [Caso]
}

private struct CasosOcorrencia: Decodable {
    struct Id: Decodable { let seriesId: String; let idx: Int; let id: String }
    struct Vencimento: Decodable { let regra: String; let base: String; let offset: Int; let proximo: String }
    let ids: [Id]
    let vencimentos: [Vencimento]
}

private func ler<T: Decodable>(_ nome: String) throws -> T {
    try JSONDecoder().decode(T.self, from: Data(contentsOf: fixtures.appending(path: nome)))
}

@Suite("Paridade com packages/shared")
struct ParidadeTests {
    @Test("o parser converte cada caso exatamente como as fixtures do TypeScript")
    func captura() throws {
        let casos: CasosCaptura = try ler("captura.json")
        #expect(casos.casos.count > 20)
        for caso in casos.casos {
            let r = analisarCaptura(caso.texto, agoraMs: doIso(caso.agora)!, offsetMin: caso.offset)
            #expect(r.title == caso.title, "\(caso.nome)")
            #expect(r.dueAt == caso.due_at, "\(caso.nome)")
            #expect(r.inbox == caso.inbox, "\(caso.nome)")
        }
    }

    @Test("o id de cada ocorrência é o mesmo do servidor")
    func idsDeOcorrencia() throws {
        let casos: CasosOcorrencia = try ler("ocorrencias.json")
        for caso in casos.ids { #expect(idOcorrencia(caso.seriesId, caso.idx) == caso.id) }
    }

    @Test("o próximo vencimento é o mesmo do servidor")
    func vencimentos() throws {
        let casos: CasosOcorrencia = try ler("ocorrencias.json")
        for caso in casos.vencimentos {
            let regra = try #require(lerRecorrencia(caso.regra))
            #expect(paraIso(proximoVencimento(regra, doIso(caso.base)!, caso.offset)) == caso.proximo, "\(caso.regra) \(caso.base) \(caso.offset)")
        }
    }
}

@Suite("Tempo")
struct TempoTests {
    let agora = doIso("2026-12-17T15:30:45.678Z")!

    @Test("lê os campos no fuso do offset")
    func partes() {
        #expect(partesLocais(agora, -180) == PartesLocais(ano: 2026, mes: 12, dia: 17, hora: 12, minuto: 30, segundo: 45, milis: 678, diaSemana: 4))
        #expect(partesLocais(doIso("2026-12-18T03:00:00.000Z")!, -600).dia == 17)
    }

    @Test("ISO vai e volta e recusa datas que não existem")
    func iso() {
        #expect(paraIso(agora) == "2026-12-17T15:30:45.678Z")
        #expect(doIso("2026-02-30T00:00:00.000Z") == nil)
        #expect(doIso("2026-12-17T15:30:45Z") == nil)
        #expect(paraIso(0) == "1970-01-01T00:00:00.000Z")
        #expect(paraIso(-1) == "1969-12-31T23:59:59.999Z")
    }

    @Test("soma dias e meses atravessando ano e mês curto")
    func somas() {
        #expect(paraIso(somaDias(doIso("2026-12-31T18:30:00.000Z")!, 1, -180)) == "2027-01-01T18:30:00.000Z")
        #expect(paraIso(somaMeses(doIso("2027-01-31T15:00:00.000Z")!, 1, diaAlvo: 31, -180)) == "2027-02-28T15:00:00.000Z")
        #expect(paraIso(inicioDoDiaLocal(agora, -180)) == "2026-12-17T03:00:00.000Z")
    }

    @Test("uuidv7 tem versão, variante e o instante no começo")
    func uuid() {
        let id = uuidv7(doIso("2026-12-17T12:00:00.000Z")!)
        #expect(id.wholeMatch(of: #/[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/#) != nil)
        #expect(id.hasPrefix("01a283df-9e00"))
    }

    @Test("o trecho reconhecido é marcado em unidades UTF-16, como no web")
    func trecho() {
        let r = analisarCaptura("comprar café amanhã 9h", agoraMs: doIso("2026-12-17T15:00:00.000Z")!, offsetMin: -180)
        #expect(r.expressao == NSRange(location: 13, length: 9))
        #expect(r.comHora)
    }
}
