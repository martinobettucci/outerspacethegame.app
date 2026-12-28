/** @spec docs/BACKLOG.md#O2-55 | docs/GAME_BOOK.md §4 | docs/DESIGN_GUIDE.md §9.2 | docs/DAT.md §14.177 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.178 | docs/MANUAL_PLAN.md §10.155 */
/** @spec docs/BACKLOG.md#O2-50 | docs/DESIGN_SYSTEM_APP.md §14.133 | docs/DAT.md §14.135 | docs/MANUAL_PLAN.md §10.116 */
import { Flag, Radio, X } from 'lucide-react';
import type { TransponderBeacon } from '@atg/shared';
import { transponderLabels } from '../i18n/transponderLabels';
import { aircraft } from '../watch/expeditionReadings';
import { localHull, routeValue } from '../i18n/issuedNames';
import type { Language } from '../i18n/terms';
import './transponder.css';

interface Props {
  beacons: TransponderBeacon[];
  reading?: React.ReactNode;
  positions?: ReadonlyMap<string, { x: number; y: number }>;
  lang: Language;
  selected: string | null;
  select: (beacon: TransponderBeacon | null) => void;
  /** Screen pixels of a point of the chart, as the current view shows it. */
  project: (x: number, y: number) => { x: number; y: number } | null;
}

export const beaconPoint = (point: { x: number; y: number }, lang: Language) =>
  `${routeValue(Math.round(point.x), lang)} · ${routeValue(Math.round(point.y), lang)} pc`;

/** The ships that others show to this captain. Their shape, not their color
 * alone, tells a friend from a member of the faction. */
export function BeaconMarks({ beacons, lang, selected, select, project, reading, positions }: Props) {
  if (!beacons.length) return null;
  const t = transponderLabels[lang];
  const shown = beacons.map((beacon) => localHull(beacon, lang));
  const open = shown.find((beacon) => beacon.id === selected);
  const taken = new Map<string, number>();
  const placed = shown.flatMap((beacon) => {
    // Keep the text at the last confirmed fix, even during a radar sweep.
    const point = positions?.get(beacon.id) ?? beacon;
    const at = project(point.x, point.y);
    if (!at) return [];
    const cell = `${Math.round(at.x / 24)}:${Math.round(at.y / 24)}`;
    const rank = taken.get(cell) ?? 0;
    taken.set(cell, rank + 1);
    return [{ beacon, at, mark: { x: at.x + 26 + rank * 34, y: at.y - 26 },
      goal: beacon.to ? project(beacon.to.x, beacon.to.y) : null }];
  });
  return (
    <>
      <svg className="beacon-routes" aria-hidden="true" focusable="false">
        {placed.map(({ beacon, at, mark, goal }) => (
          <g key={beacon.id} data-link={beacon.link}>
            {goal && <line className="beacon-route" x1={at.x} y1={at.y} x2={goal.x} y2={goal.y} />}
            {goal && <circle cx={goal.x} cy={goal.y} r={3} />}
            <line x1={at.x} y1={at.y} x2={mark.x} y2={mark.y} />
            <circle cx={at.x} cy={at.y} r={2.5} />
          </g>
        ))}
      </svg>
      {placed.map(({ beacon, mark }) => {
        const Icon = beacon.link === 'friend' ? Radio : Flag;
        return (
          <button key={beacon.id} type="button" className="beacon-mark" data-link={beacon.link}
            style={{ left: mark.x, top: mark.y }} aria-pressed={selected === beacon.id}
            aria-label={t.mark(t[beacon.link], beacon.name, beacon.ownerName, beaconPoint(beacon, lang))
              + (beacon.to ? t.heading(beaconPoint(beacon.to, lang)) : '')}
            onClick={() => select(beacon)}>
            <Icon size={14} aria-hidden />
          </button>
        );
      })}
      <ul className="beacon-legend" aria-label={t.legend}>
        <li data-link="friend"><Radio size={13} aria-hidden />{t.friendShip}</li>
        <li data-link="faction"><Flag size={13} aria-hidden />{t.factionShip}</li>
      </ul>
      {open && (
        <section className="beacon-card" role="region" aria-label={open.name}
          onKeyDown={(event) => { if (event.key === 'Escape') { event.stopPropagation(); select(null); } }}>
          <header>
            <strong>{open.name}</strong>
            <button type="button" aria-label={t.close} onClick={() => select(null)}><X size={14} aria-hidden /></button>
          </header>
          <dl>
            <dt>{t[open.link]}</dt><dd>{aircraft({ hullCategory: open.category, hullSize: open.size }, lang)}</dd>
            <dt>{t.captain}</dt><dd>{open.ownerName}</dd>
            <dt>{t.position}</dt><dd>{beaconPoint(open, lang)}</dd>
            {open.at && <><dt>{t.world}</dt><dd>{open.at.name}</dd></>}
            {open.to && <><dt>{t.destination}</dt>
              <dd>{open.to.body ? open.to.body.name + ' · ' : ''}{beaconPoint(open.to, lang)}</dd></>}
          </dl>
          {reading}
        </section>
      )}
    </>
  );
}
