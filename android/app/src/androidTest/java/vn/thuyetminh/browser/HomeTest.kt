package vn.thuyetminh.browser

import android.view.View
import android.view.ViewGroup
import android.widget.TextView
import androidx.test.ext.junit.rules.ActivityScenarioRule
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

/** Mở app là thấy màn hình chính; bấm một trang thì sang phần xem, bấm nút nhà thì về. */
@RunWith(AndroidJUnit4::class)
class HomeTest {
    @get:Rule
    val screen = ActivityScenarioRule(MainActivity::class.java)

    private fun MainActivity.shown(id: Int) = findViewById<View>(id).visibility == View.VISIBLE

    @Test
    fun opensSiteFromHome() {
        screen.scenario.onActivity {
            assertTrue(it.shown(R.id.start))
            assertTrue(!it.shown(R.id.browser))
            assertEquals("Phiên bản ${BuildConfig.VERSION_NAME}", it.findViewById<TextView>(R.id.version).text)
            assertEquals(Site.all(it).count { site -> site.narrated }, it.findViewById<ViewGroup>(R.id.narrated).childCount)
            assertTrue(it.findViewById<TextView>(R.id.translatorNote).text.isNotEmpty())
            it.findViewById<ViewGroup>(R.id.narrated).getChildAt(0).performClick()
            assertTrue(!it.shown(R.id.start))
            assertTrue(it.shown(R.id.browser))
        }
        Thread.sleep(8000) // chờ bộ thuyết minh chạy và trang mở
        screen.scenario.onActivity {
            assertEquals("Tắt", it.findViewById<TextView>(R.id.narrate).text) // đã tự bật
            it.findViewById<View>(R.id.home).performClick()
            assertTrue(it.shown(R.id.start))
            assertTrue(it.shown(R.id.resume))
        }
    }
}
