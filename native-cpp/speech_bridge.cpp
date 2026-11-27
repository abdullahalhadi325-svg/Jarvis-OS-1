// Jarvis OS — Production JNI C++ Bridge for Sherpa-ONNX Speech Stack
// Supports:
//  1. Always-On Wake Word KWS (NNAPI NPU -> CPU fallback)
//  2. Whisper-Small Int8 Bangla/Banglish STT (NNAPI NPU -> CPU fallback)
//  3. MMS / Piper Bangla VITS Offline TTS (NNAPI NPU -> CPU fallback)

#include <jni.h>
#include <android/log.h>

#include <algorithm>
#include <atomic>
#include <cmath>
#include <cstdint>
#include <cstring>
#include <mutex>
#include <string>
#include <vector>

#include "sherpa-onnx/c-api/c-api.h"

namespace {

constexpr const char* LOG_TAG = "JarvisSpeechBridge";

std::mutex g_kws_mutex;
const SherpaOnnxKeywordSpotter* g_kws_spotter = nullptr;
const SherpaOnnxOnlineStream* g_kws_stream = nullptr;

std::mutex g_stt_mutex;
const SherpaOnnxOfflineRecognizer* g_whisper_recognizer = nullptr;

std::mutex g_tts_mutex;
const SherpaOnnxOfflineTts* g_vits_tts = nullptr;
std::atomic<bool> g_tts_abort_requested(false);

std::string jstringToUtf8(JNIEnv* env, jstring value) {
    if (value == nullptr) {
        return "";
    }
    const char* raw = env->GetStringUTFChars(value, nullptr);
    if (raw == nullptr) {
        return "";
    }
    std::string out(raw);
    env->ReleaseStringUTFChars(value, raw);
    return out;
}

std::vector<float> pcm16ToFloat(JNIEnv* env, jshortArray pcm16Array) {
    if (pcm16Array == nullptr) {
        return {};
    }
    const jsize count = env->GetArrayLength(pcm16Array);
    if (count <= 0) {
        return {};
    }
    std::vector<jshort> rawSamples(static_cast<size_t>(count));
    env->GetShortArrayRegion(pcm16Array, 0, count, rawSamples.data());

    std::vector<float> normalized(static_cast<size_t>(count));
    constexpr float kScale = 1.0f / 32768.0f;
    for (jsize i = 0; i < count; ++i) {
        normalized[static_cast<size_t>(i)] = static_cast<float>(rawSamples[static_cast<size_t>(i)]) * kScale;
    }
    return normalized;
}

bool initWakeWordLocked(
    const std::string& encoderPath,
    const std::string& decoderPath,
    const std::string& joinerPath,
    const std::string& tokensPath,
    const std::string& keywordsFilePath,
    int32_t numThreads,
    bool useNnapi
) {
    if (g_kws_stream != nullptr) {
        SherpaOnnxDestroyOnlineStream(g_kws_stream);
        g_kws_stream = nullptr;
    }
    if (g_kws_spotter != nullptr) {
        SherpaOnnxDestroyKeywordSpotter(g_kws_spotter);
        g_kws_spotter = nullptr;
    }

    const int32_t threads = std::clamp<int32_t>(numThreads, 1, 4);

    auto attemptCreate = [&](const char* provider) -> const SherpaOnnxKeywordSpotter* {
        SherpaOnnxKeywordSpotterConfig config;
        std::memset(&config, 0, sizeof(config));

        config.feat_config.sample_rate = 16000;
        config.feat_config.feature_dim = 80;

        config.model_config.transducer.encoder = encoderPath.c_str();
        config.model_config.transducer.decoder = decoderPath.c_str();
        config.model_config.transducer.joiner = joinerPath.c_str();
        config.model_config.tokens = tokensPath.c_str();
        config.model_config.num_threads = threads;
        config.model_config.provider = provider;
        config.model_config.debug = 0;

        config.max_active_paths = 4;
        config.num_trailing_blanks = 1;
        config.keywords_score = 1.5f;
        config.keywords_threshold = 0.25f;
        config.keywords_file = keywordsFilePath.c_str();

        return SherpaOnnxCreateKeywordSpotter(&config);
    };

    if (useNnapi) {
        g_kws_spotter = attemptCreate("nnapi");
        if (g_kws_spotter == nullptr) {
            __android_log_print(ANDROID_LOG_WARN, LOG_TAG, "KWS NNAPI unavailable; falling back to CPU");
        }
    }
    if (g_kws_spotter == nullptr) {
        g_kws_spotter = attemptCreate("cpu");
    }
    if (g_kws_spotter == nullptr) {
        __android_log_print(ANDROID_LOG_ERROR, LOG_TAG, "Failed to initialize Sherpa-ONNX Wake Word KWS");
        return false;
    }

    g_kws_stream = SherpaOnnxCreateKeywordStream(g_kws_spotter);
    if (g_kws_stream == nullptr) {
        SherpaOnnxDestroyKeywordSpotter(g_kws_spotter);
        g_kws_spotter = nullptr;
        return false;
    }

    __android_log_print(ANDROID_LOG_INFO, LOG_TAG, "Wake Word KWS initialized cleanly (threads=%d)", threads);
    return true;
}

bool initWhisperLocked(
    const std::string& encoderPath,
    const std::string& decoderPath,
    const std::string& tokensPath,
    const std::string& language,
    int32_t numThreads,
    bool useNnapi
) {
    if (g_whisper_recognizer != nullptr) {
        SherpaOnnxDestroyOfflineRecognizer(g_whisper_recognizer);
        g_whisper_recognizer = nullptr;
    }

    const int32_t threads = std::clamp<int32_t>(numThreads, 1, 6);
    const std::string langCode = language.empty() ? "bn" : language;

    auto attemptCreate = [&](const char* provider) -> const SherpaOnnxOfflineRecognizer* {
        SherpaOnnxOfflineRecognizerConfig config;
        std::memset(&config, 0, sizeof(config));

        config.feat_config.sample_rate = 16000;
        config.feat_config.feature_dim = 80;

        config.model_config.whisper.encoder = encoderPath.c_str();
        config.model_config.whisper.decoder = decoderPath.c_str();
        config.model_config.whisper.language = langCode.c_str();
        config.model_config.whisper.task = "transcribe";
        config.model_config.whisper.tail_paddings = -1;

        config.model_config.tokens = tokensPath.c_str();
        config.model_config.num_threads = threads;
        config.model_config.provider = provider;
        config.model_config.debug = 0;

        config.decoding_method = "greedy_search";
        config.max_active_paths = 4;

        return SherpaOnnxCreateOfflineRecognizer(&config);
    };

    if (useNnapi) {
        g_whisper_recognizer = attemptCreate("nnapi");
        if (g_whisper_recognizer == nullptr) {
            __android_log_print(ANDROID_LOG_WARN, LOG_TAG, "Whisper-Small NNAPI unavailable; falling back to CPU");
        }
    }
    if (g_whisper_recognizer == nullptr) {
        g_whisper_recognizer = attemptCreate("cpu");
    }
    if (g_whisper_recognizer == nullptr) {
        __android_log_print(ANDROID_LOG_ERROR, LOG_TAG, "Failed to initialize Whisper-Small Int8 STT");
        return false;
    }

    __android_log_print(
        ANDROID_LOG_INFO,
        LOG_TAG,
        "Whisper-Small Int8 STT initialized (lang=%s, threads=%d)",
        langCode.c_str(),
        threads
    );
    return true;
}

bool initBanglaVitsLocked(
    const std::string& modelPath,
    const std::string& tokensPath,
    const std::string& dataDirPath,
    int32_t numThreads,
    bool useNnapi
) {
    if (g_vits_tts != nullptr) {
        SherpaOnnxDestroyOfflineTts(g_vits_tts);
        g_vits_tts = nullptr;
    }

    const int32_t threads = std::clamp<int32_t>(numThreads, 1, 4);

    auto attemptCreate = [&](const char* provider) -> const SherpaOnnxOfflineTts* {
        SherpaOnnxOfflineTtsConfig config;
        std::memset(&config, 0, sizeof(config));

        config.model.vits.model = modelPath.c_str();
        config.model.vits.tokens = tokensPath.c_str();
        config.model.vits.data_dir = dataDirPath.empty() ? "" : dataDirPath.c_str();
        config.model.vits.noise_scale = 0.667f;
        config.model.vits.noise_scale_w = 0.8f;
        config.model.vits.length_scale = 1.0f;

        config.model.num_threads = threads;
        config.model.provider = provider;
        config.model.debug = 0;

        config.max_num_sentences = 2;

        return SherpaOnnxCreateOfflineTts(&config);
    };

    if (useNnapi) {
        g_vits_tts = attemptCreate("nnapi");
        if (g_vits_tts == nullptr) {
            __android_log_print(ANDROID_LOG_WARN, LOG_TAG, "Bangla VITS NNAPI unavailable; falling back to CPU");
        }
    }
    if (g_vits_tts == nullptr) {
        g_vits_tts = attemptCreate("cpu");
    }
    if (g_vits_tts == nullptr) {
        __android_log_print(ANDROID_LOG_ERROR, LOG_TAG, "Failed to initialize Bangla VITS TTS");
        return false;
    }

    __android_log_print(ANDROID_LOG_INFO, LOG_TAG, "Bangla VITS TTS initialized (threads=%d)", threads);
    return true;
}

jbyteArray synthesizeBanglaPcm16Internal(
    JNIEnv* env,
    const std::string& text,
    float speechRate
) {
    if (text.empty()) {
        return env->NewByteArray(0);
    }

    g_tts_abort_requested.store(false, std::memory_order_release);
    std::lock_guard<std::mutex> lock(g_tts_mutex);

    if (g_vits_tts == nullptr || g_tts_abort_requested.load(std::memory_order_acquire)) {
        return env->NewByteArray(0);
    }

    const float clampedRate = std::clamp(speechRate, 0.6f, 1.8f);
    const SherpaOnnxGeneratedAudio* audio = SherpaOnnxOfflineTtsGenerate(
        g_vits_tts,
        text.c_str(),
        0,
        clampedRate
    );

    if (audio == nullptr || audio->samples == nullptr || audio->n <= 0) {
        if (audio != nullptr) {
            SherpaOnnxDestroyOfflineTtsGeneratedAudio(audio);
        }
        return env->NewByteArray(0);
    }

    if (g_tts_abort_requested.load(std::memory_order_acquire)) {
        SherpaOnnxDestroyOfflineTtsGeneratedAudio(audio);
        return env->NewByteArray(0);
    }

    const int32_t sampleCount = audio->n;
    std::vector<int16_t> pcm16(static_cast<size_t>(sampleCount));
    for (int32_t i = 0; i < sampleCount; ++i) {
        const float clamped = std::clamp(audio->samples[i], -1.0f, 1.0f);
        pcm16[static_cast<size_t>(i)] = static_cast<int16_t>(std::lrintf(clamped * 32767.0f));
    }

    SherpaOnnxDestroyOfflineTtsGeneratedAudio(audio);

    const jsize byteLength = static_cast<jsize>(pcm16.size() * sizeof(int16_t));
    jbyteArray outBytes = env->NewByteArray(byteLength);
    if (outBytes != nullptr) {
        env->SetByteArrayRegion(
            outBytes,
            0,
            byteLength,
            reinterpret_cast<const jbyte*>(pcm16.data())
        );
    }
    return outBytes;
}

}  // namespace

extern "C" {

JNIEXPORT jboolean JNICALL
Java_com_hadi_jarvis_bridge_JarvisCore_nativeInitWakeWord(
    JNIEnv* env,
    jobject /* thiz */,
    jstring jEncoderPath,
    jstring jDecoderPath,
    jstring jJoinerPath,
    jstring jTokensPath,
    jstring jKeywordsFilePath,
    jint numThreads,
    jboolean useNnapi
) {
    std::lock_guard<std::mutex> lock(g_kws_mutex);
    const bool ok = initWakeWordLocked(
        jstringToUtf8(env, jEncoderPath),
        jstringToUtf8(env, jDecoderPath),
        jstringToUtf8(env, jJoinerPath),
        jstringToUtf8(env, jTokensPath),
        jstringToUtf8(env, jKeywordsFilePath),
        static_cast<int32_t>(numThreads),
        useNnapi == JNI_TRUE
    );
    return ok ? JNI_TRUE : JNI_FALSE;
}

JNIEXPORT jstring JNICALL
Java_com_hadi_jarvis_bridge_JarvisCore_nativeProcessWakeWordPcm(
    JNIEnv* env,
    jobject /* thiz */,
    jshortArray pcm16Samples,
    jint sampleRate
) {
    std::vector<float> samples = pcm16ToFloat(env, pcm16Samples);
    if (samples.empty()) {
        return env->NewStringUTF("");
    }

    std::lock_guard<std::mutex> lock(g_kws_mutex);
    if (g_kws_spotter == nullptr || g_kws_stream == nullptr) {
        return env->NewStringUTF("");
    }

    SherpaOnnxOnlineStreamAcceptWaveform(
        g_kws_stream,
        static_cast<int32_t>(sampleRate),
        samples.data(),
        static_cast<int32_t>(samples.size())
    );

    while (SherpaOnnxIsKeywordStreamReady(g_kws_spotter, g_kws_stream)) {
        SherpaOnnxDecodeKeywordStream(g_kws_spotter, g_kws_stream);
    }

    const SherpaOnnxKeywordResult* result = SherpaOnnxGetKeywordResult(g_kws_spotter, g_kws_stream);
    std::string detectedKeyword;
    if (result != nullptr && result->keyword != nullptr && result->keyword[0] != '\0') {
        detectedKeyword = result->keyword;
        SherpaOnnxResetKeywordStream(g_kws_spotter, g_kws_stream);
    }
    if (result != nullptr) {
        SherpaOnnxDestroyKeywordResult(result);
    }

    return env->NewStringUTF(detectedKeyword.c_str());
}

JNIEXPORT jboolean JNICALL
Java_com_hadi_jarvis_bridge_JarvisCore_nativeInitWhisperStt(
    JNIEnv* env,
    jobject /* thiz */,
    jstring jEncoderPath,
    jstring jDecoderPath,
    jstring jTokensPath,
    jstring jLanguage,
    jint numThreads,
    jboolean useNnapi
) {
    std::lock_guard<std::mutex> lock(g_stt_mutex);
    const bool ok = initWhisperLocked(
        jstringToUtf8(env, jEncoderPath),
        jstringToUtf8(env, jDecoderPath),
        jstringToUtf8(env, jTokensPath),
        jstringToUtf8(env, jLanguage),
        static_cast<int32_t>(numThreads),
        useNnapi == JNI_TRUE
    );
    return ok ? JNI_TRUE : JNI_FALSE;
}

JNIEXPORT jstring JNICALL
Java_com_hadi_jarvis_bridge_JarvisCore_nativeTranscribeWhisperPcm(
    JNIEnv* env,
    jobject /* thiz */,
    jshortArray pcm16Samples,
    jint sampleRate
) {
    std::vector<float> samples = pcm16ToFloat(env, pcm16Samples);
    if (samples.empty()) {
        return env->NewStringUTF("");
    }

    std::lock_guard<std::mutex> lock(g_stt_mutex);
    if (g_whisper_recognizer == nullptr) {
        return env->NewStringUTF("");
    }

    const SherpaOnnxOfflineStream* stream = SherpaOnnxCreateOfflineStream(g_whisper_recognizer);
    if (stream == nullptr) {
        return env->NewStringUTF("");
    }

    SherpaOnnxAcceptWaveformOffline(
        stream,
        static_cast<int32_t>(sampleRate),
        samples.data(),
        static_cast<int32_t>(samples.size())
    );
    SherpaOnnxDecodeOfflineStream(g_whisper_recognizer, stream);

    const SherpaOnnxOfflineRecognizerResult* result = SherpaOnnxGetOfflineStreamResult(stream);
    std::string transcript;
    if (result != nullptr && result->text != nullptr) {
        transcript = result->text;
    }

    if (result != nullptr) {
        SherpaOnnxDestroyOfflineRecognizerResult(result);
    }
    SherpaOnnxDestroyOfflineStream(stream);

    return env->NewStringUTF(transcript.c_str());
}

JNIEXPORT jboolean JNICALL
Java_com_hadi_jarvis_bridge_JarvisCore_nativeInitBanglaTts(
    JNIEnv* env,
    jobject /* thiz */,
    jstring jModelPath,
    jstring jTokensPath,
    jstring jDataDirPath,
    jint numThreads,
    jboolean useNnapi
) {
    std::lock_guard<std::mutex> lock(g_tts_mutex);
    const bool ok = initBanglaVitsLocked(
        jstringToUtf8(env, jModelPath),
        jstringToUtf8(env, jTokensPath),
        jstringToUtf8(env, jDataDirPath),
        static_cast<int32_t>(numThreads),
        useNnapi == JNI_TRUE
    );
    return ok ? JNI_TRUE : JNI_FALSE;
}

JNIEXPORT jbyteArray JNICALL
Java_com_hadi_jarvis_bridge_JarvisCore_nativeSynthesizeBanglaPcm16(
    JNIEnv* env,
    jobject /* thiz */,
    jstring jNormalizedBanglaText,
    jfloat speechRate
) {
    return synthesizeBanglaPcm16Internal(
        env,
        jstringToUtf8(env, jNormalizedBanglaText),
        static_cast<float>(speechRate)
    );
}

JNIEXPORT jboolean JNICALL
Java_com_hadi_jarvis_tts_JarvisBanglaTtsService_nativeInitVits(
    JNIEnv* env,
    jobject /* thiz */,
    jstring jModelPath,
    jstring jTokensPath,
    jstring jDataDirPath
) {
    std::lock_guard<std::mutex> lock(g_tts_mutex);
    const bool ok = initBanglaVitsLocked(
        jstringToUtf8(env, jModelPath),
        jstringToUtf8(env, jTokensPath),
        jstringToUtf8(env, jDataDirPath),
        2,
        true
    );
    return ok ? JNI_TRUE : JNI_FALSE;
}

JNIEXPORT jbyteArray JNICALL
Java_com_hadi_jarvis_tts_JarvisBanglaTtsService_nativeSynthesizePcm16(
    JNIEnv* env,
    jobject /* thiz */,
    jstring jNormalizedBanglaText,
    jfloat speechRate
) {
    return synthesizeBanglaPcm16Internal(
        env,
        jstringToUtf8(env, jNormalizedBanglaText),
        static_cast<float>(speechRate)
    );
}

JNIEXPORT void JNICALL
Java_com_hadi_jarvis_tts_JarvisBanglaTtsService_nativeAbortSynthesis(
    JNIEnv* /* env */,
    jobject /* thiz */
) {
    g_tts_abort_requested.store(true, std::memory_order_release);
}

JNIEXPORT void JNICALL
Java_com_hadi_jarvis_bridge_JarvisCore_nativeReleaseSpeechEngines(
    JNIEnv* /* env */,
    jobject /* thiz */
) {
    {
        std::lock_guard<std::mutex> lock(g_kws_mutex);
        if (g_kws_stream != nullptr) {
            SherpaOnnxDestroyOnlineStream(g_kws_stream);
            g_kws_stream = nullptr;
        }
        if (g_kws_spotter != nullptr) {
            SherpaOnnxDestroyKeywordSpotter(g_kws_spotter);
            g_kws_spotter = nullptr;
        }
    }
    {
        std::lock_guard<std::mutex> lock(g_stt_mutex);
        if (g_whisper_recognizer != nullptr) {
            SherpaOnnxDestroyOfflineRecognizer(g_whisper_recognizer);
            g_whisper_recognizer = nullptr;
        }
    }
    {
        g_tts_abort_requested.store(true, std::memory_order_release);
        std::lock_guard<std::mutex> lock(g_tts_mutex);
        if (g_vits_tts != nullptr) {
            SherpaOnnxDestroyOfflineTts(g_vits_tts);
            g_vits_tts = nullptr;
        }
    }
    __android_log_print(ANDROID_LOG_INFO, LOG_TAG, "Released all Sherpa-ONNX speech engines");
}

}  // extern "C"
