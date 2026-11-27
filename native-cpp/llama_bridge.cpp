// Jarvis OS — Production JNI C++ Bridge for llama.cpp (Track 2 Offline Tiny LLM)
// Target Class: com.hadi.jarvis.bridge.JarvisCore
// Model: Qwen 2.5 0.5B Instruct (GGUF Q4_K_M) with strict GBNF compact tool JSON grammar.

#include <jni.h>
#include <android/log.h>

#include <algorithm>
#include <atomic>
#include <cstdint>
#include <fstream>
#include <mutex>
#include <sstream>
#include <string>
#include <vector>

#include "llama.h"

namespace {

constexpr const char* LOG_TAG = "JarvisLlamaBridge";
constexpr int32_t DEFAULT_CONTEXT_SIZE = 1024;
constexpr int32_t HARD_MAX_TOKENS = 64;
constexpr int32_t DEFAULT_GPU_OFFLOAD_LAYERS = 99;

constexpr const char* FALLBACK_TASK_GRAMMAR = R"GBNF(
root ::= "{" "\"t\":" tool-name ",\"to\":" safe-string ",\"tm\":" time-string ",\"m\":" safe-string "}"
tool-name ::= "\"msg\"" | "\"call\"" | "\"alarm\"" | "\"remind\"" | "\"open\"" | "\"vol\"" | "\"lock\"" | "\"boost\"" | "\"organize\"" | "\"note\"" | "\"reply\"" | "\"none\""
time-string ::= "\"" time-char* "\""
time-char ::= [0-9] | ":" | "-" | "T" | "Z" | " " | "A" | "P" | "M" | "a" | "p" | "m" | "+" | "."
safe-string ::= "\"" char* "\""
char ::= [^"\\\x00-\x1f] | "\\" (["\\/bfnrt] | "u" hex hex hex hex)
hex ::= [0-9a-fA-F]
)GBNF";

struct LlamaRuntimeState {
    llama_model* model = nullptr;
    llama_context* ctx = nullptr;
    std::string grammar_source;
    int32_t n_threads = 2;
    bool vulkan_enabled = false;
    bool backend_initialized = false;
};

std::mutex g_llama_mutex;
LlamaRuntimeState g_runtime;

std::string jstringToUtf8(JNIEnv* env, jstring input) {
    if (input == nullptr) {
        return "";
    }
    const char* raw = env->GetStringUTFChars(input, nullptr);
    if (raw == nullptr) {
        return "";
    }
    std::string out(raw);
    env->ReleaseStringUTFChars(input, raw);
    return out;
}

std::string readTextFile(const std::string& path) {
    if (path.empty()) {
        return "";
    }
    std::ifstream file(path, std::ios::in | std::ios::binary);
    if (!file.is_open()) {
        return "";
    }
    std::ostringstream buffer;
    buffer << file.rdbuf();
    return buffer.str();
}

void unloadInternalLocked() {
    if (g_runtime.ctx != nullptr) {
        llama_free(g_runtime.ctx);
        g_runtime.ctx = nullptr;
    }
    if (g_runtime.model != nullptr) {
        llama_model_free(g_runtime.model);
        g_runtime.model = nullptr;
    }
    g_runtime.vulkan_enabled = false;
    __android_log_print(ANDROID_LOG_INFO, LOG_TAG, "Qwen 2.5 0.5B unloaded and native RAM released");
}

std::string buildQwenChatPrompt(const std::string& userCommand) {
    std::ostringstream prompt;
    prompt << "<|im_start|>system\n"
           << "You are Jarvis OS offline command parser. "
           << "Convert Bangla, Banglish, or English user commands into compact JSON: "
           << "{\"t\":\"tool\",\"to\":\"target\",\"tm\":\"time\",\"m\":\"message\"}. "
           << "Allowed tools: msg, call, alarm, remind, open, vol, lock, boost, organize, note, reply, none. "
           << "Output JSON only.\n"
           << "<|im_end|>\n"
           << "<|im_start|>user\n"
           << userCommand << "\n"
           << "<|im_end|>\n"
           << "<|im_start|>assistant\n";
    return prompt.str();
}

}  // namespace

extern "C" {

JNIEXPORT jboolean JNICALL
Java_com_hadi_jarvis_bridge_JarvisCore_nativeLoadLlm(
    JNIEnv* env,
    jobject /* thiz */,
    jstring jModelPath,
    jstring jGrammarPath,
    jint nThreads,
    jboolean enableVulkan
) {
    const std::string modelPath = jstringToUtf8(env, jModelPath);
    const std::string grammarPath = jstringToUtf8(env, jGrammarPath);

    if (modelPath.empty()) {
        __android_log_print(ANDROID_LOG_ERROR, LOG_TAG, "nativeLoadLlm called with empty model path");
        return JNI_FALSE;
    }

    std::lock_guard<std::mutex> lock(g_llama_mutex);

    if (!g_runtime.backend_initialized) {
        llama_backend_init();
        g_runtime.backend_initialized = true;
    }

    unloadInternalLocked();

    const int32_t clampedThreads = std::clamp<int32_t>(static_cast<int32_t>(nThreads), 1, 6);

    llama_model_params modelParams = llama_model_default_params();
    modelParams.use_mmap = true;
    modelParams.use_mlock = false;
    modelParams.n_gpu_layers = (enableVulkan == JNI_TRUE) ? DEFAULT_GPU_OFFLOAD_LAYERS : 0;

    llama_model* loadedModel = llama_model_load_from_file(modelPath.c_str(), modelParams);
    bool activeVulkan = (enableVulkan == JNI_TRUE);

    if (loadedModel == nullptr && activeVulkan) {
        __android_log_print(
            ANDROID_LOG_WARN,
            LOG_TAG,
            "Vulkan GPU offload failed for %s; falling back to CPU mmap execution",
            modelPath.c_str()
        );
        modelParams.n_gpu_layers = 0;
        activeVulkan = false;
        loadedModel = llama_model_load_from_file(modelPath.c_str(), modelParams);
    }

    if (loadedModel == nullptr) {
        __android_log_print(ANDROID_LOG_ERROR, LOG_TAG, "Failed to mmap GGUF model: %s", modelPath.c_str());
        return JNI_FALSE;
    }

    llama_context_params ctxParams = llama_context_default_params();
    ctxParams.n_ctx = DEFAULT_CONTEXT_SIZE;
    ctxParams.n_batch = 256;
    ctxParams.n_ubatch = 128;
    ctxParams.n_threads = clampedThreads;
    ctxParams.n_threads_batch = clampedThreads;
    ctxParams.no_perf = true;

    llama_context* loadedCtx = llama_init_from_model(loadedModel, ctxParams);
    if (loadedCtx == nullptr) {
        __android_log_print(ANDROID_LOG_ERROR, LOG_TAG, "Failed to allocate llama_context");
        llama_model_free(loadedModel);
        return JNI_FALSE;
    }

    std::string loadedGrammar = readTextFile(grammarPath);
    if (loadedGrammar.empty()) {
        loadedGrammar = FALLBACK_TASK_GRAMMAR;
    }

    g_runtime.model = loadedModel;
    g_runtime.ctx = loadedCtx;
    g_runtime.grammar_source = std::move(loadedGrammar);
    g_runtime.n_threads = clampedThreads;
    g_runtime.vulkan_enabled = activeVulkan;

    __android_log_print(
        ANDROID_LOG_INFO,
        LOG_TAG,
        "Loaded GGUF via mmap (%s) | threads=%d | vulkan=%s",
        modelPath.c_str(),
        clampedThreads,
        activeVulkan ? "on" : "off"
    );

    return JNI_TRUE;
}

JNIEXPORT jstring JNICALL
Java_com_hadi_jarvis_bridge_JarvisCore_nativeInferToolJson(
    JNIEnv* env,
    jobject /* thiz */,
    jstring jUserPrompt,
    jint requestedMaxTokens
) {
    const std::string userCommand = jstringToUtf8(env, jUserPrompt);
    const int32_t maxTokens = std::clamp<int32_t>(
        requestedMaxTokens > 0 ? static_cast<int32_t>(requestedMaxTokens) : HARD_MAX_TOKENS,
        1,
        HARD_MAX_TOKENS
    );

    std::lock_guard<std::mutex> lock(g_llama_mutex);

    if (g_runtime.model == nullptr || g_runtime.ctx == nullptr) {
        return env->NewStringUTF("{\"t\":\"none\",\"to\":\"\",\"tm\":\"\",\"m\":\"model_not_loaded\"}");
    }

    const llama_vocab* vocab = llama_model_get_vocab(g_runtime.model);
    if (vocab == nullptr) {
        return env->NewStringUTF("{\"t\":\"none\",\"to\":\"\",\"tm\":\"\",\"m\":\"vocab_unavailable\"}");
    }

    llama_kv_cache_clear(g_runtime.ctx);

    const std::string prompt = buildQwenChatPrompt(userCommand);
    const int32_t estimatedTokens = static_cast<int32_t>(prompt.size()) + 32;
    std::vector<llama_token> promptTokens(static_cast<size_t>(estimatedTokens));

    const int32_t nPromptTokens = llama_tokenize(
        vocab,
        prompt.c_str(),
        static_cast<int32_t>(prompt.size()),
        promptTokens.data(),
        static_cast<int32_t>(promptTokens.size()),
        true,
        true
    );

    if (nPromptTokens <= 0) {
        __android_log_print(ANDROID_LOG_ERROR, LOG_TAG, "Tokenization failed for Track 2 prompt");
        return env->NewStringUTF("{\"t\":\"none\",\"to\":\"\",\"tm\":\"\",\"m\":\"tokenize_failed\"}");
    }

    promptTokens.resize(static_cast<size_t>(nPromptTokens));
    if (nPromptTokens + maxTokens >= DEFAULT_CONTEXT_SIZE) {
        promptTokens.resize(static_cast<size_t>(DEFAULT_CONTEXT_SIZE - maxTokens - 1));
    }

    constexpr int32_t chunkLimit = 256;
    for (size_t offset = 0; offset < promptTokens.size(); offset += chunkLimit) {
        const int32_t chunkLen = static_cast<int32_t>(
            std::min<size_t>(chunkLimit, promptTokens.size() - offset)
        );
        llama_batch batch = llama_batch_get_one(promptTokens.data() + offset, chunkLen);
        if (llama_decode(g_runtime.ctx, batch) != 0) {
            __android_log_print(ANDROID_LOG_ERROR, LOG_TAG, "llama_decode failed during prompt prefill");
            return env->NewStringUTF("{\"t\":\"none\",\"to\":\"\",\"tm\":\"\",\"m\":\"prefill_failed\"}");
        }
    }

    llama_sampler_chain_params chainParams = llama_sampler_chain_default_params();
    llama_sampler* samplerChain = llama_sampler_chain_init(chainParams);

    llama_sampler* grammarSampler = llama_sampler_init_grammar(
        vocab,
        g_runtime.grammar_source.c_str(),
        "root"
    );
    if (grammarSampler == nullptr) {
        llama_sampler_free(samplerChain);
        __android_log_print(ANDROID_LOG_ERROR, LOG_TAG, "Failed to compile task_grammar.gbnf");
        return env->NewStringUTF("{\"t\":\"none\",\"to\":\"\",\"tm\":\"\",\"m\":\"grammar_init_failed\"}");
    }

    llama_sampler_chain_add(samplerChain, grammarSampler);
    llama_sampler_chain_add(samplerChain, llama_sampler_init_temp(0.10f));
    llama_sampler_chain_add(samplerChain, llama_sampler_init_greedy());

    std::string generatedJson;
    generatedJson.reserve(256);

    for (int32_t step = 0; step < maxTokens; ++step) {
        const llama_token nextToken = llama_sampler_sample(samplerChain, g_runtime.ctx, -1);
        if (llama_vocab_is_eog(vocab, nextToken)) {
            break;
        }

        char pieceBuf[128];
        const int32_t pieceLen = llama_token_to_piece(
            vocab,
            nextToken,
            pieceBuf,
            static_cast<int32_t>(sizeof(pieceBuf)),
            0,
            true
        );
        if (pieceLen > 0) {
            generatedJson.append(pieceBuf, static_cast<size_t>(pieceLen));
        }

        if (!generatedJson.empty() && generatedJson.front() == '{' && generatedJson.back() == '}') {
            break;
        }

        llama_token singleToken = nextToken;
        llama_batch stepBatch = llama_batch_get_one(&singleToken, 1);
        if (llama_decode(g_runtime.ctx, stepBatch) != 0) {
            __android_log_print(ANDROID_LOG_WARN, LOG_TAG, "llama_decode terminated early at step %d", step);
            break;
        }
    }

    llama_sampler_free(samplerChain);

    if (generatedJson.empty() || generatedJson.front() != '{' || generatedJson.back() != '}') {
        return env->NewStringUTF("{\"t\":\"none\",\"to\":\"\",\"tm\":\"\",\"m\":\"incomplete_json\"}");
    }

    return env->NewStringUTF(generatedJson.c_str());
}

JNIEXPORT void JNICALL
Java_com_hadi_jarvis_bridge_JarvisCore_nativeUnloadLlm(
    JNIEnv* /* env */,
    jobject /* thiz */
) {
    std::lock_guard<std::mutex> lock(g_llama_mutex);
    unloadInternalLocked();
}

JNIEXPORT jboolean JNICALL
Java_com_hadi_jarvis_bridge_JarvisCore_nativeIsLlmLoaded(
    JNIEnv* /* env */,
    jobject /* thiz */
) {
    std::lock_guard<std::mutex> lock(g_llama_mutex);
    return (g_runtime.model != nullptr && g_runtime.ctx != nullptr) ? JNI_TRUE : JNI_FALSE;
}

}  // extern "C"
