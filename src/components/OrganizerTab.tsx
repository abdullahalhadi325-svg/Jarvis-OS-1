import { useState } from 'react';
import {
  ArrowCounterClockwise,
  CellSignalHigh,
  ChartBar,
  CheckCircle,
  FolderSimple,
  Folders,
  Trash,
  WifiHigh,
} from '@phosphor-icons/react';
import {
  formatMinutesAsHoursMins,
  jarvisBridge,
} from '../bridge/jarvisBridge';
import type { OrganizedFileItem, ScreenTimeAppStat } from '../types/jarvis';

export interface OrganizerTabProps {
  files: OrganizedFileItem[];
  onUpdateFiles: (nextFiles: OrganizedFileItem[]) => void;
}

const SCREEN_TIME_STATS: readonly ScreenTimeAppStat[] = [
  { id: 'st-1', name: 'Study PDF Reader', minutes: 82, kind: 'productive' },
  { id: 'st-2', name: 'Code & Notes', minutes: 56, kind: 'productive' },
  { id: 'st-3', name: 'YouTube Feed', minutes: 41, kind: 'distraction' },
  { id: 'st-4', name: 'Free Fire MAX', minutes: 23, kind: 'distraction' },
];

const MOBILE_DATA_MB = 148.6;
const WIFI_DATA_GB = 1.42;

export function OrganizerTab({ files, onUpdateFiles }: OrganizerTabProps) {
  const [organizerBanner, setOrganizerBanner] = useState<string>('');
  const [isSorting, setIsSorting] = useState(false);

  const productiveMinutes = SCREEN_TIME_STATS.filter(
    (item) => item.kind === 'productive'
  ).reduce((sum, item) => sum + item.minutes, 0);

  const distractionMinutes = SCREEN_TIME_STATS.filter(
    (item) => item.kind === 'distraction'
  ).reduce((sum, item) => sum + item.minutes, 0);

  const totalScreenMinutes = Math.max(1, productiveMinutes + distractionMinutes);
  const productiveShare = Math.round(
    (productiveMinutes / totalScreenMinutes) * 100
  );
  const distractionShare = 100 - productiveShare;

  const totalDataMb = MOBILE_DATA_MB + WIFI_DATA_GB * 1024;
  const mobileShare = Math.max(
    8,
    Math.round((MOBILE_DATA_MB / totalDataMb) * 100)
  );

  const clutteredFiles = files.filter((file) => file.status === 'cluttered');
  const recycleBinFiles = files.filter((file) => file.status === 'organized');

  const handleOrganizeAll = async () => {
    setIsSorting(true);
    const result = await jarvisBridge.organizeStorage({ files });
    onUpdateFiles(result.updatedFiles);
    setOrganizerBanner(result.message);
    setIsSorting(false);
  };

  const handleUndoFile = async (fileId: string) => {
    const result = await jarvisBridge.undoFileMove({ fileId, files });
    onUpdateFiles(result.updatedFiles);
    setOrganizerBanner(result.message);
  };

  return (
    <section
      id="panel-organizer"
      role="tabpanel"
      aria-labelledby="tab-organizer"
      className="jarvis-tab-enter flex flex-col gap-6"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="heading-5 text-[var(--ink-primary)]">
            Organizer &amp; Telemetry
          </h1>
          <p className="caption-4 text-[var(--ink-muted)] mt-0.5">
            Local Screen Time, Data Meter &amp; Smart File Sorter
          </p>
        </div>
        <span className="caption-4 px-2.5 py-1 rounded-[8px] bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)] whitespace-nowrap">
          Today
        </span>
      </div>

      {/* Screen Time Split Card */}
      <div className="rounded-[24px] jarvis-card-hero p-4 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ChartBar
              size={18}
              weight="fill"
              className="text-[var(--accent-emerald)]"
            />
            <h2 className="title-3 text-[var(--ink-primary)]">
              Screen Time Split
            </h2>
          </div>
          <span className="caption-4 text-[var(--ink-secondary)]">
            {formatMinutesAsHoursMins(totalScreenMinutes)} Total
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 rounded-full bg-[var(--accent-emerald)]"
            />
            <span className="caption-3 text-[var(--accent-emerald)]">
              {formatMinutesAsHoursMins(productiveMinutes)} Productive
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 rounded-full bg-[var(--accent-amber)]"
            />
            <span className="caption-3 text-[var(--accent-amber)]">
              {formatMinutesAsHoursMins(distractionMinutes)} Distraction
            </span>
          </div>
        </div>

        <div
          aria-label={`Productive ${productiveShare}% vs Distraction ${distractionShare}%`}
          className="h-2.5 w-full rounded-full bg-[var(--bg-surface-3)] overflow-hidden flex gap-0.5"
        >
          <div
            style={{ width: `${productiveShare}%` }}
            className="h-full bg-[var(--accent-emerald)]"
          />
          <div
            style={{ width: `${distractionShare}%` }}
            className="h-full bg-[var(--accent-amber)]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {SCREEN_TIME_STATS.map((app) => (
            <div
              key={app.id}
              className="rounded-[12px] bg-[var(--bg-surface-2)] px-3 py-2.5 flex items-center justify-between gap-2"
            >
              <span className="body-6 text-[var(--ink-primary)]">
                {app.name}
              </span>
              <span
                className={`caption-4 whitespace-nowrap ${
                  app.kind === 'productive'
                    ? 'text-[var(--accent-emerald)]'
                    : 'text-[var(--accent-amber)]'
                }`}
              >
                {formatMinutesAsHoursMins(app.minutes)}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Data Usage Meter */}
      <div className="rounded-[20px] jarvis-card p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="title-4 text-[var(--ink-primary)]">Data Usage Meter</h2>
          <span className="caption-5 text-[var(--ink-muted)]">
            Zero Background Sync
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CellSignalHigh
              size={16}
              weight="fill"
              className="text-[var(--accent-cyan)]"
            />
            <span className="caption-3 text-[var(--accent-cyan)]">
              {MOBILE_DATA_MB.toFixed(1)} MB Mobile
            </span>
          </div>

          <span aria-hidden="true" className="caption-4 text-[var(--border-strong)]">
            |
          </span>

          <div className="flex items-center gap-2">
            <WifiHigh
              size={16}
              weight="fill"
              className="text-[var(--accent-emerald)]"
            />
            <span className="caption-3 text-[var(--accent-emerald)]">
              {WIFI_DATA_GB.toFixed(2)} GB WiFi
            </span>
          </div>
        </div>

        <div className="h-2 w-full rounded-full bg-[var(--bg-surface-3)] overflow-hidden flex gap-0.5">
          <div
            style={{ width: `${mobileShare}%` }}
            className="h-full bg-[var(--accent-cyan)]"
          />
          <div
            style={{ width: `${100 - mobileShare}%` }}
            className="h-full bg-[var(--accent-emerald)]"
          />
        </div>
      </div>

      {/* Smart File Sorter */}
      <div className="rounded-[20px] jarvis-card p-4 flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="h-10 w-10 shrink-0 rounded-[12px] bg-[var(--accent-cyan-soft)] flex items-center justify-center text-[var(--accent-cyan)]">
              <Folders size={20} weight="fill" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="title-4 text-[var(--ink-primary)]">
                Smart File Sorter
              </h2>
              <p className="caption-4 text-[var(--ink-muted)] mt-0.5">
                {clutteredFiles.length} Cluttered Files Pending
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isSorting || clutteredFiles.length === 0}
            onClick={() => void handleOrganizeAll()}
            className="min-h-[44px] px-4 py-2 rounded-[12px] bg-[var(--accent-cyan-soft)] border border-[var(--accent-cyan)]/45 text-[var(--accent-cyan)] button-sm whitespace-nowrap shrink-0 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed motion-jarvis-fast active:scale-[0.98]"
          >
            <FolderSimple size={16} weight="fill" />
            <span>Organize Downloads &amp; Screenshots</span>
          </button>
        </div>

        {organizerBanner && (
          <div className="flex items-center gap-2 caption-4 text-[var(--accent-emerald)]">
            <CheckCircle size={15} weight="fill" />
            <span>{organizerBanner}</span>
          </div>
        )}

        {clutteredFiles.length > 0 ? (
          <div className="flex flex-col gap-2">
            {clutteredFiles.map((file) => (
              <div
                key={file.id}
                className="rounded-[12px] bg-[var(--bg-surface-2)] px-3 py-2.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="title-4 text-[var(--ink-primary)] truncate">
                    {file.fileName}
                  </p>
                  <p className="caption-5 text-[var(--ink-muted)]">
                    {file.sourceFolder} to {file.targetFolder}
                  </p>
                </div>
                <span className="caption-4 text-[var(--accent-amber)] whitespace-nowrap shrink-0">
                  {file.sizeLabel}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-[12px] bg-[var(--bg-surface-2)] px-3 py-3 flex items-center gap-2 caption-4 text-[var(--accent-emerald)]">
            <CheckCircle size={16} weight="fill" />
            <span>
              Downloads and Screenshots folders are completely organized.
            </span>
          </div>
        )}
      </div>

      {/* Local Recycle Bin & Move Undo */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Trash
              size={16}
              weight="regular"
              className="text-[var(--ink-secondary)]"
            />
            <h2 className="title-4 text-[var(--ink-primary)]">
              Local Recycle Bin
            </h2>
          </div>
          <span className="caption-4 text-[var(--ink-muted)]">
            {recycleBinFiles.length} Logged Moves
          </span>
        </div>

        <div className="rounded-[20px] jarvis-card p-3 flex flex-col gap-2">
          {recycleBinFiles.length === 0 ? (
            <p className="body-6 text-[var(--ink-muted)] px-1 py-2">
              Sorted files appear here with instant 1 tap Undo recovery.
            </p>
          ) : (
            recycleBinFiles.map((file) => (
              <div
                key={file.id}
                className="rounded-[12px] bg-[var(--bg-surface-2)] px-3 py-2.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="title-4 text-[var(--ink-primary)] truncate">
                    {file.fileName}
                  </p>
                  <p className="caption-5 text-[var(--accent-emerald)] truncate">
                    Moved to {file.targetFolder}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => void handleUndoFile(file.id)}
                  aria-label={`Undo move for ${file.fileName}`}
                  className="min-h-[42px] px-3 py-1.5 rounded-[10px] bg-[var(--bg-surface-1)] border border-[var(--border-subtle)] hover:border-[var(--accent-amber)] text-[var(--accent-amber)] button-sm whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer motion-jarvis-fast active:scale-[0.98]"
                >
                  <ArrowCounterClockwise size={14} weight="regular" />
                  <span>Undo</span>
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </section>
  );
}
