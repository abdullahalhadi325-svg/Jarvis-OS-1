import { useState } from 'react';
import type { FormEvent } from 'react';
import {
  CheckCircle,
  Clock,
  Key,
  Lock,
  LockOpen,
  Prohibit,
  ShieldCheck,
  Timer,
  WarningCircle,
} from '@phosphor-icons/react';
import {
  formatCountdownMmSs,
  generateParentUnlockCode,
  jarvisBridge,
  verifyParentUnlockCode,
} from '../bridge/jarvisBridge';
import type { BlockedAppItem, FocusStrictness } from '../types/jarvis';

export interface FocusTabProps {
  studyLockEnabled: boolean;
  strictness: FocusStrictness;
  windowStart24h: string;
  windowEnd24h: string;
  blockedApps: BlockedAppItem[];
  microPassRemaining: number;
  microPassSecondsLeft: number;
  onUpdateStudyLock: (next: {
    enabled: boolean;
    strictness: FocusStrictness;
    windowStart24h: string;
    windowEnd24h: string;
  }) => void;
  onToggleBlockedApp: (appId: string) => void;
  onStartMicroPass: () => Promise<void>;
  onEndMicroPass: () => void;
}

const STRICTNESS_OPTIONS: readonly {
  id: FocusStrictness;
  label: string;
  hint: string;
  activeClass: string;
}[] = [
  {
    id: 'gentle',
    label: 'Gentle',
    hint: '5s reminder overlay before opening blocked apps',
    activeClass:
      'bg-[var(--accent-cyan-soft)] border-[var(--accent-cyan)]/50 text-[var(--accent-cyan)]',
  },
  {
    id: 'strict',
    label: 'Strict',
    hint: 'Instant shield block with 3 min Micro Pass allowed',
    activeClass:
      'bg-[var(--accent-amber-soft)] border-[var(--accent-amber)]/50 text-[var(--accent-amber)]',
  },
  {
    id: 'lockdown',
    label: 'Lockdown',
    hint: 'Hard lock until Red Flag window ends or Parent Unlock',
    activeClass:
      'bg-[var(--accent-red-soft)] border-[var(--accent-red)]/50 text-[var(--accent-red)]',
  },
];

export function FocusTab({
  studyLockEnabled,
  strictness,
  windowStart24h,
  windowEnd24h,
  blockedApps,
  microPassRemaining,
  microPassSecondsLeft,
  onUpdateStudyLock,
  onToggleBlockedApp,
  onStartMicroPass,
  onEndMicroPass,
}: FocusTabProps) {
  const [bridgeBanner, setBridgeBanner] = useState<string>('');
  const [generatedCode, setGeneratedCode] = useState<string>('');
  const [enteredCode, setEnteredCode] = useState<string>('');
  const [unlockFeedback, setUnlockFeedback] = useState<{
    tone: 'emerald' | 'red';
    text: string;
  } | null>(null);

  const blockedPackages = blockedApps
    .filter((app) => app.blocked)
    .map((app) => app.packageName);

  const microPassActive = microPassSecondsLeft > 0;
  const microPassProgress = microPassActive ? microPassSecondsLeft / 180 : 0;

  const syncStudyLock = async (next: {
    enabled: boolean;
    strictness: FocusStrictness;
    windowStart24h: string;
    windowEnd24h: string;
  }) => {
    onUpdateStudyLock(next);
    const res = await jarvisBridge.toggleStudyLock({
      ...next,
      blockedPackages,
    });
    setBridgeBanner(res.message);
  };

  const handleGenerateCode = () => {
    const nextCode = generateParentUnlockCode();
    setGeneratedCode(nextCode);
    setEnteredCode('');
    setUnlockFeedback(null);
  };

  const handleVerifyParentUnlock = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!generatedCode) {
      setUnlockFeedback({
        tone: 'red',
        text: 'Generate a 6 digit unlock code first.',
      });
      return;
    }

    const valid = verifyParentUnlockCode(generatedCode, enteredCode);
    if (!valid) {
      setUnlockFeedback({
        tone: 'red',
        text: 'Code mismatch. Enter the exact 6 digit code.',
      });
      return;
    }

    await syncStudyLock({
      enabled: false,
      strictness,
      windowStart24h,
      windowEnd24h,
    });
    setGeneratedCode('');
    setEnteredCode('');
    setUnlockFeedback({
      tone: 'emerald',
      text: 'Parent Remote Unlock verified. Study Lock released.',
    });
  };

  const activeModeSpec =
    STRICTNESS_OPTIONS.find((item) => item.id === strictness) ??
    STRICTNESS_OPTIONS[1];

  return (
    <section
      id="panel-focus"
      role="tabpanel"
      aria-labelledby="tab-focus"
      className="jarvis-tab-enter flex flex-col gap-6"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="heading-5 text-[var(--ink-primary)]">
            Focus Guardian
          </h1>
          <p className="caption-4 text-[var(--ink-muted)] mt-0.5">
            {studyLockEnabled
              ? microPassActive
                ? 'Paused for 3 Min Micro Pass'
                : `${activeModeSpec.label} Shield Armed`
              : 'Distraction Shield Standby'}
          </p>
        </div>

        <span
          className={`caption-4 px-2.5 py-1 rounded-[8px] whitespace-nowrap ${
            studyLockEnabled
              ? microPassActive
                ? 'bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]'
                : 'bg-[var(--accent-red-soft)] text-[var(--accent-red)]'
              : 'bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)]'
          }`}
        >
          {studyLockEnabled
            ? microPassActive
              ? 'Micro Pass'
              : 'Locked'
            : 'Unlocked'}
        </span>
      </div>

      {/* Study Lock Controller */}
      <div className="rounded-[24px] jarvis-card-hero p-4 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`h-11 w-11 shrink-0 rounded-[12px] flex items-center justify-center ${
                studyLockEnabled
                  ? 'bg-[var(--accent-red-soft)] text-[var(--accent-red)]'
                  : 'bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)]'
              }`}
            >
              {studyLockEnabled ? (
                <Lock size={22} weight="fill" aria-hidden="true" />
              ) : (
                <LockOpen size={22} weight="regular" aria-hidden="true" />
              )}
            </div>
            <div className="min-w-0">
              <h2 className="title-3 text-[var(--ink-primary)]">
                Study Lock Controller
              </h2>
              <p className="body-6 text-[var(--ink-secondary)]">
                {blockedPackages.length} apps selected for Red Flag window
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={studyLockEnabled}
            aria-label="Toggle Active Study Lock"
            onClick={() =>
              syncStudyLock({
                enabled: !studyLockEnabled,
                strictness,
                windowStart24h,
                windowEnd24h,
              })
            }
            className={`min-h-[44px] px-4 py-2 rounded-[12px] border button-sm whitespace-nowrap shrink-0 cursor-pointer motion-jarvis-fast active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-cyan)] ${
              studyLockEnabled
                ? 'bg-[var(--accent-red-soft)] border-[var(--accent-red)]/50 text-[var(--accent-red)]'
                : 'bg-[var(--accent-emerald-soft)] border-[var(--accent-emerald)]/50 text-[var(--accent-emerald)]'
            }`}
          >
            {studyLockEnabled ? 'Lock Active' : 'Enable Lock'}
          </button>
        </div>

        {/* Strictness Mode Selector */}
        <div
          role="group"
          aria-label="Study Lock strictness mode"
          className="grid grid-cols-3 gap-2"
        >
          {STRICTNESS_OPTIONS.map((option) => {
            const selected = strictness === option.id;
            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={selected}
                onClick={() =>
                  syncStudyLock({
                    enabled: studyLockEnabled,
                    strictness: option.id,
                    windowStart24h,
                    windowEnd24h,
                  })
                }
                className={`min-h-[44px] px-2 py-2 rounded-[12px] border button-sm whitespace-nowrap cursor-pointer motion-jarvis-fast active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-cyan)] ${
                  selected
                    ? option.activeClass
                    : 'bg-[var(--bg-surface-2)] border-transparent text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>

        <p className="body-6 text-[var(--ink-secondary)]">
          {activeModeSpec.hint}
        </p>

        {/* Custom Red Flag Time Window */}
        <div className="rounded-[14px] bg-[var(--bg-surface-2)] p-3 flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Clock size={15} weight="fill" className="text-[var(--accent-amber)]" />
              <span className="title-4 text-[var(--ink-primary)]">
                Red Flag Window
              </span>
            </div>
            <span className="caption-4 text-[var(--accent-amber)]">
              {windowStart24h} to {windowEnd24h}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1">
              <span className="caption-5 text-[var(--ink-muted)]">
                Start Time
              </span>
              <input
                type="time"
                value={windowStart24h}
                onChange={(event) =>
                  syncStudyLock({
                    enabled: studyLockEnabled,
                    strictness,
                    windowStart24h: event.target.value,
                    windowEnd24h,
                  })
                }
                className="min-h-[44px] px-3 rounded-[10px] bg-[var(--bg-surface-1)] border border-[var(--border-subtle)] caption-3 text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-cyan)]"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="caption-5 text-[var(--ink-muted)]">
                End Time
              </span>
              <input
                type="time"
                value={windowEnd24h}
                onChange={(event) =>
                  syncStudyLock({
                    enabled: studyLockEnabled,
                    strictness,
                    windowStart24h,
                    windowEnd24h: event.target.value,
                  })
                }
                className="min-h-[44px] px-3 rounded-[10px] bg-[var(--bg-surface-1)] border border-[var(--border-subtle)] caption-3 text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-cyan)]"
              />
            </label>
          </div>
        </div>

        {bridgeBanner && (
          <p className="caption-4 text-[var(--ink-secondary)] px-1">
            {bridgeBanner}
          </p>
        )}
      </div>

      {/* 3 Min Micro Pass */}
      <div className="rounded-[20px] jarvis-card p-4 flex flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="h-10 w-10 shrink-0 rounded-[12px] bg-[var(--accent-cyan-soft)] flex items-center justify-center text-[var(--accent-cyan)]">
              <Timer size={20} weight="fill" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="title-4 text-[var(--ink-primary)]">
                3 Min Micro Pass
              </h2>
              <p className="caption-4 text-[var(--ink-muted)] mt-0.5">
                {microPassRemaining} / 2 Remaining Today
              </p>
            </div>
          </div>

          {microPassActive ? (
            <button
              type="button"
              onClick={onEndMicroPass}
              className="min-h-[44px] px-3 py-2 rounded-[12px] bg-[var(--accent-red-soft)] border border-[var(--accent-red)]/50 text-[var(--accent-red)] button-sm whitespace-nowrap shrink-0 cursor-pointer motion-jarvis-fast active:scale-[0.98]"
            >
              Relock Now
            </button>
          ) : (
            <button
              type="button"
              disabled={microPassRemaining <= 0}
              onClick={() => void onStartMicroPass()}
              className="min-h-[44px] px-3 py-2 rounded-[12px] bg-[var(--accent-cyan-soft)] border border-[var(--accent-cyan)]/45 text-[var(--accent-cyan)] button-sm whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed motion-jarvis-fast active:scale-[0.98]"
            >
              Activate 3m Pass
            </button>
          )}
        </div>

        <div className="rounded-[12px] bg-[var(--bg-surface-2)] p-3 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="caption-4 text-[var(--ink-secondary)]">
              {microPassActive
                ? 'Auto Relock Countdown Active'
                : 'Auto Relock Armed After 180s'}
            </span>
            <span
              className={`caption-3 ${
                microPassActive
                  ? 'text-[var(--accent-cyan)]'
                  : 'text-[var(--ink-muted)]'
              }`}
            >
              {formatCountdownMmSs(microPassActive ? microPassSecondsLeft : 180)}
            </span>
          </div>

          <div className="h-1.5 w-full rounded-full bg-[var(--bg-surface-3)] overflow-hidden">
            <div
              style={{
                transform: `scaleX(${microPassActive ? microPassProgress : 0})`,
                transformOrigin: 'left center',
              }}
              className="h-full w-full bg-[var(--accent-cyan)] motion-jarvis"
            />
          </div>
        </div>
      </div>

      {/* Blocked Apps List */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Prohibit
              size={16}
              weight="fill"
              className="text-[var(--accent-red)]"
            />
            <h2 className="title-4 text-[var(--ink-primary)]">
              Blocked Apps List
            </h2>
          </div>
          <span className="caption-4 text-[var(--ink-muted)]">
            {blockedPackages.length} / {blockedApps.length} Shielded
          </span>
        </div>

        <div className="rounded-[20px] jarvis-card p-3 flex flex-col gap-2">
          {blockedApps.map((app) => {
            const statusText = !app.blocked
              ? 'Allowed'
              : studyLockEnabled && !microPassActive
                ? 'Locked'
                : 'Armed';

            const statusColor = !app.blocked
              ? 'text-[var(--ink-muted)]'
              : studyLockEnabled && !microPassActive
                ? 'text-[var(--accent-red)]'
                : 'text-[var(--accent-amber)]';

            return (
              <div
                key={app.id}
                className="rounded-[12px] bg-[var(--bg-surface-2)] px-3 py-2.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="title-4 text-[var(--ink-primary)]">{app.name}</p>
                  <p className="caption-5 text-[var(--ink-muted)]">
                    {app.category}
                  </p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className={`caption-4 whitespace-nowrap ${statusColor}`}>
                    {statusText}
                  </span>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={app.blocked}
                    aria-label={`Toggle block for ${app.name}`}
                    onClick={() => onToggleBlockedApp(app.id)}
                    className={`min-h-[42px] min-w-[52px] px-2.5 rounded-[10px] border caption-5 cursor-pointer motion-jarvis-fast active:scale-[0.98] ${
                      app.blocked
                        ? 'bg-[var(--accent-red-soft)] border-[var(--accent-red)]/45 text-[var(--accent-red)]'
                        : 'bg-[var(--bg-surface-1)] border-[var(--border-subtle)] text-[var(--ink-muted)]'
                    }`}
                  >
                    {app.blocked ? 'ON' : 'OFF'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Parent Remote Unlock */}
      <div className="rounded-[20px] jarvis-card p-4 flex flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="h-10 w-10 shrink-0 rounded-[12px] bg-[var(--accent-amber-soft)] flex items-center justify-center text-[var(--accent-amber)]">
              <Key size={20} weight="fill" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="title-4 text-[var(--ink-primary)]">
                Parent Remote Unlock
              </h2>
              <p className="body-6 text-[var(--ink-secondary)]">
                Generate a 6 digit one time code to override Lockdown safely
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleGenerateCode}
            className="min-h-[44px] px-3 py-2 rounded-[12px] bg-[var(--accent-amber-soft)] border border-[var(--accent-amber)]/45 text-[var(--accent-amber)] button-sm whitespace-nowrap shrink-0 cursor-pointer motion-jarvis-fast active:scale-[0.98]"
          >
            Generate Code
          </button>
        </div>

        {generatedCode && (
          <div className="rounded-[12px] bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] px-3 py-2.5 flex items-center justify-between gap-2">
            <span className="caption-4 text-[var(--ink-muted)]">
              Active One Time Code
            </span>
            <span
              data-testid="parent-unlock-code"
              className="title-3 font-mono tracking-widest text-[var(--accent-amber)]"
            >
              {generatedCode}
            </span>
          </div>
        )}

        <form
          onSubmit={(event) => void handleVerifyParentUnlock(event)}
          className="flex items-center gap-2"
        >
          <label htmlFor="parent-unlock-input" className="sr-only">
            Enter 6 digit Parent Unlock Code
          </label>
          <input
            id="parent-unlock-input"
            type="text"
            inputMode="numeric"
            maxLength={6}
            value={enteredCode}
            onChange={(event) =>
              setEnteredCode(event.target.value.replace(/\D/g, '').slice(0, 6))
            }
            placeholder="Enter 6 digit code"
            className="flex-1 min-w-0 min-h-[44px] px-3 rounded-[12px] bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] caption-3 text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:border-[var(--accent-cyan)]"
          />
          <button
            type="submit"
            className="min-h-[44px] px-4 rounded-[12px] bg-[var(--accent-emerald-soft)] border border-[var(--accent-emerald)]/45 text-[var(--accent-emerald)] button-sm whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer motion-jarvis-fast active:scale-[0.98]"
          >
            <ShieldCheck size={16} weight="fill" />
            <span>Verify Unlock</span>
          </button>
        </form>

        {unlockFeedback && (
          <div
            className={`flex items-center gap-2 caption-4 ${
              unlockFeedback.tone === 'emerald'
                ? 'text-[var(--accent-emerald)]'
                : 'text-[var(--accent-red)]'
            }`}
          >
            {unlockFeedback.tone === 'emerald' ? (
              <CheckCircle size={15} weight="fill" />
            ) : (
              <WarningCircle size={15} weight="fill" />
            )}
            <span>{unlockFeedback.text}</span>
          </div>
        )}
      </div>
    </section>
  );
}
