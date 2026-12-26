import AnotaKit
import SwiftUI

struct FolhaLancar: View {
    @Environment(Loja.self) private var loja
    @Environment(\.tom) private var tom
    let categoria: String?
    @State private var r = RascunhoLancamento()
    @State private var dia = ""
    @State private var calendario = false
    @State private var devolvem = false
    @State private var pronto = false

    var body: some View {
        let hoje = loja.diaAtual(), ontem = DiaLocal.somar(hoje, -1) ?? hoje
        VStack(alignment: .leading, spacing: 0) {
            FTopo(texto: "lançar")
            HStack(spacing: 8) {
                Op(texto: "saiu", ligado: r.tipo == .saida, id: "tipo-saída") { r.tipo = .saida }
                Op(texto: "entrou", ligado: r.tipo == .entrada, id: "tipo-entrada") { r.tipo = .entrada }
            }
            .padding(.top, 16)
            FNumero(texto: reais(r.centavos), cor: r.tipo == .entrada ? tom.entra : nil, id: "lancar-valor")
            leitura.lineLimit(1).accessibilityIdentifier("lancar-leitura")
            TextField("", text: $r.descricao, prompt: Text("o que foi?").foregroundStyle(tom.apoio)).font(Fonte.sans(17)).foregroundStyle(tom.texto).submitLabel(.done).frame(minHeight: 48)
                .overlay(alignment: .bottom) { Regua() }.padding(.top, 4).accessibilityIdentifier("lancar-descricao")
            Trilho {
                ForEach(loja.dinheiro.categoriasUsadas(100)) { c in Op(texto: c.name, ligado: r.categoria == c.id, id: "categoria-\(c.name)") { r.categoria = r.categoria == c.id ? nil : c.id } }
            }
            .padding(.top, 10)
            Trilho {
                ForEach(loja.mesFinanceiro.contas) { s in Op(texto: s.conta.name, ligado: r.conta == s.id, id: "escolher-\(s.conta.name)") { r.conta = s.id } }
                Op(texto: "hoje", ligado: dia == hoje, id: "dia-hoje") { dia = hoje; calendario = false }
                Op(texto: "ontem", ligado: dia == ontem, id: "dia-ontem") { dia = ontem; calendario = false }
                Op(texto: dia == hoje || dia == ontem ? "outro dia" : rotuloDoDia(dia, hoje: hoje), ligado: dia != hoje && dia != ontem, id: "dia-outro") { withAnimation(.smooth) { calendario.toggle() } }
                if r.tipo == .saida { Op(texto: r.devedor.map { "\($0) devolve" } ?? "devolvem?", ligado: r.devedor != nil || devolvem, id: "devolvem") { withAnimation(.smooth) { devolvem.toggle() } } }
            }
            .padding(.top, 2)
            if devolvem, r.tipo == .saida { SeletorDevedor(devedores: loja.dinheiro.devedores, atual: r.devedor) { r.devedor = $0 } }
            if calendario { Calendario(escolhido: dia, hoje: hoje) { dia = $0; calendario = false } } else { Teclado(centavos: $r.centavos) }
            FPe { Pil(texto: "Lançar", icone: "checkmark", id: "lancar-ok", ligada: r.centavos > 0 && !r.conta.isEmpty) { loja.lancar(r, dia: dia); loja.folha = nil } }
        }
        .onAppear(perform: preparar)
    }

    private var leitura: some View {
        if r.centavos == 0 { return Mono("digite o valor") }
        guard r.tipo == .saida, r.devedor == nil, let c = r.categoria, let limite = loja.dinheiro.metas.first(where: { $0.categoryId == c })?.monthlyLimitCents else {
            return Mono("\(r.tipo == .saida ? "sai de" : "entra em") \(loja.dinheiro.nomeDaConta(r.conta))")
        }
        let resto = limite - loja.dinheiro.mes(dia.mes).gasto(c) - r.centavos, nome = loja.dinheiro.nomeDaCategoria(c).lowercased()
        return resto >= 0 ? Mono("sobram \(reais(resto)) da meta de \(nome)") : Mono("passa \(reais(-resto)) da meta de \(nome)", cor: tom.alerta)
    }

    private func preparar() {
        guard !pronto else { return }
        pronto = true
        dia = loja.diaAtual()
        if let categoria, loja.dinheiro.categorias.contains(where: { $0.id == categoria }) { r.categoria = categoria }
        r.conta = loja.dinheiro.contaHabitual(r.categoria) ?? loja.mesFinanceiro.contas.first?.id ?? ""
    }
}

struct SeletorDevedor: View {
    let devedores: [String]
    let atual: String?
    let escolher: (String?) -> Void
    @State private var nomeando = false
    @State private var nome = ""

    var body: some View {
        let nomes = atual.map { [$0] + devedores.filter { d in d != atual } } ?? devedores
        FCampo(nome: "devolvem") {
            Op(texto: "não", ligado: atual == nil, id: "devedor-nenhum", altura: 34) { escolher(nil) }
            ForEach(nomes.prefix(4), id: \.self) { d in Op(texto: d, ligado: d == atual, id: "devedor-\(d)", altura: 34) { escolher(d) } }
            Op(texto: "outra pessoa", id: "devedor-outro", altura: 34) { nomeando = true }
        }
        .alert("Quem vai devolver?", isPresented: $nomeando) {
            TextField("nome", text: $nome)
            Button("Cancelar", role: .cancel) { nome = "" }
            Button("Pronto") {
                let limpo = nome.trimmingCharacters(in: .whitespacesAndNewlines)
                if !limpo.isEmpty { escolher(String(limpo.prefix(200))) }
                nome = ""
            }
        }
    }
}

struct FolhaGasto: View {
    @Environment(Loja.self) private var loja
    @Environment(\.tom) private var tom
    let l: Lancamento
    @State private var descricao = ""
    @State private var centavos = 0
    @State private var teclado = false
    @State private var calendario = false
    @State private var saindo = false

    var body: some View {
        let hoje = loja.diaAtual(), ontem = DiaLocal.somar(hoje, -1) ?? hoje, dados = loja.dinheiro
        VStack(alignment: .leading, spacing: 0) {
            FTopo(texto: l.kind == .entrada ? "entrada" : "gasto")
            Button { withAnimation(.smooth(duration: 0.3)) { if teclado { gravarValor() }; teclado.toggle() } } label: { FNumero(texto: reais(teclado ? centavos : l.amountCents), cor: l.kind == .entrada ? tom.entra : nil, id: "ficha-valor") }
                .buttonStyle(.plain).accessibilityHint("Toque para mudar o valor").accessibilityIdentifier("ficha-mudar")
            FEscrita(texto: $descricao, dica: "descrição", id: "ficha-descricao").padding(.top, -14).padding(.bottom, 8)
            if teclado {
                Teclado(centavos: $centavos)
                FPe { Botao(texto: "Gravar valor", cheio: true, id: "valor-gravar", ligado: centavos > 0) { gravarValor(); withAnimation(.smooth(duration: 0.3)) { teclado = false } } }.padding(.bottom, 12)
            }
            Regua()
            if l.kind == .saida {
                FCampo(nome: "categoria") {
                    ForEach(dados.categorias) { c in op(c.name, l.categoryId == c.id, "ficha-categoria-\(c.name)") { if c.id != l.categoryId { loja.mudar(l) { $0.categoryId = c.id } } } }
                    op("nenhuma", l.categoryId == nil, "ficha-categoria-nenhuma") { if l.categoryId != nil { loja.mudar(l) { $0.categoryId = nil } } }
                }
            }
            FCampo(nome: "conta") {
                ForEach(dados.contas.filter { !$0.archived || $0.id == l.accountId }) { c in op(c.name, l.accountId == c.id, "ficha-conta-\(c.name)") { if c.id != l.accountId { loja.mudar(l, "movido para \(c.name)") { $0.accountId = c.id } } } }
            }
            FCampo(nome: "dia") {
                op("hoje", l.day == hoje, "ficha-dia-hoje") { mudarDia(hoje) }
                op("ontem", l.day == ontem, "ficha-dia-ontem") { mudarDia(ontem) }
                op(l.day == hoje || l.day == ontem ? "outro dia" : rotuloDoDia(l.day, hoje: hoje), l.day != hoje && l.day != ontem, "ficha-dia-outro") { withAnimation(.smooth) { calendario.toggle() } }
            }
            if calendario { Calendario(escolhido: l.day, hoje: hoje) { mudarDia($0); calendario = false } }
            FCampo(nome: "tipo") {
                op("saiu", l.kind == .saida, "ficha-tipo-saída") { mudarTipo(.saida) }
                op("entrou", l.kind == .entrada, "ficha-tipo-entrada") { mudarTipo(.entrada) }
            }
            if l.kind == .saida {
                SeletorDevedor(devedores: dados.devedores, atual: l.reimbursableBy) { quem in
                    guard quem != l.reimbursableBy else { return }
                    loja.mudar(l, quem.map { "a receber de \($0)" } ?? "salvo") { $0.reimbursableBy = quem; if quem == nil { $0.reimbursedOn = nil } }
                }
            }
            if let quem = l.reimbursableBy {
                FLinha(titulo: l.reimbursedOn.map { "\(quem) devolveu \(rotuloDoDia($0, hoje: hoje))" } ?? "\(quem) ainda deve") { EmptyView() } depois: {
                    if l.reimbursedOn == nil { Op(texto: "recebi", id: "ficha-recebi") { loja.receber(l) } } else { Op(texto: "não recebi", id: "ficha-nao-recebi") { loja.mudar(l, "voltou a ficar em aberto") { $0.reimbursedOn = nil } } }
                }
            }
            if let rec = l.recurringId { Mono(dados.recorrentes.first { $0.id == rec }.map { "gerado por \($0.description) · \(Regra($0).texto)" } ?? "gerado por uma conta fixa excluída", 11).padding(.top, 14) }
            if l.notes == valorEstimado { Mono("valor estimado, corrija quando a conta chegar", 11).padding(.top, 6) }
            FPe {
                Botao(texto: "Pronto", cheio: true, id: "ficha-pronto") { loja.folha = nil }
                Redondo(icone: "doc.on.doc", rotulo: "Duplicar", id: "ficha-duplicar") { saindo = true; loja.duplicar(l); loja.folha = nil }
                Redondo(icone: "trash", perigo: true, rotulo: "Excluir", id: "ficha-excluir") { saindo = true; loja.excluir(l); loja.folha = nil }
            }
        }
        .animation(.smooth(duration: 0.3), value: l)
        .onAppear { descricao = l.description; centavos = l.amountCents }
        .onChange(of: l.description) { _, nova in descricao = nova }
        .onChange(of: l.amountCents) { _, novo in centavos = novo }
        .onDisappear {
            let nova = String(descricao.trimmingCharacters(in: .whitespacesAndNewlines).prefix(500)), valor = teclado && centavos > 0 ? centavos : l.amountCents
            if !saindo, (!nova.isEmpty && nova != l.description) || valor != l.amountCents { loja.mudar(l) { if !nova.isEmpty { $0.description = nova }; $0.amountCents = valor } }
        }
    }

    private func op(_ t: String, _ on: Bool, _ id: String, _ acao: @escaping () -> Void) -> Op { Op(texto: t, ligado: on, id: id, altura: 34, acao: acao) }
    private func gravarValor() { let v = centavos; if v > 0, v != l.amountCents { loja.mudar(l) { $0.amountCents = v } } }
    private func mudarDia(_ d: String) { if d != l.day { loja.mudar(l) { $0.day = d } } }
    private func mudarTipo(_ t: TipoLancamento) {
        guard t != l.kind else { return }
        loja.mudar(l) { $0.kind = t; if t == .entrada { $0.reimbursableBy = nil; $0.reimbursedOn = nil } }
    }
}

struct FolhaSaldo: View {
    @Environment(Loja.self) private var loja
    @State var conta: String?
    @State private var centavos = 0
    @State private var negativo = false

    var body: some View {
        let contas = loja.dinheiro.mes(loja.diaAtual().mes).contas, s = contas.first { $0.id == conta } ?? contas.first
        VStack(alignment: .leading, spacing: 0) {
            FTopo(texto: "ajustar saldo")
            if contas.count > 1 { Trilho { ForEach(contas) { c in Op(texto: c.conta.name, ligado: c.id == s?.id, id: "saldo-conta-\(c.conta.name)") { conta = c.id } } }.padding(.top, 13) }
            FTexto("Quanto \(s?.conta.name ?? "a conta") tem de verdade agora? A diferença vira um ajuste, fora dos gastos.")
            FNumero(texto: "\(negativo ? "−" : "")\(reais(centavos))", id: "valor-digitado")
            HStack {
                Mono("no Anota: \(comReais(s?.saldoCents ?? 0))")
                Spacer()
                Op(texto: "negativo", ligado: negativo, id: "saldo-negativo") { negativo.toggle() }
            }
            Teclado(centavos: $centavos)
            FPe { Pil(texto: "Gravar ajuste", icone: "checkmark", id: "valor-gravar", ligada: s != nil) { if let s { loja.conciliar(s, real: negativo ? -centavos : centavos) }; loja.folha = nil } }
        }
    }
}

struct FolhaLimite: View {
    @Environment(Loja.self) private var loja
    let c: Categoria
    @State private var centavos = 0

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            FTopo(texto: "limite por mês · \(c.name)")
            FNumero(texto: reais(centavos), id: "valor-digitado")
            Mono(centavos == 0 ? "zero tira a meta" : "gasto no mês: \(comReais(loja.dinheiro.mes(loja.diaAtual().mes).gasto(c.id)))")
            Teclado(centavos: $centavos)
            FPe { Pil(texto: "Gravar limite", icone: "checkmark", id: "valor-gravar") { loja.definirMeta(c, centavos); loja.folha = nil } }
        }
        .onAppear { centavos = loja.dinheiro.metas.first { $0.categoryId == c.id }?.monthlyLimitCents ?? 0 }
    }
}

struct FolhaFixa: View {
    @Environment(Loja.self) private var loja
    @Environment(\.tom) private var tom
    let r: Recorrente?
    @State private var d = RascunhoLancamento()
    @State private var regra = Regra()
    @State private var teclado = false
    @State private var outroDia = false
    @State private var pronto = false

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            FTopo(texto: r == nil ? "nova conta fixa" : "conta fixa")
            FEscrita(texto: $d.descricao, dica: "aluguel, internet", id: "lancar-descricao")
            Button { withAnimation(.smooth(duration: 0.3)) { teclado.toggle() } } label: { FNumero(texto: reais(d.centavos), cor: d.tipo == .entrada ? tom.entra : nil, id: "lancar-valor") }
                .buttonStyle(.plain).accessibilityHint("Toque para mudar o valor").accessibilityIdentifier("fixa-valor")
            if teclado { Teclado(centavos: $d.centavos) } else { Regua().padding(.top, 8) }
            FCampo(nome: "tipo") {
                op("sai", d.tipo == .saida, "tipo-saída") { d.tipo = .saida }
                op("entra", d.tipo == .entrada, "tipo-entrada") { d.tipo = .entrada }
            }
            FCampo(nome: "repete") {
                ForEach([(Regra.Frequencia.mensal, "todo mês"), (.semanal, "toda semana"), (.anual, "todo ano")], id: \.0) { f, nome in op(nome, regra.frequencia == f, "regra-\(nome)") { regra.frequencia = f } }
            }
            if regra.frequencia == .semanal {
                FCampo(nome: "dia") { ForEach([1, 2, 3, 4, 5, 6, 0], id: \.self) { i in op(diasSemanaCurto[i], regra.diaDaSemana == i, "regra-dia-\(i)") { regra.diaDaSemana = i } } }
            } else {
                FCampo(nome: "dia") {
                    ForEach(outroDia ? Array(1...31) : Array(Set([5, 10, regra.diaDoMes])).sorted(), id: \.self) { i in op("\(i)", regra.diaDoMes == i, "regra-dia-\(i)") { regra.diaDoMes = i } }
                    if !outroDia { op("outro", false, "regra-dia-outro") { withAnimation(.smooth) { outroDia = true } } }
                }
            }
            if regra.frequencia == .anual {
                FCampo(nome: "mês") { ForEach(1...12, id: \.self) { i in op(String(Mes.nome("2026-\(doisDigitos(i))").prefix(3)), regra.mes == i, "regra-mes-\(i)") { regra.mes = i } } }
            }
            FCampo(nome: "no dia") {
                op("entra sozinha", !d.comoTarefa, "modo-entra só") { d.comoTarefa = false }
                op("vira tarefa", d.comoTarefa, "modo-vira tarefa") { d.comoTarefa = true }
            }
            if d.comoTarefa { Text("A tarefa aparece no dia. Concluir lança o valor.").font(Fonte.sans(13)).foregroundStyle(tom.apoio).padding(.top, 10) }
            FCampo(nome: "valor") {
                op("fixo", !d.varia, "valor-fixo") { d.varia = false }
                op("varia", d.varia, "valor-varia") { d.varia = true }
            }
            if d.varia { Text(d.comoTarefa ? "Ao concluir, o Anota pergunta quanto veio. A estimativa é a média das três últimas." : "Entra com o valor estimado. Corrija no extrato quando a conta chegar.").font(Fonte.sans(13)).foregroundStyle(tom.apoio).padding(.top, 10) }
            if d.tipo == .saida, !loja.dinheiro.categorias.isEmpty {
                FCampo(nome: "categoria") {
                    ForEach(loja.dinheiro.categorias) { c in op(c.name, d.categoria == c.id, "categoria-\(c.name)") { d.categoria = c.id } }
                    op("nenhuma", d.categoria == nil, "categoria-nenhuma") { d.categoria = nil }
                }
            }
            FCampo(nome: "conta") { ForEach(loja.dinheiro.contas.filter { !$0.archived || $0.id == d.conta }) { c in op(c.name, d.conta == c.id, "escolher-\(c.name)") { d.conta = c.id } } }
            FPe {
                Botao(texto: "Salvar", cheio: true, id: "lancar-ok", ligado: d.centavos > 0 && !d.conta.isEmpty) { loja.salvarRecorrente(r, d, regra: regra); loja.folha = nil }
                if let r { Redondo(icone: "trash", perigo: true, rotulo: "Excluir", id: "recorrente-excluir") { loja.excluir(r); loja.folha = nil } }
            }
        }
        .animation(.smooth(duration: 0.3), value: regra)
        .onAppear(perform: preparar)
    }

    private func op(_ t: String, _ on: Bool, _ id: String, _ acao: @escaping () -> Void) -> Op { Op(texto: t, ligado: on, id: id, altura: 34, acao: acao) }

    private func preparar() {
        guard !pronto else { return }
        pronto = true
        d.conta = loja.dinheiro.contaHabitual(nil) ?? ""
        if let p = DiaLocal.partes(loja.diaAtual()) { regra = Regra(diaDoMes: p.dia, mes: p.mes) }
        teclado = r == nil
        guard let r else { return }
        d = RascunhoLancamento(tipo: r.kind, conta: r.accountId, categoria: r.categoryId, centavos: r.amountCents, descricao: r.description, comoTarefa: r.asTask, varia: r.variable)
        regra = Regra(r)
    }
}

struct FolhaQuantoVeio: View {
    @Environment(Loja.self) private var loja
    @Environment(\.tom) private var tom
    let c: ContaVariavel
    @State private var centavos = 0

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            FTopo(texto: "quanto veio? · \(c.nome)")
            FNumero(texto: reais(centavos > 0 ? centavos : c.sugestao), cor: centavos > 0 ? nil : tom.apoio, id: "valor-digitado")
            HStack {
                Mono(c.ultimo.map { "última: \(comReais($0))" } ?? "estimativa: \(comReais(c.estimativa))")
                Spacer()
                Op(texto: "usar estimativa", ligado: false, id: "valor-estimado") { loja.pagar(c, centavos: nil) }
            }
            Teclado(centavos: $centavos)
            FPe { Pil(texto: "Concluir", icone: "checkmark", id: "valor-gravar") { loja.pagar(c, centavos: centavos > 0 ? centavos : c.sugestao) } }
        }
    }
}

struct FolhaFecharCompra: View {
    @Environment(Loja.self) private var loja
    @State private var centavos = 0
    @State private var categoria: String?
    @State private var conta: String?

    var body: some View {
        let restam = loja.dinheiro.compras.filter { $0.checkedAt == nil }.count
        VStack(alignment: .leading, spacing: 0) {
            FTopo(texto: "total da compra")
            FNumero(texto: reais(centavos), id: "compra-total")
            Mono(restam == 0 ? "a lista fica vazia" : restam == 1 ? "1 item continua na lista" : "\(restam) itens continuam na lista")
            if conta == nil {
                FTexto("Crie uma conta em Dinheiro para lançar o total.")
            } else {
                Trilho {
                    ForEach(loja.dinheiro.categorias) { c in Op(texto: c.name, ligado: c.id == categoria, id: "compra-categoria-\(c.name)") { categoria = categoria == c.id ? nil : c.id } }
                }
                .padding(.top, 14)
                Trilho { ForEach(loja.dinheiro.contas.filter { !$0.archived }) { c in Op(texto: c.name, ligado: c.id == conta, id: "compra-conta-\(c.name)") { conta = c.id } } }.padding(.top, 2)
                Teclado(centavos: $centavos)
            }
            FPe { Pil(texto: centavos > 0 ? "Fechar e lançar" : "Só fechar", icone: "checkmark", id: "compra-gravar") { loja.fecharCompras(centavos: centavos, conta: conta, categoria: categoria); loja.folha = nil } }
        }
        .onAppear {
            categoria = loja.dinheiro.categorias.first { combina($0.name, "mercado") }?.id
            conta = loja.dinheiro.contaHabitual(categoria)
        }
    }
}
