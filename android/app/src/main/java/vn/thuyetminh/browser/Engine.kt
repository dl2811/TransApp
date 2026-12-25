package vn.thuyetminh.browser

import android.annotation.SuppressLint
import android.content.Context
import android.util.Base64
import android.util.Log
import android.webkit.ConsoleMessage
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewClientCompat
import androidx.webkit.WebViewCompat
import org.json.JSONArray
import org.json.JSONObject

/** WebView ẩn chạy core/web/engine.js: tạo giọng ViVút và quyết định lúc nào đọc câu nào. */
@SuppressLint("SetJavaScriptEnabled")
class Engine(
    context: Context,
    private val store: ModelStore,
    private val toPage: (String) -> Unit,
    private val onStatus: (state: String, detail: String, hasVideo: Boolean) -> Unit,
    private val onReady: () -> Unit,
    private val onCrash: () -> Unit,
) {
    val view = WebView(context)
    private val player = ClipPlayer()
    private val translator = OnDeviceTranslator()
    private val llama = LlamaTranslator(context)
    private var closed = false

    init {
        val assets = WebViewAssetLoader.Builder().addPathHandler("/", Files(context, store)).build()
        view.settings.javaScriptEnabled = true
        view.webViewClient = object : WebViewClientCompat() {
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? = assets.shouldInterceptRequest(request.url)

            override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
                onCrash()
                return true
            }
        }
        view.webChromeClient = object : WebChromeClient() {
            override fun onConsoleMessage(message: ConsoleMessage): Boolean {
                Log.i(TAG, "${message.message()} (${message.sourceId()}:${message.lineNumber()})")
                return true
            }
        }
        WebViewCompat.addWebMessageListener(view, "EngineBridge", setOf(ORIGIN)) { _, message, _, _, _ -> message.data?.let(::receive) }
        view.loadUrl("$ORIGIN/engine.html")
    }

    fun send(message: String) {
        if (!closed) view.evaluateJavascript("engineReceive($message)", null)
    }

    fun send(vararg fields: Pair<String, Any?>) = send(JSONObject(fields.toMap()).toString())

    private fun receive(text: String) {
        if (closed) return
        val message = JSONObject(text)
        when (message.getString("to")) {
            "ready" -> onReady()
            "page" -> toPage(text)
            "ui" -> onStatus(message.getString("state"), message.optString("detail"), message.optBoolean("video"))
            "audio" -> when (message.getString("op")) {
                "play" -> player.play(Base64.decode(message.getString("pcm"), Base64.DEFAULT), message.getDouble("delay"))
                "pause" -> player.pause()
                "resume" -> player.resume()
                "stop" -> player.stop()
            }
            "translate" -> {
                val id = message.getInt("id")
                val texts = message.getJSONArray("texts").let { list -> List(list.length()) { list.getString(it) } }
                val done = { result: Result<List<String>> ->
                    result.fold(
                        { send("t" to "translated", "id" to id, "texts" to JSONArray(it)) },
                        { send("t" to "translated", "id" to id, "error" to it.message) },
                    )
                }
                val model = store.models.find { it.id == message.getString("use") }
                if (model == null) {
                    translator.translate(texts, message.getString("lang"), done)
                } else {
                    llama.translate(store.file(model, model.parts.single().name).path, model.prompt, texts, done)
                }
            }
        }
    }

    fun applySettings(voice: String, level: Double, model: TranslationModel?) {
        if (model?.engine != "llama") llama.close() // trả lại hơn 1 GB bộ nhớ
        send("t" to "settings", "voice" to voice, "level" to level, "translator" to model?.json)
    }

    /** Ngắt câu nghe thử khi vào xem video. */
    fun quiet() = send("t" to "quiet")

    fun close() {
        closed = true
        player.stop()
        translator.close()
        llama.close()
        view.destroy()
    }

    /** Tệp của core/web và các mô hình đã tải. Như AssetsPathHandler, nhưng nói đúng kiểu của .wasm và .js trên mọi máy. */
    private class Files(private val context: Context, private val store: ModelStore) : WebViewAssetLoader.PathHandler {
        override fun handle(path: String): WebResourceResponse? {
            if (path.startsWith("models/")) {
                return store.served(path.removePrefix("models/"))?.let { WebResourceResponse("application/octet-stream", null, it.inputStream()) }
            }
            val type = when (path.substringAfterLast('.')) {
                "html" -> "text/html"
                "js" -> "text/javascript"
                "wasm" -> "application/wasm"
                "bin" -> "application/octet-stream"
                else -> return null
            }
            return runCatching { WebResourceResponse(type, if (type.startsWith("text")) "utf-8" else null, context.assets.open(path)) }.getOrNull()
        }
    }

    private companion object {
        const val TAG = "ThuyetMinh"
        const val ORIGIN = "https://${WebViewAssetLoader.DEFAULT_DOMAIN}"
    }
}
