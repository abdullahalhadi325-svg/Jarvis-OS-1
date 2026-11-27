# Jarvis OS — Project Memory Log

## Current Status
- **Project Status:** 100% Completed (Phases 1 through 5 — Full 4-Layer Architecture + CI/CD APK Pipeline)
- **Phase 1 State:** Completed
- **Phase 2 State:** Completed
- **Phase 3 State:** Completed
- **Phase 4 State:** Completed
- **Phase 5 State:** Completed

---

## Completed Artifacts

| Phase | Area | Files | Notes |
| :--- | :--- | :--- | :--- |
| Phase 1 | Documentation & Config | `ARCHITECTURE.md`, `RULES.md`, `DESIGN.md`, `TASKS.md`, `MEMORY.md`, `capacitor.config.ts`, `index.html`, `src/index.css` | 100% offline-first 4-layer stack, Capacitor (`com.hadi.jarvis`), Geist & Geist Mono flat dark system |
| Phase 2 | Core Voice & 3-Track Engine | `src/engine/commandConfig.ts`, `src/engine/commandRouter.ts`, `src/engine/commandEngine.test.ts`, `src/components/TopStatusBar.tsx`, `src/components/FloatingOverlayPill.tsx`, `src/components/CoreTab.tsx` | Zero-truncation top telemetry badges, 3,300+ Bangla/Banglish/English commands, draggable HUD overlay, Voice Orb, Smart Scheduler & Audit Feed |
| Phase 3 | Web Bridge & 4 Live Tabs | `src/bridge/jarvisBridge.ts`, `src/bridge/jarvisBridge.test.ts`, `src/components/FocusTab.tsx`, `src/components/OrganizerTab.tsx`, `src/components/HubTab.tsx`, `src/App.tsx` | Typed Capacitor plugin bridge + Focus Study Lock/Micro Pass/Parent Unlock, Organizer Telemetry/Sorter/Undo, Hub BYOK Vault/TTS Shortcut/Model Weights |
| Phase 4 | Native Rust Core (`native-rust/`) | `Cargo.toml`, `src/hw_profiler.rs`, `src/memory_guard.rs`, `src/fast_router.rs`, `src/text_normalizer.rs`, `src/lib.rs` | `cdylib` (`libjarvis_core.so`), 2s deep hardware audit, `sched_setaffinity` + `nice +10` kernel isolation, <15ms fast router, Bangla phonetic normalizer, 5 JNI exports |
| Phase 4 | Android Native Kotlin (`android-native/`) | `AndroidManifest.xml`, `bridge/JarvisCore.kt`, `tts/JarvisBanglaTtsService.kt`, `service/JarvisOverlayService.kt`, `service/JarvisAccessibilityService.kt`, `onyx/OnyxDeviceAdminReceiver.kt`, `telemetry/SystemTelemetry.kt` | Capacitor 6 plugin + Android Keystore BYOK vault, System Bangla TTS service, Game-Safe `FLAG_NOT_FOCUSABLE` overlay, Accessibility foreground tracker/WhatsApp automation, Onyx Device Admin, Usage/Network/MediaStore telemetry |
| Phase 5 | Native C++ AI Runtime (`native-cpp/`) | `task_grammar.gbnf`, `llama_bridge.cpp`, `speech_bridge.cpp`, `CMakeLists.txt` | Unified `libjarvis_ai.so` (`arm64-v8a`) integrating `llama.cpp` (`Qwen 2.5 0.5B Q4_K_M` mmap + Vulkan/CPU fallback + strict GBNF tool JSON + `max_tokens=64`) and `sherpa-onnx` (Wake Word KWS, `Whisper-Small Int8` STT, `Bangla VITS` TTS with NNAPI + CPU fallback) |
| Phase 5 | Offline Model Downloader & APK CI/CD | `android-native/java/com/hadi/jarvis/models/ModelManager.kt`, `android-native/java/com/hadi/jarvis/bridge/JarvisCore.kt`, `.github/workflows/android-build.yml` | Coroutine HTTPS model downloader + streaming SHA-256 verifier into `filesDir/models/`, live Capacitor progress events, native `checkAllPermissions()` / `openPermissionSettings()` direct Android Intents, and automated `ubuntu-latest` GitHub Actions workflow producing `Jarvis-OS-arm64-APK` |
| Phase 5+ | Adaptive Theme, Settings & Permissions Gate | `src/context/ThemeContext.tsx`, `src/components/SettingsTab.tsx`, `src/components/PermissionGate.tsx`, upgraded `src/index.css` & all tabs | System Auto / Dark / Light adaptive theme persisted in `localStorage`, elevated flagship card depth & luminous Voice Orb, full 6-section Settings screen, startup mandatory permission gate modal + persistent non-dismissible warning banner with 1-tap Android Intent redirects |

---

## Locked Architectural Decisions
1. **100% Offline-First with Client-Side BYOK Only:** Zero Firebase, zero Next.js server-only features, and zero external custom servers. Android BYOK keys are AES-256-GCM encrypted in `AndroidKeyStore`.
2. **Exact JNI & Bridge Parity:** All 5 Rust JNI symbols in `native-rust/src/lib.rs` and all 14 C++ `libjarvis_ai.so` JNI symbols in `native-cpp/llama_bridge.cpp` and `native-cpp/speech_bridge.cpp` align 1:1 with `com.hadi.jarvis.bridge.JarvisCore` and `com.hadi.jarvis.tts.JarvisBanglaTtsService`.
3. **Zero-Lag Foreground Protection:** `memory_guard.rs` locks worker threads off the highest-frequency Big Core (`sched_setaffinity` + `nice +10`) and coordinates with `JarvisAccessibilityService.currentForegroundPackage` + `ActivityManager.killBackgroundProcesses` + `nativeUnloadLlm()` idle watchdog so active games and UI never drop frames.
4. **Compact APK + Verified On-Device Weights:** Offline GGUF and ONNX models are downloaded on first launch into `context.filesDir/models/` with streaming SHA-256 verification via `ModelManager.kt`, keeping the CI-built `Jarvis-OS-arm64-APK` lightweight and well under GitHub's 100 MB limit.
5. **Startup Permissions Safety & 1-Tap Redirects:** App launch verifies 4 Mandatory (`RECORD_AUDIO`, Accessibility, Overlay, Usage Access) and 3 Recommended (`POST_NOTIFICATIONS`, Battery Optimization Ignore, Device Admin) permissions, showing a startup setup modal and a persistent non-dismissible banner until all mandatory permissions are granted.
