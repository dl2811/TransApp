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

/// Một mục của core/web/sites.json.
struct Site: Identifiable, Decodable {
    let id, name, about, color: String
    let url: URL
    let narrated: Bool?
    let hosts: [String]?
    let frames: [String]?

    static let all: [Site] = (try? JSONDecoder().decode([Site].self, from: Data(contentsOf: CoreFiles.root.appendingPathComponent("sites.json")))) ?? []
}

@MainActor
final class Browser: NSObject, ObservableObject {
    private static let videoSites = Set(Site.all.flatMap { $0.narrated == true ? $0.hosts ?? [] : [] })

    @Published var address = ""
    @Published private(set) var canGoBack = false
    @Published private(set) var canGoForward = false
    @Published private(set) var progress = 0.0
    @Published private(set) var showsHome = true
    @Published private(set) var state = "off"
    @Published private(set) var detail = ""
    private var wantsNarration = false // chọn một trang có thuyết minh ở màn hình chính là bật luôn
    @Published private(set) var desktop = UserDefaults.standard.bool(forKey: "desktop")
    @Published var voice = UserDefaults.standard.string(forKey: "voice") ?? Voice.all[0].id {
        didSet {
            saveSettings()
            if showsHome { engine.send(["t": "preview"]) } // nghe thử ngay
        }
    }
    // iPhone không cho trang đổi âm lượng video; ClipPlayer nhờ hệ thống hạ nhỏ.
    @Published var keepOriginal = UserDefaults.standard.object(forKey: "original") as? Bool ?? true {
        didSet { saveSettings() }
    }

    /// Giọng thuyết minh to gấp mấy lần. iPhone khó hạ tiếng gốc, nên mặc định đọc to hơn.
    @Published var loudness = UserDefaults.standard.object(forKey: "loudness") as? Double ?? 1.8 {
        didSet {
            saveSettings()
            if showsHome { engine.send(["t": "preview"]) }
        }
    }

    /// Bộ dịch được chọn; chưa tải xong thì app vẫn dùng bộ dịch của máy.
    @Published var translator = UserDefaults.standard.string(forKey: "translator") ?? "system" {
        didSet { saveSettings() }
    }

    let page: WKWebView
    let store = ModelStore()
    private let llama = LlamaTranslator()
    private let ear = SpeechListener()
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
        let source = ["demux.js", "listen.js", "page-sites.js", "page.js"].compactMap { try? String(contentsOf: CoreFiles.root.appendingPathComponent($0), encoding: .utf8) }.joined(separator: "\n")
        let hosts = Self.videoSites.union(Site.all.flatMap { $0.frames ?? [] }).map { "'\($0)'" }.joined(separator: ",")
        let guarded = "if ([\(hosts)].includes(location.hostname)) {\n\(source)\n}"
        controller.addUserScript(WKUserScript(source: guarded, injectionTime: .atDocumentStart, forMainFrameOnly: false))
        page.navigationDelegate = self
        page.uiDelegate = self
        page.allowsBackForwardNavigationGestures = true

        engine.toPage = { [weak self] in self?.page.evaluateJavaScript("window.__thuyetMinh?.(\($0)); null") }
        engine.onStatus = { [weak self] state, detail, _ in self?.show(state: state, detail: detail) }
        engine.onReady = { [weak self] in
            guard let self else { return }
            self.sendSettings()
            if self.wantsNarration { self.engine.send(["t": "enable"]) }
        }
        engine.onCrash = { [weak self] in
            self?.show(state: "off", detail: "")
            self?.page.reload()
        }
        engine.onTranslate = { [weak self] job, use in self?.translate(job, use) }
        engine.onHear = { [weak self] id, use, pcm in self?.hear(id, use, pcm) }
        store.onChange = { [weak self] in self?.sendSettings() }
        translations.onResult = { [weak self] in self?.engine.finish($0, $1) }

        observers = [
            page.observe(\.url) { [weak self] page, _ in Task { @MainActor in self?.address = page.url?.absoluteString ?? "" } },
            page.observe(\.canGoBack) { [weak self] page, _ in Task { @MainActor in self?.canGoBack = page.canGoBack } },
            page.observe(\.canGoForward) { [weak self] page, _ in Task { @MainActor in self?.canGoForward = page.canGoForward } },
            page.observe(\.estimatedProgress) { [weak self] page, _ in Task { @MainActor in self?.progress = page.estimatedProgress } },
        ]
    }

    /// Trang đang mở có thuyết minh được không.
    var canNarrate: Bool { Self.videoSites.contains(URL(string: address)?.host ?? "") }
    var isOff: Bool { state == "off" || state == "error" }
    var statusText: String {
        guard canNarrate else { return "Trang này chưa có thuyết minh" }
        return switch state {
        case "off": "Thuyết minh đang tắt"
        case "loading": "Đang lấy phụ đề…"
        case "listening": "Đang nghe trước một đoạn, chờ một chút…"
        case "preparing": "Đang dịch, chờ một chút…"
        case "downloading": "Đang tải bộ dịch, chỉ lần đầu…"
        case "playing": "Đang thuyết minh"
        case "ad": "Chờ hết quảng cáo…"
        case "waiting": "Chọn một video để nghe thuyết minh"
        default: detail
        }
    }

    /// Mở một trang từ màn hình chính, hoặc từ app khác.
    func start(_ url: URL) {
        page.load(URLRequest(url: url))
        resume()
        narrate(true)
    }

    /// Ô tìm ở màn hình chính: chữ thường thì tìm trên YouTube.
    func find(_ text: String) {
        let text = text.trimmingCharacters(in: .whitespacesAndNewlines)
        if !text.isEmpty, let url = Self.url(for: text, search: "https://m.youtube.com/results", key: "search_query") { start(url) }
    }

    func goHome() {
        pauseVideos()
        showsHome = true
        keepScreenOn()
    }

    func resume() {
        showsHome = false
        engine.send(["t": "quiet"])
        keepScreenOn()
    }

    func pauseVideos() {
        page.evaluateJavaScript("window.__thuyetMinh?.({ op: 'pause' }); null")
        page.pauseAllMediaPlayback()
    }

    func open(_ text: String) {
        let text = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty else { return }
        if let url = Self.url(for: text) { page.load(URLRequest(url: url)) }
    }

    static func url(for text: String, search: String = "https://www.google.com/search", key: String = "q") -> URL? {
        if text.hasPrefix("http://") || text.hasPrefix("https://") { return URL(string: text) }
        if !text.contains(" "), text.contains("."), let url = URL(string: "https://\(text)"), url.host != nil { return url }
        var result = URLComponents(string: search)!
        result.queryItems = [URLQueryItem(name: key, value: text)]
        return result.url
    }

    func narrate(_ on: Bool) {
        wantsNarration = on
        engine.send(["t": on ? "enable" : "disable"])
    }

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
        UserDefaults.standard.set(loudness, forKey: "loudness")
        UserDefaults.standard.set(translator, forKey: "translator")
        sendSettings()
    }

    private func sendSettings() {
        let model = store.models.first { $0.id == translator && store.isReady($0) }
        if model?.engine != "llama" { llama.close() } // trả lại hơn 1 GB bộ nhớ
        engine.send(["t": "settings", "voice": voice, "level": keepOriginal ? 0.15 : 0, "loudness": loudness, "translator": model?.json ?? NSNull(),
                     "ears": store.models.filter { $0.listens && store.isReady($0) }.map(\.json)])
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

    private func hear(_ id: Int, _ use: String, _ pcm: Data) {
        guard let model = store.models.first(where: { $0.id == use && store.isReady($0) }) else {
            return engine.send(["t": "heard", "id": id, "error": "Mô hình nghe đã bị xóa"])
        }
        Task {
            do {
                let heard = try await ear.listen(model: use, folder: ModelStore.root.appendingPathComponent(model.id), pcm: pcm)
                engine.send(heard.merging(["t": "heard", "id": id]) { $1 })
            } catch {
                engine.send(["t": "heard", "id": id, "error": error.localizedDescription])
            }
        }
    }

    private func show(state: String, detail: String) {
        self.state = state
        self.detail = detail
        keepScreenOn()
    }

    private func keepScreenOn() {
        UIApplication.shared.isIdleTimerDisabled = !showsHome && !isOff && state != "waiting"
    }
}

extension Browser: WKScriptMessageHandler {
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        let origin = message.frameInfo.securityOrigin
        guard message.frameInfo.isMainFrame, origin.protocol == "https", Self.videoSites.contains(origin.host),
              let text = message.body as? String,
              let object = try? JSONSerialization.jsonObject(with: Data(text.utf8)) as? [String: Any] else { return }
        engine.fromPage(object, origin: "https://\(origin.host)/")
    }
}

extension Browser: WKNavigationDelegate, WKUIDelegate {
    /// Với .allow, iOS mở app YouTube, Facebook… khi bấm vào liên kết của chúng (universal link) thay vì mở trang ở đây.
    /// Giá trị này là _WKNavigationActionPolicyAllowWithoutTryingAppLink của WebKit, Firefox cho iOS cũng dùng.
    private static let stayInApp = WKNavigationActionPolicy(rawValue: WKNavigationActionPolicy.allow.rawValue + 2) ?? .allow

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, preferences: WKWebpagePreferences,
                 decisionHandler: @escaping @MainActor (WKNavigationActionPolicy, WKWebpagePreferences) -> Void) {
        preferences.preferredContentMode = desktop ? .desktop : .mobile
        let scheme = action.request.url?.scheme ?? ""
        if ["http", "https", "about", "blob", "data"].contains(scheme) {
            decisionHandler(Self.stayInApp, preferences)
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
