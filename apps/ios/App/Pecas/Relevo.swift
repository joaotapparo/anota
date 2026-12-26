import SwiftUI

final class PecaRelevo: Peca {
    struct Dia: Equatable { var v: Double; var menor: Bool; var evento: Bool; var entra: Bool }
    private var ds: [Dia] = []
    private var hs: [Elastico] = []
    private var esperas: [Double] = []
    private var teto = Elastico(1), chao = Elastico()

    func por(_ lista: [Dia]) {
        let novo = hs.count != lista.count
        hs = lista.indices.map { i in var h = novo ? Elastico() : hs[i]; h.alvo = lista[i].v; return h }
        if novo { esperas = lista.indices.map { 0.1 + Double($0) * 0.014 } }
        ds = lista
        teto.alvo = max(lista.map(\.v).max() ?? 1, 1)
        chao.alvo = min(0, lista.map(\.v).min() ?? 0)
        if novo { teto.v = teto.alvo; chao.v = chao.alvo }
    }

    override func desenhar(_ p: Pena, _ W: Double, _ H: Double, _ dt: Double, _ s: Double) {
        guard !ds.isEmpty else { return }
        teto.passo(dt, 50, 10)
        chao.passo(dt, 50, 10)
        let DX = 26.0, DY = -16.0, w = (W - DX - 2) / Double(ds.count), cima = 44.0, n = max(2, Int((w / 3.7).rounded()))
        let y = { (v: Double) in cima + (self.teto.v - v) / max(1, self.teto.v - self.chao.v) * (H - cima - 6) }
        let z = y(0)
        for i in hs.indices { if esperas[i] > 0, !Movimento.parado { esperas[i] -= dt } else { hs[i].passo(dt, 60, 9) } }
        let ts = hs.map { y($0.v) }
        for (i, d) in ds.enumerated() {
            let x = 1 + Double(i) * w, x2 = x + w, neg = hs[i].v < 0, cor = neg || d.menor ? Cor.sinal : d.entra ? Cor.azul : Cor.tinta
            let cheio = neg || d.menor || d.evento, risco = cheio ? Cor.papel : Cor.tinta, fundo = cheio ? cor : Cor.papel
            let a = neg ? z : ts[i], b = neg ? ts[i] : z, prox = i + 1 < ts.count ? ts[i + 1] : z, ant = i > 0 ? ts[i - 1] : 1e4
            let qs = (0..<n).map { x + (Double($0) + 0.5) / Double(n) * w }
            p.alfa = 1
            p.area([pt(x, a), pt(x2 + 0.4, a), pt(x2 + DX + 0.4, a + DY), pt(x + DX, a + DY)], fundo)
            p.estilo(risco, 1, 0.5)
            qs.forEach { p.linha($0, a, $0 + DX, a + DY) }
            p.estilo(Cor.tinta, 1.2)
            p.linha(x + DX, a + DY, x2 + DX, a + DY)
            if !neg, abs(ant - ts[i]) > 0.6 { p.linha(x, a, x + DX, a + DY) }
            if neg ? prox < b - 0.6 : prox > a + 0.6 {
                p.area([pt(x2, a), pt(x2 + DX, a + DY), pt(x2 + DX, b + DY), pt(x2, b)], fundo)
                p.estilo(risco, 1, 0.5)
                for j in 1..<5 { let q = Double(j) / 5; p.linha(x2 + DX * q, a + DY * q, x2 + DX * q, b + DY * q) }
                p.estilo(Cor.tinta, 1.2)
                if neg { p.linha(x2, b, x2 + DX, b + DY) } else { p.linha(x2, a, x2 + DX, a + DY) }
                p.linha(x2 + DX, a + DY, x2 + DX, b + DY)
            }
            p.alfa = 1
            p.area([pt(x, a), pt(x2 + 0.4, a), pt(x2 + 0.4, b), pt(x, b)], fundo)
            p.estilo(risco, 1.1, 0.5)
            qs.forEach { p.linha($0, a + 1, $0, b) }
            p.estilo(Cor.tinta, 1.4)
            p.linha(x, ts[i], x2, ts[i])
            let antes = i > 0 ? ts[i - 1] : z
            if abs(antes - ts[i]) > 0.6 { p.linha(x, min(ts[i], antes), x, max(ts[i], antes)) }
        }
        p.estilo(Cor.tinta, 1.4)
        p.linha(0, z, W - DX, z)
        for (i, d) in ds.enumerated() where d.evento {
            let x = 1 + (Double(i) + 0.5) * w + DX / 2, yy = min(ts[i], z) + DY / 2, h = 15 + sin(s * 2 + Double(i)) * 1.6, c = d.entra ? Cor.azul : Cor.tinta
            p.estilo(c, 1.4)
            p.linha(x, yy, x, yy - h)
            p.ponto(x, yy - h, 5, c)
        }
        let ya = max(8, min(ts[0], z) - 28)
        p.estilo(Cor.sinal, 2)
        p.linha(1, z, 1, ya)
        p.ponto(8, ya, 8, Cor.sinal)
    }
}
