package vn.thuyetminh.browser

import android.annotation.SuppressLint
import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.pm.ActivityInfo
import android.graphics.Bitmap
import android.net.Uri
import android.os.Bundle
import android.util.Patterns
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputMethodManager
import android.webkit.CookieManager
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.addCallback
import androidx.activity.enableEdgeToEdge
import androidx.core.content.edit
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.core.view.isVisible
import androidx.core.view.updatePadding
import androidx.webkit.UserAgentMetadata
import androidx.webkit.WebSettingsCompat
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import org.json.JSONObject
import vn.thuyetminh.browser.databinding.MainBinding

class MainActivity : ComponentActivity() {
    private lateinit var ui: MainBinding
    private lateinit var page: WebView
    private var engine: Engine? = null
    private var narrating = false
    private var desktop = false
    private var fullscreenView: View? = null
    private var fullscreenDone: WebChromeClient.CustomViewCallback? = null
    private lateinit var store: ModelStore
    private val prefs by lazy { getSharedPreferences("settings", MODE_PRIVATE) }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val dark = SystemBarStyle.dark(getColor(R.color.bar))
        enableEdgeToEdge(dark, dark)
        ui = MainBinding.inflate(layoutInflater)
        setContentView(ui.root)
        ViewCompat.setOnApplyWindowInsetsListener(ui.browser) { view, insets ->
            val room = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout() or WindowInsetsCompat.Type.ime())
            view.updatePadding(room.left, room.top, room.right, room.bottom)
            insets
        }

        store = ModelStore(applicationContext)
        store.onChange = ::sendSettings
        val capable = WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER) &&
            WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)
        openPage(capable)
        if (capable) openEngine() else toast("Hãy cập nhật Android System WebView để dùng thuyết minh")
        wireBar()

        onBackPressedDispatcher.addCallback(this) {
            when {
                fullscreenView != null -> leaveFullscreen()
                page.canGoBack() -> page.goBack()
                else -> finish()
            }
        }
        if (savedInstanceState == null || page.restoreState(savedInstanceState) == null) page.loadUrl(linkOf(intent) ?: HOME)
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun openPage(capable: Boolean) {
        page = WebView(this)
        ui.pageHolder.addView(page, 0, ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        page.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            mediaPlaybackRequiresUserGesture = false // để cho video chạy lại sau khi chờ thuyết minh
            useWideViewPort = true
            loadWithOverviewMode = true
            builtInZoomControls = true
            displayZoomControls = false
            allowFileAccess = false
            allowContentAccess = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
        }
        CookieManager.getInstance().setAcceptThirdPartyCookies(page, true)
        if (capable) {
            WebViewCompat.addWebMessageListener(page, "PageBridge", VIDEO_SITES) { _, message, _, isMainFrame, _ ->
                val text = message.data
                if (isMainFrame && text != null) runCatching { JSONObject(text) }.onSuccess { engine?.send(it.toString()) }
            }
            WebViewCompat.addDocumentStartJavaScript(page, assets.open("page.js").bufferedReader().readText(), VIDEO_SITES)
        }
        page.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                if (request.url.scheme in setOf("http", "https", "about", "blob", "data")) return false
                // Ví dụ intent:, vnd.youtube:, mailto:. Chỉ mở app khác khi người xem tự bấm, và không bao giờ mở app YouTube thay trang.
                if (request.hasGesture() && request.url.scheme in setOf("mailto", "tel", "market")) {
                    try {
                        startActivity(Intent(Intent.ACTION_VIEW, request.url))
                    } catch (_: ActivityNotFoundException) {
                        toast("Không có ứng dụng nào mở được liên kết này")
                    }
                }
                return true
            }

            override fun onPageStarted(view: WebView, url: String, favicon: Bitmap?) {
                if (!isVideoSite(url)) engine?.send("t" to "video", "videoId" to JSONObject.NULL)
            }

            override fun doUpdateVisitedHistory(view: WebView, url: String, isReload: Boolean) = showAddress(url)

            override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
                recreate()
                return true
            }
        }
        page.webChromeClient = object : WebChromeClient() {
            override fun onProgressChanged(view: WebView, progress: Int) {
                ui.progress.progress = progress
                ui.progress.visibility = if (progress < 100) View.VISIBLE else View.INVISIBLE
            }

            override fun onShowCustomView(view: View, callback: CustomViewCallback) {
                if (fullscreenView != null) return callback.onCustomViewHidden()
                fullscreenView = view
                fullscreenDone = callback
                ui.fullscreen.addView(view)
                ui.fullscreen.isVisible = true
                requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
                WindowInsetsControllerCompat(window, ui.root).apply {
                    systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
                    hide(WindowInsetsCompat.Type.systemBars())
                }
            }

            override fun onHideCustomView() = leaveFullscreen()
        }
        setDesktop(prefs.getBoolean("desktop", false))
    }

    private fun leaveFullscreen() {
        val view = fullscreenView ?: return
        fullscreenView = null
        ui.fullscreen.removeView(view)
        ui.fullscreen.isVisible = false
        requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
        WindowInsetsControllerCompat(window, ui.root).show(WindowInsetsCompat.Type.systemBars())
        fullscreenDone?.onCustomViewHidden()
        fullscreenDone = null
    }

    private fun openEngine() {
        engine = Engine(
            this,
            store,
            toPage = { page.evaluateJavascript("window.__thuyetMinh?.($it)", null) },
            onStatus = ::showStatus,
            onReady = ::sendSettings,
            onCrash = {
                closeEngine()
                toast("Bộ thuyết minh bị dừng, đang mở lại")
                openEngine()
                page.reload()
            },
        ).also { ui.engineHolder.addView(it.view, ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)) }
    }

    private fun closeEngine() {
        engine?.let {
            ui.engineHolder.removeView(it.view)
            it.close()
        }
        engine = null
        showStatus("off", "", false)
    }

    private fun wireBar() {
        ui.back.setOnClickListener { page.goBack() }
        ui.forward.setOnClickListener { page.goForward() }
        ui.home.setOnClickListener { page.loadUrl(HOME) }
        ui.reload.setOnClickListener { page.reload() }
        ui.desktop.setOnClickListener {
            setDesktop(!desktop)
            prefs.edit { putBoolean("desktop", desktop) }
            toast(if (desktop) "Đang xem như trên máy tính" else "Đang xem như trên điện thoại")
            // YouTube có địa chỉ riêng cho điện thoại; www tự chọn theo loại máy.
            val url = page.url.orEmpty().replaceFirst("://m.youtube.com/", "://www.youtube.com/")
            if (url.isNotEmpty()) page.loadUrl(url)
        }
        ui.settings.setOnClickListener { chooseSettings() }
        ui.narrate.setOnClickListener { engine?.send("t" to if (narrating) "disable" else "enable") }
        ui.address.setOnEditorActionListener { view, action, _ ->
            if (action != EditorInfo.IME_ACTION_GO && action != EditorInfo.IME_NULL) return@setOnEditorActionListener false
            page.loadUrl(addressOf(view.text.toString().trim()))
            getSystemService(InputMethodManager::class.java).hideSoftInputFromWindow(view.windowToken, 0)
            page.requestFocus()
            true
        }
    }

    private fun showAddress(url: String) {
        if (!ui.address.hasFocus()) ui.address.setText(url)
        ui.back.alpha = if (page.canGoBack()) 1f else 0.4f
        ui.forward.alpha = if (page.canGoForward()) 1f else 0.4f
    }

    private fun showStatus(state: String, detail: String, hasVideo: Boolean) {
        narrating = state != "off" && state != "error"
        ui.narrate.isVisible = hasVideo || narrating
        ui.narrate.text = when (state) {
            "off" -> "Bật thuyết minh"
            "loading" -> "Đang lấy phụ đề… (bấm để tắt)"
            "preparing" -> "Đang dịch, chờ một chút… (bấm để tắt)"
            "downloading" -> "Đang tải bộ dịch, chỉ lần đầu… (bấm để tắt)"
            "playing" -> "Đang thuyết minh (bấm để tắt)"
            "ad" -> "Chờ hết quảng cáo… (bấm để tắt)"
            "waiting" -> "Mở một video để nghe thuyết minh"
            else -> "$detail Bấm để thử lại."
        }
        if (narrating) window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON) else window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    }

    private fun setDesktop(on: Boolean) {
        desktop = on
        val normal = WebSettings.getDefaultUserAgent(this)
        val chrome = Regex("Chrome/[\\d.]+").find(normal)?.value ?: "Chrome/140.0.0.0"
        page.settings.userAgentString = if (on) "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) $chrome Safari/537.36" else null
        if (WebViewFeature.isFeatureSupported(WebViewFeature.USER_AGENT_METADATA)) {
            val mobile = WebSettingsCompat.getUserAgentMetadata(page.settings)
            WebSettingsCompat.setUserAgentMetadata(
                page.settings,
                UserAgentMetadata.Builder(mobile).setMobile(!on).setPlatform(if (on) "Linux" else "Android").build(),
            )
        }
        ui.desktop.setColorFilter(getColor(if (on) R.color.accent else android.R.color.white))
    }

    private fun chooseSettings() = SettingsDialog(
        context = this,
        store = store,
        voices = VOICES,
        voice = voice(),
        keepOriginal = keepOriginal(),
        translator = translator(),
        onVoice = { prefs.edit { putString("voice", it) }; sendSettings() },
        onKeepOriginal = { prefs.edit { putBoolean("original", it) }; sendSettings() },
        onDownload = { store.download(it); watchDownloads.run() },
        onTranslator = { prefs.edit { putString("translator", it) }; sendSettings() },
    ).show()

    private fun voice() = prefs.getString("voice", null) ?: VOICES[0].first
    /** Bộ dịch được chọn; chưa tải xong thì app vẫn dùng bộ dịch của máy. */
    private fun translator() = prefs.getString("translator", null) ?: "system"
    private fun keepOriginal() = prefs.getBoolean("original", true)

    private fun sendSettings() {
        engine?.applySettings(voice(), if (keepOriginal()) 0.15 else 0.0, store.models.find { it.id == translator() && store.isReady(it) })
    }

    private fun toast(text: String) = Toast.makeText(this, text, Toast.LENGTH_SHORT).show()

    private fun linkOf(intent: Intent?): String? = when (intent?.action) {
        Intent.ACTION_VIEW -> intent.dataString?.takeIf { it.startsWith("http") }
        Intent.ACTION_SEND -> intent.getStringExtra(Intent.EXTRA_TEXT)?.let { Regex("https?://\\S+").find(it)?.value }
        else -> null
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        linkOf(intent)?.let(page::loadUrl)
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        page.saveState(outState)
    }

    override fun onStart() {
        super.onStart()
        watchDownloads.run()
    }

    /** Mô hình tải xong lúc hộp cài đặt đã đóng thì vẫn phải được kiểm tra và dùng ngay. */
    private val watchDownloads = object : Runnable {
        override fun run() {
            ui.root.removeCallbacks(this)
            if (store.models.count { store.state(it).let { s -> s is ModelStore.State.Downloading || s is ModelStore.State.Checking } } > 0) ui.root.postDelayed(this, 3000)
        }
    }

    override fun onStop() {
        ui.root.removeCallbacks(watchDownloads)
        super.onStop()
        // Bản thử chưa đọc trong nền: dừng cả hình lẫn tiếng.
        page.evaluateJavascript("document.querySelectorAll('video').forEach((v) => v.pause())", null)
    }

    override fun onDestroy() {
        engine?.close()
        page.destroy()
        super.onDestroy()
    }

    companion object {
        private const val HOME = "https://m.youtube.com/"
        private val VIDEO_SITES = setOf("https://www.youtube.com", "https://m.youtube.com")
        private val VOICES = listOf(
            "mai-anh" to "Mai Anh (nữ, miền Bắc)",
            "duc-tri" to "Đức Trí (nam, miền Bắc)",
            "kim-thanh" to "Kim Thanh (nữ, miền Nam)",
            "adam" to "Adam (nam, miền Nam)",
        )

        private fun isVideoSite(url: String) = Uri.parse(url).let { "${it.scheme}://${it.host}" } in VIDEO_SITES

        fun addressOf(text: String): String = when {
            text.startsWith("http://") || text.startsWith("https://") -> text
            !text.contains(' ') && Patterns.WEB_URL.matcher(text).matches() -> "https://$text"
            else -> "https://www.google.com/search?q=${Uri.encode(text)}"
        }
    }
}
