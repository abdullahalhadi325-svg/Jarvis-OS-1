import type {
  ByokConfig,
  CommandTrack,
  HardwareProfile,
  JarvisTabId,
  JarvisTabShellSpec,
  ScheduledTask,
  TelemetrySnapshot,
} from '../types/jarvis';

export const JARVIS_TAB_ORDER: readonly JarvisTabId[] = [
  'core',
  'focus',
  'organizer',
  'hub',
];

export const DEFAULT_HARDWARE_PROFILE: HardwareProfile = {
  deviceModel: 'Flagship 8.00 GB ARM64 Profile',
  socName: 'Big Little Octa Core + NPU',
  androidApiLevel: 34,
  totalRamGb: 8.0,
  npuAvailable: true,
  preferredBackend: 'npu',
  localLlmModel: 'Qwen 2.5 0.5B GGUF',
  sttEngine: 'Whisper Small ONNX',
  ttsEngine: 'Bangla VITS TTS',
  supportsBanglaTts: true,
  bigCoreReservedForUi: true,
};

export const DEFAULT_TELEMETRY_SNAPSHOT: TelemetrySnapshot = {
  capturedAtIso: '2026-11-27T10:00:00.000Z',
  usedRamGb: 3.42,
  totalRamGb: 8.0,
  npuState: 'ready',
  llmState: 'standby',
  sttState: 'ready',
  ttsState: 'ready',
  thermalState: 'nominal',
  batteryPercent: 86,
  activeTrack: 'track_1',
  lastLatencyMs: 9,
};

export const DEFAULT_BYOK_CONFIG: ByokConfig = {
  enabled: false,
  provider: 'gemini',
  endpointUrl: 'https://generativelanguage.googleapis.com',
  modelId: 'gemini 2.5 flash',
  hasStoredKey: false,
  maxTokensPerRequest: 1024,
  requireExplicitEscalation: true,
};

export const INITIAL_SCHEDULED_TASKS: ScheduledTask[] = [
  {
    id: 'task-morning-alarm',
    title: 'Morning Study Alarm',
    notes: 'Exact Android alarm with Bangla wake prompt',
    scheduledTimeLabel: '06:30 AM',
    dueAtIso: '2026-11-28T06:30:00.000Z',
    priority: 'high',
    status: 'pending',
    deliveryMode: 'screen_locked_ready',
    recurrence: 'daily',
    sourceTrack: 'track_1',
    createdAtIso: '2026-11-27T09:15:00.000Z',
  },
  {
    id: 'task-notes-digest',
    title: 'WhatsApp to Tanvir: Slides ready',
    recipient: 'Tanvir',
    notes: 'Queued locally until mobile data reconnects',
    scheduledTimeLabel: '09:00 PM',
    dueAtIso: '2026-11-27T21:00:00.000Z',
    priority: 'medium',
    status: 'pending',
    deliveryMode: 'offline_queued',
    recurrence: 'none',
    sourceTrack: 'track_1',
    createdAtIso: '2026-11-27T09:42:00.000Z',
  },
];

export const COMMAND_TRACKS: readonly CommandTrack[] = [
  {
    id: 'track_1',
    label: 'Track 1',
    engineName: 'Hardcoded Rule Engine',
    targetLatencyMs: 15,
    requiresNetwork: false,
    enforcesGbnfJson: false,
    enabled: true,
    description: '1,500+ Bangla and English phone commands with 0 MB LLM RAM.',
  },
  {
    id: 'track_2',
    label: 'Track 2',
    engineName: 'Qwen 2.5 0.5B GGUF',
    targetLatencyMs: 420,
    requiresNetwork: false,
    enforcesGbnfJson: true,
    enabled: true,
    description: 'Offline Tiny LLM with strict GBNF JSON and Rust RAM guard.',
  },
  {
    id: 'track_3',
    label: 'Track 3',
    engineName: 'Client Side BYOK',
    targetLatencyMs: 1100,
    requiresNetwork: true,
    enforcesGbnfJson: false,
    enabled: false,
    description: 'Optional user keys for Gemini, Groq, or OpenRouter only.',
  },
];

export const JARVIS_TAB_SHELLS: Record<JarvisTabId, JarvisTabShellSpec> = {
  core: {
    id: 'core',
    label: 'Core',
    shortLabel: 'Core',
    phaseTarget: 'Active',
    title: 'Core Voice Console',
    summary: 'Offline first Bangla and English command runtime with zero cloud lock in.',
    readinessItems: [
      {
        label: 'Track 1 Matrix',
        detail: '1,500+ commands under 15 ms',
        layer: 'Offline Rules',
      },
      {
        label: 'Track 2 Tiny LLM',
        detail: 'Qwen 2.5 0.5B GGUF with GBNF JSON',
        layer: 'Local C++',
      },
      {
        label: 'Track 3 BYOK Gate',
        detail: 'Gemini, Groq, and OpenRouter client keys',
        layer: 'Opt In Online',
      },
    ],
  },
  focus: {
    id: 'focus',
    label: 'Focus',
    shortLabel: 'Focus',
    phaseTarget: 'Active',
    title: 'Focus Guardian',
    summary:
      'Distraction shield, study lock schedules, and 3 min Micro Pass rules. Active distraction shield and scheduled study lock.',
    readinessItems: [
      {
        label: 'Study Lock Policies',
        detail: 'Gentle, Strict, and Lockdown distraction tiers',
        layer: 'FocusRule Schema',
      },
      {
        label: 'Micro Pass Window',
        detail: '3 min timed unlock with automatic relock',
        layer: 'Track 1 Trigger',
      },
      {
        label: 'UsageStats Shield',
        detail: 'Native Android package blocking bridge',
        layer: 'Kotlin Plugin',
      },
    ],
  },
  organizer: {
    id: 'organizer',
    label: 'Organizer',
    shortLabel: 'Organizer',
    phaseTarget: 'Active',
    title: 'Smart Organizer',
    summary:
      'Local first task planner, exact alarms, and automatic Downloads and Screenshots sorting. Local task planner, exact alarms, and storage rules.',
    readinessItems: [
      {
        label: 'Offline Task Queue',
        detail: 'Synced with Core scheduler and lock delivery states',
        layer: 'Local Store',
      },
      {
        label: 'Exact Alarm Bridge',
        detail: 'Screen locked wake execution with zero cloud dependency',
        layer: 'AlarmManager',
      },
      {
        label: 'Storage Tidy Rules',
        detail: 'One tap sorting for Downloads and Screenshots',
        layer: 'System Action',
      },
    ],
  },
  hub: {
    id: 'hub',
    label: 'Hub',
    shortLabel: 'Hub',
    phaseTarget: 'Active',
    title: 'System Hub',
    summary:
      'Client side BYOK key vault for Gemini, Groq, and OpenRouter, plus on device model weights and thermal telemetry. Offline AI weights, custom model hub, and BYOK key vault.',
    readinessItems: [
      {
        label: 'Client Side BYOK Vault',
        detail: 'Bring your own Gemini, Groq, or OpenRouter keys locally',
        layer: 'Track 3 Keys',
      },
      {
        label: 'Local Model Weights',
        detail: 'Qwen 2.5 0.5B GGUF, Whisper Small, Bangla VITS TTS',
        layer: 'Offline Runtime',
      },
      {
        label: 'Hardware Diagnostics',
        detail: 'Big Little CPU affinity, RAM guard, thermal health',
        layer: 'Rust Supervisor',
      },
    ],
  },
};

export function sanitizeNoHyphens(value: string): string {
  return value.replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
}

export function formatMemoryUsage(usedRamGb: number, totalRamGb: number): string {
  const safeTotal = Math.max(0.5, Number.isFinite(totalRamGb) ? totalRamGb : 0.5);
  const clampedUsed = Math.min(
    safeTotal,
    Math.max(0, Number.isFinite(usedRamGb) ? usedRamGb : 0)
  );
  return `${clampedUsed.toFixed(2)} / ${safeTotal.toFixed(2)} GB`;
}

export function formatCompactMemoryBadge(
  usedRamGb: number,
  totalRamGb: number
): string {
  const safeTotal = Math.max(0.5, Number.isFinite(totalRamGb) ? totalRamGb : 0.5);
  const clampedUsed = Math.min(
    safeTotal,
    Math.max(0, Number.isFinite(usedRamGb) ? usedRamGb : 0)
  );
  const totalDisplay = Number.isInteger(safeTotal)
    ? `${safeTotal.toFixed(0)}G`
    : `${safeTotal.toFixed(1)}G`;
  return `${clampedUsed.toFixed(2)}/${totalDisplay}`;
}

export function formatCompactNpuBadge(
  profile: Pick<HardwareProfile, 'npuAvailable'>,
  snapshot: Pick<TelemetrySnapshot, 'npuState'>
): string {
  if (!profile.npuAvailable) {
    return 'CPU';
  }
  switch (snapshot.npuState) {
    case 'ready':
      return 'NPU';
    case 'standby':
      return 'NPU';
    case 'loading':
      return 'LOAD';
    case 'offline':
      return 'OFF';
  }
}

export function buildCompactStatusBadges(
  profile: HardwareProfile,
  snapshot: TelemetrySnapshot
): [string, string, string] {
  const npuBadge = sanitizeNoHyphens(formatCompactNpuBadge(profile, snapshot));
  const ramBadge = sanitizeNoHyphens(
    formatCompactMemoryBadge(snapshot.usedRamGb, snapshot.totalRamGb)
  );
  const ttsBadge = sanitizeNoHyphens(
    profile.supportsBanglaTts && snapshot.ttsState === 'ready'
      ? 'BN TTS'
      : 'TTS OFF'
  );

  return [npuBadge, ramBadge, ttsBadge];
}

export function computeNestedRadius(outerRadiusPx: number, gapPx: number): number {
  const safeOuter = Number.isFinite(outerRadiusPx) ? outerRadiusPx : 0;
  const safeGap = Number.isFinite(gapPx) ? gapPx : 0;
  return Math.max(0, Math.round(safeOuter - safeGap));
}

export function getNextTabId(
  current: JarvisTabId,
  direction: 'next' | 'prev'
): JarvisTabId {
  const idx = JARVIS_TAB_ORDER.indexOf(current);
  const safeIndex = idx === -1 ? 0 : idx;
  const offset = direction === 'next' ? 1 : -1;
  const nextIndex =
    (safeIndex + offset + JARVIS_TAB_ORDER.length) % JARVIS_TAB_ORDER.length;
  return JARVIS_TAB_ORDER[nextIndex];
}
