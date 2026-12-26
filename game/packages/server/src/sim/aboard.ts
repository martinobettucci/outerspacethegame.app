/** @spec docs/BACKLOG.md#O1-77 | docs/DAT.md §14.132 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §4.2/§8.1 */
/**
 * What a day aboard a Crusader takes from its stores. The daily service, the
 * order instalments and the ledger of the owner call the same functions.
 */
import {
  BUILD_FUEL_FRACTION,
  HULLS,
  residentNeeds,
  residentsOf,
  serveResidents,
  siliconFloor,
  type Eater,
  type OtherPeoples,
  type ResidentNeeds,
  type Residents,
  type ResourceId,
  type TableService,
} from '@atg/shared';

/** Told of every quantity that leaves the stores, and for whom. */
export type Taken = (resource: ResourceId, tonnes: number, eater: Eater) => void;

export function residentsAboard(popState: Record<string, unknown>): Residents {
  return residentsOf({
    children: Number(popState.children ?? 0),
    actives: Number(popState.actives ?? 0),
    seniors: Number(popState.seniors ?? 0),
  }, popState.peoples as OtherPeoples);
}

/** Serve the residents for one day. Debits `stock`. A mobile world has no
 * laboratory: medicine is not a ration aboard. */
export function serveAboard(
  residents: Residents,
  stock: Record<string, number>,
  taken?: Taken,
): { needs: ResidentNeeds; served: TableService } {
  const needs = residentNeeds(residents, true, 0);
  const held = (resource: string) => Math.max(0, Number(stock[resource] ?? 0));
  const debit = (resource: ResourceId, tonnes: number, eater: Eater) => {
    stock[resource] = held(resource) - tonnes;
    taken?.(resource, tonnes, eater);
  };
  const served = serveResidents(needs, {
    offer: (family, want) => Math.min(want, family.reduce((sum, r) => sum + held(r), 0)),
    draw(family, want, eater) {
      let left = want;
      for (const resource of family) {
        const take = Math.min(held(resource), left);
        if (take > 0) debit(resource, take, eater);
        left -= take;
        if (left <= 1e-12) break;
      }
      return want - left;
    },
    parts(want) {
      const take = Math.min(want, Math.max(0, held('silicon') - siliconFloor(residents)));
      if (take > 0) debit('silicon', take, 'forged');
      return take;
    },
  });
  return { needs, served };
}

/** The first tank of a hull built aboard, drawn when it leaves the slip.
 * Debits `stock` and returns the units drawn. */
export function drawBirthFuel(
  stock: Record<string, number>,
  category: string,
  size: string,
  fuelType: string,
): number {
  const hull = HULLS[`${category}_${size}` as keyof typeof HULLS];
  const units = Math.min((hull?.tankU ?? 0) * BUILD_FUEL_FRACTION, stock[`fuel_${fuelType}`] ?? 0);
  if (units > 0) {
    stock[`fuel_${fuelType}`] = (stock[`fuel_${fuelType}`] ?? 0) - units;
    if (stock[`fuel_${fuelType}`]! <= 1e-9) delete stock[`fuel_${fuelType}`];
  }
  return Math.max(0, units);
}
