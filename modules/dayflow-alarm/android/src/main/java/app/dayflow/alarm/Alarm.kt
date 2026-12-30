package app.dayflow.alarm

import android.graphics.Color
import org.json.JSONException
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/** One time that something rings. `id` is the activity's. */
data class Alarm(
  val id: String,
  val at: Long,
  val title: String,
  val detail: String,
  val step: String,
  /** It rings a few times if nobody answers. From 1. */
  val round: Int = 1,
  /** It has rung already, and rings again. */
  val isSnoozed: Boolean = false,
) {
  fun write(): String = JSONObject()
    .put("id", id)
    .put("at", at)
    .put("title", title)
    .put("detail", detail)
    .put("step", step)
    .put("round", round)
    .put("isSnoozed", isSnoozed)
    .toString()

  /** The same alarm a few minutes from now. */
  fun later(round: Int) =
    copy(at = System.currentTimeMillis() + SNOOZE_MS, round = round, isSnoozed = true)

  companion object {
    const val RING_MS = 5 * 60_000L
    const val SNOOZE_MS = 5 * 60_000L
    const val ROUNDS = 3

    /** After a restart, one that should have rung longer ago than this is only shown as missed. */
    const val LATE_MS = 10 * 60_000L

    fun read(text: String?): Alarm? = try {
      text?.let { JSONObject(it) }?.let {
        Alarm(
          id = it.getString("id"),
          at = it.getLong("at"),
          title = it.optString("title"),
          detail = it.optString("detail"),
          step = it.optString("step"),
          round = it.optInt("round", 1),
          isSnoozed = it.optBoolean("isSnoozed"),
        )
      }
    } catch (error: JSONException) {
      null
    }
  }
}

/** The words and colours of all alarms. They come from the app, which knows language and theme. */
class Look(text: String?) {
  private val values = JSONObject(text ?: "{}")

  fun word(name: String): String = values.optString(name)

  fun color(name: String): Int =
    Color.parseColor(values.optJSONObject("colors")?.optString(name, FALLBACK) ?: FALLBACK)

  /** For example "Rings again at 06:35". */
  fun ringsAgain(at: Long): String =
    word("again").replace("{time}", SimpleDateFormat("HH:mm", Locale.ROOT).format(Date(at)))

  private companion object {
    const val FALLBACK = "#808080"
  }
}
