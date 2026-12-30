package app.dayflow.alarm

import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.media.AudioManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.lang.ref.WeakReference

/** What the app can do with alarms. Its side is `src/features/reminders/alarm.ts`. */
class AlarmModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("DayflowAlarm")
    Events(ANSWER)

    OnCreate { current = WeakReference(this@AlarmModule) }

    Function("setLook") { look: String ->
      AlarmBook.setLook(context, look)
      AlarmNotices.createChannel(context)
    }

    AsyncFunction("set") { id: String, at: Double, title: String, detail: String, step: String ->
      AlarmBook.set(context, Alarm(id, at.toLong(), title, detail, step))
    }

    AsyncFunction("cancel") { id: String -> AlarmBook.remove(context, id) }

    /** Those that haven't rung yet. */
    AsyncFunction("listSet") {
      AlarmBook.all(context).filter { !it.isSnoozed }.map { it.id }
    }

    AsyncFunction("listUnanswered") {
      AlarmService.unansweredIds(context)
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("stop") { id: String ->
      AlarmService.stop(context, id)
    }.runOnQueue(Queues.MAIN)

    /** The alarm that opened the app, once. */
    Function("takeAnswer") {
      pending.also { pending = null }
    }

    Function("getState") {
      val notifications =
        context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
      val audio = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
      mapOf(
        "canShow" to AlarmNotices.canShow(context),
        "canFillScreen" to (
          Build.VERSION.SDK_INT < Build.VERSION_CODES.UPSIDE_DOWN_CAKE ||
            notifications.canUseFullScreenIntent()
          ),
        "volume" to audio.getStreamVolume(AudioManager.STREAM_ALARM),
      )
    }

    /** Android's page where the user allows an alarm to fill the screen. */
    Function("openFullScreenSettings") {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
        context.startActivity(
          Intent(
            Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT,
            Uri.parse("package:${context.packageName}"),
          ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
        )
      }
    }
  }

  companion object {
    private const val ANSWER = "onAnswer"
    private var current: WeakReference<AlarmModule>? = null

    @Volatile
    private var pending: Map<String, Any>? = null

    /** The app takes it when it opens. If it is open already, it hears of it now. */
    fun answer(id: String, starts: Boolean) {
      pending = mapOf("id" to id, "starts" to starts)
      current?.get()?.sendEvent(ANSWER)
    }
  }
}
