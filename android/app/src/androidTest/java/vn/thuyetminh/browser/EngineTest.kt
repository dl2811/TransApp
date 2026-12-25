package vn.thuyetminh.browser

import android.util.Base64
import android.widget.FrameLayout
import androidx.test.ext.junit.rules.ActivityScenarioRule
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import java.util.concurrent.CountDownLatch
import java.util.concurrent.LinkedBlockingQueue
import java.util.concurrent.TimeUnit

/** Bộ thuyết minh thật trên Android thật: phụ đề tiếng Anh vào, bản dịch ML Kit và giọng ViVút ra. Cần mạng để tải bộ dịch. */
@RunWith(AndroidJUnit4::class)
class EngineTest {
    @get:Rule
    val screen = ActivityScenarioRule(MainActivity::class.java)

    @Test
    fun systemTranslator() = translatesAndSpeaks(null)

    @Test
    fun mozillaTranslator() = translatesAndSpeaks("mozilla-en-vi")

    @Test
    fun hyMt2Translator() = translatesAndSpeaks("hy-mt2-1.8b")

    @Test
    fun listensWithSenseVoice() = listens("sense-voice")

    @Test
    fun listensWithParakeet() = listens("parakeet")

    /** Tải mô hình thật bằng ModelStore, như khi người dùng bấm "Tải về". */
    private fun download(id: String): Pair<ModelStore, TranslationModel> {
        lateinit var store: ModelStore
        lateinit var model: TranslationModel
        var state: ModelStore.State = ModelStore.State.Missing
        screen.scenario.onActivity {
            store = ModelStore(it.applicationContext)
            model = store.models.first { m -> m.id == id }
            state = store.state(model)
            if (state != ModelStore.State.Ready) store.download(model)
        }
        val end = System.currentTimeMillis() + 600_000
        while (state != ModelStore.State.Ready && System.currentTimeMillis() < end) {
            Thread.sleep(1000)
            screen.scenario.onActivity { state = store.state(model) }
            assertTrue("$state", state !is ModelStore.State.Failed)
        }
        assertEquals(ModelStore.State.Ready, state)
        return store to model
    }

    private fun translatesAndSpeaks(translator: String?) {
        val chosen = translator?.let(::download)
        val captions = """{"events":[{"tStartMs":1000,"dDurationMs":3000,"segs":[{"utf8":"Black holes are very heavy."}]},
            {"tStartMs":5000,"dDurationMs":3000,"segs":[{"utf8":"Light cannot escape from them."}]}]}"""
        narrates("Bộ dịch ${translator ?: "của máy"}", chosen?.first, { it.applySettings("mai-anh", 0.15, chosen?.second) }) { send ->
            send(arrayOf("t" to "captions", "videoId" to "test", "lang" to "en", "body" to captions))
        }
    }

    /** Video không có phụ đề: mẩu tiếng AAC như trang gửi sang, giải mã trong WebView, nhận dạng, dịch, đọc. */
    private fun listens(id: String) {
        val (store, model) = download(id)
        val sound = InstrumentationRegistry.getInstrumentation().context.assets.open("noi.aac").readBytes()
        narrates("Mô hình nghe $id", store, { it.applySettings("mai-anh", 0.15, null, listOf(model)) }) { send ->
            send(arrayOf("t" to "nocaptions", "videoId" to "test"))
            send(arrayOf("t" to "audio", "videoId" to "test", "source" to 1, "start" to 0, "duration" to DURATION, "kind" to "aac", "head" to "", "body" to Base64.encodeToString(sound, Base64.NO_WRAP)))
        }
    }

    private fun narrates(name: String, store: ModelStore?, settings: (Engine) -> Unit, content: ((Array<Pair<String, Any?>>) -> Unit) -> Unit) {
        val ready = CountDownLatch(1)
        val states = LinkedBlockingQueue<String>()
        val subtitles = LinkedBlockingQueue<String>()
        lateinit var engine: Engine
        screen.scenario.onActivity { activity ->
            engine = Engine(
                activity,
                store ?: ModelStore(activity.applicationContext),
                toPage = { text -> JSONObject(text).takeIf { it.getString("op") == "subtitle" }?.getString("text")?.takeIf(String::isNotEmpty)?.let(subtitles::add) },
                onStatus = { state, detail, _ -> states.add("$state $detail".trim()) },
                onReady = ready::countDown,
                onCrash = { states.add("crash") },
            )
            activity.addContentView(engine.view, FrameLayout.LayoutParams(1, 1))
        }
        assertTrue("Bộ thuyết minh không khởi động", ready.await(60, TimeUnit.SECONDS))

        fun send(vararg fields: Pair<String, Any?>) = screen.scenario.onActivity { engine.send(*fields) }
        screen.scenario.onActivity { settings(engine) }
        send("t" to "video", "videoId" to "test")
        send("t" to "enable")
        content { send(*it) }

        val began = System.currentTimeMillis()
        var time = 0.0
        val end = System.currentTimeMillis() + 180_000
        while (subtitles.isEmpty() && System.currentTimeMillis() < end && states.none { it.startsWith("error") }) {
            val playing = states.contains("playing")
            send("t" to "time", "videoId" to "test", "time" to time, "playing" to playing, "duration" to DURATION, "rate" to 1, "ad" to false)
            Thread.sleep(250)
            if (playing) time += 0.25
        }
        println("$name, trạng thái: $states")
        val first = subtitles.poll()
        println("Câu đầu: $first (${(System.currentTimeMillis() - began) / 1000} giây)")
        assertTrue("Không có câu nào được đọc, trạng thái: $states", first != null)
        assertTrue("Bản dịch không phải tiếng Việt: $first", first!!.any { it in "ăâđêôơưáàảãạấầẩẫậắằẳẵặéèẻẽẹếềểễệíìỉĩịóòỏõọốồổỗộớờởỡợúùủũụứừửữựýỳỷỹỵ" })
        screen.scenario.onActivity { engine.close() }
    }

    @Test
    fun readsAddresses() {
        assertEquals("https://vimeo.com/1", MainActivity.addressOf("vimeo.com/1"))
        assertEquals("https://www.google.com/search?q=h%E1%BB%91%20%C4%91en", MainActivity.addressOf("hố đen"))
    }

    private companion object {
        const val DURATION = 8.0 // giây, dài hơn noi.aac một chút
    }
}
