import AnotaKit
import Foundation

enum FolhaDinheiro: Hashable, Identifiable {
    enum Vista: String, CaseIterable { case metas = "Metas", recorrentes = "Recorrentes", contas = "Contas" }
    case lancar
    case ficha(Lancamento.ID)
    case metas(Vista)

    var id: Self { self }
    var escura: Bool { if case .metas = self { false } else { true } }
}

struct RascunhoLancamento {
    var tipo: TipoLancamento = .saida
    var conta = ""
    var categoria: String?
    var centavos = 0
    var descricao = ""
}

extension Loja {
    func lancamento(_ id: Lancamento.ID) -> Lancamento? { dinheiro.lancamentos.first { $0.id == id } }

    func descricaoFinal(_ r: RascunhoLancamento) -> String {
        let limpa = r.descricao.trimmingCharacters(in: .whitespacesAndNewlines)
        if !limpa.isEmpty { return String(limpa.prefix(500)) }
        return r.categoria.map { dinheiro.nomeDaCategoria($0).lowercased() } ?? (r.tipo == .saida ? "gasto" : "entrada")
    }

    func criarConta(_ nome: String) {
        let nome = nome.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !nome.isEmpty else { return }
        agir { [self] in try await repo.criarConta(String(nome.prefix(200))) }
    }

    func criarCategoria(_ nome: String) {
        let nome = nome.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !nome.isEmpty else { return }
        agir { [self] in try await repo.criarCategoria(String(nome.prefix(200))) }
    }

    func lancar(_ r: RascunhoLancamento, dia: String) {
        let descricao = descricaoFinal(r)
        agir { [self] in
            let l = try await repo.lancar(conta: r.conta, categoria: r.categoria, tipo: r.tipo, centavos: r.centavos, descricao: descricao, dia: dia)
            mes = l.day.mes
            acenderIlha("✓ lançado")
            avisar("+", "\(reais(l.sinal, sinal: true)) · \(descricao)") { [weak self] in
                self?.agir { [weak self] in _ = try await self?.repo.excluirLancamento(l.id) }
            }
        }
    }

    func mudar(_ l: Lancamento, _ texto: String = "salvo", _ mudanca: @escaping @Sendable (inout Lancamento) -> Void) {
        agir { [self] in
            try await repo.editarLancamento(l.id, mudanca)
            avisar("✓", texto) { [weak self] in
                self?.agir { [weak self] in
                    _ = try await self?.repo.editarLancamento(l.id) { atual in
                        let carimbo = atual.updatedAt
                        atual = l
                        atual.updatedAt = carimbo
                    }
                }
            }
        }
    }

    func duplicar(_ l: Lancamento) {
        agir { [self] in
            let c = try await repo.duplicarLancamento(l.id)
            mes = c.day.mes
            avisar("+", "duplicado para hoje · \(l.description)") { [weak self] in
                self?.agir { [weak self] in _ = try await self?.repo.excluirLancamento(c.id) }
            }
        }
    }

    func excluir(_ l: Lancamento) {
        agir { [self] in
            try await repo.excluirLancamento(l.id)
            avisar("×", "excluído · \(l.description)") { [weak self] in
                self?.agir { [weak self] in _ = try await self?.repo.restaurarLancamento(l.id) }
            }
        }
    }

    func definirMeta(_ c: Categoria, _ centavos: Int) {
        let anterior = dinheiro.metas.first { $0.categoryId == c.id }?.monthlyLimitCents
        guard centavos != (anterior ?? 0) else { return }
        agir { [self] in
            try await repo.definirMeta(categoria: c.id, centavos: centavos > 0 ? centavos : nil)
            let nome = c.name.lowercased()
            avisar("→", centavos > 0 ? "meta de \(nome) · \(reais(centavos))" : "\(nome) sem meta") { [weak self] in
                self?.agir { [weak self] in _ = try await self?.repo.definirMeta(categoria: c.id, centavos: anterior) }
            }
        }
    }

    func conciliar(_ s: SaldoConta, real: Int) {
        guard real != s.saldoCents else { avisar("✓", "o saldo já confere"); return }
        agir { [self] in
            let a = try await repo.conciliar(conta: s.conta.id, saldoReal: real)
            avisar("→", "ajuste \(reais(a.amountCents, sinal: true)) · \(s.conta.name)") { [weak self] in
                self?.agir { [weak self] in _ = try await self?.repo.excluirAjuste(a.id) }
            }
        }
    }

    func salvarRecorrente(_ original: Recorrente?, _ r: RascunhoLancamento, regra: Regra) {
        let descricao = descricaoFinal(r)
        agir { [self] in
            if let original {
                try await repo.editarRecorrente(original.id, descricao: descricao, centavos: r.centavos, tipo: r.tipo, conta: r.conta, categoria: r.categoria, regra: regra)
            } else {
                try await repo.criarRecorrente(descricao: descricao, centavos: r.centavos, tipo: r.tipo, conta: r.conta, categoria: r.categoria, regra: regra)
            }
            avisar("↻", "\(descricao) · \(regra.texto)")
        }
    }

    func alternar(_ r: Recorrente) {
        agir { [self] in
            let nova = try await repo.ativarRecorrente(r.id, !r.active)
            avisar("↻", "\(r.description) · \(nova.active ? "ativa" : "pausada")")
        }
    }

    func excluir(_ r: Recorrente) {
        agir { [self] in
            try await repo.excluirRecorrente(r.id)
            avisar("×", "excluída · \(r.description)") { [weak self] in
                self?.agir { [weak self] in _ = try await self?.repo.restaurarRecorrente(r.id) }
            }
        }
    }
}
