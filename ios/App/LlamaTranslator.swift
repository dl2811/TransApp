import Foundation

/// Dịch bằng mô hình GGUF qua llama.cpp (core/native). Mô hình nằm trong bộ nhớ cho tới khi đổi bộ dịch hoặc đóng app.
final class LlamaTranslator: @unchecked Sendable {
    private struct Failure: LocalizedError {
        let errorDescription: String?
        init(_ text: String) { errorDescription = text }
    }

    private let queue = DispatchQueue(label: "vn.thuyetminh.llama", qos: .userInitiated)
    private let lock = NSLock() // giữ `model` và `round`, để không hủy một mô hình vừa được giải phóng
    private var model: OpaquePointer?
    private var round = 0 // tăng khi đóng: những việc cũ còn xếp hàng tự bỏ
    private var opened: String? // chỉ dùng trong queue

    func translate(_ texts: [String], path: String, prompt: String) async throws -> [String] {
        let mine = lock.withLock { round }
        return try await withCheckedThrowingContinuation { continuation in
            queue.async {
                continuation.resume(with: Result {
                    if self.opened != path { try self.open(path) }
                    return try texts.map { text in
                        let model = self.lock.withLock { self.round == mine ? self.model : nil }
                        guard let model else { throw Failure("Đã đổi bộ dịch") }
                        guard let answer = tm_complete(model, prompt.replacingOccurrences(of: "{text}", with: text), 300) else {
                            throw Failure("Mô hình không dịch được câu này")
                        }
                        defer { tm_free_text(answer) }
                        return String(cString: answer).split(whereSeparator: \.isNewline).joined(separator: " ").trimmingCharacters(in: .whitespaces)
                    }
                })
            }
        }
    }

    private func open(_ path: String) throws {
        free()
        #if targetEnvironment(simulator)
        let layers: Int32 = 0
        #else
        let layers: Int32 = 99 // cả mô hình chạy trên GPU
        #endif
        guard let next = tm_open(path, 4, layers) else { throw Failure("Không mở được mô hình, có thể máy thiếu bộ nhớ") }
        lock.withLock { model = next }
        opened = path
    }

    private func free() {
        opened = nil
        lock.withLock {
            if let model { tm_close(model) }
            model = nil
        }
    }

    /// Trả lại bộ nhớ. Câu đang dịch dở bị bỏ.
    func close() {
        lock.withLock {
            round += 1
            if let model { tm_cancel(model) }
        }
        queue.async { self.free() }
    }
}
