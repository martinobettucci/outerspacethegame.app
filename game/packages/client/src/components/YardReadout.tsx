/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §14–14.4 | docs/MASTER_PLAN.md §W8 | docs/DESIGN_SYSTEM_APP.md §14.10–14.12 | docs/OVERHAUL.md §O6.8 | docs/MANUAL_PLAN.md §4 */
import {
  CRUSADER,
  FOOD_RESOURCES,
  HULLS,
  MIN_CREW,
  SHIP_BUILD_HOURS,
  isCrusader,
  type HullSize,
  type HullCategory,
} from '@atg/shared';
import { hullPortrait } from '../scenes/three/VesselStage';
import type { PlanetDetail } from '../api';
import { cargoMass } from './freight';

export type LaunchWorld = Pick<PlanetDetail, 'population' | 'carrierMigration' | 'stock' | 'name'>;

export function launchEstimate(world: LaunchWorld) {
  const migration = world.carrierMigration;
  const available = (key: string) => Math.max(0, world.stock[key]?.amount ?? 0);
  const targets = CRUSADER.birthStock;
  const stores = (
    [
      ['Oxygen', available('oxygen'), targets.oxygen!],
      ['Water', available('water'), targets.water!],
      ['Food', FOOD_RESOURCES.reduce((mass, key) => mass + available(key), 0), targets.food_1!],
    ] as const
  ).map(([name, value, cap]) => ({ name, tons: Math.min(value, cap), cap, short: value < cap }));
  return { migration, remaining: Math.floor(world.population - migration.total), stores };
}

export function YardReadout({
  world,
  category,
  size,
}: {
  world?: LaunchWorld;
  category: HullCategory;
  size: HullSize;
}) {
  const hull = HULLS[(category + '_' + size) as keyof typeof HULLS];
  const carrier = isCrusader(category, size);
  const estimate = world && carrier ? launchEstimate(world) : undefined;
  return (
    <section className="yard-scope" aria-label="Launch estimate">
      <div>
        <img
          alt=""
          width={90}
          height={80}
          src={hullPortrait({ hullCategory: category, hullSize: size })}
        />
        <div>
          <strong>{carrier ? 'Crusader' : category + ' ' + size.toUpperCase()}</strong>
          <span>
            {MIN_CREW[size]} crew · {hull.containers} slots
          </span>
          <span>
            {hull.speedPcPerDay} pc/day · {SHIP_BUILD_HOURS[size]} h base
          </span>
        </div>
      </div>
      {world && estimate && (
        <>
          <strong>At launch · {world.name}</strong>
          <p>
            {CRUSADER.migrationFraction * 100}% of residents board, up to {CRUSADER.popCap}. At today's
            census, <b>{estimate.migration.total}</b> leave including {estimate.migration.actives}{' '}
            working-age adults. {estimate.remaining} stay.
          </p>
          <div className="yard-tanks">
            {estimate.stores.map((store) => (
              <span key={store.name} data-short={store.short}>
                {store.name}
                <strong>
                  {cargoMass(store.tons)}/{store.cap} T
                </strong>
              </span>
            ))}
          </div>
          <p>
            {estimate.stores.some((s) => s.short) && <b>Short supply. </b>}Supplies and residents transfer
            on completion. The ship starts in orbit and cannot land.
          </p>
        </>
      )}
    </section>
  );
}
