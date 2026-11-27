import { useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { DotsSixVertical, Microphone, X } from '@phosphor-icons/react';
import type { CommandTrackId } from '../types/jarvis';

export interface FloatingOverlayPillProps {
  visible: boolean;
  isListening: boolean;
  activeTrack: CommandTrackId;
  lastLatencyMs: number;
  onTriggerVoice: () => void;
  onDismiss: () => void;
}

export function FloatingOverlayPill({
  visible,
  isListening,
  activeTrack,
  lastLatencyMs,
  onTriggerVoice,
  onDismiss,
}: FloatingOverlayPillProps) {
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const dragStateRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  }>({
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    originX: 0,
    originY: 0,
  });

  if (!visible) {
    return null;
  }

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    if (target.closest('button')) {
      return;
    }

    dragStateRef.current = {
      active: true,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: offset.x,
      originY: offset.y,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragStateRef.current.active) {
      return;
    }

    const dx = event.clientX - dragStateRef.current.startX;
    const dy = event.clientY - dragStateRef.current.startY;
    const maxX = Math.max(40, Math.floor(window.innerWidth * 0.34));
    const maxY = Math.max(80, Math.floor(window.innerHeight * 0.62));

    const nextX = Math.max(-maxX, Math.min(maxX, dragStateRef.current.originX + dx));
    const nextY = Math.max(-40, Math.min(maxY, dragStateRef.current.originY + dy));
    setOffset({ x: nextX, y: nextY });
  };

  const handlePointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (dragStateRef.current.pointerId === event.pointerId) {
      dragStateRef.current.active = false;
      dragStateRef.current.pointerId = null;
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    }
  };

  const trackLabel =
    activeTrack === 'track_1'
      ? 'T1 Fast'
      : activeTrack === 'track_2'
        ? 'T2 LLM'
        : 'T3 BYOK';

  const trackColor =
    activeTrack === 'track_1'
      ? 'text-[var(--accent-cyan)]'
      : activeTrack === 'track_2'
        ? 'text-[var(--accent-amber)]'
        : 'text-[var(--accent-red)]';

  return (
    <div
      role="region"
      aria-label="Game Safe Floating Overlay"
      style={{
        transform: `translate3d(${offset.x}px, ${offset.y}px, 0)`,
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className="fixed top-[68px] left-1/2 -translate-x-1/2 z-50 w-fit max-w-[358px] touch-none select-none rounded-[20px] jarvis-card-hero p-2 flex items-center gap-2 cursor-grab active:cursor-grabbing"
    >
      <span
        aria-hidden="true"
        className="pl-1 text-[var(--ink-muted)] flex items-center shrink-0"
      >
        <DotsSixVertical size={16} weight="regular" />
      </span>

      <div
        aria-hidden="true"
        className="flex items-center gap-[3px] h-5 px-1 shrink-0"
      >
        <span
          className={`w-[3px] h-3 rounded-full bg-[var(--accent-cyan)] ${
            isListening ? 'jarvis-voice-bar-1' : 'opacity-70'
          }`}
        />
        <span
          className={`w-[3px] h-5 rounded-full bg-[var(--accent-cyan)] ${
            isListening ? 'jarvis-voice-bar-2' : 'opacity-90'
          }`}
        />
        <span
          className={`w-[3px] h-3.5 rounded-full bg-[var(--accent-cyan)] ${
            isListening ? 'jarvis-voice-bar-3' : 'opacity-70'
          }`}
        />
      </div>

      <div className="flex items-center gap-2 pr-1">
        <span className={`caption-4 whitespace-nowrap ${trackColor}`}>
          {trackLabel}
        </span>
        <span aria-hidden="true" className="caption-5 text-[var(--border-strong)]">
          |
        </span>
        <span className="caption-4 text-[var(--ink-secondary)] whitespace-nowrap">
          {lastLatencyMs} ms
        </span>
      </div>

      <button
        type="button"
        onClick={onTriggerVoice}
        aria-label="Trigger voice command from overlay"
        className="min-h-[36px] min-w-[36px] rounded-[12px] bg-[var(--accent-cyan-soft)] border border-[var(--accent-cyan)]/40 text-[var(--accent-cyan)] flex items-center justify-center cursor-pointer motion-jarvis-fast active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-cyan)]"
      >
        <Microphone size={16} weight={isListening ? 'fill' : 'regular'} />
      </button>

      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss floating overlay"
        className="min-h-[36px] min-w-[36px] rounded-[12px] bg-[var(--bg-surface-2)] hover:bg-[var(--bg-surface-3)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] flex items-center justify-center cursor-pointer motion-jarvis-fast active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-cyan)]"
      >
        <X size={16} weight="regular" />
      </button>
    </div>
  );
}
