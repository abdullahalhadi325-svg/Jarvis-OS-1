package com.hadi.jarvis.service

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Intent
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.IBinder
import android.provider.Settings
import android.util.TypedValue
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.widget.LinearLayout
import android.widget.TextView
import kotlin.math.abs

/**
 * Game-safe floating HUD overlay using TYPE_APPLICATION_OVERLAY with FLAG_NOT_FOCUSABLE
 * so foreground games never pause, drop frames, or lose background touch responsiveness.
 */
class JarvisOverlayService : Service() {

    private var windowManager: WindowManager? = null
    private var hudView: View? = null
    private var layoutParams: WindowManager.LayoutParams? = null

    companion object {
        const val ACTION_VOICE_TRIGGER = "com.hadi.jarvis.ACTION_HUD_VOICE_TRIGGER"
        private const val CHANNEL_ID = "jarvis_overlay_hud_channel"
        private const val NOTIFICATION_ID = 4021
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        startOverlayForegroundNotification()
        if (Settings.canDrawOverlays(this)) {
            attachFloatingHud()
        }
    }

    override fun onDestroy() {
        hudView?.let { view ->
            windowManager?.removeView(view)
        }
        hudView = null
        super.onDestroy()
    }

    private fun startOverlayForegroundNotification() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "Jarvis OS Floating HUD",
                NotificationManager.IMPORTANCE_LOW
            )
            val manager = getSystemService(NotificationManager::class.java)
            manager.createNotificationChannel(channel)
        }

        val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            Notification.Builder(this, CHANNEL_ID)
        } else {
            @Suppress("DEPRECATION")
            Notification.Builder(this)
        }

        val notification = builder
            .setContentTitle("Jarvis OS HUD Active")
            .setContentText("Game safe floating voice pill running offline")
            .setSmallIcon(android.R.drawable.ic_btn_speak_now)
            .setOngoing(true)
            .build()

        startForeground(NOTIFICATION_ID, notification)
    }

    private fun dp(value: Float): Int {
        return TypedValue.applyDimension(
            TypedValue.COMPLEX_UNIT_DIP,
            value,
            resources.displayMetrics
        ).toInt()
    }

    private fun attachFloatingHud() {
        windowManager = getSystemService(WINDOW_SERVICE) as WindowManager

        val overlayType = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
        } else {
            @Suppress("DEPRECATION")
            WindowManager.LayoutParams.TYPE_PHONE
        }

        val params = WindowManager.LayoutParams(
            WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.WRAP_CONTENT,
            overlayType,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL or
                WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.CENTER_HORIZONTAL
            x = 0
            y = dp(56f)
        }

        val pillBackground = GradientDrawable().apply {
            setColor(Color.parseColor("#131209"))
            setStroke(dp(1f), Color.parseColor("#272727"))
            cornerRadius = dp(20f).toFloat()
        }

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            background = pillBackground
            setPadding(dp(12f), dp(8f), dp(10f), dp(8f))
        }

        val statusBadge = TextView(this).apply {
            text = "T1 Fast  |  Jarvis"
            setTextColor(Color.parseColor("#06B6D4"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            setPadding(0, 0, dp(10f), 0)
        }

        val micBtn = TextView(this).apply {
            text = "MIC"
            setTextColor(Color.parseColor("#10B981"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
            setPadding(dp(10f), dp(6f), dp(10f), dp(6f))
            background = GradientDrawable().apply {
                setColor(Color.parseColor("#1F1F1F"))
                setStroke(dp(1f), Color.parseColor("#313131"))
                cornerRadius = dp(12f).toFloat()
            }
            setOnClickListener {
                sendBroadcast(Intent(ACTION_VOICE_TRIGGER).setPackage(packageName))
            }
        }

        val closeBtn = TextView(this).apply {
            text = "X"
            setTextColor(Color.parseColor("#A8A8A6"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
            setPadding(dp(10f), dp(6f), dp(8f), dp(6f))
            setOnClickListener {
                stopSelf()
            }
        }

        root.addView(statusBadge)
        root.addView(micBtn)
        root.addView(closeBtn)

        var initialX = 0
        var initialY = 0
        var initialTouchX = 0f
        var initialTouchY = 0f

        root.setOnTouchListener { _, event ->
            when (event.action) {
                MotionEvent.ACTION_DOWN -> {
                    initialX = params.x
                    initialY = params.y
                    initialTouchX = event.rawX
                    initialTouchY = event.rawY
                    true
                }
                MotionEvent.ACTION_MOVE -> {
                    val dx = (event.rawX - initialTouchX).toInt()
                    val dy = (event.rawY - initialTouchY).toInt()
                    if (abs(dx) > 4 || abs(dy) > 4) {
                        params.x = initialX + dx
                        params.y = (initialY + dy).coerceAtLeast(dp(24f))
                        windowManager?.updateViewLayout(root, params)
                    }
                    true
                }
                else -> false
            }
        }

        layoutParams = params
        hudView = root
        windowManager?.addView(root, params)
    }
}
