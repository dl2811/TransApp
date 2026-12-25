import Foundation
import Translation

struct TranslationJob {
    let id: Int
    let language: String
    let texts: [String]
}

/// Bộ dịch của Apple chỉ được cấp qua `.translationTask` của SwiftUI, nên các việc xếp hàng ở đây chờ phiên dịch.
@MainActor
final class TranslationQueue: ObservableObject {
    @Published private(set) var configuration: TranslationSession.Configuration?
    var onResult: (Int, Result<[String], Error>) -> Void = { _, _ in }
    private var language: String?
    private var jobs: [TranslationJob] = []
    private var wake: AsyncStream<Void>.Continuation?

    func add(_ job: TranslationJob) {
        jobs.append(job)
        if language != job.language || configuration == nil {
            language = job.language
            configuration = .init(source: Locale.Language(identifier: job.language), target: Locale.Language(identifier: "vi"))
        } else {
            wake?.yield()
        }
    }

    /// Chạy suốt đời của một phiên; SwiftUI hủy nó khi đổi ngôn ngữ nguồn.
    func run(_ session: TranslationSession) async {
        let (signals, continuation) = AsyncStream<Void>.makeStream()
        wake = continuation
        continuation.yield()
        for await _ in signals {
            while !Task.isCancelled, let job = jobs.first, job.language == language {
                jobs.removeFirst()
                do {
                    let requests = job.texts.enumerated().map { TranslationSession.Request(sourceText: $1, clientIdentifier: String($0)) }
                    var texts = Array(repeating: "", count: requests.count)
                    for response in try await session.translations(from: requests) {
                        if let index = response.clientIdentifier.flatMap(Int.init) { texts[index] = response.targetText }
                    }
                    onResult(job.id, .success(texts))
                } catch {
                    onResult(job.id, .failure(error))
                    // Phiên bị lỗi (chẳng hạn người dùng từ chối tải ngôn ngữ): lần sau xin phiên mới.
                    if !Task.isCancelled { configuration = nil }
                    return
                }
            }
        }
    }
}
