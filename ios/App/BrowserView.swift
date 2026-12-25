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

extension Color {
    static let bar = Color(red: 0x14 / 255, green: 0x1F / 255, blue: 0x40 / 255)
    static let card = Color(red: 0x26 / 255, green: 0x34 / 255, blue: 0x5C / 255)
    static let coral = Color(red: 0xFF / 255, green: 0x94 / 255, blue: 0x78 / 255)
    static let muted = Color(red: 0xB4 / 255, green: 0xBD / 255, blue: 0xD8 / 255)

    init(hex: String) {
        let value = Int(hex.dropFirst(), radix: 16) ?? 0
        self.init(red: Double(value >> 16 & 255) / 255, green: Double(value >> 8 & 255) / 255, blue: Double(value & 255) / 255)
    }
}

/// Màn hình chính, và trang đang xem nằm bên dưới.
struct RootView: View {
    @ObservedObject var browser: Browser
    @Environment(\.scenePhase) private var phase
    @State private var setup: Setup?

    var body: some View {
        ZStack {
            BrowserView(browser: browser, setup: $setup)
                .opacity(browser.showsHome ? 0 : 1)
                .accessibilityHidden(browser.showsHome)
            if browser.showsHome { HomeView(browser: browser, store: browser.store, setup: $setup) }
        }
        // Bộ thuyết minh phải có trên màn hình thì mới không bị iOS làm chậm.
        .background(alignment: .topLeading) {
            ZStack {
                WebView(view: browser.engine.view).frame(width: 1, height: 1)
                TranslationHost(queue: browser.translations)
            }
        }
        .background(Color.bar.ignoresSafeArea())
        .preferredColorScheme(.dark)
        .tint(.coral)
        .sheet(item: $setup) { SetupView(browser: browser, part: $0) }
        .onChange(of: phase) {
            // Bản thử chưa đọc trong nền: dừng cả hình lẫn tiếng.
            if phase == .background { browser.pauseVideos() }
        }
        .onOpenURL { browser.start($0) }
    }
}

struct BrowserView: View {
    @ObservedObject var browser: Browser
    @Binding var setup: Setup?
    @FocusState private var typing: Bool
    @State private var draft = ""

    var body: some View {
        VStack(spacing: 0) {
            HStack(spacing: 0) {
                Button(action: browser.goHome) { Image(systemName: "house").frame(width: 52, height: 48) }
                    .foregroundStyle(.white)
                    .accessibilityLabel("Về màn hình chính")
                addressBar
            }
            ProgressView(value: browser.progress).opacity(browser.progress < 1 ? 1 : 0)
            WebView(view: browser.page)
            narration
            toolbar
        }
        .onChange(of: browser.address, initial: true) { if !typing { draft = browser.address } }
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
            .background(Color.card, in: Capsule())
            .padding(.vertical, 8)
            .padding(.trailing, 8)
    }

    private var narration: some View {
        HStack(spacing: 12) {
            Text(browser.statusText).font(.subheadline).foregroundStyle(.white).frame(maxWidth: .infinity, alignment: .leading)
            if browser.canNarrate {
                Button { browser.narrate(browser.isOff) } label: {
                    Text(browser.state == "off" ? "Bật" : browser.state == "error" ? "Thử lại" : "Tắt")
                        .font(.subheadline.bold())
                        .foregroundStyle(Color.bar)
                        .padding(.horizontal, 20)
                        .frame(minHeight: 40)
                        .background(Color.coral, in: Capsule())
                }
            }
        }
        .padding(.leading, 16)
        .padding(.trailing, 8)
        .padding(.vertical, 8)
        .frame(minHeight: 56)
        .background(Color.card)
    }

    private var toolbar: some View {
        HStack {
            button("chevron.left", "Quay lại") { if browser.canGoBack { browser.page.goBack() } else { browser.goHome() } }
            button("chevron.right", "Đi tới") { browser.page.goForward() }.disabled(!browser.canGoForward)
            button("arrow.clockwise", "Tải lại") { browser.page.reload() }
            button("desktopcomputer", "Đổi giữa trang di động và trang máy tính", action: browser.toggleDesktop)
                .foregroundStyle(browser.desktop ? Color.coral : .white)
            button("slider.horizontal.3", "Cài đặt thuyết minh") { setup = .all }
        }
        .foregroundStyle(.white)
    }

    private func button(_ icon: String, _ label: String, action: @escaping () -> Void) -> some View {
        Button(action: action) { Image(systemName: icon).frame(maxWidth: .infinity, minHeight: 48) }.accessibilityLabel(label)
    }
}
