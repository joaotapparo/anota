import SwiftUI

final class PecaEngrenagens: Peca {
    struct Item: Equatable { var id: String; var nome: String; var abertas: Int; var total: Int; var atraso: Bool; var ativa: Bool }
    private final class Roda {
        var item: Item
        var r = Elastico()
        var x = 0.0, y = 0.0, a = 0.0, px = 0.0
        var ps: [CGPoint] = []
        init(_ i: Item) { item = i }
        var N: Double { Double(9 + min(12, item.abertas) * 3) }
        var frac: Double { item.total == 0 ? 0 : 1 - Double(item.abertas) / Double(item.total) }
    }
    private var gs: [Roda] = []
    private var giro = 0.0, impulso = 4.0

    static func rotulo(_ i: Item) -> Rotulo { Rotulo(id: i.id, mono: "\(i.total - i.abertas) de \(i.total)", texto: i.nome, nomeEmCima: true) }

    func por(_ lista: [Item]) {
        gs = lista.map { l in
            if let g = gs.first(where: { $0.item.id == l.id }) { g.item = l; return g }
            return Roda(l)
        }
        rotulos = lista.map(Self.rotulo)
        caixas = [:]
    }

    func pulsar() { impulso = 7 }

    override func tocar(_ q: CGPoint, _ t: CGSize) {
        guard let g = gs.first(where: { hypot(q.x - $0.px, q.y - $0.y) < $0.r.v + 8 }) else { return }
        impulso = 3
        aoTocarRotulo(g.item.id)
    }

    override func desenhar(_ p: Pena, _ W: Double, _ H: Double, _ dt: Double, _ s: Double) {
        guard !gs.isEmpty else { return }
        impulso *= exp(-dt * 1.8)
        if !Movimento.parado { giro += dt * (0.22 + impulso) }
        func alt(_ k: Double) -> Double {
            var y = 0.0
            for (i, g) in gs.enumerated() {
                if i == 0 { y = g.N * k; continue }
                let d = (g.N + gs[i - 1].N) * k
                y += max(1, d * d - 400).squareRoot()
            }
            return y + gs[gs.count - 1].N * k
        }
        var lo = 0.5, hi = gs.map { 80 / ($0.N + 1.8) }.min() ?? 1
        if alt(hi) > H - 28 { for _ in 0..<22 { let m = (lo + hi) / 2; if alt(m) > H - 28 { hi = m } else { lo = m } } }
        let k = hi
        for g in gs { g.r.alvo = g.N * k; g.r.passo(dt, 60, 10) }
        var total = 0.0
        for (i, g) in gs.enumerated() {
            g.x = gs.count == 1 ? 94 : i % 2 == 0 ? 84 : 104
            if i == 0 { g.y = g.r.v } else {
                let a = gs[i - 1], d = a.r.v + g.r.v, dx = g.x - a.x
                g.y = a.y + max(1, d * d - dx * dx).squareRoot()
            }
            total = g.y + g.r.v
        }
        let sobe = (H - total) / 2, algum = gs.contains { $0.item.ativa }, EX = 15.0, EY = 8.0, FX = 0.9, m = k * 2
        for (i, g) in gs.enumerated() {
            g.y += sobe
            if i == 0 { g.a = giro } else {
                let a = gs[i - 1], f = atan2(g.y - a.y, g.x - a.x)
                g.a = f + .pi + (f - a.a) * a.N / g.N - .pi / g.N
            }
        }
        for g in gs {
            g.px = 6 + g.x * FX
            let r = max(1, g.r.v), ext = max(1, r + m * 0.82), int = max(0.5, r - m * 0.95), passo = Double.pi * 2 / g.N
            g.ps = []
            for q in 0..<Int(g.N) {
                for (raio, d) in [(int, -0.5), (int, -0.3), (ext, -0.15), (ext, 0), (ext, 0.15), (int, 0.3)] {
                    let a = g.a + (Double(q) + d) * passo
                    g.ps.append(pt(g.px + cos(a) * raio * FX, g.y + sin(a) * raio))
                }
            }
        }
        for g in gs {
            let on = !algum || g.item.ativa, cor = g.item.atraso ? Cor.sinal : Cor.tinta, risco = on ? Cor.papel : cor
            for (i, a) in g.ps.enumerated() {
                let b = g.ps[(i + 1) % g.ps.count]
                if (b.y - a.y) * EX - (b.x - a.x) * EY <= 0 { continue }
                p.alfa = 1
                p.area([a, b, pt(b.x + EX, b.y + EY), pt(a.x + EX, a.y + EY)], on ? cor : Cor.papel)
                p.estilo(risco, 1, 0.8)
                p.linha(a.x, a.y, a.x + EX, a.y + EY)
                p.linha(a.x + EX, a.y + EY, b.x + EX, b.y + EY)
            }
            p.alfa = 1
        }
        for g in gs {
            let r = max(1, g.r.v), on = !algum || g.item.ativa, cor = g.item.atraso ? Cor.sinal : Cor.tinta, risco = on ? Cor.papel : cor, fundo = on ? cor : Cor.papel
            let miolo = r * 0.42, ini = r * 0.52, fim = max(ini, r - m * 1.6), hx = -9.0, hy = -5.0
            p.area(g.ps, fundo)
            p.estilo(risco, 1.3)
            p.tracar(.poligono(g.ps))
            for feito in [false, true] {
                p.estilo(risco, feito ? 2.2 : 1, feito ? 1 : 0.4)
                for j in 0..<60 where (Double(j) / 60 < g.frac) == feito {
                    let a = g.a + Double(j) / 60 * .pi * 2
                    p.linha(g.px + cos(a) * ini * FX, g.y + sin(a) * ini, g.px + cos(a) * fim * FX, g.y + sin(a) * fim)
                }
            }
            p.estilo(risco, 1, 0.8)
            p.tracar(.elipse(g.px, g.y, (fim + 2) * FX, fim + 2))
            p.alfa = 1
            for j in 0...10 {
                let e = Path.elipse(g.px + hx * Double(j) / 10, g.y + hy * Double(j) / 10, miolo * FX, miolo)
                p.encher(e, fundo)
                if j == 0 { p.estilo(risco, 1.3); p.tracar(e) }
            }
            p.estilo(risco, 1, 0.7)
            for j in 0..<30 {
                let a = g.a + Double(j) / 30 * .pi * 2, x = cos(a), y = sin(a)
                if x * hx + y * hy > 0 { continue }
                p.linha(g.px + x * miolo * FX, g.y + y * miolo, g.px + hx + x * miolo * FX, g.y + hy + y * miolo)
            }
            p.alfa = 1
            let tampa = Path.elipse(g.px + hx, g.y + hy, miolo * FX, miolo)
            p.encher(tampa, Cor.papel)
            p.estilo(cor, 1.4)
            p.tracar(tampa)
            p.texto("\(g.item.abertas)", g.px + hx, g.y + hy, Fonte.sans(max(13, r * 0.42).rounded(), .medium), g.item.atraso ? Cor.sinalTexto : Cor.tinta, ancora: .center)
        }
        let ys = gs.map(\.y), ry = espalhar(ys, 42, 18, H - 18)
        for (i, g) in gs.enumerated() {
            rotular(p, i, ry[i])
            p.chamada(g.px + (g.r.v + m) * FX + EX * 0.7 + 4, ys[i], 190, 200, ry[i])
        }
    }
}
