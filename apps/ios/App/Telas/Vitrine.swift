import AnotaKit
import GRDB
import SwiftUI
import WidgetKit

struct Vitrine: View {
    @Environment(Loja.self) private var loja
    @Environment(\.paleta) private var p

    var body: some View {
        let e = Entrada(date: .now, resumo: resumo, paleta: p)
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                Text("widgets").rotulo(p)
                HStack(alignment: .top, spacing: 16) {
                    moldura(158, 158) { HojeVista(e: e, familiaFixa: .systemSmall) }
                    VStack(spacing: 12) {
                        moldura(72, 72, claro: true) { BloqueioVista(e: e, familiaFixa: .accessoryCircular) }
                        moldura(72, 72, claro: true) { InboxVista(e: e) }
                    }
                }
                moldura(338, 158) { HojeVista(e: e, familiaFixa: .systemMedium) }
                moldura(338, 72, claro: true) { BloqueioVista(e: e, familiaFixa: .accessoryRectangular) }
                moldura(338, 354) { HojeVista(e: e, familiaFixa: .systemLarge) }
                moldura(158, 158) { HabitosVista(e: e, familiaFixa: .systemSmall) }
                moldura(338, 158) { HabitosVista(e: e, familiaFixa: .systemMedium) }
                moldura(158, 158) { GastoVista(e: e, familiaFixa: .systemSmall) }
                moldura(338, 158) { GastoVista(e: e, familiaFixa: .systemMedium) }
            }
            .padding(20)
        }
        .accessibilityIdentifier("vitrine")
    }

    private var resumo: Resumo {
        var r = Resumo()
        r.abertas = loja.painel.hoje.abertas
        r.feitas = loja.painel.hoje.feitas.count
        r.total = loja.painel.hoje.total
        r.inbox = loja.painel.inbox.count
        r.habitos = loja.painel.habitos
        r.saldoCents = loja.mesFinanceiro.saldoTotalCents
        r.gastoCents = loja.mesFinanceiro.saidasCents
        r.metasPct = loja.mesFinanceiro.metasPct
        r.categorias = loja.dinheiro.categoriasUsadas(4)
        return r
    }

    private func moldura<C: View>(_ l: CGFloat, _ a: CGFloat, claro: Bool = false, @ViewBuilder _ c: () -> C) -> some View {
        c()
            .padding(claro ? 6 : 16)
            .frame(width: l, height: a)
            .foregroundStyle(claro ? Color.white : p.texto)
            .background(claro ? Color.black.opacity(0.55) : p.fundo)
            .clipShape(RoundedRectangle(cornerRadius: claro ? 36 : 22, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: claro ? 36 : 22, style: .continuous).stroke(p.linha2))
    }
}
