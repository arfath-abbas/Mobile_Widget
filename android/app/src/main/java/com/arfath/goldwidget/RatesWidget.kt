package com.arfath.goldwidget

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.view.View
import android.widget.RemoteViews
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.text.NumberFormat
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone

/**
 * Home screen widget showing Bangalore gold (24k/22k/18k) and silver prices per gram.
 *
 * Data comes from rates.json in the GitHub repo (kept fresh by a scheduled GitHub Action).
 * The last good values are cached, so the widget still shows prices when offline.
 */
class RatesWidget : AppWidgetProvider() {

    override fun onUpdate(context: Context, manager: AppWidgetManager, appWidgetIds: IntArray) {
        // Show cached values straight away, then refresh from the network.
        render(context, manager, appWidgetIds, offline = false)

        val pending = goAsync()
        Thread {
            try {
                val ok = fetchAndCache(context)
                render(context, manager, appWidgetIds, offline = !ok)
            } finally {
                pending.finish()
            }
        }.start()
    }

    companion object {
        const val RATES_URL =
            "https://raw.githubusercontent.com/arfath-abbas/Mobile_Widget/main/data/rates.json"
        private const val PREFS = "rates"

        /** Asks every placed widget to refresh. */
        fun refreshAll(context: Context) {
            val manager = AppWidgetManager.getInstance(context)
            val ids = manager.getAppWidgetIds(ComponentName(context, RatesWidget::class.java))
            if (ids.isNotEmpty()) {
                context.sendBroadcast(updateIntent(context, ids))
            }
        }

        private fun updateIntent(context: Context, ids: IntArray) =
            Intent(context, RatesWidget::class.java).apply {
                action = AppWidgetManager.ACTION_APPWIDGET_UPDATE
                putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids)
            }

        /** Downloads rates.json and stores it. Returns false if anything went wrong. */
        private fun fetchAndCache(context: Context): Boolean {
            return try {
                val conn = URL(RATES_URL).openConnection() as HttpURLConnection
                conn.connectTimeout = 15000
                conn.readTimeout = 15000
                try {
                    if (conn.responseCode != 200) return false
                    val body = conn.inputStream.bufferedReader().use { it.readText() }
                    val json = JSONObject(body)
                    context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
                        .putInt("gold24", json.getInt("gold24"))
                        .putInt("gold22", json.getInt("gold22"))
                        .putInt("gold18", json.getInt("gold18"))
                        .putInt("silver", json.getInt("silver"))
                        // Price before the latest move. Falls back to the current price
                        // (no change) if the file does not have it yet.
                        .putInt("prevGold24", json.optInt("prevGold24", json.getInt("gold24")))
                        .putInt("prevGold22", json.optInt("prevGold22", json.getInt("gold22")))
                        .putInt("prevGold18", json.optInt("prevGold18", json.getInt("gold18")))
                        .putInt("prevSilver", json.optInt("prevSilver", json.getInt("silver")))
                        .putString("updatedAt", json.getString("updatedAt"))
                        .apply()
                    true
                } finally {
                    conn.disconnect()
                }
            } catch (e: Exception) {
                false
            }
        }

        private fun render(
            context: Context,
            manager: AppWidgetManager,
            ids: IntArray,
            offline: Boolean,
        ) {
            val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            val hasData = prefs.contains("gold24")
            val money = NumberFormat.getIntegerInstance(Locale("en", "IN"))

            fun price(key: String) =
                if (hasData) "\u20B9" + money.format(prefs.getInt(key, 0)) else "--"

            // Change since the previous price move: green up, red down, grey if unchanged.
            fun delta(key: String, prevKey: String): Pair<String, Int> {
                if (!hasData) return Pair("", R.drawable.pill_same)
                val diff = prefs.getInt(key, 0) - prefs.getInt(prevKey, prefs.getInt(key, 0))
                return when {
                    diff > 0 -> Pair("\u25B2 \u20B9" + money.format(diff), R.drawable.pill_up)
                    diff < 0 -> Pair("\u25BC \u20B9" + money.format(-diff), R.drawable.pill_down)
                    else -> Pair("\u2013 same", R.drawable.pill_same)
                }
            }

            val footer = when {
                !hasData && offline -> context.getString(R.string.no_data_offline)
                !hasData -> context.getString(R.string.loading)
                else -> {
                    val label = formatUpdated(prefs.getString("updatedAt", null))
                    if (offline) context.getString(R.string.offline_prefix, label) else label
                }
            }

            for (id in ids) {
                val views = RemoteViews(context.packageName, R.layout.widget)
                views.setTextViewText(R.id.price_24k, price("gold24"))
                views.setTextViewText(R.id.price_22k, price("gold22"))
                views.setTextViewText(R.id.price_18k, price("gold18"))
                views.setTextViewText(R.id.price_silver, price("silver"))
                views.setTextViewText(R.id.footer, footer)

                for ((viewId, pair) in listOf(
                    R.id.delta_24k to delta("gold24", "prevGold24"),
                    R.id.delta_22k to delta("gold22", "prevGold22"),
                    R.id.delta_18k to delta("gold18", "prevGold18"),
                    R.id.delta_silver to delta("silver", "prevSilver"),
                )) {
                    views.setTextViewText(viewId, pair.first)
                    views.setInt(viewId, "setBackgroundResource", pair.second)
                    // Hide the pill until there is data, so no empty bubble shows.
                    views.setViewVisibility(viewId, if (hasData) View.VISIBLE else View.GONE)
                }

                // Tapping anywhere on the widget refreshes it.
                val tap = PendingIntent.getBroadcast(
                    context,
                    id,
                    updateIntent(context, intArrayOf(id)),
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
                )
                views.setOnClickPendingIntent(R.id.root, tap)

                manager.updateAppWidget(id, views)
            }
        }

        /** Turns "2026-12-05T09:03:53.327Z" into "Updated 5 Dec, 2:33 pm" in India time. */
        private fun formatUpdated(iso: String?): String {
            if (iso == null || iso.length < 19) return ""
            return try {
                val parser = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss", Locale.US)
                parser.timeZone = TimeZone.getTimeZone("UTC")
                val date: Date = parser.parse(iso.substring(0, 19)) ?: return ""
                val out = SimpleDateFormat("d MMM, h:mm a", Locale.ENGLISH)
                out.timeZone = TimeZone.getTimeZone("Asia/Kolkata")
                "Updated " + out.format(date)
            } catch (e: Exception) {
                ""
            }
        }
    }
}
