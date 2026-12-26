import AnotaKit
import SwiftUI

struct TintaDaPeca {
    let cheio: Color
    let fundo: Color
}

@MainActor
struct Horta {
    private var cheios: Double?
    private var giro = 0.0

    mutating func passo(_ dt: Double, focos: Int) -> (giro: Double, cheios: Double) {
        let alvo = Double(focos * DesenhoTomate.porFoco), atual = cheios ?? alvo
        let novo = Movimento.parado || abs(alvo - atual) < 0.02 ? alvo : atual + (alvo - atual) * min(1, dt * 2.5)
        cheios = novo
        if !Movimento.parado { giro += dt * 0.22 }
        return (giro, novo)
    }
}

@MainActor
enum DesenhoTomate {
    static let gomos = 24
    static let porFoco = gomos / Pomodoro.rodadas
    private static let lados = 3, fatias = 18, folhas = 6
    private static let volta = Double.pi * 2, tombo = 0.55

    private struct Vetor { var x: Double; var y: Double; var z: Double }

    private static func casca(_ a: Double, _ f: Double) -> Vetor {
        let vinco = 0.045 * pow(abs(sin(a * 2.5)), 6) * sin(f), r = sin(f) * (1 - vinco)
        let queda = f / 0.5
        return Vetor(x: sin(a) * r, y: -cos(f) * 0.8 + 0.2 * exp(-queda * queda), z: cos(a) * r)
    }

    private static func deFrente(_ q: [CGPoint]) -> Bool {
        var soma = 0.0
        for i in q.indices { let b = q[(i + 1) % q.count]; soma += q[i].x * b.y - b.x * q[i].y }
        return soma > 0
    }

    static func desenhar(_ p: Pena, _ cx: Double, _ cy: Double, _ R: Double, giro: Double, cheios: Double, _ t: TintaDaPeca) {
        let c = cos(tombo), s = sin(tombo), miudo = R < 60, traco = miudo ? 1.1 : 1.5
        func P(_ v: Vetor) -> CGPoint { pt(cx + v.x * R, cy + (v.y * c + v.z * s) * R) }
        var pele = [Path(), Path()], riscos = [Path(), Path()]
        for i in 0..<gomos {
            let tipo = Double(i) + 0.5 < cheios ? 1 : 0
            for m in 0..<lados {
                let a0 = giro + (Double(i) + Double(m) / Double(lados)) / Double(gomos) * volta, a1 = a0 + volta / Double(gomos * lados)
                for k in 0..<fatias {
                    let f0 = Double(k) / Double(fatias) * .pi, f1 = Double(k + 1) / Double(fatias) * .pi
                    let q = [P(casca(a0, f0)), P(casca(a1, f0)), P(casca(a1, f1)), P(casca(a0, f1))]
                    guard deFrente(q) else { continue }
                    pele[tipo].addLines(q)
                    pele[tipo].closeSubpath()
                    if m > 0 || (miudo && i % 2 == 1) { continue }
                    riscos[tipo].move(to: q[0])
                    riscos[tipo].addLine(to: q[3])
                }
            }
        }
        p.estilo(t.cheio, traco * 2)
        pele.forEach(p.tracar)
        for (tipo, cor) in [(0, t.fundo), (1, t.cheio)] {
            p.encher(pele[tipo], cor)
            p.estilo(cor, 0.7)
            p.tracar(pele[tipo])
        }
        p.estilo(t.cheio, miudo ? 0.8 : 1, 0.75)
        p.tracar(riscos[0])
        p.estilo(t.fundo, miudo ? 0.8 : 1, 0.55)
        p.tracar(riscos[1])
        p.alfa = 1

        func em(_ a: Double, _ r: Double, _ h: Double) -> CGPoint { P(Vetor(x: sin(a) * r, y: casca(0, asin(r)).y - h, z: cos(a) * r)) }
        let ordem = (0..<folhas).map { Double($0) / Double(folhas) * volta + giro }.sorted { cos($0) < cos($1) }
        for a in ordem {
            var ida: [CGPoint] = [], volta: [CGPoint] = [], nervura: [CGPoint] = []
            for i in 0...12 {
                let u = Double(i) / 12, r = 0.05 + u * 0.6, h = 0.05 + 0.1 * sin(u * .pi)
                let bojo = 0.15 * sin(.pi * pow(u, 0.7)) * (1 - u * 0.35), largura = bojo / max(0.25, r)
                ida.append(em(a - largura, r, h))
                volta.insert(em(a + largura, r, h), at: 0)
                nervura.append(em(a, r, h))
            }
            let folha = Path.poligono(ida + volta)
            p.encher(folha, t.fundo)
            p.estilo(t.cheio, traco)
            p.tracar(folha)
            if !miudo { p.estilo(t.cheio, 0.9); p.tracar(.aberta(nervura)) }
        }

        let b = em(0, 0, 0.06), e = R / 130
        func q(_ x: Double, _ y: Double) -> CGPoint { pt(b.x + x * e, b.y + y * e) }
        var cabo = Path()
        cabo.move(to: q(-7, 3))
        cabo.addQuadCurve(to: q(6, -38), control: q(-5, -22))
        cabo.addLine(to: q(17, -33))
        cabo.addQuadCurve(to: q(7, 3), control: q(7, -18))
        cabo.addQuadCurve(to: q(-7, 3), control: q(0, 7))
        p.encher(cabo, t.fundo)
        p.estilo(t.cheio, traco)
        p.tracar(cabo)
        guard !miudo else { return }
        let corte = Path.elipse(0, 0, 6 * e, 3 * e).applying(CGAffineTransform(translationX: q(11.5, -35.5).x, y: q(11.5, -35.5).y).rotated(by: 0.42))
        p.encher(corte, t.fundo)
        p.tracar(corte)
    }
}

final class PecaTomate: Peca {
    var focos = 0
    private var horta = Horta()

    override func desenhar(_ p: Pena, _ W: Double, _ H: Double, _ dt: Double, _ s: Double) {
        let (giro, cheios) = horta.passo(dt, focos: focos)
        DesenhoTomate.desenhar(p, W / 2, H * 0.56, min(W * 0.46, H * 0.48), giro: giro, cheios: cheios, TintaDaPeca(cheio: Cor.tinta, fundo: Cor.papel))
    }
}
