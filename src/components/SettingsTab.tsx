import { useState } from 'react';
import {
  ArrowLeft,
  ArrowSquareOut,
  CheckCircle,
  Cpu,
  DeviceMobile,
  DownloadSimple,
  GameController,
  Key,
  Microphone,
  Moon,
  ShieldCheck,
  SlidersHorizontal,
  SpeakerHigh,
  Sun,
  WarningCircle,
} from '@phosphor-icons/react';
import { jarvisBridge } from '../bridge/jarvisBridge';
import { useTheme } from '../context/ThemeContext';
import type {
  ByokConfig,
  HardwareProfile,
  JarvisSettingsState,
  ModelWeightItem,
  PermissionId,
  PermissionStatusItem,
  ThemeMode,
} from '../types/jarvis';

export interface SettingsTabProps {
  hardware: HardwareProfile;
  settings: JarvisSettingsState;
  overlayVisible: boolean;
  permissions: PermissionStatusItem[];
  modelWeights: ModelWeightItem[];
  byokConfig: ByokConfig;
  permissionFeedback: string;
  onUpdateSettings: (patch: Partial<JarvisSettingsState>) => void;
  onToggleOverlay: () => void;
  onGrantPermission: (permissionId: PermissionId) => void;
  onRecheckPermissions: () => void;
  onVerifyAllModels: () => void;
  onOpenByokVault: () => void;
  onBack: () => void;
}

const THEME_OPTIONS: readonly {
  id: ThemeMode;
  label: string;
  Icon: typeof Sun;
}[] = [
  { id: 'system', label: 'System Auto', Icon: DeviceMobile },
  { id: 'dark', label: 'Dark', Icon: Moon },
  { id: 'light', label: 'Light', Icon: Sun },
];

const SPEECH_RATES: readonly number[] = [0.85, 1.0, 1.2, 1.45];

const IDLE_UNLOAD_OPTIONS: readonly number[] = [30, 60, 120, 300];

export function SettingsTab({
  hardware,
  settings,
  overlayVisible,
  permissions,
  modelWeights,
  byokConfig,
  permissionFeedback,
  onUpdateSettings,
  onToggleOverlay,
  onGrantPermission,
  onRecheckPermissions,
  onVerifyAllModels,
  onOpenByokVault,
  onBack,
}: SettingsTabProps) {
  const { themeMode, resolvedTheme, setThemeMode } = useTheme();
  const [ttsMessage, setTtsMessage] = useState('');
  const [calibrating, setCalibrating] = useState(false);
  const [calibrationNote, setCalibrationNote] = useState('');
  const [modelSyncNote, setModelSyncNote] = useState('');

  const mandatoryCount = permissions.filter((p) => p.tier === 'mandatory').length;
  const mandatoryGranted = permissions.filter(
    (p) => p.tier === 'mandatory' && p.granted
  ).length;
  const totalVerifiedMb = modelWeights
    .filter((m) => m.status === 'verified')
    .reduce((sum, m) => sum + m.sizeMb, 0);

  const handleOpenTts = async () => {
    const res = await jarvisBridge.openSystemTtsSettings();
    setTtsMessage(res.message);
  };

  const handleRunCalibration = async () => {
    if (calibrating) return;
    setCalibrating(true);
    setCalibrationNote('Running 2s Big/Little & RAM audit...');
    window.setTimeout(() => {
      void jarvisBridge.runCalibration().then((res) => {
        setCalibrating(false);
        setCalibrationNote(res.message);
      });
    }, 900);
  };

  const handleTriggerModels = async () => {
    onVerifyAllModels();
    const res = await jarvisBridge.downloadOfflineModels();
    setModelSyncNote(res.message);
  };

  return (
    <section
      id="panel-settings"
      aria-label="Jarvis OS Settings"
      className="jarvis-tab-enter flex flex-col gap-6"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to previous screen"
            className="min-h-[44px] min-w-[44px] rounded-[12px] jarvis-card text-[var(--ink-primary)] hover:border-[var(--accent-cyan)] flex items-center justify-center cursor-pointer motion-jarvis-fast active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-cyan)]"
          >
            <ArrowLeft size={18} weight="regular" />
          </button>
          <div className="min-w-0">
            <h1 className="heading-5 text-[var(--ink-primary)]">Settings</h1>
            <p className="caption-4 text-[var(--ink-muted)] mt-0.5">
              Appearance, Audio, Gaming, RAM &amp; Android Permissions
            </p>
          </div>
        </div>
      </div>

      {/* 1. Appearance */}
      <div className="rounded-[22px] jarvis-card p-4 flex flex-col gap-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {resolvedTheme === 'dark' ? (
              <Moon size={18} weight="fill" className="text-[var(--accent-cyan)]" />
            ) : (
              <Sun size={18} weight="fill" className="text-[var(--accent-amber)]" />
            )}
            <h2 className="title-3 text-[var(--ink-primary)]">Appearance</h2>
          </div>
          <span className="caption-4 text-[var(--accent-cyan)]">
            {themeMode === 'system'
              ? `Auto (${resolvedTheme === 'dark' ? 'Dark' : 'Light'})`
              : resolvedTheme === 'dark'
                ? 'Dark Active'
                : 'Light Active'}
          </span>
        </div>

        <div
          role="group"
          aria-label="Theme mode selector"
          className="grid grid-cols-3 gap-2"
        >
          {THEME_OPTIONS.map(({ id, label, Icon }) => {
            const selected = themeMode === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={selected}
                data-testid={`theme-option-${id}`}
                onClick={() => setThemeMode(id)}
                className={`min-h-[48px] px-2 py-2 rounded-[14px] border flex flex-col items-center justify-center gap-1 button-sm whitespace-nowrap cursor-pointer motion-jarvis-fast active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-cyan)] ${
                  selected
                    ? 'bg-[var(--accent-cyan-soft)] border-[var(--accent-cyan)] text-[var(--accent-cyan)]'
                    : 'bg-[var(--bg-surface-2)] border-transparent text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <Icon size={16} weight={selected ? 'fill' : 'regular'} />
                <span className="caption-5">{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Voice & Audio */}
      <div className="rounded-[22px] jarvis-card p-4 flex flex-col gap-4">
        <div className="flex items-center gap-2">
          <Microphone size={18} weight="regular" className="text-[var(--accent-cyan)]" />
          <h2 className="title-3 text-[var(--ink-primary)]">Voice &amp; Audio</h2>
        </div>

        {/* Wake Word Toggle */}
        <div className="rounded-[14px] bg-[var(--bg-surface-2)] p-3 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="title-4 text-[var(--ink-primary)]">
              Wake Word (&ldquo;Jarvis&rdquo;)
            </p>
            <p className="body-6 text-[var(--ink-secondary)]">
              Always on low power Sherpa ONNX KWS listener
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.wakeWordEnabled}
            onClick={() =>
              onUpdateSettings({ wakeWordEnabled: !settings.wakeWordEnabled })
            }
            className={`min-h-[40px] min-w-[58px] px-3 rounded-[10px] border caption-4 cursor-pointer motion-jarvis-fast active:scale-[0.98] ${
              settings.wakeWordEnabled
                ? 'bg-[var(--accent-emerald-soft)] border-[var(--accent-emerald)]/50 text-[var(--accent-emerald)]'
                : 'bg-[var(--bg-surface-1)] border-[var(--border-subtle)] text-[var(--ink-muted)]'
            }`}
          >
            {settings.wakeWordEnabled ? 'ON' : 'OFF'}
          </button>
        </div>

        {/* Speech Speed */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="title-4 text-[var(--ink-primary)]">
              Bangla TTS Speech Speed
            </span>
            <span className="caption-4 text-[var(--accent-cyan)]">
              {settings.speechRate.toFixed(2)}x
            </span>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {SPEECH_RATES.map((rate) => {
              const selected = Math.abs(settings.speechRate - rate) < 0.01;
              return (
                <button
                  key={rate}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => onUpdateSettings({ speechRate: rate })}
                  className={`min-h-[40px] rounded-[10px] border caption-4 cursor-pointer motion-jarvis-fast active:scale-[0.98] ${
                    selected
                      ? 'bg-[var(--accent-cyan-soft)] border-[var(--accent-cyan)] text-[var(--accent-cyan)]'
                      : 'bg-[var(--bg-surface-2)] border-transparent text-[var(--ink-secondary)]'
                  }`}
                >
                  {rate}x
                </button>
              );
            })}
          </div>
        </div>

        {/* Set Jarvis Bangla TTS Redirect */}
        <button
          type="button"
          onClick={() => void handleOpenTts()}
          className="w-full text-left rounded-[14px] bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] hover:border-[var(--accent-cyan)] p-3 flex items-center justify-between gap-3 cursor-pointer motion-jarvis-fast active:scale-[0.98]"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <SpeakerHigh size={18} className="text-[var(--accent-cyan)] shrink-0" />
            <div className="min-w-0">
              <p className="title-4 text-[var(--ink-primary)]">
                Set Jarvis Bangla TTS
              </p>
              <p className="body-6 text-[var(--ink-secondary)]">
                1 tap redirect to Android Text to Speech system engine
              </p>
            </div>
          </div>
          <ArrowSquareOut size={16} className="text-[var(--ink-muted)] shrink-0" />
        </button>

        {ttsMessage && (
          <p className="caption-4 text-[var(--accent-cyan)]">{ttsMessage}</p>
        )}
      </div>

      {/* 3. Floating Overlay & Gaming */}
      <div className="rounded-[22px] jarvis-card p-4 flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <GameController size={18} weight="regular" className="text-[var(--accent-emerald)]" />
          <h2 className="title-3 text-[var(--ink-primary)]">
            Floating Overlay &amp; Gaming
          </h2>
        </div>

        <div className="rounded-[14px] bg-[var(--bg-surface-2)] p-3 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="title-4 text-[var(--ink-primary)]">
              Game Safe Floating HUD
            </p>
            <p className="body-6 text-[var(--ink-secondary)]">
              Non focusable voice pill over active games without touch hijack
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={overlayVisible}
            onClick={onToggleOverlay}
            className={`min-h-[40px] min-w-[58px] px-3 rounded-[10px] border caption-4 cursor-pointer motion-jarvis-fast active:scale-[0.98] ${
              overlayVisible
                ? 'bg-[var(--accent-cyan-soft)] border-[var(--accent-cyan)]/50 text-[var(--accent-cyan)]'
                : 'bg-[var(--bg-surface-1)] border-[var(--border-subtle)] text-[var(--ink-muted)]'
            }`}
          >
            {overlayVisible ? 'ON' : 'OFF'}
          </button>
        </div>

        <div className="rounded-[14px] bg-[var(--bg-surface-2)] p-3 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="title-4 text-[var(--ink-primary)]">
              Auto FPS Guard During Games
            </p>
            <p className="body-6 text-[var(--ink-secondary)]">
              Pin 1 Big Core to active game and defer heavy AI jobs
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.autoFpsGuard}
            onClick={() =>
              onUpdateSettings({ autoFpsGuard: !settings.autoFpsGuard })
            }
            className={`min-h-[40px] min-w-[58px] px-3 rounded-[10px] border caption-4 cursor-pointer motion-jarvis-fast active:scale-[0.98] ${
              settings.autoFpsGuard
                ? 'bg-[var(--accent-emerald-soft)] border-[var(--accent-emerald)]/50 text-[var(--accent-emerald)]'
                : 'bg-[var(--bg-surface-1)] border-[var(--border-subtle)] text-[var(--ink-muted)]'
            }`}
          >
            {settings.autoFpsGuard ? 'ON' : 'OFF'}
          </button>
        </div>
      </div>

      {/* 4. Hardware & RAM */}
      <div className="rounded-[22px] jarvis-card p-4 flex flex-col gap-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Cpu size={18} weight="regular" className="text-[var(--accent-amber)]" />
            <h2 className="title-3 text-[var(--ink-primary)]">
              Hardware &amp; RAM
            </h2>
          </div>
          <span className="caption-4 text-[var(--accent-emerald)]">
            {hardware.totalRamGb.toFixed(2)} GB Flagship
          </span>
        </div>

        <div className="rounded-[14px] bg-[var(--bg-surface-2)] p-3 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="caption-4 text-[var(--ink-muted)]">SoC Profile</span>
            <span className="caption-3 text-[var(--ink-primary)]">
              {hardware.socName}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="caption-4 text-[var(--ink-muted)]">UI Core Lock</span>
            <span className="caption-3 text-[var(--accent-emerald)]">
              1 Big Core Reserved
            </span>
          </div>
          <button
            type="button"
            disabled={calibrating}
            onClick={() => void handleRunCalibration()}
            className="mt-1 min-h-[42px] px-3 py-2 rounded-[10px] bg-[var(--bg-surface-1)] border border-[var(--border-strong)] hover:border-[var(--accent-emerald)] text-[var(--ink-primary)] button-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 motion-jarvis-fast active:scale-[0.98]"
          >
            <SlidersHorizontal size={15} className="text-[var(--accent-cyan)]" />
            <span>{calibrating ? 'Calibrating...' : 'Re run 2s Calibration'}</span>
          </button>
          {calibrationNote && (
            <p className="caption-5 text-[var(--accent-emerald)]">
              {calibrationNote}
            </p>
          )}
        </div>

        <div className="rounded-[14px] bg-[var(--bg-surface-2)] p-3 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="title-4 text-[var(--ink-primary)]">
              Auto Freeze Background Apps
            </p>
            <p className="body-6 text-[var(--ink-secondary)]">
              Reclaim dead RAM before loading Qwen 0.5B while protecting games
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.autoFreezeBackground}
            onClick={() =>
              onUpdateSettings({
                autoFreezeBackground: !settings.autoFreezeBackground,
              })
            }
            className={`min-h-[40px] min-w-[58px] px-3 rounded-[10px] border caption-4 cursor-pointer motion-jarvis-fast active:scale-[0.98] ${
              settings.autoFreezeBackground
                ? 'bg-[var(--accent-emerald-soft)] border-[var(--accent-emerald)]/50 text-[var(--accent-emerald)]'
                : 'bg-[var(--bg-surface-1)] border-[var(--border-subtle)] text-[var(--ink-muted)]'
            }`}
          >
            {settings.autoFreezeBackground ? 'ON' : 'OFF'}
          </button>
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="title-4 text-[var(--ink-primary)]">
              LLM Idle Unload Timer
            </span>
            <span className="caption-4 text-[var(--accent-amber)]">
              {settings.llmIdleUnloadSeconds}s Watchdog
            </span>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {IDLE_UNLOAD_OPTIONS.map((seconds) => {
              const selected = settings.llmIdleUnloadSeconds === seconds;
              return (
                <button
                  key={seconds}
                  type="button"
                  aria-pressed={selected}
                  onClick={() =>
                    onUpdateSettings({ llmIdleUnloadSeconds: seconds })
                  }
                  className={`min-h-[40px] rounded-[10px] border caption-4 cursor-pointer motion-jarvis-fast active:scale-[0.98] ${
                    selected
                      ? 'bg-[var(--accent-amber-soft)] border-[var(--accent-amber)] text-[var(--accent-amber)]'
                      : 'bg-[var(--bg-surface-2)] border-transparent text-[var(--ink-secondary)]'
                  }`}
                >
                  {seconds}s
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 5. Permissions Manager */}
      <div className="rounded-[22px] jarvis-card p-4 flex flex-col gap-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck size={18} weight="regular" className="text-[var(--accent-cyan)]" />
            <h2 className="title-3 text-[var(--ink-primary)]">
              Permissions Manager
            </h2>
          </div>
          <span
            className={`caption-4 ${
              mandatoryGranted === mandatoryCount
                ? 'text-[var(--accent-emerald)]'
                : 'text-[var(--accent-red)]'
            }`}
          >
            {mandatoryGranted} / {mandatoryCount} Core
          </span>
        </div>

        <div className="flex flex-col gap-2">
          {permissions.map((perm) => (
            <div
              key={perm.id}
              className="rounded-[14px] bg-[var(--bg-surface-2)] p-3 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <p className="title-4 text-[var(--ink-primary)]">
                    {perm.label}
                  </p>
                  <span
                    className={`caption-5 px-1.5 py-0.5 rounded-[6px] ${
                      perm.tier === 'mandatory'
                        ? 'bg-[var(--accent-red-soft)] text-[var(--accent-red)]'
                        : 'bg-[var(--bg-surface-3)] text-[var(--ink-muted)]'
                    }`}
                  >
                    {perm.tier === 'mandatory' ? 'Required' : 'Recommended'}
                  </span>
                </div>
                <p className="body-6 text-[var(--ink-secondary)] mt-0.5">
                  {perm.description}
                </p>
              </div>

              {perm.granted ? (
                <span className="min-h-[36px] px-2.5 py-1 rounded-[10px] bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)] caption-4 whitespace-nowrap shrink-0 flex items-center gap-1">
                  <CheckCircle size={14} weight="fill" />
                  <span>Granted</span>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => onGrantPermission(perm.id)}
                  className="min-h-[40px] px-3 py-1.5 rounded-[10px] bg-[var(--accent-cyan)] text-[#FFFFFF] button-sm whitespace-nowrap shrink-0 cursor-pointer motion-jarvis-fast active:scale-[0.98]"
                >
                  Grant Now
                </button>
              )}
            </div>
          ))}
        </div>

        {permissionFeedback && (
          <div className="flex items-center gap-2 caption-4 text-[var(--accent-cyan)]">
            <WarningCircle size={15} weight="fill" />
            <span>{permissionFeedback}</span>
          </div>
        )}

        <button
          type="button"
          onClick={onRecheckPermissions}
          className="min-h-[42px] px-3 py-2 rounded-[12px] bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] text-[var(--ink-primary)] button-sm cursor-pointer motion-jarvis-fast active:scale-[0.98]"
        >
          Re check All Android Permissions
        </button>
      </div>

      {/* 6. Storage, Offline Models & BYOK Link */}
      <div className="rounded-[22px] jarvis-card p-4 flex flex-col gap-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <DownloadSimple size={18} weight="regular" className="text-[var(--accent-emerald)]" />
            <h2 className="title-3 text-[var(--ink-primary)]">
              Storage &amp; Models
            </h2>
          </div>
          <span className="caption-4 text-[var(--accent-emerald)]">
            {totalVerifiedMb} MB Ready
          </span>
        </div>

        <div className="flex flex-col gap-2">
          {modelWeights.map((model) => (
            <div
              key={model.id}
              className="rounded-[12px] bg-[var(--bg-surface-2)] px-3 py-2.5 flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <p className="title-4 text-[var(--ink-primary)] truncate">
                  {model.name}
                </p>
                <p className="caption-5 text-[var(--ink-muted)]">
                  {model.sizeMb} MB · {model.runtimeLabel}
                </p>
              </div>
              <span
                className={`caption-4 whitespace-nowrap shrink-0 ${
                  model.status === 'verified'
                    ? 'text-[var(--accent-emerald)]'
                    : model.status === 'downloading'
                      ? 'text-[var(--accent-amber)]'
                      : 'text-[var(--accent-red)]'
                }`}
              >
                {model.status === 'verified'
                  ? 'Verified'
                  : model.status === 'downloading'
                    ? 'Syncing'
                    : 'Missing'}
              </span>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => void handleTriggerModels()}
            className="min-h-[44px] px-3.5 py-2 rounded-[12px] bg-[var(--accent-emerald-soft)] border border-[var(--accent-emerald)]/45 text-[var(--accent-emerald)] button-sm flex items-center justify-center gap-2 cursor-pointer motion-jarvis-fast active:scale-[0.98]"
          >
            <DownloadSimple size={16} weight="bold" />
            <span>Verify &amp; Sync Weights</span>
          </button>

          <button
            type="button"
            onClick={onOpenByokVault}
            className="min-h-[44px] px-3.5 py-2 rounded-[12px] bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] hover:border-[var(--accent-cyan)] text-[var(--ink-primary)] button-sm flex items-center justify-center gap-2 cursor-pointer motion-jarvis-fast active:scale-[0.98]"
          >
            <Key size={16} className="text-[var(--accent-cyan)]" />
            <span>
              BYOK Vault ({byokConfig.hasStoredKey ? 'Armed' : 'Offline'})
            </span>
          </button>
        </div>

        {modelSyncNote && (
          <p className="caption-4 text-[var(--accent-emerald)]">{modelSyncNote}</p>
        )}
      </div>
    </section>
  );
}
