import { useId, useState } from 'react';
import { CaretDown, GearSix } from '@phosphor-icons/react';
import type { HardwareProfile, TelemetrySnapshot } from '../types/jarvis';
import {
  buildCompactStatusBadges,
  formatMemoryUsage,
  sanitizeNoHyphens,
} from '../utils/telemetry';

export interface TopStatusBarProps {
  hardware: HardwareProfile;
  telemetry: TelemetrySnapshot;
  settingsOpen: boolean;
  missingMandatoryCount: number;
  onToggleSettings: () => void;
}

export function TopStatusBar({
  hardware,
  telemetry,
  settingsOpen,
  missingMandatoryCount,
  onToggleSettings,
}: TopStatusBarProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const drawerId = useId();
  const [npuBadge, ramBadge, ttsBadge] = buildCompactStatusBadges(
    hardware,
    telemetry
  );

  const trackLabel =
    telemetry.activeTrack === 'track_1'
      ? 'Track 1 Fast Rules'
      : telemetry.activeTrack === 'track_2'
        ? 'Track 2 Offline Tiny LLM'
        : 'Track 3 Online BYOK';

  const trackColorClass =
    telemetry.activeTrack === 'track_1'
      ? 'text-[var(--accent-cyan)]'
      : telemetry.activeTrack === 'track_2'
        ? 'text-[var(--accent-amber)]'
        : 'text-[var(--accent-red)]';

  const thermalLabel =
    telemetry.thermalState === 'nominal'
      ? 'Nominal'
      : telemetry.thermalState === 'warm'
        ? 'Warm'
        : 'Throttled';

  const llmModelCopy = sanitizeNoHyphens(hardware.localLlmModel);
  const sttEngineCopy = sanitizeNoHyphens(hardware.sttEngine);
  const ttsEngineCopy = sanitizeNoHyphens(hardware.ttsEngine);
  const ramRatioCopy = sanitizeNoHyphens(
    formatMemoryUsage(telemetry.usedRamGb, telemetry.totalRamGb)
  );

  return (
    <header className="sticky top-0 z-30 w-full px-4 pt-[max(8px,env(safe-area-inset-top))] pb-1.5 bg-[var(--bg-canvas)]">
      <div className="mx-auto w-full max-w-4xl">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 shrink-0">
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 rounded-full bg-[var(--accent-cyan)] shrink-0"
            />
            <span className="title-4 text-[var(--ink-primary)] whitespace-nowrap">
              Jarvis OS
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setIsExpanded((prev) => !prev)}
              aria-expanded={isExpanded}
              aria-controls={drawerId}
              aria-label="Toggle live hardware telemetry details"
              className="min-h-[42px] px-2.5 py-2 rounded-[14px] jarvis-card hover:border-[var(--border-strong)] motion-jarvis-fast active:scale-[0.98] flex items-center gap-1.5 text-[var(--ink-primary)] cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-cyan)]"
            >
              <span className="flex items-center gap-1 whitespace-nowrap">
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full bg-[var(--accent-emerald)] jarvis-npu-pulse shrink-0"
                />
                <span className="caption-4 text-[var(--accent-emerald)] whitespace-nowrap">
                  {npuBadge}
                </span>
              </span>

              <span aria-hidden="true" className="caption-5 text-[var(--border-strong)]">
                |
              </span>

              <span className="caption-4 text-[var(--ink-primary)] whitespace-nowrap">
                {ramBadge}
              </span>

              <span aria-hidden="true" className="caption-5 text-[var(--border-strong)]">
                |
              </span>

              <span className="caption-4 text-[var(--accent-cyan)] whitespace-nowrap">
                {ttsBadge}
              </span>

              <CaretDown
                size={13}
                weight="regular"
                aria-hidden="true"
                className={`text-[var(--ink-muted)] shrink-0 motion-jarvis-fast ${
                  isExpanded ? 'rotate-180' : 'rotate-0'
                }`}
              />
            </button>

            <button
              type="button"
              onClick={onToggleSettings}
              aria-label="Open Jarvis OS Settings"
              aria-pressed={settingsOpen}
              data-testid="topbar-settings-btn"
              className={`relative min-h-[42px] min-w-[42px] rounded-[14px] border flex items-center justify-center cursor-pointer motion-jarvis-fast active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-cyan)] ${
                settingsOpen
                  ? 'bg-[var(--accent-cyan-soft)] border-[var(--accent-cyan)] text-[var(--accent-cyan)]'
                  : 'jarvis-card text-[var(--ink-primary)] hover:border-[var(--accent-cyan)]'
              }`}
            >
              <GearSix
                size={19}
                weight={settingsOpen ? 'fill' : 'regular'}
                aria-hidden="true"
              />
              {missingMandatoryCount > 0 && (
                <span
                  aria-label={`${missingMandatoryCount} mandatory permissions missing`}
                  className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[var(--accent-red)]"
                />
              )}
            </button>
          </div>
        </div>

        {isExpanded && (
          <section
            id={drawerId}
            aria-label="Hardware telemetry snapshot"
            className="mt-2 rounded-[20px] jarvis-card-hero p-3 jarvis-tab-enter"
          >
            <div className="flex flex-col gap-2">
              <div className="rounded-[10px] bg-[var(--bg-surface-2)] px-3 py-2.5 flex items-center justify-between gap-3">
                <span className="caption-4 text-[var(--ink-muted)] whitespace-nowrap">
                  Local LLM
                </span>
                <span className="caption-3 text-[var(--ink-primary)] text-right">
                  {llmModelCopy}
                </span>
              </div>

              <div className="rounded-[10px] bg-[var(--bg-surface-2)] px-3 py-2.5 flex items-center justify-between gap-3">
                <span className="caption-4 text-[var(--ink-muted)] whitespace-nowrap">
                  Speech Input
                </span>
                <span className="caption-3 text-[var(--ink-primary)] text-right">
                  {sttEngineCopy}
                </span>
              </div>

              <div className="rounded-[10px] bg-[var(--bg-surface-2)] px-3 py-2.5 flex items-center justify-between gap-3">
                <span className="caption-4 text-[var(--ink-muted)] whitespace-nowrap">
                  Voice Synthesis
                </span>
                <span className="caption-3 text-[var(--accent-cyan)] text-right">
                  {ttsEngineCopy}
                </span>
              </div>

              <div className="rounded-[10px] bg-[var(--bg-surface-2)] px-3 py-2.5 flex items-center justify-between gap-3">
                <span className="caption-4 text-[var(--ink-muted)] whitespace-nowrap">
                  Active Route
                </span>
                <span className={`caption-3 text-right ${trackColorClass}`}>
                  {trackLabel}
                </span>
              </div>

              <div className="rounded-[10px] bg-[var(--bg-surface-2)] px-3 py-2.5 flex items-center justify-between gap-3">
                <span className="caption-4 text-[var(--ink-muted)] whitespace-nowrap">
                  Memory Pool
                </span>
                <span className="caption-3 text-[var(--accent-emerald)] text-right">
                  {ramRatioCopy}
                </span>
              </div>
            </div>

            <div className="mt-2.5 px-1 flex flex-wrap items-center justify-between gap-2 caption-4 text-[var(--ink-muted)]">
              <span>Thermal {thermalLabel}</span>
              <span>Battery {telemetry.batteryPercent}%</span>
              <span>Last Latency {telemetry.lastLatencyMs} ms</span>
            </div>
          </section>
        )}
      </div>
    </header>
  );
}
