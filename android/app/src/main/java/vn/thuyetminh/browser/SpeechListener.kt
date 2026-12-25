package vn.thuyetminh.browser

import android.content.Context
import android.os.Handler
import android.os.Looper
import com.k2fsa.sherpa.onnx.OfflineModelConfig
import com.k2fsa.sherpa.onnx.OfflineRecognizer
import com.k2fsa.sherpa.onnx.OfflineRecognizerConfig
import com.k2fsa.sherpa.onnx.OfflineSenseVoiceModelConfig
import com.k2fsa.sherpa.onnx.OfflineTransducerModelConfig
import com.k2fsa.sherpa.onnx.SileroVadModelConfig
import com.k2fsa.sherpa.onnx.Vad
import com.k2fsa.sherpa.onnx.VadModelConfig
import org.json.JSONArray
import org.json.JSONObject
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicInteger

/** Nhận dạng tiếng nói bằng sherpa-onnx: tìm những chỗ có người nói, rồi ghi lại lời và mốc thời gian của từng chỗ. */
class SpeechListener(private val context: Context) {
    private val worker = Executors.newSingleThreadExecutor()
    private val main = Handler(Looper.getMainLooper())
    private val round = AtomicInteger() // tăng khi đóng: những việc cũ còn xếp hàng tự bỏ

    // Chỉ dùng trong worker.
    private var opened: String? = null
    private var recognizer: OfflineRecognizer? = null
    private var vad: Vad? = null

    /** [pcm]: 16 bit, một kênh, 16 kHz. Kết quả: { lang, segments: [{ start, end, tokens, times }] }. */
    fun listen(model: String, file: (String) -> String, pcm: ByteArray, done: (Result<JSONObject>) -> Unit) {
        val mine = round.get()
        worker.execute {
            if (mine != round.get()) return@execute
            val result = runCatching {
                if (opened != model) open(model, file)
                hear(samplesOf(pcm))
            }
            main.post { if (mine == round.get()) done(result) }
        }
    }

    private fun samplesOf(pcm: ByteArray): FloatArray {
        val shorts = ByteBuffer.wrap(pcm).order(ByteOrder.LITTLE_ENDIAN).asShortBuffer()
        return FloatArray(shorts.remaining()) { shorts[it] / 32768f }
    }

    private fun hear(samples: FloatArray): JSONObject {
        val vad = vad!!
        val recognizer = recognizer!!
        for (at in samples.indices step WINDOW) vad.acceptWaveform(samples.copyOfRange(at, minOf(at + WINDOW, samples.size)))
        vad.flush()
        val spans = mutableListOf<IntRange>()
        while (!vad.empty()) {
            val span = vad.front()
            // Lấy rộng ra một chút, vì bộ tìm tiếng nói hay cắt mất âm đầu.
            spans += maxOf(0, span.start.toInt() - RATE / 4) until minOf(samples.size, span.start.toInt() + span.samples.size + RATE / 10)
            vad.pop()
        }
        vad.reset()
        var language = ""
        val segments = JSONArray()
        for (span in spans) {
            val stream = recognizer.createStream()
            try {
                stream.acceptWaveform(samples.copyOfRange(span.first, span.last + 1), RATE)
                recognizer.decode(stream)
                val said = recognizer.getResult(stream)
                if (said.tokens.isEmpty()) continue
                if (language.isEmpty()) language = said.lang.trim('<', '|', '>')
                segments.put(
                    JSONObject()
                        .put("start", span.first / RATE.toDouble())
                        .put("end", (span.last + 1) / RATE.toDouble())
                        .put("tokens", JSONArray(said.tokens))
                        .put("times", JSONArray(said.timestamps.map { it.toDouble() })),
                )
            } finally {
                stream.release()
            }
        }
        return JSONObject().put("lang", language).put("segments", segments)
    }

    private fun open(model: String, file: (String) -> String) {
        free()
        // Máy thường có vài nhân nhanh và vài nhân chậm; dùng cả nhân chậm thì các nhân nhanh phải chờ.
        val threads = (Runtime.getRuntime().availableProcessors() / 2).coerceIn(2, 4)
        val config = OfflineModelConfig(tokens = file("tokens.txt"), numThreads = threads)
        when (model) {
            "sense-voice" -> config.senseVoice = OfflineSenseVoiceModelConfig(model = file("model.onnx"), useInverseTextNormalization = true)
            else -> {
                config.transducer = OfflineTransducerModelConfig(encoder = file("encoder.onnx"), decoder = file("decoder.onnx"), joiner = file("joiner.onnx"))
                config.modelType = "nemo_transducer"
            }
        }
        recognizer = OfflineRecognizer(config = OfflineRecognizerConfig(modelConfig = config))
        vad = Vad(
            context.assets,
            VadModelConfig(SileroVadModelConfig(model = "silero_vad.onnx", minSilenceDuration = 0.3f, windowSize = WINDOW, maxSpeechDuration = 12f), sampleRate = RATE, numThreads = 1),
        )
        opened = model
    }

    private fun free() {
        opened = null
        recognizer?.release()
        vad?.release()
        recognizer = null
        vad = null
    }

    /** Trả lại bộ nhớ. */
    fun close() {
        round.incrementAndGet()
        worker.execute(::free)
    }

    private companion object {
        const val RATE = 16000
        const val WINDOW = 512
    }
}
