import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import {
  ArrowCounterClockwise,
  CheckCircle,
  Clock,
  Cpu,
  Lightning,
  Microphone,
  PaperPlaneTilt,
  PictureInPicture,
  ShieldCheck,
  SlidersHorizontal,
  Waveform,
  XCircle,
} from '@phosphor-icons/react';
import { jarvisBridge } from '../bridge/jarvisBridge';
import {
  QUICK_TEST_COMMANDS,
  getCommandMatrixCount,
} from '../engine/commandConfig';
import type {
  AuditLogEntry,
  CommandExecutionResult,
  HardwareProfile,
  ScheduledTask,
  TaskDeliveryMode,
} from '../types/jarvis';

export interface CoreTabProps {
  hardware: HardwareProfile;
  isListening: boolean;
  overlayVisible: boolean;
  wakeWordEnabled: boolean;
  lastResult: CommandExecutionResult | null;
  scheduledTasks: ScheduledTask[];
  auditLog: AuditLogEntry[];
  onExecuteCommand: (commandText: string) => void;
  onVoiceTap: () => void;
  onToggleOverlay: () => void;
  onChangeTaskMode: (taskId: string, mode: TaskDeliveryMode) => void;
  onToggleCancelTask: (taskId: string) => void;
}

const DELIVERY_MODES: readonly {
  id: TaskDeliveryMode;
  label: string;
  activeClass: string;
}[] = [
  {
    id: 'online_instant',
    label: 'Online Instant',
    activeClass:
      'bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)] border-[var(--accent-emerald)]/45',
  },
  {
    id: 'offline_queued',
    label: 'Offline Queued',
    activeClass:
      'bg-[var(--accent-amber-soft)] text-[var(--accent-amber)] border-[var(--accent-amber)]/45',
  },
  {
    id: 'screen_locked_ready',
    label: 'Screen Locked Ready',
    activeClass:
      'bg-[var(--accent-cyan-soft)] text-[var(--accent-cyan)] border-[var(--accent-cyan)]/45',
  },
];

function formatAuditTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return '00:00:00';
  }
  return date.toTimeString().slice(0, 8);
}

export function CoreTab({
  hardware,
  isListening,
  overlayVisible,
  wakeWordEnabled,
  lastResult,
  scheduledTasks,
  auditLog,
  onExecuteCommand,
  onVoiceTap,
  onToggleOverlay,
  onChangeTaskMode,
  onToggleCancelTask,
}: CoreTabProps) {
  const [commandInput, setCommandInput] = useState('');
  const [calibrationState, setCalibrationState] = useState<
    'idle' | 'running' | 'done'
  >('idle');
  const [calibrationStage, setCalibrationStage] = useState('Ready');
  const [calibrationProgress, setCalibrationProgress] = useState(0);
  const timersRef = useRef<number[]>([]);

  const matrixCount = getCommandMatrixCount();

  useEffect(() => {
    return () => {
      for (const timer of timersRef.current) {
        window.clearTimeout(timer);
      }
    };
  }, []);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = commandInput.trim();
    if (!trimmed) {
      return;
    }
    onExecuteCommand(trimmed);
    setCommandInput('');
  };

  const handleRunCalibration = () => {
    if (calibrationState === 'running') {
      return;
    }

    for (const timer of timersRef.current) {
      window.clearTimeout(timer);
    }
    timersRef.current = [];

    setCalibrationState('running');
    setCalibrationStage('Auditing 8.00 GB RAM Pool');
    setCalibrationProgress(0.32);

    const t1 = window.setTimeout(() => {
      setCalibrationStage('Pinning 1 Big Core for UI');
      setCalibrationProgress(0.68);
    }, 650);

    const t2 = window.setTimeout(() => {
      setCalibrationStage('Verifying NPU Speech Engine');
      setCalibrationProgress(0.92);
    }, 1350);

    const t3 = window.setTimeout(() => {
      void jarvisBridge.runCalibration().then((res) => {
        setCalibrationState('done');
        setCalibrationStage(res.message);
        setCalibrationProgress(1);
      });
    }, 2000);

    timersRef.current = [t1, t2, t3];
  };

  const trackBadgeStyle = !lastResult
    ? 'text-[var(--accent-cyan)]'
    : lastResult.track === 'track_1'
      ? 'text-[var(--accent-cyan)]'
      : lastResult.track === 'track_2'
        ? 'text-[var(--accent-amber)]'
        : lastResult.outcome === 'blocked'
          ? 'text-[var(--accent-red)]'
          : 'text-[var(--accent-emerald)]';

  const trackBadgeText = !lastResult
    ? 'Track 1 Standby'
    : lastResult.track === 'track_1'
      ? 'Track 1 Fast'
      : lastResult.track === 'track_2'
        ? 'Track 2 Tiny LLM'
        : lastResult.outcome === 'blocked'
          ? 'Track 3 Offline Alert'
          : 'Track 3 Online BYOK';

  return (
    <section
      id="panel-core"
      role="tabpanel"
      aria-labelledby="tab-core"
      className="jarvis-tab-enter flex flex-col gap-6"
    >
      {/* Top Action Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="heading-5 text-[var(--ink-primary)]">
            Core Voice Console
          </h1>
          <p className="caption-4 text-[var(--ink-muted)] mt-0.5">
            {matrixCount.toLocaleString()} Offline Bangla &amp; English Commands
          </p>
        </div>

        <button
          type="button"
          onClick={onToggleOverlay}
          aria-pressed={overlayVisible}
          className={`min-h-[44px] px-3 py-2 rounded-[12px] border flex items-center gap-2 button-sm whitespace-nowrap shrink-0 cursor-pointer motion-jarvis-fast active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-cyan)] ${
            overlayVisible
              ? 'bg-[var(--accent-cyan-soft)] border-[var(--accent-cyan)] text-[var(--accent-cyan)]'
              : 'jarvis-card text-[var(--ink-primary)] hover:border-[var(--accent-cyan)]'
          }`}
        >
          <PictureInPicture
            size={16}
            weight={overlayVisible ? 'fill' : 'regular'}
          />
          <span>{overlayVisible ? 'HUD Active' : 'Floating HUD'}</span>
        </button>
      </div>

      {/* Hero Voice Core */}
      <div className="rounded-[24px] jarvis-card-hero p-5 sm:p-6 flex flex-col items-center gap-5">
        <div className="w-full flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] bg-[var(--accent-emerald-soft)] caption-5 text-[var(--accent-emerald)]">
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 rounded-full bg-[var(--accent-emerald)] jarvis-npu-pulse"
            />
            <span>{wakeWordEnabled ? 'Wake Word Armed' : 'Manual Push Mode'}</span>
          </span>
          <span className="caption-5 text-[var(--ink-muted)]">
            Zero Cloud Required
          </span>
        </div>

        <div className="relative flex items-center justify-center py-3">
          <span
            aria-hidden="true"
            className={`absolute h-36 w-36 rounded-full border ${
              isListening
                ? 'border-[var(--accent-cyan)]/60 jarvis-orb-ring'
                : 'border-[var(--border-subtle)] opacity-75'
            }`}
          />
          <span
            aria-hidden="true"
            className={`absolute h-30 w-30 rounded-full border ${
              isListening
                ? 'border-[var(--accent-cyan)] jarvis-orb-ring-delayed'
                : 'border-[var(--accent-cyan)]/25 opacity-90'
            }`}
          />

          <button
            type="button"
            onClick={onVoiceTap}
            aria-label={
              isListening
                ? 'Stop voice listening'
                : 'Tap to listen with Jarvis voice orb'
            }
            aria-pressed={isListening}
            className={`relative h-24 w-24 rounded-full border flex flex-col items-center justify-center gap-1 cursor-pointer motion-jarvis active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-cyan)] ${
              isListening
                ? 'bg-[var(--accent-cyan-soft)] border-[var(--accent-cyan)] text-[var(--accent-cyan)] jarvis-orb-shadow-active'
                : 'bg-[var(--bg-surface-2)] border-[var(--accent-cyan)]/55 hover:border-[var(--accent-cyan)] text-[var(--ink-primary)] jarvis-orb-shadow'
            }`}
          >
            {isListening ? (
              <Waveform size={32} weight="bold" aria-hidden="true" />
            ) : (
              <Microphone
                size={28}
                weight="duotone"
                aria-hidden="true"
                className="text-[var(--accent-cyan)]"
              />
            )}
            <span className="caption-5 text-[var(--ink-secondary)]">
              {isListening ? 'Listening' : 'Tap Mic'}
            </span>
          </button>
        </div>

        {/* Live Transcript & TTS Readout */}
        <div className="w-full rounded-[16px] bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] p-4 flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-[6px] bg-[var(--bg-surface-1)] border border-[var(--border-subtle)]">
              <Lightning
                size={13}
                weight="fill"
                aria-hidden="true"
                className={trackBadgeStyle}
              />
              <span className={`caption-5 ${trackBadgeStyle}`}>
                {trackBadgeText}
              </span>
            </div>

            <div className="flex items-center gap-2.5 caption-4 text-[var(--ink-secondary)]">
              <span>{lastResult ? `${lastResult.latencyMs} ms` : '0 ms'}</span>
              <span aria-hidden="true" className="text-[var(--border-strong)]">
                |
              </span>
              <span className="text-[var(--accent-emerald)]">
                {lastResult
                  ? `${lastResult.ramDeltaMb === 0 ? '0 MB' : `+${lastResult.ramDeltaMb} MB`} RAM`
                  : '0 MB RAM'}
              </span>
            </div>
          </div>

          {lastResult ? (
            <>
              <p className="caption-4 text-[var(--ink-muted)]">
                Input: {lastResult.input}
              </p>
              <p className="title-3 text-[var(--ink-primary)] mt-0.5">
                {lastResult.banglaTts}
              </p>
              <p className="body-6 text-[var(--ink-secondary)]">
                {lastResult.englishConfirmation}
              </p>

              {lastResult.gbnfJson && (
                <div className="mt-2 rounded-[10px] bg-[var(--bg-surface-1)] border border-[var(--border-subtle)] p-3 flex flex-col gap-1">
                  <div className="flex flex-wrap items-center justify-between gap-2 caption-5">
                    <span className="text-[var(--accent-amber)]">
                      Rust RAM Guard Active
                    </span>
                    <span className="text-[var(--accent-emerald)]">
                      Protected: {lastResult.preservedForegroundApp}
                    </span>
                  </div>
                  <p className="caption-5 text-[var(--ink-muted)] break-all">
                    {lastResult.gbnfJson}
                  </p>
                </div>
              )}
            </>
          ) : (
            <>
              <p className="title-3 text-[var(--ink-primary)]">
                বস, আমি প্রস্তুত। বাংলা বা ইংরেজিতে যেকোনো কমান্ড বলুন।
              </p>
              <p className="body-6 text-[var(--ink-secondary)]">
                Tap the Voice Orb, pick a quick test chip, or type a command below.
              </p>
            </>
          )}
        </div>

        {/* Text Command Input Bar */}
        <form
          onSubmit={handleSubmit}
          className="w-full rounded-[16px] bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] focus-within:border-[var(--accent-cyan)] p-2 flex items-center gap-2"
        >
          <label htmlFor="jarvis-command-input" className="sr-only">
            Enter Bangla or English command
          </label>
          <input
            id="jarvis-command-input"
            type="text"
            value={commandInput}
            onChange={(event) => setCommandInput(event.target.value)}
            placeholder="কমান্ড লিখুন বা বলুন (ভলিউম কমাও, open youtube)..."
            className="flex-1 min-w-0 bg-transparent px-2 py-2 body-5 text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
          />
          <button
            type="submit"
            aria-label="Send command"
            className="min-h-[44px] min-w-[44px] px-3 rounded-[10px] bg-[var(--accent-cyan)] text-[#FFFFFF] flex items-center justify-center cursor-pointer motion-jarvis-fast active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-cyan)]"
          >
            <PaperPlaneTilt size={18} weight="fill" />
          </button>
        </form>
      </div>

      {/* Quick Test Command Chips */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <h2 className="title-4 text-[var(--ink-primary)]">
            Quick Test Commands
          </h2>
          <span className="caption-5 text-[var(--ink-muted)]">
            Swipe to test tracks
          </span>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
          {QUICK_TEST_COMMANDS.map((chip) => {
            const dotColor =
              chip.expectedTrack === 'track_1'
                ? 'bg-[var(--accent-cyan)]'
                : chip.expectedTrack === 'track_2'
                  ? 'bg-[var(--accent-amber)]'
                  : 'bg-[var(--accent-red)]';

            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => onExecuteCommand(chip.label)}
                className="min-h-[44px] px-3.5 py-2 rounded-[12px] jarvis-card hover:border-[var(--accent-cyan)] text-[var(--ink-primary)] button-sm whitespace-nowrap shrink-0 flex items-center gap-2 cursor-pointer motion-jarvis-fast active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-cyan)]"
              >
                <span
                  aria-hidden="true"
                  className={`h-2 w-2 rounded-full shrink-0 ${dotColor}`}
                />
                <span>{chip.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Compact Hardware Calibration Strip */}
      <div className="rounded-[20px] jarvis-card p-4 flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex flex-col gap-1 min-w-0">
            <div className="flex items-center gap-2">
              <Cpu
                size={16}
                weight="fill"
                className="text-[var(--accent-emerald)] shrink-0"
              />
              <h2 className="title-4 text-[var(--ink-primary)]">
                Flagship {hardware.totalRamGb.toFixed(2)} GB Calibration
              </h2>
            </div>
            <p className="caption-4 text-[var(--ink-secondary)]">
              Big/Little Isolation: 1 Big Core Reserved for UI · NPU Speech Ready
            </p>
          </div>

          <button
            type="button"
            onClick={handleRunCalibration}
            disabled={calibrationState === 'running'}
            className="min-h-[44px] px-4 py-2 rounded-[12px] bg-[var(--bg-surface-2)] border border-[var(--border-strong)] hover:border-[var(--accent-emerald)] text-[var(--ink-primary)] button-sm whitespace-nowrap shrink-0 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-70 motion-jarvis-fast active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-emerald)]"
          >
            {calibrationState === 'done' ? (
              <CheckCircle
                size={16}
                weight="fill"
                className="text-[var(--accent-emerald)]"
              />
            ) : (
              <SlidersHorizontal
                size={16}
                weight="regular"
                className="text-[var(--accent-cyan)]"
              />
            )}
            <span>
              {calibrationState === 'running'
                ? 'Calibrating...'
                : 'Run 2s Calibration'}
            </span>
          </button>
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="h-1.5 w-full rounded-full bg-[var(--bg-surface-3)] overflow-hidden">
            <div
              style={{
                transform: `scaleX(${calibrationState === 'idle' ? 1 : calibrationProgress})`,
                transformOrigin: 'left center',
              }}
              className={`h-full w-full motion-jarvis ${
                calibrationState === 'running'
                  ? 'bg-[var(--accent-cyan)]'
                  : 'bg-[var(--accent-emerald)]'
              }`}
            />
          </div>
          <div className="flex items-center justify-between gap-2 caption-5 text-[var(--ink-muted)]">
            <span>{calibrationStage}</span>
            <span className="text-[var(--accent-emerald)]">
              {calibrationState === 'running'
                ? `${Math.round(calibrationProgress * 100)}%`
                : 'UI Core Locked'}
            </span>
          </div>
        </div>
      </div>

      {/* Smart Scheduler & Lock Queue */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Clock size={16} weight="fill" className="text-[var(--accent-amber)]" />
            <h2 className="title-4 text-[var(--ink-primary)]">
              Smart Scheduler &amp; Lock Queue
            </h2>
          </div>
          <span className="caption-4 text-[var(--ink-muted)]">
            {scheduledTasks.filter((t) => t.status !== 'cancelled').length} Active
          </span>
        </div>

        <div className="flex flex-col gap-3">
          {scheduledTasks.map((task) => {
            const isCancelled = task.status === 'cancelled';

            return (
              <article
                key={task.id}
                className={`rounded-[20px] jarvis-card p-4 flex flex-col gap-3 motion-jarvis ${
                  isCancelled ? 'opacity-65' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex flex-col gap-1">
                    <h3
                      className={`title-4 ${
                        isCancelled
                          ? 'text-[var(--ink-muted)] line-through'
                          : 'text-[var(--ink-primary)]'
                      }`}
                    >
                      {task.title}
                    </h3>
                    <div className="flex flex-wrap items-center gap-2 caption-5 text-[var(--ink-muted)]">
                      <span>{task.scheduledTimeLabel ?? 'Scheduled'}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {task.sourceTrack === 'track_1'
                          ? 'Track 1'
                          : 'Track 2 LLM'}
                      </span>
                      {isCancelled && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[var(--accent-red)]">
                            Cancelled
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onToggleCancelTask(task.id)}
                    aria-label={
                      isCancelled
                        ? `Undo cancel for ${task.title}`
                        : `Cancel ${task.title}`
                    }
                    className={`min-h-[42px] px-3 py-1.5 rounded-[12px] border button-sm whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer motion-jarvis-fast active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-cyan)] ${
                      isCancelled
                        ? 'bg-[var(--accent-emerald-soft)] border-[var(--accent-emerald)]/45 text-[var(--accent-emerald)]'
                        : 'bg-[var(--bg-surface-2)] border-[var(--border-subtle)] text-[var(--accent-red)] hover:border-[var(--accent-red)]/50'
                    }`}
                  >
                    {isCancelled ? (
                      <>
                        <ArrowCounterClockwise size={14} weight="regular" />
                        <span>Undo</span>
                      </>
                    ) : (
                      <>
                        <XCircle size={14} weight="regular" />
                        <span>Cancel</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Delivery State Switcher */}
                <div
                  role="group"
                  aria-label={`Delivery mode for ${task.title}`}
                  className="flex flex-wrap items-center gap-2"
                >
                  {DELIVERY_MODES.map((mode) => {
                    const selected = task.deliveryMode === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        disabled={isCancelled}
                        aria-pressed={selected}
                        onClick={() => onChangeTaskMode(task.id, mode.id)}
                        className={`min-h-[36px] px-2.5 py-1 rounded-[8px] border caption-5 whitespace-nowrap cursor-pointer disabled:cursor-not-allowed motion-jarvis-fast active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-cyan)] ${
                          selected
                            ? mode.activeClass
                            : 'bg-[var(--bg-surface-2)] border-transparent text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                        }`}
                      >
                        {mode.label}
                      </button>
                    );
                  })}
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {/* Live Command Audit Feed */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck
              size={16}
              weight="fill"
              className="text-[var(--accent-cyan)]"
            />
            <h2 className="title-4 text-[var(--ink-primary)]">
              Live Command Audit Feed
            </h2>
          </div>
          <span className="caption-5 text-[var(--ink-muted)]">
            {auditLog.length} Logged
          </span>
        </div>

        <div className="rounded-[20px] jarvis-card p-3 flex flex-col gap-2">
          {auditLog.map((entry) => {
            const trackShort =
              entry.track === 'track_1'
                ? 'T1'
                : entry.track === 'track_2'
                  ? 'T2'
                  : 'T3';

            const trackTone =
              entry.track === 'track_1'
                ? 'bg-[var(--accent-cyan-soft)] text-[var(--accent-cyan)]'
                : entry.track === 'track_2'
                  ? 'bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]'
                  : entry.outcome === 'blocked'
                    ? 'bg-[var(--accent-red-soft)] text-[var(--accent-red)]'
                    : 'bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)]';

            return (
              <div
                key={entry.id}
                className="rounded-[12px] bg-[var(--bg-surface-2)] px-3 py-2.5 flex flex-col gap-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`caption-5 px-1.5 py-0.5 rounded-[6px] shrink-0 ${trackTone}`}
                    >
                      {trackShort}
                    </span>
                    <span className="title-4 text-[var(--ink-primary)] truncate">
                      {entry.intentName}
                    </span>
                  </div>
                  <span className="caption-5 text-[var(--ink-muted)] whitespace-nowrap shrink-0">
                    {formatAuditTime(entry.timestampIso)}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 caption-5 text-[var(--ink-secondary)]">
                  <span className="truncate">{entry.inputSummary}</span>
                  <span className="whitespace-nowrap shrink-0">
                    {entry.latencyMs} ms ·{' '}
                    {entry.ramDeltaMb === 0 ? '0 MB' : `+${entry.ramDeltaMb} MB`}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
