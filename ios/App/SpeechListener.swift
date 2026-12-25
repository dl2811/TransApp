import Foundation
import SpeechKit

/// Nhận dạng tiếng nói bằng sherpa-onnx: tìm những chỗ có người nói, rồi ghi lại lời và mốc thời gian của từng chỗ.
/// Cùng cách làm với SpeechListener.kt.
final class SpeechListener: @unchecked Sendable {
    private struct Failure: LocalizedError {
        let errorDescription: String?
        init(_ text: String) { errorDescription = text }
    }

    private static let rate = 16000
    private static let window = 512
    private let queue = DispatchQueue(label: "vn.thuyetminh.listen", qos: .userInitiated)
    // Chỉ dùng trong queue.
    private var opened: String?
    private var recognizer: OpaquePointer?
    private var vad: OpaquePointer?

    /// `pcm`: 16 bit, một kênh, 16 kHz. Kết quả: { lang, segments: [{ start, end, tokens, times }] }.
    func listen(model: String, folder: URL, pcm: Data) async throws -> [String: Any] {
        let samples = pcm.withUnsafeBytes { raw in raw.bindMemory(to: Int16.self).map { Float(Int16(littleEndian: $0)) / 32768 } }
        return try await withCheckedThrowingContinuation { continuation in
            queue.async {
                continuation.resume(with: Result {
                    if self.opened != model { try self.open(model, folder) }
                    return self.hear(samples)
                })
            }
        }
    }

    private func hear(_ samples: [Float]) -> [String: Any] {
        var spans: [Range<Int>] = []
        samples.withUnsafeBufferPointer { all in
            for at in stride(from: 0, to: all.count, by: Self.window) {
                SherpaOnnxVoiceActivityDetectorAcceptWaveform(vad, all.baseAddress! + at, Int32(min(Self.window, all.count - at)))
            }
        }
        SherpaOnnxVoiceActivityDetectorFlush(vad)
        while SherpaOnnxVoiceActivityDetectorEmpty(vad) == 0 {
            if let span = SherpaOnnxVoiceActivityDetectorFront(vad) {
                // Lấy rộng ra một chút, vì bộ tìm tiếng nói hay cắt mất âm đầu.
                let start = Int(span.pointee.start), end = start + Int(span.pointee.n)
                spans.append(max(0, start - Self.rate / 4) ..< min(samples.count, end + Self.rate / 10))
                SherpaOnnxDestroySpeechSegment(span)
            }
            SherpaOnnxVoiceActivityDetectorPop(vad)
        }
        SherpaOnnxVoiceActivityDetectorReset(vad)

        var language = ""
        var segments: [[String: Any]] = []
        for span in spans {
            guard let stream = SherpaOnnxCreateOfflineStream(recognizer) else { continue }
            defer { SherpaOnnxDestroyOfflineStream(stream) }
            samples[span].withUnsafeBufferPointer { SherpaOnnxAcceptWaveformOffline(stream, Int32(Self.rate), $0.baseAddress, Int32($0.count)) }
            SherpaOnnxDecodeOfflineStream(recognizer, stream)
            guard let result = SherpaOnnxGetOfflineStreamResult(stream) else { continue }
            defer { SherpaOnnxDestroyOfflineRecognizerResult(result) }
            let said = result.pointee, count = Int(said.count)
            guard count > 0, let words = said.tokens_arr else { continue }
            if language.isEmpty, let lang = said.lang { language = String(cString: lang).trimmingCharacters(in: CharacterSet(charactersIn: "<|>")) }
            segments.append([
                "start": Double(span.lowerBound) / Double(Self.rate),
                "end": Double(span.upperBound) / Double(Self.rate),
                "tokens": (0 ..< count).map { words[$0].map { String(cString: $0) } ?? "" },
                "times": (0 ..< count).map { i in said.timestamps.map { Double($0[i]) } ?? 0 },
            ])
        }
        return ["lang": language, "segments": segments]
    }

    private func open(_ model: String, _ folder: URL) throws {
        free()
        // Thư viện chép lại các chuỗi khi mở, nên chỉ cần giữ chúng tới lúc đó.
        var kept: [UnsafeMutablePointer<CChar>] = []
        defer { kept.forEach { Darwin.free($0) } }
        func text(_ value: String) -> UnsafePointer<CChar> {
            let copy = strdup(value)!
            kept.append(copy)
            return UnsafePointer(copy)
        }
        func file(_ name: String) -> UnsafePointer<CChar> { text(folder.appendingPathComponent(name).path) }

        var config = SherpaOnnxOfflineRecognizerConfig()
        config.feat_config.sample_rate = Int32(Self.rate)
        config.feat_config.feature_dim = 80
        config.decoding_method = text("greedy_search")
        config.model_config.tokens = file("tokens.txt")
        config.model_config.num_threads = 3
        config.model_config.provider = text("cpu")
        if model == "sense-voice" {
            config.model_config.sense_voice.model = file("model.onnx")
            config.model_config.sense_voice.language = text("auto")
            config.model_config.sense_voice.use_itn = 1
        } else {
            config.model_config.transducer.encoder = file("encoder.onnx")
            config.model_config.transducer.decoder = file("decoder.onnx")
            config.model_config.transducer.joiner = file("joiner.onnx")
            config.model_config.model_type = text("nemo_transducer")
        }
        recognizer = SherpaOnnxCreateOfflineRecognizer(&config)

        var speech = SherpaOnnxVadModelConfig()
        speech.silero_vad.model = text(CoreFiles.root.appendingPathComponent("silero_vad.onnx").path)
        speech.silero_vad.threshold = 0.5
        speech.silero_vad.min_silence_duration = 0.3
        speech.silero_vad.min_speech_duration = 0.25
        speech.silero_vad.window_size = Int32(Self.window)
        speech.silero_vad.max_speech_duration = 12
        speech.sample_rate = Int32(Self.rate)
        speech.num_threads = 1
        speech.provider = text("cpu")
        vad = SherpaOnnxCreateVoiceActivityDetector(&speech, 60)

        guard recognizer != nil, vad != nil else {
            free()
            throw Failure("Không mở được mô hình nghe, có thể máy thiếu bộ nhớ")
        }
        opened = model
    }

    private func free() {
        opened = nil
        if let recognizer { SherpaOnnxDestroyOfflineRecognizer(recognizer) }
        if let vad { SherpaOnnxDestroyVoiceActivityDetector(vad) }
        recognizer = nil
        vad = nil
    }

    /// Trả lại bộ nhớ.
    func close() { queue.async { self.free() } }
}
