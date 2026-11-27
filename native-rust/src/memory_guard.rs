use crate::hw_profiler::{HardwareCalibrationReport, HardwareTier};
use once_cell::sync::Lazy;
use serde::{Deserialize, Serialize};
use std::mem;
use std::sync::RwLock;
use std::thread;

static ACTIVE_PROFILE: Lazy<RwLock<Option<HardwareCalibrationReport>>> =
    Lazy::new(|| RwLock::new(None));

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MemoryGuardDirective {
    pub affinity_applied: bool,
    pub nice_priority_applied: bool,
    pub pinned_worker_cores: Vec<usize>,
    pub reserved_ui_big_core: usize,
    pub protected_foreground_package: String,
    pub should_freeze_background_apps: bool,
    pub emergency_unload_llm: bool,
    pub recommended_llm_threads: usize,
    pub ram_pressure_level: String,
}

pub fn store_calibrated_profile(report: HardwareCalibrationReport) {
    if let Ok(mut guard) = ACTIVE_PROFILE.write() {
        *guard = Some(report);
    }
}

pub fn current_profile() -> Option<HardwareCalibrationReport> {
    ACTIVE_PROFILE.read().ok().and_then(|guard| guard.clone())
}

/// Applies kernel-level zero-lag isolation to the current worker thread:
/// 1) Pins execution off the reserved UI/Game Big Core via `libc::sched_setaffinity`.
/// 2) Lowers scheduling priority to `nice +10` via `libc::setpriority`.
/// 3) Performs a cooperative micro-yield (`thread::yield_now`).
pub fn isolate_heavy_worker_thread(
    reserved_ui_core: usize,
    total_cores: usize,
) -> (bool, bool, Vec<usize>) {
    let mut allowed_cores = Vec::new();
    for core_id in 0..total_cores.max(1) {
        if core_id != reserved_ui_core || total_cores <= 1 {
            allowed_cores.push(core_id);
        }
    }

    let affinity_applied = unsafe {
        let mut cpu_set: libc::cpu_set_t = mem::zeroed();
        libc::CPU_ZERO(&mut cpu_set);
        for &core_id in &allowed_cores {
            libc::CPU_SET(core_id, &mut cpu_set);
        }
        libc::sched_setaffinity(0, mem::size_of::<libc::cpu_set_t>(), &cpu_set) == 0
    };

    // nice +10 keeps background AI inference strictly below foreground game/UI threads
    let nice_applied = unsafe { libc::setpriority(libc::PRIO_PROCESS, 0, 10) == 0 };

    thread::yield_now();

    (affinity_applied, nice_applied, allowed_cores)
}

pub fn micro_yield_slice() {
    thread::yield_now();
}

pub fn prepare_heavy_task(
    foreground_package: &str,
    available_ram_mb: u64,
) -> MemoryGuardDirective {
    let profile = current_profile();
    let (reserved_core, total_cores, emergency_threshold, default_threads, tier) = match &profile {
        Some(p) => (
            p.cpu_topology.reserved_ui_big_core,
            p.cpu_topology.total_cores,
            p.emergency_unload_ram_mb,
            p.llm_threads,
            p.tier,
        ),
        None => (7, 8, 1_200, 4, HardwareTier::Flagship8GBPlus),
    };

    let (affinity_applied, nice_priority_applied, pinned_worker_cores) =
        isolate_heavy_worker_thread(reserved_core, total_cores);

    let freeze_threshold = emergency_threshold.saturating_add(550);
    let emergency_unload_llm = available_ram_mb <= emergency_threshold;
    let should_freeze_background_apps = available_ram_mb <= freeze_threshold;

    let ram_pressure_level = if emergency_unload_llm {
        "critical".to_string()
    } else if should_freeze_background_apps {
        "elevated".to_string()
    } else {
        "nominal".to_string()
    };

    let recommended_llm_threads = if emergency_unload_llm {
        1
    } else if should_freeze_background_apps {
        default_threads.min(2)
    } else {
        match tier {
            HardwareTier::LowEnd4GB => default_threads.min(2),
            HardwareTier::Balanced6GB => default_threads.min(3),
            HardwareTier::Flagship8GBPlus => default_threads.min(4),
        }
    };

    MemoryGuardDirective {
        affinity_applied,
        nice_priority_applied,
        pinned_worker_cores,
        reserved_ui_big_core: reserved_core,
        protected_foreground_package: foreground_package.trim().to_string(),
        should_freeze_background_apps,
        emergency_unload_llm,
        recommended_llm_threads,
        ram_pressure_level,
    }
}

/// Evaluates whether Qwen 2.5 0.5B GGUF should be unloaded immediately
/// based on idle watchdog timeout or emergency RAM floor.
pub fn should_unload_llm(idle_seconds: u64, available_ram_mb: u64) -> bool {
    let (warm_limit, emergency_floor) = match current_profile() {
        Some(p) => (p.llm_warm_seconds, p.emergency_unload_ram_mb),
        None => (180, 1_200),
    };

    idle_seconds >= warm_limit || available_ram_mb <= emergency_floor
}
