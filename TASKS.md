# Jarvis OS — Phase Execution Checklist

Tracking atomic build milestones for **Jarvis OS** (Developed by Abdullah Al Hadi).

---

## Phase 1: Foundation, Documentation, Design System & Mobile Shell
- [x] Root documentation (`ARCHITECTURE.md`, `RULES.md`, `DESIGN.md`, `TASKS.md`, `MEMORY.md`)
- [x] Web & Capacitor Android configuration (`package.json`, `capacitor.config.ts`, `index.html`)
- [x] Flat dark visual design system & exact typography scale (`src/index.css`)
- [x] Core TypeScript domain contracts (`src/types/jarvis.ts`)
- [x] Pure telemetry & geometry utilities with unit tests (`src/utils/telemetry.ts`, `src/utils/telemetry.test.ts`)
- [x] Compact floating `TopStatusBar` in Geist Mono with zero hyphens in copy
- [x] 4-tab `BottomNav` (`Core`, `Focus`, `Organizer`, `Hub`) with Phosphor icons and `scale(0.98)` feedback
- [x] 390px-safe responsive `App.tsx` shell with footer attribution

## Phase 2: Core Voice Console, 1,500+ Command Engine & Game-Safe Overlay
- [x] Purge all leftover non-offline backend mentions across docs and components
- [x] Fix `TopStatusBar.tsx` 390px zero-truncation badges (`NPU` | `3.42/8G` | `BN TTS`) and full-width expanded rows
- [x] High-density Bangla/Banglish/English combinatorial matrix (`src/engine/commandConfig.ts`) matching 3,300+ commands in `< 15 ms` with `0 MB` LLM RAM
- [x] Deterministic 3-Track Router (`src/engine/commandRouter.ts`) with Track 1 fast-path, Track 2 `Qwen 2.5 0.5B GGUF` GBNF JSON + Rust RAM guard, and Track 3 0ms offline Bangla alert
- [x] Draggable Game-Safe Floating Screen Overlay (`src/components/FloatingOverlayPill.tsx`) with live Cyan acoustic pulse bars
- [x] Flagship `CoreTab.tsx` with tactile circular Voice Orb, quick test chips, 2s calibration strip, Smart Scheduler & Lock Queue with Cancel/Undo, and Live Audit Feed

## Phase 3: Focus Guardian, Organizer & Telemetry, System Hub & Native Capacitor Bridge
- [x] Typed Capacitor plugin bridge (`src/bridge/jarvisBridge.ts`) with graceful web-preview fallbacks for all 9 native methods + unit tests (`src/bridge/jarvisBridge.test.ts`)
- [x] `FocusTab.tsx`: Study Lock Controller (`Gentle`, `Strict`, `Lockdown`, custom Red Flag window), Blocked Apps list, 3 Min Micro Pass (`2 / 2 Remaining` + live 180s timer), and 6-digit Parent Remote Unlock
- [x] `OrganizerTab.tsx`: Screen Time Split Card (`2h 18m Productive` vs `1h 04m Distraction`), Data Usage Meter (`148.6 MB Mobile` | `1.42 GB WiFi`), Smart File Sorter & Local Recycle Bin with 1-tap Undo
- [x] `HubTab.tsx`: Client-side BYOK Vault (Google Gemini, Groq, OpenRouter with official key links wired live to `commandRouter.ts`), Android Bangla TTS system shortcut, and Offline Model Weights status

## Phase 4: Native Rust Core Supervisor & Android Kotlin Native Bridge
- [x] Rust Core cdylib crate (`native-rust/Cargo.toml`) with `jni 0.21`, `libc 0.2`, `serde`, `once_cell`
- [x] Hardware Profiler (`native-rust/src/hw_profiler.rs`): `/proc/meminfo`, Big/Little CPU frequency mapping, `statvfs`, 4 MB storage I/O benchmark, `LowEnd4GB`/`Balanced6GB`/`Flagship8GBPlus` classification
- [x] Kernel Memory Guard (`native-rust/src/memory_guard.rs`): `sched_setaffinity` (1 Big Core UI lock), `setpriority` (`nice +10`), micro-yielding, foreground app protection, idle LLM watchdog
- [x] Fast Bangla/English Router & Phonetic Normalizer (`native-rust/src/fast_router.rs`, `native-rust/src/text_normalizer.rs`) + JNI bindings (`native-rust/src/lib.rs`)
- [x] Android Manifest & Kotlin Native Bridge (`android-native/AndroidManifest.xml`, `JarvisCore.kt`, `JarvisBanglaTtsService.kt`, `JarvisOverlayService.kt`, `JarvisAccessibilityService.kt`, `OnyxDeviceAdminReceiver.kt`, `SystemTelemetry.kt`)

## Phase 5: Native C++ AI Inference Runtime, Model Auto-Downloader, APK CI/CD, Adaptive Theme, Settings & Permissions Gate (100% Complete)
- [x] Strict GBNF compact tool JSON grammar (`native-cpp/task_grammar.gbnf`) constraining `Qwen 2.5 0.5B Instruct (GGUF Q4_K_M)` to `{"t":"...","to":"...","tm":"...","m":"..."}`
- [x] Production `llama.cpp` JNI C++ wrapper (`native-cpp/llama_bridge.cpp`) with `mmap`, Rust hardware-profile thread count, Vulkan GPU offload + CPU fallback, GBNF sampling, `max_tokens = 64`, and clean `nativeUnloadLlm()`
- [x] Production `sherpa-onnx` JNI C++ wrapper (`native-cpp/speech_bridge.cpp`) for Wake Word KWS, `Whisper-Small Int8` Bangla/Banglish STT, and `MMS/Piper Bangla VITS` TTS with NNAPI NPU + CPU fallback
- [x] Android NDK CMake build script (`native-cpp/CMakeLists.txt`) compiling unified `libjarvis_ai.so` for `arm64-v8a`
- [x] Kotlin coroutine Offline Model Auto-Downloader & SHA-256 Verifier (`android-native/java/com/hadi/jarvis/models/ModelManager.kt`) wired natively into `JarvisCore.kt`
- [x] GitHub Actions Auto-APK CI/CD workflow (`.github/workflows/android-build.yml`) compiling Rust + C++ NDK + Web/Capacitor and uploading `Jarvis-OS-arm64-APK`
- [x] Adaptive System / Dark / Light Theme Engine (`src/context/ThemeContext.tsx` + `src/index.css`) with elevated flagship card depth and luminous Voice Orb accents
- [x] Full App Settings Screen (`src/components/SettingsTab.tsx`) accessible from Top Bar & Hub covering Appearance, Voice & Audio, Floating HUD & Gaming, Hardware & RAM, Permissions Manager, and Storage & Models
- [x] Startup Permissions Gate & persistent non-dismissible warning banner (`src/components/PermissionGate.tsx`) wired to native Android 1-tap `checkAllPermissions()` and `openPermissionSettings()` in `JarvisCore.kt`


