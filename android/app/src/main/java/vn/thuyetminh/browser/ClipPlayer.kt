package vn.thuyetminh.browser

import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioTrack
import android.os.Handler
import android.os.Looper
import android.os.SystemClock

/** Phát từng câu PCM 16 bit, 24 kHz, một kênh. Không xin quyền ưu tiên âm thanh, nên video trong trang vẫn chạy. */
class ClipPlayer {
    private val handler = Handler(Looper.getMainLooper())
    private var track: AudioTrack? = null
    private var pending: Runnable? = null
    private var pendingAt = 0L
    private var pendingLeft = -1L

    fun play(pcm: ByteArray, delaySeconds: Double) {
        if (pcm.isEmpty()) return
        cancelPending()
        val next = AudioTrack.Builder()
            .setAudioAttributes(
                AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build(),
            )
            .setAudioFormat(
                AudioFormat.Builder().setSampleRate(24_000).setEncoding(AudioFormat.ENCODING_PCM_16BIT).setChannelMask(AudioFormat.CHANNEL_OUT_MONO).build(),
            )
            .setTransferMode(AudioTrack.MODE_STATIC)
            .setBufferSizeInBytes(pcm.size)
            .build()
        next.write(pcm, 0, pcm.size)
        // Câu trước vẫn đọc nốt cho tới lúc câu này bắt đầu.
        schedule(Runnable {
            pending = null
            track?.release()
            track = next
            next.play()
        }, (delaySeconds * 1000).toLong())
    }

    private fun schedule(work: Runnable, delay: Long) {
        pending = work
        pendingAt = SystemClock.uptimeMillis() + delay
        handler.postDelayed(work, delay)
    }

    private fun cancelPending() {
        pending?.let(handler::removeCallbacks)
        pending = null
        pendingLeft = -1
    }

    fun pause() {
        track?.takeIf { it.playState == AudioTrack.PLAYSTATE_PLAYING }?.pause()
        pending?.let {
            handler.removeCallbacks(it)
            pendingLeft = maxOf(0, pendingAt - SystemClock.uptimeMillis())
        }
    }

    fun resume() {
        track?.takeIf { it.playState == AudioTrack.PLAYSTATE_PAUSED }?.play()
        val work = pending
        if (work != null && pendingLeft >= 0) {
            val left = pendingLeft
            pendingLeft = -1
            schedule(work, left)
        }
    }

    fun stop() {
        cancelPending()
        track?.release()
        track = null
    }
}
