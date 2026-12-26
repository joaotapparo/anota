import AnotaKit
import AppIntents
import SwiftUI
import WidgetKit

struct Estampa: View {
    @Environment(\.widgetRenderingMode) private var modo
    @Environment(\.colorScheme) private var esquema
    let tinta: TintaDaPeca
    let desenhar: @MainActor (Pena, CGSize, TintaDaPeca) -> Void

    var body: some View {
        Canvas { [esquema] g, t in
            _ = esquema
            if modo == .fullColor {
                let p = Pena(g)
                desenhar(p, t, tinta)
                p.descarregar()
            } else {
                var c = g
                c.addFilter(.luminanceToAlpha)
                c.drawLayer { camada in
                    let p = Pena(camada)
                    desenhar(p, t, TintaDaPeca(cheio: .white, fundo: .black))
                    p.descarregar()
                }
            }
        }
        .accessibilityHidden(true)
    }
}

extension TintaDaPeca {
    static let clara = TintaDaPeca(cheio: Cor.peca, fundo: Cor.papel)
    static let escura = TintaDaPeca(cheio: Cor.papelClaro, fundo: Cor.flutua)
}

struct TomateMini: View {
    let focos: Int
    var giro = 0.35
    var tinta = TintaDaPeca.clara

    var body: some View {
        Estampa(tinta: tinta) { p, t, tinta in
            DesenhoTomate.desenhar(p, t.width / 2, t.height * 0.56, min(t.width * 0.46, t.height * 0.48), giro: giro, cheios: Double(focos * DesenhoTomate.porFoco), tinta)
        }
    }
}

private struct NivelVivo: View {
    let trecho: ClosedRange<Date>
    let desce: Bool
    let largura: Double
    let altura: Double

    var body: some View {
        ProgressView(timerInterval: trecho, countsDown: desce) { EmptyView() } currentValueLabel: { EmptyView() }
            .progressViewStyle(.linear).tint(.black).labelsHidden()
            .frame(width: altura).scaleEffect(x: 1, y: largura / 2).rotationEffect(.degrees(-90))
            .frame(width: largura, height: altura).clipped()
    }
}

struct AmpulhetaViva: View {
    let trecho: ClosedRange<Date>
    var parada: Double?
    let tamanho: CGSize
    var tinta = TintaDaPeca.escura

    var body: some View {
        ZStack {
            Estampa(tinta: tinta) { p, t, c in DesenhoAmpulheta.vidro(p, t, frente: false, c) }
            areia(true)
            areia(false)
            if parada == nil {
                Path { c in c.move(to: pt(tamanho.width / 2, tamanho.height / 2)); c.addLine(to: pt(tamanho.width / 2, tamanho.height / 2 + DesenhoAmpulheta.medida(tamanho) * 0.72)) }
                    .stroke(Cor.sinal, style: StrokeStyle(lineWidth: tamanho.height < 60 ? 1.4 : 2, dash: [4, 3]))
            }
            Estampa(tinta: tinta) { p, t, c in DesenhoAmpulheta.vidro(p, t, frente: true, c) }
            Circle().fill(Cor.sinal).frame(width: tamanho.height < 60 ? 3.5 : 6)
        }
        .frame(width: tamanho.width, height: tamanho.height).accessibilityHidden(true)
    }

    private func areia(_ cima: Bool) -> some View {
        let f = DesenhoAmpulheta.faixa(tamanho, cima: cima)
        return Estampa(tinta: tinta) { p, t, c in DesenhoAmpulheta.areia(p, t, cima: cima, c) }
            .mask(alignment: .top) {
                Group {
                    if let parada {
                        let h = f.altura * (cima ? parada : 1 - parada)
                        Rectangle().frame(width: tamanho.width, height: h).frame(height: f.altura, alignment: .bottom)
                    } else {
                        NivelVivo(trecho: trecho, desce: cima, largura: tamanho.width, altura: f.altura)
                    }
                }
                .offset(y: f.y)
            }
    }
}

@MainActor
enum DesenhoDna {
    static func desenhar(_ p: Pena, _ t: CGSize, ocupados: [ClosedRange<Double>], agora: Double, giro: Double, _ c: TintaDaPeca) {
        let M = 5.0, cx = t.width / 2, A = t.width / 2 - 2, L = t.height - M * 2, onda = Double.pi * 2 / max(58, t.width * 1.9), meia = max(2.6, t.width * 0.085)
        let vivos = ocupados.map { (M + $0.lowerBound * L)...(M + $0.upperBound * L) }, yn = M + agora * L
        func lugar(_ y: Double, _ s: Double) -> (x: Double, y: Double, z: Double) { let g = y * onda - giro; return (cx + cos(g) * A * s, y + sin(g) * s * 2.6, sin(g) * s) }
        func ocupado(_ y: Double) -> Bool { vivos.contains { $0.contains(y) } }
        func fita(_ s: Double, _ frente: Bool) {
            var y = M, j = 0
            while y < t.height - M {
                defer { y += 2; j += 1 }
                let a = lugar(y, s), b = lugar(min(t.height - M, y + 2), s)
                if frente ? a.z < 0 : a.z >= 0 { continue }
                let viva = ocupado(y) || y >= yn, cheia = frente && viva, forca = (viva ? 1.0 : 0.45) * (frente ? 1 : 0.55)
                p.alfa = 1
                p.area([pt(a.x, a.y - meia), pt(b.x, b.y - meia - 0.5), pt(b.x, b.y + meia + 0.5), pt(a.x, a.y + meia)], cheia ? c.cheio : c.fundo)
                p.estilo(c.cheio, frente ? 1.1 : 0.8, forca)
                p.linha(a.x, a.y - meia, b.x, b.y - meia)
                p.linha(a.x, a.y + meia, b.x, b.y + meia)
                if j % 2 == 0 { p.estilo(cheia ? c.fundo : c.cheio, 0.8, cheia ? 0.5 : forca * 0.7); p.linha(a.x, a.y - meia + 0.8, a.x, a.y + meia - 0.8) }
            }
            p.alfa = 1
        }
        func degrau(_ y: Double) { let a = lugar(y, 1), b = lugar(y, -1); p.linha(a.x, a.y, b.x, b.y) }
        fita(1, false); fita(-1, false)
        p.estilo(c.cheio, 2)
        for v in vivos { var y = v.lowerBound; while y <= v.upperBound { degrau(y); y += 1 } }
        var y = M + 3
        while y < t.height - M {
            if !ocupado(y) { p.estilo(c.cheio, 1.1, y >= yn ? 0.85 : 0.35); degrau(y) }
            y += 6
        }
        p.alfa = 1
        fita(1, true); fita(-1, true)
    }
}

struct DnaMini: View {
    let ocupados: [ClosedRange<Double>]
    let agora: Double
    let giro: Double
    let tamanho: CGSize

    var body: some View {
        Estampa(tinta: .clara) { p, t, c in DesenhoDna.desenhar(p, t, ocupados: ocupados, agora: agora, giro: giro, c) }
            .overlay(alignment: .top) {
                HStack(spacing: 0) {
                    Circle().fill(Cor.sinal).frame(width: 7, height: 7)
                    Rectangle().fill(Cor.sinal).frame(height: 1.6)
                }
                .padding(.horizontal, -5).widgetAccentable()
                .offset(y: 5 + agora * (tamanho.height - 10) - 3.5).animation(.spring(duration: 0.9, bounce: 0.25), value: agora)
            }
            .frame(width: tamanho.width, height: tamanho.height).accessibilityHidden(true)
    }
}

@MainActor
enum FormaGarrafa {
    static func raio(_ u: Double) -> Double {
        func suave(_ t: Double) -> Double { t * t * (3 - 2 * t) }
        if u < 0.05 { return 0.92 + 0.08 * sin(u / 0.05 * .pi / 2) }
        if u < 0.52 { return 1 }
        if u < 0.8 { return 1 - 0.6 * suave((u - 0.52) / 0.28) }
        return u < 0.95 ? 0.4 : 0.4 + 0.08 * suave(min(1, (u - 0.95) / 0.05))
    }

    static func medida(_ t: CGSize) -> (R: Double, base: Double, alto: Double, achata: Double) {
        let R = t.width / 2 - 2, achata = 0.23
        return (R, t.height - R * achata - 2, t.height - R * achata * 1.5 - 4, achata)
    }

    static func y(_ u: Double, _ t: CGSize) -> Double { let m = medida(t); return m.base - u * m.alto }

    static func corpo(_ p: Pena, _ t: CGSize, agua: Bool, _ c: TintaDaPeca) {
        let m = medida(t), cx = t.width / 2, us = (0...60).map { Double($0) / 60 }
        func lado(_ s: Double) -> [CGPoint] { us.map { pt(cx + s * raio($0) * m.R, y($0, t)) } }
        func meridiano(_ a: Double) { p.tracar(.aberta(us.map { u in pt(cx + sin(a) * raio(u) * m.R, y(u, t) + cos(a) * raio(u) * m.R * m.achata) })) }
        if agua {
            p.encher(.poligono(lado(-1) + lado(1).reversed()), c.cheio)
            p.encher(.meia(cx, m.base, raio(0) * m.R, raio(0) * m.R * m.achata), c.cheio)
            p.estilo(c.fundo, 0.9, 0.45)
            for i in 1..<10 { meridiano(Double(i) / 10 * .pi - .pi / 2) }
        } else {
            p.estilo(c.cheio, 0.8, 0.28)
            for i in 0..<14 { meridiano(Double(i) / 14 * .pi * 2) }
        }
        p.alfa = 1
    }

    static func contorno(_ p: Pena, _ t: CGSize, _ c: TintaDaPeca) {
        let m = medida(t), cx = t.width / 2
        p.estilo(c.cheio, 1.5)
        for s in [-1.0, 1] { p.tracar(.aberta((0...60).map { let u = Double($0) / 60; return pt(cx + s * raio(u) * m.R, y(u, t)) })) }
        p.tracar(.meia(cx, m.base, raio(0) * m.R, raio(0) * m.R * m.achata))
        p.tracar(.elipse(cx, y(1, t), raio(1) * m.R, raio(1) * m.R * m.achata))
        p.traco = [2.5, 3]
        p.estilo(c.cheio, 1.2)
        p.tracar(.meia(cx, y(0.8, t), raio(0.8) * m.R, raio(0.8) * m.R * m.achata))
        p.traco = []
    }
}

struct GarrafaMini: View {
    let nivel: Double
    let ritmo: Double
    let tamanho: CGSize

    var body: some View {
        let m = FormaGarrafa.medida(tamanho), u = max(0, min(1.12, nivel)) * 0.8, topo = FormaGarrafa.y(u, tamanho), r = FormaGarrafa.raio(u) * m.R, ur = ritmo * 0.8, rr = FormaGarrafa.raio(ur) * m.R + 3
        ZStack(alignment: .top) {
            Estampa(tinta: .clara) { p, t, c in FormaGarrafa.corpo(p, t, agua: false, c) }
            Estampa(tinta: TintaDaPeca(cheio: Cor.azul, fundo: Cor.papel)) { p, t, c in FormaGarrafa.corpo(p, t, agua: true, c) }
                .mask(alignment: .top) { Rectangle().frame(height: tamanho.height).offset(y: topo) }.opacity(nivel > 0.004 ? 1 : 0).widgetAccentable()
            Ellipse().fill(Cor.azul).strokeBorder(Cor.papel, lineWidth: 1.2).frame(width: r * 2, height: r * m.achata * 2)
                .offset(y: topo - r * m.achata).opacity(nivel > 0.004 ? 1 : 0).widgetAccentable()
            Estampa(tinta: .clara) { p, t, c in FormaGarrafa.contorno(p, t, c) }
            Ellipse().trim(from: 0, to: 0.5).stroke(Cor.sinal, lineWidth: 1.8).frame(width: rr * 2, height: rr * m.achata * 2).offset(y: FormaGarrafa.y(ur, tamanho) - rr * m.achata)
        }
        .animation(.spring(duration: 1.1, bounce: 0.35), value: nivel)
        .frame(width: tamanho.width, height: tamanho.height).accessibilityHidden(true)
    }
}

struct MoedasMini: View {
    let fracao: Double
    let tamanho: CGSize
    private let total = 8

    var body: some View {
        let cheias = fracao <= 0 ? 0 : max(1, min(total, Int((fracao * Double(total)).rounded(.up)))), alerta = fracao >= 0.9
        let R = tamanho.width / 2 - 2, ry = R * 0.25, alto = (tamanho.height - ry * 2 - 4) / Double(total)
        ZStack(alignment: .bottom) {
            ForEach(0..<total, id: \.self) { i in
                let cheia = i < cheias
                ZStack {
                    moeda(TintaDaPeca(cheio: Cor.papelClaro.opacity(0.4), fundo: Cor.flutua), cheia: false, alto: alto, ry: ry)
                    moeda(TintaDaPeca(cheio: alerta && i == cheias - 1 ? Cor.sinal : Cor.papelClaro, fundo: Cor.flutua), cheia: true, alto: alto, ry: ry)
                        .offset(y: cheia ? 0 : -tamanho.height).opacity(cheia ? 1 : 0)
                        .animation(.spring(duration: 0.7, bounce: 0.35).delay(Double(i) * 0.06), value: cheia)
                }
                .frame(width: tamanho.width, height: alto + ry * 2 + 2).offset(y: -Double(i) * alto)
            }
        }
        .frame(width: tamanho.width, height: tamanho.height, alignment: .bottom).accessibilityHidden(true)
    }

    private func moeda(_ tinta: TintaDaPeca, cheia: Bool, alto: Double, ry: Double) -> some View {
        Estampa(tinta: tinta) { p, t, c in
            let cx = t.width / 2, R = t.width / 2 - 2, y = ry + 1, h = alto - 2.5
            var lado = Path()
            lado.move(to: pt(cx - R, y))
            lado.addLine(to: pt(cx - R, y + h))
            lado.arco(cx, y + h, R, ry, .pi, 0, anti: true)
            lado.addLine(to: pt(cx + R, y))
            lado.arco(cx, y, R, ry, 0, .pi, anti: true)
            lado.closeSubpath()
            p.encher(lado, cheia ? c.cheio : c.fundo)
            p.encher(.elipse(cx, y, R, ry), cheia ? c.cheio : c.fundo)
            if cheia {
                p.estilo(c.fundo, 0.9, 0.5)
                for k in 1..<22 { let a = Double(k) / 22 * .pi - .pi / 2; p.linha(cx + sin(a) * R, y + cos(a) * ry + 1.5, cx + sin(a) * R, y + h + cos(a) * ry - 1) }
                p.estilo(c.fundo, 1.1)
                p.tracar(.elipse(cx, y, R, ry))
                p.estilo(c.fundo, 0.8, 0.5)
                p.tracar(.elipse(cx, y, R * 0.8, ry * 0.76))
                p.alfa = 1
            } else {
                p.estilo(c.cheio, 1)
                p.tracar(lado)
                p.tracar(.elipse(cx, y, R, ry))
            }
        }
    }
}

struct FichaHabito: View {
    let h: HabitoDoDia
    let lado: Double

    var body: some View {
        ZStack {
            face(false).opacity(h.feito ? 0 : 1)
            face(true).rotation3DEffect(.degrees(180), axis: (0, 1, 0)).opacity(h.feito ? 1 : 0)
        }
        .rotation3DEffect(.degrees(h.feito ? 180 : 0), axis: (0, 1, 0), perspective: 0.5)
        .animation(.spring(duration: 0.8, bounce: 0.3), value: h.feito)
        .frame(width: lado, height: lado)
    }

    private func face(_ cheia: Bool) -> some View {
        ZStack {
            Estampa(tinta: .clara) { p, t, c in
                let cx = t.width / 2 - 1.5, cy = t.height / 2 - 1, R = t.width / 2 - 4
                p.encher(.elipse(cx + 3, cy + 2, R, R), c.fundo)
                p.estilo(c.cheio, 1.2)
                p.tracar(.elipse(cx + 3, cy + 2, R, R))
                p.encher(.elipse(cx, cy, R, R), cheia ? c.cheio : c.fundo)
                p.tracar(.elipse(cx, cy, R, R))
                p.estilo(cheia ? c.fundo : c.cheio, 0.9, 0.6)
                for i in 0..<36 { let a = Double(i) / 36 * .pi * 2; p.linha(cx + cos(a) * R * 0.8, cy + sin(a) * R * 0.8, cx + cos(a) * R * 0.94, cy + sin(a) * R * 0.94) }
                p.alfa = 1
            }
            Group {
                if cheia { Image(systemName: "checkmark").font(.system(size: lado * 0.28, weight: .semibold)).foregroundStyle(Cor.papel) } else { Text("\(h.serie)").font(Fonte.sans(lado * 0.36, .medium)).tracking(-0.6).foregroundStyle(Cor.tinta) }
            }
            .offset(x: -1.5, y: -1)
        }
    }
}

struct Pilula: ViewModifier {
    @Environment(\.widgetRenderingMode) private var modo
    let fundo: Color
    let letra: Color

    func body(content: Content) -> some View {
        let cheia = modo == .fullColor
        content.foregroundStyle(cheia ? letra : .primary).frame(height: 34).background(cheia ? fundo : .clear, in: Capsule()).overlay { if !cheia { Capsule().strokeBorder(.primary, lineWidth: 1.5) } }
    }
}
