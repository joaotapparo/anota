import XCTest

final class FluxoUITests: XCTestCase {
    private var servidor: String { ProcessInfo.processInfo.environment["ANOTA_URL"] ?? "http://127.0.0.1:8795" }
    private var token: String { ProcessInfo.processInfo.environment["ANOTA_TOKEN"] ?? "token-ios" }

    override func setUp() {
        continueAfterFailure = false
    }

    private func abrir(_ argumentos: [String]) -> XCUIApplication {
        let app = XCUIApplication()
        app.launchArguments = ["-anota-limpar", "-anota-sem-animacao"] + argumentos
        app.launch()
        return app
    }

    private func capturar(_ app: XCUIApplication, _ texto: String) {
        let campo = app.textFields["captura"]
        if !campo.exists {
            XCTAssertTrue(app.buttons["anotar"].waitForExistence(timeout: 10))
            abrirCom(app.buttons["anotar"], campo)
        }
        for _ in 0..<3 {
            campo.tap()
            let foco = expectation(for: NSPredicate(format: "hasKeyboardFocus == true"), evaluatedWith: campo)
            if XCTWaiter().wait(for: [foco], timeout: 3) == .completed { break }
        }
        campo.typeText(texto + "\n")
        esperar(campo, "exists == false", 5)
    }

    private func abrirCom(_ botao: XCUIElement, _ alvo: XCUIElement) {
        for _ in 0..<4 where !alvo.exists {
            if botao.isHittable { botao.tap() }
            _ = alvo.waitForExistence(timeout: 4)
        }
        XCTAssertTrue(alvo.exists)
    }

    private func fecharCom(_ botao: XCUIElement) {
        for _ in 0..<4 where botao.exists {
            if botao.isHittable { botao.tap() }
            let sumiu = expectation(for: NSPredicate(format: "exists == false"), evaluatedWith: botao)
            _ = XCTWaiter().wait(for: [sumiu], timeout: 3)
        }
        XCTAssertFalse(botao.exists)
    }

    private func selecionar(_ botao: XCUIElement) {
        XCTAssertTrue(botao.waitForExistence(timeout: 5))
        for _ in 0..<4 where !botao.isSelected {
            if botao.isHittable { botao.tap() }
            let marcado = expectation(for: NSPredicate(format: "isSelected == true"), evaluatedWith: botao)
            _ = XCTWaiter().wait(for: [marcado], timeout: 3)
        }
        XCTAssertTrue(botao.isSelected)
    }

    private func trazer(_ app: XCUIApplication, _ elemento: XCUIElement) {
        let limite = app.buttons["anotar"].frame.minY - 12
        for _ in 0..<6 where elemento.frame.maxY > limite {
            app.swipeUp(velocity: .slow)
        }
    }

    private func substituir(_ campo: XCUIElement, _ texto: String) {
        campo.coordinate(withNormalizedOffset: CGVector(dx: 0.97, dy: 0.5)).tap()
        let atual = (campo.value as? String) ?? ""
        campo.typeText(String(repeating: XCUIKeyboardKey.delete.rawValue, count: atual.count + 2) + texto)
    }

    private func esperar(_ elemento: XCUIElement, _ predicado: String, _ segundos: TimeInterval = 15) {
        let e = expectation(for: NSPredicate(format: predicado), evaluatedWith: elemento)
        wait(for: [e], timeout: segundos)
    }

    func testTokenErradoNaoEntra() {
        let app = abrir([])
        XCTAssertTrue(app.textFields["acesso-url"].waitForExistence(timeout: 10))
        substituir(app.textFields["acesso-url"], servidor)
        app.secureTextFields["acesso-token"].tap()
        app.secureTextFields["acesso-token"].typeText("errado")
        app.buttons["acesso-entrar"].tap()
        esperar(app.staticTexts["acesso-erro"], "label == 'token recusado pelo servidor'")
    }

    func testOfflineCapturaConcluiEReconecta() throws {
        let app = abrir(["-anota-url", "http://127.0.0.1:9", "-anota-token", token])

        capturar(app, "pagar conta hoje 15h")
        capturar(app, "ligar para o banco amanhã 9h")
        let conta = app.buttons["Concluir pagar conta"]
        XCTAssertTrue(conta.waitForExistence(timeout: 5))
        conta.tap()
        XCTAssertTrue(app.buttons["Reabrir pagar conta"].waitForExistence(timeout: 5))
        XCTAssertEqual(app.staticTexts["andamento"].label, "1/1")
        XCTAssertEqual(app.staticTexts["bolha-inbox"].label, "01")
        esperar(app.descendants(matching: .any)["sync"].firstMatch, "label CONTAINS[c] 'offline'")

        app.buttons["abrir-ajustes"].tap()
        let filaOffline = app.staticTexts["fila"]
        XCTAssertTrue(filaOffline.waitForExistence(timeout: 5))
        XCTAssertEqual(filaOffline.label, "02")
        let sair = app.buttons["sair"]
        for _ in 0..<6 where !sair.isHittable { app.swipeUp() }
        sair.tap()

        let url = app.textFields["acesso-url"]
        XCTAssertTrue(url.waitForExistence(timeout: 5))
        XCTAssertEqual(url.value as? String, "http://127.0.0.1:9")
        substituir(url, servidor)
        app.secureTextFields["acesso-token"].tap()
        app.secureTextFields["acesso-token"].typeText(token)
        app.buttons["acesso-entrar"].tap()
        let ajustes = app.buttons["abrir-ajustes"]
        XCTAssertTrue(ajustes.waitForExistence(timeout: 10))
        let fila = app.staticTexts["fila"]
        let sistema = XCUIApplication(bundleIdentifier: "com.apple.springboard")
        for _ in 0..<8 where !fila.exists {
            for agoraNao in [app.buttons["Not Now"], sistema.buttons["Not Now"]] where agoraNao.exists { agoraNao.tap() }
            if ajustes.isHittable { ajustes.tap() }
            _ = fila.waitForExistence(timeout: 3)
        }
        XCTAssertTrue(fila.exists)
        esperar(fila, "label == '00'")

        let pedido = URLRequest(url: URL(string: "\(servidor)/v1/sync")!).comToken(token)
        let (dados, _) = try XCTUnwrap(sincrono(pedido))
        let corpo = try XCTUnwrap(JSONSerialization.jsonObject(with: dados) as? [String: Any])
        let tarefas = try XCTUnwrap(corpo["tasks"] as? [[String: Any]])
        let conta2 = try XCTUnwrap(tarefas.first { $0["title"] as? String == "pagar conta" })
        XCTAssertEqual(conta2["status"] as? String, "done")
        XCTAssertNotNil(tarefas.first { $0["title"] as? String == "ligar para o banco" && $0["inbox"] as? Bool == true })
    }

    func testCaixaDoWidgetConcluiSemAbrirOApp() {
        let app = abrir(["-anota-url", "http://127.0.0.1:9", "-anota-token", token, "-anota-vitrine"])
        capturar(app, "pagar conta hoje 15h")
        capturar(app, "ligar para o banco hoje 16h")
        let caixa = app.buttons["Concluir pagar conta"].firstMatch
        XCTAssertTrue(caixa.waitForExistence(timeout: 5))
        caixa.tap()
        esperar(app.buttons["Concluir pagar conta"], "exists == false", 5)
        XCTAssertTrue(app.buttons["Concluir ligar para o banco"].firstMatch.exists)
    }

    func testHabitoCriarMarcarEDesmarcar() {
        let app = abrir(["-anota-url", servidor, "-anota-token", token, "-anota-aba", "corpo"])
        XCTAssertTrue(app.buttons["aba-corpo"].waitForExistence(timeout: 10))
        XCTAssertTrue(app.buttons["aba-corpo"].isSelected)
        XCTAssertFalse(app.buttons["aba-tarefas"].isSelected)
        XCTAssertEqual(app.staticTexts["habitos-andamento"].label, "0/0")

        capturar(app, "meditar")
        let linha = app.descendants(matching: .any)["habito"].firstMatch
        XCTAssertTrue(linha.waitForExistence(timeout: 5))
        XCTAssertTrue(app.staticTexts["meditar"].exists)
        XCTAssertEqual(linha.value as? String, "aberto")
        XCTAssertEqual(app.staticTexts["habitos-andamento"].label, "0/1")
        XCTAssertEqual(app.staticTexts["bolha-habitos"].label, "01")
        XCTAssertEqual(app.descendants(matching: .any)["habitos-sobrelinha"].firstMatch.label, "1 hábito · 0 fora do dia")

        trazer(app, linha.buttons["habito-caixa"])
        linha.buttons["habito-caixa"].tap()
        esperar(linha, "value == 'feito'")
        XCTAssertEqual(app.staticTexts["habitos-andamento"].label, "1/1")

        linha.buttons["habito-caixa"].tap()
        esperar(linha, "value == 'aberto'")
        XCTAssertEqual(app.staticTexts["habitos-andamento"].label, "0/1")
    }

    func testAguaBeberApagarEMeta() {
        let app = abrir(["-anota-url", servidor, "-anota-token", token, "-anota-aba", "corpo"])
        let faixa = app.staticTexts["agua-total"]
        XCTAssertTrue(faixa.waitForExistence(timeout: 10))
        let antes = faixa.label
        app.buttons["agua-beber"].tap()
        esperar(faixa, "label != '\(antes)'")
        app.buttons["agua-detalhe"].tap()
        let total = app.staticTexts["agua-total-detalhe"]
        XCTAssertTrue(total.waitForExistence(timeout: 5))
        XCTAssertEqual(total.label, faixa.label)
        let depois = total.label
        app.buttons["Beber 500 ml"].tap()
        esperar(total, "label != '\(depois)'")
        app.buttons["Meta de 3.0 litros"].tap()
        esperar(app.buttons["Meta de 3.0 litros"], "isSelected == true")
        let gole = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Apagar 500 ml'")).firstMatch
        XCTAssertTrue(gole.waitForExistence(timeout: 5))
        gole.tap()
        esperar(total, "label == '\(depois)'")
    }

    func testFichaMudaDataRepeteEMove() {
        let app = abrir(["-anota-url", "http://127.0.0.1:9", "-anota-token", token, "-anota-aba", "tarefas"])
        capturar(app, "pagar conta hoje 15h")
        let titulo = app.staticTexts["pagar conta"]
        XCTAssertTrue(titulo.waitForExistence(timeout: 10))
        titulo.tap()

        let semanal = app.buttons["repete-semanal"]
        XCTAssertTrue(semanal.waitForExistence(timeout: 5))
        semanal.tap()
        esperar(semanal, "isSelected == true", 5)
        let fixar = app.switches["foco-fixar"]
        fixar.tap()
        esperar(fixar, "value == '1'", 5)
        app.buttons["onde-inbox"].tap()
        esperar(app.buttons["onde-inbox"], "isSelected == true", 5)
        app.buttons["quando-amanhã"].tap()
        esperar(app.buttons["quando-amanhã"], "isSelected == true", 5)
        esperar(fixar, "value == '0'", 5)
        app.swipeDown(velocity: .fast)

        esperar(app.buttons["Concluir pagar conta"], "exists == false", 5)
        app.buttons["vista-Inbox"].tap()
        XCTAssertTrue(app.staticTexts["pagar conta"].waitForExistence(timeout: 5))
    }

    private func digitar(_ app: XCUIApplication, _ teclas: String) {
        for t in teclas { app.buttons["tecla-\(t)"].tap() }
    }

    private func semearDinheiro(_ app: XCUIApplication) {
        let primeira = app.textFields["primeira-conta"]
        XCTAssertTrue(primeira.waitForExistence(timeout: 10))
        primeira.tap()
        primeira.typeText("Corrente")
        app.buttons["criar-conta"].tap()
        XCTAssertTrue(app.staticTexts["dinheiro-saldo"].waitForExistence(timeout: 5))
        esperar(app.keyboards.firstMatch, "exists == false", 5)
        abrirCom(app.buttons["dinheiro-metas"], app.buttons["nova-categoria"])
        let nome = app.alerts.textFields.firstMatch
        abrirCom(app.buttons["nova-categoria"], nome)
        nome.typeText("Mercado")
        app.alerts.buttons["Criar"].tap()
        esperar(app.alerts.firstMatch, "exists == false", 5)
        XCTAssertTrue(app.buttons["limite-Mercado"].waitForExistence(timeout: 5))
        abrirCom(app.buttons["limite-Mercado"], app.staticTexts["valor-digitado"])
        digitar(app, "10000")
        app.buttons["valor-gravar"].tap()
        esperar(app.staticTexts["meta-texto-Mercado"], "label == '0,00 de 100,00'", 5)
    }

    func testDinheiroLancaEditaAjustaEChegaAoServidor() throws {
        let app = abrir(["-anota-url", "http://127.0.0.1:9", "-anota-token", token, "-anota-aba", "dinheiro"])
        semearDinheiro(app)

        selecionar(app.buttons["dinheiro-vista-Contas"])
        abrirCom(app.buttons["ajustar-Corrente"], app.staticTexts["valor-digitado"])
        digitar(app, "50000")
        app.buttons["valor-gravar"].tap()
        esperar(app.staticTexts["saldo-Corrente"], "label == 'R$ 500,00'", 5)

        selecionar(app.buttons["dinheiro-vista-Recorrentes"])
        let descricao = app.textFields["lancar-descricao"]
        abrirCom(app.buttons["nova-recorrente"], descricao)
        descricao.tap()
        descricao.typeText("academia\n")
        digitar(app, "9000")
        app.buttons["lancar-ok"].tap()
        XCTAssertTrue(app.buttons["recorrente-academia"].waitForExistence(timeout: 5))
        fecharCom(app.buttons["Voltar"])
        esperar(app.staticTexts["dinheiro-saldo"], "label == '500,00'", 5)
        abrirCom(app.buttons["anotar"], descricao)
        XCTAssertFalse(app.buttons["lancar-ok"].isEnabled)
        descricao.tap()
        descricao.typeText("feira\n")
        app.buttons["categoria-Mercado"].tap()
        digitar(app, "12000")
        XCTAssertEqual(app.staticTexts["lancar-leitura"].label, "passa 20,00 da meta de mercado")
        digitar(app, "⌫")
        XCTAssertEqual(app.staticTexts["lancar-valor"].label, "12,00")
        XCTAssertEqual(app.staticTexts["lancar-leitura"].label, "sobram 88,00 da meta de mercado")
        app.buttons["lancar-ok"].tap()
        esperar(app.staticTexts["dinheiro-saldo"], "label == '488,00'", 5)
        XCTAssertEqual(app.staticTexts["dinheiro-pct"].label, "12%")

        let linha = app.buttons["lancamento-feira"]
        abrirCom(linha, app.buttons["ficha-mudar"])
        abrirCom(app.buttons["ficha-mudar"], app.staticTexts["valor-digitado"])
        digitar(app, "0")
        app.buttons["valor-gravar"].tap()
        esperar(app.staticTexts["ficha-valor"], "label == '−R$ 120,00'", 5)
        app.buttons["ficha-duplicar"].tap()
        XCTAssertTrue(app.buttons["desfazer"].waitForExistence(timeout: 3))
        XCTAssertEqual(app.staticTexts["dinheiro-saldo"].label, "260,00")
        app.buttons["desfazer"].tap()
        esperar(app.staticTexts["dinheiro-saldo"], "label == '380,00'", 5)
        abrirCom(linha, app.buttons["ficha-excluir"])
        app.buttons["ficha-excluir"].tap()
        XCTAssertTrue(app.buttons["desfazer"].waitForExistence(timeout: 3))
        XCTAssertEqual(app.staticTexts["dinheiro-saldo"].label, "500,00")
        app.buttons["desfazer"].tap()
        esperar(app.staticTexts["dinheiro-saldo"], "label == '380,00'", 5)

        app.terminate()
        app.launchArguments = ["-anota-sem-animacao", "-anota-url", servidor, "-anota-token", token, "-anota-aba", "dinheiro"]
        app.launch()
        esperar(app.staticTexts["dinheiro-saldo"], "label == '290,00'")
        XCTAssertTrue(app.buttons["lancamento-academia"].exists)
        var corpo: [String: Any] = [:]
        for _ in 0..<10 where (corpo["transactions"] as? [Any] ?? []).isEmpty {
            Thread.sleep(forTimeInterval: 1)
            let (dados, _) = try XCTUnwrap(sincrono(URLRequest(url: URL(string: "\(servidor)/v1/sync")!).comToken(token)))
            corpo = try XCTUnwrap(JSONSerialization.jsonObject(with: dados) as? [String: Any])
        }
        let lancamentos = try XCTUnwrap(corpo["transactions"] as? [[String: Any]])
        XCTAssertNotNil(lancamentos.first { $0["description"] as? String == "feira" && $0["amount_cents"] as? Int == 12000 && $0["deleted_at"] is NSNull })
        XCTAssertEqual((corpo["recurring_transactions"] as? [[String: Any]])?.first?["description"] as? String, "academia")
        XCTAssertEqual((corpo["balance_adjustments"] as? [[String: Any]])?.first?["amount_cents"] as? Int, 50000)
        XCTAssertEqual((corpo["budgets"] as? [[String: Any]])?.first?["monthly_limit_cents"] as? Int, 10000)
    }

    private func foto(_ nome: String) {
        guard let pasta = ProcessInfo.processInfo.environment["ANOTA_FOTOS"] else { return }
        Thread.sleep(forTimeInterval: 1)
        try? XCUIScreen.main.screenshot().pngRepresentation.write(to: URL(fileURLWithPath: pasta).appendingPathComponent("\(nome).png"))
    }

    func testRodada14ReembolsoComprasBuscaEContaComoTarefa() throws {
        let app = abrir(["-anota-url", "http://127.0.0.1:9", "-anota-token", token, "-anota-aba", "dinheiro"])
        semearDinheiro(app)
        fecharCom(app.buttons["Voltar"])
        let descricao = app.textFields["lancar-descricao"], saldo = app.staticTexts["dinheiro-saldo"]

        abrirCom(app.buttons["anotar"], descricao)
        descricao.tap()
        descricao.typeText("jantar dividido\n")
        let nome = app.alerts.textFields.firstMatch
        abrirCom(app.buttons["devedor-outro"], nome)
        nome.typeText("Fulana")
        app.alerts.buttons["Pronto"].tap()
        XCTAssertTrue(app.buttons["devedor-Fulana"].waitForExistence(timeout: 5))
        digitar(app, "3000")
        foto("30-lancar-devolvem")
        app.buttons["lancar-ok"].tap()
        esperar(saldo, "label == '-30,00' OR label == '−30,00'", 5)
        let recebi = app.buttons["recebi-jantar dividido"]
        abrirCom(app.buttons["dinheiro-receber"], recebi)
        foto("31-a-receber")
        recebi.tap()
        esperar(recebi, "exists == false", 5)
        selecionar(app.buttons["dinheiro-vista-Recorrentes"])
        abrirCom(app.buttons["nova-recorrente"], descricao)
        descricao.tap()
        descricao.typeText("conta de luz\n")
        digitar(app, "8000")
        for _ in 0..<4 where !app.buttons["modo-vira tarefa"].isHittable { app.scrollViews.containing(.textField, identifier: "lancar-descricao").firstMatch.swipeUp(velocity: .slow) }
        selecionar(app.buttons["modo-vira tarefa"])
        foto("32-vira-tarefa")
        app.buttons["lancar-ok"].tap()
        XCTAssertTrue(app.buttons["recorrente-conta de luz"].waitForExistence(timeout: 5))
        selecionar(app.buttons["dinheiro-vista-Análise"])
        esperar(app.staticTexts["previsao-saldo"], "label CONTAINS '80,00'", 5)
        foto("33-analise")
        fecharCom(app.buttons["Voltar"])
        esperar(saldo, "label == '0,00'", 5)

        app.buttons["aba-tarefas"].tap()
        selecionar(app.buttons["vista-Lista"])
        capturar(app, "leite, 2 kg de arroz, café")
        let arroz = app.buttons["compra-arroz"], leite = app.buttons["compra-leite"]
        XCTAssertTrue(arroz.waitForExistence(timeout: 5))
        XCTAssertEqual(arroz.label, "arroz, 2 kg")
        selecionar(arroz)
        selecionar(leite)
        foto("34-lista")
        abrirCom(app.buttons["compra-fechar"], app.staticTexts["compra-total"])
        XCTAssertTrue(app.buttons["compra-categoria-Mercado"].isSelected)
        digitar(app, "5550")
        foto("35-fechar-compra")
        app.buttons["compra-gravar"].tap()
        esperar(arroz, "exists == false", 5)
        XCTAssertTrue(app.buttons["compra-café"].exists)
        app.buttons["desfazer"].tap()
        XCTAssertTrue(arroz.waitForExistence(timeout: 5))
        abrirCom(app.buttons["compra-fechar"], app.staticTexts["compra-total"])
        digitar(app, "5550")
        app.buttons["compra-gravar"].tap()
        esperar(arroz, "exists == false", 5)

        app.buttons["aba-hoje"].tap()
        let busca = app.textFields["busca"]
        abrirCom(app.buttons["abrir-busca"], busca)
        busca.tap()
        busca.typeText("jantar")
        XCTAssertTrue(app.buttons["achado-gasto"].waitForExistence(timeout: 5))
        foto("36-busca")
        abrirCom(app.buttons["achado-gasto"], app.buttons["ficha-nao-recebi"])
        foto("37-ficha-recebido")
        app.swipeDown(velocity: .fast)

        app.terminate()
        app.launchArguments = ["-anota-sem-animacao", "-anota-url", servidor, "-anota-token", token]
        app.launch()
        let tarefa = app.buttons["Concluir Pagar conta de luz"]
        XCTAssertTrue(tarefa.waitForExistence(timeout: 20))
        foto("38-hoje")
        trazer(app, app.buttons["abrir-semana"])
        abrirCom(app.buttons["abrir-semana"], app.buttons["semana-fechar"])
        XCTAssertNotEqual(app.staticTexts["semana-gastos"].label, "R$ 0,00")
        foto("39-semana")
        fecharCom(app.buttons["semana-fechar"])
        app.swipeDown(velocity: .fast)
        for _ in 0..<4 where tarefa.exists {
            if tarefa.isHittable { tarefa.tap() }
            Thread.sleep(forTimeInterval: 1)
        }
        app.buttons["aba-dinheiro"].tap()
        XCTAssertTrue(app.buttons["lancamento-conta de luz"].waitForExistence(timeout: 20))
    }

    func testRodada15PlanoAgoraSaidaDecisaoRotinaEFechar() throws {
        let app = abrir(["-anota-url", "http://127.0.0.1:9", "-anota-token", token, "-anota-aba", "tarefas", "-anota-contexto", "1080,1"])
        for t in ["lavar a roupa hoje", "procurar falhas hoje", "comprar um tênis hoje"] { capturar(app, t) }

        app.staticTexts["lavar a roupa"].firstMatch.tap()
        let preset = app.buttons["passos-roupa"]
        XCTAssertTrue(preset.waitForExistence(timeout: 5))
        for _ in 0..<4 where !preset.isHittable { app.swipeUp(velocity: .slow) }
        abrirCom(preset, app.textFields["passo-0"])
        foto("40-ficha-plano")
        app.swipeDown(velocity: .fast)
        app.swipeDown(velocity: .fast)

        app.buttons["aba-hoje"].tap()
        XCTAssertTrue(app.buttons["abrir-agora"].waitForExistence(timeout: 5))
        foto("41-hoje")
        let aceitar = app.buttons["plano-aceitar"]
        abrirCom(app.buttons["abrir-plano"], aceitar)
        foto("42-seu-dia")
        XCTAssertEqual(app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Trocar '")).count, 3, app.debugDescription)
        aceitar.tap()
        esperar(aceitar, "label == 'Plano aceito'", 5)
        app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'lavar a roupa, '")).firstMatch.tap()

        let rotina = app.buttons["rotina-ok"]
        XCTAssertTrue(rotina.waitForExistence(timeout: 5))
        XCTAssertEqual(rotina.label, "Fiz: ligar a máquina")
        foto("43-rotina")
        rotina.tap()
        esperar(rotina, "label == 'Já acabou'", 5)
        foto("44-rotina-espera")
        rotina.tap()
        esperar(rotina, "label == 'Fiz: estender'", 5)
        rotina.tap()
        let titulo = app.staticTexts["agora-titulo"]
        XCTAssertTrue(titulo.waitForExistence(timeout: 5))
        foto("45-e-agora")

        let quebrar = app.buttons["agora-quebrar"], passo = app.textFields["saida-passo"]
        abrirCom(quebrar, passo)
        passo.tap()
        passo.typeText("ler as regras")
        foto("46-quebrar")
        app.buttons["saida-usar"].tap()
        XCTAssertTrue(app.staticTexts["ler as regras"].waitForExistence(timeout: 5))
        let terminei = app.buttons["crono-terminei"]
        abrirCom(app.buttons["agora-comecar"], terminei)
        foto("47-cronometro")
        app.buttons["crono-pausar"].tap()
        esperar(app.buttons["crono-pausar"], "label == 'Continuar'", 5)
        app.buttons["crono-mais"].tap()
        esperar(app.staticTexts["crono-tempo"], "label BEGINSWITH '14:'", 5)
        XCTAssertEqual(terminei.label, "Terminei este passo")
        terminei.tap()
        XCTAssertTrue(titulo.waitForExistence(timeout: 5))
        XCTAssertFalse(app.staticTexts["ler as regras"].exists)

        let decidir = app.buttons["saida-decidir"]
        let antes = titulo.label
        app.buttons["agora-nao"].tap()
        esperar(app.staticTexts["agora-titulo"], "exists == false OR label != '\(antes)'", 5)
        XCTAssertFalse(decidir.exists)
        app.swipeDown(velocity: .fast)

        app.terminate()
        app.launchArguments = ["-anota-sem-animacao", "-anota-contexto", "1295,1", "-anota-token", token]
        app.launch()
        XCTAssertTrue(app.buttons["abrir-agora"].waitForExistence(timeout: 10))
        abrirCom(app.buttons["abrir-agora"], app.buttons["dia-fechar"])
        foto("48-fechar-o-dia")
        app.buttons["dia-fechar"].tap()
        XCTAssertTrue(app.staticTexts["dia-fechado"].waitForExistence(timeout: 5))
        foto("49-fechado")
    }

    func testRodada15TerceiroAdiamentoPedeSaidaEACompraViraItem() throws {
        let app = abrir(["-anota-url", "http://127.0.0.1:9", "-anota-token", token, "-anota-aba", "tarefas", "-anota-contexto", "1080,1", "-anota-adiadas", "2"])
        capturar(app, "comprar um tênis hoje")
        app.buttons["aba-hoje"].tap()
        let nao = app.buttons["agora-nao"], decidir = app.buttons["saida-decidir"]
        abrirCom(app.buttons["abrir-agora"], nao)
        abrirCom(nao, decidir)
        foto("50-adiou-3-vezes")
        let sim = app.buttons["decisao-sim"]
        abrirCom(decidir, sim)
        app.buttons["Mais 50 reais"].tap()
        esperar(sim, "label == 'Comprar até R$ 250'", 5)
        foto("51-decisao")
        sim.tap()
        esperar(sim, "exists == false", 5)
        app.swipeDown(velocity: .fast)
        app.buttons["aba-tarefas"].tap()
        selecionar(app.buttons["vista-Lista"])
        let item = app.buttons["compra-tênis"]
        XCTAssertTrue(item.waitForExistence(timeout: 5))
        XCTAssertEqual(item.label, "tênis, até R$ 250")
    }

    func testZGaleriaDinheiro() throws {
        guard let pasta = ProcessInfo.processInfo.environment["ANOTA_FOTOS"] else { throw XCTSkip("defina ANOTA_FOTOS para gravar as telas") }
        func foto(_ nome: String) {
            Thread.sleep(forTimeInterval: 1.2)
            try? XCUIScreen.main.screenshot().pngRepresentation.write(to: URL(fileURLWithPath: pasta).appendingPathComponent("\(nome).png"))
        }
        let app = abrir(["-anota-url", "http://127.0.0.1:9", "-anota-token", token, "-anota-aba", "dinheiro"])
        XCTAssertTrue(app.textFields["primeira-conta"].waitForExistence(timeout: 10))
        foto("20-primeira-conta")
        semearDinheiro(app)
        fecharCom(app.buttons["Voltar"])
        for (tipo, nome, valor, categoria) in [("entrada", "salário", "450000", "nenhuma"), ("saída", "feira", "4590", "Mercado"), ("saída", "ônibus", "880", "nenhuma")] {
            let descricao = app.textFields["lancar-descricao"]
            abrirCom(app.buttons["anotar"], descricao)
            app.buttons["tipo-\(tipo)"].tap()
            descricao.tap()
            descricao.typeText(nome + "\n")
            app.buttons["categoria-\(categoria)"].tap()
            digitar(app, valor)
            if nome == "feira" { foto("22-lancar") }
            app.buttons["lancar-ok"].tap()
            XCTAssertTrue(app.buttons["lancamento-\(nome)"].waitForExistence(timeout: 5))
        }
        foto("21-dinheiro")
        abrirCom(app.buttons["lancamento-feira"], app.buttons["ficha-mudar"])
        foto("23-ficha")
        app.buttons["ficha-mudar"].tap()
        foto("24-valor")
        app.buttons["valor-gravar"].tap()
        app.swipeDown(velocity: .fast)
        abrirCom(app.buttons["dinheiro-metas"], app.buttons["nova-categoria"])
        foto("25-metas")
        selecionar(app.buttons["dinheiro-vista-Recorrentes"])
        abrirCom(app.buttons["nova-recorrente"], app.textFields["lancar-descricao"])
        app.buttons["regra-semanal"].tap()
        digitar(app, "9000")
        foto("26-nova-recorrente")
        app.buttons["lancar-ok"].tap()
        foto("27-recorrentes")
        selecionar(app.buttons["dinheiro-vista-Contas"])
        foto("28-contas")
        app.terminate()
        app.launchArguments = ["-anota-sem-animacao", "-anota-url", "http://127.0.0.1:9", "-anota-token", token, "-anota-vitrine"]
        app.launch()
        let lancar = app.buttons["mercado, +"]
        XCTAssertTrue(lancar.waitForExistence(timeout: 10))
        for _ in 0..<5 { app.swipeUp(velocity: .fast) }
        foto("29-widget-gasto")
        lancar.tap()
        XCTAssertTrue(app.buttons["categoria-Mercado"].waitForExistence(timeout: 10))
        XCTAssertTrue(app.buttons["categoria-Mercado"].isSelected)
    }

    func testZGaleria() throws {
        guard let pasta = ProcessInfo.processInfo.environment["ANOTA_FOTOS"] else { throw XCTSkip("defina ANOTA_FOTOS para gravar as telas") }
        let app = abrir(["-anota-url", servidor, "-anota-token", token])
        func foto(_ nome: String) {
            Thread.sleep(forTimeInterval: 1.2)
            try? XCUIScreen.main.screenshot().pngRepresentation.write(to: URL(fileURLWithPath: pasta).appendingPathComponent("\(nome).png"))
        }
        for texto in ["pagar conta hoje 15h", "responder review do PR hoje 10h", "comprar café amanhã", "ler artigo sobre GRDB", "ligar para o síndico"] { capturar(app, texto) }
        app.buttons["Concluir responder review do PR"].tap()
        foto("01-hoje")
        app.buttons["anotar"].tap()
        let campo = app.textFields["captura"]
        XCTAssertTrue(campo.waitForExistence(timeout: 5))
        campo.typeText("regar plantas amanhã 9h")
        foto("02-captura")
        app.buttons["anotar"].tap()
        selecionar(app.buttons["aba-tarefas"])
        foto("03-tarefas")
        app.staticTexts["pagar conta"].firstMatch.tap()
        foto("04-ficha")
        app.buttons["quando-calendario"].tap()
        foto("05-calendario")
        app.swipeDown(velocity: .fast)
        app.buttons["vista-Inbox"].tap()
        foto("06-inbox")
        app.buttons["vista-Áreas"].tap()
        foto("07-areas")
        selecionar(app.buttons["aba-corpo"])
        for texto in ["meditar 10 min", "lavar louça"] { capturar(app, texto) }
        app.buttons["agua-beber"].tap()
        app.buttons["agua-beber"].tap()
        app.buttons["habito-caixa"].firstMatch.tap()
        foto("08-corpo")
        app.staticTexts["meditar 10 min"].firstMatch.tap()
        foto("09-ficha-habito")
        app.swipeDown(velocity: .fast)
        app.buttons["agua-detalhe"].tap()
        foto("10-agua")
        app.swipeDown(velocity: .fast)
        selecionar(app.buttons["aba-dinheiro"])
        foto("11-dinheiro")
        selecionar(app.buttons["aba-hoje"])
        app.buttons["abrir-ajustes"].tap()
        foto("12-ajustes")
        let sair = app.buttons["sair"]
        for _ in 0..<4 where !sair.isHittable { app.swipeUp() }
        sair.tap()
        XCTAssertTrue(app.textFields["acesso-url"].waitForExistence(timeout: 5))
        foto("13-acesso")
    }

    private func sincrono(_ pedido: URLRequest) -> (Data, URLResponse)? {
        var resultado: (Data, URLResponse)?
        let feito = expectation(description: "servidor")
        URLSession.shared.dataTask(with: pedido) { d, r, _ in
            if let d, let r { resultado = (d, r) }
            feito.fulfill()
        }.resume()
        wait(for: [feito], timeout: 10)
        return resultado
    }
}

private extension URLRequest {
    func comToken(_ token: String) -> URLRequest {
        var r = self
        r.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        return r
    }
}
