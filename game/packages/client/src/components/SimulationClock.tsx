/** @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.182 | docs/MANUAL_PLAN.md §10.159 */
/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
/** @spec docs/BACKLOG.md#O1-61 | docs/DESIGN_SYSTEM.md §§6–8 | docs/DESIGN_SYSTEM_APP.md §§8, 14.95 */
/** @spec docs/BACKLOG.md#O6-34 | docs/DESIGN_GUIDE.md §1 | docs/OVERHAUL.md §O6.34 | docs/DESIGN_SYSTEM_APP.md §14.56 | docs/MANUAL_PLAN.md §10.34 | docs/DAT.md §2.7 */
/** @spec docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1–3 | docs/DAT.md §14 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §1/§19 */
import { Appointments } from './Appointments';
import { useClockSetting } from '../hooks/devClock';
import { Timer, X } from 'lucide-react';
import { lazy, Suspense, useState } from 'react';
import { GAME_DAY_SECONDS } from '@atg/shared';
import { clockWords } from '../access/instrument';
import type { Lang } from '../access/bridgeCopy';
import { DurationFace } from './DurationFace';
import { dialWords } from '../i18n/devClock';
import { useDialogFocus } from './useDialogFocus';
import '../styles/station-windows.css';

const Dial = import.meta.env.DEV ? lazy(() => import('./DevClockDial')) : null;

function ClockPanel({ speed, lang, viewer, onClose }: { speed: number; lang: Lang; viewer?: string; onClose: () => void }) {
  const labels = clockWords[lang];
  const panel = useDialogFocus(onClose);
  const reading = useClockSetting();
  const pace = reading?.speed ?? speed;
  const day = pace ? (GAME_DAY_SECONDS * 1000) / pace : null;
  return (
    <div
      className="hw-window-layer"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="sim-title"
        ref={panel}
        className="hw-window sim-clock-panel"
        tabIndex={-1}
      >
        <header className="hw-window__header">
          <Timer size={22} aria-hidden="true" />
          <div className="hw-window__name">
            <h2 id="sim-title">{labels.title}</h2>
          </div>
          <button type="button" className="hw-key" aria-label={labels.close} onClick={onClose}>
            <X size={18} />
          </button>
        </header>
        <div className="hw-window__glass">
          {Dial && viewer && reading && (
            <Suspense fallback={null}><Dial viewer={viewer} reading={reading} lang={lang} /></Suspense>
          )}
          {import.meta.env.DEV && day === null ? <p>{dialWords[lang].stopped}</p> : <>
            <p>{labels.description}</p>
            {day !== null && <DurationFace lang={lang} realMs={[day / 24, day, day * 7]} />}
          </>}
          <p>{labels.exception}</p>
          {viewer && <Appointments lang={lang} viewer={viewer} close={onClose} />}
        </div>
      </div>
    </div>
  );
}

export function SimulationClock({ speed, lang = 'en', viewer }: { speed: number; lang?: Lang; viewer?: string }) {
  const labels = clockWords[lang];
  const [open, setOpen] = useState(false);
  if (!Number.isFinite(speed) || speed <= 0) return null;
  return (
    <>
      <button
        type="button"
        className="sim-clock"
        aria-haspopup="dialog"
        aria-label={labels.title}
        aria-expanded={open}
        title={labels.title}
        onClick={() => setOpen(true)}
      >
        <Timer size={16} aria-hidden="true" />{labels.short}
      </button>
      {open && <ClockPanel viewer={viewer} lang={lang} speed={speed} onClose={() => setOpen(false)} />}
    </>
  );
}
