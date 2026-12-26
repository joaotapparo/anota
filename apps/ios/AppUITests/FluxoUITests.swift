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

    private func campo(_ app: XCUIApplication, _ id: String) -> XCUIElement {
        app.descendants(matching: .any).matching(NSPredicate(format: "identifier == %@ AND elementType IN %@", id, [XCUIElement.ElementType.textField.rawValue, XCUIElement.ElementType.textView.rawValue])).firstMatch
    }

    private func capturar(_ app: XCUIApplication, _ texto: String, por botao: String = "anotar") {
        let campo = campo(app, "captura")
        if !campo.exists {
            XCTAssertTrue(app.buttons[botao].waitForExistence(timeout: 10))
            abrirCom(app.buttons[botao], campo)
        }
        for _ in 0..<3 {
            campo.tap()
            let foco = expectation(for: NSPredicate(format: "hasKeyboardFocus == true"), evaluatedWith: campo)
            if XCTWaiter().wait(for: [foco], timeout: 3) == .completed { break }
        }
        campo.typeText(texto + "\n")
        esperar(campo, "exists == false", 5)
    }

    private func abrirCom(_ botao: XCUIElement, _ alvo: XCUIElement, linha: UInt = #line) {
        for _ in 0..<4 where !alvo.exists {
            if botao.isHittable { botao.tap() }
            _ = alvo.waitForExistence(timeout: 4)
        }
        if !alvo.exists { foto("falha") }
        XCTAssertTrue(alvo.exists, line: linha)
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
            mostrarAba(botao)
            if botao.isHittable { botao.tap() }
            let marcado = expectation(for: NSPredicate(format: "isSelected == true"), evaluatedWith: botao)
            _ = XCTWaiter().wait(for: [marcado], timeout: 3)
        }
        XCTAssertTrue(botao.isSelected)
    }

    private func mostrarAba(_ botao: XCUIElement) {
        let tela = XCUIApplication().frame, y = botao.frame.midY
        guard botao.identifier.hasPrefix("secao-") || botao.identifier.hasPrefix("vista-"), botao.frame.minX < 0 || botao.frame.maxX > tela.width - 60 else { return }
        let direita = botao.frame.midX > tela.midX, origem = XCUIApplication().coordinate(withNormalizedOffset: .zero)
        let de = origem.withOffset(CGVector(dx: direita ? 300 : 60, dy: y)), ate = origem.withOffset(CGVector(dx: direita ? 40 : 320, dy: y))
        de.press(forDuration: 0.05, thenDragTo: ate)
    }

    private func trazer(_ app: XCUIApplication, _ elemento: XCUIElement) {
        let limite = app.buttons["anotar"].frame.minY - 90
        for _ in 0..<6 where elemento.frame.maxY > limite {
            app.swipeUp(velocity: .slow)
        }
    }

    private func fecharFolha(_ app: XCUIApplication) { fecharCom(app.buttons["folha-fechar"]) }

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

    func testAparenciaSegueOSistemaEPodeSerFixada() {
        XCUIDevice.shared.appearance = .light
        addTeardownBlock { XCUIDevice.shared.appearance = .light }
        let app = abrir(["-anota-url", servidor, "-anota-token", token])
        XCTAssertTrue(app.buttons["abrir-ajustes"].waitForExistence(timeout: 10))
        esperarFundo(app, escuro: false)
        XCUIDevice.shared.appearance = .dark
        esperarFundo(app, escuro: true)
        abrirCom(app.buttons["abrir-ajustes"], app.buttons["aparencia-clara"])
        selecionar(app.buttons["aparencia-clara"])
        fecharFolha(app)
        esperarFundo(app, escuro: false)
        abrirCom(app.buttons["abrir-ajustes"], app.buttons["aparencia-auto"])
        selecionar(app.buttons["aparencia-auto"])
        fecharFolha(app)
        esperarFundo(app, escuro: true)
    }

    private func esperarFundo(_ app: XCUIApplication, escuro: Bool, linha: UInt = #line) {
        for _ in 0..<30 {
            if (brilhoDoCanto() < 0.3) == escuro { return }
            Thread.sleep(forTimeInterval: 0.5)
        }
        foto("falha")
        XCTFail("o fundo não ficou \(escuro ? "escuro" : "claro")", line: linha)
    }

    private func brilhoDoCanto() -> Double {
        guard let imagem = XCUIScreen.main.screenshot().image.cgImage, let ponto = imagem.cropping(to: CGRect(x: 12, y: imagem.height / 2, width: 1, height: 1)) else { return -1 }
        var cor = [UInt8](repeating: 0, count: 4)
        let tela = CGContext(data: &cor, width: 1, height: 1, bitsPerComponent: 8, bytesPerRow: 4, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)
        tela?.draw(ponto, in: CGRect(x: 0, y: 0, width: 1, height: 1))
        return Double(Int(cor[0]) + Int(cor[1]) + Int(cor[2])) / 765
    }

    func testOfflineCapturaConcluiEReconecta() throws {
        let app = abrir(["-anota-url", "http://127.0.0.1:9", "-anota-token", token])

        capturar(app, "pagar conta hoje 15h")
        capturar(app, "ligar para o banco amanhã 9h")
        let conta = app.buttons["Concluir pagar conta"]
        XCTAssertTrue(conta.waitForExistence(timeout: 5))
        trazer(app, conta)
        conta.tap()
        XCTAssertTrue(app.buttons["Reabrir pagar conta"].waitForExistence(timeout: 5))
        XCTAssertEqual(app.staticTexts["andamento"].label.lowercased(), "1 de 1")
        XCTAssertEqual(app.buttons["inicio-sem-area"].label, "sem área, 1 tarefa")
        esperar(app.descendants(matching: .any)["sync"].firstMatch, "label CONTAINS[c] 'sem rede'")

        app.buttons["abrir-ajustes"].tap()
        let filaOffline = app.staticTexts["fila"]
        XCTAssertTrue(filaOffline.waitForExistence(timeout: 5))
        XCTAssertEqual(filaOffline.label.lowercased(), "2 para enviar")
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
        esperar(fila, "label ==[c] 'nada na fila'")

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
        let nome = "meditar \(Int.random(in: 100...999))"
        trazer(app, app.buttons["novo-habito"])
        abrirCom(app.buttons["novo-habito"], campo(app, "habito-titulo"))
        campo(app, "habito-titulo").tap()
        campo(app, "habito-titulo").typeText(nome + "\n")
        app.buttons["habito-freq-semana"].tap()
        esperar(app.buttons["habito-dia-1"], "isSelected == true", 5)
        app.buttons["habito-freq-todo dia"].tap()
        esperar(app.buttons["habito-freq-todo dia"], "isSelected == true", 5)
        fecharCom(app.buttons["habito-salvar"])

        let habito = app.descendants(matching: .any)["habito-\(nome)"].firstMatch
        XCTAssertTrue(habito.waitForExistence(timeout: 5))
        XCTAssertFalse(habito.isSelected)
        trazer(app, habito)
        habito.tap()
        esperar(habito, "isSelected == true", 5)
        XCTAssertTrue(app.buttons["marca-\(nome)-0"].isSelected)
        habito.tap()
        esperar(habito, "isSelected == false", 5)
        let ontem = app.buttons["marca-\(nome)-1"]
        trazer(app, ontem)
        ontem.tap()
        esperar(ontem, "isSelected == true", 5)

        abrirCom(app.buttons["editar-\(nome)"], app.buttons["habito-arquivar"])
        fecharCom(app.buttons["habito-arquivar"])
        esperar(habito, "exists == false", 5)
    }

    func testAguaBeberApagarEMeta() {
        let app = abrir(["-anota-url", servidor, "-anota-token", token, "-anota-aba", "corpo"])
        let faixa = app.staticTexts["agua-total"]
        XCTAssertTrue(faixa.waitForExistence(timeout: 10))
        let antes = faixa.label
        app.buttons["agua-beber"].tap()
        esperar(faixa, "label != '\(antes)'")
        let depois = faixa.label
        app.buttons["Beber 500 ml"].tap()
        esperar(faixa, "label != '\(depois)'")
        let meta = app.buttons["meta-3000"]
        abrirCom(app.buttons["agua-meta"], meta)
        meta.tap()
        esperar(meta, "isSelected == true")
        fecharFolha(app)
        let gole = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Tirar 500 ml'")).firstMatch
        XCTAssertTrue(gole.waitForExistence(timeout: 5))
        trazer(app, gole)
        gole.tap()
        esperar(faixa, "label == '\(depois)'")
    }

    func testFichaMudaDataRepeteEMove() {
        let app = abrir(["-anota-url", "http://127.0.0.1:9", "-anota-token", token, "-anota-aba", "tarefas"])
        capturar(app, "pagar conta hoje 15h")
        let titulo = app.buttons["abrir-pagar conta"]
        XCTAssertTrue(titulo.waitForExistence(timeout: 10))
        titulo.tap()

        let semanal = app.buttons["repete-semanal"]
        XCTAssertTrue(semanal.waitForExistence(timeout: 5))
        semanal.tap()
        esperar(semanal, "isSelected == true", 5)
        let fixar = app.buttons["foco-fixar"]
        fixar.tap()
        esperar(fixar, "isSelected == true", 5)
        app.buttons["quando-calendario"].tap()
        XCTAssertTrue(app.buttons.matching(NSPredicate(format: "identifier BEGINSWITH 'cal-'")).firstMatch.waitForExistence(timeout: 5))
        XCTAssertGreaterThanOrEqual(app.buttons.matching(NSPredicate(format: "identifier BEGINSWITH 'cal-'")).count, 28)
        XCTAssertTrue(app.buttons.matching(NSPredicate(format: "identifier BEGINSWITH 'cal-' AND identifier ENDSWITH '-01'")).firstMatch.exists)
        app.buttons["quando-calendario"].tap()
        esperar(app.buttons["onde-sem-area"], "isSelected == true", 5)
        app.buttons["quando-amanhã"].tap()
        esperar(app.buttons["quando-amanhã"], "isSelected == true", 5)
        esperar(fixar, "isSelected == false", 5)
        fecharFolha(app)

        XCTAssertFalse(app.buttons["vista-inbox"].exists)
        XCTAssertTrue(app.staticTexts.matching(NSPredicate(format: "label ==[c] 'próximas'")).firstMatch.waitForExistence(timeout: 5))
        XCTAssertTrue(app.buttons["abrir-pagar conta"].exists)
    }

    private func semear(_ titulo: String, _ campos: [String: Any] = [:]) throws {
        let ms = String(Int(Date().timeIntervalSince1970 * 1000), radix: 16), zeros = String(repeating: "0", count: 12 - ms.count) + ms
        let id = "\(zeros.prefix(8))-\(zeros.suffix(4))-7\(UUID().uuidString.lowercased().suffix(3))-8\(UUID().uuidString.lowercased().suffix(3))-\(UUID().uuidString.lowercased().suffix(12))"
        var pedido = URLRequest(url: URL(string: "\(servidor)/v1/tasks")!).comToken(token)
        pedido.httpMethod = "POST"
        pedido.setValue("application/json", forHTTPHeaderField: "Content-Type")
        let base: [String: Any] = ["id": id, "title": titulo, "notes": "", "area_id": NSNull(), "project_id": NSNull(), "inbox": false, "pinned": false, "due_at": NSNull(), "recurrence": NSNull()]
        pedido.httpBody = try JSONSerialization.data(withJSONObject: base.merging(campos) { $1 })
        let (_, resposta) = try XCTUnwrap(sincrono(pedido))
        XCTAssertEqual((resposta as? HTTPURLResponse)?.statusCode, 201)
    }

    func testAbertasReuneTudoEMetasFicaAParte() throws {
        let (dados, _) = try XCTUnwrap(sincrono(URLRequest(url: URL(string: "\(servidor)/v1/sync")!).comToken(token)))
        let corpo = try XCTUnwrap(JSONSerialization.jsonObject(with: dados) as? [String: Any])
        let projeto = try XCTUnwrap((corpo["projects"] as? [[String: Any]])?.first)
        let areas = try XCTUnwrap(corpo["areas"] as? [[String: Any]])
        let trabalho = try XCTUnwrap(areas.first { $0["name"] as? String == "Trabalho" }?["id"])
        let agora = ISO8601DateFormatter.string(from: Date(), timeZone: .gmt, formatOptions: [.withInternetDateTime, .withFractionalSeconds])
        let id = try XCTUnwrap(projeto["id"]), nome = try XCTUnwrap(projeto["name"] as? String).lowercased()
        try semear("meta de hoje", ["project_id": id, "due_at": agora])
        try semear("meta solta", ["project_id": id])
        try semear("enviar proposta", ["area_id": trabalho, "due_at": agora])
        for i in 1...11 { try semear("ideia \(i)", ["area_id": trabalho]) }

        let app = abrir(["-anota-url", servidor, "-anota-token", token, "-anota-aba", "tarefas"])
        XCTAssertTrue(app.buttons["abrir-meta de hoje"].waitForExistence(timeout: 15))
        XCTAssertTrue(app.buttons["vista-\(nome)"].exists)
        for antiga in ["hoje", "próximos", "inbox", "todas"] { XCTAssertFalse(app.buttons["vista-\(antiga)"].exists) }
        XCTAssertFalse(app.buttons["abrir-meta solta"].exists)
        foto("20-abertas")

        capturar(app, "comprar pilhas amanhã 9h")
        let triar = app.buttons.matching(NSPredicate(format: "label == 'Mover comprar pilhas para Pessoal'")).firstMatch
        XCTAssertTrue(triar.waitForExistence(timeout: 5))
        trazer(app, triar)
        foto("21-triagem")
        triar.tap()
        esperar(triar, "exists == false", 5)
        XCTAssertTrue(app.buttons["abrir-comprar pilhas"].exists)

        let mais = app.buttons["mostrar-mais"]
        trazer(app, mais)
        foto("22-sem-data")
        mais.tap()
        XCTAssertTrue(app.buttons["abrir-ideia 1"].waitForExistence(timeout: 5))

        for _ in 0..<4 { app.swipeDown(velocity: .fast) }
        selecionar(app.buttons["vista-\(nome)"])
        XCTAssertTrue(app.buttons["abrir-meta solta"].waitForExistence(timeout: 5))
        XCTAssertFalse(app.buttons["abrir-enviar proposta"].exists)
        foto("23-metas")

        selecionar(app.buttons["aba-hoje"])
        let soltas = app.buttons["inicio-sem-area"]
        XCTAssertTrue(soltas.waitForExistence(timeout: 5))
        trazer(app, soltas)
        soltas.tap()
        XCTAssertTrue(app.buttons["tirar-filtro"].waitForExistence(timeout: 5))
        XCTAssertFalse(app.buttons["abrir-enviar proposta"].exists)
        foto("24-sem-area")
    }

    private func digitar(_ app: XCUIApplication, _ teclas: String) {
        for t in teclas { app.buttons["tecla-\(t)"].tap() }
    }

    private func semearDinheiro(_ app: XCUIApplication) {
        let primeira = app.textFields["primeira-conta"]
        XCTAssertTrue(primeira.waitForExistence(timeout: 10))
        primeira.tap()
        primeira.typeText("Corrente")
        abrirCom(app.buttons["criar-conta"], app.staticTexts["dinheiro-saldo"])
        esperar(app.keyboards.firstMatch, "exists == false", 5)
        selecionar(app.buttons["secao-para onde vai"])
        let nome = app.alerts.textFields.firstMatch
        abrirCom(app.buttons["nova-categoria"], nome)
        nome.typeText("Mercado")
        app.alerts.buttons["Criar"].tap()
        esperar(app.alerts.firstMatch, "exists == false", 5)
        XCTAssertTrue(app.buttons["limite-Mercado"].waitForExistence(timeout: 5))
        trazer(app, app.buttons["limite-Mercado"])
        abrirCom(app.buttons["limite-Mercado"], app.staticTexts["valor-digitado"])
        digitar(app, "10000")
        app.buttons["valor-gravar"].tap()
        esperar(app.staticTexts["meta-texto-Mercado"], "label == '0,00 de 100,00'", 5)
        selecionar(app.buttons["secao-extrato"])
    }

    func testDinheiroLancaEditaAjustaEChegaAoServidor() throws {
        let app = abrir(["-anota-url", "http://127.0.0.1:9", "-anota-token", token, "-anota-aba", "dinheiro"])
        semearDinheiro(app)

        abrirCom(app.buttons["ajustar-saldo"], app.staticTexts["valor-digitado"])
        digitar(app, "50000")
        app.buttons["valor-gravar"].tap()
        esperar(app.staticTexts["dinheiro-saldo"], "label == '500,00'", 5)

        selecionar(app.buttons["secao-contas fixas"])
        let descricao = campo(app, "lancar-descricao")
        abrirCom(app.buttons["nova-recorrente"], descricao)
        descricao.tap()
        descricao.typeText("academia\n")
        digitar(app, "9000")
        app.buttons["lancar-ok"].tap()
        XCTAssertTrue(app.buttons["recorrente-academia"].waitForExistence(timeout: 5))
        selecionar(app.buttons["secao-extrato"])
        esperar(app.staticTexts["dinheiro-saldo"], "label == '500,00'", 5)
        abrirCom(app.buttons["lancar"], descricao)
        XCTAssertFalse(app.buttons["lancar-ok"].isEnabled)
        descricao.tap()
        descricao.typeText("feira\n")
        app.buttons["categoria-Mercado"].tap()
        digitar(app, "12000")
        XCTAssertEqual(app.staticTexts["lancar-leitura"].label.lowercased(), "passa 20,00 da meta de mercado")
        digitar(app, "⌫")
        XCTAssertEqual(app.staticTexts["lancar-valor"].label, "12,00")
        XCTAssertEqual(app.staticTexts["lancar-leitura"].label.lowercased(), "sobram 88,00 da meta de mercado")
        app.buttons["lancar-ok"].tap()
        esperar(app.staticTexts["dinheiro-saldo"], "label == '488,00'", 5)
        selecionar(app.buttons["secao-para onde vai"])
        XCTAssertEqual(app.staticTexts["dinheiro-pct"].label, "12%")
        selecionar(app.buttons["secao-extrato"])

        let linha = app.buttons["lancamento-feira"]
        trazer(app, linha)
        abrirCom(linha, app.buttons["ficha-mudar"])
        abrirCom(app.buttons["ficha-mudar"], app.buttons["valor-gravar"])
        digitar(app, "0")
        app.buttons["valor-gravar"].tap()
        esperar(app.buttons["ficha-mudar"], "label CONTAINS '120,00'", 5)
        app.buttons["ficha-duplicar"].tap()
        XCTAssertTrue(app.buttons["desfazer"].waitForExistence(timeout: 3))
        XCTAssertEqual(app.staticTexts["dinheiro-saldo"].label, "260,00")
        app.buttons["desfazer"].tap()
        esperar(app.staticTexts["dinheiro-saldo"], "label == '380,00'", 5)
        trazer(app, linha)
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
        let descricao = campo(app, "lancar-descricao"), saldo = app.staticTexts["dinheiro-saldo"]

        abrirCom(app.buttons["lancar"], descricao)
        descricao.tap()
        descricao.typeText("jantar dividido\n")
        abrirCom(app.buttons["devolvem"], app.buttons["devedor-outro"])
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
        selecionar(app.buttons["secao-a receber"])
        XCTAssertTrue(recebi.waitForExistence(timeout: 5))
        trazer(app, recebi)
        foto("31-a-receber")
        recebi.tap()
        esperar(recebi, "exists == false", 5)
        selecionar(app.buttons["secao-contas fixas"])
        abrirCom(app.buttons["nova-recorrente"], descricao)
        descricao.tap()
        descricao.typeText("conta de luz\n")
        digitar(app, "8000")
        for _ in 0..<4 where !app.buttons["modo-vira tarefa"].isHittable { app.swipeUp(velocity: .slow) }
        selecionar(app.buttons["modo-vira tarefa"])
        foto("32-vira-tarefa")
        app.buttons["lancar-ok"].tap()
        XCTAssertTrue(app.buttons["recorrente-conta de luz"].waitForExistence(timeout: 5))
        selecionar(app.buttons["secao-previsão"])
        esperar(app.staticTexts["previsao-saldo"], "label CONTAINS '160,00'", 5)
        foto("33-previsao")
        selecionar(app.buttons["secao-extrato"])
        esperar(saldo, "label == '0,00'", 5)

        app.buttons["aba-tarefas"].tap()
        selecionar(app.buttons["vista-compras"])
        capturar(app, "leite, 2 kg de arroz, café", por: "compra-mais")
        let arroz = app.buttons["compra-arroz"], leite = app.buttons["compra-leite"]
        XCTAssertTrue(arroz.waitForExistence(timeout: 5))
        XCTAssertEqual(arroz.label, "arroz, 2 kg")
        for item in [arroz, leite] { trazer(app, item); selecionar(item) }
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
        fecharFolha(app)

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
        for _ in 0..<4 where tarefa.exists {
            trazer(app, tarefa)
            if tarefa.isHittable { tarefa.tap() }
            Thread.sleep(forTimeInterval: 1)
        }
        app.buttons["aba-dinheiro"].tap()
        XCTAssertTrue(app.buttons["lancamento-conta de luz"].waitForExistence(timeout: 20))
    }

    func testRodada15PlanoAgoraSaidaDecisaoRotinaEFechar() throws {
        let app = abrir(["-anota-url", "http://127.0.0.1:9", "-anota-token", token, "-anota-aba", "tarefas", "-anota-contexto", "1080,1"])
        for t in ["lavar a roupa hoje", "procurar falhas hoje", "comprar um tênis hoje"] { capturar(app, t) }

        app.buttons["abrir-lavar a roupa"].tap()
        let preset = app.buttons["passos-roupa"]
        XCTAssertTrue(preset.waitForExistence(timeout: 5))
        for _ in 0..<4 where !preset.isHittable { app.swipeUp(velocity: .slow) }
        abrirCom(preset, app.textFields["passo-0"])
        foto("40-ficha-plano")
        for _ in 0..<4 where !app.buttons["folha-fechar"].isHittable { app.swipeDown(velocity: .slow) }
        fecharFolha(app)

        app.buttons["aba-hoje"].tap()
        XCTAssertTrue(app.buttons["abrir-plano"].waitForExistence(timeout: 5))
        foto("41-hoje")
        let aceitar = app.buttons["plano-aceitar"]
        trazer(app, app.buttons["abrir-plano"])
        abrirCom(app.buttons["abrir-plano"], aceitar)
        foto("42-seu-dia")
        XCTAssertEqual(app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Trocar ' AND label != 'Trocar a próxima'")).count, 3, app.debugDescription)
        aceitar.tap()
        esperar(aceitar, "label == 'Plano aceito'", 5)
        app.buttons["plano-abrir-lavar a roupa"].tap()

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
        let quebrou = app.staticTexts["ler as regras"].waitForExistence(timeout: 5)
        if !quebrou { foto("falha") }
        XCTAssertTrue(quebrou)
        let terminei = app.buttons["crono-terminei"]
        abrirCom(app.buttons["agora-comecar"], terminei)
        foto("47-cronometro")
        app.buttons["crono-pausar"].tap()
        esperar(app.buttons["crono-pausar"], "label == 'Continuar'", 5)
        app.buttons["crono-mais"].tap()
        esperar(app.staticTexts["crono-tempo"], "label BEGINSWITH '14:'", 5)
        XCTAssertEqual(app.staticTexts["crono-passo"].label, "ler as regras")
        fecharCom(terminei)
        app.buttons["aba-tarefas"].tap()
        abrirCom(app.buttons["abrir-agora"], titulo)
        XCTAssertFalse(app.staticTexts["ler as regras"].exists)

        let decidir = app.buttons["saida-decidir"]
        let antes = titulo.label
        app.buttons["agora-nao"].tap()
        esperar(app.staticTexts["agora-titulo"], "exists == false OR label != '\(antes)'", 5)
        XCTAssertFalse(decidir.exists)
        fecharFolha(app)

        app.terminate()
        app.launchArguments = ["-anota-sem-animacao", "-anota-contexto", "1295,1", "-anota-token", token, "-anota-aba", "tarefas"]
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
        if app.buttons["folha-fechar"].exists { fecharFolha(app) }
        app.buttons["aba-tarefas"].tap()
        selecionar(app.buttons["vista-compras"])
        let item = app.buttons["compra-tênis"]
        XCTAssertTrue(item.waitForExistence(timeout: 5))
        XCTAssertEqual(item.label, "tênis, até R$ 250")
    }

    func testVariaContaPerguntaQuantoVeio() throws {
        func enviar(_ caminho: String, _ corpo: [String: Any]) throws -> [String: Any] {
            var p = URLRequest(url: URL(string: "\(servidor)/v1/\(caminho)")!).comToken(token)
            p.httpMethod = "POST"
            p.setValue("application/json", forHTTPHeaderField: "Content-Type")
            p.httpBody = try JSONSerialization.data(withJSONObject: corpo)
            let (dados, r) = try XCTUnwrap(sincrono(p))
            XCTAssertEqual((r as? HTTPURLResponse)?.statusCode, 201)
            return try XCTUnwrap(JSONSerialization.jsonObject(with: dados) as? [String: Any])
        }
        func id() -> String { "01a283df-9e00-7000-8000-" + String(UUID().uuidString.suffix(12)).lowercased() }
        let hoje = Calendar.current.dateComponents([.year, .month, .day], from: Date())
        let dia = String(format: "%04d-%02d-%02d", hoje.year!, hoje.month!, hoje.day!)
        let conta = id(), energia = id()
        _ = try enviar("financas/contas", ["id": conta, "name": "Conta da energia"])
        _ = try enviar("financas/recorrentes", ["id": energia, "description": "energia", "amount_cents": 11200, "kind": "expense", "account_id": conta, "day_of_month": hoje.day!, "start_day": dia, "as_task": true, "variable": true])
        _ = sincrono(URLRequest(url: URL(string: "\(servidor)/v1/financas/resumo")!).comToken(token))

        let app = abrir(["-anota-url", servidor, "-anota-token", token, "-anota-aba", "dinheiro"])
        selecionar(app.buttons["secao-contas fixas"])
        let fixa = app.buttons["recorrente-energia"]
        XCTAssertTrue(fixa.waitForExistence(timeout: 15))
        XCTAssertTrue(fixa.label.contains("varia") && fixa.label.contains("~"))
        trazer(app, fixa)
        abrirCom(fixa, app.buttons["fixa-valor"])
        for _ in 0..<4 where !app.buttons["valor-varia"].isHittable { app.swipeUp(velocity: .slow) }
        XCTAssertTrue(app.buttons["valor-varia"].isSelected)
        foto("60-varia-form")
        fecharFolha(app)

        app.buttons["aba-tarefas"].tap()
        let concluir = app.buttons["Concluir Pagar energia"]
        XCTAssertTrue(concluir.waitForExistence(timeout: 20))
        trazer(app, concluir)
        abrirCom(concluir, app.staticTexts["valor-digitado"])
        XCTAssertEqual(app.staticTexts["valor-digitado"].label, "112,00")
        foto("61-quanto-veio")
        fecharFolha(app)
        XCTAssertTrue(concluir.exists)
        abrirCom(concluir, app.staticTexts["valor-digitado"])
        digitar(app, "11291")
        XCTAssertEqual(app.staticTexts["valor-digitado"].label, "112,91")
        app.buttons["valor-gravar"].tap()
        esperar(concluir, "exists == false", 5)

        var pago: [String: Any]?
        for _ in 0..<15 where pago == nil {
            Thread.sleep(forTimeInterval: 1)
            let (dados, _) = try XCTUnwrap(sincrono(URLRequest(url: URL(string: "\(servidor)/v1/sync")!).comToken(token)))
            let corpo = try XCTUnwrap(JSONSerialization.jsonObject(with: dados) as? [String: Any])
            pago = (corpo["transactions"] as? [[String: Any]])?.first { $0["recurring_id"] as? String == energia }
        }
        XCTAssertEqual(pago?["amount_cents"] as? Int, 11291)
        XCTAssertEqual(pago?["notes"] as? String, "")
    }

    func testZGaleriaDinheiro() throws {
        try XCTSkipIf(ProcessInfo.processInfo.environment["ANOTA_FOTOS"] == nil, "defina ANOTA_FOTOS para gravar as telas")
        let app = abrir(["-anota-url", "http://127.0.0.1:9", "-anota-token", token, "-anota-aba", "dinheiro"])
        XCTAssertTrue(app.textFields["primeira-conta"].waitForExistence(timeout: 10))
        foto("20-primeira-conta")
        semearDinheiro(app)
        for (tipo, nome, valor, categoria) in [("entrada", "salário", "450000", nil), ("saída", "feira", "4590", "Mercado"), ("saída", "ônibus", "880", nil)] as [(String, String, String, String?)] {
            let descricao = campo(app, "lancar-descricao")
            abrirCom(app.buttons["lancar"], descricao)
            app.buttons["tipo-\(tipo)"].tap()
            descricao.tap()
            descricao.typeText(nome + "\n")
            if let categoria { app.buttons["categoria-\(categoria)"].tap() }
            digitar(app, valor)
            if nome == "feira" { foto("22-lancar") }
            app.buttons["lancar-ok"].tap()
            XCTAssertTrue(app.buttons["lancamento-\(nome)"].waitForExistence(timeout: 5))
        }
        foto("21-dinheiro")
        trazer(app, app.buttons["lancamento-feira"])
        abrirCom(app.buttons["lancamento-feira"], app.buttons["ficha-mudar"])
        foto("23-ficha")
        fecharFolha(app)
        selecionar(app.buttons["secao-contas fixas"])
        abrirCom(app.buttons["nova-recorrente"], campo(app, "lancar-descricao"))
        campo(app, "lancar-descricao").tap()
        campo(app, "lancar-descricao").typeText("aluguel\n")
        digitar(app, "90000")
        foto("26-nova-fixa")
        app.buttons["lancar-ok"].tap()
        foto("27-fixas")
        selecionar(app.buttons["secao-para onde vai"])
        foto("25-para-onde-vai")
        app.swipeUp()
        foto("25b-para-onde-vai")
        selecionar(app.buttons["secao-previsão"])
        foto("28-previsao")
        app.terminate()
        app.launchArguments = ["-anota-sem-animacao", "-anota-url", "http://127.0.0.1:9", "-anota-token", token, "-anota-vitrine"]
        app.launch()
        let lancar = app.descendants(matching: .any).matching(NSPredicate(format: "label ==[c] 'mercado, +'")).firstMatch
        XCTAssertTrue(lancar.waitForExistence(timeout: 10))
        foto("29-widgets")
        for _ in 0..<5 { app.swipeUp(velocity: .fast) }
        foto("29b-widgets")
        lancar.tap()
        XCTAssertTrue(app.buttons["categoria-Mercado"].waitForExistence(timeout: 10))
        XCTAssertTrue(app.buttons["categoria-Mercado"].isSelected)
    }

    func testPomodoroContaPausaSegueFechadoEViraParaAPausa() throws {
        let app = abrir(["-anota-url", "http://127.0.0.1:9", "-anota-token", token, "-anota-aba", "tarefas"])
        capturar(app, "escrever relatório hoje")
        let tempo = app.staticTexts["pomodoro-tempo"], agir = app.buttons["pomodoro-agir"], fase = app.staticTexts["pomodoro-fase"]
        let faixa = app.buttons["pomodoro-faixa"]
        XCTAssertTrue(faixa.waitForExistence(timeout: 5))
        trazer(app, faixa)
        foto("60-pomodoro-faixa")
        abrirCom(faixa, agir)
        XCTAssertEqual(tempo.label, "25:00")
        app.buttons["ritmo-50"].tap()
        esperar(tempo, "label == '50:00'", 5)
        app.buttons["ritmo-25"].tap()
        app.buttons["pomodoro-tarefa"].tap()
        let opcao = app.buttons["escrever relatório"].firstMatch
        XCTAssertTrue(opcao.waitForExistence(timeout: 5))
        opcao.tap()
        esperar(app.buttons["pomodoro-tarefa"], "label CONTAINS 'escrever relatório'", 5)
        foto("61-pomodoro-novo")
        agir.tap()
        esperar(tempo, "label BEGINSWITH '24:'", 5)
        foto("62-pomodoro-foco")
        agir.tap()
        esperar(agir, "label == 'Continuar'", 5)
        let parado = tempo.label
        Thread.sleep(forTimeInterval: 2)
        XCTAssertEqual(tempo.label, parado)
        agir.tap()
        fecharFolha(app)
        esperar(app.buttons["abrir-pomodoro"], "label == 'Pomodoro, foco'", 5)

        app.terminate()
        app.launchArguments = ["-anota-sem-animacao", "-anota-aba", "tarefas"]
        app.launch()
        abrirCom(app.buttons["abrir-pomodoro"], tempo)
        XCTAssertTrue(tempo.label.hasPrefix("24:"))
        XCTAssertTrue(app.buttons["pomodoro-tarefa"].label.contains("escrever relatório"))

        app.terminate()
        app.launchArguments = ["-anota-sem-animacao", "-anota-aba", "tarefas", "-anota-pomodoro", "0,3,12,1"]
        app.launch()
        abrirCom(app.buttons["abrir-pomodoro"], tempo)
        esperar(fase, "label ==[c] 'pausa · 3 de 4'", 20)
        XCTAssertEqual(app.staticTexts["pomodoro-feitos"].label.lowercased(), "3 feitos hoje")
        foto("63-pomodoro-pausa")
        agir.tap()
        esperar(fase, "label ==[c] 'foco · 4 de 4'", 5)
        app.buttons["pomodoro-parar"].tap()
        esperar(tempo, "label == '25:00'", 5)
    }

    func testZPomodoroNaTelaBloqueada() throws {
        try XCTSkipIf(ProcessInfo.processInfo.environment["ANOTA_FOTOS"] == nil, "defina ANOTA_FOTOS para gravar as telas")
        let app = abrir(["-anota-url", "http://127.0.0.1:9", "-anota-token", token, "-anota-aba", "tarefas", "-anota-pomodoro", "0,2,45,1"])
        let mola = XCUIApplication(bundleIdentifier: "com.apple.springboard")
        XCTAssertTrue(app.buttons["abrir-pomodoro"].waitForExistence(timeout: 10))
        XCUIDevice.shared.press(.home)
        foto("64-ilha")
        mola.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.04)).press(forDuration: 1.2)
        foto("64-ilha-aberta")
        XCUIDevice.shared.perform(NSSelectorFromString("pressLockButton"))
        Thread.sleep(forTimeInterval: 1)
        XCUIDevice.shared.press(.home)
        for nome in ["Always Allow", "Allow", "Permitir"] where mola.buttons[nome].exists { mola.buttons[nome].tap() }
        foto("65-bloqueada-foco")
        let pausar = mola.buttons["Pausar"].firstMatch
        XCTAssertTrue(pausar.waitForExistence(timeout: 5))
        pausar.tap()
        Thread.sleep(forTimeInterval: 2)
        foto("65-bloqueada-toque")
        XCTAssertTrue(mola.buttons["Continuar"].firstMatch.waitForExistence(timeout: 8))
        foto("65-bloqueada-parado")
        mola.buttons["Continuar"].firstMatch.tap()
        XCTAssertTrue(pausar.waitForExistence(timeout: 8))
        XCTAssertTrue(mola.staticTexts["PAUSA · 2 DE 4"].firstMatch.waitForExistence(timeout: 50) || mola.staticTexts["pausa · 2 de 4"].firstMatch.exists)
        foto("65-bloqueada-pausa")
    }

    func testZWidgetsNaTelaDeInicio() throws {
        try XCTSkipIf(ProcessInfo.processInfo.environment["ANOTA_FOTOS"] == nil, "defina ANOTA_FOTOS para gravar as telas")
        abrir(["-anota-url", "http://127.0.0.1:9", "-anota-token", token, "-anota-aba", "tarefas"]).terminate()
        let mola = XCUIApplication(bundleIdentifier: "com.apple.springboard")
        let meio = { (x: Double, y: Double) in mola.coordinate(withNormalizedOffset: CGVector(dx: x, dy: y)) }
        let tocar = { (nomes: [String]) in for n in nomes where mola.buttons[n].firstMatch.waitForExistence(timeout: 1) { mola.buttons[n].firstMatch.tap(); return } }
        XCUIDevice.shared.press(.home)
        meio(0.9, 0.7).press(forDuration: 0.05, thenDragTo: meio(0.1, 0.7))
        Thread.sleep(forTimeInterval: 1)
        meio(0.5, 0.7).press(forDuration: 2)
        foto("72-editar")
        for pagina in [3, 4] {
            Thread.sleep(forTimeInterval: 1)
            tocar(["Edit", "Editar"])
            tocar(["Add Widget", "Adicionar Widget"])
            let busca = mola.searchFields.firstMatch
            XCTAssertTrue(busca.waitForExistence(timeout: 8))
            busca.tap()
            busca.typeText("Anota")
            let achado = mola.collectionViews.staticTexts["Anota"].firstMatch
            XCTAssertTrue(achado.waitForExistence(timeout: 5))
            achado.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap()
            Thread.sleep(forTimeInterval: 1)
            for _ in 0..<pagina { meio(0.85, 0.5).press(forDuration: 0.05, thenDragTo: meio(0.15, 0.5)) }
            mola.buttons.matching(NSPredicate(format: "label CONTAINS 'Add Widget' OR label CONTAINS 'Adicionar Widget'")).firstMatch.tap()
            Thread.sleep(forTimeInterval: 1)
        }
        tocar(["Done", "OK"])
        foto("73-inicio")
        let beber = mola.buttons["Beber 250 ml"].firstMatch, focar = mola.buttons["widget-foco"].firstMatch
        XCTAssertTrue(beber.waitForExistence(timeout: 8))
        for _ in 0..<3 { beber.tap(); Thread.sleep(forTimeInterval: 1) }
        focar.tap()
        Thread.sleep(forTimeInterval: 3)
        foto("74-inicio-tocado")
        XCTAssertTrue(mola.staticTexts["0,75"].firstMatch.exists)
        meio(0.5, 0.75).press(forDuration: 2)
        tocar(["Edit", "Editar"])
        tocar(["Customize", "Personalizar"])
        tocar(["Tinted", "Tingido"])
        foto("75-inicio-tingido")
    }

    func testZGaleria() throws {
        try XCTSkipIf(ProcessInfo.processInfo.environment["ANOTA_FOTOS"] == nil, "defina ANOTA_FOTOS para gravar as telas")
        let app = abrir(["-anota-url", servidor, "-anota-token", token])
        for texto in ["pagar conta hoje 15h", "responder review do PR hoje 10h", "comprar café amanhã", "ler artigo sobre GRDB", "ligar para o síndico"] { capturar(app, texto) }
        let review = app.buttons["Concluir responder review do PR"].firstMatch
        trazer(app, review)
        review.tap()
        for _ in 0..<3 { app.swipeDown(velocity: .fast) }
        foto("01-inicio")
        app.swipeUp()
        foto("01b-inicio")
        abrirCom(app.buttons["anotar"], campo(app, "captura"))
        campo(app, "captura").typeText("regar plantas amanhã 9h")
        foto("02-captura")
        fecharFolha(app)
        selecionar(app.buttons["aba-tarefas"])
        foto("03-tarefas")
        app.swipeUp()
        foto("03b-tarefas")
        for _ in 0..<3 { app.swipeDown(velocity: .fast) }
        abrirCom(app.buttons["abrir-pagar conta"].firstMatch, app.buttons["foco-concluir"])
        foto("04-ficha")
        app.buttons["quando-calendario"].tap()
        foto("05-calendario")
        fecharFolha(app)
        selecionar(app.buttons["vista-abertas"])
        foto("06-abertas")
        selecionar(app.buttons["aba-corpo"])
        for texto in ["meditar 10 min", "lavar louça"] {
            abrirCom(app.buttons["novo-habito"], campo(app, "habito-titulo"))
            campo(app, "habito-titulo").tap()
            campo(app, "habito-titulo").typeText(texto + "\n")
            fecharCom(app.buttons["habito-salvar"])
        }
        app.buttons["agua-beber"].tap()
        app.buttons["agua-beber"].tap()
        for _ in 0..<3 { app.swipeDown(velocity: .fast) }
        foto("08-corpo")
        app.swipeUp()
        foto("08b-corpo")
        abrirCom(app.buttons["editar-meditar 10 min"], app.buttons["habito-arquivar"])
        foto("09-ficha-habito")
        fecharFolha(app)
        for _ in 0..<3 { app.swipeDown(velocity: .fast) }
        abrirCom(app.buttons["agua-meta"], app.buttons["meta-3000"])
        foto("10-meta")
        fecharFolha(app)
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
