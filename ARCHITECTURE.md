# Jarvis OS — System Architecture

> **Product:** Jarvis OS (Personal AI Super-App)
> **Author:** Abdullah Al Hadi
> **Application ID:** `com.hadi.jarvis`
> **Target Runtime:** Mobile-First Web SPA + Capacitor 6 Android APK

---

## 1. Four-Layer Hybrid Stack

Jarvis OS is architected as a deterministic, offline-capable four-layer hybrid system designed to run smoothly on mid-range Android devices (8 GB RAM baseline) while remaining inspectable and testable in a standard Vite/React browser environment.

```text
+-------------------------------------------------------------------+
| LAYER 1: Presentation & Shell (React 18+ + Vite + Capacitor 6)    |
|  - Flat dark UI (#000000 -> #313131), Geist & Geist Mono          |
|  - 4-Tab Mobile Shell: Core, Focus, Organizer, Hub                |
|  - Zero-gradient, 390px mobile-first layout, Phosphor icons       |
+-------------------------------------------------------------------+
                                 |
                    Capacitor JS <-> Native Bridge
                                 |
+-------------------------------------------------------------------+
| LAYER 2: Android Native Bridge (Kotlin + Capacitor Plugins)       |
|  - Foreground Service & WakeLock lifecycle management             |
|  - AudioRecord / AudioTrack low-latency PCM pipelines             |
|  - Android Accessibility, UsageStats, AlarmManager & Notifications|
|  - JNI bindings into the compiled Rust static/shared library      |
+-------------------------------------------------------------------+
                                 |
                         JNI / UniFFI FFI
                                 |
+-------------------------------------------------------------------+
| LAYER 3: Core Supervisor & Routing Engine (Rust)                  |
|  - Deterministic 3-Track Command Router                           |
|  - SQLite / encrypted local store for Tasks, Focus Rules & Audits |
|  - Hardware telemetry sampler (RAM, NPU/NNAPI, thermal throttling)|
|  - Watchdog supervision for C++ inference workers & memory caps   |
+-------------------------------------------------------------------+
                                 |
                       C ABI FFI / IPC Boundary
                                 |
+-------------------------------------------------------------------+
| LAYER 4: On-Device AI Inference Runtime (C++)                     |
|  - llama.cpp running Qwen 2.5 0.5B Instruct (GGUF Q4_K_M)         |
|  - GBNF grammar-constrained JSON output for zero-hallucination    |
|  - Sherpa-ONNX Whisper-Small (multilingual English + Bangla STT)  |
|  - Sherpa-ONNX Bangla VITS TTS (offline natural Bangla synthesis) |
+-------------------------------------------------------------------+
```

### Layer Responsibilities

1. **Layer 1 — React + Capacitor 6 (Web & UI Shell)**
   - Renders the 4-tab interface (`Core`, `Focus`, `Organizer`, `Hub`) and floating hardware telemetry status bar.
   - Communicates exclusively through typed TypeScript service contracts (`src/types/jarvis.ts`) so the UI runs identically in web preview and Android WebView.
   - Never imports Node-only or Firebase SDKs; Jarvis OS is 100% offline-first with local storage and optional client-side BYOK keys (Gemini, Groq, OpenRouter) only.

2. **Layer 2 — Kotlin Native Bridge**
   - Implements Capacitor 6 custom plugins (`JarvisCorePlugin`, `JarvisFocusPlugin`, `JarvisAudioPlugin`).
   - Bridges Android OS APIs (UsageStatsManager for app blocking, Exact Alarms for scheduled tasks, AudioManager for voice capture) without leaking raw platform internals to React.

3. **Layer 3 — Rust Core Supervisor**
   - Owns state integrity, command routing, rate limits, memory ceilings, and audit logging.
   - Prevents OOM crashes by dynamically pausing or unloading C++ inference contexts and freezing dead background apps while preserving the active foreground app.

4. **Layer 4 — C++ Inference Engines**
   - **LLM (`llama.cpp`):** Runs `Qwen 2.5 0.5B GGUF` locally with strict GBNF grammar files that guarantee schema-valid JSON actions.
   - **STT (`Sherpa-ONNX Whisper-Small`):** On-device voice transcription supporting English and Bangla code-switching.
   - **TTS (`Sherpa-ONNX Bangla VITS`):** Low-latency local speech synthesis optimized for Bangla pronunciation.

---

## 2. Three-Track Command Routing Engine

Every user intent (text or voice) enters the Rust Core Supervisor and is classified through a strict three-track cascade to minimize latency, battery drain, and token cost.

| Track | Engine | Target Latency | Connectivity | Use Cases |
| :--- | :--- | :--- | :--- | :--- |
| **Track 1** | Hardcoded Bangla/Banglish/English Matrix (1,500+ commands) | `< 15 ms` | 100% Offline | App launching, game-time hardware controls, alarms, timers, WhatsApp scheduling, Focus locks, RAM cleaning |
| **Track 2** | Offline Tiny LLM (`Qwen 2.5 0.5B GGUF` + GBNF JSON) | `220 - 650 ms` | 100% Offline | Multi-step natural commands, fuzzy scheduling, complex Bangla/English intent extraction with Rust RAM guard |
| **Track 3** | Online Client-Side BYOK APIs (Gemini, Groq, OpenRouter) | `600 - 2500 ms` | Online Only | Live weather, web knowledge, deep reasoning; fires 0ms offline Bangla alert when no BYOK key is stored |

### Track Escalation Rules

1. **Track 1 Always Runs First:** Deterministic matrix resolution runs in `< 15 ms` with `0 MB` LLM RAM overhead, covering 90%+ of daily phone commands locally.
2. **Track 2 GBNF Enforcement & RAM Guard:** Unmatched complex or multi-step commands route to `Qwen 2.5 0.5B GGUF` constrained to GBNF JSON while the Rust RAM guard preserves the active foreground app and freezes idle background processes.
3. **Track 3 Explicit BYOK Gate:** Live knowledge queries route to user-supplied Gemini, Groq, or OpenRouter keys directly from the client. If no BYOK key is saved, Jarvis fires an immediate `0 ms` offline Bangla TTS alert (`"বস, অনলাইন এপিআই কানেক্ট করা নেই"`). Every dispatch is logged in `AuditLogEntry`.

---

## 3. Data & Security Boundaries

- **100% Offline-First Persistence:** Tasks, focus schedules, calibration profiles, and audit logs persist strictly on-device with zero mandatory cloud backend.
- **Zero Hardcoded Secrets:** Client-side BYOK keys (Gemini, Groq, OpenRouter) are never committed to source or bundled into static builds; they are stored locally in Android Keystore (native) or encrypted local storage.
- **No Firebase Dependency:** Firebase SDKs and Next.js server-only features are strictly excluded from all layers.
