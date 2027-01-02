/** @spec docs/BACKLOG.md#O1-77 | docs/DESIGN_SYSTEM_APP.md §§14.5, 14.129 | docs/DESIGN_SYSTEM.md §§7, 9 */
/** The tabs of the ship panel (O1.63) for a window over a station: one stop of
 * the Tab key, arrows, Home and End move and open. The panels stay mounted. A tab
 * opened from far down the page starts at its first line, under the tabs. */
import { useId, useLayoutEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

interface WindowTab<K extends string> { key: K; label: string; icon: LucideIcon; content: ReactNode }

export function WindowTabs<K extends string>({ label, tabs, open, choose }: {
  label: string; tabs: readonly WindowTab<K>[]; open: K; choose: (key: K) => void;
}) {
  const id = useId();
  const keys = useRef<Partial<Record<K, HTMLButtonElement | null>>>({});
  const row = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const panel = row.current?.parentElement?.querySelector(':scope > [role="tabpanel"]:not([hidden])');
    if (panel && panel.getBoundingClientRect().top < row.current!.getBoundingClientRect().bottom) panel.scrollIntoView({ block: 'start' });
  }, [open]);
  const steer = (e: KeyboardEvent) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const at = tabs.findIndex((tab) => tab.key === open), count = tabs.length;
    const to = e.key === 'Home' ? 0 : e.key === 'End' ? count - 1
      : e.key === 'ArrowRight' ? (at + 1) % count : e.key === 'ArrowLeft' ? (at + count - 1) % count : -1;
    const next = tabs[to];
    if (!next) return;
    e.preventDefault();
    e.stopPropagation();
    choose(next.key);
    keys.current[next.key]?.focus({ preventScroll: true });
  };
  return <>
    <div className="hw-tabs" ref={row} role="tablist" aria-label={label} onKeyDown={steer}>
      {tabs.map(({ key, label: name, icon: Icon }) => (
        <button key={key} type="button" role="tab" ref={(node) => { keys.current[key] = node; }}
          id={`${id}-tab-${key}`} aria-controls={`${id}-${key}`} aria-selected={open === key}
          tabIndex={open === key ? 0 : -1} onClick={() => choose(key)}>
          <Icon size={16} aria-hidden /> {name}
        </button>
      ))}
    </div>
    {tabs.map(({ key, content }) => (
      <div key={key} role="tabpanel" className="hw-tabpanel" id={`${id}-${key}`} aria-labelledby={`${id}-tab-${key}`}
        data-panel={key} tabIndex={-1} hidden={open !== key}>
        {content}
      </div>
    ))}
  </>;
}
