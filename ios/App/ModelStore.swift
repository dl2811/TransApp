import CryptoKit
import Foundation

/// Một mục của core/web/models.json.
struct TranslationModel: Identifiable {
    struct Part {
        let name: String
        let url: URL
        let size: Int64
        let sha256: String
    }

    let json: [String: Any]
    let id, name, about, engine, prompt: String
    let listens: Bool // nghe tiếng nói; còn lại là bộ dịch
    let minMemoryGB: Int
    let parts: [Part]
    var size: Int64 { parts.reduce(0) { $0 + $1.size } }

    init?(_ json: [String: Any]) {
        guard let id = json["id"] as? String, let name = json["name"] as? String, let about = json["about"] as? String,
              let engine = json["engine"] as? String, let files = json["files"] as? [[String: Any]] else { return nil }
        self.json = json
        self.id = id
        self.name = name
        self.about = about
        self.engine = engine
        listens = json["task"] as? String == "listen"
        prompt = json["prompt"] as? String ?? ""
        minMemoryGB = json["minMemoryGB"] as? Int ?? 0
        parts = files.compactMap { file in
            guard let name = file["name"] as? String, let url = (file["url"] as? String).flatMap(URL.init), let size = file["size"] as? Int64,
                  let sha256 = file["sha256"] as? String else { return nil }
            return Part(name: name, url: url, size: size, sha256: sha256)
        }
    }

    var hasEnoughMemory: Bool { ProcessInfo.processInfo.physicalMemory >= UInt64(minMemoryGB) * 900_000_000 }
}

/// Tải, kiểm tra và xóa các mô hình dịch. iOS lo việc tải, nên chuyển sang app khác vẫn tải tiếp.
@MainActor
final class ModelStore: NSObject, ObservableObject {
    enum State: Equatable {
        case missing, checking, ready
        case downloading(Int)
        case failed(String)
    }

    nonisolated static let root = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("models", isDirectory: true)

    let models: [TranslationModel]
    @Published private(set) var states: [String: State] = [:]
    /// Khi một mô hình vừa dùng được, hoặc vừa bị xóa.
    var onChange: () -> Void = {}
    private var tasks: [String: [URLSessionTask]] = [:]
    private var received: [String: Int64] = [:] // "mô hình/tệp" -> số byte
    private lazy var session = URLSession(configuration: .background(withIdentifier: "vn.thuyetminh.models"), delegate: self, delegateQueue: .main)

    override init() {
        let data = (try? Data(contentsOf: CoreFiles.root.appendingPathComponent("models.json"))) ?? Data()
        models = ((try? JSONSerialization.jsonObject(with: data)) as? [[String: Any]] ?? []).compactMap(TranslationModel.init)
        super.init()
        for model in models { states[model.id] = isReady(model) ? .ready : .missing }
        Task { // những lượt tải còn dở từ lần mở trước
            for task in await session.allTasks {
                guard let (model, _) = find(task), states[model.id] != .ready, tasks[model.id]?.contains(task) != true else { continue }
                tasks[model.id, default: []].append(task)
                states[model.id] = .downloading(0)
            }
        }
    }

    func file(_ model: TranslationModel, _ part: String) -> URL { Self.root.appendingPathComponent(model.id).appendingPathComponent(part) }

    func isReady(_ model: TranslationModel) -> Bool {
        model.parts.allSatisfy { Self.size(of: file(model, $0.name)) == $0.size }
    }

    func download(_ model: TranslationModel) {
        clear(model)
        var folder = Self.root.appendingPathComponent(model.id)
        do {
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            var values = URLResourceValues()
            values.isExcludedFromBackup = true
            try folder.setResourceValues(values)
            let free = try folder.resourceValues(forKeys: [.volumeAvailableCapacityForImportantUsageKey]).volumeAvailableCapacityForImportantUsage ?? .max
            guard free > model.size + 300_000_000 else {
                states[model.id] = .failed("Máy không đủ chỗ trống")
                return
            }
        } catch {
            states[model.id] = .failed(error.localizedDescription)
            return
        }
        states[model.id] = .downloading(0)
        for part in model.parts {
            let task = session.downloadTask(with: part.url)
            task.taskDescription = "\(model.id)/\(part.name)"
            tasks[model.id, default: []].append(task)
            task.resume()
        }
    }

    func delete(_ model: TranslationModel) {
        clear(model)
        states[model.id] = .missing
        onChange()
    }

    private func clear(_ model: TranslationModel) {
        tasks.removeValue(forKey: model.id)?.forEach { $0.cancel() }
        for part in model.parts { received["\(model.id)/\(part.name)"] = nil }
        try? FileManager.default.removeItem(at: Self.root.appendingPathComponent(model.id))
    }

    private func find(_ task: URLSessionTask) -> (TranslationModel, TranslationModel.Part)? {
        guard let names = task.taskDescription?.split(separator: "/").map(String.init), names.count == 2,
              let model = models.first(where: { $0.id == names[0] }), let part = model.parts.first(where: { $0.name == names[1] }) else { return nil }
        return (model, part)
    }

    private func fail(_ model: TranslationModel, _ reason: String) {
        clear(model)
        states[model.id] = .failed(reason)
    }

    private func check(_ model: TranslationModel) {
        states[model.id] = .checking
        let work = model.parts.map { (file(model, $0.name + ".part"), file(model, $0.name), $0.size, $0.sha256) }
        Task {
            let good = await Task.detached(priority: .userInitiated) {
                work.allSatisfy { from, to, size, sha256 in
                    Self.size(of: from) == size && Self.sha256(of: from) == sha256 && (try? FileManager.default.moveItem(at: from, to: to)) != nil
                }
            }.value
            guard states[model.id] == .checking else { return }
            if good {
                states[model.id] = .ready
                onChange()
            } else {
                fail(model, "Tệp tải về bị hỏng")
            }
        }
    }

    nonisolated private static func size(of file: URL) -> Int64? {
        (try? FileManager.default.attributesOfItem(atPath: file.path))?[.size] as? Int64
    }

    nonisolated private static func sha256(of file: URL) -> String? {
        guard let input = try? FileHandle(forReadingFrom: file) else { return nil }
        defer { try? input.close() }
        var hash = SHA256()
        while let more = autoreleasepool(invoking: { () -> Bool? in
            guard let data = try? input.read(upToCount: 1 << 20), !data.isEmpty else { return nil }
            hash.update(data: data)
            return true
        }), more {}
        return hash.finalize().map { String(format: "%02x", $0) }.joined()
    }
}

// delegateQueue là .main, nên các hàm này luôn chạy trên luồng chính.
extension ModelStore: URLSessionDownloadDelegate {
    nonisolated func urlSession(_ session: URLSession, downloadTask task: URLSessionDownloadTask, didWriteData _: Int64, totalBytesWritten: Int64,
                                totalBytesExpectedToWrite _: Int64) {
        MainActor.assumeIsolated {
            guard let (model, part) = find(task), case .downloading(let old) = states[model.id] else { return }
            received["\(model.id)/\(part.name)"] = totalBytesWritten
            let sum = model.parts.reduce(Int64(0)) { $0 + (received["\(model.id)/\($1.name)"] ?? 0) }
            let percent = min(100, Int(sum * 100 / model.size))
            if percent != old { states[model.id] = .downloading(percent) }
        }
    }

    nonisolated func urlSession(_ session: URLSession, downloadTask task: URLSessionDownloadTask, didFinishDownloadingTo location: URL) {
        MainActor.assumeIsolated { // phải chuyển tệp đi trước khi hàm này kết thúc
            guard let (model, part) = find(task), case .downloading = states[model.id] else { return }
            if let status = (task.response as? HTTPURLResponse)?.statusCode, status != 200 { return fail(model, "Tải không được (mã \(status))") }
            let target = file(model, part.name + ".part")
            try? FileManager.default.removeItem(at: target)
            do {
                try FileManager.default.moveItem(at: location, to: target)
            } catch {
                return fail(model, error.localizedDescription)
            }
            if model.parts.allSatisfy({ Self.size(of: file(model, $0.name + ".part")) == $0.size }) { check(model) }
        }
    }

    nonisolated func urlSession(_ session: URLSession, task: URLSessionTask, didCompleteWithError error: Error?) {
        MainActor.assumeIsolated {
            guard let error, (error as? URLError)?.code != .cancelled, let (model, _) = find(task) else { return }
            fail(model, "Tải không được: \(error.localizedDescription)")
        }
    }
}
