import SwiftUI

final class PecaTambor: Peca {
    enum Tipo { case hoje, entra, saiu, vem, nada }
    struct Dia: Equatable { var dia: Int; var valor: Int; var tipo: Tipo; var rotulo: String }
    private var ds: [Dia] = []
    private var hs: [Elastico] = []
    private var pos = 0.0, alvo = 0.0, v = 0.0, quieto = 2.0
    private var ultimo: Int?
    private var arrasto: Double?
    private var raio = 146.0
    var aoParar: (Int) -> Void = { _ in }

    func por(_ lista: [Dia], foco: Int) {
        let maior = Double(max(lista.map(\.valor).max() ?? 1, 1)), novo = lista.count != ds.count
        hs = lista.indices.map { i in
            var h = !novo ? hs[i] : Elastico()
            h.alvo = lista[i].valor > 0 ? 0.08 + 0.92 * (Double(lista[i].valor) / maior).squareRoot() : 0
            return h
        }
        ds = lista
        if novo { alvo = Double(foco); pos = Movimento.parado ? alvo : alvo - 9; v = 0; ultimo = foco; quieto = 2 }
    }

    func arrastar(_ dy: Double) {
        if arrasto == nil { arrasto = alvo }
        alvo = (arrasto ?? 0) - dy / (raio * .pi * 2 / Double(max(1, ds.count)))
        quieto = 0
    }

    func soltar(_ sobra: Double) {
        alvo = (alvo - sobra / (raio * .pi * 2 / Double(max(1, ds.count))) * 0.35).rounded()
        arrasto = nil
        quieto = 0
    }

    private func volta(_ d: Double) -> Double { let N = Double(max(1, ds.count)); return (d.truncatingRemainder(dividingBy: N) + N * 1.5).truncatingRemainder(dividingBy: N) - N / 2 }

    override func tocar(_ q: CGPoint, _ t: CGSize) {
        guard !ds.isEmpty else { return }
        let a = asin(max(-1, min(1, (q.y - t.height / 2) / raio)))
        alvo = (pos + a / (.pi * 2 / Double(ds.count))).rounded()
        quieto = 0
    }

    override func desenhar(_ p: Pena, _ W: Double, _ H: Double, _ dt: Double, _ s: Double) {
        guard !ds.isEmpty else { return }
        let N = ds.count
        if Movimento.parado { pos = alvo.rounded(); v = 0 } else { v += ((alvo - pos) * 46 - v * 9.5) * dt; pos += v * dt }
        if arrasto == nil, abs(v) < 0.12, abs(alvo - pos) < 0.06 {
            quieto += Movimento.parado ? 1 : dt
            alvo = alvo.rounded()
            let i = ((Int(alvo) % N) + N) % N
            if quieto > 0.16, quieto < 2, i != ultimo { ultimo = i; let d = ds[i].dia; Task { self.aoParar(d) } }
        }
        let passo = Double.pi * 2 / Double(N), R = H / 2 - 4, cy = H / 2, giro = pos + sin(s * 0.8) * 0.11
        raio = R
        let x0 = 22.0, rx = 30.0, BASE = 36.0, LM = min(150, W - 142), CASCA = 0.9
        func P(_ u: Double, _ a: Double, _ r: Double = 1) -> CGPoint { pt(x0 + rx + u - rx * cos(a) * r, cy + sin(a) * R * r) }
        for k in 0..<(N * 5) {
            let a = volta(Double(k) / 5 - giro) * passo, c = cos(a)
            if c < 0.02 { continue }
            p.estilo(Cor.peca, 1.4, 0.25 + 0.75 * c)
            let q = P(0, a)
            p.linha(q.x - 20, q.y, q.x - 20 + (k % 5 == 0 ? 13 : 7), q.y)
        }
        p.alfa = 1
        let disco = Path.elipse(x0 + rx + BASE, cy, rx, R), eixo = Path.elipse(x0 + rx + BASE, cy, rx * 0.16, R * 0.16)
        p.encher(disco, Cor.papel)
        p.estilo(Cor.peca, 1.3)
        p.tracar(disco)
        for forte in [false, true] {
            p.estilo(Cor.peca, 1, forte ? 0.5 : 0.22)
            for j in 0..<(N * 3) where (j % 3 == 0) == forte { let a = (Double(j) / 3 - giro) * passo; p.linha(P(BASE, a, 0.16), P(BASE, a)) }
        }
        p.alfa = 1
        p.encher(eixo, Cor.papel)
        p.tracar(eixo)
        for i in hs.indices { hs[i].passo(dt, 40, 8) }
        var textos: [(String, Double, Double, Double, Tipo)] = []
        let ordem = ds.indices.map { ($0, volta(Double($0) - giro) * passo) }.filter { cos($0.1) > 0.02 }.sorted { cos($0.1) < cos($1.1) }
        for (i, a) in ordem {
            let d = ds[i], c = cos(a), a1 = a - passo * 0.47, a2 = a + passo * 0.47, foco = max(0, 1 - abs(volta(Double(i) - pos)) / 0.8)
            let len = BASE + hs[i].v * LM * min(1, c / 0.25) + foco * 8
            let cheio = d.tipo != .vem && d.tipo != .nada, fraco = d.tipo == .nada
            let cor = d.tipo == .hoje ? Cor.sinal : d.tipo == .entra ? Cor.azul : Cor.peca
            let borda = cheio ? Cor.papel : fraco ? Cor.fraco : Cor.peca, fundo = cheio ? cor : Cor.papel
            func face(_ ps: [CGPoint], _ riscos: [(CGPoint, CGPoint)], _ forca: Double) {
                p.alfa = 1
                p.area(ps, fundo)
                p.estilo(borda, cheio ? 1 : 1.2)
                p.tracar(.poligono(ps))
                p.estilo(borda, 1, forca)
                riscos.forEach { p.linha($0.0, $0.1) }
                p.alfa = 1
            }
            func parede(_ b: Double) {
                face([P(0, b), P(len, b), P(len, b, CASCA), P(0, b, CASCA)], [0.25, 0.5, 0.75].map { q in let r = 1 - (1 - CASCA) * q; return (P(BASE, b, r), P(len, b, r)) }, 0.5)
            }
            if a1 > 0 { parede(a1) }
            if a2 < 0 { parede(a2) }
            func arco(_ u: Double, _ r: Double, _ inverso: Bool) -> [CGPoint] { (0..<5).map { j in P(u, inverso ? a2 + (a1 - a2) * Double(j) / 4 : a1 + (a2 - a1) * Double(j) / 4, r) } }
            face(arco(len, 1, false) + arco(len, CASCA, true), [0.2, 0.4, 0.6, 0.8].map { q in let b = a1 + (a2 - a1) * q; return (P(len, b), P(len, b, CASCA)) }, 0.7)
            face(arco(0, 1, false) + arco(len, 1, true), fraco ? [] : [0.14, 0.28, 0.42, 0.57, 0.71, 0.86].map { q in let b = a1 + (a2 - a1) * q; return (P(BASE + 2, b), P(len - 1, b)) }, cheio ? 0.6 : 0.75)
            let q = P(0, a), alt = P(0, a2).y - P(0, a1).y
            if alt > 13 { p.texto("\(d.dia)", q.x + 18, q.y, Fonte.sans((11 + 9 * max(0, c - 0.5) * 2 * (0.6 + 0.4 * foco)).rounded(), .medium), cheio ? (cor == Cor.peca ? Cor.papel : .white) : fraco ? Cor.apoio : Cor.peca, ancora: .center) }
            if alt > 15, !d.rotulo.isEmpty { textos.append((d.rotulo, max(P(len, a, CASCA).x + 12, x0 + rx * 2 + BASE + 8), q.y, foco, d.tipo)) }
        }
        for (t, x, y, foco, tipo) in textos {
            p.texto(t, x, y, foco > 0.5 ? Fonte.mono(13, .medium) : Fonte.mono(11), tipo == .hoje ? Cor.sinalTexto : tipo == .entra ? Cor.azulTexto : foco > 0.5 ? Cor.peca : Cor.apoio, halo: true)
        }
    }
}
