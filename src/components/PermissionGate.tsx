import {
  ArrowRight,
  ArrowSquareOut,
  CheckCircle,
  LockKey,
  ShieldCheck,
  ShieldWarning,
  WarningOctagon,
} from '@phosphor-icons/react';
import type { PermissionId, PermissionStatusItem } from '../types/jarvis';

export interface PermissionWarningBannerProps {
  missingMandatory: PermissionStatusItem[];
  onOpenGate: () => void;
  onQuickGrant: (permissionId: PermissionId) => void;
}

/**
 * Persistent, non-dismissible warning banner displayed inside Jarvis OS
 * until all mandatory Android permissions are granted.
 */
export function PermissionWarningBanner({
  missingMandatory,
  onOpenGate,
  onQuickGrant,
}: PermissionWarningBannerProps) {
  if (missingMandatory.length === 0) {
    return null;
  }

  const nextMissing = missingMandatory[0];
  const namesSummary = missingMandatory.map((p) => p.label).join(', ');

  return (
    <div
      role="alert"
      data-testid="mandatory-permission-banner"
      className="w-full px-4 pt-2"
    >
      <div className="mx-auto w-full max-w-4xl rounded-[18px] bg-[var(--accent-red-soft)] border border-[var(--accent-red)]/40 px-3.5 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
        <div className="flex items-start gap-2.5 min-w-0">
          <WarningOctagon
            size={20}
            weight="fill"
            aria-hidden="true"
            className="text-[var(--accent-red)] shrink-0 mt-0.5"
          />
          <div className="min-w-0">
            <p className="title-4 text-[var(--ink-primary)]">
              {missingMandatory.length} Mandatory{' '}
              {missingMandatory.length === 1 ? 'Permission' : 'Permissions'}{' '}
              Missing
            </p>
            <p className="body-6 text-[var(--ink-secondary)] mt-0.5">
              Required for full voice &amp; focus control: {namesSummary}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onQuickGrant(nextMissing.id)}
            className="min-h-[40px] px-3 py-1.5 rounded-[10px] bg-[var(--accent-red)] text-[#FFFFFF] button-sm whitespace-nowrap flex items-center gap-1.5 cursor-pointer motion-jarvis-fast active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-red)]"
          >
            <span>Grant Now</span>
            <ArrowSquareOut size={14} weight="bold" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onOpenGate}
            className="min-h-[40px] px-3 py-1.5 rounded-[10px] bg-[var(--bg-surface-1)] border border-[var(--border-subtle)] text-[var(--ink-primary)] button-sm whitespace-nowrap cursor-pointer motion-jarvis-fast active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-cyan)]"
          >
            Review All
          </button>
        </div>
      </div>
    </div>
  );
}

export interface PermissionStartupModalProps {
  open: boolean;
  permissions: PermissionStatusItem[];
  lastIntentFeedback: string;
  onGrantPermission: (permissionId: PermissionId) => void;
  onRecheckAll: () => void;
  onContinueLimited: () => void;
}

/**
 * Startup Permission Setup modal presented automatically when any mandatory
 * Android permission is missing, offering 1-tap direct system redirects.
 */
export function PermissionStartupModal({
  open,
  permissions,
  lastIntentFeedback,
  onGrantPermission,
  onRecheckAll,
  onContinueLimited,
}: PermissionStartupModalProps) {
  if (!open) {
    return null;
  }

  const mandatory = permissions.filter((item) => item.tier === 'mandatory');
  const recommended = permissions.filter((item) => item.tier === 'recommended');
  const grantedMandatoryCount = mandatory.filter((item) => item.granted).length;
  const allMandatoryGranted = grantedMandatoryCount === mandatory.length;
  const progressRatio =
    mandatory.length > 0 ? grantedMandatoryCount / mandatory.length : 1;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="permission-gate-title"
      data-testid="permission-startup-modal"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-3 sm:p-4 bg-[var(--bg-overlay-backdrop)]"
    >
      <div className="w-full max-w-lg max-h-[86dvh] overflow-hidden rounded-[24px] jarvis-card-hero flex flex-col jarvis-tab-enter">
        {/* Pinned Modal Header + Mandatory Progress Strip */}
        <div className="shrink-0 p-4 sm:p-5 pb-3.5 flex flex-col gap-3 border-b border-[var(--border-subtle)]">
          <div className="flex items-start gap-3">
            <div
              className={`h-11 w-11 shrink-0 rounded-[14px] flex items-center justify-center ${
                allMandatoryGranted
                  ? 'bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)]'
                  : 'bg-[var(--accent-red-soft)] text-[var(--accent-red)]'
              }`}
            >
              {allMandatoryGranted ? (
                <ShieldCheck size={24} weight="fill" aria-hidden="true" />
              ) : (
                <ShieldWarning size={24} weight="fill" aria-hidden="true" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <h2
                id="permission-gate-title"
                className="title-2 text-[var(--ink-primary)]"
              >
                {allMandatoryGranted
                  ? 'All Core Permissions Ready'
                  : 'Android Permissions Required'}
              </h2>
              <p className="body-6 text-[var(--ink-secondary)] mt-0.5">
                Tap Grant Now to jump straight to each Android system toggle with zero manual hunting.
              </p>
            </div>
          </div>

          <div className="rounded-[14px] bg-[var(--bg-surface-2)] p-3 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="caption-4 text-[var(--ink-secondary)]">
                Mandatory Core Setup
              </span>
              <span
                className={`caption-3 ${
                  allMandatoryGranted
                    ? 'text-[var(--accent-emerald)]'
                    : 'text-[var(--accent-amber)]'
                }`}
              >
                {grantedMandatoryCount} / {mandatory.length} Granted
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-[var(--bg-surface-3)] overflow-hidden">
              <div
                style={{
                  transform: `scaleX(${progressRatio})`,
                  transformOrigin: 'left center',
                }}
                className={`h-full w-full motion-jarvis ${
                  allMandatoryGranted
                    ? 'bg-[var(--accent-emerald)]'
                    : 'bg-[var(--accent-cyan)]'
                }`}
              />
            </div>
          </div>
        </div>

        {/* Scrollable Permission Lists */}
        <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-5 py-3.5 flex flex-col gap-4">
          {/* Mandatory List */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="caption-4 text-[var(--accent-red)]">
                Mandatory (Critical)
              </span>
              <span className="caption-5 text-[var(--ink-muted)]">
                1 Tap Direct Redirect
              </span>
            </div>

            {mandatory.map((perm) => (
              <div
                key={perm.id}
                className="rounded-[14px] bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] p-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="title-4 text-[var(--ink-primary)]">
                      {perm.label}
                    </p>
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
                    className="min-h-[40px] px-3 py-1.5 rounded-[10px] bg-[var(--accent-cyan)] text-[#FFFFFF] button-sm whitespace-nowrap shrink-0 flex items-center gap-1 cursor-pointer motion-jarvis-fast active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-cyan)]"
                  >
                    <span>Grant Now</span>
                    <ArrowRight size={13} weight="bold" aria-hidden="true" />
                  </button>
                )}
              </div>
            ))}
          </div>

          {/* Recommended List */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-1.5">
              <LockKey size={14} weight="regular" className="text-[var(--accent-amber)]" />
              <span className="caption-4 text-[var(--ink-secondary)]">
                Recommended (Standby &amp; Lockdown)
              </span>
            </div>

            {recommended.map((perm) => (
              <div
                key={perm.id}
                className="rounded-[14px] bg-[var(--bg-surface-2)] p-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="title-4 text-[var(--ink-primary)]">{perm.label}</p>
                  <p className="body-6 text-[var(--ink-muted)] mt-0.5">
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
                    className="min-h-[40px] px-3 py-1.5 rounded-[10px] bg-[var(--bg-surface-1)] border border-[var(--border-strong)] hover:border-[var(--accent-cyan)] text-[var(--ink-primary)] button-sm whitespace-nowrap shrink-0 cursor-pointer motion-jarvis-fast active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-cyan)]"
                  >
                    Grant Now
                  </button>
                )}
              </div>
            ))}
          </div>

          {lastIntentFeedback && (
            <p className="caption-4 text-[var(--accent-cyan)] px-1">
              {lastIntentFeedback}
            </p>
          )}
        </div>

        {/* Pinned Footer Actions */}
        <div className="shrink-0 px-4 sm:px-5 py-3.5 border-t border-[var(--border-subtle)] bg-[var(--bg-surface-1)] flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onRecheckAll}
            className="min-h-[44px] px-3.5 py-2 rounded-[12px] bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] text-[var(--ink-primary)] button-sm whitespace-nowrap cursor-pointer motion-jarvis-fast active:scale-[0.98]"
          >
            Re check Status
          </button>

          <button
            type="button"
            onClick={onContinueLimited}
            className={`min-h-[44px] flex-1 sm:flex-initial px-4 py-2 rounded-[12px] button-sm whitespace-nowrap cursor-pointer motion-jarvis-fast active:scale-[0.98] ${
              allMandatoryGranted
                ? 'bg-[var(--accent-emerald)] text-[#FFFFFF]'
                : 'bg-[var(--bg-surface-3)] text-[var(--ink-primary)] hover:bg-[var(--bg-surface-4)]'
            }`}
          >
            {allMandatoryGranted ? 'Enter Jarvis OS' : 'Continue with Warning'}
          </button>
        </div>
      </div>
    </div>
  );
}
