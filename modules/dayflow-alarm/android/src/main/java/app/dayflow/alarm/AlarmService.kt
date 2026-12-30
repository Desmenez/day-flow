package app.dayflow.alarm

import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.media.MediaPlayer
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.os.VibrationEffect
import android.os.Vibrator
import android.util.Log

/**
 * Rings and vibrates until the user answers. A second alarm in that time waits for the first.
 * Everything here happens on the main thread.
 */
class AlarmService : Service() {
  private val main = Handler(Looper.getMainLooper())
  private var player: MediaPlayer? = null
  private var focus: AudioFocusRequest? = null
  private var wakeLock: PowerManager.WakeLock? = null
  private var ringing: Alarm? = null
  private val waiting = mutableListOf<Alarm>()

  private val sound = AudioAttributes.Builder()
    .setUsage(AudioAttributes.USAGE_ALARM)
    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
    .build()

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onCreate() {
    super.onCreate()
    running = this
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val next = Alarm.read(intent?.getStringExtra(ALARM))
    val current = ringing
    when {
      next == null -> if (current == null) finish()
      current == null || current.id == next.id -> ring(next)
      else -> {
        waiting.removeAll { it.id == next.id }
        waiting.add(next)
        // Android expects this after every start.
        show(current)
      }
    }
    return START_NOT_STICKY
  }

  private fun show(alarm: Alarm) {
    val notice = AlarmNotices.ringing(this, alarm)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
      val type = ServiceInfo.FOREGROUND_SERVICE_TYPE_SYSTEM_EXEMPTED
      startForeground(AlarmNotices.RINGING, notice, type)
    } else {
      startForeground(AlarmNotices.RINGING, notice)
    }
  }

  private fun ring(alarm: Alarm) {
    silence()
    ringing = alarm
    AlarmNotices.hide(this, alarm.id)
    show(alarm)
    AlarmActivity.refresh()
    wakeLock = (getSystemService(Context.POWER_SERVICE) as PowerManager)
      .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "dayflow:alarm")
      .apply { acquire(Alarm.RING_MS + 10_000) }
    play()
    vibrate()
    main.postDelayed({ giveUp(alarm) }, Alarm.RING_MS)
  }

  /** Nobody answered. It tries again a little later, but not for ever. */
  private fun giveUp(alarm: Alarm) {
    if (alarm.round < Alarm.ROUNDS) setLater(alarm.later(alarm.round + 1))
    else AlarmNotices.showMissed(this, alarm)
    goOn()
  }

  private fun setLater(alarm: Alarm) {
    AlarmBook.set(this, alarm)
    AlarmNotices.showSnoozed(this, alarm)
  }

  /** With the next alarm, if one waits. */
  private fun goOn() {
    silence()
    ringing = null
    if (waiting.isEmpty()) finish() else ring(waiting.removeAt(0))
  }

  private fun play() {
    val manager = getSystemService(Context.AUDIO_SERVICE) as AudioManager
    // It would be loud in the ear of someone on the phone. It still vibrates.
    if (manager.mode != AudioManager.MODE_NORMAL) return
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      focus = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT)
        .setAudioAttributes(sound)
        .build()
        .also { manager.requestAudioFocus(it) }
    }
    // The user's own alarm sound may be a file that Dayflow can't read.
    val sounds = listOfNotNull(
      RingtoneManager.getActualDefaultRingtoneUri(this, RingtoneManager.TYPE_ALARM),
      RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM),
      RingtoneManager.getValidRingtoneUri(this),
    )
    player = sounds.firstNotNullOfOrNull { start(it) }
  }

  private fun start(uri: Uri): MediaPlayer? {
    val next = MediaPlayer()
    return try {
      next.setAudioAttributes(sound)
      next.setDataSource(this, uri)
      next.isLooping = true
      next.prepare()
      next.start()
      next
    } catch (error: Exception) {
      Log.w("DayflowAlarm", "This sound can't be played", error)
      next.release()
      null
    }
  }

  @Suppress("DEPRECATION")
  private fun vibrate() {
    val vibrator = getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
    val pattern = longArrayOf(0, 700, 500)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      vibrator.vibrate(VibrationEffect.createWaveform(pattern, 0), sound)
    } else {
      vibrator.vibrate(pattern, 0, sound)
    }
  }

  @Suppress("DEPRECATION")
  private fun silence() {
    main.removeCallbacksAndMessages(null)
    player?.release()
    player = null
    (getSystemService(Context.VIBRATOR_SERVICE) as Vibrator).cancel()
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val manager = getSystemService(Context.AUDIO_SERVICE) as AudioManager
      focus?.let { manager.abandonAudioFocusRequest(it) }
    }
    focus = null
    wakeLock?.let { if (it.isHeld) it.release() }
    wakeLock = null
  }

  @Suppress("DEPRECATION")
  private fun finish() {
    AlarmActivity.close()
    stopForeground(true)
    stopSelf()
  }

  override fun onDestroy() {
    silence()
    if (running === this) running = null
    AlarmActivity.close()
    super.onDestroy()
  }

  companion object {
    const val ALARM = "alarm"
    private var running: AlarmService? = null

    /** The alarm that rings now. */
    fun current(): Alarm? = running?.ringing

    /** Those that rang and weren't answered with "Stop" yet. */
    fun unansweredIds(context: Context): List<String> {
      val snoozed = AlarmBook.all(context).filter { it.isSnoozed }
      val held = running?.let { listOfNotNull(it.ringing) + it.waiting }.orEmpty()
      return (snoozed + held).map { it.id } + AlarmNotices.missedIds(context)
    }

    fun snooze(id: String) {
      val service = running ?: return
      val alarm = service.ringing?.takeIf { it.id == id } ?: return
      // They are there, so it begins to count again.
      service.setLater(alarm.later(1))
      service.goOn()
    }

    /** Ends an alarm that rings, waits or was snoozed, and what the list says about it. */
    fun stop(context: Context, id: String) {
      if (AlarmBook.find(context, id)?.isSnoozed == true) AlarmBook.remove(context, id)
      AlarmNotices.hide(context, id)
      val service = running ?: return
      service.waiting.removeAll { it.id == id }
      if (service.ringing?.id == id) service.goOn()
    }
  }
}
