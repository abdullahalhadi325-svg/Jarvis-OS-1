package com.hadi.jarvis.tts

import android.media.AudioFormat
import android.speech.tts.SynthesisCallback
import android.speech.tts.SynthesisRequest
import android.speech.tts.TextToSpeech
import android.speech.tts.TextToSpeechService
import java.io.File
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Registers "Jarvis Bangla TTS" as a first-class Android system Text-to-Speech engine
 * backed by the offline C++ Sherpa-ONNX Bangla VITS acoustic synthesizer.
 */
class JarvisBanglaTtsService : TextToSpeechService() {

    private val isAborted = AtomicBoolean(false)
    @Volatile
    private var engineReady = false

    companion object {
        private const val SAMPLE_RATE_HZ = 22050
        private const val CHANNEL_COUNT = 1
        private const val PCM_CHUNK_BYTES = 4096

        init {
            System.loadLibrary("jarvis_ai")
        }
    }

    // Native C++ Sherpa-ONNX VITS JNI interface (native-cpp/speech_bridge.cpp -> libjarvis_ai.so)
    private external fun nativeInitVits(
        modelPath: String,
        tokensPath: String,
        dataDirPath: String
    ): Boolean

    private external fun nativeSynthesizePcm16(
        normalizedBanglaText: String,
        speechRate: Float
    ): ByteArray

    private external fun nativeAbortSynthesis()

    override fun onCreate() {
        super.onCreate()
        val modelRoot = File(filesDir, "models/bangla_vits")
        val modelOnnx = File(modelRoot, "vits-bn.onnx").absolutePath
        val tokensTxt = File(modelRoot, "tokens.txt").absolutePath
        val espeakDir = File(modelRoot, "espeak-ng-data").absolutePath
        engineReady = nativeInitVits(modelOnnx, tokensTxt, espeakDir)
    }

    override fun onIsLanguageAvailable(
        lang: String?,
        country: String?,
        variant: String?
    ): Int {
        val code = lang?.lowercase().orEmpty()
        return when {
            code == "ben" || code == "bn" -> {
                if (country.equals("BGD", ignoreCase = true) || country.equals("BD", ignoreCase = true)) {
                    TextToSpeech.LANG_COUNTRY_AVAILABLE
                } else {
                    TextToSpeech.LANG_AVAILABLE
                }
            }
            code == "eng" || code == "en" -> TextToSpeech.LANG_AVAILABLE
            else -> TextToSpeech.LANG_NOT_SUPPORTED
        }
    }

    override fun onGetLanguage(): Array<String> {
        return arrayOf("ben", "BGD", "")
    }

    override fun onLoadLanguage(
        lang: String?,
        country: String?,
        variant: String?
    ): Int {
        return onIsLanguageAvailable(lang, country, variant)
    }

    override fun onStop() {
        isAborted.set(true)
        nativeAbortSynthesis()
    }

    override fun onSynthesizeText(
        request: SynthesisRequest?,
        callback: SynthesisCallback?
    ) {
        if (request == null || callback == null) return
        val inputText = request.charSequenceText?.toString()?.trim().orEmpty()
        if (inputText.isEmpty() || !engineReady) {
            callback.start(SAMPLE_RATE_HZ, AudioFormat.ENCODING_PCM_16BIT, CHANNEL_COUNT)
            callback.done()
            return
        }

        isAborted.set(false)
        val speechRate = (request.speechRate / 100.0f).coerceIn(0.6f, 1.8f)

        val pcm16Bytes = nativeSynthesizePcm16(inputText, speechRate)
        if (pcm16Bytes.isEmpty() || isAborted.get()) {
            callback.done()
            return
        }

        val startCode = callback.start(
            SAMPLE_RATE_HZ,
            AudioFormat.ENCODING_PCM_16BIT,
            CHANNEL_COUNT
        )
        if (startCode != TextToSpeech.SUCCESS) {
            callback.error()
            return
        }

        var offset = 0
        val maxChunk = callback.maxBufferSize.coerceAtMost(PCM_CHUNK_BYTES)
        while (offset < pcm16Bytes.size && !isAborted.get()) {
            val length = minOf(maxChunk, pcm16Bytes.size - offset)
            val writeStatus = callback.audioAvailable(pcm16Bytes, offset, length)
            if (writeStatus != TextToSpeech.SUCCESS) {
                callback.error()
                return
            }
            offset += length
        }

        callback.done()
    }
}
