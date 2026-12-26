import SwiftUI

final class PecaPlacas: Peca {
    struct Item: Equatable { var nome: String; var valor: Double; var texto: String }
    private struct Placa { var nome: String; var v: Elastico; var cai: Elastico; var espera: Double; var esp = 0.0; var topo = 0.0 }
    private var ps: [Placa] = []

    private static let contorno: [CGPoint] = {
        let r = 14.0, LX = 80.0, LZ = 52.0
        var o: [CGPoint] = []
        for (sx, sz, q) in [(1.0, 1.0, 0.0), (-1, 1, 1), (-1, -1, 2), (1, -1, 3)] {
            for j in 0...6 { let a = (q + Double(j) / 6) * .pi / 2; o.append(pt(sx * (LX - r) + cos(a) * r, sz * (LZ - r) + sin(a) * r)) }
        }
        var l: [CGPoint] = []
        for (i, a) in o.enumerated() {
            let b = o[(i + 1) % o.count], n = max(1, Int((hypot(b.x - a.x, b.y - a.y) / 5).rounded()))
            for j in 0..<n { let f = Double(j) / Double(n); l.append(pt(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f)) }
        }
        return l
    }()

    static func rotulo(_ i: Item) -> Rotulo { Rotulo(mono: i.nome, texto: i.texto, umaLinha: true) }

    func por(_ lista: [Item]) {
        ps = lista.enumerated().map { i, l in
            if var a = ps.first(where: { $0.nome == l.nome }) { a.v.alvo = l.valor; return a }
            var v = Elastico(l.valor)
            v.v = l.valor
            return Placa(nome: l.nome, v: v, cai: Elastico(1), espera: 0.1 + Double(lista.count - i) * 0.09)
        }
        rotulos = lista.map(Self.rotulo)
    }

    override func desenhar(_ p: Pena, _ W: Double, _ H: Double, _ dt: Double, _ s: Double) {
        guard !ps.isEmpty else { return }
        let cx = 100.0, LX = 80.0, LZ = 52.0, T = 0.5, yaw = -0.42 + sin(s * 0.5) * 0.16, co = cos(yaw), si = sin(yaw)
        func P(_ x: Double, _ z: Double, _ y: Double) -> CGPoint { pt(cx + (x * co - z * si) * 0.98, y + (x * si + z * co) * T) }
        let meia = (LX * abs(si) + LZ * co) * T, util = H - meia * 2 - 24, soma = max(1, ps.reduce(0) { $0 + $1.v.alvo })
        let vao = min(50, util * 0.55 / Double(max(1, ps.count - 1))), escala = min(130, util - vao * Double(ps.count - 1))
        var y = 12 + meia
        for i in ps.indices {
            if ps[i].espera > 0, !Movimento.parado { ps[i].espera -= dt } else { ps[i].v.passo(dt, 50, 8); ps[i].cai.passo(dt, 46, 8) }
            ps[i].esp = 3 + max(0, ps[i].v.v) / soma * escala
            ps[i].topo = y + (1 - ps[i].cai.v) * -(H + 40) + sin(s * 1.2 + Double(i) * 0.7) * 2
            y += ps[i].esp + vao
        }
        let sobra = (H - 12 - meia - (y - vao)) / 2
        var ys = [Double](repeating: 0, count: ps.count), xs = ys
        for i in ps.indices.reversed() {
            let yt = ps[i].topo + sobra, esp = ps[i].esp, on = i == 0, risco = on ? Cor.papel : Cor.tinta, topo = Self.contorno.map { P($0.x, $0.y, yt) }
            for (j, a) in topo.enumerated() {
                let b = topo[(j + 1) % topo.count]
                if b.x - a.x >= 0 { continue }
                p.alfa = 1
                p.area([a, b, pt(b.x, b.y + esp), pt(a.x, a.y + esp)], on ? Cor.tinta : Cor.papel)
                p.estilo(risco, 1, 0.55)
                p.linha(a.x, a.y, a.x, a.y + esp)
                p.estilo(Cor.tinta, 1.4)
                p.linha(a.x, a.y + esp, b.x, b.y + esp)
            }
            let face = Path.poligono(topo)
            p.encher(face, on ? Cor.tinta : Cor.papel)
            p.estilo(risco, 1.5)
            p.tracar(face)
            p.recortar(face) {
                let nW = on ? 15 : 9
                p.estilo(risco, 1, on ? 0.55 : 0.28)
                for q in 1..<nW {
                    let z = -LZ + Double(q) / Double(nW) * LZ * 2
                    p.tracar(.aberta(stride(from: -LX, through: LX, by: 5).map { x in P(x, z + (on ? sin(x * 0.045 + Double(q) * 0.35 + s * 0.9) * 7 * cos(x / LX * 1.4) : 0), yt) }))
                }
            }
            p.alfa = 1
            ys[i] = yt + esp / 2 + 4
            xs[i] = (topo.map(\.x).max() ?? 0) + 4
        }
        let r = espalhar(ys, 36, 18, H - 18)
        caixas = [:]
        for i in ps.indices where ps[i].cai.v > 0.6 { rotular(p, i, r[i]); p.chamada(xs[i], ys[i], 190, 200, r[i]) }
    }
}
