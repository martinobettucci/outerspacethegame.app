/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
/** @spec docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§5, 8, 14.45, 14.81 | docs/MANUAL_PLAN.md §§5–6 */
import { DueTime } from './DueTime';
import { useClockSetting } from '../hooks/devClock';
import { AlertTriangle, CircleCheck } from 'lucide-react';
import type { BuildingKey } from '@atg/shared';
import { colonyLabels } from '../i18n/colonyLabels';
import { textFor } from '../i18n/language';
import { useLanguage } from '../i18n/session';
import { term } from '../i18n/catalogue';

export type Tone = 'success' | 'warning' | 'danger';

/** The triangle announces something to act on. A sound reading gets a check. */
export function ToneIcon({ tone, size }: { tone: Tone; size: number }) {
  const Sign = tone === 'success' ? CircleCheck : AlertTriangle;
  return <Sign size={size} aria-hidden />;
}

/** Protection ends at an hour: on an accelerated career that can be the same day. */
export function GracePlaque({ until }: { until: string }) {
  const lang = useLanguage();
  const { planet } = textFor(lang);
  return (
    <span
      className="grace-plaque"
      title={planet.graceHint}
      style={{
        background: 'var(--violet-700)',
        color: 'var(--accent-200)',
        borderRadius: 'var(--radius-chip)',
        padding: '2px 10px',
        fontSize: 11,
      }}
    >
      {useClockSetting()?.speed === 0 ? planet.graceStopped
        : <>{planet.graceBadge} <DueTime lang={lang} at={until} seconds={false} year={false} /></>}
    </span>
  );
}

/** The card is chosen: the only step left is the tile. */
export function PlacementHint({ building, onCancel }: { building: BuildingKey; onCancel: () => void }) {
  const lang = useLanguage();
  return (
    <div className="planet-placement-hint">
      <span role="status">{textFor(lang).planet.placingHint(term(lang, building))}</span>
      <button type="button" onClick={onCancel} aria-label={colonyLabels[lang].cancelPlacement}>
        Esc
      </button>
    </div>
  );
}
