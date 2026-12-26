/** @spec docs/BACKLOG.md#O2-27 | docs/FLIGHT.md §22 | docs/GAME_BOOK.md §4/6/22 | docs/DESIGN_GUIDE.md §8.8/9.2/10.4 | docs/SCHEMA.md §102 | docs/MANUAL_PLAN.md §5/10.7/10.9 */
import { useState } from 'react';
import type { StarHarvester } from '@atg/shared';
import { fleetLabels } from '../i18n/fleetLabels';
import { localHull } from '../i18n/issuedNames';
import { useLanguage } from '../i18n/session';

const reading = {
  display: 'grid', gap: 4, minWidth: 0, overflowWrap: 'anywhere',
  color: 'var(--text-secondary)', fontSize: 13,
} as const;

/** A missing reading is private. An empty reading is a real observation. */
export function Dumpers({ names }: { names?: string[] }) {
  const legends = fleetLabels[useLanguage()];
  if (!names) return null;
  return (
    <div style={reading}>
      <strong>{legends.dumpedBy}</strong>
      {names.length ? names.map((owner, i) => <span key={i}>{owner}</span>) : legends.noRecordedDumps}
    </div>
  );
}

export function Harvesters({ names }: { names?: StarHarvester[] }) {
  const lang = useLanguage();
  const legends = fleetLabels[lang];
  if (!names) return null;
  return (
    <div style={reading}>
      <strong>{legends.harvesters}</strong>
      {names.length ? names.map((rig, i) => (
        <span key={i}>{localHull({ ...rig, name: rig.shipName }, lang).name} · {rig.ownerName}</span>
      )) : legends.noActiveHarvesters}
    </div>
  );
}

export function ClaimLine({ signal, claimsAt, cancel }: {
  signal: string;
  claimsAt: string;
  cancel: () => Promise<void>;
}) {
  const legends = fleetLabels[useLanguage()];
  const [pending, setPending] = useState(false);
  return (
    <div role="group" aria-label={legends.activeClaim} style={{
      display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', gap: 8, alignItems: 'center',
    }}>
      <div style={reading}>
        <strong>{legends.claimingSignal} {signal}</strong>
        <time dateTime={claimsAt}>{new Date(claimsAt).toISOString().slice(11, 19)} UTC</time>
      </div>
      <button type="button" className="chart-key" disabled={pending} onClick={async () => {
        setPending(true);
        try { await cancel(); } finally { setPending(false); }
      }}>{legends.cancelClaim}</button>
    </div>
  );
}
