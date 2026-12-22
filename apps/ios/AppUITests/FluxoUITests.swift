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
        XCTAssertTrue(campo.waitForExistence(timeout: 10))
        for _ in 0..<3 {
            campo.tap()
            let foco = expectation(for: NSPredicate(format: "hasKeyboardFocus == true"), evaluatedWith: campo)
            if XCTWaiter().wait(for: [foco], timeout: 3) == .completed { break }
        }
        campo.typeText(texto + "\n")
    }

    private func trazer(_ app: XCUIApplication, _ elemento: XCUIElement) {
        let limite = app.textFields["captura"].frame.minY - 12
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

        app.buttons["aba-ajustes"].tap()
        XCTAssertEqual(app.staticTexts["fila"].label, "02")
        let sair = app.buttons["sair"]
        let abas = app.buttons["aba-ajustes"]
        for _ in 0..<6 where !(sair.isHittable && sair.frame.maxY < abas.frame.minY - 8) { app.swipeUp() }
        sair.tap()

        let url = app.textFields["acesso-url"]
        XCTAssertTrue(url.waitForExistence(timeout: 5))
        XCTAssertEqual(url.value as? String, "http://127.0.0.1:9")
        substituir(url, servidor)
        app.secureTextFields["acesso-token"].tap()
        app.secureTextFields["acesso-token"].typeText(token)
        app.buttons["acesso-entrar"].tap()

        let fila = app.staticTexts["fila"]
        XCTAssertTrue(fila.waitForExistence(timeout: 10))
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
        let app = abrir(["-anota-url", servidor, "-anota-token", token, "-anota-aba", "habitos"])
        XCTAssertTrue(app.buttons["aba-habitos"].waitForExistence(timeout: 10))
        XCTAssertTrue(app.buttons["aba-habitos"].isSelected)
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
        let app = abrir(["-anota-url", servidor, "-anota-token", token, "-anota-aba", "habitos"])
        let total = app.staticTexts["agua-total"]
        XCTAssertTrue(total.waitForExistence(timeout: 10))
        let antes = total.label
        app.buttons["agua-beber"].tap()
        esperar(total, "label != '\(antes)'")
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
