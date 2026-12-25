import AVFoundation

/// Phát từng câu PCM 16 bit, 24 kHz, một kênh, trộn cùng tiếng của video trong trang.
final class ClipPlayer {
    private let engine = AVAudioEngine()
    private let node = AVAudioPlayerNode()
    private let format = AVAudioFormat(standardFormatWithSampleRate: 24_000, channels: 1)!
    private var pending: DispatchWorkItem?
    private var pendingAt = Date.distantPast
    private var pendingLeft: TimeInterval?
    private var paused = false
    private var release: DispatchWorkItem?

    init() {
        engine.attach(node)
        engine.connect(node, to: engine.mainMixerNode, format: format)
    }

    func play(pcm: Data, delay: TimeInterval) {
        guard let buffer = buffer(from: pcm) else { return }
        cancelPending()
        release?.cancel()
        paused = false
        schedule(after: delay) { [weak self] in
            guard let self, self.start() else { return }
            self.node.stop() // câu trước, nếu còn
            self.node.scheduleBuffer(buffer)
            self.node.play()
        }
    }

    func pause() {
        paused = true
        node.pause()
        if let pending {
            pending.cancel()
            pendingLeft = max(0, pendingAt.timeIntervalSinceNow)
        }
    }

    func resume() {
        guard paused else { return }
        paused = false
        if engine.isRunning { node.play() }
        if let left = pendingLeft, let work = pendingWork {
            pendingLeft = nil
            schedule(after: left, work)
        }
    }

    func stop() {
        cancelPending()
        paused = false
        node.stop()
        // Thôi thuyết minh thì trả lại âm lượng cho tiếng gốc. Tua video cũng gọi tới đây, nên đợi một lúc.
        release?.cancel()
        let item = DispatchWorkItem { [weak self] in
            guard let self, self.engine.isRunning else { return }
            self.engine.stop()
            try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
        }
        release = item
        DispatchQueue.main.asyncAfter(deadline: .now() + 4, execute: item)
    }

    private var pendingWork: (() -> Void)?

    private func schedule(after delay: TimeInterval, _ work: @escaping () -> Void) {
        let item = DispatchWorkItem { [weak self] in
            self?.pending = nil
            self?.pendingWork = nil
            work()
        }
        pending = item
        pendingWork = work
        pendingAt = Date(timeIntervalSinceNow: delay)
        DispatchQueue.main.asyncAfter(deadline: .now() + delay, execute: item)
    }

    private func cancelPending() {
        pending?.cancel()
        pending = nil
        pendingWork = nil
        pendingLeft = nil
    }

    /// Bật lại khi cần, vì cuộc gọi hay việc rút tai nghe làm bộ máy âm thanh dừng.
    private func start() -> Bool {
        if engine.isRunning { return true }
        do {
            // Tiếng của WebView chạy ở tiến trình khác, nên nhờ iOS hạ nhỏ nó trong lúc thuyết minh. Trang web trên iPhone không tự đổi âm lượng được.
            try AVAudioSession.sharedInstance().setCategory(.playback, options: [.mixWithOthers, .duckOthers])
            try AVAudioSession.sharedInstance().setActive(true)
            try engine.start()
            return true
        } catch {
            print("Không phát được tiếng: \(error)")
            return false
        }
    }

    private func buffer(from pcm: Data) -> AVAudioPCMBuffer? {
        let count = pcm.count / 2
        guard count > 0, let buffer = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: AVAudioFrameCount(count)) else { return nil }
        buffer.frameLength = AVAudioFrameCount(count)
        let out = buffer.floatChannelData![0]
        pcm.withUnsafeBytes { (raw: UnsafeRawBufferPointer) in
            for i in 0..<count {
                out[i] = Float(Int16(littleEndian: raw.loadUnaligned(fromByteOffset: i * 2, as: Int16.self))) / 32768
            }
        }
        return buffer
    }
}
