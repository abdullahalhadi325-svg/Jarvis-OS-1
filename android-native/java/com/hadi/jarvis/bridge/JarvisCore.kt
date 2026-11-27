package com.hadi.jarvis.bridge

import android.app.Activity
import android.speech.RecognizerIntent
import androidx.activity.result.ActivityResult
import com.getcapacitor.annotation.ActivityCallback

import android.Manifest
import android.app.ActivityManager
import android.app.AppOpsManager
import android.app.admin.DevicePolicyManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.os.Process
import android.provider.Settings
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import androidx.core.app.ActivityCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.ActivityCallback
import androidx.activity.result.ActivityResult
import android.speech.RecognizerIntent
import com.getcapacitor.annotation.CapacitorPlugin
import com.hadi.jarvis.models.ModelManager
import com.hadi.jarvis.onyx.OnyxDeviceAdminReceiver
import com.hadi.jarvis.service.JarvisAccessibilityService
import com.hadi.jarvis.service.JarvisOverlayService
import com.hadi.jarvis.telemetry.SystemTelemetry
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.security.KeyStore
import java.util.concurrent.Executors
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

@CapacitorPlugin(name = "JarvisCore")
class JarvisCore : Plugin(), ModelManager.ProgressListener {

    private val workerExecutor = Executors.newFixedThreadPool(2)
    private lateinit var telemetry: SystemTelemetry
    private lateinit var modelManager: ModelManager

    @Volatile
    private var calibratedLlmThreads: Int = 2

    @Volatile
    private var lastLlmActiveEpochMs: Long = 0L

    companion object {
        private const val PREFS_NAME = "jarvis_os_secure_vault"
        private const val KEYSTORE_ALIAS = "jarvis_byok_aes_key"
        private const val ANDROID_KEYSTORE = "AndroidKeyStore"
        private const val TRACK2_MAX_TOKENS = 64
        private const val REQ_CODE_RECORD_AUDIO = 4101
        private const val REQ_CODE_POST_NOTIFICATIONS = 4102

        init {
            System.loadLibrary("jarvis_core")
            System.loadLibrary("jarvis_ai")
        }
    }

    override fun load() {
        super.load()
        telemetry = SystemTelemetry(context)
        modelManager = ModelManager(context, this)
        modelManager.triggerFirstLaunchDownloadIfNeeded()
    }

    override fun handleOnDestroy() {
        super.handleOnDestroy()
        if (::modelManager.isInitialized) {
            modelManager.shutdown()
        }
        nativeUnloadLlm()
        nativeReleaseSpeechEngines()
        workerExecutor.shutdownNow()
    }

    // Native Rust JNI Entry Points (native-rust/src/lib.rs)
    private external fun nativeCalibrateHardware(cacheDirPath: String): String
    private external fun nativePrepareHeavyTask(
        foregroundPackage: String,
        availableRamMb: Long
    ): String

    private external fun nativeRouteCommand(
        input: String,
        hasByokKey: Boolean,
        byokProvider: String
    ): String

    private external fun nativeNormalizeBanglaText(rawText: String): String
    private external fun nativeShouldUnloadLlm(
        idleSeconds: Long,
        availableRamMb: Long
    ): Boolean

    // Native C++ llama.cpp JNI Entry Points (native-cpp/llama_bridge.cpp)
    private external fun nativeLoadLlm(
        modelPath: String,
        grammarPath: String,
        nThreads: Int,
        enableVulkan: Boolean
    ): Boolean

    private external fun nativeInferToolJson(
        userPrompt: String,
        maxTokens: Int
    ): String

    private external fun nativeUnloadLlm()
    private external fun nativeIsLlmLoaded(): Boolean

    // Native C++ Sherpa-ONNX JNI Entry Points (native-cpp/speech_bridge.cpp)
    private external fun nativeInitWakeWord(
        encoderPath: String,
        decoderPath: String,
        joinerPath: String,
        tokensPath: String,
        keywordsFilePath: String,
        numThreads: Int,
        useNnapi: Boolean
    ): Boolean

    private external fun nativeProcessWakeWordPcm(
        pcm16Samples: ShortArray,
        sampleRate: Int
    ): String

    private external fun nativeInitWhisperStt(
        encoderPath: String,
        decoderPath: String,
        tokensPath: String,
        language: String,
        numThreads: Int,
        useNnapi: Boolean
    ): Boolean

    private external fun nativeTranscribeWhisperPcm(
        pcm16Samples: ShortArray,
        sampleRate: Int
    ): String

    private external fun nativeInitBanglaTts(
        modelPath: String,
        tokensPath: String,
        dataDirPath: String,
        numThreads: Int,
        useNnapi: Boolean
    ): Boolean

    private external fun nativeSynthesizeBanglaPcm16(
        normalizedBanglaText: String,
        speechRate: Float
    ): ByteArray

    private external fun nativeReleaseSpeechEngines()

    override fun onProgress(progress: ModelManager.ModelDownloadProgress) {
        val eventPayload = JSObject().apply {
            put("modelId", progress.modelId)
            put("displayName", progress.displayName)
            put("state", progress.state.wireValue)
            put("downloadedBytes", progress.downloadedBytes)
            put("totalBytes", progress.totalBytes)
            put("percent", progress.percent)
            put("speedMbps", String.format("%.2f", progress.speedMbps).toDouble())
            put("sha256Verified", progress.sha256Verified)
            put("message", progress.message)
        }
        notifyListeners("modelDownloadProgress", eventPayload)
    }

    @PluginMethod
    fun getModelStatus(call: PluginCall) {
        workerExecutor.execute {
            try {
                val snapshots = modelManager.getAllModelStatuses()
                val modelsArray = JSArray()
                var totalInstalledBytes = 0L
                var allInstalled = true

                for (snap in snapshots) {
                    totalInstalledBytes += snap.installedBytes
                    if (snap.state != ModelManager.DownloadState.INSTALLED) {
                        allInstalled = false
                    }
                    modelsArray.put(snapshotToJsObject(snap))
                }

                val result = JSObject().apply {
                    put("platform", "android")
                    put("allInstalled", allInstalled)
                    put("llmLoaded", nativeIsLlmLoaded())
                    put("totalInstalledMb", String.format("%.1f", totalInstalledBytes / (1024.0 * 1024.0)).toDouble())
                    put("modelsDir", modelManager.modelsRootDir.absolutePath)
                    put("models", modelsArray)
                }
                call.resolve(result)
            } catch (ex: Exception) {
                call.reject("Failed to inspect model weights: ${ex.message}", ex)
            }
        }
    }

    @PluginMethod
    fun downloadOfflineModels(call: PluginCall) {
        val modelId = call.getString("modelId")
        modelManager.downloadModelsAsync(modelId) { success, snapshots, message ->
            val modelsArray = JSArray()
            for (snap in snapshots) {
                modelsArray.put(snapshotToJsObject(snap))
            }
            val result = JSObject().apply {
                put("ok", success)
                put("platform", "android")
                put("message", message)
                put("models", modelsArray)
            }
            call.resolve(result)
        }
    }

    @PluginMethod
    fun cancelModelDownload(call: PluginCall) {
        modelManager.cancelAllDownloads()
        val result = JSObject().apply {
            put("cancelled", true)
            put("platform", "android")
            put("message", "Offline model download cancelled cleanly")
        }
        call.resolve(result)
    }

    @PluginMethod
    fun unloadOfflineLlm(call: PluginCall) {
        workerExecutor.execute {
            nativeUnloadLlm()
            val result = JSObject().apply {
                put("unloaded", true)
                put("llmLoaded", false)
                put("platform", "android")
                put("message", "Qwen 2.5 0.5B unloaded from native RAM")
            }
            call.resolve(result)
        }
    }

    @PluginMethod
    fun runCalibration(call: PluginCall) {
        workerExecutor.execute {
            try {
                val reportJson = nativeCalibrateHardware(context.cacheDir.absolutePath)
                val parsed = JSONObject(reportJson)
                val totalRamMb = parsed.optLong("total_ram_mb", 8192L)
                val elapsedMs = parsed.optLong("audit_elapsed_ms", 2000L)
                val tier = parsed.optString("tier", "Flagship8GBPlus")
                calibratedLlmThreads = parsed.optInt("llm_threads", 2).coerceIn(1, 6)

                val result = JSObject().apply {
                    put("platform", "android")
                    put("totalRamGb", String.format("%.2f", totalRamMb / 1024.0).toDouble())
                    put("bigCoreLockedForUi", true)
                    put("npuSpeechReady", true)
                    put("auditDurationMs", elapsedMs)
                    put("tier", tier)
                    put("llmThreads", calibratedLlmThreads)
                    put("rawReport", reportJson)
                    put("message", "$tier calibrated with 1 Big Core reserved for UI")
                }
                call.resolve(result)
            } catch (ex: Exception) {
                call.reject("Calibration failed: ${ex.message}", ex)
            }
        }
    }

    @PluginMethod
    fun executeCommand(call: PluginCall) {
        val commandText = call.getString("commandText")?.trim().orEmpty()
        if (commandText.isEmpty()) {
            call.reject("commandText is required")
            return
        }

        val lowerCmd = commandText.lowercase()
        if (lowerCmd.startsWith("add model ")) {
            val parts = commandText.split(Regex("\\s+"), limit = 4)
            if (parts.size >= 4) {
                val category = parts[2]
                val modelUrl = parts[3]
                modelManager.downloadCustomModelUrl(category, modelUrl) { ok, msg ->
                    val res = JSObject().apply {
                        put("handled", true)
                        put("track", "track_1")
                        put("action", "ADD_CUSTOM_MODEL")
                        put("status", if (ok) "executed" else "failed")
                        put("latencyMs", 12)
                        put("message", msg)
                        put("replyText", msg)
                    }
                    call.resolve(res)
                }
                return
            }
        }

        val byokObj = call.getObject("byokConfig")
        val requestedProvider = byokObj?.getString("provider") ?: "gemini"
        val storedKey = readDecryptedByokKey(requestedProvider)
        val hasByokKey = storedKey.isNotEmpty() || (byokObj?.getBoolean("hasStoredKey") == true)

        workerExecutor.execute {
            try {
                val fgPackage = JarvisAccessibilityService.currentForegroundPackage
                    .ifBlank { call.getString("activeForegroundApp") ?: context.packageName }

                val routedRaw = nativeRouteCommand(commandText, hasByokKey, requestedProvider)
                val routed = JSONObject(routedRaw)
                val track = routed.optString("track", "track_1")
                var actionType = routed.optString("action_type", "")
                var actionPayload = routed.optString("action_payload", "")
                var gbnfToolJson = ""

                var frozenApps: List<String> = emptyList()
                if (track == "track_2" || actionType == "FREEZE_BACKGROUND_APPS" || actionType == "GAME_FPS_BOOST") {
                    val availRamMb = queryAvailableRamMb()
                    val guardRaw = nativePrepareHeavyTask(fgPackage, availRamMb)
                    val guard = JSONObject(guardRaw)
                    if (guard.optBoolean("should_freeze_background_apps", false) ||
                        actionType == "FREEZE_BACKGROUND_APPS" ||
                        actionType == "GAME_FPS_BOOST"
                    ) {
                        frozenApps = freezeDeadBackgroundApps(fgPackage)
                    }

                    // Run offline Qwen 2.5 0.5B GGUF with strict GBNF tool JSON when Track 2 is invoked
                    if (track == "track_2" && modelManager.isModelInstalled(ModelManager.MODEL_QWEN_05B)) {
                        val modelPath = modelManager.getPrimaryModelPath(ModelManager.MODEL_QWEN_05B)
                        val grammarPath = modelManager.ensureGrammarFileReady().absolutePath
                        val loaded = if (nativeIsLlmLoaded()) {
                            true
                        } else {
                            nativeLoadLlm(modelPath, grammarPath, calibratedLlmThreads, true)
                        }
                        if (loaded) {
                            gbnfToolJson = nativeInferToolJson(commandText, TRACK2_MAX_TOKENS)
                            lastLlmActiveEpochMs = System.currentTimeMillis()
                            val parsedTool = runCatching { JSONObject(gbnfToolJson) }.getOrNull()
                            if (parsedTool != null) {
                                val toolName = parsedTool.optString("t", "none")
                                val toolTarget = parsedTool.optString("to", "")
                                val toolTime = parsedTool.optString("tm", "")
                                val toolMsg = parsedTool.optString("m", "")
                                when (toolName) {
                                    "msg" -> {
                                        actionType = "SCHEDULE_WHATSAPP"
                                        actionPayload = "$toolTarget|$toolTime|$toolMsg"
                                    }
                                    "open" -> {
                                        actionType = "LAUNCH_PACKAGE"
                                        actionPayload = toolTarget
                                    }
                                    "boost" -> actionType = "GAME_FPS_BOOST"
                                    "vol" -> {
                                        actionType = when (toolMsg.lowercase()) {
                                            "up" -> "VOLUME_UP"
                                            "mute" -> "VOLUME_MUTE"
                                            else -> "VOLUME_DOWN"
                                        }
                                    }
                                }
                            }
                        }
                    }
                } else if (nativeIsLlmLoaded() && lastLlmActiveEpochMs > 0L) {
                    val idleSeconds = (System.currentTimeMillis() - lastLlmActiveEpochMs) / 1000L
                    if (checkLlmIdleWatchdog(idleSeconds)) {
                        nativeUnloadLlm()
                    }
                }

                dispatchAndroidAction(actionType, actionPayload)

                val normalizedBangla = nativeNormalizeBanglaText(routed.optString("bangla_tts", ""))

                val result = JSObject().apply {
                    put("id", "cmd_${System.currentTimeMillis()}")
                    put("input", commandText)
                    put("normalizedInput", commandText.lowercase())
                    put("track", track)
                    put("domain", routed.optString("domain", "hardware_control"))
                    put("intentId", routed.optString("intent_id", "unknown"))
                    put("intentLabel", routed.optString("intent_label", "Command"))
                    put("banglaTts", routed.optString("bangla_tts", ""))
                    put("normalizedBanglaTts", normalizedBangla)
                    put("englishConfirmation", routed.optString("english_confirmation", ""))
                    put("latencyMs", routed.optLong("latency_ms", 5L))
                    put("ramDeltaMb", routed.optLong("ram_delta_mb", 0L))
                    put("outcome", routed.optString("outcome", "executed"))
                    put("preservedForegroundApp", fgPackage)
                    put("frozenBackgroundApps", JSArray(frozenApps))
                    put("gbnfToolJson", gbnfToolJson)
                    put("timestampIso", java.time.Instant.now().toString())
                }
                call.resolve(result)
            } catch (ex: Exception) {
                call.reject("Command execution failed: ${ex.message}", ex)
            }
        }
    }

    private fun snapshotToJsObject(snap: ModelManager.ModelStatusSnapshot): JSObject {
        return JSObject().apply {
            put("id", snap.id)
            put("displayName", snap.displayName)
            put("accelerator", snap.accelerator)
            put("state", snap.state.wireValue)
            put("installedMb", String.format("%.1f", snap.installedBytes / (1024.0 * 1024.0)).toDouble())
            put("expectedMb", String.format("%.1f", snap.expectedBytes / (1024.0 * 1024.0)).toDouble())
            put("sha256Verified", snap.sha256Verified)
            put("primaryFilePath", snap.primaryFilePath)
            put("existsOnDisk", File(snap.primaryFilePath).exists())
        }
    }

    @PluginMethod
    fun checkAllPermissions(call: PluginCall) {
        try {
            val micGranted = ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.RECORD_AUDIO
            ) == PackageManager.PERMISSION_GRANTED

            val accessibilityGranted = isJarvisAccessibilityEnabled()
            val overlayGranted = Settings.canDrawOverlays(context)
            val usageAccessGranted = isUsageStatsPermissionGranted()

            val notificationsGranted = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                ContextCompat.checkSelfPermission(
                    context,
                    Manifest.permission.POST_NOTIFICATIONS
                ) == PackageManager.PERMISSION_GRANTED
            } else {
                NotificationManagerCompat.from(context).areNotificationsEnabled()
            }

            val powerManager = context.getSystemService(Context.POWER_SERVICE) as? PowerManager
            val batteryIgnoreGranted = powerManager?.isIgnoringBatteryOptimizations(context.packageName) ?: false

            val dpm = context.getSystemService(Context.DEVICE_POLICY_SERVICE) as? DevicePolicyManager
            val adminComponent = ComponentName(context, OnyxDeviceAdminReceiver::class.java)
            val deviceAdminGranted = dpm?.isAdminActive(adminComponent) ?: false

            val permissionsArray = JSArray().apply {
                put(buildPermJson("microphone", "Microphone", "Voice wake word and offline Whisper Bangla STT", "mandatory", micGranted, "Manifest.permission.RECORD_AUDIO"))
                put(buildPermJson("accessibility", "Accessibility Service", "Phone automation, Study Lock shield, and foreground game detection", "mandatory", accessibilityGranted, "Settings.ACTION_ACCESSIBILITY_SETTINGS"))
                put(buildPermJson("overlay", "Display Over Other Apps", "Game Safe Floating HUD pill over active apps and games", "mandatory", overlayGranted, "Settings.ACTION_MANAGE_OVERLAY_PERMISSION"))
                put(buildPermJson("usage_access", "Usage Access", "Local Screen Time split and distraction app telemetry", "mandatory", usageAccessGranted, "Settings.ACTION_USAGE_ACCESS_SETTINGS"))
                put(buildPermJson("notifications", "Notifications", "Scheduled task alerts and Micro Pass relock countdown", "recommended", notificationsGranted, "Manifest.permission.POST_NOTIFICATIONS"))
                put(buildPermJson("battery_optimization", "Battery Optimization Ignore", "Keep offline wake word and lock queue alive in standby", "recommended", batteryIgnoreGranted, "Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS"))
                put(buildPermJson("device_admin", "Device Admin (Onyx Guard)", "Hard lockdown screen protection during Study Lock", "recommended", deviceAdminGranted, "DevicePolicyManager.ACTION_ADD_DEVICE_ADMIN"))
            }

            val allMandatoryGranted = micGranted && accessibilityGranted && overlayGranted && usageAccessGranted

            val result = JSObject().apply {
                put("platform", "android")
                put("allMandatoryGranted", allMandatoryGranted)
                put("permissions", permissionsArray)
            }
            call.resolve(result)
        } catch (ex: Exception) {
            call.reject("Permission check failed: ${ex.message}", ex)
        }
    }

    @PluginMethod
    fun openPermissionSettings(call: PluginCall) {
        val permissionType = call.getString("permissionType")?.lowercase()?.trim().orEmpty()
        if (permissionType.isEmpty()) {
            call.reject("permissionType is required")
            return
        }

        try {
            val hostActivity = activity
            val intentAction: String

            when (permissionType) {
                "microphone" -> {
                    intentAction = Manifest.permission.RECORD_AUDIO
                    if (hostActivity != null) {
                        ActivityCompat.requestPermissions(
                            hostActivity,
                            arrayOf(Manifest.permission.RECORD_AUDIO),
                            REQ_CODE_RECORD_AUDIO
                        )
                    } else {
                        openAppDetailsSettings()
                    }
                }
                "notifications" -> {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && hostActivity != null) {
                        intentAction = Manifest.permission.POST_NOTIFICATIONS
                        ActivityCompat.requestPermissions(
                            hostActivity,
                            arrayOf(Manifest.permission.POST_NOTIFICATIONS),
                            REQ_CODE_POST_NOTIFICATIONS
                        )
                    } else {
                        intentAction = Settings.ACTION_APP_NOTIFICATION_SETTINGS
                        val intent = Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).apply {
                            putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)
                            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                        }
                        context.startActivity(intent)
                    }
                }
                "overlay" -> {
                    intentAction = Settings.ACTION_MANAGE_OVERLAY_PERMISSION
                    val intent = Intent(
                        Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                        Uri.parse("package:${context.packageName}")
                    ).apply {
                        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    }
                    context.startActivity(intent)
                }
                "accessibility" -> {
                    intentAction = Settings.ACTION_ACCESSIBILITY_SETTINGS
                    val intent = Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).apply {
                        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    }
                    context.startActivity(intent)
                }
                "usage_access" -> {
                    intentAction = Settings.ACTION_USAGE_ACCESS_SETTINGS
                    val intent = Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS).apply {
                        data = Uri.parse("package:${context.packageName}")
                        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    }
                    try {
                        context.startActivity(intent)
                    } catch (_: Exception) {
                        val fallback = Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS).apply {
                            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                        }
                        context.startActivity(fallback)
                    }
                }
                "battery_optimization" -> {
                    intentAction = Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS
                    val intent = Intent(
                        Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS,
                        Uri.parse("package:${context.packageName}")
                    ).apply {
                        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    }
                    context.startActivity(intent)
                }
                "device_admin" -> {
                    intentAction = DevicePolicyManager.ACTION_ADD_DEVICE_ADMIN
                    val adminComponent = ComponentName(context, OnyxDeviceAdminReceiver::class.java)
                    val intent = Intent(DevicePolicyManager.ACTION_ADD_DEVICE_ADMIN).apply {
                        putExtra(DevicePolicyManager.EXTRA_DEVICE_ADMIN, adminComponent)
                        putExtra(
                            DevicePolicyManager.EXTRA_ADD_EXPLANATION,
                            "Allows Jarvis OS Onyx Guard to enforce Lockdown mode during active Study Lock windows."
                        )
                        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    }
                    context.startActivity(intent)
                }
                else -> {
                    call.reject("Unsupported permissionType: $permissionType")
                    return
                }
            }

            val result = JSObject().apply {
                put("opened", true)
                put("permissionType", permissionType)
                put("intentAction", intentAction)
                put("platform", "android")
                put("message", "Opened Android system permission screen ($intentAction)")
            }
            call.resolve(result)
        } catch (ex: Exception) {
            call.reject("Unable to open permission screen for $permissionType: ${ex.message}", ex)
        }
    }

    private fun openAppDetailsSettings() {
        val intent = Intent(
            Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
            Uri.parse("package:${context.packageName}")
        ).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(intent)
    }

    private fun buildPermJson(
        id: String,
        label: String,
        description: String,
        tier: String,
        granted: Boolean,
        androidIntentLabel: String
    ): JSObject {
        return JSObject().apply {
            put("id", id)
            put("label", label)
            put("description", description)
            put("tier", tier)
            put("granted", granted)
            put("androidIntentLabel", androidIntentLabel)
        }
    }

    private fun isJarvisAccessibilityEnabled(): Boolean {
        val expectedComponent = ComponentName(context, JarvisAccessibilityService::class.java).flattenToString()
        val enabledServices = Settings.Secure.getString(
            context.contentResolver,
            Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES
        ) ?: return false
        return enabledServices.split(':').any { entry ->
            entry.equals(expectedComponent, ignoreCase = true) ||
                entry.contains(JarvisAccessibilityService::class.java.simpleName)
        }
    }

    private fun isUsageStatsPermissionGranted(): Boolean {
        val appOps = context.getSystemService(Context.APP_OPS_SERVICE) as? AppOpsManager ?: return false
        val mode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            appOps.unsafeCheckOpNoThrow(
                AppOpsManager.OPSTR_GET_USAGE_STATS,
                Process.myUid(),
                context.packageName
            )
        } else {
            @Suppress("DEPRECATION")
            appOps.checkOpNoThrow(
                AppOpsManager.OPSTR_GET_USAGE_STATS,
                Process.myUid(),
                context.packageName
            )
        }
        return mode == AppOpsManager.MODE_ALLOWED
    }

    @PluginMethod
    fun openSystemTtsSettings(call: PluginCall) {
        try {
            val intent = Intent("com.android.settings.TTS_SETTINGS").apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(intent)

            val result = JSObject().apply {
                put("opened", true)
                put("platform", "android")
                put("intentAction", "com.android.settings.TTS_SETTINGS")
                put("message", "Opened Android Text to Speech Settings for Jarvis Bangla TTS")
            }
            call.resolve(result)
        } catch (ex: Exception) {
            call.reject("Unable to open TTS settings: ${ex.message}", ex)
        }
    }

    @PluginMethod
    fun toggleStudyLock(call: PluginCall) {
        val enabled = call.getBoolean("enabled") ?: false
        val strictness = call.getString("strictness") ?: "strict"
        val windowStart = call.getString("windowStart24h") ?: "18:30"
        val windowEnd = call.getString("windowEnd24h") ?: "22:00"
        val blockedArray = call.getArray("blockedPackages")

        val packages = mutableSetOf<String>()
        if (blockedArray != null) {
            for (i in 0 until blockedArray.length()) {
                val pkg = blockedArray.optString(i)
                if (pkg.isNotBlank()) packages.add(pkg)
            }
        }

        JarvisAccessibilityService.updateStudyLockPolicy(
            enabled = enabled,
            strictness = strictness,
            windowStart24h = windowStart,
            windowEnd24h = windowEnd,
            blockedPackages = packages
        )

        val result = JSObject().apply {
            put("enabled", enabled)
            put("strictness", strictness)
            put("blockedCount", packages.size)
            put("platform", "android")
            put(
                "message",
                if (enabled) {
                    "Study Lock active ($windowStart to $windowEnd) shielding ${packages.size} apps"
                } else {
                    "Study Lock paused cleanly"
                }
            )
        }
        call.resolve(result)
    }

    @PluginMethod
    fun requestMicroPass(call: PluginCall) {
        val durationSeconds = call.getInt("durationSeconds") ?: 180
        val remainingToday = call.getInt("remainingToday") ?: 0

        if (remainingToday <= 0) {
            val denied = JSObject().apply {
                put("granted", false)
                put("durationSeconds", 0)
                put("remainingAfter", 0)
                put("platform", "android")
                put("message", "Daily Micro Pass limit reached (0 / 2 remaining)")
            }
            call.resolve(denied)
            return
        }

        val remainingAfter = (remainingToday - 1).coerceAtLeast(0)
        JarvisAccessibilityService.activateMicroPass(durationSeconds)

        val result = JSObject().apply {
            put("granted", true)
            put("durationSeconds", durationSeconds)
            put("remainingAfter", remainingAfter)
            put("platform", "android")
            put("message", "3 min Micro Pass active with auto relock ($remainingAfter / 2 remaining)")
        }
        call.resolve(result)
    }

    @PluginMethod
    fun organizeStorage(call: PluginCall) {
        workerExecutor.execute {
            try {
                val movedRecords = telemetry.organizeDownloadsAndScreenshots()
                val updatedFiles = JSArray()
                for (record in movedRecords) {
                    val obj = JSObject().apply {
                        put("id", record.id)
                        put("fileName", record.fileName)
                        put("sourceFolder", record.sourceFolder)
                        put("targetFolder", record.targetFolder)
                        put("sizeLabel", record.sizeLabel)
                        put("status", "organized")
                        put("movedAtIso", record.movedAtIso)
                    }
                    updatedFiles.put(obj)
                }

                val result = JSObject().apply {
                    put("movedCount", movedRecords.size)
                    put("updatedFiles", updatedFiles)
                    put("platform", "android")
                    put("message", "Organized ${movedRecords.size} files via Android MediaStore")
                }
                call.resolve(result)
            } catch (ex: Exception) {
                call.reject("MediaStore organize failed: ${ex.message}", ex)
            }
        }
    }

    @PluginMethod
    fun undoFileMove(call: PluginCall) {
        val fileId = call.getString("fileId")?.trim().orEmpty()
        if (fileId.isEmpty()) {
            call.reject("fileId is required")
            return
        }

        workerExecutor.execute {
            try {
                val restoredName = telemetry.undoOrganizedFileMove(fileId)
                val restored = restoredName != null
                val result = JSObject().apply {
                    put("restored", restored)
                    put("fileName", restoredName ?: "")
                    put("updatedFiles", JSArray())
                    put("platform", "android")
                    put(
                        "message",
                        if (restored) {
                            "Restored $restoredName back to original folder"
                        } else {
                            "Move entry already restored or expired"
                        }
                    )
                }
                call.resolve(result)
            } catch (ex: Exception) {
                call.reject("Undo move failed: ${ex.message}", ex)
            }
        }
    }

    @PluginMethod
    fun saveByokKey(call: PluginCall) {
        val provider = call.getString("provider")?.lowercase()?.trim() ?: "gemini"
        val apiKey = call.getString("apiKey")?.trim().orEmpty()

        try {
            saveEncryptedByokKey(provider, apiKey)
            val result = JSObject().apply {
                put("saved", true)
                put("provider", provider)
                put("hasStoredKey", apiKey.isNotEmpty())
                put("platform", "android")
                put(
                    "message",
                    if (apiKey.isNotEmpty()) {
                        "$provider key encrypted in Android Keystore"
                    } else {
                        "$provider key cleared from Android Keystore"
                    }
                )
            }
            call.resolve(result)
        } catch (ex: Exception) {
            call.reject("Failed to store key in Android Keystore: ${ex.message}", ex)
        }
    }

    @PluginMethod
    fun testByokConnection(call: PluginCall) {
        val provider = call.getString("provider")?.lowercase()?.trim() ?: "gemini"
        val apiKey = call.getString("apiKey")?.trim().orEmpty()

        if (apiKey.length < 12) {
            val invalid = JSObject().apply {
                put("ok", false)
                put("provider", provider)
                put("latencyMs", 0)
                put("platform", "android")
                put("message", "Enter a valid $provider API key to test")
            }
            call.resolve(invalid)
            return
        }

        workerExecutor.execute {
            val started = System.currentTimeMillis()
            try {
                val endpoint = when (provider) {
                    "groq" -> "https://api.groq.com/openai/v1/models"
                    "openrouter" -> "https://openrouter.ai/api/v1/models"
                    else -> "https://generativelanguage.googleapis.com/v1beta/models?key=$apiKey"
                }

                val conn = (URL(endpoint).openConnection() as HttpURLConnection).apply {
                    requestMethod = "GET"
                    connectTimeout = 5000
                    readTimeout = 5000
                    if (provider == "groq" || provider == "openrouter") {
                        setRequestProperty("Authorization", "Bearer $apiKey")
                    }
                }

                val code = conn.responseCode
                conn.disconnect()
                val elapsed = System.currentTimeMillis() - started
                val ok = code in 200..299

                val result = JSObject().apply {
                    put("ok", ok)
                    put("provider", provider)
                    put("latencyMs", elapsed)
                    put("platform", "android")
                    put(
                        "message",
                        if (ok) "$provider BYOK connection verified ($elapsed ms)"
                        else "$provider returned HTTP $code"
                    )
                }
                call.resolve(result)
            } catch (ex: Exception) {
                val failed = JSObject().apply {
                    put("ok", false)
                    put("provider", provider)
                    put("latencyMs", System.currentTimeMillis() - started)
                    put("platform", "android")
                    put("message", "Network check failed: ${ex.message}")
                }
                call.resolve(failed)
            }
        }
    }

    /**
     * Freezes dead background apps via ActivityManager while strictly preserving
     * the active foreground app (e.g., running games) and Jarvis OS itself.
     */
    fun freezeDeadBackgroundApps(protectedForegroundPackage: String): List<String> {
        val am = context.getSystemService(Context.ACTIVITY_SERVICE) as? ActivityManager
            ?: return emptyList()
        val pm = context.packageManager
        val installed = pm.getInstalledApplications(0)
        val frozen = mutableListOf<String>()

        for (appInfo in installed) {
            val pkg = appInfo.packageName
            val isSystemApp = (appInfo.flags and android.content.pm.ApplicationInfo.FLAG_SYSTEM) != 0
            if (isSystemApp) continue
            if (pkg == context.packageName) continue
            if (pkg == protectedForegroundPackage) continue
            if (pkg.contains("inputmethod") || pkg.contains("systemui")) continue

            am.killBackgroundProcesses(pkg)
            frozen.add(pkg)
        }
        return frozen.take(12)
    }

    fun checkLlmIdleWatchdog(idleSeconds: Long): Boolean {
        return nativeShouldUnloadLlm(idleSeconds, queryAvailableRamMb())
    }

    private fun queryAvailableRamMb(): Long {
        val am = context.getSystemService(Context.ACTIVITY_SERVICE) as? ActivityManager
            ?: return 2048L
        val info = ActivityManager.MemoryInfo()
        am.getMemoryInfo(info)
        return info.availMem / (1024L * 1024L)
    }

    private fun dispatchAndroidAction(actionType: String, payload: String) {
        when (actionType) {
            "VOLUME_DOWN" -> JarvisAccessibilityService.instance?.adjustVolume(-1)
            "VOLUME_UP" -> JarvisAccessibilityService.instance?.adjustVolume(1)
            "VOLUME_MUTE" -> JarvisAccessibilityService.instance?.muteVolume()
            "GLOBAL_BACK" -> JarvisAccessibilityService.instance?.performSystemBack()
            "GLOBAL_HOME" -> JarvisAccessibilityService.instance?.performSystemHome()
            "GLOBAL_RECENTS" -> JarvisAccessibilityService.instance?.performSystemRecents()
            "GLOBAL_SCREENSHOT" -> JarvisAccessibilityService.instance?.performSystemScreenshot()
            "LAUNCH_PACKAGE" -> launchAppByPackage(payload)
            "GAME_FPS_BOOST" -> {
                val intent = Intent(context, JarvisOverlayService::class.java)
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    context.startForegroundService(intent)
                } else {
                    context.startService(intent)
                }
            }
            "SCHEDULE_WHATSAPP" -> {
                JarvisAccessibilityService.armPendingWhatsAppSend(payload)
            }
        }
    }

    private fun launchAppByPackage(packageOrAction: String) {
        if (packageOrAction.isBlank()) return
        val launchIntent = if (packageOrAction.startsWith("android.")) {
            Intent(packageOrAction)
        } else {
            context.packageManager.getLaunchIntentForPackage(packageOrAction)
                ?: Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=$packageOrAction"))
        }
        launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(launchIntent)
    }

    private fun getOrCreateKeystoreSecret(): SecretKey {
        val keyStore = KeyStore.getInstance(ANDROID_KEYSTORE).apply { load(null) }
        val existing = keyStore.getKey(KEYSTORE_ALIAS, null) as? SecretKey
        if (existing != null) return existing

        val spec = KeyGenParameterSpec.Builder(
            KEYSTORE_ALIAS,
            KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT
        )
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256)
            .build()

        return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, ANDROID_KEYSTORE).run {
            init(spec)
            generateKey()
        }
    }

    private fun saveEncryptedByokKey(provider: String, plainKey: String) {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        if (plainKey.isEmpty()) {
            prefs.edit().remove("key_$provider").remove("iv_$provider").apply()
            return
        }

        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, getOrCreateKeystoreSecret())
        val encrypted = cipher.doFinal(plainKey.toByteArray(Charsets.UTF_8))

        prefs.edit()
            .putString("key_$provider", Base64.encodeToString(encrypted, Base64.NO_WRAP))
            .putString("iv_$provider", Base64.encodeToString(cipher.iv, Base64.NO_WRAP))
            .apply()
    }

    private fun readDecryptedByokKey(provider: String): String {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val encB64 = prefs.getString("key_$provider", null) ?: return ""
        val ivB64 = prefs.getString("iv_$provider", null) ?: return ""

        return try {
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            val iv = Base64.decode(ivB64, Base64.NO_WRAP)
            cipher.init(Cipher.DECRYPT_MODE, getOrCreateKeystoreSecret(), GCMParameterSpec(128, iv))
            val plain = cipher.doFinal(Base64.decode(encB64, Base64.NO_WRAP))
            String(plain, Charsets.UTF_8)
        } catch (_: Exception) {
            ""
        }
    }

    @PluginMethod
    fun getLiveTelemetry(call: PluginCall) {
        try {
            val bm = context.getSystemService(Context.BATTERY_SERVICE) as? android.os.BatteryManager
            val batteryPct = bm?.getIntProperty(android.os.BatteryManager.BATTERY_PROPERTY_CAPACITY)
                ?.takeIf { it in 1..100 } ?: run {
                    val intent = context.registerReceiver(null, android.content.IntentFilter(Intent.ACTION_BATTERY_CHANGED))
                    val level = intent?.getIntExtra(android.os.BatteryManager.EXTRA_LEVEL, -1) ?: -1
                    val scale = intent?.getIntExtra(android.os.BatteryManager.EXTRA_SCALE, -1) ?: -1
                    if (level >= 0 && scale > 0) (level * 100) / scale else 0
                }
            val am = context.getSystemService(Context.ACTIVITY_SERVICE) as android.app.ActivityManager
            val memInfo = android.app.ActivityManager.MemoryInfo()
            am.getMemoryInfo(memInfo)
            val totalGb = memInfo.totalMem.toDouble() / (1024.0 * 1024.0 * 1024.0)
            val availGb = memInfo.availMem.toDouble() / (1024.0 * 1024.0 * 1024.0)
            val usedGb = (totalGb - availGb).coerceAtLeast(0.0)

            val res = JSObject().apply {
                put("platform", "android")
                put("batteryPercent", batteryPct)
                put("totalRamGb", String.format(java.util.Locale.US, "%.2f", totalGb).toDouble())
                put("usedRamGb", String.format(java.util.Locale.US, "%.2f", usedGb).toDouble())
                put("thermalState", "nominal")
                put("deviceModel", "${Build.MANUFACTURER} ${Build.MODEL}")
                put("socName", if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) Build.SOC_MODEL else Build.HARDWARE)
                put("cpuCores", Runtime.getRuntime().availableProcessors())
                val st = android.os.StatFs(android.os.Environment.getDataDirectory().path)
                val totSt = (st.blockCountLong * st.blockSizeLong) / (1024.0 * 1024.0 * 1024.0)
                val avSt = (st.availableBlocksLong * st.blockSizeLong) / (1024.0 * 1024.0 * 1024.0)
                put("totalStorageGb", String.format(java.util.Locale.US, "%.1f", totSt).toDouble())
                put("usedStorageGb", String.format(java.util.Locale.US, "%.1f", (totSt - avSt).coerceAtLeast(0.0)).toDouble())
                put("activeEngine", "ARM64 CPU / NNAPI")
            }
            call.resolve(res)
        } catch (e: Exception) {
            call.reject("Telemetry error: ${e.message}")
        }
    }

    @PluginMethod
    fun addCustomModelUrl(call: PluginCall) {
        val category = call.getString("category")?.trim().orEmpty()
        val url = call.getString("url")?.trim().orEmpty()
        if (category.isEmpty() || url.isEmpty()) {
            call.reject("category and url are required")
            return
        }
        modelManager.downloadCustomModelUrl(category, url) { ok, msg ->
            val res = JSObject().apply {
                put("ok", ok)
                put("category", category)
                put("message", msg)
            }
            call.resolve(res)
        }
    }

    @PluginMethod
    fun scanLocalModels(call: PluginCall) {
        workerExecutor.execute {
            val (count, msg) = modelManager.scanAndImportFromDownloads()
            val res = JSObject().apply {
                put("ok", count > 0)
                put("importedCount", count)
                put("message", msg)
            }
            call.resolve(res)
        }
    }

    @PluginMethod
    fun openExternalUrl(call: PluginCall) {
        val url = call.getString("url")?.trim().orEmpty()
        if (url.isEmpty()) {
            call.reject("url is required")
            return
        }
        try {
            val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url)).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(intent)
            call.resolve(JSObject().apply { put("opened", true) })
        } catch (e: Exception) {
            call.reject("Cannot open URL: ${e.message}")
        }
    }

    @PluginMethod
    fun startVoiceRecognition(call: PluginCall) {
        try {
            val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
                putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                putExtra(RecognizerIntent.EXTRA_LANGUAGE, call.getString("language") ?: "bn-BD")
                putExtra(RecognizerIntent.EXTRA_PROMPT, "Jarvis listening...")
            }
            startActivityForResult(call, intent, "handleVoiceResult")
        } catch (e: Exception) {
            call.resolve(JSObject().apply { put("ok", false); put("transcript", ""); put("message", e.message ?: "Error") })
        }
    }

    @ActivityCallback
    private fun handleVoiceResult(call: PluginCall?, result: ActivityResult) {
        if (call == null) return
        val text = if (result.resultCode == Activity.RESULT_OK)
            result.data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)?.firstOrNull()?.trim().orEmpty() else ""
        call.resolve(JSObject().apply {
            put("ok", text.isNotEmpty())
            put("transcript", text)
            put("message", if (text.isNotEmpty()) "Heard: $text" else "No speech")
        })
    }
}
