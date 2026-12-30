package app.dayflow.alarm

import android.app.Notification
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.util.Log
import androidx.core.app.NotificationChannelCompat
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat

/** What the notification list says about alarms. The tag of a notification is the alarm's ID. */
object AlarmNotices {
  private const val CHANNEL = "alarms"
  const val RINGING = 7101
  private const val SNOOZED = 7102
  private const val MISSED = 7103

  private fun manager(context: Context) = NotificationManagerCompat.from(context)

  fun canShow(context: Context): Boolean =
    manager(context).areNotificationsEnabled() &&
      manager(context).getNotificationChannelCompat(CHANNEL)?.importance !=
      NotificationManagerCompat.IMPORTANCE_NONE

  /** Without a sound of its own, because the service plays it. */
  fun createChannel(context: Context) = manager(context).createNotificationChannel(
    NotificationChannelCompat.Builder(CHANNEL, NotificationManagerCompat.IMPORTANCE_HIGH)
      .setName(AlarmBook.look(context).word("channel").ifEmpty { "Alarms" })
      .setSound(null, null)
      .setVibrationEnabled(false)
      .build(),
  )

  private fun basic(context: Context, look: Look): NotificationCompat.Builder {
    createChannel(context)
    return NotificationCompat.Builder(context, CHANNEL)
      .setSmallIcon(R.drawable.dayflow_alarm)
      .setColor(look.color("accent"))
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
  }

  private fun answer(context: Context, id: String, action: String) = PendingIntent.getBroadcast(
    context,
    0,
    Intent(context, AlarmReceiver::class.java).setAction(action).setData(AlarmBook.address(id)),
    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
  )

  private fun screen(context: Context, id: String, action: String) = PendingIntent.getActivity(
    context,
    0,
    Intent(context, AlarmActivity::class.java)
      .setAction(action)
      .setData(AlarmBook.address(id))
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
  )

  fun ringing(context: Context, alarm: Alarm): Notification {
    val look = AlarmBook.look(context)
    val full = screen(context, alarm.id, AlarmActivity.SHOW)
    return basic(context, look)
      .setContentTitle(alarm.title)
      .setContentText(alarm.detail)
      .setCategory(NotificationCompat.CATEGORY_ALARM)
      .setPriority(NotificationCompat.PRIORITY_MAX)
      .setContentIntent(full)
      .setFullScreenIntent(full, true)
      .setOngoing(true)
      // New phones let the user swipe it away. Nothing would be left to stop the sound with.
      .setDeleteIntent(answer(context, alarm.id, AlarmReceiver.STOP))
      .addAction(0, look.word("stop"), answer(context, alarm.id, AlarmReceiver.STOP))
      .addAction(0, look.word("snoozeShort"), answer(context, alarm.id, AlarmReceiver.SNOOZE))
      .addAction(0, look.word("start"), screen(context, alarm.id, AlarmActivity.START))
      .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
      .build()
  }

  fun showSnoozed(context: Context, alarm: Alarm) {
    val look = AlarmBook.look(context)
    val notice = basic(context, look)
      .setContentTitle(alarm.title)
      .setContentText(look.ringsAgain(alarm.at))
      .setContentIntent(screen(context, alarm.id, AlarmActivity.OPEN))
      .addAction(0, look.word("stop"), answer(context, alarm.id, AlarmReceiver.STOP))
      .setSilent(true)
      .setOngoing(true)
      .build()
    show(context, alarm.id, SNOOZED, notice)
  }

  fun showMissed(context: Context, alarm: Alarm) {
    val look = AlarmBook.look(context)
    val notice = basic(context, look)
      .setContentTitle(look.word("missed"))
      .setContentText(listOf(alarm.title, alarm.detail).filter { it != "" }.joinToString(" · "))
      .setContentIntent(screen(context, alarm.id, AlarmActivity.OPEN))
      .setAutoCancel(true)
      .build()
    show(context, alarm.id, MISSED, notice)
  }

  private fun show(context: Context, id: String, kind: Int, notice: Notification) {
    try {
      manager(context).notify(id, kind, notice)
    } catch (error: SecurityException) {
      Log.w("DayflowAlarm", "Notifications are off", error)
    }
  }

  fun hide(context: Context, id: String) {
    manager(context).cancel(id, SNOOZED)
    manager(context).cancel(id, MISSED)
  }

  fun missedIds(context: Context): List<String> {
    val all = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    return all.activeNotifications.filter { it.id == MISSED }.mapNotNull { it.tag }
  }
}
