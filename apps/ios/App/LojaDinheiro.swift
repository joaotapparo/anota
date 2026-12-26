import AnotaKit
import Foundation

struct RascunhoLancamento {
    var tipo: TipoLancamento = .saida
    var conta = ""
    var categoria: String?
    var centavos = 0
    var descricao = ""
    var devedor: String?
    var comoTarefa = false
    var varia = false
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
            let l = try await repo.lancar(conta: r.conta, categoria: r.categoria, tipo: r.tipo, centavos: r.centavos, descricao: descricao, dia: dia, devedor: r.tipo == .saida ? r.devedor : nil)
            mes = l.day.mes
            avisar("+", "\(reais(l.sinal, sinal: true)) · \(curto(descricao))", azul: l.kind == .entrada) { [weak self] in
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
                try await repo.editarRecorrente(original.id, descricao: descricao, centavos: r.centavos, tipo: r.tipo, conta: r.conta, categoria: r.categoria, regra: regra, comoTarefa: r.comoTarefa, varia: r.varia)
            } else {
                try await repo.criarRecorrente(descricao: descricao, centavos: r.centavos, tipo: r.tipo, conta: r.conta, categoria: r.categoria, regra: regra, comoTarefa: r.comoTarefa, varia: r.varia)
            }
            avisar("↻", "\(descricao) · \(regra.texto)\(r.comoTarefa ? " · tarefa" : "")")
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

    func receber(_ l: Lancamento) {
        let hoje = diaAtual()
        mudar(l, "recebido de \(l.reimbursableBy ?? "") · \(reais(l.amountCents))") { $0.reimbursedOn = hoje }
    }

    func devolveu(_ nome: String) {
        let hoje = diaAtual(), ls = dinheiro.aReceber.filter { $0.reimbursableBy == nome }
        agir { [self] in
            for l in ls { try await repo.editarLancamento(l.id) { $0.reimbursedOn = hoje } }
            avisar("✓", "\(nome) devolveu", azul: true) { [weak self] in
                self?.agir { [weak self] in for l in ls { _ = try await self?.repo.editarLancamento(l.id) { $0.reimbursedOn = nil } } }
            }
        }
    }

    func anotarCompras(_ texto: String) async -> Int {
        guard let itens = try? await repo.anotarCompras(texto) else { return 0 }
        agir {}
        return itens.count
    }

    func marcarCompra(_ i: ItemCompra) {
        agir { [self] in try await repo.marcarCompra(i.id, i.checkedAt == nil) }
    }

    func excluirCompra(_ i: ItemCompra) {
        agir { [self] in
            try await repo.excluirCompra(i.id)
            avisar("×", "tirado da lista · \(i.title)") { [weak self] in
                self?.agir { [weak self] in try await self?.repo.restaurarCompra(i.id) }
            }
        }
    }

    func fecharCompras(centavos: Int, conta: String?, categoria: String?) {
        let nomes = dinheiro.compras.filter { $0.checkedAt != nil }.map(\.title).joined(separator: ", ")
        agir { [self] in
            var lancado: Lancamento?
            if centavos > 0, let conta {
                lancado = try await repo.lancar(conta: conta, categoria: categoria, tipo: .saida, centavos: centavos, descricao: "compras", notas: String(nomes.prefix(1000)), dia: diaAtual())
            }
            let ids = try await repo.fecharCompras(), l = lancado
            avisar("✓", l.map { "lista fechada · −\(reais($0.amountCents))" } ?? "lista fechada") { [weak self] in
                self?.agir { [weak self] in
                    if let l { _ = try await self?.repo.excluirLancamento(l.id) }
                    try await self?.repo.reabrirCompras(ids)
                }
            }
        }
    }
}
