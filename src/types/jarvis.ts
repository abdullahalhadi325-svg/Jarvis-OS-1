export type JarvisTabId = 'core' | 'focus' | 'organizer' | 'hub';

export type AcceleratorBackend = 'npu' | 'gpu' | 'cpu';

export type ThermalState = 'nominal' | 'warm' | 'throttled';

export type ModelRuntimeState = 'ready' | 'standby' | 'loading' | 'offline';

export interface HardwareProfile {
  deviceModel: string;
  socName: string;
  androidApiLevel: number;
  totalRamGb: number;
  npuAvailable: boolean;
  preferredBackend: AcceleratorBackend;
  localLlmModel: string;
  sttEngine: string;
  ttsEngine: string;
  supportsBanglaTts: boolean;
  bigCoreReservedForUi: boolean;
}

export type CommandTrackId = 'track_1' | 'track_2' | 'track_3';

export interface CommandTrack {
  id: CommandTrackId;
  label: string;
  engineName: string;
  targetLatencyMs: number;
  requiresNetwork: boolean;
  enforcesGbnfJson: boolean;
  enabled: boolean;
  description: string;
}

export type TaskPriority = 'low' | 'medium' | 'high' | 'critical';

export type TaskStatus = 'pending' | 'in_progress' | 'completed' | 'deferred' | 'cancelled';

export type RecurrencePattern = 'none' | 'daily' | 'weekdays' | 'weekly';

export type TaskDeliveryMode =
  | 'online_instant'
  | 'offline_queued'
  | 'screen_locked_ready';

export interface ScheduledTask {
  id: string;
  title: string;
  notes?: string;
  recipient?: string;
  scheduledTimeLabel?: string;
  dueAtIso: string;
  priority: TaskPriority;
  status: TaskStatus;
  deliveryMode: TaskDeliveryMode;
  recurrence: RecurrencePattern;
  sourceTrack: CommandTrackId;
  createdAtIso: string;
  completedAtIso?: string;
}

export type FocusStrictness = 'gentle' | 'strict' | 'lockdown';

export interface FocusRule {
  id: string;
  name: string;
  blockedPackages: string[];
  startTime24h: string;
  endTime24h: string;
  daysOfWeek: number[];
  strictness: FocusStrictness;
  enabled: boolean;
  allowEmergencyCalls: boolean;
}

export interface TelemetrySnapshot {
  capturedAtIso: string;
  usedRamGb: number;
  totalRamGb: number;
  npuState: ModelRuntimeState;
  llmState: ModelRuntimeState;
  sttState: ModelRuntimeState;
  ttsState: ModelRuntimeState;
  thermalState: ThermalState;
  batteryPercent: number;
  activeTrack: CommandTrackId;
  lastLatencyMs: number;
}

export type AuditOutcome = 'executed' | 'blocked' | 'escalated' | 'failed';

export interface AuditLogEntry {
  id: string;
  timestampIso: string;
  track: CommandTrackId;
  intentName: string;
  inputSummary: string;
  banglaResponse: string;
  englishConfirmation: string;
  outcome: AuditOutcome;
  latencyMs: number;
  ramDeltaMb: number;
  tokenCount?: number;
  providerId?: string;
  gbnfPayloadJson?: string;
  frozenBackgroundApps?: string[];
}

export type ByokProvider = 'gemini' | 'groq' | 'openrouter';

export interface ByokConfig {
  enabled: boolean;
  provider: ByokProvider;
  endpointUrl: string;
  modelId: string;
  hasStoredKey: boolean;
  maxTokensPerRequest: number;
  requireExplicitEscalation: boolean;
  lastVerifiedAtIso?: string;
}

export type CommandDomain =
  | 'app_launcher'
  | 'hardware_control'
  | 'scheduler'
  | 'focus_system'
  | 'offline_llm'
  | 'online_byok';

export interface CommandExecutionResult {
  id: string;
  input: string;
  normalizedInput: string;
  track: CommandTrackId;
  domain: CommandDomain;
  intentId: string;
  intentLabel: string;
  banglaTts: string;
  englishConfirmation: string;
  latencyMs: number;
  ramDeltaMb: number;
  outcome: AuditOutcome;
  gbnfJson?: string;
  preservedForegroundApp?: string;
  frozenBackgroundApps?: string[];
  scheduledTask?: ScheduledTask;
  timestampIso: string;
}

export interface JarvisTabShellSpec {
  id: JarvisTabId;
  label: string;
  shortLabel: string;
  phaseTarget: string;
  title: string;
  summary: string;
  readinessItems: ReadonlyArray<{
    label: string;
    detail: string;
    layer: string;
  }>;
}

export interface BlockedAppItem {
  id: string;
  name: string;
  packageName: string;
  category: string;
  blocked: boolean;
}

export interface OrganizedFileItem {
  id: string;
  fileName: string;
  sourceFolder: 'Downloads' | 'Screenshots';
  targetFolder: string;
  sizeLabel: string;
  status: 'cluttered' | 'organized';
  movedAtIso?: string;
}

export interface ModelWeightItem {
  id: 'qwen_gguf' | 'whisper_int8' | 'bangla_vits';
  name: string;
  sizeMb: number;
  runtimeLabel: string;
  status: 'verified' | 'downloading' | 'missing';
  checksumShort: string;
}

export interface ScreenTimeAppStat {
  id: string;
  name: string;
  minutes: number;
  kind: 'productive' | 'distraction';
}

export type ThemeMode = 'system' | 'dark' | 'light';

export type ResolvedTheme = 'dark' | 'light';

export type JarvisViewId = JarvisTabId | 'settings';

export type PermissionId =
  | 'microphone'
  | 'accessibility'
  | 'overlay'
  | 'usage_access'
  | 'notifications'
  | 'battery_optimization'
  | 'device_admin';

export type PermissionTier = 'mandatory' | 'recommended';

export interface PermissionStatusItem {
  id: PermissionId;
  label: string;
  description: string;
  tier: PermissionTier;
  granted: boolean;
  androidIntentLabel: string;
}

export interface JarvisSettingsState {
  wakeWordEnabled: boolean;
  speechRate: number;
  autoFpsGuard: boolean;
  autoFreezeBackground: boolean;
  llmIdleUnloadSeconds: number;
}

