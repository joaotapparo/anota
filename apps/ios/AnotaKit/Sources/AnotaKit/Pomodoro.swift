import Foundation

public struct Pomodoro: Codable, Equatable, Sendable {
    public enum Fase: String, Codable, Sendable { case foco, pausa }

    public static let chave = "anota.pomodoro"
    public static let rodadas = 4
    public static let ritmos = [25, 50]
    private static let minuto: Int64 = 60_000

    public var ritmo: Int
    public var fase = Fase.foco
    public var rodada = 1
    public var resta: Int64
    public var fim: Int64?
    public var tarefa: Tarefa.ID?
    public var titulo = ""
    public var dia: String
    public var feitos = 0

    public init(dia: String, ritmo: Int = 25) {
        self.dia = dia
        self.ritmo = ritmo
        resta = Int64(ritmo) * Self.minuto
    }

    public var minutosDePausa: Int { ritmo / 5 * (rodada == Self.rodadas ? 3 : 1) }
    public var duracao: Int64 { Int64(fase == .foco ? ritmo : minutosDePausa) * Self.minuto }
    public var correndo: Bool { fim != nil }
    public var inteiro: Bool { fase == .foco && fim == nil && resta == duracao }
    public var focosDoCiclo: Int { fase == .pausa ? rodada : rodada - 1 }
    public var fimDaPausa: Int64? { fase == .foco ? fim.map { $0 + Int64(minutosDePausa) * Self.minuto } : fim }

    public func falta(_ agora: Int64) -> Int64 { fim.map { max(0, min(duracao, $0 - agora)) } ?? resta }
    public func segundos(_ agora: Int64) -> Int { Int((falta(agora) + 999) / 1000) }
    public func areia(_ agora: Int64) -> Double? { fase == .pausa || inteiro ? nil : Double(falta(agora)) / Double(duracao) }

    public func comecar(_ agora: Int64) -> Pomodoro {
        guard fim == nil else { return self }
        return com { $0.fim = agora + resta }
    }

    public func pausar(_ agora: Int64) -> Pomodoro {
        guard fim != nil else { return self }
        return com { $0.resta = falta(agora); $0.fim = nil }
    }

    public func andando(_ agora: Int64, hoje: String) -> Pomodoro {
        let p = avancar(agora, hoje: hoje)
        return p.fase == .pausa ? p.proximoFoco() : p.pausar(agora)
    }

    public func parar() -> Pomodoro { fase == .pausa ? proximoFoco() : com { $0.resta = Int64(ritmo) * Self.minuto; $0.fim = nil } }

    public func proximoFoco() -> Pomodoro {
        com { $0.fase = .foco; $0.rodada = rodada % Self.rodadas + 1; $0.resta = Int64(ritmo) * Self.minuto; $0.fim = nil }
    }

    public func noRitmo(_ novo: Int) -> Pomodoro { com { $0.ritmo = novo; $0.fase = .foco; $0.resta = Int64(novo) * Self.minuto; $0.fim = nil } }

    public func avancar(_ agora: Int64, hoje: String) -> Pomodoro {
        var n = dia == hoje ? self : com { $0.dia = hoje; $0.feitos = 0 }
        if n.fase == .foco, let fim = n.fim, agora >= fim {
            n.fase = .pausa
            n.feitos += 1
            n.resta = n.duracao
            n.fim = fim + n.resta
        }
        if n.fase == .pausa, let fim = n.fim, agora >= fim { n = n.proximoFoco() }
        return n
    }

    public static func ler(_ dados: Data?, hoje: String) -> Pomodoro {
        guard let dados, let p = try? JSONDecoder().decode(Pomodoro.self, from: dados), ritmos.contains(p.ritmo), (1...rodadas).contains(p.rodada) else { return Pomodoro(dia: hoje) }
        return p
    }

    private func com(_ mudar: (inout Pomodoro) -> Void) -> Pomodoro {
        var p = self
        mudar(&p)
        return p
    }
}
