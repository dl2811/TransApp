package vn.thuyetminh.browser

import android.content.Context
import android.os.Handler
import android.os.Looper
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicInteger

/** Dịch bằng mô hình GGUF qua llama.cpp (core/native). Mô hình nằm trong bộ nhớ cho tới khi đổi bộ dịch hoặc đóng app. */
class LlamaTranslator(context: Context) {
    private val libraries = context.applicationInfo.nativeLibraryDir
    private val worker = Executors.newSingleThreadExecutor()
    private val main = Handler(Looper.getMainLooper())
    private val round = AtomicInteger() // tăng khi đóng: những việc cũ còn xếp hàng tự bỏ

    private val lock = Any() // để không hủy một mô hình vừa được giải phóng
    @Volatile private var handle = 0L
    private var opened: String? = null

    fun translate(path: String, prompt: String, texts: List<String>, done: (Result<List<String>>) -> Unit) {
        val mine = round.get()
        worker.execute {
            val result = runCatching {
                if (opened != path) open(path)
                texts.map { text ->
                    if (mine != round.get()) error("Đã đổi bộ dịch")
                    val answer = complete(handle, prompt.replace("{text}", text).toByteArray(), 300) ?: error("Mô hình không dịch được câu này")
                    String(answer).trim().replace(Regex("\\s*\\n\\s*"), " ")
                }
            }
            main.post { if (mine == round.get()) done(result) }
        }
    }

    private fun open(path: String) {
        free()
        ready
        // Máy thường có vài nhân nhanh và vài nhân chậm; dùng cả nhân chậm thì các nhân nhanh phải chờ.
        val threads = (Runtime.getRuntime().availableProcessors() / 2).coerceIn(2, 4)
        handle = open(path.toByteArray(), threads)
        if (handle == 0L) error("Không mở được mô hình, có thể máy thiếu bộ nhớ")
        opened = path
    }

    private val ready by lazy {
        System.loadLibrary("tm_native")
        loadBackends(libraries.toByteArray())
    }

    private fun free() {
        opened = null
        synchronized(lock) {
            if (handle != 0L) close(handle)
            handle = 0
        }
    }

    /** Trả lại bộ nhớ. Câu đang dịch dở bị bỏ. */
    fun close() {
        round.incrementAndGet()
        synchronized(lock) { if (handle != 0L) cancel(handle) }
        worker.execute(::free)
    }

    private companion object {
        @JvmStatic external fun loadBackends(folder: ByteArray)
        @JvmStatic external fun open(path: ByteArray, threads: Int): Long
        @JvmStatic external fun complete(handle: Long, prompt: ByteArray, maxTokens: Int): ByteArray?
        @JvmStatic external fun cancel(handle: Long)
        @JvmStatic external fun close(handle: Long)
    }
}
