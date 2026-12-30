package app.dayflow.alarm

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri

/**
 * The alarms that are still to ring, in Android's clock and in a file, because Android forgets
 * them when the phone restarts. The app decides which they are. See `reminder-store.ts`.
 */
object AlarmBook {
  private const val PREFIX = "alarm:"
  private const val LOOK = "look"

  private fun file(context: Context) =
    context.getSharedPreferences("dayflow-alarms", Context.MODE_PRIVATE)

  private fun clock(context: Context) =
    context.getSystemService(Context.ALARM_SERVICE) as AlarmManager

  /** The address makes the intents of two alarms different. */
  fun address(id: String): Uri = Uri.fromParts("dayflow-alarm", id, null)

  private fun ringing(context: Context, id: String) = PendingIntent.getBroadcast(
    context,
    0,
    Intent(context, AlarmReceiver::class.java).setAction(AlarmReceiver.RING).setData(address(id)),
    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
  )

  fun look(context: Context) = Look(file(context).getString(LOOK, null))

  fun setLook(context: Context, look: String) =
    file(context).edit().putString(LOOK, look).apply()

  fun all(context: Context): List<Alarm> = file(context).all.mapNotNull { (key, value) ->
    if (key.startsWith(PREFIX)) Alarm.read(value as? String) else null
  }

  fun find(context: Context, id: String): Alarm? =
    Alarm.read(file(context).getString(PREFIX + id, null))

  /** Replaces the earlier alarm with this ID. */
  fun set(context: Context, alarm: Alarm) {
    file(context).edit().putString(PREFIX + alarm.id, alarm.write()).apply()
    // Tapping the alarm in Android's own clock display opens the app.
    val open = context.packageManager.getLaunchIntentForPackage(context.packageName)?.let {
      PendingIntent.getActivity(context, 0, it, PendingIntent.FLAG_IMMUTABLE)
    }
    clock(context).setAlarmClock(
      AlarmManager.AlarmClockInfo(alarm.at, open),
      ringing(context, alarm.id),
    )
  }

  fun remove(context: Context, id: String) {
    clock(context).cancel(ringing(context, id))
    file(context).edit().remove(PREFIX + id).apply()
  }

  /** After a restart. One that was due a moment ago rings at once. */
  fun setAgain(context: Context) {
    val now = System.currentTimeMillis()
    all(context).forEach { alarm ->
      if (alarm.at > now - Alarm.LATE_MS) {
        set(context, alarm)
      } else {
        remove(context, alarm.id)
        AlarmNotices.showMissed(context, alarm)
      }
    }
  }
}
