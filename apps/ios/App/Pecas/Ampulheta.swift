import AnotaKit
import SwiftUI

@MainActor
enum DesenhoAmpulheta {
    private static let topo = 0.86, tampa = 0.62, altura = 0.09, achata = 0.2, carga = 0.72, passos = 120, fios = 18

    private static func suave(_ t: Double) -> Double { let v = max(0, min(1, t)); return v * v * (3 - 2 * v) }

    private static func raio(_ y: Double) -> Double {
        let t = abs(y) / topo, abre = pow(sin(min(1, t / 0.74) * .pi / 2), 1.7)
        return 0.035 + 0.5 * abre * (1 - 0.1 * suave((t - 0.7) / 0.3))
    }

    private static let alturas = (0...passos).map { Double($0) / Double(passos) * topo }
    private static let volume = alturas.reduce(0) { $0 + raio($1) * raio($1) }

    private static func nivel(_ ordem: [Double], _ parte: Double) -> Double {
        var soma = 0.0
        for y in ordem {
            soma += raio(y) * raio(y)
            if soma >= volume * carga * parte { return y }
        }
        return ordem.last ?? 0
    }

    static func desenhar(_ p: Pena, _ cx: Double, _ cy: Double, _ R: Double, resta: Double, correndo: Bool, _ s: Double, _ t: TintaDaPeca) {
        func Y(_ y: Double) -> Double { cy + y * R }
        func elipse(_ y: Double, _ r: Double) -> Path { .elipse(cx, Y(y), r * R, r * achata * R) }
        func corpo(_ y0: Double, _ y1: Double) -> Path {
            let ys = (0...50).map { y0 + (y1 - y0) * Double($0) / 50 }
            return .poligono(ys.map { pt(cx - raio($0) * R, Y($0)) } + ys.reversed().map { pt(cx + raio($0) * R, Y($0)) })
        }
        func meridianos(_ y0: Double, _ y1: Double, _ cor: Color, _ forca: Double, _ frente: Bool) {
            p.estilo(cor, 0.9, forca)
            for i in 0..<fios {
                let a = Double(i) / Double(fios) * .pi * 2 + s * 0.12
                if (cos(a) > 0) != frente { continue }
                p.tracar(.aberta((0...40).map { j in
                    let y = y0 + (y1 - y0) * Double(j) / 40, r = raio(y)
                    return pt(cx + r * sin(a) * R, cy + (y + r * cos(a) * achata) * R)
                }))
            }
            p.alfa = 1
        }
        func disco(_ y: Double) {
            var lado = Path()
            lado.arco(cx, Y(y + altura), tampa * R, tampa * achata * R, 0, .pi)
            lado.addLine(to: pt(cx - tampa * R, Y(y)))
            lado.arco(cx, Y(y), tampa * R, tampa * achata * R, .pi, 0, anti: true)
            lado.closeSubpath()
            p.encher(lado, t.fundo)
            p.estilo(t.cheio, 1.5)
            p.tracar(lado)
            p.estilo(t.cheio, 0.8, 0.6)
            for i in 1..<44 {
                let a = Double(i) / 44 * .pi, x = cx + cos(a) * tampa * R, z = sin(a) * tampa * achata
                p.linha(x, Y(y + z), x, Y(y + altura + z))
            }
            p.alfa = 1
            p.encher(elipse(y, tampa), t.fundo)
            p.estilo(t.cheio, 1.5)
            p.tracar(elipse(y, tampa))
        }

        disco(topo)
        meridianos(-topo, topo, t.cheio, 0.22, false)
        let deCima = -nivel(alturas, resta), deBaixo = nivel(alturas.reversed(), 1 - resta)
        if resta > 0.002 {
            let r = raio(deCima)
            p.encher(corpo(deCima, 0), t.cheio)
            p.encher(elipse(deCima, r), t.cheio)
            p.estilo(t.fundo, 1)
            p.tracar(elipse(deCima, r))
            p.estilo(t.fundo, 1, 0.4)
            for z in [0.75, 0.5, 0.25] { p.tracar(elipse(deCima + (1 - z) * r * achata * 0.5, r * z)) }
            p.alfa = 1
            meridianos(deCima, -0.03, t.fundo, 0.5, true)
        }
        let larg = raio(deBaixo), monte = min(0.16, larg * 0.42) * min(1, (1 - resta) * 12)
        if resta < 0.998 {
            p.encher(corpo(deBaixo, topo), t.cheio)
            p.encher(.meia(cx, Y(topo), raio(topo) * R, raio(topo) * achata * R), t.cheio)
            var duna = Path()
            duna.move(to: pt(cx - larg * R, Y(deBaixo)))
            duna.addQuadCurve(to: pt(cx, Y(deBaixo - monte)), control: pt(cx - larg * R * 0.3, Y(deBaixo - monte * 0.5)))
            duna.addQuadCurve(to: pt(cx + larg * R, Y(deBaixo)), control: pt(cx + larg * R * 0.3, Y(deBaixo - monte * 0.5)))
            duna.arco(cx, Y(deBaixo), larg * R, larg * achata * R, 0, .pi)
            p.encher(duna, t.cheio)
            meridianos(deBaixo, topo, t.fundo, 0.5, true)
        }
        if correndo, resta > 0 {
            let corre = (s * 26).truncatingRemainder(dividingBy: 11), fim = Y(deBaixo - monte)
            p.estilo(Cor.sinal, 2.4)
            var y = cy - 11 + corre
            while y < fim {
                if y + 7 > cy { p.linha(cx, max(cy, y), cx, min(fim, y + 7)) }
                y += 11
            }
        }
        p.ponto(cx, cy, 4, Cor.sinal)
        meridianos(-topo, deCima, t.cheio, 0.55, true)
        meridianos(0.03, max(0.03, deBaixo), t.cheio, 0.55, true)
        p.estilo(t.cheio, 1.6)
        for lado in [-1.0, 1] {
            p.tracar(.aberta((0...passos).map { i in let y = -topo + 2 * topo * Double(i) / Double(passos); return pt(cx + lado * raio(y) * R, Y(y)) }))
        }
        disco(-topo - altura)
    }
}

final class PecaPomodoro: Peca {
    var momento = Pomodoro(dia: "")
    var tinta = TintaDaPeca(cheio: Cor.papelClaro, fundo: Cor.flutua)
    private var horta = Horta()
    private var areia = 1.0
    private var troca: Double?

    override func desenhar(_ p: Pena, _ W: Double, _ H: Double, _ dt: Double, _ s: Double) {
        let agora = momento.areia(agoraMs()), alvo = agora == nil ? 0.0 : 1
        if let agora { areia = agora }
        let antes = troca ?? alvo, passo = dt / 0.9
        let v = Movimento.parado ? alvo : alvo > antes ? min(1, antes + passo) : max(0, antes - passo)
        troca = v
        let (giro, cheios) = horta.passo(dt, focos: momento.focosDoCiclo)
        let ampulheta = v > 0.35, u = ampulheta ? (v - 0.35) / 0.65 : 1 - v / 0.35, abre = max(0.01, 1 - pow(1 - u, 3))
        p.mover(W / 2, H / 2, escala: abre, giro: ampulheta ? (1 - abre) * .pi : 0) {
            if ampulheta {
                DesenhoAmpulheta.desenhar(p, 0, 0, min(W * 0.76, H * 0.45), resta: areia, correndo: momento.correndo, s, tinta)
            } else {
                DesenhoTomate.desenhar(p, 0, H * 0.04, min(W * 0.47, H * 0.44), giro: giro, cheios: cheios, tinta)
            }
        }
    }
}
