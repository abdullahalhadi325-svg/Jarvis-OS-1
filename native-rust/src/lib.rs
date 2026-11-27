mod fast_router;
mod hw_profiler;
mod memory_guard;
mod text_normalizer;

use jni::objects::{JObject, JString};
use jni::sys::{jboolean, jlong, jstring, JNI_FALSE, JNI_TRUE};
use jni::JNIEnv;

fn read_jstring(env: &mut JNIEnv, input: &JString) -> String {
    env.get_string(input)
        .map(String::from)
        .unwrap_or_default()
}

fn into_jstring(env: &mut JNIEnv, value: &str) -> jstring {
    env.new_string(value)
        .map(|s| s.into_raw())
        .unwrap_or(std::ptr::null_mut())
}

#[no_mangle]
pub extern "system" fn Java_com_hadi_jarvis_bridge_JarvisCore_nativeCalibrateHardware<'local>(
    mut env: JNIEnv<'local>,
    _class: JObject<'local>,
    cache_dir: JString<'local>,
) -> jstring {
    let dir_path = read_jstring(&mut env, &cache_dir);
    let safe_dir = if dir_path.is_empty() {
        "/data/local/tmp".to_string()
    } else {
        dir_path
    };

    let report = hw_profiler::run_deep_hardware_audit(&safe_dir);
    memory_guard::store_calibrated_profile(report.clone());

    let json = serde_json::to_string(&report)
        .unwrap_or_else(|_| "{\"error\":\"calibration_serialization_failed\"}".to_string());
    into_jstring(&mut env, &json)
}

#[no_mangle]
pub extern "system" fn Java_com_hadi_jarvis_bridge_JarvisCore_nativePrepareHeavyTask<'local>(
    mut env: JNIEnv<'local>,
    _class: JObject<'local>,
    foreground_package: JString<'local>,
    available_ram_mb: jlong,
) -> jstring {
    let fg_pkg = read_jstring(&mut env, &foreground_package);
    let safe_ram = available_ram_mb.max(0) as u64;
    let directive = memory_guard::prepare_heavy_task(&fg_pkg, safe_ram);
    memory_guard::micro_yield_slice();

    let json = serde_json::to_string(&directive)
        .unwrap_or_else(|_| "{\"error\":\"guard_serialization_failed\"}".to_string());
    into_jstring(&mut env, &json)
}

#[no_mangle]
pub extern "system" fn Java_com_hadi_jarvis_bridge_JarvisCore_nativeRouteCommand<'local>(
    mut env: JNIEnv<'local>,
    _class: JObject<'local>,
    input: JString<'local>,
    has_byok_key: jboolean,
    byok_provider: JString<'local>,
) -> jstring {
    let raw_cmd = read_jstring(&mut env, &input);
    let provider = read_jstring(&mut env, &byok_provider);
    let routed = fast_router::route_command_fast(&raw_cmd, has_byok_key == JNI_TRUE, &provider);

    let json = serde_json::to_string(&routed)
        .unwrap_or_else(|_| "{\"error\":\"router_serialization_failed\"}".to_string());
    into_jstring(&mut env, &json)
}

#[no_mangle]
pub extern "system" fn Java_com_hadi_jarvis_bridge_JarvisCore_nativeNormalizeBanglaText<'local>(
    mut env: JNIEnv<'local>,
    _class: JObject<'local>,
    raw_text: JString<'local>,
) -> jstring {
    let text = read_jstring(&mut env, &raw_text);
    let normalized = text_normalizer::normalize_for_bangla_tts(&text);
    into_jstring(&mut env, &normalized)
}

#[no_mangle]
pub extern "system" fn Java_com_hadi_jarvis_bridge_JarvisCore_nativeShouldUnloadLlm<'local>(
    _env: JNIEnv<'local>,
    _class: JObject<'local>,
    idle_seconds: jlong,
    available_ram_mb: jlong,
) -> jboolean {
    let idle = idle_seconds.max(0) as u64;
    let ram = available_ram_mb.max(0) as u64;
    if memory_guard::should_unload_llm(idle, ram) {
        JNI_TRUE
    } else {
        JNI_FALSE
    }
}
