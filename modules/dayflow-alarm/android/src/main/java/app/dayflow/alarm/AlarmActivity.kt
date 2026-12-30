package app.dayflow.alarm

import android.animation.ObjectAnimator
import android.animation.PropertyValuesHolder
import android.animation.ValueAnimator
import android.app.Activity
import android.app.KeyguardManager
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.media.AudioManager
import android.os.Build
import android.os.Bundle
import android.text.TextUtils
import android.view.Gravity
import android.view.View
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.view.WindowManager
import android.widget.Button
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextClock
import android.widget.TextView
import androidx.core.graphics.ColorUtils
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import java.lang.ref.WeakReference

/**
 * The alarm on the whole screen, also over the lock screen. It is there before the app is, so it
 * is drawn without it. It also opens the app, because the phone may have to be unlocked first.
 */
class AlarmActivity : Activity() {
  /** On its way to the app. The alarm being over mustn't close it before that. */
  private var isLeaving = false

  override fun onCreate(state: Bundle?) {
    super.onCreate(state)
    shown = WeakReference(this)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
      setShowWhenLocked(true)
      setTurnScreenOn(true)
    } else {
      @Suppress("DEPRECATION")
      window.addFlags(
        WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or
          WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON,
      )
    }
    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    volumeControlStream = AudioManager.STREAM_ALARM
    handle(intent)
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    setIntent(intent)
    handle(intent)
  }

  override fun onDestroy() {
    if (shown?.get() === this) shown = null
    super.onDestroy()
  }

  private fun handle(intent: Intent) {
    val id = intent.data?.schemeSpecificPart
    if (id != null && (intent.action == START || intent.action == OPEN)) {
      setContentView(View(this))
      leave(id, intent.action == START)
    } else {
      isLeaving = false
      draw()
    }
  }

  /** Stops the alarm if the user starts the activity, and opens it in the app. */
  private fun leave(id: String, starts: Boolean) {
    isLeaving = true
    if (starts) AlarmService.stop(this, id)
    val open = {
      AlarmModule.answer(id, starts)
      packageManager.getLaunchIntentForPackage(packageName)?.let { startActivity(it) }
      finish()
    }
    val guard = getSystemService(Context.KEYGUARD_SERVICE) as KeyguardManager
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O || !guard.isKeyguardLocked) return open()
    // Once it is on the screen: Android asks for the lock only then.
    window.decorView.post {
      guard.requestDismissKeyguard(
        this,
        object : KeyguardManager.KeyguardDismissCallback() {
          override fun onDismissSucceeded() = open()
          override fun onDismissCancelled() = finish()
          override fun onDismissError() = finish()
        },
      )
    }
  }

  private fun dp(value: Int) = (value * resources.displayMetrics.density).toInt()

  private fun draw() {
    val alarm = AlarmService.current() ?: return finish()
    val look = AlarmBook.look(this)
    val ink = look.color("ink")
    val muted = look.color("muted")
    val page = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER_HORIZONTAL
      background = GradientDrawable(
        GradientDrawable.Orientation.TOP_BOTTOM,
        intArrayOf(look.color("glow"), look.color("canvas"), look.color("canvas")),
      )
    }
    ViewCompat.setOnApplyWindowInsetsListener(page) { view, insets ->
      val bars = insets.getInsets(
        WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout(),
      )
      view.setPadding(dp(24), bars.top + dp(16), dp(24), bars.bottom + dp(24))
      insets
    }
    fun space() = page.addView(View(this), LinearLayout.LayoutParams(1, 0, 1f))

    space()
    page.addView(bell(look), LinearLayout.LayoutParams(dp(164), dp(164)))
    page.addView(
      TextClock(this).apply {
        format12Hour = "HH:mm"
        format24Hour = "HH:mm"
        typeface = Typeface.create("sans-serif-light", Typeface.NORMAL)
        style(80f, ink)
      },
    )
    page.addView(TextView(this).apply {
      text = alarm.title
      typeface = Typeface.DEFAULT_BOLD
      style(28f, ink)
    })
    page.addView(TextView(this).apply {
      text = alarm.detail
      style(17f, muted)
    })
    if (alarm.step != "") {
      page.addView(TextView(this).apply {
        text = alarm.step
        style(17f, ink)
        setPadding(0, dp(12), 0, 0)
      })
    }
    space()
    page.addView(
      button(look.word("start"), look.color("accent"), look.color("onAccent"), 72) {
        leave(alarm.id, true)
      },
    )
    page.addView(
      button(look.word("snooze"), look.color("selected"), ink, 64) {
        AlarmService.snooze(alarm.id)
      },
    )
    page.addView(
      button(look.word("stop"), Color.TRANSPARENT, ink, 56, look.color("line")) {
        AlarmService.stop(this, alarm.id)
      },
    )
    setContentView(page)
  }

  private fun TextView.style(size: Float, color: Int) {
    textSize = size
    setTextColor(color)
    gravity = Gravity.CENTER
    maxLines = 2
    ellipsize = TextUtils.TruncateAt.END
    layoutParams = LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT).apply { topMargin = dp(6) }
  }

  /** A clock in a circle that breathes, unless the phone is set to remove animations. */
  private fun bell(look: Look) = FrameLayout(this).apply {
    val accent = look.color("accent")
    fun circle(size: Int, alpha: Int) = View(context).also {
      it.background = GradientDrawable().apply {
        shape = GradientDrawable.OVAL
        setColor(ColorUtils.setAlphaComponent(accent, alpha))
      }
      addView(it, FrameLayout.LayoutParams(dp(size), dp(size), Gravity.CENTER))
    }
    val halos = listOf(circle(152, 28), circle(122, 52))
    circle(92, 255)
    addView(
      ImageView(context).apply {
        setImageResource(R.drawable.dayflow_alarm)
        setColorFilter(look.color("onAccent"))
      },
      FrameLayout.LayoutParams(dp(48), dp(48), Gravity.CENTER),
    )
    halos.forEachIndexed { index, halo ->
      ObjectAnimator.ofPropertyValuesHolder(
        halo,
        PropertyValuesHolder.ofFloat(View.SCALE_X, 0.9f, 1.06f),
        PropertyValuesHolder.ofFloat(View.SCALE_Y, 0.9f, 1.06f),
      ).apply {
        duration = 900
        startDelay = index * 120L
        repeatCount = ValueAnimator.INFINITE
        repeatMode = ValueAnimator.REVERSE
        if (Build.VERSION.SDK_INT < 26 || ValueAnimator.areAnimatorsEnabled()) start()
      }
    }
  }

  private fun button(
    words: String,
    fill: Int,
    ink: Int,
    height: Int,
    line: Int? = null,
    onTap: () -> Unit,
  ) = Button(this).apply {
    text = words
    textSize = 18f
    isAllCaps = false
    typeface = Typeface.DEFAULT_BOLD
    stateListAnimator = null
    setTextColor(ink)
    background = GradientDrawable().apply {
      setColor(fill)
      cornerRadius = dp(height / 2).toFloat()
      if (line != null) setStroke(dp(1), line)
    }
    layoutParams = LinearLayout.LayoutParams(MATCH_PARENT, dp(height)).apply { topMargin = dp(12) }
    setOnClickListener { onTap() }
  }

  companion object {
    const val SHOW = "app.dayflow.alarm.SHOW"
    const val START = "app.dayflow.alarm.START"
    const val OPEN = "app.dayflow.alarm.OPEN"
    private var shown: WeakReference<AlarmActivity>? = null

    private fun staying() = shown?.get()?.takeUnless { it.isLeaving }

    /** Another alarm rings now. */
    fun refresh() {
      staying()?.draw()
    }

    fun close() {
      staying()?.finish()
    }
  }
}
