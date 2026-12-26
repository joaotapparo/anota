import SwiftUI

final class PecaDna: Peca {
    struct Item: Equatable { var f: Double; var fim: Double; var rotulo: Rotulo }
    private var itens: [Item] = []
    private var agora: Double?
    private var n = Elastico()
    private var giro = 0.0
    private var pulsos: [(p: Double, v: Double)] = []
    private let M = 20.0, cx = 102.0, A = 62.0
    var aoTocarHora: (Int) -> Void = { _ in }
    override var xRotulos: Double { 194 }

    static func montar(_ itens: [Item], agora: Double?) -> [Item] {
        (itens + (agora.map { [Item(f: $0, fim: $0, rotulo: Rotulo(mono: "agora", tom: .agora))] } ?? [])).sorted { $0.f < $1.f }
    }

    func por(_ lista: [Item], agora f: Double?) {
        itens = lista
        rotulos = lista.map(\.rotulo)
        agora = f
        n.alvo = f ?? 0
        caixas = [:]
    }

    func pulsar(_ f: Double? = nil) { if Movimento.parado { return }; let p = f ?? n.v; pulsos += [(p, 1), (p, -1)] }

    override func tocar(_ q: CGPoint, _ t: CGSize) {
        let f = max(0, min(1, (q.y - M) / (t.height - M * 2)))
        pulsar(f)
        aoTocarHora(Int((f * 32).rounded()) * 30 + 360)
    }

    override func desenhar(_ p: Pena, _ W: Double, _ H: Double, _ dt: Double, _ s: Double) {
        n.passo(dt, 20, 8)
        giro = Movimento.parado ? 0.6 : giro + dt * 0.5
        pulsos = pulsos.compactMap { x in let q = x.p + x.v * dt * 0.9; return q < 1.2 && q > -0.2 ? (q, x.v) : nil }
        let L = H - M * 2
        let yDe = { (f: Double) in self.M + max(0, min(1, f)) * L }
        let yn = agora == nil ? -40 : yDe(n.v), T = Double.pi * 2 / max(150, L / 3.2)
        func lugar(_ y: Double, _ sg: Double) -> (x: Double, y: Double, z: Double) {
            var a = A
            for q in pulsos { a += 16 * exp(-pow(((y - M) / L - q.p) / 0.035, 2)) }
            let g = y * T - giro
            return (cx + cos(g) * a * sg, y + sin(g) * sg * 5, sin(g) * sg)
        }
        let marcados = itens.filter { $0.rotulo.tom != .agora }.map { (yDe($0.f), yDe($0.fim)) }
        func ocup(_ y: Double) -> Bool { marcados.contains { y >= $0.0 && y <= $0.1 } }
        let meia = 7.0, claro = Color.hex(0xAAA69C)
        func fita(_ sg: Double, _ frente: Bool) {
            var y = M, j = 0
            while y < H - M {
                defer { y += 3; j += 1 }
                let a = lugar(y, sg), b = lugar(min(H - M, y + 3), sg)
                if frente ? a.z < 0 : a.z >= 0 { continue }
                let viva = ocup(y) || y >= yn, cheia = frente && viva, c = viva ? Cor.tinta : claro
                p.alfa = 1
                p.area([pt(a.x, a.y - meia), pt(b.x, b.y - meia - 0.6), pt(b.x, b.y + meia + 0.6), pt(a.x, a.y + meia)], cheia ? Cor.tinta : Cor.papel)
                p.estilo(c, frente ? 1.4 : 1, frente ? 1 : 0.55)
                p.linha(a.x, a.y - meia, b.x, b.y - meia)
                p.linha(a.x, a.y + meia, b.x, b.y + meia)
                if j % 2 == 0 {
                    p.estilo(cheia ? Cor.papel : c, 1, cheia ? 0.55 : frente ? 0.75 : 0.4)
                    p.linha(a.x, a.y - meia + 1, a.x, a.y + meia - 1)
                }
            }
            p.alfa = 1
        }
        func degrau(_ y: Double) { let a = lugar(y, 1), b = lugar(y, -1); p.linha(a.x, a.y, b.x, b.y) }
        fita(1, false); fita(-1, false)
        p.estilo(Cor.tinta, 2.4)
        for (de, ate) in marcados { var y = de; while y <= ate { degrau(y); y += 1 } }
        var y = M + 4
        while y <= H - M {
            let o = ocup(y)
            p.estilo(o ? Cor.papel : y >= yn ? Cor.tinta : Color.hex(0xB4B0A7), o ? 1.2 : 1.5, o ? 0.6 : 0.8)
            degrau(y)
            y += 8
        }
        fita(1, true); fita(-1, true)
        for h in stride(from: 6, through: 22, by: 2) { p.texto(String(format: "%02dH", h), 0, yDe(Double(h - 6) / 16), Fonte.mono(11), Cor.apoio) }
        let ys = itens.map { $0.rotulo.tom == .agora ? yn : (yDe($0.f) + yDe($0.fim)) / 2 }, ry = espalhar(ys, 40, 18, H - 18)
        for (i, item) in itens.enumerated() {
            rotular(p, i, ry[i])
            if item.rotulo.tom == .agora { continue }
            p.chamada(lugar(ys[i], 1).x > cx ? lugar(ys[i], 1).x + 4 : lugar(ys[i], -1).x + 4, ys[i], 176, 188, ry[i])
        }
        if agora != nil {
            let alvo = itens.firstIndex { $0.rotulo.tom == .agora }.map { ry[$0] } ?? yn
            p.estilo(Cor.sinal, 2)
            p.tracar(.aberta([pt(cx - A - 8, yn), pt(178, yn), pt(188, alvo)]))
            p.ponto(cx + cos(s * 1.1) * A * 0.9, yn, 8, Cor.sinal)
        }
    }
}
