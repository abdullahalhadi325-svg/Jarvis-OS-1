import type { KeyboardEvent } from 'react';
import {
  Aperture,
  CalendarBlank,
  Crosshair,
  SquaresFour,
} from '@phosphor-icons/react';
import type { JarvisTabId, JarvisViewId } from '../types/jarvis';
import { getNextTabId } from '../utils/telemetry';

export interface BottomNavProps {
  activeView: JarvisViewId;
  onSelectTab: (tab: JarvisTabId) => void;
}

interface NavItemConfig {
  id: JarvisTabId;
  label: string;
  Icon: typeof Aperture;
}

const NAV_ITEMS: readonly NavItemConfig[] = [
  { id: 'core', label: 'Core', Icon: Aperture },
  { id: 'focus', label: 'Focus', Icon: Crosshair },
  { id: 'organizer', label: 'Organizer', Icon: CalendarBlank },
  { id: 'hub', label: 'Hub', Icon: SquaresFour },
];

export function BottomNav({ activeView, onSelectTab }: BottomNavProps) {
  const handleKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    tabId: JarvisTabId
  ) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      const next = getNextTabId(tabId, 'next');
      onSelectTab(next);
      document.getElementById(`tab-${next}`)?.focus();
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      const prev = getNextTabId(tabId, 'prev');
      onSelectTab(prev);
      document.getElementById(`tab-${prev}`)?.focus();
    } else if (event.key === 'Home') {
      event.preventDefault();
      onSelectTab('core');
      document.getElementById('tab-core')?.focus();
    } else if (event.key === 'End') {
      event.preventDefault();
      onSelectTab('hub');
      document.getElementById('tab-hub')?.focus();
    }
  };

  return (
    <div className="fixed bottom-0 inset-x-0 z-40 px-4 pt-2 pb-[max(8px,env(safe-area-inset-bottom))] bg-[var(--bg-canvas)]">
      <nav
        aria-label="Jarvis OS primary navigation"
        role="tablist"
        className="mx-auto w-full max-w-md sm:max-w-lg rounded-[20px] jarvis-dock p-2"
      >
        <div className="grid grid-cols-4 gap-2">
          {NAV_ITEMS.map(({ id, label, Icon }) => {
            const isActive = activeView === id;

            return (
              <button
                key={id}
                id={`tab-${id}`}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-controls={`panel-${id}`}
                tabIndex={isActive ? 0 : -1}
                onClick={() => onSelectTab(id)}
                onKeyDown={(event) => handleKeyDown(event, id)}
                className={`relative min-h-[44px] px-2 py-1 rounded-[12px] border flex flex-col items-center justify-center gap-1 cursor-pointer motion-jarvis-fast active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-cyan)] ${
                  isActive
                    ? 'bg-[var(--accent-cyan-soft)] border-[var(--accent-cyan)]/40 text-[var(--ink-primary)]'
                    : 'bg-transparent border-transparent text-[var(--ink-secondary)] hover:bg-[var(--bg-surface-2)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <Icon
                  size={20}
                  weight={isActive ? 'fill' : 'regular'}
                  aria-hidden="true"
                  className={isActive ? 'text-[var(--accent-cyan)]' : 'text-current'}
                />
                <span className="caption-5 whitespace-nowrap leading-none">
                  {label}
                </span>
                <span
                  aria-hidden="true"
                  className={`h-[2px] w-4 rounded-full bg-[var(--accent-cyan)] motion-jarvis-fast ${
                    isActive ? 'opacity-100 scale-x-100' : 'opacity-0 scale-x-50'
                  }`}
                />
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
