/** @spec docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM_APP.md §§5, 14.81 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §14–14.4 | docs/MASTER_PLAN.md §W8 | docs/DESIGN_SYSTEM_APP.md §14.10–14.12 | docs/OVERHAUL.md §O6.8 | docs/MANUAL_PLAN.md §4 */
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { colonyLabels } from '../i18n/colonyLabels';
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
import { leftBehind } from './residents';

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
  return { migration, remaining: leftBehind(world.population, migration.total), stores };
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
  const legends = colonyLabels[usePanelLanguage()];
  const hull = HULLS[(category + '_' + size) as keyof typeof HULLS];
  const carrier = isCrusader(category, size);
  const estimate = world && carrier ? launchEstimate(world) : undefined;
  return (
    <section className="yard-scope" aria-label={legends.launchEstimate}>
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
            {MIN_CREW[size]} {legends.crewInline} {hull.containers} {legends.slots}
          </span>
          <span>
            {hull.speedPcPerDay} {legends.pcDay} {SHIP_BUILD_HOURS[size]} {legends.hBase}
          </span>
        </div>
      </div>
      {world && estimate && (
        <>
          <strong>{legends.atLaunch} {world.name}</strong>
          <p>
            {CRUSADER.migrationFraction * 100}{legends.ofResidentsBoardUpTo} {CRUSADER.popCap}{legends.atTodaySCensus} <b>{estimate.migration.total}</b> {legends.leaveIncluding} {estimate.migration.actives}{' '}
            {legends.workingAgeAdults} {estimate.remaining} {legends.stay}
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
            {estimate.stores.some((s) => s.short) && <b>{legends.shortSupply} </b>}{legends.suppliesAndResidentsTransferOn}
          </p>
        </>
      )}
    </section>
  );
}
