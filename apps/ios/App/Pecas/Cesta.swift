import SwiftUI

final class PecaCesta: Peca {
    struct Item: Equatable { var id: String; var nome: String; var quantidade: String; var pego: Bool }
    private struct Volume { var item: Item; var k: Int; var x: Elastico; var y: Elastico; var z = Elastico(1); var giro: Double; var espera: Double }
    private var ps: [Volume] = []
    private var soltosOrdem: [String] = []
    private let cx = 98.0, OX = 24.0, OY = -15.0
    override var xRotulos: Double { 198 }

    static func rotulo(_ i: Item) -> Rotulo { Rotulo(id: i.id, mono: i.quantidade, texto: i.nome, nomeEmCima: true, umaLinha: true) }

    func por(_ lista: [Item]) {
        ps = lista.enumerated().map { k, l in
            if var v = ps.first(where: { $0.item.id == l.id }) { v.item = l; return v }
            var x = Elastico(cx), y = Elastico()
            x.v = cx
            y.v = -30
            return Volume(item: l, k: k, x: x, y: y, giro: Double(k), espera: Double(k) * 0.07)
        }
        rotulos = lista.filter { !$0.pego }.map(Self.rotulo)
        caixas = [:]
    }

    private func forma(_ p: Pena, _ v: Volume, _ y: Double) {
        let z = max(0.01, v.z.v), x = v.x.v, cor = v.item.pego ? Cor.tinta : Cor.papel, risco = v.item.pego ? Cor.papel : Cor.tinta
        p.alfa = 1
        if v.k % 3 == 1 {
            let r = 14 * z, h = 32 * z, t = 0.3
            var c = Path()
            c.move(to: pt(x - r, y - h / 2))
            c.addLine(to: pt(x - r, y + h / 2))
            c.arco(x, y + h / 2, r, r * t, .pi, 0, anti: true)
            c.addLine(to: pt(x + r, y - h / 2))
            c.closeSubpath()
            p.encher(c, cor)
            p.estilo(Cor.tinta, 1.3)
            p.tracar(c)
            p.estilo(risco, 1, 0.55)
            for j in 0..<16 { let a = Double(j) / 16 * .pi * 2 + v.giro, k = cos(a); if k >= 0.08 { p.linha(x + sin(a) * r, y - h / 2 + k * r * t, x + sin(a) * r, y + h / 2 + k * r * t) } }
            p.alfa = 1
            p.encher(.elipse(x, y - h / 2, r, r * t), cor)
            p.estilo(risco, 1.3)
            p.tracar(.elipse(x, y - h / 2, r, r * t))
            return
        }
        let w = (v.k % 3 == 2 ? 40 : 28) * z, h = (v.k % 3 == 2 ? 22 : 34) * z, dx = 9 * z, dy = -7 * z, ax = x - w / 2 - dx / 2, ay = y - h / 2 - dy / 2
        func q(_ u: Double, _ v: Double) -> CGPoint { pt(ax + u, ay + v) }
        func face(_ l: [CGPoint], _ riscos: () -> Void) {
            p.alfa = 1
            p.area(l, cor)
            p.estilo(risco, 1.3)
            p.tracar(.poligono(l))
            p.estilo(risco, 1, 0.5)
            riscos()
            p.alfa = 1
        }
        face([q(0, 0), q(w, 0), q(w + dx, dy), q(dx, dy)]) { for i in stride(from: 5 * z, to: w, by: 5) { p.linha(q(i, 0), q(i + dx, dy)) } }
        face([q(w, 0), q(w + dx, dy), q(w + dx, h + dy), q(w, h)]) { for i in stride(from: 5, to: h, by: 5) { p.linha(q(w, i), q(w + dx, i + dy)) } }
        face([q(0, 0), q(w, 0), q(w, h), q(0, h)]) { for i in stride(from: 5, to: w, by: 5) { p.linha(q(i, 0), q(i, h)) } }
    }

    override func desenhar(_ p: Pena, _ W: Double, _ H: Double, _ dt: Double, _ s: Double) {
        let rim = H - 172, fundo = H - 20, LA = 82.0, LB = 64.0, soltos = ps.indices.filter { !ps[$0].item.pego }, dentro = ps.indices.filter { ps[$0].item.pego }
        let vao = min(64, (rim - 74) / Double(max(1, soltos.count))), z = min(1, vao / 52), topo = rim - 40 - vao * Double(soltos.count)
        func lado(_ y: Double, _ l: Double) -> Double { cx - OX / 2 + l * (LA + (LB - LA) * (y - rim) / (fundo - rim)) }
        for (i, j) in soltos.enumerated() { ps[j].x.alvo = cx + (i % 2 == 0 ? -20 : 20); ps[j].y.alvo = max(22, topo / 2) + (Double(i) + 0.5) * vao; ps[j].z.alvo = z }
        for (i, j) in dentro.enumerated() { ps[j].x.alvo = cx - 44 + Double(i % 3) * 44 + (i / 3 % 2 == 0 ? 0 : 6); ps[j].y.alvo = fundo - 26 - Double(min(3, i / 3)) * 36; ps[j].z.alvo = 0.95 }
        for i in ps.indices {
            if ps[i].espera > 0, !Movimento.parado { ps[i].espera -= dt; continue }
            ps[i].x.passo(dt, 60, 10)
            ps[i].y.passo(dt, 70, 8.5)
            ps[i].z.passo(dt, 60, 10)
            if !Movimento.parado { ps[i].giro += dt * (ps[i].item.pego ? 0.1 : 0.7) }
        }
        func malha(_ dx: Double, _ dy: Double, _ cor: Color, _ al: Double) {
            p.estilo(cor, 1.1, al)
            for i in 1..<14 { let t = Double(i) / 7 - 1; p.linha(lado(rim, t) + dx, rim + dy, lado(fundo, t) + dx, fundo + dy) }
            for i in 1..<6 { let y = rim + (fundo - rim) * Double(i) / 6; p.linha(lado(y, -1) + dx, y + dy, lado(y, 1) + dx, y + dy) }
            p.alfa = 1
        }
        let bal = sin(s * 0.8) * 5
        func alca(_ dx: Double, _ dy: Double) {
            var c = Path()
            c.move(to: pt(lado(rim, -1) + dx, rim + dy))
            c.addCurve(to: pt(lado(rim, 1) + dx, rim + dy), control1: pt(lado(rim, -1) + dx + bal, rim + dy - 74), control2: pt(lado(rim, 1) + dx + bal, rim + dy - 74))
            p.tracar(c)
        }
        p.estilo(Cor.apagado, 1.4)
        alca(OX, OY)
        malha(OX, OY, Cor.tinta, 0.2)
        p.estilo(Cor.tinta, 1.4)
        p.linha(lado(rim, -1) + OX, rim + OY, lado(rim, 1) + OX, rim + OY)
        for i in dentro.sorted(by: { ps[$0].y.v > ps[$1].y.v }) { forma(p, ps[i], ps[i].y.v) }
        p.estilo(Cor.tinta, 1.1, 0.5)
        for i in 1..<6 { let y = rim + (fundo - rim) * Double(i) / 6; p.linha(lado(y, 1), y, lado(y, 1) + OX, y + OY) }
        malha(0, 0, dentro.isEmpty ? Cor.tinta : Cor.apagado, dentro.isEmpty ? 0.5 : 0.9)
        if !dentro.isEmpty { malha(0, 0, Cor.tinta, 0.28) }
        p.estilo(Cor.tinta, 1.6)
        p.tracar(.aberta([pt(lado(rim, -1), rim), pt(lado(fundo, -1), fundo), pt(lado(fundo, 1), fundo), pt(lado(fundo, 1) + OX, fundo + OY), pt(lado(rim, 1) + OX, rim + OY)]))
        p.linha(lado(rim, 1), rim, lado(fundo, 1), fundo)
        for l in [-1.0, 1.0] { p.linha(lado(rim, l), rim, lado(rim, l) + OX, rim + OY) }
        let borda = [pt(lado(rim, -1) - 3, rim - 4), pt(lado(rim, 1) + 3, rim - 4), pt(lado(rim, 1) + 3, rim + 4), pt(lado(rim, -1) - 3, rim + 4)]
        p.area(borda, Cor.papel)
        p.tracar(.poligono(borda))
        p.larg = 2
        alca(0, -4)
        for i in soltos { forma(p, ps[i], ps[i].y.v + sin(s * 1.3 + Double(ps[i].k)) * 3) }
        let r = espalhar(soltos.map { ps[$0].y.v }, 34, 16, H - 16)
        for (i, j) in soltos.enumerated() where ps[j].z.v > 0.3 && soltos.count * 34 < Int(H) { rotular(p, i, r[i]); p.chamada(ps[j].x.v + 28 * ps[j].z.v, ps[j].y.v, 178, 190, r[i]) }
    }
}
