import SwiftUI

@MainActor
enum DesenhoEstrela {
    typealias V3 = SIMD3<Double>
    private struct Face { var n: V3; var borda: [V3]; var crista: [V3]; var cheia: Bool }
    private static let faces: [Face] = {
        var r: [Face] = []
        for (k, b) in [(0.0, -1.0, 0.8), (1, 0, 0.72), (0, 1, 1), (-1, 0, 0.72)].enumerated() {
            let (dx, dy, L) = b
            for lado in [-1.0, 1.0] {
                for fr in [1.0, -1.0] {
                    let px = -dy * lado, py = dx * lado, c = 0.13
                    let I = V3((dx + px) * c, (dy + py) * c, 0), Q = V3(dx * L * 0.26 + px * 0.2, dy * L * 0.26 + py * 0.2, 0), T = V3(dx * L, dy * L, 0), C = V3(0, 0, 0.24 * fr)
                    let u = I - C, v = T - C
                    var n = V3(u.y * v.z - u.z * v.y, u.z * v.x - u.x * v.z, u.x * v.y - u.y * v.x)
                    if n.z * fr < 0 { n = -n }
                    let borda = (0...8).map { i -> V3 in let t = Double(i) / 8, m = 1 - t; return I * (m * m) + Q * (2 * m * t) + T * (t * t) }
                    let crista = (0...8).map { C + (T - C) * (Double($0) / 8) }
                    r.append(Face(n: n, borda: borda, crista: crista, cheia: (k + (lado > 0 ? 1 : 0)) % 2 == 0))
                }
            }
        }
        return r
    }()

    @discardableResult
    static func desenhar(_ p: Pena, _ cx: Double, _ cy: Double, _ esc: Double, _ ry: Double, traca: Double = 1, risca: Double = 1, enche: Double = 1, n: Int = 8, grossura: Double = 1.1) -> [CGPoint] {
        let c = cos(ry), q = sin(ry), crx = cos(0.16), srx = sin(0.16)
        func gira(_ v: V3) -> V3 { let X = v.x * c + v.z * q, Z = -v.x * q + v.z * c; return V3(X, v.y * crx - Z * srx, v.y * srx + Z * crx) }
        func P(_ v: V3) -> CGPoint { let r = gira(v); return pt(cx + r.x * esc, cy + r.y * esc) }
        func em(_ ps: [CGPoint], _ i: Int) -> CGPoint { let j = Double(i) / Double(n) * 8, a = min(7, Int(j)), r = j - Double(a); return pt(ps[a].x + (ps[a + 1].x - ps[a].x) * r, ps[a].y + (ps[a + 1].y - ps[a].y) * r) }
        for (o, f) in faces.filter({ gira($0.n).z > 0.002 }).enumerated() {
            let b = f.borda.map(P), k = f.crista.map(P)
            let fase = { (v: Double) in max(0, min(1, v * 1.6 - Double(o % 8) * 0.075)) }
            let tr = fase(traca), ri = fase(risca), en = f.cheia ? fase(enche) : 0, contorno = [k[0]] + b + [k[8]]
            p.alfa = 1
            if tr >= 1 { p.area(contorno, Cor.papel) }
            if en > 0 { p.area(k + zip(k, b).map { pt($0.x + ($1.x - $0.x) * en, $0.y + ($1.y - $0.y) * en) }.reversed(), Cor.tinta) }
            p.estilo(Cor.tinta, grossura)
            if tr >= 1 { p.tracar(.poligono(contorno)) } else if tr > 0 { p.tracar(Path.aberta(k).trimmedPath(from: 0, to: tr)); p.tracar(Path.aberta(b).trimmedPath(from: 0, to: tr)) }
            p.estilo(en > 0.98 ? Cor.papel : Cor.tinta, 0.8, 0.55)
            for i in 1..<n {
                let v = max(0, min(1, ri * 2 - Double(i) / Double(n)))
                if v == 0 { continue }
                let A = em(k, i), B = em(b, i)
                p.linha(A, pt(A.x + (B.x - A.x) * v, A.y + (B.y - A.y) * v))
            }
            p.alfa = 1
        }
        return [V3(0, -0.8, 0), V3(0.72, 0, 0), V3(0, 1, 0), V3(-0.72, 0, 0)].map(P)
    }
}

struct Estrela: View {
    var body: some View {
        TimelineView(.animation(paused: Movimento.parado)) { ctx in
            Canvas { g, t in
                let p = Pena(g), s = ctx.date.timeIntervalSinceReferenceDate
                DesenhoEstrela.desenhar(p, t.width / 2, t.height * 0.47, min(t.width, t.height) * 0.48, Movimento.parado ? 0.3 : sin(s * 0.55) * 0.34)
                p.descarregar()
            }
        }
        .accessibilityHidden(true)
    }
}

struct Prancheta: View {
    var body: some View {
        TimelineView(.animation(paused: Movimento.parado)) { ctx in
            Canvas { g, t in
                let p = Pena(g), s = ctx.date.timeIntervalSinceReferenceDate, cx = t.width / 2, cy = t.height * 0.48, e = min(t.height * 0.44, t.width * 0.4)
                p.estilo(Cor.apagado, 1)
                p.traco = [5, 5]
                p.linha(cx, cy - e * 0.95, cx, cy + e * 1.12)
                p.linha(cx - e * 0.9, cy, cx + e * 0.9, cy)
                p.traco = []
                for r in [0.72, 0.8, 1] { p.tracar(.elipse(cx, cy, r * e, r * e)) }
                DesenhoEstrela.desenhar(p, cx, cy, e, Movimento.parado ? 0.25 : sin(s * 0.6) * 0.38, enche: 0, n: 22, grossura: 1.6)
                p.descarregar()
            }
        }
        .accessibilityHidden(true)
    }
}

@MainActor
enum Miniatura {
    static func desenhar(_ aba: Aba, _ p: Pena, _ F: Color, _ L: Color, _ t: Double) {
        switch aba {
        case .hoje: dna(p, F, L, t)
        case .tarefas: roda(p, F, L, t)
        case .corpo: garrafa(p, F, L, t)
        case .dinheiro: moedas(p, F, L, t)
        }
    }

    private static func dna(_ p: Pena, _ F: Color, _ L: Color, _ t: Double) {
        let ys = (0...24).map { -21 + Double($0) * 1.75 }
        let e = ys.map { pt(sin($0 * 0.15 + t * 1.6) * 11, $0) }, d = ys.map { pt(-sin($0 * 0.15 + t * 1.6) * 11, $0) }
        p.area(e + d.reversed(), F)
        p.estilo(L, 1)
        for i in stride(from: 1, to: 24, by: 2) { p.linha(e[i], d[i]) }
        p.estilo(Cor.tinta, 1.6)
        p.tracar(.aberta(e))
        p.tracar(.aberta(d))
    }

    private static func roda(_ p: Pena, _ F: Color, _ L: Color, _ t: Double) {
        var q: [CGPoint] = []
        for i in 0..<10 { for (o, r) in [(-0.2, 15.0), (-0.12, 20), (0.12, 20), (0.2, 15)] { let a = Double(i) / 10 * .pi * 2 + o + t * 0.8; q.append(pt(cos(a) * r, sin(a) * r)) } }
        let g = q.map { pt($0.x + 3, $0.y + 2) }
        p.area(g, F)
        p.estilo(Cor.tinta, 1.2)
        p.tracar(.poligono(g))
        p.area(q, F)
        p.estilo(F == Cor.tinta ? Cor.papel : Cor.tinta, 1.2)
        p.tracar(.poligono(q))
        p.estilo(L, 0.9)
        for i in 0..<30 { let a = Double(i) / 30 * .pi * 2 + t * 0.8; p.linha(cos(a) * 8, sin(a) * 8, cos(a) * 13, sin(a) * 13) }
        p.encher(.elipse(0, 0, 6, 6), Cor.papel)
        p.estilo(Cor.tinta, 1)
        p.tracar(.elipse(0, 0, 6, 6))
    }

    private static func garrafa(_ p: Pena, _ F: Color, _ L: Color, _ t: Double) {
        let r = { (y: Double) in y < -13 ? 4.5 : y < -2 ? 4.5 + 6.5 * (1 - cos((y + 13) / 11 * .pi)) / 2 : 11 }
        let ys = stride(from: -21.0, through: 20, by: 1).map { $0 }
        let lado = { (k: Double) in ys.map { pt(r($0) * k, $0) } }
        p.area(lado(1) + [pt(8, 22), pt(-8, 22)] + lado(-1).reversed(), F)
        p.estilo(L, 0.9)
        for k in [-0.75, -0.4, 0, 0.4, 0.75] { p.tracar(.aberta(lado(k))) }
        p.larg = 1.4
        p.tracar(.aberta(stride(from: -10.0, through: 10, by: 1).map { pt($0, 4 + sin($0 * 0.35 + t * 4) * 1.6) }))
        p.estilo(Cor.tinta, 1.5)
        for k in [1.0, -1.0] { p.tracar(.aberta(lado(k) + [pt(8 * k, 22), pt(0, 22)])) }
        p.encher(.elipse(0, -21, 5.5, 1.8), Cor.papel)
        p.tracar(.elipse(0, -21, 5.5, 1.8))
    }

    private static func moedas(_ p: Pena, _ F: Color, _ L: Color, _ t: Double) {
        for i in 0..<4 {
            let y = 13 - Double(i) * 9 - max(0, sin(t * 3 - Double(i) * 0.7)) * (t > 0 ? 2.5 : 0), x = [0.0, 2, -1, 1][i], R = 15.0
            var c = Path()
            c.move(to: pt(x - R, y))
            c.addLine(to: pt(x - R, y + 6))
            c.arco(x, y + 6, R, 4, .pi, 0, anti: true)
            c.addLine(to: pt(x + R, y))
            var cheio = c
            cheio.closeSubpath()
            p.encher(cheio, F)
            p.estilo(L, 0.9)
            for j in 1..<12 { let a = Double(j) / 12 * .pi; p.linha(x + cos(a) * R, y + sin(a) * 4 + 1, x + cos(a) * R, y + sin(a) * 4 + 5) }
            p.estilo(Cor.tinta, 1.3)
            p.tracar(c)
            p.encher(.elipse(x, y, R, 4), F)
            p.estilo(L, 1.3)
            p.tracar(.elipse(x, y, R, 4))
        }
    }
}
