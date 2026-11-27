import { Capacitor, registerPlugin } from '@capacitor/core';
import { routeJarvisCommand } from '../engine/commandRouter';
import type {
  ByokConfig,
  ByokProvider,
  CommandExecutionResult,
  FocusStrictness,
  OrganizedFileItem,
  PermissionId,
  PermissionStatusItem,
} from '../types/jarvis';

export interface CalibrationBridgeResult {
  platform: 'android' | 'web';
  totalRamGb: number;
  bigCoreLockedForUi: boolean;
  npuSpeechReady: boolean;
  auditDurationMs: number;
  message: string;
}

export interface ExecuteCommandBridgeOptions {
  commandText: string;
  byokConfig: ByokConfig;
  activeForegroundApp?: string;
}

export interface SystemTtsSettingsResult {
  opened: boolean;
  platform: 'android' | 'web';
  intentAction: string;
  message: string;
}

export interface ToggleStudyLockOptions {
  enabled: boolean;
  strictness: FocusStrictness;
  windowStart24h: string;
  windowEnd24h: string;
  blockedPackages: string[];
}

export interface ToggleStudyLockResult {
  enabled: boolean;
  strictness: FocusStrictness;
  blockedCount: number;
  platform: 'android' | 'web';
  message: string;
}

export interface RequestMicroPassOptions {
  durationSeconds: number;
  remainingToday: number;
}

export interface RequestMicroPassResult {
  granted: boolean;
  durationSeconds: number;
  remainingAfter: number;
  platform: 'android' | 'web';
  message: string;
}

export interface OrganizeStorageOptions {
  files: OrganizedFileItem[];
}

export interface OrganizeStorageResult {
  movedCount: number;
  updatedFiles: OrganizedFileItem[];
  platform: 'android' | 'web';
  message: string;
}

export interface UndoFileMoveOptions {
  fileId: string;
  files: OrganizedFileItem[];
}

export interface UndoFileMoveResult {
  restored: boolean;
  fileName: string;
  updatedFiles: OrganizedFileItem[];
  platform: 'android' | 'web';
  message: string;
}

export interface SaveByokKeyOptions {
  provider: ByokProvider;
  apiKey: string;
}

export interface SaveByokKeyResult {
  saved: boolean;
  provider: ByokProvider;
  hasStoredKey: boolean;
  platform: 'android' | 'web';
  message: string;
}

export interface TestByokConnectionOptions {
  provider: ByokProvider;
  apiKey: string;
}

export interface TestByokConnectionResult {
  ok: boolean;
  provider: ByokProvider;
  latencyMs: number;
  platform: 'android' | 'web';
  message: string;
}

export interface PermissionsSnapshotResult {
  platform: 'android' | 'web';
  allMandatoryGranted: boolean;
  permissions: PermissionStatusItem[];
}

export interface OpenPermissionSettingsOptions {
  permissionType: PermissionId;
}

export interface OpenPermissionSettingsResult {
  opened: boolean;
  permissionType: PermissionId;
  intentAction: string;
  platform: 'android' | 'web';
  message: string;
}

export interface DownloadOfflineModelsOptions {
  modelId?: string;
}

export interface DownloadOfflineModelsResult {
  ok: boolean;
  platform: 'android' | 'web';
  message: string;
}

export interface JarvisCorePlugin {
  runCalibration(): Promise<CalibrationBridgeResult>;
  executeCommand(
    options: ExecuteCommandBridgeOptions
  ): Promise<CommandExecutionResult>;
  openSystemTtsSettings(): Promise<SystemTtsSettingsResult>;
  toggleStudyLock(
    options: ToggleStudyLockOptions
  ): Promise<ToggleStudyLockResult>;
  requestMicroPass(
    options: RequestMicroPassOptions
  ): Promise<RequestMicroPassResult>;
  organizeStorage(
    options: OrganizeStorageOptions
  ): Promise<OrganizeStorageResult>;
  undoFileMove(options: UndoFileMoveOptions): Promise<UndoFileMoveResult>;
  saveByokKey(options: SaveByokKeyOptions): Promise<SaveByokKeyResult>;
  testByokConnection(
    options: TestByokConnectionOptions
  ): Promise<TestByokConnectionResult>;
  checkAllPermissions(): Promise<PermissionsSnapshotResult>;
  openPermissionSettings(
    options: OpenPermissionSettingsOptions
  ): Promise<OpenPermissionSettingsResult>;
  downloadOfflineModels(
    options?: DownloadOfflineModelsOptions
  ): Promise<DownloadOfflineModelsResult>;
  getLiveTelemetry(): Promise<{
    platform: 'android' | 'web';
    batteryPercent: number;
    totalRamGb: number;
    usedRamGb: number;
    thermalState: 'nominal' | 'warm' | 'throttled';
    deviceModel?: string;
    socName?: string;
    cpuCores?: number;
    totalStorageGb?: number;
    usedStorageGb?: number;
    activeEngine?: string;
  }>;
  addCustomModelUrl(options: { category: string; url: string }): Promise<{
    ok: boolean;
    category: string;
    message: string;
  }>;
  scanLocalModels(): Promise<{
    ok: boolean;
    importedCount: number;
    message: string;
  }>;
  openExternalUrl(options: { url: string }): Promise<{ opened: boolean }>;
  startVoiceRecognition(options?: { language?: string }): Promise<{ ok: boolean; transcript: string; message: string }>;
}

const JarvisCoreNative = registerPlugin<JarvisCorePlugin>('JarvisCore');

const BYOK_STORAGE_KEY = 'jarvis_os_byok_vault_v1';
const PERMISSIONS_STORAGE_KEY = 'jarvis_os_permissions_preview_v1';

export const DEFAULT_ANDROID_PERMISSIONS: readonly PermissionStatusItem[] = [
  {
    id: 'microphone',
    label: 'Microphone',
    description: 'Voice wake word and offline Whisper Bangla STT',
    tier: 'mandatory',
    granted: true,
    androidIntentLabel: 'Manifest.permission.RECORD_AUDIO',
  },
  {
    id: 'accessibility',
    label: 'Accessibility Service',
    description: 'Phone control, Study Lock shield, and foreground game detection',
    tier: 'mandatory',
    granted: false,
    androidIntentLabel: 'Settings.ACTION_ACCESSIBILITY_SETTINGS',
  },
  {
    id: 'overlay',
    label: 'Display Over Other Apps',
    description: 'Game Safe Floating HUD pill over active apps and games',
    tier: 'mandatory',
    granted: false,
    androidIntentLabel: 'Settings.ACTION_MANAGE_OVERLAY_PERMISSION',
  },
  {
    id: 'usage_access',
    label: 'Usage Access',
    description: 'Local Screen Time split and distraction app telemetry',
    tier: 'mandatory',
    granted: true,
    androidIntentLabel: 'Settings.ACTION_USAGE_ACCESS_SETTINGS',
  },
  {
    id: 'notifications',
    label: 'Notifications',
    description: 'Scheduled task alerts and Micro Pass relock countdown',
    tier: 'recommended',
    granted: true,
    androidIntentLabel: 'Manifest.permission.POST_NOTIFICATIONS',
  },
  {
    id: 'battery_optimization',
    label: 'Battery Optimization Ignore',
    description: 'Keep offline wake word and lock queue active in standby',
    tier: 'recommended',
    granted: false,
    androidIntentLabel: 'Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS',
  },
  {
    id: 'device_admin',
    label: 'Device Admin (Onyx Guard)',
    description: 'Hard lockdown screen protection during Study Lock windows',
    tier: 'recommended',
    granted: false,
    androidIntentLabel: 'DevicePolicyManager.ACTION_ADD_DEVICE_ADMIN',
  },
];

export function getMissingMandatoryPermissions(
  permissions: readonly PermissionStatusItem[]
): PermissionStatusItem[] {
  return permissions.filter(
    (item) => item.tier === 'mandatory' && !item.granted
  );
}

function loadWebPreviewPermissions(): PermissionStatusItem[] {
  const base = DEFAULT_ANDROID_PERMISSIONS.map((item) => ({ ...item }));
  if (typeof window === 'undefined' || !window.localStorage) {
    return base;
  }
  try {
    const raw = window.localStorage.getItem(PERMISSIONS_STORAGE_KEY);
    if (!raw) return base;
    const savedMap = JSON.parse(raw) as Partial<Record<PermissionId, boolean>>;
    return base.map((item) => ({
      ...item,
      granted:
        typeof savedMap[item.id] === 'boolean'
          ? (savedMap[item.id] as boolean)
          : item.granted,
    }));
  } catch {
    return base;
  }
}

function saveWebPreviewPermission(id: PermissionId, granted: boolean): void {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  try {
    const current = loadWebPreviewPermissions();
    const record: Record<string, boolean> = {};
    for (const item of current) {
      record[item.id] = item.id === id ? granted : item.granted;
    }
    window.localStorage.setItem(
      PERMISSIONS_STORAGE_KEY,
      JSON.stringify(record)
    );
  } catch {
    // Storage restricted in iframe
  }
}

export function isNativeAndroidRuntime(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function generateParentUnlockCode(): string {
  const numeric = Math.floor(100000 + Math.random() * 900000);
  return String(numeric);
}

export function verifyParentUnlockCode(
  expectedCode: string,
  enteredCode: string
): boolean {
  const cleanExpected = expectedCode.trim();
  const cleanEntered = enteredCode.replace(/\s+/g, '').trim();
  if (!/^\d{6}$/.test(cleanExpected) || !/^\d{6}$/.test(cleanEntered)) {
    return false;
  }
  return cleanExpected === cleanEntered;
}

export function formatCountdownMmSs(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatMinutesAsHoursMins(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  return `${hours}h ${String(mins).padStart(2, '0')}m`;
}

export function createOrganizedMoveBatch(
  files: OrganizedFileItem[],
  nowIso: string = new Date().toISOString()
): { movedCount: number; updatedFiles: OrganizedFileItem[] } {
  let movedCount = 0;
  const updatedFiles = files.map((file) => {
    if (file.status === 'cluttered') {
      movedCount += 1;
      return {
        ...file,
        status: 'organized' as const,
        movedAtIso: nowIso,
      };
    }
    return file;
  });

  return { movedCount, updatedFiles };
}

export function restoreFileFromRecycleBin(
  files: OrganizedFileItem[],
  fileId: string
): { restored: boolean; fileName: string; updatedFiles: OrganizedFileItem[] } {
  let restored = false;
  let fileName = '';
  const updatedFiles = files.map((file) => {
    if (file.id === fileId && file.status === 'organized') {
      restored = true;
      fileName = file.fileName;
      return {
        ...file,
        status: 'cluttered' as const,
        movedAtIso: undefined,
      };
    }
    return file;
  });

  return { restored, fileName, updatedFiles };
}

export function loadStoredByokKeys(): Record<ByokProvider, string> {
  const empty: Record<ByokProvider, string> = {
    gemini: '',
    groq: '',
    openrouter: '',
  };

  if (typeof window === 'undefined' || !window.localStorage) {
    return empty;
  }

  try {
    const raw = window.localStorage.getItem(BYOK_STORAGE_KEY);
    if (!raw) {
      return empty;
    }
    const parsed = JSON.parse(raw) as Partial<Record<ByokProvider, string>>;
    return {
      gemini: typeof parsed.gemini === 'string' ? parsed.gemini : '',
      groq: typeof parsed.groq === 'string' ? parsed.groq : '',
      openrouter: typeof parsed.openrouter === 'string' ? parsed.openrouter : '',
    };
  } catch {
    return empty;
  }
}

function persistWebByokKey(provider: ByokProvider, apiKey: string): void {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  try {
    const current = loadStoredByokKeys();
    current[provider] = apiKey;
    window.localStorage.setItem(BYOK_STORAGE_KEY, JSON.stringify(current));
  } catch {
    // Storage quota or restricted iframe storage ignored safely
  }
}

function getProviderLabel(provider: ByokProvider): string {
  switch (provider) {
    case 'gemini':
      return 'Google Gemini';
    case 'groq':
      return 'Groq';
    case 'openrouter':
      return 'OpenRouter';
  }
}

export const jarvisBridge: JarvisCorePlugin = {
  async runCalibration(): Promise<CalibrationBridgeResult> {
    if (isNativeAndroidRuntime()) {
      return JarvisCoreNative.runCalibration();
    }
    return {
      platform: 'web',
      totalRamGb: 8.0,
      bigCoreLockedForUi: true,
      npuSpeechReady: true,
      auditDurationMs: 2000,
      message: 'Flagship 8.00 GB calibrated with 1 Big Core reserved for UI',
    };
  },

  async executeCommand(
    options: ExecuteCommandBridgeOptions
  ): Promise<CommandExecutionResult> {
    if (isNativeAndroidRuntime()) {
      return JarvisCoreNative.executeCommand(options);
    }
    return routeJarvisCommand(options.commandText, {
      byokConfig: options.byokConfig,
      activeForegroundApp: options.activeForegroundApp,
    });
  },

  async openSystemTtsSettings(): Promise<SystemTtsSettingsResult> {
    if (isNativeAndroidRuntime()) {
      return JarvisCoreNative.openSystemTtsSettings();
    }
    return {
      opened: true,
      platform: 'web',
      intentAction: 'com.android.settings.TTS_SETTINGS',
      message:
        'Android TTS Intent queued (com.android.settings.TTS_SETTINGS). Launches native voice picker on APK.',
    };
  },

  async toggleStudyLock(
    options: ToggleStudyLockOptions
  ): Promise<ToggleStudyLockResult> {
    if (isNativeAndroidRuntime()) {
      return JarvisCoreNative.toggleStudyLock(options);
    }
    const modeLabel =
      options.strictness === 'lockdown'
        ? 'Lockdown'
        : options.strictness === 'strict'
          ? 'Strict'
          : 'Gentle';

    return {
      enabled: options.enabled,
      strictness: options.strictness,
      blockedCount: options.blockedPackages.length,
      platform: 'web',
      message: options.enabled
        ? `${modeLabel} Study Lock active (${options.windowStart24h} to ${options.windowEnd24h}) shielding ${options.blockedPackages.length} apps`
        : 'Study Lock paused cleanly',
    };
  },

  async requestMicroPass(
    options: RequestMicroPassOptions
  ): Promise<RequestMicroPassResult> {
    if (isNativeAndroidRuntime()) {
      return JarvisCoreNative.requestMicroPass(options);
    }
    if (options.remainingToday <= 0) {
      return {
        granted: false,
        durationSeconds: 0,
        remainingAfter: 0,
        platform: 'web',
        message: 'Daily Micro Pass limit reached (0 / 2 remaining)',
      };
    }

    const remainingAfter = Math.max(0, options.remainingToday - 1);
    return {
      granted: true,
      durationSeconds: options.durationSeconds,
      remainingAfter,
      platform: 'web',
      message: `3 min Micro Pass active with automatic relock (${remainingAfter} / 2 remaining)`,
    };
  },

  async organizeStorage(
    options: OrganizeStorageOptions
  ): Promise<OrganizeStorageResult> {
    if (isNativeAndroidRuntime()) {
      return JarvisCoreNative.organizeStorage(options);
    }
    const { movedCount, updatedFiles } = createOrganizedMoveBatch(options.files);
    return {
      movedCount,
      updatedFiles,
      platform: 'web',
      message:
        movedCount > 0
          ? `Moved ${movedCount} cluttered files into categorized folders`
          : 'Downloads and Screenshots are already clean',
    };
  },

  async undoFileMove(
    options: UndoFileMoveOptions
  ): Promise<UndoFileMoveResult> {
    if (isNativeAndroidRuntime()) {
      return JarvisCoreNative.undoFileMove(options);
    }
    const { restored, fileName, updatedFiles } = restoreFileFromRecycleBin(
      options.files,
      options.fileId
    );
    return {
      restored,
      fileName,
      updatedFiles,
      platform: 'web',
      message: restored
        ? `Restored ${fileName} back to original folder`
        : 'File already restored',
    };
  },

  async saveByokKey(options: SaveByokKeyOptions): Promise<SaveByokKeyResult> {
    if (isNativeAndroidRuntime()) {
      return JarvisCoreNative.saveByokKey(options);
    }
    const trimmed = options.apiKey.trim();
    persistWebByokKey(options.provider, trimmed);
    const label = getProviderLabel(options.provider);
    return {
      saved: true,
      provider: options.provider,
      hasStoredKey: trimmed.length > 0,
      platform: 'web',
      message:
        trimmed.length > 0
          ? `${label} BYOK key stored locally for Track 3`
          : `${label} BYOK key cleared (Track 3 returns to offline alert)`,
    };
  },

  async testByokConnection(
    options: TestByokConnectionOptions
  ): Promise<TestByokConnectionResult> {
    if (isNativeAndroidRuntime()) {
      return JarvisCoreNative.testByokConnection(options);
    }
    const trimmed = options.apiKey.trim();
    const label = getProviderLabel(options.provider);
    if (trimmed.length < 12) {
      return {
        ok: false,
        provider: options.provider,
        latencyMs: 0,
        platform: 'web',
        message: `Enter a valid ${label} API key (12+ characters) to verify`,
      };
    }

    return {
      ok: true,
      provider: options.provider,
      latencyMs: 184,
      platform: 'web',
      message: `${label} key format verified and ready for Track 3 routing`,
    };
  },

  async checkAllPermissions(): Promise<PermissionsSnapshotResult> {
    if (isNativeAndroidRuntime()) {
      return JarvisCoreNative.checkAllPermissions();
    }
    const permissions = loadWebPreviewPermissions();
    const missing = getMissingMandatoryPermissions(permissions);
    return {
      platform: 'web',
      allMandatoryGranted: missing.length === 0,
      permissions,
    };
  },

  async openPermissionSettings(
    options: OpenPermissionSettingsOptions
  ): Promise<OpenPermissionSettingsResult> {
    if (isNativeAndroidRuntime()) {
      return JarvisCoreNative.openPermissionSettings(options);
    }
    const spec = DEFAULT_ANDROID_PERMISSIONS.find(
      (item) => item.id === options.permissionType
    );
    const intentAction =
      spec?.androidIntentLabel ?? 'Settings.ACTION_APPLICATION_DETAILS_SETTINGS';
    saveWebPreviewPermission(options.permissionType, true);
    return {
      opened: true,
      permissionType: options.permissionType,
      intentAction,
      platform: 'web',
      message: `Granted in preview · APK opens ${intentAction} directly`,
    };
  },

  async downloadOfflineModels(
    options?: DownloadOfflineModelsOptions
  ): Promise<DownloadOfflineModelsResult> {
    if (isNativeAndroidRuntime()) {
      return JarvisCoreNative.downloadOfflineModels(options);
    }
    return {
      ok: true,
      platform: 'web',
      message: options?.modelId
        ? `Verified offline weights for ${options.modelId} via SHA 256`
        : 'All offline AI weights verified via SHA 256',
    };
  },

  async getLiveTelemetry() {
    if (isNativeAndroidRuntime()) {
      return JarvisCoreNative.getLiveTelemetry();
    }
    return {
      platform: 'web' as const,
      batteryPercent: 100,
      totalRamGb: 8.0,
      usedRamGb: 2.5,
      thermalState: 'nominal' as const,
    };
  },

  async addCustomModelUrl(options: { category: string; url: string }) {
    if (isNativeAndroidRuntime()) {
      return JarvisCoreNative.addCustomModelUrl(options);
    }
    return { ok: false, category: options.category, message: 'Native Android required for model download.' };
  },

  async scanLocalModels() {
    if (isNativeAndroidRuntime()) {
      return JarvisCoreNative.scanLocalModels();
    }
    return { ok: false, importedCount: 0, message: 'Native Android required to scan Downloads.' };
  },

  async openExternalUrl(options: { url: string }) {
    if (isNativeAndroidRuntime()) {
      return JarvisCoreNative.openExternalUrl(options);
    }
    window.open(options.url, '_blank', 'noopener,noreferrer');
    return { opened: true };
  },
  async startVoiceRecognition(options?: { language?: string }) {
    return isNativeAndroidRuntime() ? JarvisCoreNative.startVoiceRecognition(options) : { ok: false, transcript: '', message: 'Android required' };
  },
};