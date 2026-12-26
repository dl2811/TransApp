import SwiftUI

/// Màn hình chính: chọn trang để xem, và thấy ngay đang dùng bộ dịch, giọng đọc nào.
struct HomeView: View {
    @ObservedObject var browser: Browser
    @ObservedObject var store: ModelStore
    @Binding var setup: Setup?
    @State private var query = ""

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 10) {
                HStack(alignment: .firstTextBaseline) {
                    Text("Thuyết Minh").font(.largeTitle.bold()).foregroundStyle(.white).accessibilityAddTraits(.isHeader)
                    Spacer()
                    Text("Phiên bản \(Self.version)").font(.footnote).foregroundStyle(Color.muted)
                }
                Text("Xem video nước ngoài, nghe tiếng Việt.").foregroundStyle(Color.muted).padding(.bottom, 10)

                ForEach(Site.all.filter { $0.narrated == true }) { tile($0) }
                TextField("", text: $query, prompt: Text("Tìm trên YouTube hoặc dán liên kết").foregroundStyle(Color.muted))
                    .keyboardType(.webSearch)
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled()
                    .submitLabel(.go)
                    .onSubmit { browser.find(query) }
                    .padding(.horizontal, 16)
                    .frame(minHeight: 48)
                    .background(Color.card, in: shape)
                if !browser.address.isEmpty {
                    row("Trang đang xem dở", browser.page.title.flatMap { $0.isEmpty ? nil : $0 } ?? browser.address, "Xem tiếp", lines: 1, action: browser.resume)
                        .background(Color.card, in: shape)
                }

                heading("Cài đặt thuyết minh")
                VStack(spacing: 0) {
                    row("Bộ dịch", translatorNote, "Đổi") { setup = .translator }
                    row("Video không có phụ đề", listenerNote, "Đổi") { setup = .listener }
                    row("Giọng đọc", Voice.all.first { $0.id == browser.voice }?.name ?? "", "Đổi") { setup = .voice }
                    Toggle("Giữ tiếng gốc nho nhỏ", isOn: $browser.keepOriginal)
                        .foregroundStyle(.white)
                        .padding(.horizontal, 16)
                        .frame(minHeight: 64)
                }
                .background(Color.card, in: shape)

                heading("Trang khác")
                Text("Mở để xem bình thường, chưa có thuyết minh.").font(.subheadline).foregroundStyle(Color.muted)
                Grid(horizontalSpacing: 10, verticalSpacing: 10) {
                    let others = Site.all.filter { $0.narrated != true }
                    ForEach(Array(stride(from: 0, to: others.count, by: 2)), id: \.self) { i in
                        GridRow {
                            tile(others[i])
                            if i + 1 < others.count { tile(others[i + 1]) } else { Color.clear.frame(height: 1) }
                        }
                    }
                }
            }
            .padding(.horizontal, 16)
            .padding(.vertical, 20)
        }
        .scrollDismissesKeyboard(.immediately)
        .background(Color.bar.ignoresSafeArea())
    }

    private static let version = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "?"
    private let shape = RoundedRectangle(cornerRadius: 16)

    private var translatorNote: String {
        guard let model = store.models.first(where: { $0.id == browser.translator }) else {
            return "Mặc định của máy. Bấm Đổi để tải bộ dịch hay hơn."
        }
        return switch store.states[model.id] ?? .missing {
        case .ready: model.name
        case .downloading(let percent): "\(model.name): đang tải \(percent)%. Tạm dùng bộ dịch của máy."
        case .checking: "\(model.name): đang kiểm tra tệp"
        default: "\(model.name) chưa tải được. Tạm dùng bộ dịch của máy."
        }
    }

    private var listenerNote: String {
        let ears = store.models.filter(\.listens)
        for model in ears {
            if case .downloading(let percent) = store.states[model.id] { return "Đang tải mô hình nghe tiếng \(model.name): \(percent)%" }
        }
        let ready = ears.filter { store.states[$0.id] == .ready }
        return ready.isEmpty ? "Chưa nghe được. Bấm Đổi để tải mô hình nghe." : "Nghe được tiếng " + ready.map(\.name).joined(separator: ", ")
    }

    private func heading(_ text: String) -> some View {
        Text(text).font(.title3.bold()).foregroundStyle(.white).padding(.top, 18).accessibilityAddTraits(.isHeader)
    }

    private func tile(_ site: Site) -> some View {
        Button { browser.start(site.url) } label: {
            HStack(spacing: 12) {
                Text(site.name.prefix(1)).font(.headline).foregroundStyle(.white).frame(width: 36, height: 36)
                    .background(Color(hex: site.color), in: Circle()).accessibilityHidden(true)
                VStack(alignment: .leading, spacing: 2) {
                    Text(site.name).font(.body.bold()).foregroundStyle(.white)
                    Text(site.about).font(.subheadline).foregroundStyle(Color.muted)
                }
                .multilineTextAlignment(.leading)
                Spacer(minLength: 0)
                if site.narrated == true {
                    Text("Mở").font(.subheadline.bold()).foregroundStyle(Color.bar).padding(.horizontal, 16).padding(.vertical, 8).background(Color.coral, in: Capsule())
                }
            }
            .padding(12)
            .frame(maxWidth: .infinity, minHeight: 68, maxHeight: .infinity)
            .background(Color.card, in: shape)
        }
        .buttonStyle(.plain)
    }

    private func row(_ title: String, _ note: String, _ label: String, lines: Int? = nil, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            HStack(spacing: 12) {
                VStack(alignment: .leading, spacing: 2) {
                    Text(title).foregroundStyle(.white)
                    Text(note).font(.subheadline).foregroundStyle(Color.muted).lineLimit(lines)
                }
                .multilineTextAlignment(.leading)
                Spacer(minLength: 0)
                Text(label).font(.subheadline.bold()).foregroundStyle(Color.coral)
            }
            .padding(.horizontal, 16)
            .padding(.vertical, 10)
            .frame(minHeight: 64)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
    }
}

enum Setup: String, Identifiable {
    case translator, listener, voice, all
    var id: String { rawValue }
    var title: String {
        switch self {
        case .translator: "Chọn bộ dịch"
        case .listener: "Video không có phụ đề"
        case .voice: "Chọn giọng đọc"
        case .all: "Cài đặt thuyết minh"
        }
    }
}

struct SetupView: View {
    @ObservedObject var browser: Browser
    let part: Setup
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            Form {
                if part == .translator || part == .all { TranslatorSection(browser: browser, store: browser.store) }
                if part == .listener || part == .all { ListenerSection(store: browser.store) }
                if part == .voice || part == .all {
                    Section {
                        Picker("Giọng đọc", selection: $browser.voice) {
                            ForEach(Voice.all) { Text($0.name).tag($0.id) }
                        }
                        .pickerStyle(.inline)
                    } footer: {
                        if part == .voice { Text("Bấm vào một giọng để nghe thử.") }
                    }
                }
                if part != .translator {
                    Section {
                        Picker("Độ to giọng đọc", selection: $browser.loudness) {
                            Text("Vừa").tag(1.0)
                            Text("To").tag(1.8)
                            Text("Rất to").tag(3.0)
                        }
                        .pickerStyle(.segmented)
                    } header: {
                        Text("Độ to giọng đọc")
                    } footer: {
                        Text("Nếu tiếng gốc vẫn lớn: chọn Rất to rồi giảm âm lượng iPhone bằng nút bên hông.")
                    }
                }
                if part == .all {
                    Section {
                        Toggle("Giữ tiếng gốc nho nhỏ", isOn: $browser.keepOriginal)
                    } footer: {
                        Text("Tắt mục này thì tiếng gốc im hẳn.")
                    }
                }
            }
            .navigationTitle(part.title)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { Button("Xong") { dismiss() } }
        }
        .presentationDetents([.medium, .large])
    }
}
