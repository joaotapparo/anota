import AnotaKit
import SwiftUI
import WidgetKit

struct Vitrine: View {
    @Environment(Loja.self) private var loja

    var body: some View {
        let e = Entrada(date: .now, resumo: resumo)
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                Mono("widgets")
                HStack(alignment: .top, spacing: 16) {
                    moldura(158, 158) { HabitosVista(e: e, familiaFixa: .systemSmall) }
                    moldura(158, 158, escuro: true) { GastoVista(e: e, familiaFixa: .systemSmall) }
                }
                HStack(alignment: .top, spacing: 16) {
                    moldura(158, 158) { FocoVista(e: EntradaFoco(date: .now, p: loja.pomodoro), familiaFixa: .systemSmall) }
                    moldura(158, 158) { GarrafaVista(e: e, familiaFixa: .systemSmall) }
                }
                moldura(338, 158) { HojeVista(e: e, familiaFixa: .systemMedium) }
                HStack(alignment: .top, spacing: 16) {
                    moldura(158, 158) { HojeVista(e: e, familiaFixa: .systemSmall) }
                    VStack(spacing: 12) {
                        redondo { BloqueioVista(e: e, familiaFixa: .accessoryCircular) }
                        redondo { InboxVista(e: e) }
                    }
                }
                moldura(338, 80) { BloqueioVista(e: e, familiaFixa: .accessoryRectangular) }
                moldura(338, 354) { HojeVista(e: e, familiaFixa: .systemLarge) }
                moldura(338, 158) { HabitosVista(e: e, familiaFixa: .systemMedium) }
                moldura(338, 158, escuro: true) { GastoVista(e: e, familiaFixa: .systemMedium) }
            }
            .padding(20).padding(.bottom, 190)
        }
        .defaultScrollAnchor(ProcessInfo.processInfo.arguments.contains("-anota-fim") ? .bottom : ProcessInfo.processInfo.arguments.contains("-anota-meio") ? .center : .top)
        .accessibilityIdentifier("vitrine")
    }

    private var resumo: Resumo {
        if ProcessInfo.processInfo.arguments.contains("-anota-exemplo") { return Provedor.exemplo }
        var r = Resumo()
        r.abertas = loja.painel.hoje.abertas
        r.feitas = loja.painel.hoje.feitas.count
        r.total = loja.painel.hoje.total
        r.semArea = loja.quadro.todas.filter(\.semArea).count
        r.habitos = loja.painel.habitos
        r.saldoCents = loja.mesFinanceiro.saldoTotalCents
        r.gastoCents = loja.mesFinanceiro.saidasCents
        r.metasPct = loja.mesFinanceiro.metasPct
        r.limiteCents = loja.mesFinanceiro.metas.reduce(0) { $0 + ($1.limiteCents ?? 0) }
        r.agua = loja.painel.agua
        r.categorias = loja.dinheiro.categoriasUsadas(4)
        return r
    }

    private func moldura<C: View>(_ l: CGFloat, _ a: CGFloat, escuro: Bool = false, @ViewBuilder _ c: () -> C) -> some View {
        c().padding(15).frame(width: l, height: a).background(escuro ? Cor.flutua : Cor.papel).clipShape(RoundedRectangle(cornerRadius: 22)).overlay(RoundedRectangle(cornerRadius: 22).strokeBorder(Cor.tinta, lineWidth: 1.5))
    }

    private func redondo<C: View>(@ViewBuilder _ c: () -> C) -> some View { c().foregroundStyle(Cor.tinta).frame(width: 72, height: 72).overlay(Circle().strokeBorder(Cor.tinta, lineWidth: 1.5)) }
}
