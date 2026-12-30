package app.dayflow.alarm

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.util.Log
import androidx.core.content.ContextCompat

/** The time of an alarm, a button of its notification, or a restart of the phone. */
class AlarmReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val id = intent.data?.schemeSpecificPart
    when (intent.action) {
      Intent.ACTION_BOOT_COMPLETED, Intent.ACTION_MY_PACKAGE_REPLACED -> AlarmBook.setAgain(context)
      RING -> if (id != null) ring(context, id)
      STOP -> if (id != null) AlarmService.stop(context, id)
      SNOOZE -> if (id != null) AlarmService.snooze(id)
    }
  }

  private fun ring(context: Context, id: String) {
    val alarm = AlarmBook.find(context, id) ?: return
    AlarmBook.remove(context, id)
    // Without a notification there would be a sound and nothing to stop it with.
    if (!AlarmNotices.canShow(context)) return
    val service = Intent(context, AlarmService::class.java)
      .putExtra(AlarmService.ALARM, alarm.write())
    try {
      ContextCompat.startForegroundService(context, service)
    } catch (error: IllegalStateException) {
      Log.w("DayflowAlarm", "Android didn't let it ring", error)
      AlarmNotices.showMissed(context, alarm)
    }
  }

  companion object {
    const val RING = "app.dayflow.alarm.RING"
    const val STOP = "app.dayflow.alarm.STOP"
    const val SNOOZE = "app.dayflow.alarm.SNOOZE"
  }
}
