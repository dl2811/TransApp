import SwiftUI
import Translation
import WebKit

struct WebView: UIViewRepresentable {
    let view: WKWebView
    func makeUIView(context: Context) -> WKWebView { view }
    func updateUIView(_ view: WKWebView, context: Context) {}
}

/// Tách riêng để khi bộ dịch đổi phiên thì chỉ phần này vẽ lại.
private struct TranslationHost: View {
    @ObservedObject var queue: TranslationQueue
    var body: some View {
        Color.clear.frame(width: 1, height: 1).translationTask(queue.configuration) { session in await queue.run(session) }
    }
}

struct BrowserView: View {
    @ObservedObject var browser: Browser
    @Environment(\.scenePhase) private var phase
    @FocusState private var typing: Bool
    @State private var draft = ""
    @State private var showsSettings = false

    private let bar = Color(red: 0x14 / 255, green: 0x1F / 255, blue: 0x40 / 255)
    private let accent = Color(red: 0xFF / 255, green: 0x94 / 255, blue: 0x78 / 255)

    var body: some View {
        VStack(spacing: 0) {
            addressBar
            ProgressView(value: browser.progress).tint(accent).opacity(browser.progress < 1 ? 1 : 0)
            WebView(view: browser.page)
                .overlay(alignment: .bottom) { if browser.showsButton { narrateButton } }
            toolbar
        }
        // Bộ thuyết minh phải có trên màn hình thì mới không bị iOS làm chậm.
        .background(alignment: .topLeading) {
            ZStack {
                WebView(view: browser.engine.view).frame(width: 1, height: 1)
                TranslationHost(queue: browser.translations)
            }
        }
        .background(bar.ignoresSafeArea())
        .preferredColorScheme(.dark)
        .sheet(isPresented: $showsSettings) { settings }
        .onChange(of: browser.address, initial: true) { if !typing { draft = browser.address } }
        .onChange(of: phase) {
            // Bản thử chưa đọc trong nền: dừng cả hình lẫn tiếng.
            if phase == .background { browser.page.evaluateJavaScript("document.querySelectorAll('video').forEach((v) => v.pause()); null") }
        }
        .onOpenURL { browser.open($0.absoluteString) }
    }

    private var addressBar: some View {
        TextField("Tìm kiếm hoặc nhập địa chỉ", text: $draft)
            .focused($typing)
            .keyboardType(.webSearch)
            .textInputAutocapitalization(.never)
            .autocorrectionDisabled()
            .submitLabel(.go)
            .onSubmit { browser.open(draft) }
            .padding(.horizontal, 16)
            .frame(height: 40)
            .background(Color.white.opacity(0.12), in: Capsule())
            .padding(8)
    }

    private var narrateButton: some View {
        Button(action: browser.toggleNarration) {
            Text(browser.buttonText)
                .font(.subheadline.bold())
                .multilineTextAlignment(.center)
                .foregroundStyle(bar)
                .padding(.horizontal, 20)
                .padding(.vertical, 12)
                .background(accent, in: Capsule())
        }
        .padding(12)
    }

    private var toolbar: some View {
        HStack {
            button("chevron.left", "Quay lại") { browser.page.goBack() }.disabled(!browser.canGoBack)
            button("chevron.right", "Đi tới") { browser.page.goForward() }.disabled(!browser.canGoForward)
            button("house", "Trang chủ", action: browser.goHome)
            button("arrow.clockwise", "Tải lại") { browser.page.reload() }
            button("desktopcomputer", "Đổi giữa trang di động và trang máy tính", action: browser.toggleDesktop)
                .foregroundStyle(browser.desktop ? accent : .white)
            button("slider.horizontal.3", "Cài đặt giọng đọc") { showsSettings = true }
        }
        .foregroundStyle(.white)
    }

    private func button(_ icon: String, _ label: String, action: @escaping () -> Void) -> some View {
        Button(action: action) { Image(systemName: icon).frame(maxWidth: .infinity, minHeight: 48) }.accessibilityLabel(label)
    }

    private var settings: some View {
        NavigationStack {
            Form {
                TranslatorSection(browser: browser, store: browser.store)
                Picker("Giọng đọc", selection: $browser.voice) {
                    ForEach(Voice.all) { Text($0.name).tag($0.id) }
                }
                .pickerStyle(.inline)
                Section {
                    Toggle("Giữ tiếng gốc nho nhỏ", isOn: $browser.keepOriginal)
                } footer: {
                    Text("Trên iPhone, nếu video không cho giảm âm lượng thì tiếng gốc sẽ tắt hẳn.")
                }
            }
            .navigationTitle("Cài đặt")
            .toolbar { Button("Xong") { showsSettings = false } }
        }
        .presentationDetents([.medium, .large])
    }
}
