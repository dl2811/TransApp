import SwiftUI

/// Phần chọn, tải và xóa bộ dịch trong màn hình cài đặt.
struct TranslatorSection: View {
    @ObservedObject var browser: Browser
    @ObservedObject var store: ModelStore

    var body: some View {
        Section("Bộ dịch") {
            row("system", "Mặc định của máy", "Bộ dịch của Apple. iOS hỏi tải ngôn ngữ khi dùng lần đầu.", ready: true)
            ForEach(store.models.filter { !$0.listens }) { model in
                VStack(alignment: .leading, spacing: 8) {
                    row(model.id, model.name, model.about, ready: store.states[model.id] == .ready)
                    ModelStatus(store: store, model: model, onStart: { browser.translator = model.id }, onRemove: {
                        if browser.translator == model.id { browser.translator = "system" }
                    })
                }
            }
        }
    }

    private func row(_ id: String, _ name: String, _ about: String, ready: Bool) -> some View {
        Button { browser.translator = id } label: {
            HStack {
                VStack(alignment: .leading, spacing: 2) {
                    Text(name).foregroundStyle(Color.primary)
                    Text(about).font(.footnote).foregroundStyle(Color.secondary)
                }
                Spacer()
                if browser.translator == id { Image(systemName: "checkmark").accessibilityLabel("Đang chọn") }
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .disabled(!ready)
    }
}

/// Phần tải mô hình nghe, cho video không có phụ đề.
struct ListenerSection: View {
    @ObservedObject var store: ModelStore

    var body: some View {
        Section {
            ForEach(store.models.filter(\.listens)) { model in
                VStack(alignment: .leading, spacing: 8) {
                    Text("Nghe tiếng \(model.name)")
                    Text(model.about).font(.footnote).foregroundStyle(Color.secondary)
                    ModelStatus(store: store, model: model)
                }
            }
        } header: {
            Text("Video không có phụ đề")
        } footer: {
            Text("App nghe tiếng trong video rồi dịch, ngay trên máy. Tải mô hình cho thứ tiếng bạn hay xem; tải cả hai thì app tự chọn.")
        }
    }
}

/// Tình trạng tải, và nút tải, hủy hay xóa của một mô hình.
struct ModelStatus: View {
    @ObservedObject var store: ModelStore
    let model: TranslationModel
    var onStart: () -> Void = {}
    var onRemove: () -> Void = {}
    @State private var asking = false

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            if !model.hasEnoughMemory {
                Text("Máy này ít bộ nhớ, mô hình có thể rất chậm hoặc làm app tự đóng.").font(.footnote).foregroundStyle(.orange)
            }
            status()
        }
        .alert("Tải \(model.listens ? "mô hình nghe tiếng \(model.name)" : model.name)?", isPresented: $asking) {
            Button("Tải") { start() }
            Button("Để sau", role: .cancel) {}
        } message: {
            Text("Mô hình nặng \(size). Nên dùng Wi-Fi để khỏi tốn dung lượng mạng di động.")
        }
    }

    @ViewBuilder
    private func status() -> some View {
        switch store.states[model.id] ?? .missing {
        case .ready:
            Button("Xóa khỏi máy", role: .destructive) { remove() }.buttonStyle(.borderless)
        case .checking:
            Text("Đang kiểm tra tệp…").font(.footnote)
        case .downloading(let percent):
            ProgressView(value: Double(percent), total: 100) { Text("Đang tải \(percent)%. Tải xong app sẽ tự dùng.").font(.footnote) }
            Button("Hủy tải", role: .destructive) { remove() }.buttonStyle(.borderless)
        case .failed(let reason):
            Text("\(reason). Hãy thử lại.").font(.footnote).foregroundStyle(.orange)
            downloadButton()
        case .missing:
            downloadButton()
        }
    }

    private func downloadButton() -> some View {
        Button("Tải về (\(size))") {
            if model.size > 200_000_000 { asking = true } else { start() }
        }
        .buttonStyle(.borderless)
    }

    private func start() {
        store.download(model)
        onStart()
    }

    private func remove() {
        store.delete(model)
        onRemove()
    }

    private var size: String { ByteCountFormatter.string(fromByteCount: model.size, countStyle: .file) }
}
