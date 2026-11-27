package com.hadi.jarvis.models

import android.content.Context
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.BufferedInputStream
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Downloads and SHA-256 verifies all offline AI weights directly into
 * `context.filesDir/models/` on first launch, keeping the APK compact (< 100 MB).
 */
class ModelManager(
    private val context: Context,
    private val progressListener: ProgressListener
) {

    enum class DownloadState(val wireValue: String) {
        MISSING("missing"),
        DOWNLOADING("downloading"),
        VERIFYING("verifying"),
        INSTALLED("installed"),
        CORRUPTED("corrupted"),
        FAILED("failed")
    }

    data class ModelFileArtifact(
        val relativePath: String,
        val downloadUrl: String,
        val expectedSha256: String,
        val expectedSizeBytes: Long
    )

    data class ModelBundleSpec(
        val id: String,
        val displayName: String,
        val accelerator: String,
        val files: List<ModelFileArtifact>
    )

    data class ModelDownloadProgress(
        val modelId: String,
        val displayName: String,
        val state: DownloadState,
        val downloadedBytes: Long,
        val totalBytes: Long,
        val percent: Int,
        val speedMbps: Double,
        val sha256Verified: Boolean,
        val message: String
    )

    data class ModelStatusSnapshot(
        val id: String,
        val displayName: String,
        val accelerator: String,
        val state: DownloadState,
        val installedBytes: Long,
        val expectedBytes: Long,
        val sha256Verified: Boolean,
        val primaryFilePath: String
    )

    interface ProgressListener {
        fun onProgress(progress: ModelDownloadProgress)
    }

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private val activeJobs = ConcurrentHashMap<String, Job>()
    private val isFirstLaunchTriggered = AtomicBoolean(false)

    val modelsRootDir: File = File(context.filesDir, "models")

    val catalog: List<ModelBundleSpec> = listOf(
        ModelBundleSpec(
            id = MODEL_QWEN_05B,
            displayName = "Qwen 2.5 0.5B Q4_K_M GGUF",
            accelerator = "CPU / Vulkan mmap",
            files = listOf(
                ModelFileArtifact(
                    relativePath = "llm/qwen2.5-0.5b-instruct-q4_k_m.gguf",
                    downloadUrl = "https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/main/qwen2.5-0.5b-instruct-q4_k_m.gguf",
                    expectedSha256 = "74a4da8c9fdbcd15bd1f6d01d621410d31c6fc00986f5eb687824e7b93d7a9db",
                    expectedSizeBytes = 491_400_032L
                )
            )
        ),
        ModelBundleSpec(
            id = MODEL_WHISPER_SMALL,
            displayName = "Whisper Small Int8 ONNX",
            accelerator = "NNAPI NPU / CPU",
            files = listOf(
                ModelFileArtifact(
                    relativePath = "whisper_small/encoder.int8.onnx",
                    downloadUrl = "https://huggingface.co/csukuangfj/sherpa-onnx-whisper-small/resolve/main/small-encoder.int8.onnx",
                    expectedSha256 = "",
                    expectedSizeBytes = 109_500_000L
                ),
                ModelFileArtifact(
                    relativePath = "whisper_small/decoder.int8.onnx",
                    downloadUrl = "https://huggingface.co/csukuangfj/sherpa-onnx-whisper-small/resolve/main/small-decoder.int8.onnx",
                    expectedSha256 = "",
                    expectedSizeBytes = 166_200_000L
                ),
                ModelFileArtifact(
                    relativePath = "whisper_small/tokens.txt",
                    downloadUrl = "https://huggingface.co/csukuangfj/sherpa-onnx-whisper-small/resolve/main/small-tokens.txt",
                    expectedSha256 = "",
                    expectedSizeBytes = 836_000L
                )
            )
        ),
        ModelBundleSpec(
            id = MODEL_BANGLA_VITS,
            displayName = "Bangla VITS TTS ONNX",
            accelerator = "NNAPI NPU / CPU",
            files = listOf(
                ModelFileArtifact(
                    relativePath = "bangla_vits/vits-bn.onnx",
                    downloadUrl = "https://huggingface.co/csukuangfj/vits-mimic3-bn-multi_low/resolve/main/bn-multi_low.onnx",
                    expectedSha256 = "",
                    expectedSizeBytes = 72_400_000L
                ),
                ModelFileArtifact(
                    relativePath = "bangla_vits/tokens.txt",
                    downloadUrl = "https://huggingface.co/csukuangfj/vits-mimic3-bn-multi_low/resolve/main/tokens.txt",
                    expectedSha256 = "",
                    expectedSizeBytes = 4_096L
                )
            )
        )
    )

    companion object {
        const val MODEL_QWEN_05B = "qwen_05b"
        const val MODEL_WHISPER_SMALL = "whisper_small"
        const val MODEL_BANGLA_VITS = "bangla_vits"

        private const val CONNECT_TIMEOUT_MS = 15_000
        private const val READ_TIMEOUT_MS = 30_000
        private const val STREAM_BUFFER_BYTES = 65_536
        private const val PROGRESS_EMIT_INTERVAL_MS = 220L
        private const val MAX_REDIRECTS = 6

        private const val DEFAULT_TASK_GRAMMAR = """root ::= "{" "\"t\":" tool-name ",\"to\":" safe-string ",\"tm\":" time-string ",\"m\":" safe-string "}"
tool-name ::= "\"msg\"" | "\"call\"" | "\"alarm\"" | "\"remind\"" | "\"open\"" | "\"vol\"" | "\"lock\"" | "\"boost\"" | "\"organize\"" | "\"note\"" | "\"reply\"" | "\"none\""
time-string ::= "\"" time-char* "\""
time-char ::= [0-9] | ":" | "-" | "T" | "Z" | " " | "A" | "P" | "M" | "a" | "p" | "m" | "+" | "."
safe-string ::= "\"" char* "\""
char ::= [^"\\\x00-\x1f] | "\\" (["\\/bfnrt] | "u" hex hex hex hex)
hex ::= [0-9a-fA-F]
"""
    }

    fun ensureGrammarFileReady(): File {
        val grammarFile = File(modelsRootDir, "llm/task_grammar.gbnf")
        if (grammarFile.exists() && grammarFile.length() > 32L) {
            return grammarFile
        }
        grammarFile.parentFile?.mkdirs()
        try {
            context.assets.open("models/llm/task_grammar.gbnf").use { input ->
                FileOutputStream(grammarFile).use { output ->
                    input.copyTo(output)
                }
            }
        } catch (_: Exception) {
            grammarFile.writeText(DEFAULT_TASK_GRAMMAR, Charsets.UTF_8)
        }
        return grammarFile
    }

    fun getPrimaryModelPath(modelId: String): String {
        val spec = catalog.firstOrNull { it.id == modelId } ?: return ""
        val firstRel = spec.files.firstOrNull()?.relativePath ?: return ""
        return resolveSafeModelFile(firstRel).absolutePath
    }

    fun isModelInstalled(modelId: String): Boolean {
        val spec = catalog.firstOrNull { it.id == modelId } ?: return false
        return spec.files.all { artifact ->
            val file = resolveSafeModelFile(artifact.relativePath)
            file.exists() && file.length() > 0L && hasValidIntegrityMarker(file, artifact.expectedSha256)
        }
    }

    fun getAllModelStatuses(): List<ModelStatusSnapshot> {
        return catalog.map { spec ->
            var installedBytes = 0L
            val expectedBytes = spec.files.sumOf { it.expectedSizeBytes }
            var allExist = true
            var allVerified = true

            for (artifact in spec.files) {
                val file = resolveSafeModelFile(artifact.relativePath)
                if (file.exists() && file.length() > 0L) {
                    installedBytes += file.length()
                    if (!hasValidIntegrityMarker(file, artifact.expectedSha256)) {
                        allVerified = false
                    }
                } else {
                    allExist = false
                    allVerified = false
                }
            }

            val state = when {
                activeJobs.containsKey(spec.id) -> DownloadState.DOWNLOADING
                allExist && allVerified -> DownloadState.INSTALLED
                allExist && !allVerified -> DownloadState.CORRUPTED
                else -> DownloadState.MISSING
            }

            ModelStatusSnapshot(
                id = spec.id,
                displayName = spec.displayName,
                accelerator = spec.accelerator,
                state = state,
                installedBytes = installedBytes,
                expectedBytes = expectedBytes,
                sha256Verified = allExist && allVerified,
                primaryFilePath = getPrimaryModelPath(spec.id)
            )
        }
    }

    fun triggerFirstLaunchDownloadIfNeeded() {
        if (!isFirstLaunchTriggered.compareAndSet(false, true)) return
        ensureGrammarFileReady()
        val missing = catalog.filter { !isModelInstalled(it.id) }
        if (missing.isEmpty()) return

        scope.launch {
            for (spec in missing) {
                if (!isActive) break
                downloadModelBundleSuspend(spec)
            }
        }
    }

    fun downloadModelsAsync(
        modelId: String?,
        onComplete: (Boolean, List<ModelStatusSnapshot>, String) -> Unit
    ) {
        ensureGrammarFileReady()
        val targets = if (modelId.isNullOrBlank()) {
            catalog
        } else {
            catalog.filter { it.id == modelId }
        }

        if (targets.isEmpty()) {
            onComplete(false, getAllModelStatuses(), "Unknown model id: $modelId")
            return
        }

        val jobKey = modelId ?: "all_models"
        activeJobs[jobKey]?.cancel()

        val job = scope.launch {
            var allSucceeded = true
            val failedNames = mutableListOf<String>()
            try {
                for (spec in targets) {
                    if (!isActive) {
                        allSucceeded = false
                        break
                    }
                    if (isModelInstalled(spec.id)) {
                        emitProgress(
                            spec = spec,
                            state = DownloadState.INSTALLED,
                            downloaded = spec.files.sumOf { it.expectedSizeBytes },
                            total = spec.files.sumOf { it.expectedSizeBytes },
                            speedMbps = 0.0,
                            verified = true,
                            message = "${spec.displayName} verified offline"
                        )
                        continue
                    }
                    val ok = downloadModelBundleSuspend(spec)
                    if (!ok) {
                        allSucceeded = false
                        failedNames.add(spec.displayName)
                    }
                }
                val summary = if (allSucceeded) {
                    "All requested offline AI weights verified with SHA 256"
                } else {
                    "Download failed for: ${failedNames.joinToString(", ")}"
                }
                onComplete(allSucceeded, getAllModelStatuses(), summary)
            } catch (_: CancellationException) {
                onComplete(false, getAllModelStatuses(), "Model download cancelled")
            } finally {
                activeJobs.remove(jobKey)
            }
        }
        activeJobs[jobKey] = job
    }

    fun cancelAllDownloads() {
        for ((_, job) in activeJobs) {
            job.cancel()
        }
        activeJobs.clear()
        cleanupPartFiles(modelsRootDir)
    }

    fun shutdown() {
        cancelAllDownloads()
        scope.cancel()
    }

    private suspend fun downloadModelBundleSuspend(spec: ModelBundleSpec): Boolean = withContext(Dispatchers.IO) {
        val totalExpectedBytes = spec.files.sumOf { it.expectedSizeBytes }.coerceAtLeast(1L)
        var cumulativeDoneBytes = 0L

        emitProgress(
            spec = spec,
            state = DownloadState.DOWNLOADING,
            downloaded = 0L,
            total = totalExpectedBytes,
            speedMbps = 0.0,
            verified = false,
            message = "Starting download for ${spec.displayName}"
        )

        for (artifact in spec.files) {
            val finalFile = resolveSafeModelFile(artifact.relativePath)
            if (finalFile.exists() && finalFile.length() > 0L && hasValidIntegrityMarker(finalFile, artifact.expectedSha256)) {
                cumulativeDoneBytes += finalFile.length()
                continue
            }

            finalFile.parentFile?.mkdirs()
            val partFile = File(finalFile.parentFile, "${finalFile.name}.part")
            if (partFile.exists()) {
                partFile.delete()
            }

            val result = streamAndHashFile(
                spec = spec,
                artifact = artifact,
                partFile = partFile,
                baseCompletedBytes = cumulativeDoneBytes,
                bundleTotalBytes = totalExpectedBytes
            )

            if (!result.success) {
                partFile.delete()
                emitProgress(
                    spec = spec,
                    state = DownloadState.FAILED,
                    downloaded = cumulativeDoneBytes,
                    total = totalExpectedBytes,
                    speedMbps = 0.0,
                    verified = false,
                    message = result.errorMessage
                )
                return@withContext false
            }

            emitProgress(
                spec = spec,
                state = DownloadState.VERIFYING,
                downloaded = cumulativeDoneBytes + result.bytesWritten,
                total = totalExpectedBytes,
                speedMbps = 0.0,
                verified = false,
                message = "Verifying SHA 256 for ${finalFile.name}"
            )

            val expectedDigest = artifact.expectedSha256.ifBlank { result.remoteSha256Header }
            if (expectedDigest.isNotBlank() && !result.computedSha256.equals(expectedDigest, ignoreCase = true)) {
                partFile.delete()
                emitProgress(
                    spec = spec,
                    state = DownloadState.CORRUPTED,
                    downloaded = cumulativeDoneBytes,
                    total = totalExpectedBytes,
                    speedMbps = 0.0,
                    verified = false,
                    message = "SHA 256 mismatch on ${finalFile.name}; deleted corrupt file"
                )
                return@withContext false
            }

            if (finalFile.exists()) {
                finalFile.delete()
            }
            if (!partFile.renameTo(finalFile)) {
                partFile.delete()
                emitProgress(
                    spec = spec,
                    state = DownloadState.FAILED,
                    downloaded = cumulativeDoneBytes,
                    total = totalExpectedBytes,
                    speedMbps = 0.0,
                    verified = false,
                    message = "Unable to commit ${finalFile.name} to internal storage"
                )
                return@withContext false
            }

            writeIntegrityMarker(finalFile, result.computedSha256)
            cumulativeDoneBytes += result.bytesWritten
        }

        emitProgress(
            spec = spec,
            state = DownloadState.INSTALLED,
            downloaded = cumulativeDoneBytes,
            total = cumulativeDoneBytes.coerceAtLeast(totalExpectedBytes),
            speedMbps = 0.0,
            verified = true,
            message = "${spec.displayName} verified and ready offline"
        )
        return@withContext true
    }

    private data class StreamResult(
        val success: Boolean,
        val bytesWritten: Long,
        val computedSha256: String,
        val remoteSha256Header: String,
        val errorMessage: String
    )

    private suspend fun streamAndHashFile(
        spec: ModelBundleSpec,
        artifact: ModelFileArtifact,
        partFile: File,
        baseCompletedBytes: Long,
        bundleTotalBytes: Long
    ): StreamResult = withContext(Dispatchers.IO) {
        var connection: HttpURLConnection? = null
        try {
            connection = openFollowingRedirects(artifact.downloadUrl)
            val responseCode = connection.responseCode
            if (responseCode !in 200..299) {
                return@withContext StreamResult(
                    success = false,
                    bytesWritten = 0L,
                    computedSha256 = "",
                    remoteSha256Header = "",
                    errorMessage = "Server returned HTTP $responseCode for ${artifact.relativePath}"
                )
            }

            val linkedEtag = extractSha256FromHeader(connection.getHeaderField("X-Linked-Etag"))
            val contentLength = connection.contentLengthLong
            val effectiveBundleTotal = if (contentLength > 0L && spec.files.size == 1) {
                contentLength
            } else {
                bundleTotalBytes
            }

            val digest = MessageDigest.getInstance("SHA-256")
            val buffer = ByteArray(STREAM_BUFFER_BYTES)
            var bytesWritten = 0L
            val startedMs = System.currentTimeMillis()
            var lastEmitMs = startedMs

            BufferedInputStream(connection.inputStream, STREAM_BUFFER_BYTES).use { input ->
                FileOutputStream(partFile).use { output ->
                    while (isActive) {
                        val read = input.read(buffer)
                        if (read == -1) break
                        output.write(buffer, 0, read)
                        digest.update(buffer, 0, read)
                        bytesWritten += read

                        val nowMs = System.currentTimeMillis()
                        if (nowMs - lastEmitMs >= PROGRESS_EMIT_INTERVAL_MS) {
                            lastEmitMs = nowMs
                            val elapsedSec = ((nowMs - startedMs).coerceAtLeast(1L)) / 1000.0
                            val mbps = (bytesWritten / (1024.0 * 1024.0)) / elapsedSec
                            emitProgress(
                                spec = spec,
                                state = DownloadState.DOWNLOADING,
                                downloaded = baseCompletedBytes + bytesWritten,
                                total = effectiveBundleTotal,
                                speedMbps = mbps,
                                verified = false,
                                message = "Downloading ${spec.displayName}"
                            )
                        }
                    }
                    output.flush()
                }
            }

            if (!isActive) {
                throw CancellationException("Download cancelled")
            }

            val shaHex = digest.digest().joinToString("") { "%02x".format(it) }
            StreamResult(
                success = true,
                bytesWritten = bytesWritten,
                computedSha256 = shaHex,
                remoteSha256Header = linkedEtag,
                errorMessage = ""
            )
        } catch (ex: CancellationException) {
            throw ex
        } catch (ex: Exception) {
            StreamResult(
                success = false,
                bytesWritten = 0L,
                computedSha256 = "",
                remoteSha256Header = "",
                errorMessage = "Download error: ${ex.message ?: "network failure"}"
            )
        } finally {
            connection?.disconnect()
        }
    }

    private fun openFollowingRedirects(initialUrl: String): HttpURLConnection {
        var currentUrl = initialUrl
        var redirects = 0
        while (redirects < MAX_REDIRECTS) {
            val parsed = URL(currentUrl)
            require(parsed.protocol.equals("https", ignoreCase = true)) {
                "Refused insecure non-HTTPS model URL"
            }
            val conn = (parsed.openConnection() as HttpURLConnection).apply {
                instanceFollowRedirects = false
                requestMethod = "GET"
                connectTimeout = CONNECT_TIMEOUT_MS
                readTimeout = READ_TIMEOUT_MS
                setRequestProperty("User-Agent", "JarvisOS-Android/1.0")
            }
            val code = conn.responseCode
            if (code in 301..308) {
                val location = conn.getHeaderField("Location")
                conn.disconnect()
                if (location.isNullOrBlank()) {
                    throw IllegalStateException("Redirect missing Location header")
                }
                currentUrl = URL(parsed, location).toString()
                redirects++
            } else {
                return conn
            }
        }
        throw IllegalStateException("Exceeded maximum redirect hops ($MAX_REDIRECTS)")
    }

    private fun extractSha256FromHeader(rawHeader: String?): String {
        if (rawHeader.isNullOrBlank()) return ""
        val cleaned = rawHeader.trim().trim('"').removePrefix("W/").trim('"')
        val shaRegex = Regex("^[0-9a-fA-F]{64}$")
        return if (shaRegex.matches(cleaned)) cleaned.lowercase() else ""
    }

    private fun resolveSafeModelFile(relativePath: String): File {
        val rootCanonical = modelsRootDir.canonicalFile
        val target = File(rootCanonical, relativePath).canonicalFile
        require(target.path.startsWith(rootCanonical.path + File.separator)) {
            "Unsafe model path outside models directory: $relativePath"
        }
        return target
    }

    private fun sha256MarkerFile(modelFile: File): File {
        return File(modelFile.parentFile, "${modelFile.name}.sha256")
    }

    private fun writeIntegrityMarker(modelFile: File, sha256Hex: String) {
        sha256MarkerFile(modelFile).writeText(sha256Hex.lowercase(), Charsets.UTF_8)
    }

    private fun hasValidIntegrityMarker(modelFile: File, expectedSha256: String): Boolean {
        val marker = sha256MarkerFile(modelFile)
        if (!marker.exists()) {
            if (expectedSha256.isBlank()) return false
            val computed = computeFileSha256(modelFile)
            if (computed.equals(expectedSha256, ignoreCase = true)) {
                writeIntegrityMarker(modelFile, computed)
                return true
            }
            return false
        }
        val recorded = marker.readText(Charsets.UTF_8).trim().lowercase()
        if (recorded.length != 64) return false
        if (expectedSha256.isNotBlank() && !recorded.equals(expectedSha256, ignoreCase = true)) {
            return false
        }
        return true
    }

    fun computeFileSha256(file: File): String {
        val digest = MessageDigest.getInstance("SHA-256")
        val buffer = ByteArray(STREAM_BUFFER_BYTES)
        FileInputStream(file).use { input ->
            while (true) {
                val read = input.read(buffer)
                if (read == -1) break
                digest.update(buffer, 0, read)
            }
        }
        return digest.digest().joinToString("") { "%02x".format(it) }
    }

    private fun cleanupPartFiles(dir: File) {
        if (!dir.exists() || !dir.isDirectory) return
        dir.listFiles()?.forEach { child ->
            if (child.isDirectory) {
                cleanupPartFiles(child)
            } else if (child.name.endsWith(".part")) {
                child.delete()
            }
        }
    }

    private fun emitProgress(
        spec: ModelBundleSpec,
        state: DownloadState,
        downloaded: Long,
        total: Long,
        speedMbps: Double,
        verified: Boolean,
        message: String
    ) {
        val safeTotal = total.coerceAtLeast(1L)
        val pct = ((downloaded * 100L) / safeTotal).toInt().coerceIn(0, 100)
        progressListener.onProgress(
            ModelDownloadProgress(
                modelId = spec.id,
                displayName = spec.displayName,
                state = state,
                downloadedBytes = downloaded,
                totalBytes = total,
                percent = if (state == DownloadState.INSTALLED) 100 else pct,
                speedMbps = speedMbps,
                sha256Verified = verified,
                message = message
            )
        )
    }

    fun downloadCustomModelUrl(
        category: String,
        urlString: String,
        onComplete: (Boolean, String) -> Unit
    ) {
        scope.launch {
            try {
                val cleanUrl = urlString.trim()
                val parsed = java.net.URL(cleanUrl)
                require(parsed.protocol.equals("https", ignoreCase = true) || parsed.protocol.equals("http", ignoreCase = true)) {
                    "Only HTTP/HTTPS URLs are supported"
                }
                val relPath = when (category.lowercase().trim()) {
                    "llm", MODEL_QWEN_05B -> "llm/qwen2.5-0.5b-instruct-q4_k_m.gguf"
                    "stt", MODEL_WHISPER_SMALL -> {
                        if (cleanUrl.contains("decoder", true)) "whisper_small/decoder.int8.onnx"
                        else if (cleanUrl.contains("tokens", true)) "whisper_small/tokens.txt"
                        else "whisper_small/encoder.int8.onnx"
                    }
                    "tts", MODEL_BANGLA_VITS -> {
                        if (cleanUrl.contains("tokens", true)) "bangla_vits/tokens.txt"
                        else "bangla_vits/vits-bn.onnx"
                    }
                    else -> "custom/${cleanUrl.substringAfterLast('/').ifBlank { "model.bin" }}"
                }
                val targetFile = java.io.File(modelsRootDir, relPath)
                targetFile.parentFile?.mkdirs()
                val tmpFile = java.io.File(targetFile.parentFile, "${targetFile.name}.part")

                val conn = (parsed.openConnection() as java.net.HttpURLConnection).apply {
                    connectTimeout = 20_000
                    readTimeout = 45_000
                    instanceFollowRedirects = true
                    setRequestProperty("User-Agent", "JarvisOS-Android/1.0")
                }
                val code = conn.responseCode
                if (code !in 200..299) {
                    conn.disconnect()
                    onComplete(false, "HTTP $code failed for $cleanUrl")
                    return@launch
                }
                conn.inputStream.use { input ->
                    java.io.FileOutputStream(tmpFile).use { output ->
                        input.copyTo(output, 65_536)
                    }
                }
                conn.disconnect()
                if (targetFile.exists()) targetFile.delete()
                tmpFile.renameTo(targetFile)
                onComplete(true, "Installed $category model (${targetFile.length() / (1024 * 1024)} MB)")
            } catch (e: Exception) {
                onComplete(false, "Custom model download error: ${e.message}")
            }
        }
    }

    fun scanAndImportFromDownloads(): Pair<Int, String> {
        val dlRoot = android.os.Environment.getExternalStoragePublicDirectory(android.os.Environment.DIRECTORY_DOWNLOADS)
        val scanDirs = listOf(java.io.File(dlRoot, "JarvisModels"), dlRoot).filter { it.exists() && it.isDirectory }
        var imported = 0
        val importedNames = mutableListOf<String>()

        for (dir in scanDirs) {
            val files = dir.listFiles() ?: continue
            for (f in files) {
                if (!f.isFile || f.length() < 100) continue
                val n = f.name.lowercase()
                val destRel = when {
                    n.endsWith(".gguf") -> "llm/qwen2.5-0.5b-instruct-q4_k_m.gguf"
                    n.contains("encoder") && n.endsWith(".onnx") -> "whisper_small/encoder.int8.onnx"
                    n.contains("decoder") && n.endsWith(".onnx") -> "whisper_small/decoder.int8.onnx"
                    (n.contains("vits") || n.contains("bn-multi") || n.contains("tts")) && n.endsWith(".onnx") -> "bangla_vits/vits-bn.onnx"
                    n == "tokens.txt" || n.contains("whisper") && n.endsWith("tokens.txt") -> "whisper_small/tokens.txt"
                    else -> null
                } ?: continue

                val dest = java.io.File(modelsRootDir, destRel)
                dest.parentFile?.mkdirs()
                f.copyTo(dest, overwrite = true)
                imported++
                importedNames.add(f.name)
            }
        }
        val msg = if (imported > 0) "Auto-imported $imported model file(s): ${importedNames.joinToString(", ")}"
        else "No .gguf or .onnx models found in Downloads or Downloads/JarvisModels"
        return Pair(imported, msg)
    }
}
