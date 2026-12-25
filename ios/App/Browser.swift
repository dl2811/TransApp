import SwiftUI
import WebKit

struct Voice: Identifiable, Hashable {
    let id: String
    let name: String
    static let all = [
        Voice(id: "mai-anh", name: "Mai Anh (nữ, miền Bắc)"),
        Voice(id: "duc-tri", name: "Đức Trí (nam, miền Bắc)"),
        Voice(id: "kim-thanh", name: "Kim Thanh (nữ, miền Nam)"),
        Voice(id: "adam", name: "Adam (nam, miền Nam)"),
    ]
}

@MainActor
final class Browser: NSObject, ObservableObject {
    static let home = URL(string: "https://m.youtube.com/")!
    private static let videoSites: Set<String> = ["www.youtube.com", "m.youtube.com"]

    @Published var address = ""
    @Published private(set) var canGoBack = false
    @Published private(set) var canGoForward = false
    @Published private(set) var progress = 0.0
    @Published private(set) var narrating = false
    @Published private(set) var showsButton = false
    @Published private(set) var buttonText = ""
    @Published private(set) var desktop = UserDefaults.standard.bool(forKey: "desktop")
    @Published var voice = UserDefaults.standard.string(forKey: "voice") ?? Voice.all[0].id {
        didSet { saveSettings() }
    }
    // iOS không cho trang đổi âm lượng video, nên khi giữ tiếng gốc thì trang tự chuyển sang tắt tiếng.
    @Published var keepOriginal = UserDefaults.standard.object(forKey: "original") as? Bool ?? true {
        didSet { saveSettings() }
    }

    /// Bộ dịch được chọn; chưa tải xong thì app vẫn dùng bộ dịch của máy.
    @Published var translator = UserDefaults.standard.string(forKey: "translator") ?? "system" {
        didSet { saveSettings() }
    }

    let page: WKWebView
    let store = ModelStore()
    private let llama = LlamaTranslator()
    let engine = Engine()
    let translations = TranslationQueue()
    private var observers: [NSKeyValueObservation] = []

    override init() {
        let configuration = WKWebViewConfiguration()
        configuration.allowsInlineMediaPlayback = true
        configuration.mediaTypesRequiringUserActionForPlayback = [] // để cho video chạy lại sau khi chờ thuyết minh
        page = WKWebView(frame: .zero, configuration: configuration)
        super.init()

        let controller = page.configuration.userContentController
        controller.add(WeakHandler(self), name: "page")
        if let source = try? String(contentsOf: CoreFiles.root.appendingPathComponent("page.js"), encoding: .utf8) {
            let hosts = Self.videoSites.map { "'\($0)'" }.joined(separator: ",")
            let guarded = "if ([\(hosts)].includes(location.hostname)) {\n\(source)\n}"
            controller.addUserScript(WKUserScript(source: guarded, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
        page.navigationDelegate = self
        page.uiDelegate = self
        page.allowsBackForwardNavigationGestures = true

        engine.toPage = { [weak self] in self?.page.evaluateJavaScript("window.__thuyetMinh?.(\($0)); null") }
        engine.onStatus = { [weak self] in self?.show(state: $0, detail: $1, hasVideo: $2) }
        engine.onReady = { [weak self] in self?.sendSettings() }
        engine.onCrash = { [weak self] in
            self?.show(state: "off", detail: "", hasVideo: false)
            self?.page.reload()
        }
        engine.onTranslate = { [weak self] job, use in self?.translate(job, use) }
        store.onChange = { [weak self] in self?.sendSettings() }
        translations.onResult = { [weak self] in self?.engine.finish($0, $1) }

        observers = [
            page.observe(\.url) { [weak self] page, _ in Task { @MainActor in self?.address = page.url?.absoluteString ?? "" } },
            page.observe(\.canGoBack) { [weak self] page, _ in Task { @MainActor in self?.canGoBack = page.canGoBack } },
            page.observe(\.canGoForward) { [weak self] page, _ in Task { @MainActor in self?.canGoForward = page.canGoForward } },
            page.observe(\.estimatedProgress) { [weak self] page, _ in Task { @MainActor in self?.progress = page.estimatedProgress } },
        ]
        show(state: "off", detail: "", hasVideo: false)
        goHome()
    }

    func goHome() { page.load(URLRequest(url: Self.home)) }

    func open(_ text: String) {
        let text = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty else { return }
        if let url = Self.url(for: text) { page.load(URLRequest(url: url)) }
    }

    static func url(for text: String) -> URL? {
        if text.hasPrefix("http://") || text.hasPrefix("https://") { return URL(string: text) }
        if !text.contains(" "), text.contains("."), let url = URL(string: "https://\(text)"), url.host != nil { return url }
        var search = URLComponents(string: "https://www.google.com/search")!
        search.queryItems = [URLQueryItem(name: "q", value: text)]
        return search.url
    }

    func toggleNarration() { engine.send(["t": narrating ? "disable" : "enable"]) }

    func toggleDesktop() {
        desktop.toggle()
        UserDefaults.standard.set(desktop, forKey: "desktop")
        // YouTube có địa chỉ riêng cho điện thoại; www tự chọn theo loại máy.
        guard let url = page.url?.absoluteString.replacingOccurrences(of: "://m.youtube.com/", with: "://www.youtube.com/") else { return }
        if let url = URL(string: url) { page.load(URLRequest(url: url)) }
    }

    private func saveSettings() {
        UserDefaults.standard.set(voice, forKey: "voice")
        UserDefaults.standard.set(keepOriginal, forKey: "original")
        UserDefaults.standard.set(translator, forKey: "translator")
        sendSettings()
    }

    private func sendSettings() {
        let model = store.models.first { $0.id == translator && store.isReady($0) }
        if model?.engine != "llama" { llama.close() } // trả lại hơn 1 GB bộ nhớ
        engine.send(["t": "settings", "voice": voice, "level": keepOriginal ? 0.15 : 0, "translator": model?.json ?? NSNull()])
    }

    private func translate(_ job: TranslationJob, _ use: String) {
        guard let model = store.models.first(where: { $0.id == use }), let part = model.parts.first else { return translations.add(job) }
        Task {
            do {
                let texts = try await llama.translate(job.texts, path: store.file(model, part.name).path, prompt: model.prompt)
                engine.finish(job.id, .success(texts))
            } catch {
                engine.finish(job.id, .failure(error))
            }
        }
    }

    private func show(state: String, detail: String, hasVideo: Bool) {
        narrating = state != "off" && state != "error"
        showsButton = hasVideo || narrating
        buttonText = switch state {
        case "off": "Bật thuyết minh"
        case "loading": "Đang lấy phụ đề… (bấm để tắt)"
        case "preparing": "Đang dịch, chờ một chút… (bấm để tắt)"
        case "downloading": "Đang tải bộ dịch, chỉ lần đầu… (bấm để tắt)"
        case "playing": "Đang thuyết minh (bấm để tắt)"
        case "ad": "Chờ hết quảng cáo… (bấm để tắt)"
        case "waiting": "Mở một video để nghe thuyết minh"
        default: "\(detail) Bấm để thử lại."
        }
        UIApplication.shared.isIdleTimerDisabled = narrating
    }
}

extension Browser: WKScriptMessageHandler {
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        let origin = message.frameInfo.securityOrigin
        guard message.frameInfo.isMainFrame, origin.protocol == "https", Self.videoSites.contains(origin.host),
              let text = message.body as? String,
              let object = try? JSONSerialization.jsonObject(with: Data(text.utf8)) as? [String: Any] else { return }
        engine.send(object)
    }
}

extension Browser: WKNavigationDelegate, WKUIDelegate {
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, preferences: WKWebpagePreferences,
                 decisionHandler: @escaping @MainActor (WKNavigationActionPolicy, WKWebpagePreferences) -> Void) {
        preferences.preferredContentMode = desktop ? .desktop : .mobile
        let scheme = action.request.url?.scheme ?? ""
        if ["http", "https", "about", "blob", "data"].contains(scheme) {
            decisionHandler(.allow, preferences)
        } else {
            if ["mailto", "tel"].contains(scheme), action.navigationType == .linkActivated, let url = action.request.url { UIApplication.shared.open(url) }
            decisionHandler(.cancel, preferences)
        }
    }

    func webView(_ webView: WKWebView, didCommit navigation: WKNavigation!) {
        if !Self.videoSites.contains(webView.url?.host ?? "") { engine.send(["t": "video", "videoId": NSNull()]) }
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { webView.reload() }

    /// Liên kết mở cửa sổ mới: bản thử chưa có nhiều thẻ, nên mở ngay tại đây.
    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for action: WKNavigationAction,
                 windowFeatures: WKWindowFeatures) -> WKWebView? {
        if action.targetFrame == nil { webView.load(action.request) }
        return nil
    }
}
