import WebKit

/// WKWebView ẩn chạy core/web/engine.js: tạo giọng ViVút và quyết định lúc nào đọc câu nào.
@MainActor
final class Engine: NSObject {
    let view: WKWebView
    var toPage: (String) -> Void = { _ in }
    var onStatus: (_ state: String, _ detail: String, _ hasVideo: Bool) -> Void = { _, _, _ in }
    var onReady: () -> Void = {}
    var onTranslate: (_ job: TranslationJob, _ use: String) -> Void = { _, _ in }
    var onHear: (_ id: Int, _ use: String, _ pcm: Data) -> Void = { _, _, _ in }
    var onCrash: () -> Void = {}
    private let files = CoreFiles()
    private let player = ClipPlayer()

    override init() {
        let configuration = WKWebViewConfiguration()
        configuration.setURLSchemeHandler(files, forURLScheme: CoreFiles.scheme)
        view = WKWebView(frame: CGRect(x: 0, y: 0, width: 1, height: 1), configuration: configuration)
        super.init()
        view.configuration.userContentController.add(WeakHandler(self), name: "engine")
        view.navigationDelegate = self
        view.load(URLRequest(url: URL(string: "\(CoreFiles.scheme)://app/engine.html")!))
    }

    func send(_ message: [String: Any]) {
        guard let data = try? JSONSerialization.data(withJSONObject: message), let text = String(data: data, encoding: .utf8) else { return }
        send(json: text)
    }

    /// Tin từ trang video.
    func fromPage(_ message: [String: Any], origin: String) {
        files.remote.page = origin
        send(message)
    }

    func send(json: String) {
        view.evaluateJavaScript("globalThis.engineReceive?.(\(json)); null")
    }

    func finish(_ id: Int, _ result: Result<[String], Error>) {
        switch result {
        case .success(let texts): send(["t": "translated", "id": id, "texts": texts])
        case .failure(let error): send(["t": "translated", "id": id, "error": "Không dịch được: \(error.localizedDescription)"])
        }
    }

    private func receive(_ text: String) {
        guard let message = try? JSONSerialization.jsonObject(with: Data(text.utf8)) as? [String: Any], let to = message["to"] as? String else { return }
        switch to {
        case "ready": onReady()
        case "page": toPage(text)
        case "ui": onStatus(message["state"] as? String ?? "off", message["detail"] as? String ?? "", message["video"] as? Bool ?? false)
        case "hear":
            onHear(message["id"] as? Int ?? 0, message["use"] as? String ?? "", Data(base64Encoded: message["pcm"] as? String ?? "") ?? Data())
        case "translate":
            onTranslate(TranslationJob(id: message["id"] as? Int ?? 0, language: message["lang"] as? String ?? "en", texts: message["texts"] as? [String] ?? []), message["use"] as? String ?? "system")
        case "audio":
            switch message["op"] as? String {
            case "play":
                if let pcm = Data(base64Encoded: message["pcm"] as? String ?? "") { player.play(pcm: pcm, delay: message["delay"] as? Double ?? 0) }
            case "pause": player.pause()
            case "resume": player.resume()
            default: player.stop()
            }
        default: break
        }
    }
}

extension Engine: WKScriptMessageHandler, WKNavigationDelegate {
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        if let text = message.body as? String { receive(text) }
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        player.stop()
        webView.reload()
        onCrash()
    }
}

/// WKUserContentController giữ chặt người nhận; lớp này tránh vòng giữ nhau.
final class WeakHandler: NSObject, WKScriptMessageHandler {
    private weak var target: WKScriptMessageHandler?
    init(_ target: WKScriptMessageHandler) { self.target = target }
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        target?.userContentController(controller, didReceive: message)
    }
}

/// Đưa thư mục core/web trong app cho WebView ẩn.
final class CoreFiles: NSObject, WKURLSchemeHandler {
    static let scheme = "thuyetminh"
    static let root = Bundle.main.bundleURL.appendingPathComponent("web", isDirectory: true)
    private static let types = ["html": "text/html", "js": "text/javascript", "wasm": "application/wasm", "bin": "application/octet-stream", "onnx": "application/octet-stream"]
    let remote = RemoteFile()

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        let url = task.request.url!
        if url.path == "/remote" { return remote.start(task) }
        let isModel = url.path.hasPrefix("/models/")
        let root = isModel ? ModelStore.root : Self.root
        let file = root.appendingPathComponent(isModel ? String(url.path.dropFirst(8)) : url.path).standardizedFileURL
        guard file.path.hasPrefix(root.standardizedFileURL.path), let type = isModel ? "application/octet-stream" : Self.types[file.pathExtension], let data = try? Data(contentsOf: file) else {
            task.didFailWithError(URLError(.fileDoesNotExist))
            return
        }
        let headers = ["Content-Type": type, "Content-Length": String(data.count), "Access-Control-Allow-Origin": "*"]
        task.didReceive(HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: headers)!)
        task.didReceive(data)
        task.didFinish()
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) { remote.stop(task) }
}
