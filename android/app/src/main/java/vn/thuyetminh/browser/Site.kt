package vn.thuyetminh.browser

import android.content.Context
import org.json.JSONArray

/** Một mục của core/web/sites.json. */
class Site(val name: String, val about: String, val url: String, val color: String, val narrated: Boolean, val hosts: List<String>) {
    companion object {
        fun all(context: Context): List<Site> = JSONArray(context.assets.open("sites.json").bufferedReader().readText()).let { list ->
            List(list.length()) { i ->
                val site = list.getJSONObject(i)
                val hosts = site.optJSONArray("hosts")
                Site(
                    site.getString("name"), site.getString("about"), site.getString("url"), site.getString("color"), site.optBoolean("narrated"),
                    List(hosts?.length() ?: 0) { hosts!!.getString(it) },
                )
            }
        }
    }
}
