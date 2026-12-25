package vn.thuyetminh.browser

import android.content.Context
import org.json.JSONArray

/** Một mục của core/web/sites.json. */
class Site(val name: String, val about: String, val url: String, val color: String, val narrated: Boolean, val hosts: List<String>, val frames: List<String>) {
    companion object {
        fun all(context: Context): List<Site> = JSONArray(context.assets.open("sites.json").bufferedReader().readText()).let { list ->
            List(list.length()) { i ->
                val site = list.getJSONObject(i)
                fun list(key: String) = site.optJSONArray(key).let { l -> List(l?.length() ?: 0) { l!!.getString(it) } }
                Site(
                    site.getString("name"), site.getString("about"), site.getString("url"), site.getString("color"), site.optBoolean("narrated"),
                    list("hosts"), list("frames"),
                )
            }
        }
    }
}
