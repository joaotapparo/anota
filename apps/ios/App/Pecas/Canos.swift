import SwiftUI

final class PecaCanos: Peca {
    struct Item: Equatable { var id: String; var nome: String; var dia: Int; var valor: Double; var ativa: Bool }
    private struct Saida { var item: Item; var peso: Double; var a: Elastico; var g: Elastico; var espera: Double }
    private var ps: [Saida] = []
    private var giro = 0.0, fluxo = 0.0
    private var hoje = 0
    override var xRotulos: Double { 194 }

    static func rotulos(_ l: [Item], entra: Int, livre: Int, _ fmt: (Int) -> String) -> [Rotulo] {
        l.map { Rotulo(id: $0.id, texto: $0.nome, tom: $0.ativa ? .normal : .riscado, umaLinha: true) }
            + [Rotulo(mono: "entra", texto: fmt(entra), emLinha: true), Rotulo(mono: livre < 0 ? "falta" : "livre", texto: fmt(abs(livre)), emLinha: true)]
    }

    func por(_ lista: [Item], rotulos r: [Rotulo], entra: Double, dia: Int) {
        hoje = dia
        ps = lista.enumerated().map { i, l in
            var s = ps.first { $0.item.id == l.id } ?? Saida(item: l, peso: 0, a: Elastico(), g: Elastico(), espera: 0.3 + Double(i) * 0.1)
            s.item = l
            s.peso = entra > 0 ? l.valor / entra : 1 / Double(lista.count)
            s.a.alvo = l.ativa ? 1 : 0
            s.g.alvo = l.ativa ? 0 : 4.7
            return s
        }
        rotulos = r
        caixas = [:]
    }

    override func desenhar(_ p: Pena, _ W: Double, _ H: Double, _ dt: Double, _ s: Double) {
        let cx = 76.0, R0 = 44.0, T = 0.26, y1 = 24.0, y2 = H - 26, vao = (H - 180) / Double(max(1, ps.count))
        let yi = { (i: Int) in 92 + (Double(i) + 0.5) * vao }
        if !Movimento.parado { giro += dt * 0.25; fluxo += dt * 24 }
        var f = 1.0, rs = [R0]
        for i in ps.indices {
            if ps[i].espera > 0, !Movimento.parado { ps[i].espera -= dt } else { ps[i].a.passo(dt, 60, 9) }
            ps[i].g.passo(dt, 60, 9)
            f -= ps[i].peso * max(0, ps[i].a.v)
            rs.append(max(4, R0 * max(0, f).squareRoot()))
        }
        let maior = max(0.01, ps.map(\.peso).max() ?? 0.01), ajuste = min(1, vao * 0.34 / (R0 * maior.squareRoot())), degrau = min(34, vao * 0.7)
        func raio(_ y: Double) -> Double {
            var r = R0
            for i in ps.indices { let v = max(0, min(1, (y - yi(i) + 4) / degrau)); r += (rs[i + 1] - rs[i]) * v * v * (3 - 2 * v) }
            return r
        }
        let alturas = stride(from: y1, to: y2, by: 4).map { $0 } + [y2]
        func trecho(_ a: Double, _ b: Double, _ cor: Color, _ risco: Color) {
            let ys = [a] + alturas.filter { $0 > a && $0 < b } + [b], raios = ys.map(raio)
            var c = Path()
            c.addLines(zip(ys, raios).map { pt(cx - $1, $0) })
            c.arco(cx, b, raios[raios.count - 1], raios[raios.count - 1] * T, .pi, 0, anti: true)
            zip(ys, raios).reversed().forEach { c.addLine(to: pt(cx + $1, $0)) }
            c.arco(cx, a, raios[0], raios[0] * T, 0, .pi)
            c.closeSubpath()
            p.alfa = 1
            p.encher(c, cor)
            p.recortar(c) {
                p.estilo(risco, 1, cor == Cor.papel ? 0.34 : 0.55)
                for j in 0..<22 {
                    let th = Double(j) / 22 * .pi * 2 + giro, k = cos(th), x = sin(th)
                    if k < 0.05 { continue }
                    p.tracar(.aberta(zip(ys, raios).map { pt(cx + x * $1, $0 + k * $1 * T) }))
                }
                p.alfa = cor == Cor.papel ? 0.5 : 0.7
                var y = y1 + fluxo.truncatingRemainder(dividingBy: 34)
                while y < b { if y >= a - 14 { let r = raio(y); p.tracar(.meia(cx, y, r, r * T)) }; y += 34 }
            }
            p.alfa = 1
        }
        trecho(y1, y2, Cor.papel, Cor.tinta)
        trecho(y1, y1 + 26, Cor.azul, Cor.papel)
        trecho(y2 - 26, y2, f < 0 ? Cor.sinal : Cor.azul, Cor.papel)
        p.estilo(Cor.tinta, 1.6)
        for l in [-1.0, 1.0] { p.tracar(.aberta(alturas.map { pt(cx + l * raio($0), $0) })) }
        for y in [y1 + 26, y2 - 26, y2] { let r = raio(y); p.tracar(.meia(cx, y, r, r * T)) }
        p.encher(.elipse(cx, y1, R0 + 4, (R0 + 4) * T), Cor.papel)
        p.tracar(.elipse(cx, y1, R0 + 4, (R0 + 4) * T))
        p.encher(.elipse(cx, y1, R0 - 4, (R0 - 4) * T), Cor.azul)
        p.estilo(Cor.tinta, 1.2)
        p.tracar(.elipse(cx, y1, R0 - 4, (R0 - 4) * T))
        var ys: [Double] = [], xs: [Double] = []
        for (i, q) in ps.enumerated() {
            let y = yi(i), b = max(3, R0 * q.peso.squareRoot() * ajuste), x0 = cx + raio(y) * 0.9, xe = 160.0, on = q.item.ativa
            let cheio = on && q.item.dia <= hoje, cor = cheio ? Cor.tinta : Cor.papel, risco = cheio ? Cor.papel : Cor.tinta, borda = on ? Cor.tinta : Color.hex(0x8B8983)
            var tubo = Path()
            tubo.arco(x0, y, b * 0.32, b, .pi / 2, .pi * 1.5)
            tubo.addLine(to: pt(xe, y - b))
            tubo.arco(xe, y, b * 0.32, b, -.pi / 2, .pi / 2)
            tubo.closeSubpath()
            p.encher(tubo, cor)
            p.estilo(borda, 1.4)
            p.traco = on ? [] : [3, 3]
            p.tracar(tubo)
            p.traco = []
            p.estilo(risco, 1, on ? 0.55 : 0.2)
            var x = x0 + 4 + (on ? fluxo.truncatingRemainder(dividingBy: 8) : 0)
            while x < xe - 8 { var m = Path(); m.arco(x, y, b * 0.32, b, -.pi / 2, .pi / 2); p.tracar(m); x += 8 }
            p.alfa = 1
            for x in [x0 + 7, xe - 1] {
                let h = b + 3
                var fl = Path()
                fl.move(to: pt(x - 5, y - h))
                fl.addLine(to: pt(x, y - h))
                fl.arco(x, y, h * 0.32, h, -.pi / 2, .pi / 2)
                fl.addLine(to: pt(x - 5, y + h))
                fl.arco(x - 5, y, h * 0.32, h, .pi / 2, -.pi / 2, anti: true)
                fl.closeSubpath()
                p.encher(fl, cor)
                p.estilo(cheio ? Cor.papel : borda, 1.2)
                p.tracar(fl)
            }
            let boca = Path.elipse(xe, y, b * 0.72 * 0.32, b * 0.72)
            p.encher(boca, Cor.papel)
            p.estilo(borda, 1.2)
            p.tracar(boca)
            let xv = (x0 + 7 + xe - 6) / 2, yv = y - b - 6 - 5 * max(0, q.a.v)
            p.estilo(borda, 3)
            p.linha(xv, y - b, xv, yv)
            p.encher(.elipse(xv, yv, 12, 4.6), Cor.papel)
            p.estilo(borda, 1.6)
            p.tracar(.elipse(xv, yv, 12, 4.6))
            p.larg = 1.1
            for j in 0..<3 { let a = q.g.v + Double(j) * .pi / 3; p.linha(xv - cos(a) * 11, yv - sin(a) * 4.2, xv + cos(a) * 11, yv + sin(a) * 4.2) }
            p.encher(.elipse(xv, yv, 3, 1.4), borda)
            p.texto(String(format: "%02d", q.item.dia), 0, y, Fonte.mono(11), Cor.apoio)
            ys.append(y)
            xs.append(xe + b * 0.4 + 3)
        }
        if !ps.isEmpty {
            let k = ps.filter { $0.item.dia <= hoje }.count
            let yh = k == 0 ? yi(0) - vao / 2 : k == ps.count ? yi(k - 1) + vao * 0.6 : (yi(k - 1) + yi(k)) / 2 + 4, r = raio(yh) + 5, th = sin(s * 0.9) * 1.4
            p.estilo(Cor.sinal, 2)
            p.tracar(.meia(cx, yh, r, r * T))
            p.ponto(cx + sin(th) * r, yh + cos(th) * r * T, 8, Cor.sinal)
        }
        ys += [y1 + 12, y2 - 13]
        xs += [cx + R0 + 6, cx + raio(y2) + 6]
        let ry = espalhar(ys, 20, 14, H - 16)
        for i in ys.indices where i < rotulos.count { rotular(p, i, ry[i]); p.chamada(xs[i], ys[i], 182, 190, ry[i]) }
    }
}
