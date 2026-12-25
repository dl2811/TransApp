package vn.thuyetminh.browser

import android.net.Uri
import android.webkit.CookieManager
import android.webkit.WebResourceResponse
import java.io.ByteArrayInputStream
import java.net.HttpURLConnection
import java.net.URL

/**
 * Đọc một khoảng byte của tệp video mà trang đang phát, để bộ thuyết minh lấy phần tiếng. Trang khác miền không cho WebView đọc,
 * nên phần gốc đọc hộ, với đúng cookie và trang nguồn mà trình phát dùng.
 */
class RemoteFile(private val userAgent: String) {
    /** Trang đang xem, đặt làm Referer. */
    @Volatile var page = ""

    fun fetch(request: Uri): WebResourceResponse = runCatching {
        val url = URL(request.getQueryParameter("url"))
        val from = request.getQueryParameter("from")!!.toLong()
        val to = request.getQueryParameter("to")!!.toLong()
        require(url.protocol == "https" && from >= 0 && to - from in 1..LIMIT)
        val connection = url.openConnection() as HttpURLConnection
        try {
            connection.connectTimeout = 15_000
            connection.readTimeout = 15_000
            connection.setRequestProperty("Range", "bytes=$from-${to - 1}")
            connection.setRequestProperty("User-Agent", userAgent)
            if (page.isNotEmpty()) connection.setRequestProperty("Referer", page)
            CookieManager.getInstance().getCookie(url.toString())?.let { connection.setRequestProperty("Cookie", it) }
            // Máy chủ bỏ qua Range thì trả cả tệp từ đầu: chỉ dùng được khi cần phần đầu.
            check(connection.responseCode == 206 || (connection.responseCode == 200 && from == 0L)) { "Máy chủ trả mã ${connection.responseCode}" }
            val bytes = connection.inputStream.use { input ->
                val buffer = ByteArray((to - from).toInt())
                var size = 0
                while (size < buffer.size) {
                    val count = input.read(buffer, size, buffer.size - size)
                    if (count < 0) break
                    size += count
                }
                buffer.copyOf(size)
            }
            answer(200, "OK", bytes)
        } finally {
            connection.disconnect()
        }
    }.getOrElse { answer(502, "Bad Gateway", ByteArray(0)) }

    private fun answer(code: Int, reason: String, bytes: ByteArray) =
        WebResourceResponse("application/octet-stream", null, code, reason, emptyMap(), ByteArrayInputStream(bytes))

    private companion object {
        const val LIMIT = 64_000_000L
    }
}
