import SwiftUI

final class PecaGarrafa: Peca {
    struct Marca: Equatable { enum Tipo { case gole, ritmo, meta }; var de: Double; var ate: Double; var tipo: Tipo; var rotulo: Rotulo }
    private var marcas: [Marca] = []
    private var ritmo = 0.0
    private var n = Elastico()
    private var giro = 0.0, amp = 1.6
    private var gotas: [(y: Double, v: Double)] = []
    private var aneis: [Double] = []
    private let cx = 96.0
    var aoBeber: () -> Void = {}

    func por(_ nivel: Double, _ lista: [Marca], ritmo r: Double) {
        n.alvo = nivel
        marcas = lista
        ritmo = r
        rotulos = lista.map(\.rotulo)
    }

    func respingar() { if !Movimento.parado { gotas.append((4, 60)) } }
    override func tocar(_ q: CGPoint, _ t: CGSize) { if q.x < 200 { aoBeber() } }

    private func R(_ u: Double) -> Double {
        func suave(_ t: Double) -> Double { t * t * (3 - 2 * t) }
        if u < 0.05 { return 79 + 7 * sin(u / 0.05 * .pi / 2) }
        if u < 0.52 { return 86 }
        if u < 0.8 { return 86 - 54 * suave((u - 0.52) / 0.28) }
        if u < 0.95 { return 32 }
        return 32 + 8 * suave(min(1, (u - 0.95) / 0.05))
    }

    override func desenhar(_ p: Pena, _ W: Double, _ H: Double, _ dt: Double, _ s: Double) {
        n.passo(dt, 30, 6)
        if !Movimento.parado { giro += dt * 0.28 }
        amp += (1.6 - amp) * dt * 1.3
        let amplitude = Movimento.parado ? 0 : amp
        let Y = { (u: Double) in H - 24 - u * (H - 48) }, ry = { (u: Double) in self.R(u) * 0.23 }, uDe = { (f: Double) in max(0, min(1.16, f)) * 0.8 }
        let nv = uDe(n.v)
        func perfil(_ a: Double, _ b: Double, _ lado: Double) -> [CGPoint] { (0...120).map { i in let u = a + (b - a) * Double(i) / 120; return pt(cx + lado * R(u), Y(u)) } }
        func nivelY(_ u: Double, _ th: Double) -> Double { Y(u) + cos(th) * ry(u) + sin(th * 3 + s * 2.4) * amplitude * 0.6 + sin(th * 2 - s * 1.7) * amplitude * 0.5 }
        func meridiano(_ th: Double, _ a: Double, _ b: Double, _ agua: Bool) {
            p.tracar(.aberta((0...40).map { i in
                let u = a + (b - a) * Double(i) / 40
                return pt(cx + sin(th) * R(u), agua && i == 40 ? nivelY(b, th) : Y(u) + cos(th) * ry(u))
            }))
        }
        for j in 0..<36 {
            let th = Double(j) / 36 * .pi * 2 + giro, c = cos(th)
            p.estilo(Color.hex(0xA5A299), 1, c > 0 ? 0.35 + 0.5 * c : 0.16)
            meridiano(th, nv, 1, false)
        }
        p.alfa = 1
        if nv > 0.004 {
            var corpo = Path()
            corpo.move(to: pt(cx - R(nv), nivelY(nv, -.pi / 2)))
            perfil(nv, 0, -1).dropFirst().forEach { corpo.addLine(to: $0) }
            corpo.arco(cx, Y(0), R(0), ry(0), .pi, 0, anti: true)
            perfil(0, nv, 1).forEach { corpo.addLine(to: $0) }
            for i in 0...40 { let th = Double.pi / 2 - Double(i) / 40 * .pi; corpo.addLine(to: pt(cx + sin(th) * R(nv), nivelY(nv, th))) }
            corpo.closeSubpath()
            p.encher(corpo, Cor.azul)
            for j in 0..<60 {
                let th = Double(j) / 60 * .pi * 2 + giro, c = cos(th)
                if c < 0.05 { continue }
                p.estilo(Cor.papel, 1.2, 0.14 + c * 0.4)
                meridiano(th, 0.012, nv, true)
            }
            p.estilo(Cor.papel, 1.8)
            for m in marcas where m.tipo == .gole { let u = uDe(m.ate); if u < nv - 0.01 { p.tracar(.meia(cx, Y(u), R(u), ry(u))) } }
            let topo = Path.poligono((0..<60).map { i in let th = Double(i) / 60 * .pi * 2; return pt(cx + sin(th) * R(nv), nivelY(nv, th)) })
            p.encher(topo, Cor.azul)
            p.estilo(Cor.papel, 1.6)
            p.tracar(topo)
            aneis = aneis.map { $0 + dt * 0.8 }.filter { $0 < 1 }
            for a in aneis where a >= 0 { p.estilo(Cor.papel, 1.4, 1 - a); p.tracar(.elipse(cx, Y(nv), R(nv) * a, ry(nv) * a)) }
        }
        p.estilo(Cor.tinta, 1.6)
        p.tracar(.aberta(perfil(0, 1, -1)))
        p.tracar(.aberta(perfil(0, 1, 1)))
        p.tracar(.meia(cx, Y(0), R(0), ry(0)))
        p.tracar(.elipse(cx, Y(1), R(1), ry(1)))
        gotas = gotas.compactMap { g in
            let v = g.v + 1500 * dt, y = g.y + v * dt
            if y >= Y(nv) { amp = 7; n.d += 0.9; aneis += [0, -0.18, -0.36]; return nil }
            p.encher(.elipse(cx, y, 7, 7 + min(9, v / 90)), Cor.azul)
            return (y, v)
        }
        let um = uDe(1), ur = uDe(ritmo)
        p.estilo(Cor.tinta, 1.4)
        p.traco = [3, 4]
        p.tracar(.meia(cx, Y(um), R(um), ry(um)))
        p.traco = []
        let us = marcas.map { $0.tipo == .meta ? um : $0.tipo == .ritmo ? ur : uDe(($0.de + $0.ate) / 2) }, ys = us.map(Y), yr = espalhar(ys, 34, 14, H - 14)
        for (i, m) in marcas.enumerated() {
            rotular(p, i, yr[i])
            p.chamada(cx + R(us[i]) + 4, ys[i], 192, 202, yr[i], cor: m.tipo == .ritmo ? Cor.sinal : Cor.tinta, larg: m.tipo == .ritmo ? 2 : 1)
        }
        p.estilo(Cor.sinal, 2)
        p.tracar(.meia(cx, Y(ur), R(ur) + 3, ry(ur) + 1))
        let th = sin(s * 0.8) * 1.35
        p.ponto(cx + sin(th) * (R(ur) + 3), Y(ur) + cos(th) * (ry(ur) + 1), 8, Cor.sinal)
    }
}
