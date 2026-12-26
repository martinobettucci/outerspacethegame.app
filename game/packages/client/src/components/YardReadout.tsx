/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 */
/** @spec docs/BACKLOG.md#O2-37 | docs/FLIGHT.md §5 | docs/GAME_BOOK.md §9/14/19 | docs/DESIGN_SYSTEM_APP.md §14.104 | docs/MANUAL_PLAN.md §10.87 */
/** @spec docs/BACKLOG.md#O1-71 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.98 | docs/MANUAL_PLAN.md §10.80 */
/** @spec docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM_APP.md §§5, 14.81 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2-29 | docs/DESIGN_GUIDE.md §8.3 | docs/BALANCE_LOG.md Round 25 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §14–14.4 | docs/MASTER_PLAN.md §W8 | docs/DESIGN_SYSTEM_APP.md §14.10–14.12 | docs/OVERHAUL.md §O6.8 | docs/MANUAL_PLAN.md §4 */
import { berthLabels } from '../i18n/berthLabels';
import { yardExitOf } from '@atg/shared';
import './foundingSupplies.css';
import { resourceName } from '../i18n/terms';
import { term } from '../i18n/catalogue';
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { formatPeople } from '../i18n/displayUnits';
import { colonyLabels } from '../i18n/colonyLabels';
import { routeValue } from '../i18n/issuedNames';
import {
  CRUSADER,
  FOOD_RESOURCES,
  HULLS,
  MIN_CREW,
  SHIP_BUILD_HOURS,
  engineTravel,
  isCrusader,
  type EngineType,
  type HullSize,
  type HullCategory,
} from '@atg/shared';
import { hullPortrait } from '../scenes/three/VesselStage';
import type { PlanetDetail } from '../api';
import { EngineComparison } from './EngineComparison';
import { cargoMass } from './freight';
import { leftBehind } from './residents';

export type LaunchWorld = Pick<PlanetDetail, 'population' | 'carrierMigration' | 'stock' | 'name' | 'natalEngine'> & Partial<Pick<PlanetDetail, 'yardExits'>>;

export function launchEstimate(world: LaunchWorld) {
  const migration = world.carrierMigration;
  const available = (key: string) => Math.max(0, world.stock[key]?.amount ?? 0);
  const targets = CRUSADER.birthStock;
  const stores = (
    [
      ['oxygen', available('oxygen'), targets.oxygen!],
      ['water', available('water'), targets.water!],
      ['food', FOOD_RESOURCES.reduce((mass, key) => mass + available(key), 0), targets.food_1!],
    ] as const
  ).map(([name, value, cap]) => ({ name, tons: Math.min(value, cap), cap, short: value < cap }));
  return { migration, remaining: leftBehind(world.population, migration.total), stores };
}

export function YardReadout({
  world,
  category,
  size,
  engine,
}: {
  world?: LaunchWorld;
  category: HullCategory;
  size: HullSize;
  /** The engine this yard fits today. Unknown until the world is read. */
  engine?: EngineType;
}) {
  const lang = usePanelLanguage();
  const legends = colonyLabels[lang];
  const words = berthLabels[lang];
  const exit = world?.yardExits ? yardExitOf(category, size, world.yardExits) : null;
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
          <strong>{carrier ? 'Crusader' : term(lang, category) + ' ' + size.toUpperCase()}</strong>
          <span>
            {MIN_CREW[size]} {MIN_CREW[size] === 1 ? legends.crewInlineOne : legends.crewInline} {hull.containers} {legends.slots}
          </span>
          <span>
            {routeValue(+(hull.speedPcPerDay * engineTravel(category, engine).speed).toFixed(2), lang)} {legends.pcDay} {SHIP_BUILD_HOURS[size]} {legends.hBase}
          </span>
        </div>
      </div>
      <EngineComparison category={category} size={size} engine={engine} />
      {exit && (
        <p className="yard-exit" data-exit={exit} id="yard-exit">
          <strong>{words.yardExit}</strong> {words.exits[exit]}
        </p>
      )}
      {world && estimate && (
        <>
          <strong>{legends.atLaunch} {world.name}</strong>
          <p>
            {routeValue(CRUSADER.migrationFraction * 100, lang)}{legends.ofResidentsBoardUpTo} {formatPeople(lang, CRUSADER.popCap)}{legends.atTodaySCensus} <b>{formatPeople(lang, estimate.migration.total)}</b> {legends.leaveIncluding} {formatPeople(lang, estimate.migration.actives)}{' '}
            {legends.workingAgeAdults} {formatPeople(lang, estimate.remaining)} {legends.stay}
          </p>
          <div className="yard-tanks">
            {estimate.stores.map((store) => (
              <span key={store.name} data-short={store.short}>
                {store.name === 'food' ? legends.food : resourceName(lang, store.name)}
                <strong>
                  {cargoMass(store.tons, lang)}/{store.cap} T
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
