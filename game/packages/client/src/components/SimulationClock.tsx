/** @spec docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1–3 | docs/DAT.md §14 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §1/§19 */
import { Timer, X } from 'lucide-react';
import { useState } from 'react';
import { GAME_DAY_SECONDS } from '@atg/shared';
import { clockWords } from '../access/instrument';
import type { Lang } from '../access/bridgeCopy';
import { formatWallTime } from '../hooks/useGameClock';
import { useDialogFocus } from './useDialogFocus';

function ClockPanel({ speed, lang, onClose }: { speed: number; lang: Lang; onClose: () => void }) {
  const labels = clockWords[lang];
  const panel = useDialogFocus(onClose);
  const wall = (ms: number) =>
    lang === 'fr' ? formatWallTime(ms).replace(/ d\b/, ' j') : formatWallTime(ms);
  const day = (GAME_DAY_SECONDS * 1000) / speed;
  return (
    <div
      className="sim-clock-veil"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="sim-title"
        ref={panel}
        className="sim-clock-panel"
      >
        <header>
          <Timer size={22} aria-hidden="true" />
          <h2 id="sim-title">
            {labels.title} ×{speed}
          </h2>
          <button type="button" aria-label={labels.close} onClick={onClose}>
            <X size={18} />
          </button>
        </header>
        <p>{labels.description}</p>
        <dl>
          <div>
            <dt>{labels.hour}</dt>
            <dd>{wall(day / 24)}</dd>
          </div>
          <div>
            <dt>{labels.day}</dt>
            <dd>{wall(day)}</dd>
          </div>
          <div>
            <dt>{labels.week}</dt>
            <dd>{wall(day * 7)}</dd>
          </div>
        </dl>
        <p>{labels.exception}</p>
      </div>
    </div>
  );
}

export function SimulationClock({ speed, lang = 'en' }: { speed: number; lang?: Lang }) {
  const labels = clockWords[lang];
  const [open, setOpen] = useState(false);
  if (!Number.isFinite(speed) || speed <= 0) return null;
  return (
    <>
      <button
        type="button"
        className="sim-clock"
        aria-haspopup="dialog"
        aria-label={`${labels.title} ×${speed}`}
        aria-expanded={open}
        title={labels.title}
        onClick={() => setOpen(true)}
      >
        <Timer size={16} aria-hidden="true" />×{speed}
      </button>
      {open && <ClockPanel lang={lang} speed={speed} onClose={() => setOpen(false)} />}
    </>
  );
}
