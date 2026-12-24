import XCTest

final class FluxoUITests: XCTestCase {
    private var servidor: String { ProcessInfo.processInfo.environment["ANOTA_URL"] ?? "http://127.0.0.1:8795" }
    private var token: String { ProcessInfo.processInfo.environment["ANOTA_TOKEN"] ?? "token-ios" }

    override func setUp() {
        continueAfterFailure = false
    }

    private func abrir(_ argumentos: [String]) -> XCUIApplication {
        let app = XCUIApplication()
        app.launchArguments = ["-anota-limpar"] + argumentos
        app.launch()
        return app
    }

    private func capturar(_ app: XCUIApplication, _ texto: String) {
        let campo = app.textFields["captura"]
        if !campo.exists {
            XCTAssertTrue(app.buttons["anotar"].waitForExistence(timeout: 10))
            app.buttons["anotar"].tap()
        }
        XCTAssertTrue(campo.waitForExistence(timeout: 10))
        for _ in 0..<3 {
            campo.tap()
            let foco = expectation(for: NSPredicate(format: "hasKeyboardFocus == true"), evaluatedWith: campo)
            if XCTWaiter().wait(for: [foco], timeout: 3) == .completed { break }
        }
        campo.typeText(texto + "\n")
        esperar(campo, "exists == false", 5)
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
        app.buttons["aba-tarefas"].tap()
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
        app.buttons["aba-corpo"].tap()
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
        app.buttons["aba-dinheiro"].tap()
        foto("11-dinheiro")
        app.buttons["aba-hoje"].tap()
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
