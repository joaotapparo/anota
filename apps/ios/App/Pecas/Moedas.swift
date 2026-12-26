import SwiftUI

final class PecaMoedas: Peca {
    struct Item: Equatable { var nome: String; var f: Double; var alerta: Bool }
    private struct Moeda { var nome: String; var alerta: Bool; var h: Elastico; var cai: Elastico; var espera: Double; var y = 0.0; var viva = true }
    private var cs: [Moeda] = []
    private var impulso = 0.0, fase = 0.0

    static func rotulo(_ i: Item) -> Rotulo { Rotulo(texto: i.nome, umaLinha: true) }

    func por(_ lista: [Item]) {
        cs = lista.enumerated().map { i, l in
            if var c = cs.first(where: { $0.nome == l.nome }) { c.h.alvo = l.f; c.alerta = l.alerta; return c }
            var h = Elastico(l.f)
            h.v = l.f
            return Moeda(nome: l.nome, alerta: l.alerta, h: h, cai: Elastico(1), espera: 0.15 + Double(i) * 0.09)
        }
        rotulos = lista.map(Self.rotulo)
    }

    override func tocar(_ q: CGPoint, _ t: CGSize) { impulso = 7 }

    override func desenhar(_ p: Pena, _ W: Double, _ H: Double, _ dt: Double, _ s: Double) {
        impulso *= exp(-dt * 1.6)
        if !Movimento.parado { fase += dt * (0.35 + impulso) }
        let cx = 92.0, R = 88.0, ry = 22.0, util = H - ry * 2 - 8 - Double(cs.count) * 9
        var y = H - ry - 4
        for i in cs.indices {
            cs[i].h.passo(dt, 34, 8)
            if cs[i].espera > 0, !Movimento.parado { cs[i].espera -= dt } else { cs[i].cai.passo(dt, 60, 9) }
            let h = max(0, cs[i].h.v) * util, topo = y - h, fora = (1 - cs[i].cai.v) * -(H + 60), boia = sin(s * 1.4 + Double(i) * 0.8) * 1.6
            let b = y + fora + boia, t = topo + fora + boia, viva = cs[i].h.alvo > 0.002 || h > 3, cor = cs[i].alerta ? Cor.sinal : Cor.tinta
            cs[i].viva = viva
            cs[i].y = (b + t) / 2 + ry * 0.4
            if viva {
                p.alfa = 1
                var corpo = Path()
                corpo.move(to: pt(cx - R, t))
                corpo.addLine(to: pt(cx - R, b))
                corpo.arco(cx, b, R, ry, .pi, 0, anti: true)
                corpo.addLine(to: pt(cx + R, t))
                corpo.arco(cx, t, R, ry, 0, .pi, anti: true)
                corpo.closeSubpath()
                p.encher(corpo, cor)
                let g = fase * (i % 2 == 0 ? 1 : -1)
                if b - t > 6 {
                    for k in 0..<72 {
                        let a = Double(k) / 72 * .pi * 2 + g, cz = cos(a)
                        if cz < 0.06 { continue }
                        p.estilo(Cor.papel, 1.2, 0.18 + cz * 0.5)
                        p.linha(cx + sin(a) * R, t + cz * ry + 3, cx + sin(a) * R, b + cz * ry - 2)
                    }
                }
                p.alfa = 1
                p.encher(.elipse(cx, t, R, ry), cor)
                p.estilo(Cor.papel, 1.5)
                p.tracar(.elipse(cx, t, R, ry))
                p.estilo(Cor.papel, 1, 0.5)
                p.tracar(.elipse(cx, t, R * 0.84, ry * 0.8))
                p.alfa = 1
            }
            y = topo - (viva ? 9 : 0)
        }
        let vis = cs.indices.filter { cs[$0].viva && cs[$0].cai.v > 0.6 }, r = espalhar(vis.map { cs[$0].y }, 34, 20, H - 16)
        caixas = [:]
        for (j, i) in vis.enumerated() {
            rotular(p, i, r[j])
            p.estilo(Cor.tinta, 1)
            p.tracar(.aberta([pt(cx + R + 3, cs[i].y), pt(cx + R + 18, r[j]), pt(cx + R + 24, r[j])]))
        }
    }
}
