package vn.thuyetminh.browser

import android.app.ActivityManager
import android.app.DownloadManager
import android.content.Context
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import androidx.core.content.edit
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.security.MessageDigest
import java.util.concurrent.Executors

/** Một mục của core/web/models.json. */
class TranslationModel(val json: JSONObject) {
    class Part(val name: String, val url: String, val size: Long, val sha256: String)

    val id: String = json.getString("id")
    val name: String = json.getString("name")
    val about: String = json.getString("about")
    val engine: String = json.getString("engine")
    val listens: Boolean = json.optString("task") == "listen" // nghe tiếng nói; còn lại là bộ dịch
    val prompt: String = json.optString("prompt")
    val minMemoryGB: Int = json.optInt("minMemoryGB")
    val parts = json.getJSONArray("files").objects().map { Part(it.getString("name"), it.getString("url"), it.getLong("size"), it.getString("sha256")) }
    val size = parts.sumOf { it.size }
}

private fun JSONArray.objects() = List(length()) { getJSONObject(it) }

/** Tải, kiểm tra và xóa các mô hình dịch. DownloadManager của máy lo việc tải, nên tắt app vẫn tải tiếp. */
class ModelStore(private val context: Context) {
    sealed interface State {
        data object Missing : State
        data class Downloading(val percent: Int, val note: String = "") : State
        data object Checking : State
        data object Ready : State
        data class Failed(val reason: String) : State
    }

    val models: List<TranslationModel> = JSONArray(context.assets.open("models.json").bufferedReader().readText()).objects().map(::TranslationModel)
        .filter { it.engine == "mozilla" || Build.SUPPORTED_64_BIT_ABIS.isNotEmpty() }

    /** Gọi trên luồng chính khi một mô hình vừa dùng được, hoặc vừa bị xóa. */
    var onChange: () -> Unit = {}

    private val root = File(context.getExternalFilesDir(null) ?: context.filesDir, "models")
    private val downloads = context.getSystemService(DownloadManager::class.java)
    private val prefs = context.getSharedPreferences("downloads", Context.MODE_PRIVATE)
    private val main = Handler(Looper.getMainLooper())
    private val worker = Executors.newSingleThreadExecutor()
    private val checking = mutableSetOf<String>()
    private val failures = mutableMapOf<String, String>()

    fun file(model: TranslationModel, part: String) = File(File(root, model.id), part)

    /** Cho WebView ẩn đọc tệp mô hình: "mozilla-en-vi/model.gz". */
    fun served(path: String): File? = models.flatMap { m -> m.parts.map { "${m.id}/${it.name}" to file(m, it.name) } }.firstOrNull { it.first == path }?.second?.takeIf(File::exists)

    fun isReady(model: TranslationModel) = model.parts.all { file(model, it.name).length() == it.size }

    fun hasEnoughMemory(model: TranslationModel): Boolean {
        val info = ActivityManager.MemoryInfo().also(context.getSystemService(ActivityManager::class.java)::getMemoryInfo)
        // Máy "6 GB" chỉ báo khoảng 5,5 GB vì hệ thống giữ lại một phần.
        return info.totalMem >= model.minMemoryGB * 900_000_000L
    }

    fun download(model: TranslationModel) {
        delete(model, quiet = true)
        val folder = File(root, model.id).apply { mkdirs() }
        if (folder.usableSpace < model.size + 300_000_000L) {
            failures[model.id] = "Máy không đủ chỗ trống"
            return
        }
        val ids = model.parts.map { part ->
            downloads.enqueue(
                DownloadManager.Request(Uri.parse(part.url))
                    .setTitle(if (model.listens) "Mô hình nghe tiếng ${model.name}" else "Bộ dịch ${model.name}")
                    .setDestinationUri(Uri.fromFile(File(folder, "${part.name}.part")))
                    .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE),
            )
        }
        prefs.edit { putString(model.id, ids.joinToString(",")) }
    }

    fun delete(model: TranslationModel, quiet: Boolean = false) {
        ids(model).takeIf { it.isNotEmpty() }?.let { downloads.remove(*it) }
        prefs.edit { remove(model.id) }
        failures -= model.id
        File(root, model.id).deleteRecursively()
        if (!quiet) onChange()
    }

    private fun ids(model: TranslationModel) = prefs.getString(model.id, null)?.split(",")?.map(String::toLong)?.toLongArray() ?: LongArray(0)

    /** Hỏi trạng thái; khi vừa tải xong thì tự kiểm tra tệp. Gọi trên luồng chính. */
    fun state(model: TranslationModel): State {
        failures[model.id]?.let { return State.Failed(it) }
        if (model.id in checking) return State.Checking
        val ids = ids(model)
        if (ids.isEmpty()) return if (isReady(model)) State.Ready else State.Missing
        var got = 0L
        var finished = 0
        var note = ""
        downloads.query(DownloadManager.Query().setFilterById(*ids)).use { rows ->
            if (rows.count < ids.size) return fail(model, "Việc tải đã bị hủy")
            val status = rows.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS)
            val soFar = rows.getColumnIndexOrThrow(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR)
            val reason = rows.getColumnIndexOrThrow(DownloadManager.COLUMN_REASON)
            while (rows.moveToNext()) {
                got += rows.getLong(soFar)
                when (rows.getInt(status)) {
                    DownloadManager.STATUS_SUCCESSFUL -> finished++
                    DownloadManager.STATUS_FAILED -> return fail(model, "Tải không được (mã ${rows.getInt(reason)})")
                    DownloadManager.STATUS_PAUSED -> note = "đang chờ mạng"
                }
            }
        }
        if (finished < ids.size) return State.Downloading((got * 100 / model.size).toInt().coerceIn(0, 100), note)
        check(model)
        return State.Checking
    }

    private fun fail(model: TranslationModel, reason: String): State {
        delete(model, quiet = true)
        failures[model.id] = reason
        return State.Failed(reason)
    }

    private fun check(model: TranslationModel) {
        checking += model.id
        worker.execute {
            val good = model.parts.all { part ->
                val from = file(model, "${part.name}.part")
                from.length() == part.size && sha256(from) == part.sha256 && from.renameTo(file(model, part.name))
            }
            main.post {
                checking -= model.id
                if (good) {
                    prefs.edit { remove(model.id) } // không gọi downloads.remove: nó sẽ xóa luôn tệp
                    onChange()
                } else {
                    fail(model, "Tệp tải về bị hỏng")
                }
            }
        }
    }

    private fun sha256(file: File): String {
        val digest = MessageDigest.getInstance("SHA-256")
        file.inputStream().use { input ->
            val buffer = ByteArray(1 shl 20)
            while (true) {
                val count = input.read(buffer)
                if (count < 0) break
                digest.update(buffer, 0, count)
            }
        }
        return digest.digest().joinToString("") { "%02x".format(it) }
    }
}
