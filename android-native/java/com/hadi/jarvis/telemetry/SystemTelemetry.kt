package com.hadi.jarvis.telemetry

import android.app.usage.NetworkStatsManager
import android.app.usage.UsageStatsManager
import android.content.ContentUris
import android.content.ContentValues
import android.content.Context
import android.net.ConnectivityManager
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import java.time.Instant
import java.util.Calendar
import java.util.concurrent.ConcurrentHashMap

data class ScreenTimeSplitReport(
    val productiveMinutes: Int,
    val distractionMinutes: Int,
    val perAppMinutes: Map<String, Int>
)

data class NetworkUsageReport(
    val mobileDataMb: Double,
    val wifiDataGb: Double
)

data class OrganizedFileRecord(
    val id: String,
    val mediaUri: Uri,
    val fileName: String,
    val sourceFolder: String,
    val targetFolder: String,
    val originalRelativePath: String,
    val sizeLabel: String,
    val movedAtIso: String
)

/**
 * Native Android telemetry & storage organizer backed by UsageStatsManager,
 * NetworkStatsManager, and scoped MediaStore with reversible local Undo history.
 */
class SystemTelemetry(private val context: Context) {

    private val undoLedger = ConcurrentHashMap<String, OrganizedFileRecord>()

    private val distractionPackages = setOf(
        "com.facebook.katana",
        "com.google.android.youtube",
        "com.instagram.android",
        "com.dts.freefiremax",
        "com.zhiliaoapp.musically"
    )

    fun queryDailyScreenTimeSplit(): ScreenTimeSplitReport {
        val usm = context.getSystemService(Context.USAGE_STATS_SERVICE) as? UsageStatsManager
            ?: return ScreenTimeSplitReport(0, 0, emptyMap())

        val cal = Calendar.getInstance().apply {
            set(Calendar.HOUR_OF_DAY, 0)
            set(Calendar.MINUTE, 0)
            set(Calendar.SECOND, 0)
            set(Calendar.MILLISECOND, 0)
        }
        val startMs = cal.timeInMillis
        val endMs = System.currentTimeMillis()

        val stats = usm.queryUsageStats(UsageStatsManager.INTERVAL_DAILY, startMs, endMs)
            ?: return ScreenTimeSplitReport(0, 0, emptyMap())

        var productiveMs = 0L
        var distractionMs = 0L
        val perApp = mutableMapOf<String, Int>()

        for (usage in stats) {
            val fgMs = usage.totalTimeInForeground
            if (fgMs < 60_000L) continue
            val mins = (fgMs / 60_000L).toInt()
            perApp[usage.packageName] = (perApp[usage.packageName] ?: 0) + mins

            if (distractionPackages.contains(usage.packageName)) {
                distractionMs += fgMs
            } else {
                productiveMs += fgMs
            }
        }

        return ScreenTimeSplitReport(
            productiveMinutes = (productiveMs / 60_000L).toInt(),
            distractionMinutes = (distractionMs / 60_000L).toInt(),
            perAppMinutes = perApp
        )
    }

    @Suppress("DEPRECATION")
    fun queryDailyNetworkUsage(): NetworkUsageReport {
        val nsm = context.getSystemService(Context.NETWORK_STATS_SERVICE) as? NetworkStatsManager
            ?: return NetworkUsageReport(0.0, 0.0)

        val cal = Calendar.getInstance().apply {
            set(Calendar.HOUR_OF_DAY, 0)
            set(Calendar.MINUTE, 0)
            set(Calendar.SECOND, 0)
            set(Calendar.MILLISECOND, 0)
        }
        val startMs = cal.timeInMillis
        val endMs = System.currentTimeMillis()

        val mobileBytes = try {
            val bucket = nsm.querySummaryForDevice(
                ConnectivityManager.TYPE_MOBILE,
                null,
                startMs,
                endMs
            )
            bucket.rxBytes + bucket.txBytes
        } catch (_: Exception) {
            0L
        }

        val wifiBytes = try {
            val bucket = nsm.querySummaryForDevice(
                ConnectivityManager.TYPE_WIFI,
                null,
                startMs,
                endMs
            )
            bucket.rxBytes + bucket.txBytes
        } catch (_: Exception) {
            0L
        }

        val mobileMb = ((mobileBytes / (1024.0 * 1024.0)) * 10.0).toLong() / 10.0
        val wifiGb = ((wifiBytes / (1024.0 * 1024.0 * 1024.0)) * 100.0).toLong() / 100.0
        return NetworkUsageReport(mobileDataMb = mobileMb, wifiDataGb = wifiGb)
    }

    fun organizeDownloadsAndScreenshots(): List<OrganizedFileRecord> {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            return emptyList()
        }

        val resolver = context.contentResolver
        val moved = mutableListOf<OrganizedFileRecord>()
        val nowIso = Instant.now().toString()

        val queryUri = MediaStore.Downloads.EXTERNAL_CONTENT_URI
        val projection = arrayOf(
            MediaStore.MediaColumns._ID,
            MediaStore.MediaColumns.DISPLAY_NAME,
            MediaStore.MediaColumns.RELATIVE_PATH,
            MediaStore.MediaColumns.SIZE
        )

        resolver.query(queryUri, projection, null, null, null)?.use { cursor ->
            val idIdx = cursor.getColumnIndexOrThrow(MediaStore.MediaColumns._ID)
            val nameIdx = cursor.getColumnIndexOrThrow(MediaStore.MediaColumns.DISPLAY_NAME)
            val pathIdx = cursor.getColumnIndexOrThrow(MediaStore.MediaColumns.RELATIVE_PATH)
            val sizeIdx = cursor.getColumnIndexOrThrow(MediaStore.MediaColumns.SIZE)

            while (cursor.moveToNext()) {
                val id = cursor.getLong(idIdx)
                val name = cursor.getString(nameIdx) ?: continue
                val relPath = cursor.getString(pathIdx) ?: "${Environment.DIRECTORY_DOWNLOADS}/"
                val sizeBytes = cursor.getLong(sizeIdx)

                val targetRelPath = classifyTargetPath(name)
                if (relPath.equals(targetRelPath, ignoreCase = true)) continue

                val itemUri = ContentUris.withAppendedId(queryUri, id)
                val values = ContentValues().apply {
                    put(MediaStore.MediaColumns.RELATIVE_PATH, targetRelPath)
                }

                val updatedRows = resolver.update(itemUri, values, null, null)
                if (updatedRows > 0) {
                    val recordId = "move_$id"
                    val record = OrganizedFileRecord(
                        id = recordId,
                        mediaUri = itemUri,
                        fileName = name,
                        sourceFolder = "Downloads",
                        targetFolder = targetRelPath.trimEnd('/'),
                        originalRelativePath = relPath,
                        sizeLabel = formatFileSize(sizeBytes),
                        movedAtIso = nowIso
                    )
                    undoLedger[recordId] = record
                    moved.add(record)
                }
            }
        }

        return moved
    }

    fun undoOrganizedFileMove(recordId: String): String? {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            return null
        }

        val record = undoLedger.remove(recordId) ?: return null
        val values = ContentValues().apply {
            put(MediaStore.MediaColumns.RELATIVE_PATH, record.originalRelativePath)
        }
        val rows = context.contentResolver.update(record.mediaUri, values, null, null)
        return if (rows > 0) record.fileName else null
    }

    private fun classifyTargetPath(fileName: String): String {
        val lower = fileName.lowercase()
        return when {
            lower.endsWith(".pdf") || lower.endsWith(".docx") || lower.endsWith(".pptx") ->
                "${Environment.DIRECTORY_DOWNLOADS}/Study/"
            lower.contains("receipt") || lower.contains("bkash") || lower.contains("invoice") ->
                "${Environment.DIRECTORY_DOWNLOADS}/Receipts/"
            lower.endsWith(".png") || lower.endsWith(".jpg") || lower.endsWith(".webp") ->
                "${Environment.DIRECTORY_DOWNLOADS}/Screenshots/"
            else ->
                "${Environment.DIRECTORY_DOWNLOADS}/Archive/"
        }
    }

    private fun formatFileSize(bytes: Long): String {
        return if (bytes >= 1024L * 1024L) {
            String.format("%.1f MB", bytes / (1024.0 * 1024.0))
        } else {
            "${(bytes / 1024L).coerceAtLeast(1L)} KB"
        }
    }
}
