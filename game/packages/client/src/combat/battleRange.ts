/** @spec docs/BACKLOG.md#O4-22 | docs/COMBAT.md §25 | docs/DAT.md §14.91 | docs/DESIGN_SYSTEM_APP.md §14.107 | docs/MANUAL_PLAN.md §10.91 */
import {
  groundFire,
  type CombatBoard,
  type CombatReport,
  type CombatWatch,
  type OrbitalSite,
  type UnitKey,
} from '@atg/shared';
import type { GalaxyBody } from '../api';

/** The three fields over a world. Forcing a landing and being landed share
 * the ground: in both cases the server reports a hull that is down. */
export type BattleRange = 'orbit' | 'hover' | 'landing';
/** The public look of the world under a duel, as the star chart shows it. */
export type OrbitGround = OrbitalSite & { name: string; settled: boolean; annihilated: boolean };

/** Name of a field, the same in the bank, on the monitor and in the manual. */
export function rangeName(range: BattleRange, fr: boolean) {
  return range === 'orbit'
    ? fr ? 'Orbite' : 'Orbit'
    : range === 'hover'
      ? fr ? 'Survol' : 'Hover'
      : fr ? 'Zone d’atterrissage' : 'Landing zone';
}

/** Where the fight takes place. The server states the altitude. A site whose
 * visitors left the instruments keeps the hover field, the only range from
 * which a surface strike can start. */
export function battleRange(battle: CombatWatch): BattleRange {
  if (battle.mode === 'duel') return 'orbit';
  const altitude = battle.world?.altitude;
  return altitude === 'landing' || altitude === 'landed' ? 'landing' : 'hover';
}

/** A weapon belongs to a field when the rules give it any power there. The
 * distance band is a matter for the server, not for the picture. */
export function weaponRanges(key: UnitKey): BattleRange[] {
  const ranges: BattleRange[] = [];
  if (groundFire(key, 1, 'hover', 0) > 0) ranges.push('hover');
  if (groundFire(key, 1, 'landed', 0) > 0) ranges.push('landing');
  return ranges;
}

interface Subject {
  model?: { status?: string };
  figure?: { kind: string; key?: string };
}
/** Every field where this unit is drawn. The marked firing area of a world is
 * not a unit: it stands in both fields of the ground and says nothing more. */
export function unitRanges(unit: Subject, range: BattleRange): BattleRange[] {
  if (range === 'orbit') return ['orbit'];
  if (unit.figure?.kind === 'unit') return weaponRanges(unit.figure.key as UnitKey);
  if (unit.figure && unit.figure.kind !== 'ship') return ['hover', 'landing'];
  const status = unit.model?.status;
  if (status === 'docked') return ['landing'];
  if (status === 'hovering') return ['hover'];
  // A recorded silhouette carries no altitude. A hull on its way in is in
  // neither field yet, but its captain still sees it above the site.
  return status == null ? ['hover', 'landing'] : ['hover'];
}
export const inRange = (unit: Subject, range: BattleRange) => unitRanges(unit, range).includes(range);

/** The field that shows a chosen unit: the current one whenever it can. */
export function rangeOf(unit: Subject, current: BattleRange): BattleRange {
  const ranges = unitRanges(unit, current);
  return ranges.includes(current) ? current : (ranges[0] ?? current);
}

/** A recorded exchange is shown where its ground weapon can fire. An exchange
 * without a known weapon keeps the field of the live fight. */
export function reportRange(report: CombatReport, current: BattleRange): BattleRange {
  if (current === 'orbit') return current;
  for (const { replay } of report.hits) {
    for (const shape of [replay?.from, replay?.to]) {
      if (shape?.kind !== 'unit') continue;
      const ranges = weaponRanges(shape.key);
      if (ranges.length === 1) return ranges[0]!;
    }
  }
  return current;
}

/** Same point on the chart, whatever the rounding of the two readings. */
const above = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.hypot(a.x - b.x, a.y - b.y) < 0.01;

/** The world under a duel. The server attaches none to a fight between ships,
 * so this reads the hulls that both captains see in hover. The world with most
 * of them wins, then the lowest identifier: both sides find the same one. A
 * duel away from any world has no ground and keeps its starfield. */
export function orbitGround(
  battle: CombatWatch,
  board: Pick<CombatBoard, 'ships' | 'contacts'>,
  chart: readonly GalaxyBody[],
): OrbitGround | undefined {
  if (battle.mode !== 'duel') return;
  const hulls = [
    ...board.ships.filter((s) => battle.ships.includes(s.id)),
    ...board.contacts.filter((s) => battle.contacts.includes(s.id)),
  ].filter((s) => s.status === 'hovering');
  let best: { body: GalaxyBody; count: number } | undefined;
  for (const body of chart) {
    if (body.bodyType !== 'planet') continue;
    const count = hulls.filter((s) => above(s, body)).length;
    if (count && (!best || count > best.count || (count === best.count && body.id < best.body.id)))
      best = { body, count };
  }
  if (!best) return;
  const { id, x, y, name, climate, size, artificial, annihilated, ownerId, owned } = best.body;
  return {
    id, x, y, name, climate, size, annihilated,
    artificial: !!artificial,
    settled: !!ownerId || owned,
  };
}
