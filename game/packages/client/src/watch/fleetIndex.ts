/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 */
/** @spec docs/BACKLOG.md#O2-35 | docs/FLIGHT.md §27 | docs/FLEET_INSTRUCTIONS.md §11 | docs/DAT.md §14.49 | docs/DESIGN_SYSTEM_APP.md §14.70 | docs/MANUAL_PLAN.md §10.49 */
/** @spec docs/BACKLOG.md#O1-35 | docs/OVERHAUL.md §O1.35 | docs/GAME_BOOK.md §6/14/17 | docs/FLIGHT.md §11/12/19.2 | docs/ANIMATION.md §5.4 | docs/DESIGN_SYSTEM_APP.md §14.49 | docs/MANUAL_PLAN.md §10.27 */
import { term } from '../i18n/catalogue';
import { totalFuelUnits } from '@atg/shared';
import type { ShipView } from '../api';
import { classifyWatch, describeEntry, isUrgent } from './classifyWatch';
import { assessSupplies } from './supplyScale';
import { runFleetSearch } from './fleetSearch';
import type { Mode } from './WatchMode';

type Lang = 'fr' | 'en';
const dutyLocation: Record<string, string> = {
  idle: 'en attente',
  docked: 'à quai',
  hovering: 'en survol',
  warehoused: 'en entrepôt',
  derelict: 'épave',
  stranded: 'en panne',
  transit: 'en vol',
  colonizing: 'colonisation',
  sealed: 'sous scellés',
  packing: 'conditionnement',
};
/** The service publishes a signed stock delta. Consumption is negative. */
export function isDrawing(survival: Pick<ShipView['survival'], 'ratePerDay'>) {
  return survival.ratePerDay < 0;
}
export function stageLabel(stage: string, lang: Lang) {
  return (lang === 'fr' && dutyLocation[stage]) || term(lang, stage);
}
type Manifest = { ship: ShipView; code: string; hull: string; port: string; minimum: number };
export function fleetIndex(rows: readonly Manifest[], query: string, mode: Mode, now: number, lang: Lang) {
  const report = classifyWatch(
    rows.map(({ ship: s, minimum, code }) => {
      const reserve = assessSupplies(s.survival, s.crewCount).outlook;
      return {
        code,
        status: s.status,
        hp: s.hull.hp,
        capacity: s.hull.maxHp,
        people: s.crewCount,
        minimum,
        fuel: totalFuelUnits(s.fuel),
        tank: s.tankU,
        oxygenKnown: s.survival.oxygen !== null || !minimum,
        onboardDrain: isDrawing(s.survival),
        rationDays: 'days' in reserve ? reserve.days : null,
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
  const matches = runFleetSearch(
    rows.map(({ ship: s, code, hull, port }) => ({
      id: s.id,
      name: s.name,
      code,
      hull,
      port,
      status: [
        s.status,
        stageLabel(s.status, 'fr'),
        s.custody ?? '',
        s.custody ? stageLabel(s.custody, 'fr') : '',
      ].join(' '),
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
