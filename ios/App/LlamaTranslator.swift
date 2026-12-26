import UIKit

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

    private var slow = false // GPU hỏng hai lần liền thì chuyển hẳn sang CPU, tới khi đóng; chỉ dùng trong queue

    func translate(_ texts: [String], path: String, prompt: String) async throws -> [String] {
        let mine = lock.withLock { round }
        var result: [String] = []
        for text in texts {
            result.append(try await translate(prompt.replacingOccurrences(of: "{text}", with: text), path: path, round: mine))
        }
        return result
    }

    /// iOS cấm dùng GPU khi app ở nền, và một lần lỗi là mô hình hỏng luôn. Vì vậy đợi app hiện lại, mở lại mô hình rồi thử lại.
    private func translate(_ prompt: String, path: String, round mine: Int) async throws -> String {
        var reason = ""
        for attempt in 0..<3 {
            await Self.untilVisible()
            let answer: Result<String, Failure> = try await withCheckedThrowingContinuation { continuation in
                queue.async {
                    continuation.resume(with: Result { try self.complete(prompt, path: path, round: mine, lastChance: attempt == 2) })
                }
            }
            switch answer {
            case .success(let text): return text
            case .failure(let failure): reason = failure.errorDescription ?? ""
            }
        }
        throw Failure("Mô hình không dịch được câu này" + (reason.isEmpty ? "" : " (\(reason))"))
    }

    @MainActor
    private static func untilVisible() async {
        while UIApplication.shared.applicationState == .background { try? await Task.sleep(for: .milliseconds(300)) }
    }

    /// Chạy trong queue. Trả về .failure khi đáng thử lại.
    private func complete(_ prompt: String, path: String, round mine: Int, lastChance: Bool) throws -> Result<String, Failure> {
        guard lock.withLock({ round == mine }) else { throw Failure("Đã đổi bộ dịch") }
        if lastChance { slow = true }
        if opened != path { try open(path) }
        guard let model = lock.withLock({ round == mine ? self.model : nil }) else { throw Failure("Đã đổi bộ dịch") }
        guard let answer = tm_complete(model, prompt, 300) else {
            guard lock.withLock({ round == mine }) else { throw Failure("Đã đổi bộ dịch") }
            let error = tm_last_error()
            defer { tm_free_text(error) }
            free()
            return .failure(Failure(error.map { String(cString: $0) } ?? ""))
        }
        defer { tm_free_text(answer) }
        return .success(String(cString: answer).split(whereSeparator: \.isNewline).joined(separator: " ").trimmingCharacters(in: .whitespaces))
    }

    private func open(_ path: String) throws {
        free()
        #if targetEnvironment(simulator)
        let layers: Int32 = 0
        #else
        let layers: Int32 = slow ? 0 : 99 // cả mô hình chạy trên GPU
        #endif
        var next = tm_open(path, 4, layers)
        if next == nil, layers > 0 { // GPU không đủ chỗ
            slow = true
            next = tm_open(path, 4, 0)
        }
        guard let next else { throw Failure("Không mở được mô hình, có thể máy thiếu bộ nhớ") }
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
        queue.async {
            self.free()
            self.slow = false
        }
    }
}
