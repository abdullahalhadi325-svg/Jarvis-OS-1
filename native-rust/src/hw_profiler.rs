use serde::{Deserialize, Serialize};
use std::ffi::CString;
use std::fs::{self, OpenOptions};
use std::io::{Read, Seek, SeekFrom, Write};
use std::mem;
use std::path::Path;
use std::time::{Duration, Instant};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum HardwareTier {
    LowEnd4GB,
    Balanced6GB,
    Flagship8GBPlus,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CpuCoreTopology {
    pub total_cores: usize,
    pub big_core_ids: Vec<usize>,
    pub little_core_ids: Vec<usize>,
    pub reserved_ui_big_core: usize,
    pub max_freq_khz: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HardwareCalibrationReport {
    pub tier: HardwareTier,
    pub total_ram_mb: u64,
    pub available_ram_mb: u64,
    pub free_storage_mb: u64,
    pub io_read_mb_per_sec: f64,
    pub io_write_mb_per_sec: f64,
    pub cpu_topology: CpuCoreTopology,
    pub llm_threads: usize,
    pub llm_warm_seconds: u64,
    pub emergency_unload_ram_mb: u64,
    pub audit_elapsed_ms: u64,
}

fn parse_meminfo_kb(contents: &str, key: &str) -> Option<u64> {
    for line in contents.lines() {
        if let Some(rest) = line.strip_prefix(key) {
            let value = rest
                .trim()
                .split_whitespace()
                .next()
                .and_then(|num| num.parse::<u64>().ok());
            if value.is_some() {
                return value;
            }
        }
    }
    None
}

pub fn read_system_memory_mb() -> (u64, u64) {
    let contents = fs::read_to_string("/proc/meminfo").unwrap_or_default();
    let total_kb = parse_meminfo_kb(&contents, "MemTotal:").unwrap_or(8 * 1024 * 1024);
    let avail_kb = parse_meminfo_kb(&contents, "MemAvailable:")
        .or_else(|| parse_meminfo_kb(&contents, "MemFree:"))
        .unwrap_or(total_kb / 2);

    (total_kb / 1024, avail_kb / 1024)
}

pub fn probe_cpu_topology() -> CpuCoreTopology {
    let mut core_freqs: Vec<(usize, u64)> = Vec::new();
    let cpu_root = Path::new("/sys/devices/system/cpu");

    if let Ok(entries) = fs::read_dir(cpu_root) {
        for entry in entries.flatten() {
            let name = entry.file_name();
            let name_str = name.to_string_lossy();
            if let Some(suffix) = name_str.strip_prefix("cpu") {
                if let Ok(core_id) = suffix.parse::<usize>() {
                    let freq_path = entry
                        .path()
                        .join("cpufreq")
                        .join("cpuinfo_max_freq");
                    let max_khz = fs::read_to_string(&freq_path)
                        .ok()
                        .and_then(|raw| raw.trim().parse::<u64>().ok())
                        .unwrap_or(1_800_000);
                    core_freqs.push((core_id, max_khz));
                }
            }
        }
    }

    if core_freqs.is_empty() {
        let fallback_count = std::thread::available_parallelism()
            .map(|n| n.get())
            .unwrap_or(8);
        for core_id in 0..fallback_count {
            let freq = if core_id >= fallback_count / 2 {
                2_400_000
            } else {
                1_800_000
            };
            core_freqs.push((core_id, freq));
        }
    }

    core_freqs.sort_by_key(|(id, _)| *id);
    let max_freq_khz = core_freqs
        .iter()
        .map(|(_, f)| *f)
        .max()
        .unwrap_or(2_400_000);
    let min_freq_khz = core_freqs
        .iter()
        .map(|(_, f)| *f)
        .min()
        .unwrap_or(max_freq_khz);

    // Threshold splits big/prime clusters from efficiency little clusters
    let split_threshold = if max_freq_khz > min_freq_khz {
        min_freq_khz + ((max_freq_khz - min_freq_khz) * 55) / 100
    } else {
        max_freq_khz
    };

    let mut big_core_ids = Vec::new();
    let mut little_core_ids = Vec::new();

    for &(core_id, freq) in &core_freqs {
        if freq >= split_threshold {
            big_core_ids.push(core_id);
        } else {
            little_core_ids.push(core_id);
        }
    }

    if big_core_ids.is_empty() {
        if let Some(&(last_id, _)) = core_freqs.last() {
            big_core_ids.push(last_id);
            little_core_ids.retain(|&id| id != last_id);
        }
    }

    // Reserve the highest-frequency Big Core exclusively for Android UI / Games
    let reserved_ui_big_core = core_freqs
        .iter()
        .max_by_key(|(_, f)| *f)
        .map(|(id, _)| *id)
        .unwrap_or(0);

    CpuCoreTopology {
        total_cores: core_freqs.len(),
        big_core_ids,
        little_core_ids,
        reserved_ui_big_core,
        max_freq_khz,
    }
}

pub fn query_free_storage_mb(path: &str) -> u64 {
    let c_path = match CString::new(path) {
        Ok(p) => p,
        Err(_) => return 0,
    };

    let mut stat: libc::statvfs = unsafe { mem::zeroed() };
    let rc = unsafe { libc::statvfs(c_path.as_ptr(), &mut stat) };
    if rc != 0 {
        return 0;
    }

    let avail_bytes = (stat.f_bavail as u128).saturating_mul(stat.f_frsize as u128);
    (avail_bytes / (1024 * 1024)) as u64
}

pub fn benchmark_storage_4mb(cache_dir: &str) -> (f64, f64) {
    const BENCH_BYTES: usize = 4 * 1024 * 1024;
    const CHUNK_BYTES: usize = 256 * 1024;

    let bench_path = Path::new(cache_dir).join("jarvis_io_bench.tmp");
    let mut write_buf = vec![0xA5u8; CHUNK_BYTES];
    for (idx, byte) in write_buf.iter_mut().enumerate() {
        *byte = ((idx * 31) & 0xFF) as u8;
    }

    let write_start = Instant::now();
    let mut file = match OpenOptions::new()
        .create(true)
        .truncate(true)
        .read(true)
        .write(true)
        .open(&bench_path)
    {
        Ok(f) => f,
        Err(_) => return (120.0, 90.0),
    };

    let mut remaining = BENCH_BYTES;
    while remaining > 0 {
        let to_write = remaining.min(CHUNK_BYTES);
        if file.write_all(&write_buf[..to_write]).is_err() {
            let _ = fs::remove_file(&bench_path);
            return (120.0, 90.0);
        }
        remaining -= to_write;
    }
    let _ = file.sync_data();
    let write_secs = write_start.elapsed().as_secs_f64().max(0.001);

    let read_start = Instant::now();
    let _ = file.seek(SeekFrom::Start(0));
    let mut read_buf = vec![0u8; CHUNK_BYTES];
    let mut total_read = 0usize;
    while total_read < BENCH_BYTES {
        match file.read(&mut read_buf) {
            Ok(0) => break,
            Ok(n) => total_read += n,
            Err(_) => break,
        }
    }
    let read_secs = read_start.elapsed().as_secs_f64().max(0.001);

    drop(file);
    let _ = fs::remove_file(&bench_path);

    let size_mb = (BENCH_BYTES as f64) / (1024.0 * 1024.0);
    let write_mb_s = ((size_mb / write_secs) * 10.0).round() / 10.0;
    let read_mb_s = ((size_mb / read_secs) * 10.0).round() / 10.0;
    (read_mb_s, write_mb_s)
}

pub fn classify_tier(total_ram_mb: u64) -> HardwareTier {
    if total_ram_mb >= 7_400 {
        HardwareTier::Flagship8GBPlus
    } else if total_ram_mb >= 5_400 {
        HardwareTier::Balanced6GB
    } else {
        HardwareTier::LowEnd4GB
    }
}

pub fn run_deep_hardware_audit(cache_dir: &str) -> HardwareCalibrationReport {
    let audit_start = Instant::now();

    let (total_ram_mb, available_ram_mb) = read_system_memory_mb();
    let cpu_topology = probe_cpu_topology();
    let free_storage_mb = query_free_storage_mb(cache_dir);
    let (io_read_mb_per_sec, io_write_mb_per_sec) = benchmark_storage_4mb(cache_dir);

    // Run a bounded thermal/memory stability sample within the 2s audit envelope
    let mut stable_avail_mb = available_ram_mb;
    let sample_deadline = Duration::from_millis(1_850);
    let mut samples = 0u32;
    while audit_start.elapsed() < sample_deadline && samples < 4 {
        std::thread::sleep(Duration::from_millis(250));
        let (_, current_avail) = read_system_memory_mb();
        stable_avail_mb = stable_avail_mb.min(current_avail);
        samples += 1;
    }

    let tier = classify_tier(total_ram_mb);
    let worker_pool_size = cpu_topology.total_cores.saturating_sub(1).max(1);

    let (llm_threads, llm_warm_seconds, emergency_unload_ram_mb) = match tier {
        HardwareTier::LowEnd4GB => (worker_pool_size.min(2), 45, 750),
        HardwareTier::Balanced6GB => (worker_pool_size.min(4), 120, 1_050),
        HardwareTier::Flagship8GBPlus => (worker_pool_size.min(4), 240, 1_350),
    };

    HardwareCalibrationReport {
        tier,
        total_ram_mb,
        available_ram_mb: stable_avail_mb,
        free_storage_mb,
        io_read_mb_per_sec,
        io_write_mb_per_sec,
        cpu_topology,
        llm_threads,
        llm_warm_seconds,
        emergency_unload_ram_mb,
        audit_elapsed_ms: audit_start.elapsed().as_millis() as u64,
    }
}
