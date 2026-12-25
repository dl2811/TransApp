package vn.thuyetminh.browser

import android.app.Activity
import android.app.AlertDialog
import android.graphics.Typeface
import android.os.Handler
import android.os.Looper
import android.view.View
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.widget.Button
import android.widget.LinearLayout
import android.widget.RadioButton
import android.widget.ScrollView
import android.widget.Switch
import android.widget.TextView
import androidx.core.view.isVisible
import vn.thuyetminh.browser.ModelStore.State
import java.util.Locale

class SettingsDialog(
    private val context: Activity,
    private val title: String,
    private val parts: List<Part>,
    private val store: ModelStore,
    private val voices: List<Pair<String, String>>,
    private var voice: String,
    private val keepOriginal: Boolean,
    private var translator: String,
    private val onVoice: (String) -> Unit,
    private val onKeepOriginal: (Boolean) -> Unit,
    private val onDownload: (TranslationModel) -> Unit,
    private val onTranslator: (String) -> Unit,
) {
    enum class Part { TRANSLATOR, LISTENER, VOICE, ORIGINAL }

    private val column = LinearLayout(context).apply { orientation = LinearLayout.VERTICAL }
    private val handler = Handler(Looper.getMainLooper())
    private val rows = mutableListOf<() -> Unit>() // mỗi dòng tự vẽ lại theo trạng thái mới

    fun show() {
        val space = dp(20)
        column.setPadding(space, dp(8), space, dp(8))

        for (part in parts) when (part) {
            Part.TRANSLATOR -> translators()
            Part.LISTENER -> listeners()
            Part.VOICE -> voices()
            Part.ORIGINAL -> original()
        }

        val tick = object : Runnable {
            override fun run() {
                refresh()
                handler.postDelayed(this, 1000)
            }
        }
        AlertDialog.Builder(context)
            .setTitle(title)
            .setView(ScrollView(context).apply { addView(column) })
            .setPositiveButton("Xong", null)
            .setOnDismissListener { handler.removeCallbacks(tick) }
            .show()
        tick.run()
    }

    private fun translators() {
        heading("Bộ dịch")
        translatorRow("system", "Mặc định của máy", "Google ML Kit. Nhẹ nhất nhưng dịch còn thô. Tải thêm khoảng 30 MB cho mỗi thứ tiếng khi dùng lần đầu.", null)
        store.models.filter { !it.listens }.forEach { translatorRow(it.id, it.name, it.about, it) }
    }

    private fun listeners() {
        heading("Video không có phụ đề")
        column.addView(TextView(context).apply {
            text = "App nghe tiếng trong video rồi dịch, ngay trên máy. Tải mô hình cho thứ tiếng bạn hay xem; tải cả hai thì app tự chọn."
            setPadding(dp(4), 0, 0, dp(8))
        })
        store.models.filter { it.listens }.forEach { model ->
            column.addView(TextView(context).apply {
                text = "Nghe tiếng ${model.name}"
                textSize = 16f
                setPadding(dp(4), dp(8), 0, 0)
            })
            downloadRow(model, dp(4)) {}
        }
    }

    private fun voices() {
        heading("Giọng đọc")
        if (parts.size == 1) column.addView(TextView(context).apply {
            text = "Bấm vào một giọng để nghe thử."
            setPadding(dp(4), 0, 0, dp(4))
        })
        val buttons = voices.map { (id, name) -> id to radio(name).also(column::addView) }
        rows += { buttons.forEach { (id, button) -> button.isChecked = id == voice } }
        buttons.forEach { (id, button) ->
            button.setOnClickListener {
                voice = id
                onVoice(id)
                refresh()
            }
        }
    }

    private fun original() {
        heading("Tiếng gốc")
        column.addView(Switch(context).apply {
            text = "Giữ tiếng gốc nho nhỏ"
            minHeight = dp(48)
            isChecked = keepOriginal
            setOnCheckedChangeListener { _, on -> onKeepOriginal(on) }
        }, LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT))
    }

    private fun refresh() = rows.forEach { it() }

    private fun translatorRow(id: String, name: String, about: String, model: TranslationModel?) {
        val button = radio(name)
        column.addView(button)

        fun choose() {
            translator = id
            onTranslator(id)
            refresh()
        }
        button.setOnClickListener {
            if (model == null || store.state(model) == State.Ready) choose() else refresh()
        }
        rows += {
            button.isChecked = translator == id
            button.isEnabled = model == null || store.state(model) == State.Ready || translator == id
        }
        if (model == null) column.addView(noteView(dp(32)).apply { text = about })
        else downloadRow(model, dp(32), onDelete = {
            if (translator == id) {
                translator = "system"
                onTranslator("system")
            }
        }, onStart = ::choose)
    }

    private fun noteView(indent: Int) = TextView(context).apply {
        setPadding(indent, 0, 0, dp(4))
        alpha = 0.8f
    }

    /** Lời giới thiệu, tình trạng tải, và nút tải, hủy hay xóa của một mô hình. */
    private fun downloadRow(model: TranslationModel, indent: Int, onDelete: () -> Unit = {}, onStart: () -> Unit) {
        val note = noteView(indent)
        val action = Button(context, null, android.R.attr.borderlessButtonStyle).apply { setTextColor(context.getColor(R.color.accent)) }
        column.addView(note)
        column.addView(action, LinearLayout.LayoutParams(WRAP_CONTENT, WRAP_CONTENT).apply { marginStart = maxOf(0, indent - dp(12)) })
        rows += {
            val state = store.state(model)
            val lines = mutableListOf(model.about)
            if (!store.hasEnoughMemory(model)) lines += "Máy này ít bộ nhớ, mô hình có thể rất chậm hoặc làm app tự đóng."
            when (state) {
                is State.Downloading -> lines += "Đang tải ${state.percent}%${if (state.note.isEmpty()) "" else ", ${state.note}"}. Tải xong app sẽ tự dùng."
                State.Checking -> lines += "Đang kiểm tra tệp…"
                is State.Failed -> lines += "${state.reason}. Hãy thử lại."
                else -> Unit
            }
            note.text = lines.joinToString("\n")
            action.isVisible = state != State.Checking
            action.text = when (state) {
                is State.Downloading -> "Hủy tải"
                State.Ready -> "Xóa khỏi máy"
                else -> "Tải về (${sizeOf(model.size)})"
            }
        }
        action.setOnClickListener {
            when (store.state(model)) {
                State.Ready, is State.Downloading -> {
                    store.delete(model)
                    onDelete()
                    refresh()
                }
                State.Checking -> Unit
                else -> confirmBig(model) {
                    onDownload(model)
                    onStart()
                    refresh()
                }
            }
        }
    }

    private fun confirmBig(model: TranslationModel, then: () -> Unit) {
        if (model.size < 200_000_000) return then()
        AlertDialog.Builder(context)
            .setMessage("${if (model.listens) "Mô hình nghe tiếng ${model.name}" else model.name} nặng ${sizeOf(model.size)}. Nên dùng Wi-Fi để khỏi tốn dung lượng mạng di động.")
            .setPositiveButton("Tải") { _, _ -> then() }
            .setNegativeButton("Để sau", null)
            .show()
    }

    private fun sizeOf(bytes: Long) = if (bytes >= 1_000_000_000) "%.1f GB".format(Locale.forLanguageTag("vi"), bytes / 1e9) else "${(bytes + 500_000) / 1_000_000} MB"

    /** Hộp chỉ có một phần thì tên hộp là đủ. */
    private fun heading(title: String) = if (parts.size == 1) Unit else column.addView(TextView(context).apply {
        text = title
        textSize = 16f
        setTypeface(typeface, Typeface.BOLD)
        setTextColor(context.getColor(R.color.accent))
        setPadding(0, dp(16), 0, dp(4))
    })

    private fun radio(name: String) = RadioButton(context).apply {
        text = name
        textSize = 16f
        minHeight = dp(48)
        layoutParams = LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT)
        textAlignment = View.TEXT_ALIGNMENT_VIEW_START
    }

    private fun dp(value: Int) = (value * context.resources.displayMetrics.density).toInt()
}
