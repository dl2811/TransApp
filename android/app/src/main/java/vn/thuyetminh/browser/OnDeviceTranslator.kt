package vn.thuyetminh.browser

import com.google.android.gms.tasks.Tasks
import com.google.mlkit.common.model.DownloadConditions
import com.google.mlkit.nl.translate.TranslateLanguage
import com.google.mlkit.nl.translate.Translation
import com.google.mlkit.nl.translate.Translator
import com.google.mlkit.nl.translate.TranslatorOptions

/** Dịch sang tiếng Việt ngay trên máy bằng ML Kit. Lần đầu dùng một ngôn ngữ thì phải tải bộ dịch của ngôn ngữ đó. */
class OnDeviceTranslator {
    private var translator: Translator? = null
    private var language: String? = null

    fun translate(texts: List<String>, from: String, done: (Result<List<String>>) -> Unit) {
        val source = TranslateLanguage.fromLanguageTag(from)
        if (source == null) {
            done(Result.failure(Exception("Bộ dịch trên máy chưa hỗ trợ ngôn ngữ \"$from\"")))
            return
        }
        if (language != source) {
            translator?.close()
            translator = Translation.getClient(
                TranslatorOptions.Builder().setSourceLanguage(source).setTargetLanguage(TranslateLanguage.VIETNAMESE).build(),
            )
            language = source
        }
        val current = translator!!
        current.downloadModelIfNeeded(DownloadConditions.Builder().build())
            .onSuccessTask { Tasks.whenAllSuccess<String>(texts.map(current::translate)) }
            .addOnSuccessListener { done(Result.success(it)) }
            .addOnFailureListener { done(Result.failure(Exception("Không dịch được, hãy kiểm tra mạng để tải bộ dịch (${it.message})"))) }
    }

    fun close() {
        translator?.close()
        translator = null
        language = null
    }
}
