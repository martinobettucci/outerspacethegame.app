/** @spec docs/BACKLOG.md#O1-132 | docs/DAT.md §14.247 */
/** @spec docs/BACKLOG.md#O2-57 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §§3.2-v2, 4.4 | docs/DAT.md §14.205 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.218 | docs/MANUAL_PLAN.md §10.196 */
/** @spec docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @spec docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §2.3 | docs/DESIGN_SYSTEM_APP.md §14.104 */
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
import { term } from '../i18n/catalogue';
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { formatPeople } from '../i18n/displayUnits';
import { colonyLabels } from '../i18n/colonyLabels';
import { routeValue } from '../i18n/issuedNames';
import {
  CRUSADER,
  emptyResidents,
  hasLivingResidents,
  packProvisions,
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
import { pantryOf } from './FoundingSupplies';
import { leftBehind } from './residents';
import { needsLabels } from '../i18n/needsLabels';
import { censusOf } from './colonyCensus';

export type LaunchWorld = Pick<PlanetDetail, 'population' | 'carrierMigration' | 'stock' | 'name' | 'natalEngine'> & Partial<Pick<PlanetDetail, 'yardExits' | 'peoples' | 'ageForecast' | 'shift'>>;

export function launchEstimate(world: LaunchWorld) {
  const migration = world.carrierMigration;
  // The rule of the launch itself: the food is counted in real meals.
  const census = world.peoples?.counts && censusOf({ ...world, peoples: world.peoples });
  const forgedOnly = !!census && !hasLivingResidents(census);
  // Keep the yard's whole-seat estimate for a mixed passenger list.
  const passengers = forgedOnly ? census : world.peoples?.counts;
  const { lines } = packProvisions(pantryOf(world.stock), [passengers ?? emptyResidents()], CRUSADER.birthStock);
  const stores = lines.map(({ key, tons, missing }) => ({ name: key, tons: tons - missing, cap: tons, short: missing > 0 }));
  return { migration, forgedOnly, remaining: leftBehind(world.population, migration.total), stores };
}

export function YardReadout({
  world,
  category,
  size,
  engine,
  hours,
}: {
  world?: LaunchWorld;
  category: HullCategory;
  size: HullSize;
  /** The engine this yard fits today. Unknown until the world is read. */
  engine?: EngineType;
  /** The time on this yard. The catalogue hours where no yard is read. */
  hours?: number;
}) {
  const lang = usePanelLanguage();
  const legends = colonyLabels[lang];
  const words = berthLabels[lang];
  const exit = world?.yardExits ? yardExitOf(category, size, world.yardExits) : null;
  const hull = HULLS[(category + '_' + size) as keyof typeof HULLS];
  const carrier = isCrusader(category, size);
  const estimate = world && carrier ? launchEstimate(world) : undefined;
  const lay = hours ?? SHIP_BUILD_HOURS[size];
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
            {/* The hull article above gives the hold and the speed. */}
            {MIN_CREW[size]} {MIN_CREW[size] === 1 ? legends.crewInlineOne : legends.crewInline}
            {lay > 0 && Number.isFinite(lay) && ` · ${new Intl.NumberFormat(lang, { maximumFractionDigits: 1 }).format(lay)} h`}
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
                {estimate.forgedOnly && store.name === 'water' ? needsLabels[lang].coolant : words.goods[store.name]}
                <strong>
                  {cargoMass(store.tons, lang)}/{cargoMass(store.cap, lang)} T
                </strong>
              </span>
            ))}
          </div>
          <p>
            {estimate.stores.some((s) => s.short) && <b>{estimate.forgedOnly ? needsLabels[lang].standby : legends.shortSupply} </b>}{estimate.forgedOnly ? legends.forgedTransfer : legends.suppliesAndResidentsTransferOn}
          </p>
        </>
      )}
    </section>
  );
}
