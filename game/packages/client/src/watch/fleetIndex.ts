/** @spec docs/BACKLOG.md#O2-52 | docs/DESIGN_GUIDE.md §6.0 | docs/FLIGHT.md §20 | docs/DESIGN_SYSTEM_APP.md §14.148 | docs/MANUAL_PLAN.md §10.126 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 */
/** @spec docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/DESIGN_SYSTEM_APP.md §14.49/14.106 | docs/MANUAL_PLAN.md §10.90 */
/** @spec docs/BACKLOG.md#O2-35 | docs/FLIGHT.md §27 | docs/FLEET_INSTRUCTIONS.md §11 | docs/DAT.md §14.49 | docs/DESIGN_SYSTEM_APP.md §14.70 | docs/MANUAL_PLAN.md §10.49 */
/** @spec docs/BACKLOG.md#O1-57 | docs/DAT.md §14.230 | docs/DESIGN_SYSTEM_APP.md §14.241 | docs/MANUAL_PLAN.md §10.217 */
/** @spec docs/BACKLOG.md#O1-35 | docs/OVERHAUL.md §O1.35 | docs/GAME_BOOK.md §6/14/17 | docs/FLIGHT.md §11/12/19.2 | docs/ANIMATION.md §5.4 | docs/DESIGN_SYSTEM_APP.md §14.49 | docs/MANUAL_PLAN.md §10.27 */
import { crewSize, totalFuelUnits } from '@atg/shared';
import type { ShipView } from '../api';
import { classifyWatch, describeEntry, isUrgent } from './classifyWatch';
import { placeWord, stateWord } from '../scenes/whereabouts';
import { meetingWords } from '../i18n/meetings';
import { lineWords } from '../i18n/lineStops';
import { shipOutlook } from './crewReserves';
import { tankNow } from '../components/courseTurn';
import { runFleetSearch } from './fleetSearch';
import type { Mode } from './WatchMode';

type Lang = 'fr' | 'en';
/** The service names the people who live on the ship's own reserves. */
export function isDrawing({ watch }: Pick<ShipView['survival'], 'watch'>) {
  return !!watch && crewSize(watch) > 0;
}
type Manifest = { ship: ShipView; code: string; hull: string; port: string; minimum: number };
export function fleetIndex(rows: readonly Manifest[], query: string, mode: Mode, now: number, lang: Lang) {
  const report = classifyWatch(
    rows.map(({ ship: s, minimum, code }) => {
      return {
        code,
        status: s.status,
        hp: s.hull.hp,
        capacity: s.hull.maxHp,
        // The Forged on standby hold no post.
        people: s.crewCount - (s.survival.standby ? s.crewPeople.forged : 0),
        minimum,
        fuel: totalFuelUnits(tankNow(s, now)),
        tank: s.tankU,
        oxygenKnown: s.survival.oxygen !== null || !(s.crewPeople.human + s.crewPeople.vess),
        onboardDrain: isDrawing(s.survival),
        rationDays: shipOutlook(s).lossDays,
        inStorage: s.status === 'warehoused' || !!s.custody,
        inspectionAt: s.visitCheckAt ? Date.parse(s.visitCheckAt) : undefined,
      };
    }),
    now,
    ['idle', 'transit', 'stranded', 'hovering', 'colonizing'],
  );
  const detail = new Map(
    rows.map((m, i) => {
      const watch = report.all[i]!;
      return [
        m.ship.id,
        {
          ...m,
          urgent: isUrgent(watch),
          hint: watch.flags.length ? describeEntry(watch, lang) : '',
          place: watch.place,
        },
      ] as const;
    }),
  );
  const ships = rows.map((m) => m.ship);
  const matches = runFleetSearch(
    rows.map(({ ship: s, code, hull, port }) => ({
      id: s.id,
      name: s.name,
      code,
      hull,
      port,
      // The words that the screens show, in both languages.
      status: (['en', 'fr'] as const)
        .flatMap((l) => [
          placeWord(s, l, ships),
          s.custody ? stateWord(s.custody, l) : '',
          s.meetingAway ? meetingWords[l].away : '',
          s.line?.held ? lineWords[l].hold : '',
        ])
        .join(' '),
    })),
    query,
  ).map(({ id }) => detail.get(id)!);
  const options = {
    all: matches,
    alerts: matches.filter((s) => s.urgent),
    away: matches.filter((s) => s.place === 'away'),
    stored: matches.filter((s) => s.place === 'stored'),
  };
  const counts = {
    all: matches.length,
    alerts: options.alerts.length,
    away: options.away.length,
    stored: options.stored.length,
  };
  return { hits: options[mode].map((s) => s.ship), counts, detail };
}

/** A single vessel keeps the same controls even if its captain named it. */
export function jointFlight(ship: Pick<ShipView, 'formation'>) {
  const group = ship.formation;
  return group && group.size > 1 ? group : undefined;
}
