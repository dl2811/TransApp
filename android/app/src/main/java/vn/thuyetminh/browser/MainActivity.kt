package vn.thuyetminh.browser

import android.annotation.SuppressLint
import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.pm.ActivityInfo
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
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
import android.widget.LinearLayout
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.addCallback
import androidx.activity.enableEdgeToEdge
import androidx.core.content.edit
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.core.view.isInvisible
import androidx.core.view.isVisible
import androidx.core.view.updatePadding
import androidx.webkit.UserAgentMetadata
import androidx.webkit.WebSettingsCompat
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import org.json.JSONObject
import vn.thuyetminh.browser.databinding.MainBinding
import vn.thuyetminh.browser.databinding.SiteBinding

class MainActivity : ComponentActivity() {
    private lateinit var ui: MainBinding
    private lateinit var page: WebView
    private var engine: Engine? = null
    private var state = "off"
    private var detail = ""
    private var wantsNarration = false // chọn một trang có thuyết minh ở màn hình chính là bật luôn
    private var forgetsHistory = false
    private var desktop = false
    private var fullscreenView: View? = null
    private var fullscreenDone: WebChromeClient.CustomViewCallback? = null
    private lateinit var store: ModelStore
    private val sites by lazy { Site.all(this) }
    private val prefs by lazy { getSharedPreferences("settings", MODE_PRIVATE) }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val dark = SystemBarStyle.dark(getColor(R.color.bar))
        enableEdgeToEdge(dark, dark)
        ui = MainBinding.inflate(layoutInflater)
        setContentView(ui.root)
        for (screen in listOf(ui.browser, ui.start.root)) ViewCompat.setOnApplyWindowInsetsListener(screen) { view, insets ->
            val room = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout() or WindowInsetsCompat.Type.ime())
            view.updatePadding(room.left, room.top, room.right, room.bottom)
            insets
        }

        store = ModelStore(applicationContext)
        store.onChange = {
            sendSettings()
            showSettings()
        }
        val capable = WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER) &&
            WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)
        openPage(capable)
        if (capable) openEngine() else toast("Hãy cập nhật Android System WebView để dùng thuyết minh")
        wireBar()
        wireHome()

        onBackPressedDispatcher.addCallback(this) {
            when {
                fullscreenView != null -> leaveFullscreen()
                ui.start.root.isVisible -> finish()
                page.canGoBack() -> page.goBack()
                else -> showHome(true)
            }
        }
        val restored = savedInstanceState != null && page.restoreState(savedInstanceState) != null
        val link = linkOf(intent)
        when {
            restored -> showHome(savedInstanceState?.getBoolean("home") == true)
            savedInstanceState == null && link != null -> open(link)
            else -> showHome(true)
        }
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
            WebViewCompat.addWebMessageListener(page, "PageBridge", videoSites) { _, message, origin, isMainFrame, _ ->
                val text = message.data
                if (isMainFrame && text != null) runCatching { JSONObject(text) }.onSuccess { engine?.fromPage(it, origin.toString()) }
            }
            WebViewCompat.addDocumentStartJavaScript(page, PAGE_SCRIPTS.joinToString("\n") { name -> assets.open(name).bufferedReader().use { it.readText() } }, videoSites + videoFrames)
        }
        page.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                if (request.url.scheme in setOf("http", "https", "about", "blob", "data")) return false
                // Ví dụ intent:, vnd.youtube:, market:. Trang hay dùng chúng để đẩy người xem sang app của nền tảng, nên bỏ qua hết.
                if (request.hasGesture() && request.url.scheme in setOf("mailto", "tel")) {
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

            override fun doUpdateVisitedHistory(view: WebView, url: String, isReload: Boolean) {
                if (forgetsHistory) view.clearHistory() // bấm Quay lại thì về màn hình chính, không về trang mở lần trước
                forgetsHistory = false
                showAddress(url)
            }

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
            onStatus = { state, detail, _ -> showStatus(state, detail) },
            onReady = {
                sendSettings()
                if (wantsNarration) engine?.send("t" to "enable")
            },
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
        showStatus("off", "")
    }

    private fun wireBar() {
        ui.back.setOnClickListener { page.goBack() }
        ui.forward.setOnClickListener { page.goForward() }
        ui.home.setOnClickListener { showHome(true) }
        ui.reload.setOnClickListener { page.reload() }
        ui.desktop.setOnClickListener {
            setDesktop(!desktop)
            prefs.edit { putBoolean("desktop", desktop) }
            toast(if (desktop) "Đang xem như trên máy tính" else "Đang xem như trên điện thoại")
            // YouTube có địa chỉ riêng cho điện thoại; www tự chọn theo loại máy.
            val url = page.url.orEmpty().replaceFirst("://m.youtube.com/", "://www.youtube.com/")
            if (url.isNotEmpty()) page.loadUrl(url)
        }
        ui.settings.setOnClickListener { chooseSettings("Cài đặt thuyết minh", SettingsDialog.Part.entries) }
        ui.narrate.setOnClickListener { narrate(state == "off" || state == "error") }
        ui.address.setOnEditorActionListener { view, action, _ ->
            if (action != EditorInfo.IME_ACTION_GO && action != EditorInfo.IME_NULL) return@setOnEditorActionListener false
            page.loadUrl(addressOf(view.text.toString().trim()))
            getSystemService(InputMethodManager::class.java).hideSoftInputFromWindow(view.windowToken, 0)
            page.requestFocus()
            true
        }
    }

    private fun wireHome() {
        val home = ui.start
        home.version.text = "Phiên bản ${BuildConfig.VERSION_NAME}"
        for (site in sites) {
            val tile = SiteBinding.inflate(layoutInflater)
            tile.letter.text = site.name.take(1)
            tile.letter.background = GradientDrawable().apply {
                shape = GradientDrawable.OVAL
                setColor(Color.parseColor(site.color))
            }
            tile.name.text = site.name
            tile.about.text = site.about
            tile.open.isVisible = site.narrated
            tile.root.setOnClickListener { open(site.url) }
            if (site.narrated) home.narrated.addView(tile.root) else addToPairs(home.others, tile.root)
        }
        home.find.setOnEditorActionListener { view, action, _ ->
            if (action != EditorInfo.IME_ACTION_GO && action != EditorInfo.IME_NULL) return@setOnEditorActionListener false
            val text = view.text.toString().trim()
            if (text.isNotEmpty()) {
                getSystemService(InputMethodManager::class.java).hideSoftInputFromWindow(view.windowToken, 0)
                open(addressOf(text, search = "https://m.youtube.com/results?search_query="))
                view.text = ""
            }
            true
        }
        home.resume.setOnClickListener { showHome(false) }
        home.translator.setOnClickListener { chooseSettings("Chọn bộ dịch", listOf(SettingsDialog.Part.TRANSLATOR)) }
        home.listener.setOnClickListener { chooseSettings("Video không có phụ đề", listOf(SettingsDialog.Part.LISTENER)) }
        home.voice.setOnClickListener { chooseSettings("Chọn giọng đọc", listOf(SettingsDialog.Part.VOICE)) }
        home.original.isChecked = keepOriginal()
        home.original.setOnCheckedChangeListener { _, on -> keepOriginal(on) }
    }

    /** Hai ô một hàng, cao bằng nhau. */
    private fun addToPairs(column: LinearLayout, tile: View) {
        val gap = resources.getDimensionPixelSize(R.dimen.gap)
        var row = column.getChildAt(column.childCount - 1) as LinearLayout?
        if (row == null || row.childCount == 2) {
            row = LinearLayout(this).apply { isBaselineAligned = false }
            column.addView(row, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { bottomMargin = gap })
        }
        row.addView(tile, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1f).apply { if (row.childCount == 1) marginStart = gap })
    }

    /** Mở một trang từ màn hình chính, hoặc từ app khác. */
    private fun open(url: String) {
        forgetsHistory = page.url != null
        page.loadUrl(url)
        showHome(false)
        narrate(true)
    }

    private fun showHome(on: Boolean) {
        ui.start.root.isVisible = on
        ui.browser.isInvisible = on
        if (on) {
            pauseVideos()
            page.onPause()
            val url = page.url
            ui.start.resume.isVisible = url != null
            ui.start.resumeNote.text = page.title?.takeIf(String::isNotBlank) ?: url
            showSettings()
        } else {
            page.onResume()
            engine?.quiet()
        }
        keepScreenOn()
    }

    /** Màn hình chính cho thấy ngay đang dùng bộ dịch và giọng nào. */
    private fun showSettings() {
        val chosen = store.models.find { it.id == translator() }
        ui.start.translatorNote.text = when (val state = chosen?.let(store::state)) {
            null -> "Mặc định của máy, dịch còn thô. Bấm Đổi để tải bộ dịch hay hơn."
            ModelStore.State.Ready -> chosen.name
            is ModelStore.State.Downloading -> "${chosen.name}: đang tải ${state.percent}%. Tạm dùng bộ dịch của máy."
            ModelStore.State.Checking -> "${chosen.name}: đang kiểm tra tệp"
            else -> "${chosen.name} chưa tải được. Tạm dùng bộ dịch của máy."
        }
        val ears = store.models.filter { it.listens }
        ui.start.listenerNote.text = ears.firstNotNullOfOrNull { m -> (store.state(m) as? ModelStore.State.Downloading)?.let { "Đang tải mô hình nghe tiếng ${m.name}: ${it.percent}%" } }
            ?: ears.filter(store::isReady).takeIf { it.isNotEmpty() }?.joinToString(", ", "Nghe được tiếng ") { it.name }
            ?: "Chưa nghe được. Bấm Đổi để tải mô hình nghe."
        ui.start.voiceNote.text = VOICES.first { it.first == voice() }.second
        ui.start.original.isChecked = keepOriginal()
    }

    private fun narrate(on: Boolean) {
        wantsNarration = on
        engine?.send("t" to if (on) "enable" else "disable")
    }

    private fun showAddress(url: String) {
        if (!ui.address.hasFocus()) ui.address.setText(url)
        ui.back.alpha = if (page.canGoBack()) 1f else 0.4f
        ui.forward.alpha = if (page.canGoForward()) 1f else 0.4f
        showNarration()
    }

    private fun showStatus(state: String, detail: String) {
        this.state = state
        this.detail = detail
        showNarration()
        keepScreenOn()
    }

    private fun showNarration() {
        val possible = engine != null && isVideoSite(page.url.orEmpty())
        ui.narrate.isVisible = possible
        ui.narrate.text = when (state) {
            "off" -> "Bật"
            "error" -> "Thử lại"
            else -> "Tắt"
        }
        ui.status.text = if (!possible) "Trang này chưa có thuyết minh" else when (state) {
            "off" -> "Thuyết minh đang tắt"
            "loading" -> "Đang lấy phụ đề…"
            "listening" -> "Đang nghe trước một đoạn, chờ một chút…"
            "preparing" -> "Đang dịch, chờ một chút…"
            "downloading" -> "Đang tải bộ dịch, chỉ lần đầu…"
            "playing" -> "Đang thuyết minh"
            "ad" -> "Chờ hết quảng cáo…"
            "waiting" -> "Chọn một video để nghe thuyết minh"
            else -> detail
        }
    }

    private fun keepScreenOn() {
        val watching = !ui.start.root.isVisible && state !in setOf("off", "error", "waiting")
        if (watching) window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON) else window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    }

    private fun pauseVideos() = page.evaluateJavascript("window.__thuyetMinh?.({ op: 'pause' }); document.querySelectorAll('video').forEach((v) => v.pause())", null)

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

    private fun chooseSettings(title: String, parts: List<SettingsDialog.Part>) = SettingsDialog(
        context = this,
        title = title,
        parts = parts,
        store = store,
        voices = VOICES,
        voice = voice(),
        keepOriginal = keepOriginal(),
        translator = translator(),
        onVoice = {
            prefs.edit { putString("voice", it) }
            sendSettings()
            if (ui.start.root.isVisible) engine?.send("t" to "preview") // nghe thử ngay
            showSettings()
        },
        onKeepOriginal = ::keepOriginal,
        onDownload = { store.download(it); watchDownloads.run() },
        onTranslator = {
            prefs.edit { putString("translator", it) }
            sendSettings()
            showSettings()
        },
    ).show()

    private val videoSites by lazy { sites.filter { it.narrated }.flatMap { it.hosts }.map { "https://$it" }.toSet() }
    private val videoFrames by lazy { sites.flatMap { it.frames }.map { "https://$it" }.toSet() } // trình phát nằm trong khung khác miền
    private fun isVideoSite(url: String) = Uri.parse(url).let { "${it.scheme}://${it.host}" } in videoSites

    private fun voice() = prefs.getString("voice", null) ?: VOICES[0].first
    /** Bộ dịch được chọn; chưa tải xong thì app vẫn dùng bộ dịch của máy. */
    private fun translator() = prefs.getString("translator", null) ?: "system"
    private fun keepOriginal() = prefs.getBoolean("original", true)
    private fun keepOriginal(on: Boolean) {
        prefs.edit { putBoolean("original", on) }
        sendSettings()
    }

    private fun sendSettings() {
        engine?.applySettings(voice(), if (keepOriginal()) 0.15 else 0.0, store.models.find { it.id == translator() && store.isReady(it) }, store.models.filter { it.listens && store.isReady(it) })
    }

    private fun toast(text: String) = Toast.makeText(this, text, Toast.LENGTH_SHORT).show()

    private fun linkOf(intent: Intent?): String? = when (intent?.action) {
        Intent.ACTION_VIEW -> intent.dataString?.takeIf { it.startsWith("http") }
        Intent.ACTION_SEND -> intent.getStringExtra(Intent.EXTRA_TEXT)?.let { Regex("https?://\\S+").find(it)?.value }
        else -> null
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        linkOf(intent)?.let(::open)
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        page.saveState(outState)
        outState.putBoolean("home", ui.start.root.isVisible)
    }

    override fun onStart() {
        super.onStart()
        watchDownloads.run()
    }

    /** Mô hình tải xong lúc hộp cài đặt đã đóng thì vẫn phải được kiểm tra và dùng ngay. Cũng vẽ lại phần trăm ở màn hình chính. */
    private val watchDownloads = object : Runnable {
        override fun run() {
            ui.root.removeCallbacks(this)
            showSettings()
            if (store.models.count { store.state(it).let { s -> s is ModelStore.State.Downloading || s is ModelStore.State.Checking } } > 0) ui.root.postDelayed(this, 1000)
        }
    }

    override fun onStop() {
        ui.root.removeCallbacks(watchDownloads)
        super.onStop()
        // Bản thử chưa đọc trong nền: dừng cả hình lẫn tiếng.
        pauseVideos()
    }

    override fun onDestroy() {
        engine?.close()
        page.destroy()
        super.onDestroy()
    }

    companion object {
        private val PAGE_SCRIPTS = listOf("demux.js", "listen.js", "page-sites.js", "page.js")
        private val VOICES = listOf(
            "mai-anh" to "Mai Anh (nữ, miền Bắc)",
            "duc-tri" to "Đức Trí (nam, miền Bắc)",
            "kim-thanh" to "Kim Thanh (nữ, miền Nam)",
            "adam" to "Adam (nam, miền Nam)",
        )

        fun addressOf(text: String, search: String = "https://www.google.com/search?q="): String = when {
            text.startsWith("http://") || text.startsWith("https://") -> text
            !text.contains(' ') && Patterns.WEB_URL.matcher(text).matches() -> "https://$text"
            else -> search + Uri.encode(text)
        }
    }
}
