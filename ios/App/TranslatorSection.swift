import SwiftUI

/// Phần chọn, tải và xóa bộ dịch trong màn hình cài đặt.
struct TranslatorSection: View {
    @ObservedObject var browser: Browser
    @ObservedObject var store: ModelStore
    @State private var asking: TranslationModel?

    var body: some View {
        Section("Bộ dịch") {
            row("system", "Mặc định của máy", "Bộ dịch của Apple. iOS hỏi tải ngôn ngữ khi dùng lần đầu.", ready: true)
            ForEach(store.models) { model in
                VStack(alignment: .leading, spacing: 8) {
                    row(model.id, model.name, model.about, ready: store.states[model.id] == .ready)
                    if !model.hasEnoughMemory {
                        Text("Máy này ít bộ nhớ, mô hình có thể rất chậm hoặc làm app tự đóng.").font(.footnote).foregroundStyle(.orange)
                    }
                    status(model)
                }
            }
        }
        .alert("Tải \(asking?.name ?? "")?", isPresented: Binding(get: { asking != nil }, set: { if !$0 { asking = nil } }), presenting: asking) { model in
            Button("Tải") { start(model) }
            Button("Để sau", role: .cancel) {}
        } message: { model in
            Text("Mô hình nặng \(size(model)). Nên dùng Wi-Fi để khỏi tốn dung lượng mạng di động.")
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

    @ViewBuilder
    private func status(_ model: TranslationModel) -> some View {
        switch store.states[model.id] ?? .missing {
        case .ready:
            Button("Xóa khỏi máy", role: .destructive) { remove(model) }.buttonStyle(.borderless)
        case .checking:
            Text("Đang kiểm tra tệp…").font(.footnote)
        case .downloading(let percent):
            ProgressView(value: Double(percent), total: 100) { Text("Đang tải \(percent)%. Tải xong app sẽ tự dùng.").font(.footnote) }
            Button("Hủy tải", role: .destructive) { remove(model) }.buttonStyle(.borderless)
        case .failed(let reason):
            Text("\(reason). Hãy thử lại.").font(.footnote).foregroundStyle(.orange)
            downloadButton(model)
        case .missing:
            downloadButton(model)
        }
    }

    private func downloadButton(_ model: TranslationModel) -> some View {
        Button("Tải về (\(size(model)))") {
            if model.size > 200_000_000 { asking = model } else { start(model) }
        }
        .buttonStyle(.borderless)
    }

    private func start(_ model: TranslationModel) {
        store.download(model)
        browser.translator = model.id
    }

    private func remove(_ model: TranslationModel) {
        store.delete(model)
        if browser.translator == model.id { browser.translator = "system" }
    }

    private func size(_ model: TranslationModel) -> String { ByteCountFormatter.string(fromByteCount: model.size, countStyle: .file) }
}
