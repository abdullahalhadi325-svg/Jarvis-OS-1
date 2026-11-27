package com.hadi.jarvis.service

import android.accessibilityservice.AccessibilityService
import android.content.Context
import android.media.AudioManager
import android.os.Build
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import java.util.Calendar
import java.util.concurrent.atomic.AtomicReference

/**
 * Tracks active foreground package (protecting active games from RAM freezing),
 * enforces Study Lock distraction shields, executes global Android phone controls,
 * and dispatches scheduled WhatsApp sends cleanly.
 */
class JarvisAccessibilityService : AccessibilityService() {

    companion object {
        @Volatile
        var instance: JarvisAccessibilityService? = null

        @Volatile
        var currentForegroundPackage: String = ""

        @Volatile
        private var studyLockEnabled: Boolean = false

        @Volatile
        private var studyStrictness: String = "strict"

        @Volatile
        private var windowStartMinutes: Int = 18 * 60 + 30

        @Volatile
        private var windowEndMinutes: Int = 22 * 60

        @Volatile
        private var blockedPackages: Set<String> = emptySet()

        @Volatile
        private var microPassExpiresAtMs: Long = 0L

        private val pendingWhatsAppPayload = AtomicReference<String?>(null)

        fun updateStudyLockPolicy(
            enabled: Boolean,
            strictness: String,
            windowStart24h: String,
            windowEnd24h: String,
            blockedPackages: Set<String>
        ) {
            this.studyLockEnabled = enabled
            this.studyStrictness = strictness
            this.windowStartMinutes = parseTimeToMinutes(windowStart24h, 18 * 60 + 30)
            this.windowEndMinutes = parseTimeToMinutes(windowEnd24h, 22 * 60)
            this.blockedPackages = blockedPackages
        }

        fun activateMicroPass(durationSeconds: Int) {
            microPassExpiresAtMs = System.currentTimeMillis() + (durationSeconds * 1000L)
        }

        fun armPendingWhatsAppSend(payload: String) {
            pendingWhatsAppPayload.set(payload)
        }

        private fun parseTimeToMinutes(hhmm: String, fallback: Int): Int {
            val parts = hhmm.split(":")
            if (parts.size != 2) return fallback
            val h = parts[0].toIntOrNull() ?: return fallback
            val m = parts[1].toIntOrNull() ?: return fallback
            return (h.coerceIn(0, 23) * 60) + m.coerceIn(0, 59)
        }
    }

    override fun onServiceConnected() {
        super.onServiceConnected()
        instance = this
    }

    override fun onDestroy() {
        if (instance === this) {
            instance = null
        }
        super.onDestroy()
    }

    override fun onInterrupt() {
        // No pending accessibility speech queues to interrupt
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        if (event == null) return
        val pkg = event.packageName?.toString().orEmpty()
        if (pkg.isBlank()) return

        if (event.eventType == AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) {
            currentForegroundPackage = pkg

            if (shouldBlockPackageNow(pkg)) {
                performGlobalAction(GLOBAL_ACTION_HOME)
                return
            }
        }

        if (pkg == "com.whatsapp" && pendingWhatsAppPayload.get() != null) {
            tryTriggerWhatsAppSendButton()
        }
    }

    private fun shouldBlockPackageNow(pkg: String): Boolean {
        if (!studyLockEnabled) return false
        if (pkg == packageName) return false
        if (!blockedPackages.contains(pkg)) return false
        if (System.currentTimeMillis() < microPassExpiresAtMs && studyStrictness != "lockdown") {
            return false
        }

        val now = Calendar.getInstance()
        val currentMinutes = now.get(Calendar.HOUR_OF_DAY) * 60 + now.get(Calendar.MINUTE)
        return if (windowStartMinutes <= windowEndMinutes) {
            currentMinutes in windowStartMinutes..windowEndMinutes
        } else {
            currentMinutes >= windowStartMinutes || currentMinutes <= windowEndMinutes
        }
    }

    private fun tryTriggerWhatsAppSendButton() {
        val root = rootInActiveWindow ?: return
        val sendNodes = root.findAccessibilityNodeInfosByViewId("com.whatsapp:id/send")
            .ifEmpty { root.findAccessibilityNodeInfosByText("Send") }

        for (node in sendNodes) {
            if (node.isClickable && node.isEnabled) {
                val clicked = node.performAction(AccessibilityNodeInfo.ACTION_CLICK)
                if (clicked) {
                    pendingWhatsAppPayload.set(null)
                    break
                }
            }
        }
    }

    fun performSystemBack(): Boolean = performGlobalAction(GLOBAL_ACTION_BACK)

    fun performSystemHome(): Boolean = performGlobalAction(GLOBAL_ACTION_HOME)

    fun performSystemRecents(): Boolean = performGlobalAction(GLOBAL_ACTION_RECENTS)

    fun performSystemScreenshot(): Boolean {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            performGlobalAction(GLOBAL_ACTION_TAKE_SCREENSHOT)
        } else {
            false
        }
    }

    fun adjustVolume(direction: Int) {
        val audio = getSystemService(Context.AUDIO_SERVICE) as? AudioManager ?: return
        val step = if (direction >= 0) AudioManager.ADJUST_RAISE else AudioManager.ADJUST_LOWER
        audio.adjustStreamVolume(AudioManager.STREAM_MUSIC, step, AudioManager.FLAG_SHOW_UI)
    }

    fun muteVolume() {
        val audio = getSystemService(Context.AUDIO_SERVICE) as? AudioManager ?: return
        audio.adjustStreamVolume(
            AudioManager.STREAM_MUSIC,
            AudioManager.ADJUST_MUTE,
            AudioManager.FLAG_SHOW_UI
        )
    }
}
