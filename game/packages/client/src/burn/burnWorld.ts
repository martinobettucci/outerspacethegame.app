/** @spec docs/BACKLOG.md#O5-45 | docs/DESIGN_GUIDE.md §6.5 | docs/DAT.md §14.192 | docs/DESIGN_SYSTEM_APP.md §14.194 */
/** What the colony reading says about burning: the smelters and, for one of
 * them, its pace and what it stops making. The server is the authority. */
import { burnSmelters, settleShift, type ShiftInput } from '@atg/shared';
import type { PlanetDetail } from '../api';

export function burnChoices(planet: Pick<PlanetDetail, 'buildings' | 'orders'>) {
  const busy = new Set((planet.orders ?? []).filter((w) => w.kind === 'burn').map((w) => w.subject?.hostId));
  const smelters = planet.buildings.filter((b) => b.key === 'smelter');
  return { any: smelters.length > 0, free: burnSmelters(smelters.filter((b) => b.status === 'active' && !busy.has(b.id))) };
}

/** The same shared rule as the server: the pace the present crew gives the
 * smelter, and what its recipe makes today. */
export function burnForecast(shift: ShiftInput, smelterId: string) {
  const burning = settleShift({ ...shift, posts: shift.posts.map((p) => p.buildingId === smelterId ? { ...p, burning: true } : p) });
  return {
    pace: burning.rates.industries.find((i) => i.buildingId === smelterId)?.burnPace ?? 0,
    notMade: settleShift(shift).rates.flows
      .filter((f) => f.made && f.source.kind === 'building' && f.source.id === smelterId && f.tPerDay >= 0.005),
  };
}
