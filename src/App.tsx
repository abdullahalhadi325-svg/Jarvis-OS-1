import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_ANDROID_PERMISSIONS,
  getMissingMandatoryPermissions,
  jarvisBridge,
  loadStoredByokKeys,
} from './bridge/jarvisBridge';
import { BottomNav } from './components/BottomNav';
import { CoreTab } from './components/CoreTab';
import { FloatingOverlayPill } from './components/FloatingOverlayPill';
import { FocusTab } from './components/FocusTab';
import { HubTab } from './components/HubTab';
import { OrganizerTab } from './components/OrganizerTab';
import {
  PermissionStartupModal,
  PermissionWarningBanner,
} from './components/PermissionGate';
import { SettingsTab } from './components/SettingsTab';
import { TopStatusBar } from './components/TopStatusBar';
import { QUICK_TEST_COMMANDS } from './engine/commandConfig';
import type {
  AuditLogEntry,
  BlockedAppItem,
  ByokConfig,
  ByokProvider,
  CommandExecutionResult,
  FocusStrictness,
  JarvisSettingsState,
  JarvisTabId,
  JarvisViewId,
  ModelWeightItem,
  OrganizedFileItem,
  PermissionId,
  PermissionStatusItem,
  ScheduledTask,
  TaskDeliveryMode,
  TelemetrySnapshot,
} from './types/jarvis';
import {
  DEFAULT_BYOK_CONFIG,
  DEFAULT_HARDWARE_PROFILE,
  DEFAULT_TELEMETRY_SNAPSHOT,
  INITIAL_SCHEDULED_TASKS,
} from './utils/telemetry';

const INITIAL_AUDIT_LOG: AuditLogEntry[] = [
  {
    id: 'audit-boot-1',
    timestampIso: '2026-11-27T09:58:12.000Z',
    track: 'track_1',
    intentName: 'NPU Speech Warmup',
    inputSummary: 'Whisper Small + Bangla VITS preloaded',
    banglaResponse: 'বস, ভয়েস ইঞ্জিন প্রস্তুত আছে।',
    englishConfirmation: 'On device NPU acoustic pipeline armed',
    outcome: 'executed',
    latencyMs: 9,
    ramDeltaMb: 0,
  },
];

const INITIAL_BLOCKED_APPS: BlockedAppItem[] = [
  {
    id: 'app-fb',
    name: 'Facebook',
    packageName: 'com.facebook.katana',
    category: 'Social Feed',
    blocked: true,
  },
  {
    id: 'app-yt',
    name: 'YouTube',
    packageName: 'com.google.android.youtube',
    category: 'Video Stream',
    blocked: true,
  },
  {
    id: 'app-ig',
    name: 'Instagram',
    packageName: 'com.instagram.android',
    category: 'Social Reels',
    blocked: true,
  },
  {
    id: 'app-ff',
    name: 'Free Fire',
    packageName: 'com.dts.freefiremax',
    category: 'Mobile Game',
    blocked: true,
  },
  {
    id: 'app-tt',
    name: 'TikTok',
    packageName: 'com.zhiliaoapp.musically',
    category: 'Short Video',
    blocked: false,
  },
];

const INITIAL_STORAGE_FILES: OrganizedFileItem[] = [
  {
    id: 'file-1',
    fileName: 'Physics_Lecture_04.pdf',
    sourceFolder: 'Downloads',
    targetFolder: 'Documents/Study',
    sizeLabel: '4.6 MB',
    status: 'cluttered',
  },
  {
    id: 'file-2',
    fileName: 'Receipt_Bkash_Nov.jpg',
    sourceFolder: 'Screenshots',
    targetFolder: 'Pictures/Receipts',
    sizeLabel: '910 KB',
    status: 'cluttered',
  },
  {
    id: 'file-3',
    fileName: 'Assignment_Draft_v2.docx',
    sourceFolder: 'Downloads',
    targetFolder: 'Documents/Study',
    sizeLabel: '1.2 MB',
    status: 'cluttered',
  },
  {
    id: 'file-4',
    fileName: 'Screenshot_Match_MVP.png',
    sourceFolder: 'Screenshots',
    targetFolder: 'Pictures/Gaming',
    sizeLabel: '2.4 MB',
    status: 'cluttered',
  },
];

const INITIAL_MODEL_WEIGHTS: ModelWeightItem[] = [
  {
    id: 'qwen_gguf',
    name: 'Qwen 2.5 0.5B GGUF',
    sizeMb: 398,
    runtimeLabel: 'llama.cpp Q4_K_M',
    status: 'verified',
    checksumShort: 'a94f2c',
  },
  {
    id: 'whisper_int8',
    name: 'Whisper Small Int8',
    sizeMb: 194,
    runtimeLabel: 'Sherpa ONNX NPU',
    status: 'verified',
    checksumShort: '7e11b8',
  },
  {
    id: 'bangla_vits',
    name: 'Bangla VITS TTS',
    sizeMb: 34,
    runtimeLabel: 'Offline Bangla Voice',
    status: 'verified',
    checksumShort: '3c82d1',
  },
];

const SETTINGS_STORAGE_KEY = 'jarvis_os_settings_v1';

const DEFAULT_SETTINGS: JarvisSettingsState = {
  wakeWordEnabled: true,
  speechRate: 1.0,
  autoFpsGuard: true,
  autoFreezeBackground: true,
  llmIdleUnloadSeconds: 120,
};

function loadStoredSettings(): JarvisSettingsState {
  if (typeof window === 'undefined' || !window.localStorage) {
    return DEFAULT_SETTINGS;
  }
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<JarvisSettingsState>;
    return {
      wakeWordEnabled:
        typeof parsed.wakeWordEnabled === 'boolean'
          ? parsed.wakeWordEnabled
          : DEFAULT_SETTINGS.wakeWordEnabled,
      speechRate:
        typeof parsed.speechRate === 'number'
          ? parsed.speechRate
          : DEFAULT_SETTINGS.speechRate,
      autoFpsGuard:
        typeof parsed.autoFpsGuard === 'boolean'
          ? parsed.autoFpsGuard
          : DEFAULT_SETTINGS.autoFpsGuard,
      autoFreezeBackground:
        typeof parsed.autoFreezeBackground === 'boolean'
          ? parsed.autoFreezeBackground
          : DEFAULT_SETTINGS.autoFreezeBackground,
      llmIdleUnloadSeconds:
        typeof parsed.llmIdleUnloadSeconds === 'number'
          ? parsed.llmIdleUnloadSeconds
          : DEFAULT_SETTINGS.llmIdleUnloadSeconds,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function resolveInitialByok(keys: Record<ByokProvider, string>): ByokConfig {
  const providers: ByokProvider[] = ['gemini', 'groq', 'openrouter'];
  const active = providers.find((p) => keys[p].trim().length > 0);
  if (!active) {
    return DEFAULT_BYOK_CONFIG;
  }
  return {
    ...DEFAULT_BYOK_CONFIG,
    enabled: true,
    provider: active,
    hasStoredKey: true,
  };
}

export default function App() {
  const [activeView, setActiveView] = useState<JarvisViewId>('core');
  const [lastPrimaryTab, setLastPrimaryTab] = useState<JarvisTabId>('core');
  const [telemetry, setTelemetry] = useState<TelemetrySnapshot>(
    DEFAULT_TELEMETRY_SNAPSHOT
  );

  useEffect(() => {
    let active = true;
    const syncLiveTelemetry = async () => {
      try {
        const live = await jarvisBridge.getLiveTelemetry();
        if (!active || live.platform !== 'android') return;
        setTelemetry((prev) => ({
          ...prev,
          batteryPercent: live.batteryPercent,
          totalRamGb: live.totalRamGb > 0 ? live.totalRamGb : prev.totalRamGb,
          usedRamGb: live.usedRamGb >= 0 ? live.usedRamGb : prev.usedRamGb,
          thermalState: live.thermalState,
          capturedAtIso: new Date().toISOString(),
        }));
      } catch {
        // ignore telemetry read error
      }
    };
    void syncLiveTelemetry();
    const id = window.setInterval(() => void syncLiveTelemetry(), 15000);
    return () => {
      active = false;
      window.clearInterval(id);
    };
  }, []);

  const [scheduledTasks, setScheduledTasks] = useState<ScheduledTask[]>(
    INITIAL_SCHEDULED_TASKS
  );
  const [auditLog, setAuditLog] = useState<AuditLogEntry[]>(INITIAL_AUDIT_LOG);
  const [lastResult, setLastResult] = useState<CommandExecutionResult | null>(
    null
  );
  const [isListening, setIsListening] = useState(false);
  const [overlayVisible, setOverlayVisible] = useState(false);

  // Settings shared state
  const [settings, setSettings] = useState<JarvisSettingsState>(() =>
    loadStoredSettings()
  );

  // Startup Permissions Gate state
  const [permissions, setPermissions] = useState<PermissionStatusItem[]>(() =>
    DEFAULT_ANDROID_PERMISSIONS.map((p) => ({ ...p }))
  );
  const [permissionModalOpen, setPermissionModalOpen] = useState(false);
  const [permissionFeedback, setPermissionFeedback] = useState('');
  const startupCheckDoneRef = useRef(false);

  // Focus Guardian shared state
  const [studyLockEnabled, setStudyLockEnabled] = useState(true);
  const [studyStrictness, setStudyStrictness] =
    useState<FocusStrictness>('strict');
  const [windowStart24h, setWindowStart24h] = useState('18:30');
  const [windowEnd24h, setWindowEnd24h] = useState('22:00');
  const [blockedApps, setBlockedApps] =
    useState<BlockedAppItem[]>(INITIAL_BLOCKED_APPS);
  const [microPassRemaining, setMicroPassRemaining] = useState(2);
  const [microPassSecondsLeft, setMicroPassSecondsLeft] = useState(0);

  // Organizer shared state
  const [storageFiles, setStorageFiles] =
    useState<OrganizedFileItem[]>(INITIAL_STORAGE_FILES);

  // Hub & BYOK Vault shared state
  const [storedByokKeys, setStoredByokKeys] = useState<
    Record<ByokProvider, string>
  >(() => loadStoredByokKeys());
  const [byokConfig, setByokConfig] = useState<ByokConfig>(() =>
    resolveInitialByok(loadStoredByokKeys())
  );
  const [modelWeights, setModelWeights] = useState<ModelWeightItem[]>(
    INITIAL_MODEL_WEIGHTS
  );

  const voiceCycleRef = useRef(0);
  const listenTimerRef = useRef<number | null>(null);

  const missingMandatory = useMemo(
    () => getMissingMandatoryPermissions(permissions),
    [permissions]
  );

  const refreshPermissions = useCallback(async (openModalIfMissing: boolean) => {
    const snapshot = await jarvisBridge.checkAllPermissions();
    setPermissions(snapshot.permissions);
    if (openModalIfMissing && !snapshot.allMandatoryGranted) {
      setPermissionModalOpen(true);
    }
  }, []);

  // Run startup permission check automatically on launch + recheck when returning from Android Settings
  useEffect(() => {
    if (!startupCheckDoneRef.current) {
      startupCheckDoneRef.current = true;
      void refreshPermissions(true);
    }

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void refreshPermissions(false);
      }
    };
    const handleFocus = () => {
      void refreshPermissions(false);
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', handleFocus);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', handleFocus);
    };
  }, [refreshPermissions]);

  useEffect(() => {
    return () => {
      if (listenTimerRef.current !== null) {
        window.clearTimeout(listenTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (microPassSecondsLeft <= 0) {
      return;
    }
    const interval = window.setInterval(() => {
      setMicroPassSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [microPassSecondsLeft]);

  const handleSelectTab = (tab: JarvisTabId) => {
    setLastPrimaryTab(tab);
    setActiveView(tab);
  };

  const handleToggleSettings = () => {
    if (activeView === 'settings') {
      setActiveView(lastPrimaryTab);
    } else {
      setActiveView('settings');
    }
  };

  const handleUpdateSettings = (patch: Partial<JarvisSettingsState>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      if (typeof window !== 'undefined' && window.localStorage) {
        try {
          window.localStorage.setItem(
            SETTINGS_STORAGE_KEY,
            JSON.stringify(next)
          );
        } catch {
          // Restricted storage ignored safely
        }
      }
      return next;
    });
  };

  const handleGrantPermission = async (permissionId: PermissionId) => {
    const res = await jarvisBridge.openPermissionSettings({
      permissionType: permissionId,
    });
    setPermissionFeedback(res.message);
    await refreshPermissions(false);
  };

  const handleStartMicroPass = async () => {
    const res = await jarvisBridge.requestMicroPass({
      durationSeconds: 180,
      remainingToday: microPassRemaining,
    });
    if (res.granted) {
      setMicroPassRemaining(res.remainingAfter);
      setMicroPassSecondsLeft(res.durationSeconds);
    }
  };

  const handleExecuteCommand = async (commandText: string) => {
    const result = await jarvisBridge.executeCommand({
      commandText,
      byokConfig,
      activeForegroundApp: overlayVisible ? 'Free Fire MAX' : 'Jarvis OS',
    });

    setLastResult(result);

    if (result.intentId === 'study_lock_on') {
      setStudyLockEnabled(true);
    } else if (result.intentId === 'study_lock_off') {
      setStudyLockEnabled(false);
    } else if (result.intentId === 'micro_pass_3m' && microPassRemaining > 0) {
      void handleStartMicroPass();
    } else if (result.intentId === 'organize_storage') {
      const organized = await jarvisBridge.organizeStorage({
        files: storageFiles,
      });
      setStorageFiles(organized.updatedFiles);
    }

    setTelemetry((prev) => {
      const nextRam = Math.min(
        prev.totalRamGb,
        Math.max(
          2.6,
          Number((3.42 + result.ramDeltaMb / 1024).toFixed(2))
        )
      );
      return {
        ...prev,
        capturedAtIso: result.timestampIso,
        usedRamGb: nextRam,
        activeTrack: result.track,
        lastLatencyMs: result.latencyMs,
        llmState: result.track === 'track_2' ? 'ready' : 'standby',
      };
    });

    const newEntry: AuditLogEntry = {
      id: result.id,
      timestampIso: result.timestampIso,
      track: result.track,
      intentName: result.intentLabel,
      inputSummary: result.input,
      banglaResponse: result.banglaTts,
      englishConfirmation: result.englishConfirmation,
      outcome: result.outcome,
      latencyMs: result.latencyMs,
      ramDeltaMb: result.ramDeltaMb,
      gbnfPayloadJson: result.gbnfJson,
      frozenBackgroundApps: result.frozenBackgroundApps,
    };

    setAuditLog((prev) => [newEntry, ...prev].slice(0, 12));

    if (result.scheduledTask) {
      setScheduledTasks((prev) => [result.scheduledTask!, ...prev]);
    }
  };

  const handleVoiceTap = () => {
    if (isListening) {
      if (listenTimerRef.current !== null) {
        window.clearTimeout(listenTimerRef.current);
        listenTimerRef.current = null;
      }
      setIsListening(false);
      return;
    }

    setIsListening(true);
    const sample =
      QUICK_TEST_COMMANDS[voiceCycleRef.current % QUICK_TEST_COMMANDS.length];
    voiceCycleRef.current += 1;

    listenTimerRef.current = window.setTimeout(() => {
      setIsListening(false);
      listenTimerRef.current = null;
      void handleExecuteCommand(sample.label);
    }, 900);
  };

  const handleChangeTaskMode = (taskId: string, mode: TaskDeliveryMode) => {
    setScheduledTasks((prev) =>
      prev.map((task) =>
        task.id === taskId ? { ...task, deliveryMode: mode } : task
      )
    );
  };

  const handleToggleCancelTask = (taskId: string) => {
    setScheduledTasks((prev) =>
      prev.map((task) =>
        task.id === taskId
          ? {
              ...task,
              status: task.status === 'cancelled' ? 'pending' : 'cancelled',
            }
          : task
      )
    );
  };

  const handleSaveProviderKey = async (
    provider: ByokProvider,
    apiKey: string
  ): Promise<string> => {
    const res = await jarvisBridge.saveByokKey({ provider, apiKey });
    const nextKeys = { ...storedByokKeys, [provider]: apiKey.trim() };
    setStoredByokKeys(nextKeys);

    const hasCurrentKey = nextKeys[provider].length > 0;
    const fallbackProvider = (
      ['gemini', 'groq', 'openrouter'] as ByokProvider[]
    ).find((p) => nextKeys[p].length > 0);

    setByokConfig((prev) => ({
      ...prev,
      provider: hasCurrentKey ? provider : fallbackProvider ?? provider,
      enabled: Boolean(hasCurrentKey || fallbackProvider),
      hasStoredKey: Boolean(hasCurrentKey || fallbackProvider),
      lastVerifiedAtIso: hasCurrentKey ? new Date().toISOString() : undefined,
    }));

    return res.message;
  };

  const handleSelectProvider = (provider: ByokProvider) => {
    const hasKey = (storedByokKeys[provider] ?? '').trim().length > 0;
    const anyKey = (
      ['gemini', 'groq', 'openrouter'] as ByokProvider[]
    ).some((p) => (storedByokKeys[p] ?? '').trim().length > 0);

    setByokConfig((prev) => ({
      ...prev,
      provider,
      enabled: hasKey || anyKey,
      hasStoredKey: hasKey || anyKey,
    }));
  };

  const handleVerifyAllModels = () => {
    setModelWeights((prev) =>
      prev.map((item) => ({ ...item, status: 'verified' }))
    );
  };

  return (
    <div className="min-h-dvh w-full bg-[var(--bg-canvas)] text-[var(--ink-primary)] flex flex-col overflow-x-clip">
      <TopStatusBar
        hardware={DEFAULT_HARDWARE_PROFILE}
        telemetry={telemetry}
        settingsOpen={activeView === 'settings'}
        missingMandatoryCount={missingMandatory.length}
        onToggleSettings={handleToggleSettings}
      />

      {/* Persistent non-dismissible warning banner until all mandatory permissions are granted */}
      <PermissionWarningBanner
        missingMandatory={missingMandatory}
        onOpenGate={() => setPermissionModalOpen(true)}
        onQuickGrant={(permId) => void handleGrantPermission(permId)}
      />

      <PermissionStartupModal
        open={permissionModalOpen}
        permissions={permissions}
        lastIntentFeedback={permissionFeedback}
        onGrantPermission={(permId) => void handleGrantPermission(permId)}
        onRecheckAll={() => void refreshPermissions(false)}
        onContinueLimited={() => setPermissionModalOpen(false)}
      />

      <FloatingOverlayPill
        visible={overlayVisible}
        isListening={isListening}
        activeTrack={telemetry.activeTrack}
        lastLatencyMs={telemetry.lastLatencyMs}
        onTriggerVoice={handleVoiceTap}
        onDismiss={() => setOverlayVisible(false)}
      />

      <main className="flex-1 w-full px-4 pt-5 pb-28">
        <div className="mx-auto w-full max-w-4xl flex flex-col gap-8">
          {activeView === 'core' && (
            <CoreTab
              hardware={DEFAULT_HARDWARE_PROFILE}
              isListening={isListening}
              overlayVisible={overlayVisible}
              wakeWordEnabled={settings.wakeWordEnabled}
              lastResult={lastResult}
              scheduledTasks={scheduledTasks}
              auditLog={auditLog}
              onExecuteCommand={(cmd) => void handleExecuteCommand(cmd)}
              onVoiceTap={handleVoiceTap}
              onToggleOverlay={() => setOverlayVisible((prev) => !prev)}
              onChangeTaskMode={handleChangeTaskMode}
              onToggleCancelTask={handleToggleCancelTask}
            />
          )}

          {activeView === 'focus' && (
            <FocusTab
              studyLockEnabled={studyLockEnabled}
              strictness={studyStrictness}
              windowStart24h={windowStart24h}
              windowEnd24h={windowEnd24h}
              blockedApps={blockedApps}
              microPassRemaining={microPassRemaining}
              microPassSecondsLeft={microPassSecondsLeft}
              onUpdateStudyLock={(next) => {
                setStudyLockEnabled(next.enabled);
                setStudyStrictness(next.strictness);
                setWindowStart24h(next.windowStart24h);
                setWindowEnd24h(next.windowEnd24h);
              }}
              onToggleBlockedApp={(appId) =>
                setBlockedApps((prev) =>
                  prev.map((app) =>
                    app.id === appId ? { ...app, blocked: !app.blocked } : app
                  )
                )
              }
              onStartMicroPass={handleStartMicroPass}
              onEndMicroPass={() => setMicroPassSecondsLeft(0)}
            />
          )}

          {activeView === 'organizer' && (
            <OrganizerTab
              files={storageFiles}
              onUpdateFiles={setStorageFiles}
            />
          )}

          {activeView === 'hub' && (
            <HubTab
              byokConfig={byokConfig}
              storedKeys={storedByokKeys}
              modelWeights={modelWeights}
              missingMandatoryCount={missingMandatory.length}
              onSaveProviderKey={handleSaveProviderKey}
              onSelectProvider={handleSelectProvider}
              onUpdateModelStatus={(modelId, status) =>
                setModelWeights((prev) =>
                  prev.map((item) =>
                    item.id === modelId ? { ...item, status } : item
                  )
                )
              }
              onOpenSettings={() => setActiveView('settings')}
            />
          )}

          {activeView === 'settings' && (
            <SettingsTab
              hardware={DEFAULT_HARDWARE_PROFILE}
              settings={settings}
              overlayVisible={overlayVisible}
              permissions={permissions}
              modelWeights={modelWeights}
              byokConfig={byokConfig}
              permissionFeedback={permissionFeedback}
              onUpdateSettings={handleUpdateSettings}
              onToggleOverlay={() => setOverlayVisible((prev) => !prev)}
              onGrantPermission={(permId) => void handleGrantPermission(permId)}
              onRecheckPermissions={() => void refreshPermissions(false)}
              onVerifyAllModels={handleVerifyAllModels}
              onOpenByokVault={() => handleSelectTab('hub')}
              onBack={() => setActiveView(lastPrimaryTab)}
            />
          )}

          <footer className="pt-2 pb-2 flex items-center justify-center">
            <p className="caption-4 text-[var(--ink-muted)] text-center">
              Developed by Abdullah Al Hadi
            </p>
          </footer>
        </div>
      </main>

      <BottomNav activeView={activeView} onSelectTab={handleSelectTab} />
    </div>
  );
}
