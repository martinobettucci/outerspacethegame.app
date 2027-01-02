/** @spec docs/BACKLOG.md#O4-27 | docs/COMBAT.md §32 | docs/DAT.md §14.224 | docs/DESIGN_SYSTEM_APP.md §14.235 | docs/MANUAL_PLAN.md §10.212 */
/** @spec docs/BACKLOG.md#O1-67 | docs/BACKLOG.md#O1-75 | docs/DESIGN_SYSTEM_APP.md §14.96, §14.100 */
/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 */
/** @spec docs/BACKLOG.md#O2-16 | docs/FLIGHT.md §15 | docs/DESIGN_SYSTEM_APP.md §14.31 | docs/MANUAL_PLAN.md §10.9 | docs/OVERHAUL.md §O6.16 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §13 | docs/DESIGN_GUIDE.md §8.1 | docs/GAME_BOOK.md §12 | docs/MANUAL_PLAN.md §4 */
import { cargoWords } from '../i18n/debrisLabels';
import { routeValue } from '../i18n/issuedNames';
import { levelMark, term } from '../i18n/catalogue';
import { FUEL_TRANSFER_RADIUS_PC, MAX_ANCHORED_PROBES, PROBE, totalFuelUnits } from '@atg/shared';
import type { Language } from '../i18n/terms';
import { debrisFamily, type DebrisFamily } from '../scenes/debrisField';
import type { DerelictView, GalaxyBody, JunkFieldView, ShipView } from '../api';

export type Beacon = {
  id: string;
  kind: 'ship' | 'wreck' | 'junk';
  name: string;
  /** What the picture of a debris field needs, as the chart draws it. */
  field?: { family: DebrisFamily; amountT: number; containers?: boolean };
};
export type Fix = { x: number; y: number; beacon: Beacon };

export const identity = (s: ShipView, codes?: ReadonlyMap<string,string>, lang: Language = 'en') =>
  s.name +
  (s.hullCategory === 'probe'
    ? ' ' + levelMark(lang, s.probeLevel ?? 0)
    : ' · ' + term(lang, s.hullCategory) + (s.hullSize ? ' ' + s.hullSize.toUpperCase() : '')) +
  ' · ' +
  (codes?.get(s.id)??s.id.slice(0, 6));
export const position = (fix: Fix, lang: Language = 'en') => routeValue(fix.x, lang, 2) + ' · ' + routeValue(fix.y, lang, 2) + ' pc';
export const openSpace = (s: ShipView) =>
  !s.dockedBodyId && !s.hoverBodyId && !s.followShipId && ['idle', 'stranded'].includes(s.status);

export function rendezvous(
  ships: ShipView[],
  wrecks: DerelictView[],
  debris: JunkFieldView[],
  sourceId: string,
  codes?: ReadonlyMap<string,string>,
  lang: Language = 'en',
): Fix[] {
  const result: Fix[] = [];
  for (const s of ships)
    if (s.id !== sourceId && openSpace(s))
      result.push({ x: s.x, y: s.y, beacon: { kind: 'ship', id: s.id, name: identity(s,codes,lang) } });
  for (const w of wrecks)
    result.push({
      x: w.x,
      y: w.y,
      beacon: { kind: 'wreck', id: w.id, name: w.name + (lang === 'fr' ? ' · épave · ' : ' · wreck · ') + (codes?.get(w.id)??w.id.slice(0, 6)) },
    });
  for (const d of debris)
    result.push({
      x: d.x,
      y: d.y,
      beacon: {
        kind: 'junk',
        id: d.id,
        field: { family: debrisFamily(d.id), amountT: d.amountT, ...(d.floating && { containers: true }) },
        name: (d.floating ? cargoWords[lang].closed
          : (lang === 'fr' ? 'Débris' : 'Debris') + (d.amountT > 0 ? ' · ' + routeValue(d.amountT, lang, 1) + ' T' : ''))
          + ' · ' + (codes?.get(d.id)??d.id.slice(0, 6)),
      },
    });
  return result;
}

export function validFix(fixes: Fix[], target: { x: number; y: number; beacon?: Beacon }) {
  const b = target.beacon;
  return (
    !b ||
    fixes.some(
      (f) => f.beacon.id === b.id && f.beacon.kind === b.kind && f.x === target.x && f.y === target.y,
    )
  );
}

export function starWithinRange(ship: ShipView, bodies: GalaxyBody[]) {
  let nearest: GalaxyBody | undefined;
  let distance = Infinity;
  for (const body of bodies) {
    if (body.bodyType !== 'star' || !body.starFuelType || body.annihilated) continue;
    const d = Math.hypot(body.x - ship.x, body.y - ship.y);
    if (d <= PROBE.scoopRangePc && (d < distance || (d === distance && nearest && body.id < nearest.id))) {
      nearest = body;
      distance = d;
    }
  }
  return nearest;
}

export function receivers(probe: ShipView, fleet: ShipView[]) {
  return fleet.filter(
    (s) =>
      s.id !== probe.id &&
      openSpace(s) &&
      !s.harvestingStarId &&
      !['personal', 'probe'].includes(s.hullCategory) &&
      s.tankU > 0 &&
      Math.hypot(probe.x - s.x, probe.y - s.y) <= FUEL_TRANSFER_RADIUS_PC + 1e-9,
  );
}

export function transferPlan(probe: ShipView, receiver: ShipView, fleet: ShipView[]) {
  const fuel = receiver.engineType ?? receiver.fuelType;
  const available = Math.max(0, probe.fuel[fuel] ?? 0);
  const room = Math.max(0, receiver.tankU - totalFuelUnits(receiver.fuel));
  const links = fleet.filter((s) => s.transfer?.targetId === receiver.id).length;
  const busy =
    links >= (receiver.accessories.includes('advanced_refueling_system') ? 2 : MAX_ANCHORED_PROBES);
  const limit = busy ? 0 : Math.min(room, available);
  return { fuel, available, room, limit, busy };
}
